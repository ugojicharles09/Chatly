import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { chatService } from '../services/chatService';
import { userService } from '../services/userService';
import { Chat, Message, UserProfile } from '../types';
import {
  X,
  Phone,
  Video,
  Shield,
  UserX,
  UserCheck,
  LogOut,
  Image as ImageIcon,
  FileText,
  Mic,
  Users,
  UserPlus,
  Trash2,
} from 'lucide-react';

interface RightSidebarProps {
  chat: Chat;
  messages: Message[];
  allUsers: UserProfile[];
  onClose: () => void;
  onStartCall: (callType: 'voice' | 'video') => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  chat,
  messages,
  allUsers,
  onClose,
  onStartCall,
}) => {
  const { profile } = useAuth();
  const [activeMediaTab, setActiveMediaTab] = useState<'media' | 'docs' | 'audio'>('media');
  const [showAddMember, setShowAddMember] = useState(false);

  if (!profile) return null;

  // For 1-on-1 chat: get the other user's info
  const otherUserId = chat.participants.find((id) => id !== profile.uid);
  const otherUserInfo = otherUserId && chat.participantDetails ? chat.participantDetails[otherUserId] : null;

  const isBlocked = profile.blockedUsers?.includes(otherUserId || '');
  const isGroupAdmin = chat.isGroup && chat.adminIds?.includes(profile.uid);

  // Filter media from chat messages
  const mediaMessages = messages.filter((m) => m.type === 'image' || m.type === 'video');
  const docMessages = messages.filter((m) => m.type === 'document');
  const audioMessages = messages.filter((m) => m.type === 'audio');

  const handleToggleBlock = async () => {
    if (!otherUserId) return;
    try {
      await userService.toggleBlockUser(profile.uid, otherUserId, !isBlocked);
    } catch (err) {
      console.error('Failed to toggle block:', err);
    }
  };

  const handleLeaveGroup = async () => {
    if (!chat.isGroup) return;
    try {
      await chatService.removeGroupMember(chat.chatId, profile.uid);
      onClose();
    } catch (err) {
      console.error('Failed to leave group:', err);
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    try {
      await chatService.removeGroupMember(chat.chatId, memberUid);
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  const handleAddMember = async (user: UserProfile) => {
    try {
      await chatService.addGroupMember(chat.chatId, user);
      setShowAddMember(false);
    } catch (err) {
      console.error('Failed to add member:', err);
    }
  };

  const availableToAdd = allUsers.filter((u) => !chat.participants.includes(u.uid));

  return (
    <div className="w-80 h-full border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col z-20 shrink-0">
      {/* Header */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
        <h3 className="font-semibold text-sm text-zinc-900 dark:text-white">
          {chat.isGroup ? 'Group Info' : 'Contact Info'}
        </h3>
        <button
          onClick={onClose}
          className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Profile Card */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3">
            <img
              src={
                chat.isGroup
                  ? chat.groupImage || 'https://api.dicebear.com/7.x/identicon/svg?seed=group'
                  : otherUserInfo?.photoURL ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherUserId}`
              }
              alt="Avatar"
              className="w-24 h-24 rounded-full object-cover border-4 border-emerald-500/30 shadow-md"
            />
          </div>

          <h2 className="text-base font-bold text-zinc-900 dark:text-white">
            {chat.isGroup ? chat.groupName : otherUserInfo?.displayName || 'Chatly Contact'}
          </h2>

          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
            {chat.isGroup ? `${chat.participants.length} participants` : `@${otherUserInfo?.username}`}
          </p>

          {!chat.isGroup && (
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => onStartCall('voice')}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-xl text-xs font-semibold transition-colors"
              >
                <Phone className="w-3.5 h-3.5" /> Voice
              </button>
              <button
                onClick={() => onStartCall('video')}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-xl text-xs font-semibold transition-colors"
              >
                <Video className="w-3.5 h-3.5" /> Video
              </button>
            </div>
          )}
        </div>

        {/* About / Description */}
        <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl">
          <h4 className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold mb-1">
            {chat.isGroup ? 'Description' : 'About'}
          </h4>
          <p className="text-xs text-zinc-700 dark:text-zinc-300">
            {chat.isGroup
              ? chat.groupDescription || 'No description provided.'
              : 'Available on Chatly for real-time messaging.'}
          </p>
        </div>

        {/* Group Participants List */}
        {chat.isGroup && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                Participants ({chat.participants.length})
              </h4>
              {isGroupAdmin && (
                <button
                  onClick={() => setShowAddMember(true)}
                  className="text-xs text-emerald-600 font-semibold flex items-center gap-1 hover:underline"
                >
                  <UserPlus className="w-3 h-3" /> Add
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {chat.participants.map((uid) => {
                const member = chat.participantDetails?.[uid];
                const isAdmin = chat.adminIds?.includes(uid);
                const isMe = uid === profile.uid;

                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={
                          member?.photoURL ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${uid}`
                        }
                        alt="Member"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-1">
                          {member?.displayName || 'Member'}
                          {isMe && <span className="text-[10px] text-zinc-400">(You)</span>}
                        </div>
                        <div className="text-[10px] text-zinc-400">@{member?.username || uid}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isAdmin && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-semibold rounded">
                          Admin
                        </span>
                      )}
                      {isGroupAdmin && !isMe && (
                        <button
                          onClick={() => handleRemoveMember(uid)}
                          title="Remove from group"
                          className="p-1 hover:text-red-500 text-zinc-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Media / Docs / Audio Tabs */}
        <div>
          <div className="flex border-b border-zinc-200 dark:border-zinc-800 mb-3 text-xs">
            <button
              onClick={() => setActiveMediaTab('media')}
              className={`flex-1 pb-2 font-semibold flex items-center justify-center gap-1 ${
                activeMediaTab === 'media'
                  ? 'border-b-2 border-emerald-600 text-emerald-600'
                  : 'text-zinc-400 hover:text-zinc-600'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" /> Media ({mediaMessages.length})
            </button>
            <button
              onClick={() => setActiveMediaTab('docs')}
              className={`flex-1 pb-2 font-semibold flex items-center justify-center gap-1 ${
                activeMediaTab === 'docs'
                  ? 'border-b-2 border-emerald-600 text-emerald-600'
                  : 'text-zinc-400 hover:text-zinc-600'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Docs ({docMessages.length})
            </button>
            <button
              onClick={() => setActiveMediaTab('audio')}
              className={`flex-1 pb-2 font-semibold flex items-center justify-center gap-1 ${
                activeMediaTab === 'audio'
                  ? 'border-b-2 border-emerald-600 text-emerald-600'
                  : 'text-zinc-400 hover:text-zinc-600'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> Audio ({audioMessages.length})
            </button>
          </div>

          {activeMediaTab === 'media' && (
            <div className="grid grid-cols-3 gap-1.5">
              {mediaMessages.length === 0 ? (
                <div className="col-span-3 text-center py-6 text-zinc-400 text-xs">
                  No photos or videos shared yet
                </div>
              ) : (
                mediaMessages.map((m) => (
                  <a
                    key={m.messageId}
                    href={m.mediaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="aspect-square rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 hover:opacity-90 transition-opacity"
                  >
                    <img src={m.mediaUrl} alt="Shared" className="w-full h-full object-cover" />
                  </a>
                ))
              )}
            </div>
          )}

          {activeMediaTab === 'docs' && (
            <div className="space-y-1.5">
              {docMessages.length === 0 ? (
                <div className="text-center py-6 text-zinc-400 text-xs">No documents shared</div>
              ) : (
                docMessages.map((m) => (
                  <a
                    key={m.messageId}
                    href={m.mediaUrl}
                    download={m.mediaName}
                    className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2 text-xs truncate"
                  >
                    <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate text-zinc-800 dark:text-zinc-200">
                      {m.mediaName || 'Document'}
                    </span>
                  </a>
                ))
              )}
            </div>
          )}

          {activeMediaTab === 'audio' && (
            <div className="space-y-1.5">
              {audioMessages.length === 0 ? (
                <div className="text-center py-6 text-zinc-400 text-xs">
                  No voice messages recorded
                </div>
              ) : (
                audioMessages.map((m) => (
                  <div
                    key={m.messageId}
                    className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 flex items-center gap-2 text-xs"
                  >
                    <Mic className="w-4 h-4 text-emerald-600" />
                    <span className="text-zinc-700 dark:text-zinc-300">
                      Voice note ({m.audioDuration || 1}s)
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Actions (Block / Leave) */}
        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          {!chat.isGroup ? (
            <button
              onClick={handleToggleBlock}
              className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                isBlocked
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                  : 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100'
              }`}
            >
              {isBlocked ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
              {isBlocked ? 'Unblock Contact' : 'Block Contact'}
            </button>
          ) : (
            <button
              onClick={handleLeaveGroup}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave Group
            </button>
          )}
        </div>
      </div>

      {/* Add Member Modal Popup */}
      {showAddMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-sm text-zinc-900 dark:text-white">
                Add Participant
              </h4>
              <button
                onClick={() => setShowAddMember(false)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {availableToAdd.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  All registered contacts are already in this group.
                </p>
              ) : (
                availableToAdd.map((u) => (
                  <button
                    key={u.uid}
                    onClick={() => handleAddMember(u)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                  >
                    <img src={u.photoURL} alt={u.displayName} className="w-8 h-8 rounded-full" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                        {u.displayName}
                      </div>
                      <div className="text-[10px] text-zinc-400">@{u.username}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
