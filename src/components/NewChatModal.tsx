import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/userService';
import { chatService } from '../services/chatService';
import { UserProfile, Chat } from '../types';
import {
  X,
  Search,
  Users,
  UserPlus,
  Check,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChat: (chat: Chat) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({ isOpen, onClose, onSelectChat }) => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'direct' | 'group'>('direct');
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);

  // Group creation state
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  useEffect(() => {
    if (!isOpen || !profile) return;
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const results = await userService.searchUsers(searchQuery, profile.uid);
        setUsers(results);
      } catch (err) {
        console.error('Error fetching users:', err);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(fetchUsers, 250);
    return () => clearTimeout(timer);
  }, [isOpen, searchQuery, profile]);

  if (!isOpen || !profile) return null;

  const handleStartDirectChat = async (targetUser: UserProfile) => {
    try {
      setLoading(true);
      const chat = await chatService.getOrCreateDirectChat(profile, targetUser);
      onSelectChat(chat);
      onClose();
    } catch (err) {
      console.error('Failed to start chat:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSelectUser = (uid: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedUserIds.length === 0) return;

    setCreatingGroup(true);
    try {
      const selectedProfiles = users.filter((u) => selectedUserIds.includes(u.uid));
      const newGroup = await chatService.createGroupChat(
        profile,
        groupName,
        groupDescription,
        '',
        selectedProfiles
      );
      onSelectChat(newGroup);
      onClose();
    } catch (err) {
      console.error('Failed to create group:', err);
    } finally {
      setCreatingGroup(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 bg-emerald-600 dark:bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            {activeTab === 'direct' ? (
              <UserPlus className="w-5 h-5 text-emerald-100" />
            ) : (
              <Users className="w-5 h-5 text-emerald-100" />
            )}
            <h2 className="font-semibold text-lg">
              {activeTab === 'direct' ? 'New Conversation' : 'Create New Group'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/20 transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-1">
          <button
            onClick={() => setActiveTab('direct')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'direct'
                ? 'bg-white dark:bg-zinc-850 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Direct Message
          </button>
          <button
            onClick={() => setActiveTab('group')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'group'
                ? 'bg-white dark:bg-zinc-850 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            New Group Chat
          </button>
        </div>

        {activeTab === 'direct' ? (
          <div className="flex flex-col flex-1 overflow-hidden p-4">
            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute left-3 top-3 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search by name, username or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-sm border-0 focus:ring-2 focus:ring-emerald-500 text-zinc-900 dark:text-white placeholder-zinc-400"
              />
            </div>

            {/* User List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {loading ? (
                <div className="flex items-center justify-center py-10 text-zinc-400 text-sm gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  Searching contacts...
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-12 text-zinc-400">
                  <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-40 text-emerald-500" />
                  <p className="text-sm font-medium">No contacts found</p>
                  <p className="text-xs mt-1">Try another search term or invite friends to Chatly.</p>
                </div>
              ) : (
                users.map((u) => (
                  <button
                    key={u.uid}
                    onClick={() => handleStartDirectChat(u)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-all text-left border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700"
                  >
                    <div className="relative">
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        className="w-11 h-11 rounded-full object-cover bg-zinc-200 dark:bg-zinc-700"
                      />
                      {u.isOnline && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white dark:border-zinc-900" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                          {u.displayName}
                        </span>
                        <span className="text-[11px] text-zinc-400 font-mono">@{u.username}</span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {u.about || 'Available on Chatly'}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateGroup} className="flex flex-col flex-1 overflow-hidden p-4">
            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Group Subject *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Engineering Team, Weekend Hike"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-sm border-0 focus:ring-2 focus:ring-emerald-500 text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Group Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="What is this group about?"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-sm border-0 focus:ring-2 focus:ring-emerald-500 text-zinc-900 dark:text-white"
                />
              </div>

              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Select Participants ({selectedUserIds.length} selected)
              </div>
            </div>

            {/* User Checklist */}
            <div className="flex-1 overflow-y-auto space-y-1 pr-1 border border-zinc-200 dark:border-zinc-800 rounded-xl p-2 bg-zinc-50/50 dark:bg-zinc-950/40">
              {users.map((u) => {
                const isSelected = selectedUserIds.includes(u.uid);
                return (
                  <div
                    key={u.uid}
                    onClick={() => handleToggleSelectUser(u.uid)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30'
                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                          {u.displayName}
                        </div>
                        <div className="text-[11px] text-zinc-400">@{u.username}</div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-zinc-300 dark:border-zinc-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingGroup || !groupName.trim() || selectedUserIds.length === 0}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5 transition-colors"
              >
                {creatingGroup ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Creating...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" /> Create Group ({selectedUserIds.length})
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
