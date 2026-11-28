import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Chat, StatusItem } from '../types';
import {
  MessageSquare,
  Search,
  Plus,
  Settings,
  CircleDashed,
  Pin,
  VolumeX,
  Check,
  CheckCheck,
  X,
  Users,
  Archive,
} from 'lucide-react';

interface SidebarProps {
  chats: Chat[];
  activeChat: Chat | null;
  statuses: StatusItem[];
  onSelectChat: (chat: Chat) => void;
  onOpenNewChat: () => void;
  onOpenStatusViewer: (userId?: string) => void;
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  chats,
  activeChat,
  statuses,
  onSelectChat,
  onOpenNewChat,
  onOpenStatusViewer,
  onOpenSettings,
}) => {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'groups' | 'archived'>('all');

  if (!profile) return null;

  // Filter chats by tab and query
  const filteredChats = chats.filter((chat) => {
    const isArchived = chat.archivedBy?.includes(profile.uid);

    // Tab filter
    if (filterTab === 'archived') {
      if (!isArchived) return false;
    } else {
      if (isArchived) return false; // Hide archived in regular tabs
      if (filterTab === 'unread') {
        const unread = (chat.unreadCounts && chat.unreadCounts[profile.uid]) || 0;
        if (unread === 0) return false;
      } else if (filterTab === 'groups') {
        if (!chat.isGroup) return false;
      }
    }

    // Query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (chat.isGroup) {
        return chat.groupName?.toLowerCase().includes(q);
      } else {
        const otherId = chat.participants.find((id) => id !== profile.uid);
        const details = otherId && chat.participantDetails ? chat.participantDetails[otherId] : null;
        return (
          details?.displayName.toLowerCase().includes(q) ||
          details?.username.toLowerCase().includes(q)
        );
      }
    }

    return true;
  });

  // Sort: pinned first, then by updatedAt
  const sortedChats = [...filteredChats].sort((a, b) => {
    const aPinned = a.pinnedBy?.includes(profile.uid) ? 1 : 0;
    const bPinned = b.pinnedBy?.includes(profile.uid) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  // Calculate unread totals for badges
  const totalUnreadCount = chats.reduce((acc, c) => {
    return acc + ((c.unreadCounts && c.unreadCounts[profile.uid]) || 0);
  }, 0);

  const hasNewStatus = statuses.some((s) => s.userId !== profile.uid && !s.viewers?.includes(profile.uid));

  const formatChatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 3600 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className="w-full md:w-96 lg:w-[420px] h-full border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col shrink-0 select-none">
      {/* Top Header */}
      <div className="h-16 px-4 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSettings}
            className="relative group transition-transform hover:scale-105"
            title="Profile & Settings"
          >
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
            />
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white dark:border-zinc-900" />
          </button>
          <div>
            <h1 className="font-bold text-sm tracking-tight text-zinc-900 dark:text-white flex items-center gap-1.5">
              Chatly
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
              {profile.displayName.split(' ')[0]}
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-1">
          {/* Status / Stories button */}
          <button
            onClick={() => onOpenStatusViewer()}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 relative transition-colors"
            title="Stories & Status"
          >
            <CircleDashed className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            {hasNewStatus && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
            )}
          </button>

          {/* New Chat Button */}
          <button
            onClick={onOpenNewChat}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="New Chat or Group"
          >
            <Plus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </button>

          {/* Settings Button */}
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="p-3 bg-white dark:bg-zinc-900">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search or start new chat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-2 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl text-xs border-0 focus:ring-2 focus:ring-emerald-500 text-zinc-900 dark:text-white placeholder-zinc-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs (All, Unread, Groups, Archived) */}
      <div className="flex items-center gap-1.5 px-3 pb-2 text-xs font-semibold overflow-x-auto no-scrollbar">
        <button
          onClick={() => setFilterTab('all')}
          className={`px-3 py-1 rounded-full transition-all shrink-0 ${
            filterTab === 'all'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200'
          }`}
        >
          All
        </button>
        <button
          onClick={() => setFilterTab('unread')}
          className={`px-3 py-1 rounded-full transition-all flex items-center gap-1 shrink-0 ${
            filterTab === 'unread'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200'
          }`}
        >
          Unread
          {totalUnreadCount > 0 && (
            <span
              className={`text-[10px] px-1.5 rounded-full ${
                filterTab === 'unread'
                  ? 'bg-white text-emerald-700'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {totalUnreadCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setFilterTab('groups')}
          className={`px-3 py-1 rounded-full transition-all flex items-center gap-1 shrink-0 ${
            filterTab === 'groups'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200'
          }`}
        >
          <Users className="w-3 h-3" /> Groups
        </button>
        <button
          onClick={() => setFilterTab('archived')}
          className={`px-3 py-1 rounded-full transition-all flex items-center gap-1 shrink-0 ${
            filterTab === 'archived'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200'
          }`}
        >
          <Archive className="w-3 h-3" /> Archived
        </button>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/40">
        {sortedChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 p-6 text-center text-zinc-400">
            <MessageSquare className="w-10 h-10 mb-2 opacity-30 text-emerald-500" />
            <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              No conversations found
            </p>
            <p className="text-[11px] mt-1 text-zinc-400">
              {searchQuery ? 'Try another search term' : 'Click the "+" button to start a new chat!'}
            </p>
            {!searchQuery && (
              <button
                onClick={onOpenNewChat}
                className="mt-3 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
              >
                Start New Chat
              </button>
            )}
          </div>
        ) : (
          sortedChats.map((chat) => {
            const isSelected = activeChat?.chatId === chat.chatId;
            const unread = (chat.unreadCounts && chat.unreadCounts[profile.uid]) || 0;
            const isPinned = chat.pinnedBy?.includes(profile.uid);
            const isMuted = chat.mutedBy?.includes(profile.uid);

            let chatTitle = '';
            let chatAvatar = '';
            let isOnline = false;

            if (chat.isGroup) {
              chatTitle = chat.groupName || 'Group Chat';
              chatAvatar =
                chat.groupImage ||
                `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(chatTitle)}`;
            } else {
              const otherUserId = chat.participants.find((id) => id !== profile.uid);
              const details =
                otherUserId && chat.participantDetails ? chat.participantDetails[otherUserId] : null;
              chatTitle = details?.displayName || 'Direct Message';
              chatAvatar =
                details?.photoURL ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherUserId}`;
            }

            // Typing status check
            const someoneIsTyping =
              chat.typing &&
              Object.entries(chat.typing).some(([uid, typing]) => typing && uid !== profile.uid);

            return (
              <div
                key={chat.chatId}
                onClick={() => onSelectChat(chat)}
                className={`flex items-center gap-3 p-3.5 cursor-pointer transition-colors relative ${
                  isSelected
                    ? 'bg-zinc-100 dark:bg-zinc-800'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-850/60'
                }`}
              >
                {/* Avatar with indicator */}
                <div className="relative shrink-0">
                  <img
                    src={chatAvatar}
                    alt={chatTitle}
                    className="w-12 h-12 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800"
                  />
                  {chat.isGroup ? (
                    <span className="absolute -bottom-0.5 -right-0.5 bg-emerald-600 text-white rounded-full p-0.5 border-2 border-white dark:border-zinc-900">
                      <Users className="w-2.5 h-2.5" />
                    </span>
                  ) : isOnline ? (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white dark:border-zinc-900" />
                  ) : null}
                </div>

                {/* Conversation Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-xs text-zinc-900 dark:text-white truncate">
                      {chatTitle}
                    </span>
                    <span
                      className={`text-[10px] shrink-0 font-medium ${
                        unread > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-zinc-400'
                      }`}
                    >
                      {formatChatTime(chat.lastMessage?.timestamp || chat.updatedAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate flex items-center gap-1">
                      {someoneIsTyping ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold italic flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                          typing...
                        </span>
                      ) : (
                        <>
                          {chat.lastMessage?.senderId === profile.uid && (
                            <span className="shrink-0">
                              {chat.lastMessage.status === 'read' ? (
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-zinc-400" />
                              )}
                            </span>
                          )}
                          <span className="truncate">{chat.lastMessage?.text || 'Drafted conversation'}</span>
                        </>
                      )}
                    </div>

                    {/* Status Icons & Unread Badge */}
                    <div className="flex items-center gap-1 shrink-0">
                      {isMuted && <VolumeX className="w-3.5 h-3.5 text-zinc-400" />}
                      {isPinned && <Pin className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />}
                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
