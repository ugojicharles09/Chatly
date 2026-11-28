import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Chat, Message, UserProfile, LastMessageInfo } from '../types';

export const chatService = {
  subscribeToUserChats(userId: string, onUpdate: (chats: Chat[]) => void) {
    const chatsRef = collection(db, 'chats');
    const q = query(chatsRef, where('participants', 'array-contains', userId));

    return onSnapshot(
      q,
      (snapshot) => {
        const chats: Chat[] = [];
        snapshot.forEach((docSnap) => {
          chats.push(docSnap.data() as Chat);
        });
        // Sort in memory by updatedAt descending
        chats.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        onUpdate(chats);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'chats');
      }
    );
  },

  subscribeToMessages(chatId: string, onUpdate: (messages: Message[]) => void) {
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));

    return onSnapshot(
      q,
      (snapshot) => {
        const messages: Message[] = [];
        snapshot.forEach((docSnap) => {
          messages.push(docSnap.data() as Message);
        });
        onUpdate(messages);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `chats/${chatId}/messages`);
      }
    );
  },

  async getOrCreateDirectChat(currentUser: UserProfile, targetUser: UserProfile): Promise<Chat> {
    const sortedIds = [currentUser.uid, targetUser.uid].sort();
    const chatId = `dm_${sortedIds[0]}_${sortedIds[1]}`;
    const chatDocRef = doc(db, 'chats', chatId);

    try {
      const snap = await getDoc(chatDocRef);
      if (snap.exists()) {
        return snap.data() as Chat;
      }

      const now = new Date().toISOString();
      const newChat: Chat = {
        chatId,
        isGroup: false,
        participants: [currentUser.uid, targetUser.uid],
        participantDetails: {
          [currentUser.uid]: {
            uid: currentUser.uid,
            displayName: currentUser.displayName,
            username: currentUser.username,
            photoURL: currentUser.photoURL,
          },
          [targetUser.uid]: {
            uid: targetUser.uid,
            displayName: targetUser.displayName,
            username: targetUser.username,
            photoURL: targetUser.photoURL,
          },
        },
        createdBy: currentUser.uid,
        unreadCounts: {
          [currentUser.uid]: 0,
          [targetUser.uid]: 0,
        },
        typing: {},
        pinnedBy: [],
        archivedBy: [],
        mutedBy: [],
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(chatDocRef, newChat);
      return newChat;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
    }
  },

  async createGroupChat(
    currentUser: UserProfile,
    groupName: string,
    groupDescription: string,
    groupImage: string,
    members: UserProfile[]
  ): Promise<Chat> {
    const chatId = `group_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const chatDocRef = doc(db, 'chats', chatId);
    const now = new Date().toISOString();

    const allMembers = [currentUser, ...members.filter((m) => m.uid !== currentUser.uid)];
    const participantDetails: Chat['participantDetails'] = {};
    const unreadCounts: { [uid: string]: number } = {};

    allMembers.forEach((m) => {
      participantDetails[m.uid] = {
        uid: m.uid,
        displayName: m.displayName,
        username: m.username,
        photoURL: m.photoURL,
      };
      unreadCounts[m.uid] = 0;
    });

    const newChat: Chat = {
      chatId,
      isGroup: true,
      groupName: groupName.trim(),
      groupDescription: groupDescription.trim(),
      groupImage:
        groupImage ||
        `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(groupName)}`,
      participants: allMembers.map((m) => m.uid),
      participantDetails,
      adminIds: [currentUser.uid],
      createdBy: currentUser.uid,
      unreadCounts,
      typing: {},
      pinnedBy: [],
      archivedBy: [],
      mutedBy: [],
      createdAt: now,
      updatedAt: now,
    };

    try {
      await setDoc(chatDocRef, newChat);
      return newChat;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}`);
    }
  },

  async sendMessage(
    chatId: string,
    sender: UserProfile,
    payload: {
      text: string;
      type: Message['type'];
      mediaUrl?: string;
      mediaName?: string;
      mediaSize?: number;
      audioDuration?: number;
      replyTo?: Message['replyTo'];
    }
  ): Promise<Message> {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const messageDocRef = doc(db, 'chats', chatId, 'messages', messageId);
    const chatDocRef = doc(db, 'chats', chatId);
    const now = new Date().toISOString();

    const message: Message = {
      messageId,
      chatId,
      senderId: sender.uid,
      senderName: sender.displayName,
      senderPhoto: sender.photoURL,
      text: payload.text || '',
      type: payload.type,
      mediaUrl: payload.mediaUrl,
      mediaName: payload.mediaName,
      mediaSize: payload.mediaSize,
      audioDuration: payload.audioDuration,
      status: 'sent',
      readBy: [sender.uid],
      replyTo: payload.replyTo || null,
      reactions: {},
      createdAt: now,
      updatedAt: now,
    };

    try {
      // 1. Create message
      await setDoc(messageDocRef, message);

      // 2. Update chat last message & unread count
      const chatSnap = await getDoc(chatDocRef);
      if (chatSnap.exists()) {
        const chatData = chatSnap.data() as Chat;
        const currentUnreads = chatData.unreadCounts || {};
        const newUnreads: { [uid: string]: number } = { ...currentUnreads };

        chatData.participants.forEach((pId) => {
          if (pId !== sender.uid) {
            newUnreads[pId] = (newUnreads[pId] || 0) + 1;
          }
        });

        const lastMessage: LastMessageInfo = {
          text:
            payload.type === 'text'
              ? payload.text
              : payload.type === 'image'
              ? '📷 Photo'
              : payload.type === 'video'
              ? '🎥 Video'
              : payload.type === 'audio'
              ? '🎤 Voice Message'
              : '📎 Document',
          senderId: sender.uid,
          senderName: sender.displayName,
          timestamp: now,
          type: payload.type,
          status: 'sent',
        };

        const currentTyping = { ...(chatData.typing || {}) };
        delete currentTyping[sender.uid];

        await updateDoc(chatDocRef, {
          lastMessage,
          unreadCounts: newUnreads,
          typing: currentTyping,
          updatedAt: now,
        });
      }

      return message;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}/messages/${messageId}`);
    }
  },

  async markAsRead(chatId: string, userId: string): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      if (!chat.unreadCounts || chat.unreadCounts[userId] === 0) return;

      const updatedCounts = { ...chat.unreadCounts, [userId]: 0 };
      await updateDoc(chatDocRef, {
        unreadCounts: updatedCounts,
      });

      // Also mark messages as read in message subcollection if not read
      const messagesRef = collection(db, 'chats', chatId, 'messages');
      const q = query(messagesRef, orderBy('createdAt', 'desc'), where('senderId', '!=', userId));
      const msgSnaps = await getDocs(q);
      for (const mDoc of msgSnaps.docs) {
        const m = mDoc.data() as Message;
        if (!m.readBy?.includes(userId)) {
          await updateDoc(mDoc.ref, {
            readBy: [...(m.readBy || []), userId],
            status: 'read',
          });
        }
      }
    } catch (err) {
      // Non-critical background read receipt
      console.warn('Read receipt sync error:', err);
    }
  },

  async setTyping(chatId: string, userId: string, isTyping: boolean): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const typingMap = { ...(chat.typing || {}) };

      if (isTyping) {
        typingMap[userId] = true;
      } else {
        delete typingMap[userId];
      }

      await updateDoc(chatDocRef, { typing: typingMap });
    } catch (err) {
      console.warn('Typing status update failed:', err);
    }
  },

  async editMessage(chatId: string, messageId: string, newText: string): Promise<void> {
    const messageDocRef = doc(db, 'chats', chatId, 'messages', messageId);
    try {
      await updateDoc(messageDocRef, {
        text: newText,
        isEdited: true,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
    }
  },

  async deleteMessage(chatId: string, messageId: string): Promise<void> {
    const messageDocRef = doc(db, 'chats', chatId, 'messages', messageId);
    try {
      await updateDoc(messageDocRef, {
        isDeleted: true,
        text: 'This message was deleted',
        mediaUrl: '',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
    }
  },

  async reactToMessage(chatId: string, messageId: string, userId: string, emoji: string): Promise<void> {
    const messageDocRef = doc(db, 'chats', chatId, 'messages', messageId);
    try {
      const snap = await getDoc(messageDocRef);
      if (!snap.exists()) return;
      const msg = snap.data() as Message;
      const currentReactions = { ...(msg.reactions || {}) };

      if (currentReactions[userId] === emoji) {
        delete currentReactions[userId]; // Toggle off if already clicked
      } else {
        currentReactions[userId] = emoji;
      }

      await updateDoc(messageDocRef, {
        reactions: currentReactions,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
    }
  },

  async togglePinChat(chatId: string, userId: string, isPinned: boolean): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const list = chat.pinnedBy || [];
      const updated = isPinned ? Array.from(new Set([...list, userId])) : list.filter((id) => id !== userId);
      await updateDoc(chatDocRef, { pinnedBy: updated });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
    }
  },

  async toggleArchiveChat(chatId: string, userId: string, isArchived: boolean): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const list = chat.archivedBy || [];
      const updated = isArchived ? Array.from(new Set([...list, userId])) : list.filter((id) => id !== userId);
      await updateDoc(chatDocRef, { archivedBy: updated });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
    }
  },

  async toggleMuteChat(chatId: string, userId: string, isMuted: boolean): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const list = chat.mutedBy || [];
      const updated = isMuted ? Array.from(new Set([...list, userId])) : list.filter((id) => id !== userId);
      await updateDoc(chatDocRef, { mutedBy: updated });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
    }
  },

  async addGroupMember(chatId: string, newMember: UserProfile): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const participants = Array.from(new Set([...chat.participants, newMember.uid]));
      const details = {
        ...chat.participantDetails,
        [newMember.uid]: {
          uid: newMember.uid,
          displayName: newMember.displayName,
          username: newMember.username,
          photoURL: newMember.photoURL,
        },
      };

      await updateDoc(chatDocRef, {
        participants,
        participantDetails: details,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
    }
  },

  async removeGroupMember(chatId: string, memberUid: string): Promise<void> {
    const chatDocRef = doc(db, 'chats', chatId);
    try {
      const snap = await getDoc(chatDocRef);
      if (!snap.exists()) return;
      const chat = snap.data() as Chat;
      const participants = chat.participants.filter((id) => id !== memberUid);
      const details = { ...chat.participantDetails };
      delete details[memberUid];

      await updateDoc(chatDocRef, {
        participants,
        participantDetails: details,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
    }
  },
};
