import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile } from '../types';

export const userService = {
  async createOrUpdateProfile(profile: Partial<UserProfile> & { uid: string }): Promise<UserProfile> {
    const userDocRef = doc(db, 'users', profile.uid);
    const now = new Date().toISOString();
    try {
      const snap = await getDoc(userDocRef);
      const existing = snap.exists() ? (snap.data() as UserProfile) : null;

      const updatedData: UserProfile = {
        uid: profile.uid,
        email: profile.email || existing?.email || '',
        displayName: profile.displayName || existing?.displayName || 'Chatly User',
        username: profile.username || existing?.username || `user_${profile.uid.slice(0, 6)}`,
        photoURL:
          profile.photoURL ||
          existing?.photoURL ||
          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(profile.uid)}`,
        about: profile.about ?? existing?.about ?? 'Hey there! I am using Chatly.',
        phoneNumber: profile.phoneNumber || existing?.phoneNumber || '',
        isOnline: profile.isOnline ?? true,
        lastSeen: now,
        blockedUsers: existing?.blockedUsers || [],
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await setDoc(userDocRef, updatedData, { merge: true });
      return updatedData;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
    }
  },

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const userDocRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userDocRef);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  },

  subscribeToUserProfile(uid: string, onUpdate: (user: UserProfile | null) => void) {
    const userDocRef = doc(db, 'users', uid);
    return onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as UserProfile);
        } else {
          onUpdate(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    );
  },

  async setPresence(uid: string, isOnline: boolean): Promise<void> {
    if (!uid) return;
    const userDocRef = doc(db, 'users', uid);
    try {
      await updateDoc(userDocRef, {
        isOnline,
        lastSeen: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      // Non-critical, ignore or log silently to avoid interrupting app exit
      console.warn('Could not update presence:', err);
    }
  },

  async searchUsers(queryText: string, currentUid?: string): Promise<UserProfile[]> {
    const usersCol = collection(db, 'users');
    try {
      const q = query(usersCol, limit(50));
      const snap = await getDocs(q);
      const cleanQuery = queryText.toLowerCase().trim();

      const results: UserProfile[] = [];
      snap.forEach((d) => {
        const u = d.data() as UserProfile;
        if (currentUid && u.uid === currentUid) return;
        if (!cleanQuery) {
          results.push(u);
          return;
        }
        const matchesName = u.displayName?.toLowerCase().includes(cleanQuery);
        const matchesUsername = u.username?.toLowerCase().includes(cleanQuery);
        const matchesEmail = u.email?.toLowerCase().includes(cleanQuery);
        if (matchesName || matchesUsername || matchesEmail) {
          results.push(u);
        }
      });
      return results;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  },

  async toggleBlockUser(currentUid: string, targetUid: string, shouldBlock: boolean): Promise<void> {
    const userDocRef = doc(db, 'users', currentUid);
    try {
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return;
      const user = snap.data() as UserProfile;
      const currentList = user.blockedUsers || [];
      const updatedList = shouldBlock
        ? Array.from(new Set([...currentList, targetUid]))
        : currentList.filter((id) => id !== targetUid);

      await updateDoc(userDocRef, {
        blockedUsers: updatedList,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUid}`);
    }
  },
};
