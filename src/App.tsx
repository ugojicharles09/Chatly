import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { RightSidebar } from './components/RightSidebar';
import { AuthModal } from './components/AuthModal';
import { NewChatModal } from './components/NewChatModal';
import { StatusViewerModal } from './components/StatusViewerModal';
import { SettingsModal } from './components/SettingsModal';
import { CallModal } from './components/CallModal';
import { chatService } from './services/chatService';
import { statusService } from './services/statusService';
import { callService } from './services/callService';
import { userService } from './services/userService';
import { Chat, Message, StatusItem, CallSession, UserProfile } from './types';
import { MessageSquare, ShieldCheck, Sparkles, Loader2 } from 'lucide-react';

function ChatlyMessenger() {
  const { profile, loading } = useAuth();

  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [statuses, setStatuses] = useState<StatusItem[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Modals state
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRightSidebar, setShowRightSidebar] = useState(false);
  const [statusUserId, setStatusUserId] = useState<string | undefined>(undefined);

  // Calls state
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);

  // Subscribe to user's chats
  useEffect(() => {
    if (!profile?.uid) return;

    const unsubscribe = chatService.subscribeToUserChats(profile.uid, (userChats) => {
      setChats(userChats);
      // Keep activeChat updated if it changed
      if (activeChat) {
        const updated = userChats.find((c) => c.chatId === activeChat.chatId);
        if (updated) setActiveChat(updated);
      }
    });

    return () => unsubscribe();
  }, [profile?.uid, activeChat?.chatId]);

  // Subscribe to messages of active chat
  useEffect(() => {
    if (!activeChat?.chatId) {
      setMessages([]);
      return;
    }

    const unsubscribe = chatService.subscribeToMessages(activeChat.chatId, (chatMsgs) => {
      setMessages(chatMsgs);
    });

    return () => unsubscribe();
  }, [activeChat?.chatId]);

  // Subscribe to 24h statuses
  useEffect(() => {
    if (!profile?.uid) return;
    const unsubscribe = statusService.subscribeToStatuses((items) => {
      setStatuses(items);
    });
    return () => unsubscribe();
  }, [profile?.uid]);

  // Subscribe to incoming WebRTC calls
  useEffect(() => {
    if (!profile?.uid) return;
    const unsubscribe = callService.subscribeToIncomingCalls(profile.uid, (call) => {
      setIncomingCall(call);
    });
    return () => unsubscribe();
  }, [profile?.uid]);

  // Track active call if any
  useEffect(() => {
    if (!activeCall?.callId) return;
    const unsubscribe = callService.subscribeToCall(activeCall.callId, (updated) => {
      if (!updated || updated.status === 'ended' || updated.status === 'rejected') {
        setActiveCall(null);
      } else {
        setActiveCall(updated);
      }
    });
    return () => unsubscribe();
  }, [activeCall?.callId]);

  // Load registered contacts for quick discovery
  useEffect(() => {
    if (!profile?.uid) return;
    userService.searchUsers('', profile.uid).then(setAllUsers).catch(console.warn);
  }, [profile?.uid, showNewChatModal]);

  // Seed initial welcome conversation with Bob if brand new user has no chats
  useEffect(() => {
    if (!profile?.uid || loading || chats.length > 0) return;

    const seedDefaultChat = async () => {
      try {
        const bobPersona: UserProfile = {
          uid: 'demo_user_bob_202',
          displayName: 'Bob Martinez',
          username: 'bob_tech',
          email: 'bob.martinez@chatly.app',
          about: '🚀 Full-stack engineer | Open source contributor | Building things.',
          photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          phoneNumber: '+1 (555) 876-5432',
          isOnline: true,
          lastSeen: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        if (profile.uid !== bobPersona.uid) {
          const chat = await chatService.getOrCreateDirectChat(profile, bobPersona);
          // Seed initial greeting message
          await chatService.sendMessage(chat.chatId, bobPersona, {
            text: 'Hey there! Welcome to Chatly! 👋 Feel free to test real-time messaging, send a photo, or record a voice note.',
            type: 'text',
          });
          setActiveChat(chat);
        }
      } catch (e) {
        console.warn('Initial chat seed:', e);
      }
    };

    seedDefaultChat();
  }, [profile?.uid, chats.length, loading]);

  const handleStartCall = async (callType: 'voice' | 'video') => {
    if (!activeChat || !profile) return;
    const otherId = activeChat.participants.find((id) => id !== profile.uid);
    if (!otherId || !activeChat.participantDetails?.[otherId]) {
      alert('Calls are supported for one-to-one contacts.');
      return;
    }

    const otherProfile = activeChat.participantDetails[otherId];
    try {
      const call = await callService.startCall(profile, otherProfile as any, callType, '');
      setActiveCall(call);
    } catch (err) {
      console.error('Failed to initiate call:', err);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white">
        <div className="w-16 h-16 rounded-3xl bg-emerald-600 flex items-center justify-center mb-4 shadow-xl shadow-emerald-600/30">
          <MessageSquare className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">Chatly</h2>
        <div className="flex items-center gap-2 mt-3 text-xs text-zinc-500 font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          Connecting to Firebase Firestore...
        </div>
      </div>
    );
  }

  if (!profile) {
    return <AuthModal />;
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-zinc-100 dark:bg-zinc-950 font-sans antialiased">
      {/* 1. Left Sidebar: Chat list, status button, new chat, search */}
      <div
        className={`${
          activeChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-auto h-full shrink-0`}
      >
        <Sidebar
          chats={chats}
          activeChat={activeChat}
          statuses={statuses}
          onSelectChat={(chat) => {
            setActiveChat(chat);
          }}
          onOpenNewChat={() => setShowNewChatModal(true)}
          onOpenStatusViewer={(uid) => {
            setStatusUserId(uid);
            setShowStatusModal(true);
          }}
          onOpenSettings={() => setShowSettingsModal(true)}
        />
      </div>

      {/* 2. Middle Section: Active conversation or Empty Splash Screen */}
      <div
        className={`${
          !activeChat ? 'hidden md:flex' : 'flex'
        } flex-1 h-full flex-col min-w-0`}
      >
        {activeChat ? (
          <ChatArea
            chat={activeChat}
            messages={messages}
            onBackToSidebar={() => setActiveChat(null)}
            onToggleInfo={() => setShowRightSidebar(!showRightSidebar)}
            onStartCall={handleStartCall}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-zinc-50 dark:bg-zinc-900/40 text-center select-none border-b-8 border-emerald-500">
            <div className="w-20 h-20 rounded-3xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 mb-4 border border-emerald-500/20 shadow-inner">
              <MessageSquare className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
              Chatly for Web
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-2 leading-relaxed">
              Send real-time messages, share photos and voice notes, post 24-hour status stories, and
              connect with group members.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setShowNewChatModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-transform hover:scale-105"
              >
                Start a New Chat
              </button>
              <button
                onClick={() => setShowSettingsModal(true)}
                className="px-4 py-2 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
              >
                Account & Personas
              </button>
            </div>
            <div className="mt-8 flex items-center gap-1.5 text-[11px] text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Connected securely to Firebase Cloud Firestore
            </div>
          </div>
        )}
      </div>

      {/* 3. Right Sidebar: Contact Info / Group Info / Media gallery */}
      {showRightSidebar && activeChat && (
        <RightSidebar
          chat={activeChat}
          messages={messages}
          allUsers={allUsers}
          onClose={() => setShowRightSidebar(false)}
          onStartCall={handleStartCall}
        />
      )}

      {/* Modals */}
      {showNewChatModal && (
        <NewChatModal
          isOpen={showNewChatModal}
          onClose={() => setShowNewChatModal(false)}
          onSelectChat={(chat) => {
            setActiveChat(chat);
          }}
        />
      )}

      {showStatusModal && (
        <StatusViewerModal
          isOpen={showStatusModal}
          onClose={() => setShowStatusModal(false)}
          statuses={statuses}
          initialUserId={statusUserId}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}

      {/* Call modal: shown when incoming call arrives or user started an active call */}
      {(incomingCall || activeCall) && (
        <CallModal
          incomingCall={incomingCall}
          activeCall={activeCall}
          onClose={() => {
            setIncomingCall(null);
            setActiveCall(null);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ChatlyMessenger />
      </AuthProvider>
    </ThemeProvider>
  );
}
