export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'document';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';
export type CallType = 'voice' | 'video';
export type CallStatus = 'calling' | 'ongoing' | 'ended' | 'rejected' | 'missed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  photoURL: string;
  about: string;
  phoneNumber?: string;
  isOnline: boolean;
  lastSeen: string;
  blockedUsers?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatReplyPreview {
  messageId: string;
  senderName: string;
  text: string;
  type: MessageType;
}

export interface MessageReaction {
  [userId: string]: string; // userId -> emoji
}

export interface Message {
  messageId: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  text: string;
  type: MessageType;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: number;
  audioDuration?: number;
  status: MessageStatus;
  readBy?: string[];
  replyTo?: ChatReplyPreview | null;
  reactions?: MessageReaction;
  isEdited?: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ChatParticipantInfo {
  uid: string;
  displayName: string;
  username: string;
  photoURL: string;
}

export interface LastMessageInfo {
  text: string;
  senderId: string;
  senderName: string;
  timestamp: string;
  type: MessageType;
  status: MessageStatus;
}

export interface Chat {
  chatId: string;
  isGroup: boolean;
  participants: string[];
  participantDetails?: { [uid: string]: ChatParticipantInfo };
  groupName?: string;
  groupDescription?: string;
  groupImage?: string;
  adminIds?: string[];
  createdBy: string;
  lastMessage?: LastMessageInfo | null;
  unreadCounts?: { [uid: string]: number };
  typing?: { [uid: string]: boolean };
  pinnedBy?: string[];
  archivedBy?: string[];
  mutedBy?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StatusItem {
  statusId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  type: 'text' | 'image' | 'video';
  content: string; // text or media base64/url
  caption?: string;
  backgroundColor?: string;
  viewers?: string[];
  createdAt: string;
  expiresAt: string;
}

export interface CallSession {
  callId: string;
  callerId: string;
  callerName: string;
  callerPhoto?: string;
  receiverId: string;
  receiverName: string;
  receiverPhoto?: string;
  callType: CallType;
  status: CallStatus;
  offer?: string;
  answer?: string;
  callerCandidates?: any[];
  receiverCandidates?: any[];
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
}
