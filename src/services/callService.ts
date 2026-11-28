import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  arrayUnion,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CallSession, CallType, UserProfile } from '../types';

export const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export const callService = {
  subscribeToIncomingCalls(userId: string, onIncoming: (call: CallSession | null) => void) {
    const callsRef = collection(db, 'calls');
    const q = query(callsRef, where('receiverId', '==', userId), where('status', '==', 'calling'));

    return onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const call = snapshot.docs[0].data() as CallSession;
          onIncoming(call);
        } else {
          onIncoming(null);
        }
      },
      (err) => {
        console.warn('Call listener warning:', err);
      }
    );
  },

  subscribeToCall(callId: string, onUpdate: (call: CallSession | null) => void) {
    const callDocRef = doc(db, 'calls', callId);
    return onSnapshot(
      callDocRef,
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as CallSession);
        } else {
          onUpdate(null);
        }
      },
      (err) => {
        console.warn('Call session subscription warning:', err);
      }
    );
  },

  async startCall(
    caller: UserProfile,
    receiver: UserProfile,
    callType: CallType,
    offerSdp: string
  ): Promise<CallSession> {
    const callId = `call_${caller.uid}_${Date.now()}`;
    const callDocRef = doc(db, 'calls', callId);
    const now = new Date().toISOString();

    const callSession: CallSession = {
      callId,
      callerId: caller.uid,
      callerName: caller.displayName,
      callerPhoto: caller.photoURL,
      receiverId: receiver.uid,
      receiverName: receiver.displayName,
      receiverPhoto: receiver.photoURL,
      callType,
      status: 'calling',
      offer: offerSdp,
      callerCandidates: [],
      receiverCandidates: [],
      createdAt: now,
    };

    try {
      await setDoc(callDocRef, callSession);
      return callSession;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `calls/${callId}`);
    }
  },

  async answerCall(callId: string, answerSdp: string): Promise<void> {
    const callDocRef = doc(db, 'calls', callId);
    try {
      await updateDoc(callDocRef, {
        answer: answerSdp,
        status: 'ongoing',
        startedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `calls/${callId}`);
    }
  },

  async addIceCandidate(callId: string, candidate: any, isCaller: boolean): Promise<void> {
    const callDocRef = doc(db, 'calls', callId);
    try {
      const field = isCaller ? 'callerCandidates' : 'receiverCandidates';
      await updateDoc(callDocRef, {
        [field]: arrayUnion(JSON.stringify(candidate)),
      });
    } catch (err) {
      console.warn('Could not add ICE candidate:', err);
    }
  },

  async endCall(callId: string, reason: 'ended' | 'rejected' | 'missed' = 'ended'): Promise<void> {
    const callDocRef = doc(db, 'calls', callId);
    try {
      await updateDoc(callDocRef, {
        status: reason,
        endedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn('Error ending call:', err);
    }
  },
};
