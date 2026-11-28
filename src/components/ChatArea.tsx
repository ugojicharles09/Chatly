import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { chatService } from '../services/chatService';
import { soundEffects, VoiceRecorder } from '../utils/audioUtils';
import { Chat, Message, MessageType, ChatReplyPreview } from '../types';
import {
  Phone,
  Video,
  Search,
  MoreVertical,
  Paperclip,
  Smile,
  Mic,
  Send,
  Check,
  CheckCheck,
  Reply,
  Copy,
  Edit2,
  Trash2,
  X,
  Play,
  Pause,
  FileText,
  Image as ImageIcon,
  ArrowLeft,
  Info,
  Clock,
  Square,
  ChevronUp,
  ChevronDown,
  Filter,
} from 'lucide-react';

interface ChatAreaProps {
  chat: Chat;
  messages: Message[];
  onBackToSidebar?: () => void;
  onToggleInfo: () => void;
  onStartCall: (type: 'voice' | 'video') => void;
}

const COMMON_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const QUICK_EMOJIS = ['😊', '😂', '❤️', '🔥', '👍', '🎉', '👏', '😍', '🙌', '💯', '🚀', '✨', '👌', '😎', '🥳', '🤔', '🙏', '💪'];

export const ChatArea: React.FC<ChatAreaProps> = ({
  chat,
  messages,
  onBackToSidebar,
  onToggleInfo,
  onStartCall,
}) => {
  const { profile } = useAuth();
  const { wallpaper, isDarkMode, soundEnabled } = useTheme();

  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatReplyPreview | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [isSearchingInChat, setIsSearchingInChat] = useState(false);
  const [chatSearchTerm, setChatSearchTerm] = useState('');
  const [searchFilterMode, setSearchFilterMode] = useState<'filter' | 'all'>('filter');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const messageRefs = useRef<{ [messageId: string]: HTMLDivElement | null }>({});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const voiceRecorderRef = useRef<VoiceRecorder | null>(null);
  const recordingTimerRef = useRef<any>(null);

  // Audio player state
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioElementsRef = useRef<{ [key: string]: HTMLAudioElement }>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentTypeRef = useRef<MessageType>('image');

  // Contact info
  const otherUserId = !chat.isGroup ? chat.participants.find((id) => id !== profile?.uid) : null;
  const otherUserInfo = otherUserId && chat.participantDetails ? chat.participantDetails[otherUserId] : null;

  const chatTitle = chat.isGroup
    ? chat.groupName
    : otherUserInfo?.displayName || 'Chatly Contact';
  const chatAvatar = chat.isGroup
    ? chat.groupImage || 'https://api.dicebear.com/7.x/identicon/svg?seed=group'
    : otherUserInfo?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherUserId}`;

  // Mark chat as read
  useEffect(() => {
    if (chat && profile?.uid) {
      chatService.markAsRead(chat.chatId, profile.uid);
    }
  }, [chat?.chatId, messages.length, profile?.uid]);

  // Auto-scroll to bottom only when not searching
  useEffect(() => {
    if (!chatSearchTerm.trim()) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, chatSearchTerm]);

  // Typing debounce
  useEffect(() => {
    if (!profile?.uid || !chat.chatId) return;

    if (inputText.trim()) {
      chatService.setTyping(chat.chatId, profile.uid, true);
    }

    const timer = setTimeout(() => {
      chatService.setTyping(chat.chatId, profile.uid, false);
    }, 2000);

    return () => clearTimeout(timer);
  }, [inputText, chat.chatId, profile?.uid]);

  // Calculate matching messages
  const matchingMessages = React.useMemo(() => {
    const term = chatSearchTerm.trim().toLowerCase();
    if (!term) return [];
    return messages.filter((m) => {
      const textMatch = m.text?.toLowerCase().includes(term);
      const fileMatch = m.mediaName?.toLowerCase().includes(term);
      return textMatch || fileMatch;
    });
  }, [messages, chatSearchTerm]);

  // Reset active match index on term change
  useEffect(() => {
    setActiveMatchIndex(0);
  }, [chatSearchTerm]);

  // Displayed messages: filtered or full conversation with highlights
  const displayedMessages = React.useMemo(() => {
    if (!chatSearchTerm.trim() || searchFilterMode === 'all') {
      return messages;
    }
    return matchingMessages;
  }, [messages, matchingMessages, chatSearchTerm, searchFilterMode]);

  const activeMatchedMessage = matchingMessages[activeMatchIndex] || null;

  const scrollToMatch = (index: number) => {
    const target = matchingMessages[index];
    if (target && messageRefs.current[target.messageId]) {
      messageRefs.current[target.messageId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };

  const handleNextMatch = () => {
    if (matchingMessages.length === 0) return;
    const nextIndex = (activeMatchIndex + 1) % matchingMessages.length;
    setActiveMatchIndex(nextIndex);
    scrollToMatch(nextIndex);
  };

  const handlePrevMatch = () => {
    if (matchingMessages.length === 0) return;
    const prevIndex = (activeMatchIndex - 1 + matchingMessages.length) % matchingMessages.length;
    setActiveMatchIndex(prevIndex);
    scrollToMatch(prevIndex);
  };

  // Highlight search text helper
  const renderHighlightedText = (text: string, query: string, isCurrentMatch: boolean, isMine: boolean) => {
    if (!query.trim()) return text;
    const clean = query.trim();
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark
          key={i}
          className={`px-0.5 rounded font-semibold ${
            isCurrentMatch
              ? 'bg-amber-400 text-zinc-950 ring-2 ring-amber-500 shadow-sm'
              : isMine
              ? 'bg-amber-300 text-zinc-950'
              : 'bg-yellow-200 dark:bg-yellow-500/40 text-zinc-900 dark:text-yellow-100'
          }`}
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  // Check if someone else is typing
  const typingUserNames: string[] = [];
  if (chat.typing) {
    Object.entries(chat.typing).forEach(([uid, isTyping]) => {
      if (isTyping && uid !== profile?.uid) {
        const u = chat.participantDetails?.[uid];
        typingUserNames.push(u?.displayName || 'Someone');
      }
    });
  }

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !profile) return;

    const text = inputText.trim();
    setInputText('');
    const reply = replyingTo;
    setReplyingTo(null);
    setShowEmojiPicker(false);

    try {
      await chatService.sendMessage(chat.chatId, profile, {
        text,
        type: 'text',
        replyTo: reply,
      });

      if (soundEnabled) {
        soundEffects.playMessageSent();
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleStartVoiceRecording = async () => {
    try {
      const recorder = new VoiceRecorder();
      await recorder.start();
      voiceRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingSeconds(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      alert(err?.message || 'Could not access microphone.');
    }
  };

  const handleStopAndSendVoice = async () => {
    if (!voiceRecorderRef.current || !profile) return;
    clearInterval(recordingTimerRef.current);

    try {
      const { dataUrl, duration } = await voiceRecorderRef.current.stop();
      setIsRecording(false);

      await chatService.sendMessage(chat.chatId, profile, {
        text: 'Voice message',
        type: 'audio',
        mediaUrl: dataUrl,
        audioDuration: duration,
        replyTo: replyingTo,
      });

      setReplyingTo(null);
      if (soundEnabled) soundEffects.playMessageSent();
    } catch (err) {
      console.error('Failed to record audio:', err);
      setIsRecording(false);
    }
  };

  const handleCancelVoiceRecording = () => {
    if (voiceRecorderRef.current) {
      voiceRecorderRef.current.cancel();
    }
    clearInterval(recordingTimerRef.current);
    setIsRecording(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    const fileType = attachmentTypeRef.current;
    const reader = new FileReader();

    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setShowAttachmentMenu(false);

      try {
        await chatService.sendMessage(chat.chatId, profile, {
          text: file.name,
          type: fileType,
          mediaUrl: dataUrl,
          mediaName: file.name,
          mediaSize: file.size,
          replyTo: replyingTo,
        });

        setReplyingTo(null);
        if (soundEnabled) soundEffects.playMessageSent();
      } catch (err) {
        console.error('Failed to send attachment:', err);
      }
    };

    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const triggerAttachment = (type: MessageType) => {
    attachmentTypeRef.current = type;
    if (fileInputRef.current) {
      if (type === 'image') fileInputRef.current.accept = 'image/*';
      else if (type === 'video') fileInputRef.current.accept = 'video/*';
      else fileInputRef.current.accept = '*/*';
      fileInputRef.current.click();
    }
  };

  const handleTogglePlayAudio = (messageId: string, url: string) => {
    let audio = audioElementsRef.current[messageId];

    if (!audio) {
      audio = new Audio(url);
      audioElementsRef.current[messageId] = audio;
      audio.onended = () => {
        setPlayingAudioId(null);
      };
    }

    if (playingAudioId === messageId) {
      audio.pause();
      setPlayingAudioId(null);
    } else {
      // Pause any other playing audio
      if (playingAudioId && audioElementsRef.current[playingAudioId]) {
        audioElementsRef.current[playingAudioId].pause();
      }
      audio.play().catch(console.warn);
      setPlayingAudioId(messageId);
    }
  };

  const handleSaveEdit = async (messageId: string) => {
    if (!editingText.trim()) return;
    try {
      await chatService.editMessage(chat.chatId, messageId, editingText.trim());
      setEditingMessageId(null);
    } catch (err) {
      console.error('Failed to edit message:', err);
    }
  };

  const handleDelete = async (messageId: string) => {
    try {
      await chatService.deleteMessage(chat.chatId, messageId);
    } catch (err) {
      console.error('Failed to delete message:', err);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!profile) return;
    try {
      await chatService.reactToMessage(chat.chatId, messageId, profile.uid, emoji);
    } catch (err) {
      console.error('Failed to react:', err);
    }
  };

  // Group messages by day
  const groupMessagesByDate = (msgs: Message[]) => {
    const groups: { [dateStr: string]: Message[] } = {};
    msgs.forEach((m) => {
      const dateKey = new Date(m.createdAt).toDateString();
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(m);
    });
    return groups;
  };

  const grouped = groupMessagesByDate(displayedMessages);

  // Wallpaper backgrounds
  const getWallpaperClass = () => {
    if (wallpaper === 'emerald') return 'bg-emerald-50/40 dark:bg-emerald-950/20';
    if (wallpaper === 'charcoal') return 'bg-zinc-100 dark:bg-zinc-950';
    if (wallpaper === 'slate') return 'bg-slate-50 dark:bg-slate-900/60';
    return isDarkMode ? 'bg-[#0b141a]' : 'bg-[#efeae2]';
  };

  return (
    <div className="flex-1 h-full flex flex-col bg-white dark:bg-zinc-900 overflow-hidden relative">
      {/* Top Conversation Header */}
      <div className="h-16 px-4 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          {onBackToSidebar && (
            <button
              onClick={onBackToSidebar}
              className="p-1.5 -ml-1 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 md:hidden"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div
            onClick={onToggleInfo}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="relative">
              <img
                src={chatAvatar}
                alt={chatTitle}
                className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
              />
              {!chat.isGroup && otherUserInfo && (
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-zinc-900" />
              )}
            </div>

            <div>
              <h2 className="font-semibold text-sm text-zinc-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                {chatTitle}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {typingUserNames.length > 0 ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold italic">
                    {typingUserNames.join(', ')} typing...
                  </span>
                ) : chat.isGroup ? (
                  `${chat.participants.length} members`
                ) : (
                  'online • tap for info'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => onStartCall('voice')}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="Start Voice Call"
          >
            <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </button>
          <button
            onClick={() => onStartCall('video')}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="Start Video Call"
          >
            <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </button>
          <button
            onClick={() => setIsSearchingInChat(!isSearchingInChat)}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="Search in conversation"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleInfo}
            className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors"
            title="Conversation Details"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* In-Chat Search Drawer */}
      {isSearchingInChat && (
        <div className="px-4 py-2.5 bg-zinc-100 dark:bg-zinc-850 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs z-20 animate-in slide-in-from-top-2 shadow-sm">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="relative flex-1">
              <input
                ref={searchInputRef}
                type="text"
                autoFocus
                placeholder="Search messages in this chat..."
                value={chatSearchTerm}
                onChange={(e) => setChatSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (e.shiftKey) handlePrevMatch();
                    else handleNextMatch();
                  } else if (e.key === 'Escape') {
                    setIsSearchingInChat(false);
                    setChatSearchTerm('');
                  }
                }}
                className="w-full bg-white dark:bg-zinc-800 pl-3 pr-7 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {chatSearchTerm && (
                <button
                  type="button"
                  onClick={() => setChatSearchTerm('')}
                  className="absolute right-2 top-1.5 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Match Counter Badge */}
            {chatSearchTerm.trim() && (
              <span className="px-2 py-0.5 rounded-md bg-zinc-200 dark:bg-zinc-750 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                {matchingMessages.length > 0
                  ? `${activeMatchIndex + 1} of ${matchingMessages.length}`
                  : '0 matches'}
              </span>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden">
              <button
                type="button"
                onClick={handlePrevMatch}
                disabled={matchingMessages.length === 0}
                title="Previous match (Shift+Enter)"
                className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 disabled:opacity-40"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-700" />
              <button
                type="button"
                onClick={handleNextMatch}
                disabled={matchingMessages.length === 0}
                title="Next match (Enter)"
                className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 disabled:opacity-40"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Filter mode toggle */}
            <button
              type="button"
              onClick={() =>
                setSearchFilterMode((prev) => (prev === 'filter' ? 'all' : 'filter'))
              }
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                searchFilterMode === 'filter'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-zinc-200 dark:bg-zinc-750 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-300'
              }`}
              title={
                searchFilterMode === 'filter'
                  ? 'Currently filtering messages. Click to show full conversation with highlights.'
                  : 'Currently showing all messages. Click to filter only matching messages.'
              }
            >
              <Filter className="w-3 h-3" />
              {searchFilterMode === 'filter' ? 'Filtered' : 'All Messages'}
            </button>

            {/* Close Search */}
            <button
              type="button"
              onClick={() => {
                setIsSearchingInChat(false);
                setChatSearchTerm('');
              }}
              title="Close search (Esc)"
              className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Message History Container */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${getWallpaperClass()}`}>
        {/* Empty state when filtering yields 0 matches */}
        {chatSearchTerm.trim() && displayedMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center p-6 bg-white/70 dark:bg-zinc-800/70 backdrop-blur-md rounded-2xl border border-zinc-200/60 dark:border-zinc-700/60 max-w-sm mx-auto my-12 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              No matching messages
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs">
              No messages found containing &quot;{chatSearchTerm}&quot; in this conversation.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setChatSearchTerm('')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                Clear Search
              </button>
              {searchFilterMode === 'filter' && (
                <button
                  type="button"
                  onClick={() => setSearchFilterMode('all')}
                  className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-zinc-800 dark:text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
                >
                  Show All Messages
                </button>
              )}
            </div>
          </div>
        ) : (
          Object.entries(grouped).map(([dateStr, msgs]) => (
            <div key={dateStr} className="space-y-3">
              {/* Date separator badge */}
              <div className="flex justify-center my-3">
                <span className="px-3 py-1 bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md rounded-full shadow-sm text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 border border-zinc-200/50 dark:border-zinc-700/50">
                  {new Date(dateStr).toDateString() === new Date().toDateString()
                    ? 'Today'
                    : new Date(dateStr).toDateString() ===
                      new Date(Date.now() - 86400000).toDateString()
                    ? 'Yesterday'
                    : dateStr}
                </span>
              </div>

              {/* Messages in date group */}
              {msgs.map((msg) => {
                const isMine = msg.senderId === profile?.uid;
                const hasReactions = msg.reactions && Object.keys(msg.reactions).length > 0;
                const isThisActiveMatch = activeMatchedMessage?.messageId === msg.messageId;

                return (
                  <div
                    key={msg.messageId}
                    ref={(el) => {
                      messageRefs.current[msg.messageId] = el;
                    }}
                    className={`flex flex-col group relative transition-all duration-300 ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    {/* Floating Action Menu (React, Reply, Copy, Edit, Delete) */}
                    <div
                      className={`opacity-0 group-hover:opacity-100 transition-opacity absolute -top-4 z-20 flex items-center bg-white dark:bg-zinc-800 shadow-md rounded-full border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 gap-0.5 ${
                        isMine ? 'right-2' : 'left-2'
                      }`}
                    >
                      {/* Quick Reactions */}
                      {COMMON_REACTIONS.slice(0, 3).map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => handleReact(msg.messageId, emoji)}
                          className="hover:scale-125 transition-transform text-xs p-1"
                        >
                          {emoji}
                        </button>
                      ))}

                      <div className="w-[1px] h-3 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />

                      {/* Reply */}
                      <button
                        onClick={() =>
                          setReplyingTo({
                            messageId: msg.messageId,
                            senderName: msg.senderName,
                            text: msg.text,
                            type: msg.type,
                          })
                        }
                        title="Reply"
                        className="p-1 hover:text-emerald-600 text-zinc-500"
                      >
                        <Reply className="w-3 h-3" />
                      </button>

                      {/* Copy */}
                      <button
                        onClick={() => navigator.clipboard.writeText(msg.text)}
                        title="Copy text"
                        className="p-1 hover:text-emerald-600 text-zinc-500"
                      >
                        <Copy className="w-3 h-3" />
                      </button>

                      {/* Edit (if sender) */}
                      {isMine && !msg.isDeleted && msg.type === 'text' && (
                        <button
                          onClick={() => {
                            setEditingMessageId(msg.messageId);
                            setEditingText(msg.text);
                          }}
                          title="Edit message"
                          className="p-1 hover:text-emerald-600 text-zinc-500"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      )}

                      {/* Delete */}
                      {isMine && !msg.isDeleted && (
                        <button
                          onClick={() => handleDelete(msg.messageId)}
                          title="Delete message"
                          className="p-1 hover:text-red-500 text-zinc-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* Message Bubble Card */}
                    <div
                      className={`max-w-[85%] md:max-w-md lg:max-w-lg rounded-2xl p-3 shadow-sm relative transition-all duration-200 ${
                        isThisActiveMatch
                          ? 'ring-3 ring-amber-400 dark:ring-amber-500 shadow-lg scale-[1.01]'
                          : ''
                      } ${
                        isMine
                          ? 'bg-emerald-600 text-white rounded-tr-none'
                          : 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-tl-none border border-zinc-200/60 dark:border-zinc-700/60'
                      }`}
                    >
                      {/* Sender name for group chats */}
                      {chat.isGroup && !isMine && (
                        <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                          {msg.senderName}
                        </div>
                      )}

                      {/* Quoted Reply Preview */}
                      {msg.replyTo && (
                        <div
                          className={`p-2 rounded-lg text-xs mb-2 border-l-4 border-emerald-400 ${
                            isMine
                              ? 'bg-emerald-700/50 text-emerald-100'
                              : 'bg-zinc-100 dark:bg-zinc-750 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          <div className="font-bold text-[10px] text-emerald-300">
                            {msg.replyTo.senderName}
                          </div>
                          <div className="truncate text-[11px]">{msg.replyTo.text}</div>
                        </div>
                      )}

                      {/* Message Body by Type */}
                      {msg.isDeleted ? (
                        <p className="text-xs italic opacity-60">This message was deleted</p>
                      ) : editingMessageId === msg.messageId ? (
                        /* Editing form */
                        <div className="space-y-2">
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full p-2 bg-emerald-700 dark:bg-zinc-900 text-white rounded-lg text-xs resize-none"
                            rows={2}
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => setEditingMessageId(null)}
                              className="px-2 py-1 text-[10px] bg-black/20 rounded hover:bg-black/40"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleSaveEdit(msg.messageId)}
                              className="px-2 py-1 text-[10px] bg-white text-emerald-800 font-bold rounded"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : msg.type === 'text' ? (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {renderHighlightedText(
                            msg.text,
                            chatSearchTerm,
                            isThisActiveMatch,
                            isMine
                          )}
                        </p>
                      ) : msg.type === 'image' ? (
                        <div className="space-y-1">
                          <img
                            src={msg.mediaUrl}
                            alt="Shared attachment"
                            className="rounded-xl max-h-72 object-cover w-full cursor-pointer hover:opacity-95"
                            onClick={() => window.open(msg.mediaUrl, '_blank')}
                          />
                          {msg.text && msg.text !== msg.mediaName && (
                            <p className="text-sm mt-1">
                              {renderHighlightedText(
                                msg.text,
                                chatSearchTerm,
                                isThisActiveMatch,
                                isMine
                              )}
                            </p>
                          )}
                        </div>
                      ) : msg.type === 'video' ? (
                        <div className="space-y-1">
                          <video
                            src={msg.mediaUrl}
                            controls
                            className="rounded-xl max-h-72 w-full bg-black"
                          />
                          {msg.text && (
                            <p className="text-sm mt-1">
                              {renderHighlightedText(
                                msg.text,
                                chatSearchTerm,
                                isThisActiveMatch,
                                isMine
                              )}
                            </p>
                          )}
                        </div>
                      ) : msg.type === 'audio' ? (
                      /* Voice note player */
                      <div className="flex items-center gap-3 py-1">
                        <button
                          onClick={() => handleTogglePlayAudio(msg.messageId, msg.mediaUrl || '')}
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform hover:scale-105 shrink-0 ${
                            isMine
                              ? 'bg-white text-emerald-700'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {playingAudioId === msg.messageId ? (
                            <Pause className="w-5 h-5" />
                          ) : (
                            <Play className="w-5 h-5 ml-0.5" />
                          )}
                        </button>
                        <div className="flex-1">
                          {/* Simulated audio waveform */}
                          <div className="flex items-center gap-0.5 h-6">
                            {[...Array(24)].map((_, i) => (
                              <span
                                key={i}
                                className={`w-1 rounded-full transition-all ${
                                  isMine ? 'bg-white/80' : 'bg-emerald-600'
                                }`}
                                style={{
                                  height: `${Math.sin(i * 0.8) * 10 + 12}px`,
                                  opacity: playingAudioId === msg.messageId ? 1 : 0.6,
                                }}
                              />
                            ))}
                          </div>
                          <div
                            className={`text-[10px] mt-0.5 flex justify-between ${
                              isMine ? 'text-emerald-100' : 'text-zinc-500'
                            }`}
                          >
                            <span>Voice Note</span>
                            <span>{msg.audioDuration ? `0:${msg.audioDuration}` : '0:05'}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Document */
                      <a
                        href={msg.mediaUrl}
                        download={msg.mediaName}
                        className={`flex items-center gap-3 p-2 rounded-xl transition-colors ${
                          isMine
                            ? 'bg-emerald-700/60 hover:bg-emerald-700'
                            : 'bg-zinc-100 dark:bg-zinc-700/50 hover:bg-zinc-200'
                        }`}
                      >
                        <div className="p-2 bg-white/20 rounded-lg shrink-0">
                          <FileText className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {renderHighlightedText(
                              msg.mediaName || 'Document',
                              chatSearchTerm,
                              isThisActiveMatch,
                              isMine
                            )}
                          </div>
                          <div className="text-[10px] opacity-75">
                            {msg.mediaSize
                              ? `${Math.round(msg.mediaSize / 1024)} KB`
                              : 'Download file'}
                          </div>
                        </div>
                      </a>
                    )}

                    {/* Metadata: timestamp, edited badge, delivery ticks */}
                    <div
                      className={`flex items-center justify-end gap-1 text-[10px] mt-1 select-none ${
                        isMine ? 'text-emerald-100' : 'text-zinc-400'
                      }`}
                    >
                      {msg.isEdited && <span className="italic">edited</span>}
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMine && (
                        <span>
                          {msg.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-white dark:text-emerald-300" />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5 opacity-70" />
                          ) : msg.status === 'sent' ? (
                            <Check className="w-3.5 h-3.5 opacity-70" />
                          ) : (
                            <Clock className="w-3 h-3 opacity-60" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reaction Pills list */}
                  {hasReactions && (
                    <div
                      className={`flex flex-wrap gap-1 mt-1 z-10 ${
                        isMine ? 'justify-end mr-1' : 'justify-start ml-1'
                      }`}
                    >
                      {Object.entries(msg.reactions!).map(([uid, emoji]) => (
                        <button
                          key={uid}
                          onClick={() => handleReact(msg.messageId, emoji)}
                          className="px-1.5 py-0.5 rounded-full bg-white dark:bg-zinc-800 shadow-sm border border-zinc-200 dark:border-zinc-700 text-xs flex items-center gap-0.5 hover:scale-110 transition-transform"
                        >
                          <span>{emoji}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))
      )}
        <div ref={messagesEndRef} />
      </div>

      {/* Replying Banner */}
      {replyingTo && (
        <div className="px-4 py-2 bg-zinc-100 dark:bg-zinc-850 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs z-10 animate-in slide-in-from-bottom-2">
          <div className="border-l-4 border-emerald-500 pl-2">
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              Replying to {replyingTo.senderName}
            </span>
            <p className="text-zinc-600 dark:text-zinc-400 truncate text-[11px]">
              {replyingTo.text}
            </p>
          </div>
          <button
            onClick={() => setReplyingTo(null)}
            className="p-1 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Emoji Picker Popover */}
      {showEmojiPicker && (
        <div className="absolute bottom-20 left-4 z-40 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 shadow-2xl w-72 animate-in zoom-in-95">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400">
              Quick Emojis
            </span>
            <button
              onClick={() => setShowEmojiPicker(false)}
              className="text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-6 gap-2 text-xl text-center">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setInputText((prev) => prev + emoji);
                  setShowEmojiPicker(false);
                }}
                className="hover:scale-125 transition-transform p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Attachment Menu Popover */}
      {showAttachmentMenu && (
        <div className="absolute bottom-20 left-12 z-40 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2 shadow-2xl w-48 space-y-1 animate-in zoom-in-95">
          <button
            onClick={() => triggerAttachment('image')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            Photos & Images
          </button>
          <button
            onClick={() => triggerAttachment('video')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Video className="w-4 h-4 text-purple-600" />
            Videos
          </button>
          <button
            onClick={() => triggerAttachment('document')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <FileText className="w-4 h-4 text-blue-600" />
            Document / File
          </button>
        </div>
      )}

      {/* Hidden file input for attachments */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Bottom Message Input Bar */}
      <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 shrink-0 z-10">
        {isRecording ? (
          /* Live Voice Recording UI */
          <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl px-4 py-2.5 border border-emerald-500/30 animate-pulse">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />
              Recording audio: 0:{recordingSeconds.toString().padStart(2, '0')}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelVoiceRecording}
                className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-xl font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStopAndSendVoice}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" /> Send Voice
              </button>
            </div>
          </div>
        ) : (
          /* Normal Message Input UI */
          <form onSubmit={handleSendMessage} className="flex items-center gap-2">
            {/* Emoji picker button */}
            <button
              type="button"
              onClick={() => {
                setShowEmojiPicker(!showEmojiPicker);
                setShowAttachmentMenu(false);
              }}
              className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 transition-colors"
              title="Emojis"
            >
              <Smile className="w-5 h-5" />
            </button>

            {/* Attachment button */}
            <button
              type="button"
              onClick={() => {
                setShowAttachmentMenu(!showAttachmentMenu);
                setShowEmojiPicker(false);
              }}
              className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 transition-colors"
              title="Attach media or document"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            {/* Text input */}
            <input
              type="text"
              placeholder="Type a message..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-2.5 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
            />

            {/* Send or Voice Note Button */}
            {inputText.trim() ? (
              <button
                type="submit"
                className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-md transition-transform hover:scale-105"
                title="Send Message"
              >
                <Send className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartVoiceRecording}
                className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-md transition-transform hover:scale-105"
                title="Record Voice Note"
              >
                <Mic className="w-5 h-5" />
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
