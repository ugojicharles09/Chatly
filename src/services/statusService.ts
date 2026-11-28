import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  arrayUnion,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { StatusItem, UserProfile } from '../types';

export const statusService = {
  subscribeToStatuses(onUpdate: (statuses: StatusItem[]) => void) {
    const statusesRef = collection(db, 'statuses');
    const q = query(statusesRef, orderBy('createdAt', 'desc'));

    return onSnapshot(
      q,
      (snapshot) => {
        const now = new Date().getTime();
        const items: StatusItem[] = [];

        snapshot.forEach((docSnap) => {
          const s = docSnap.data() as StatusItem;
          // Filter 24h expiration
          const expiresAtTime = new Date(s.expiresAt).getTime();
          if (expiresAtTime > now) {
            items.push(s);
          }
        });

        onUpdate(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'statuses');
      }
    );
  },

  async createStatus(
    user: UserProfile,
    payload: {
      type: 'text' | 'image' | 'video';
      content: string;
      caption?: string;
      backgroundColor?: string;
    }
  ): Promise<StatusItem> {
    const statusId = `status_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const statusDocRef = doc(db, 'statuses', statusId);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    const newStatus: StatusItem = {
      statusId,
      userId: user.uid,
      userName: user.displayName,
      userPhoto: user.photoURL,
      type: payload.type,
      content: payload.content,
      caption: payload.caption || '',
      backgroundColor: payload.backgroundColor || '#059669',
      viewers: [],
      createdAt: now.toISOString(),
      expiresAt,
    };

    try {
      await setDoc(statusDocRef, newStatus);
      return newStatus;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `statuses/${statusId}`);
    }
  },

  async markAsViewed(statusId: string, viewerUid: string): Promise<void> {
    const statusDocRef = doc(db, 'statuses', statusId);
    try {
      await updateDoc(statusDocRef, {
        viewers: arrayUnion(viewerUid),
      });
    } catch (err) {
      // Non-critical viewer counter
      console.warn('Could not record status viewer:', err);
    }
  },

  async deleteStatus(statusId: string): Promise<void> {
    const statusDocRef = doc(db, 'statuses', statusId);
    try {
      await deleteDoc(statusDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `statuses/${statusId}`);
    }
  },
};
