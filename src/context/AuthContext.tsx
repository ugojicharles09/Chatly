import React, { createContext, useContext, useEffect, useState, useTransition } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { userService } from '../services/userService';
import { UserProfile } from '../types';

interface AuthContextType {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginAsDemoUser: (personaKey: 'alice' | 'bob' | 'charlie') => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  logout: () => Promise<void>;
}

const DEMO_PERSONAS: Record<'alice' | 'bob' | 'charlie', Partial<UserProfile> & { uid: string }> = {
  alice: {
    uid: 'demo_user_alice_101',
    displayName: 'Alice Johnson',
    username: 'alice_j',
    email: 'alice.johnson@chatly.app',
    about: '✨ Design enthusiast & coffee lover. Always reachable on Chatly.',
    photoURL: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    phoneNumber: '+1 (555) 234-5678',
    isOnline: true,
  },
  bob: {
    uid: 'demo_user_bob_202',
    displayName: 'Bob Martinez',
    username: 'bob_tech',
    email: 'bob.martinez@chatly.app',
    about: '🚀 Full-stack engineer | Open source contributor | Building things.',
    photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    phoneNumber: '+1 (555) 876-5432',
    isOnline: true,
  },
  charlie: {
    uid: 'demo_user_charlie_303',
    displayName: 'Charlie Davis',
    username: 'charlie_d',
    email: 'charlie.davis@chatly.app',
    about: '🎵 Music producer, hiker, and gadget tester.',
    photoURL: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80',
    phoneNumber: '+1 (555) 456-7890',
    isOnline: true,
  },
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [, startTransition] = useTransition();

  // Load demo profile from localStorage if active demo session was saved
  useEffect(() => {
    const savedDemoKey = localStorage.getItem('chatly_demo_persona') as 'alice' | 'bob' | 'charlie' | null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser(user);
        try {
          const userProfile = await userService.createOrUpdateProfile({
            uid: user.uid,
            displayName: user.displayName || 'Chatly User',
            email: user.email || '',
            photoURL:
              user.photoURL ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.uid)}`,
            username: user.email ? user.email.split('@')[0] : `user_${user.uid.slice(0, 6)}`,
            isOnline: true,
          });
          setProfile(userProfile);
          localStorage.removeItem('chatly_demo_persona');
        } catch (e) {
          console.error('Failed to sync user profile:', e);
        }
        setLoading(false);
      } else if (savedDemoKey && DEMO_PERSONAS[savedDemoKey]) {
        // Restore demo persona
        const persona = DEMO_PERSONAS[savedDemoKey];
        try {
          const synced = await userService.createOrUpdateProfile(persona);
          setProfile(synced);
        } catch (e) {
          console.error('Failed to restore demo persona:', e);
        }
        setLoading(false);
      } else {
        setFirebaseUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time listener for current user's profile updates
  useEffect(() => {
    if (!profile?.uid) return;
    const unsubscribe = userService.subscribeToUserProfile(profile.uid, (updated) => {
      if (updated) {
        setProfile(updated);
      }
    });
    return () => unsubscribe();
  }, [profile?.uid]);

  // Presence tracker (online/offline)
  useEffect(() => {
    if (!profile?.uid) return;

    userService.setPresence(profile.uid, true);

    const handleBeforeUnload = () => {
      userService.setPresence(profile.uid, false);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      userService.setPresence(profile.uid, false);
    };
  }, [profile?.uid]);

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      localStorage.removeItem('chatly_demo_persona');
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setLoading(false);
      throw err;
    }
  };

  const loginAsDemoUser = async (personaKey: 'alice' | 'bob' | 'charlie') => {
    setLoading(true);
    try {
      if (auth.currentUser) {
        await fbSignOut(auth);
      }
      localStorage.setItem('chatly_demo_persona', personaKey);
      const persona = DEMO_PERSONAS[personaKey];
      const p = await userService.createOrUpdateProfile(persona);
      startTransition(() => {
        setFirebaseUser(null);
        setProfile(p);
        setLoading(false);
      });
    } catch (err) {
      console.error('Demo login failed:', err);
      setLoading(false);
      throw err;
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!profile?.uid) return;
    const updated = await userService.createOrUpdateProfile({
      ...profile,
      ...updates,
      uid: profile.uid,
    });
    setProfile(updated);
  };

  const logout = async () => {
    if (profile?.uid) {
      await userService.setPresence(profile.uid, false);
    }
    localStorage.removeItem('chatly_demo_persona');
    setProfile(null);
    setFirebaseUser(null);
    if (auth.currentUser) {
      await fbSignOut(auth);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        loginWithGoogle,
        loginAsDemoUser,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
