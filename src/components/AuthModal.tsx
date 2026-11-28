import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, Sparkles, UserCheck, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';

interface AuthModalProps {
  onClose?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = () => {
  const { loginWithGoogle, loginAsDemoUser, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'demo' | 'google'>('demo');

  const handleGoogleLogin = async () => {
    setError(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err?.message || 'Failed to sign in with Google');
    }
  };

  const handleDemoSelect = async (persona: 'alice' | 'bob' | 'charlie') => {
    setError(null);
    try {
      await loginAsDemoUser(persona);
    } catch (err: any) {
      setError(err?.message || 'Demo login failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col">
        {/* Brand Banner */}
        <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white text-center relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="inline-flex items-center justify-center w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl mb-3 shadow-inner">
            <MessageSquare className="w-8 h-8 text-white drop-shadow-sm" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome to Chatly</h1>
          <p className="text-emerald-100 text-xs mt-1 font-medium">
            Real-Time Messaging • Voice Notes • Statuses • Calls
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-1">
          <button
            onClick={() => setActiveTab('demo')}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'demo'
                ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            1-Click Test Accounts
          </button>
          <button
            onClick={() => setActiveTab('google')}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'google'
                ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Google Account
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          {activeTab === 'demo' ? (
            <div className="space-y-3">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
                <span className="font-bold">Pro-tip for live testing:</span> Open Chatly in 2 browser
                tabs (or incognito) and pick <strong>Alice</strong> in one and <strong>Bob</strong> in
                the other to test instant real-time chats, typing bubbles, and voice notes!
              </div>

              <div className="space-y-2.5 mt-2">
                <button
                  disabled={loading}
                  onClick={() => handleDemoSelect('alice')}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all text-left group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80"
                      alt="Alice"
                      className="w-10 h-10 rounded-full object-cover border border-emerald-500/40"
                    />
                    <div>
                      <div className="font-semibold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                        Alice Johnson
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded font-normal">
                          User 1
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">@alice_j • Product Designer</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-600 transition-colors" />
                </button>

                <button
                  disabled={loading}
                  onClick={() => handleDemoSelect('bob')}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all text-left group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"
                      alt="Bob"
                      className="w-10 h-10 rounded-full object-cover border border-teal-500/40"
                    />
                    <div>
                      <div className="font-semibold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                        Bob Martinez
                        <span className="text-[10px] bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 px-1.5 py-0.5 rounded font-normal">
                          User 2
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">@bob_tech • Full-Stack Dev</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-600 transition-colors" />
                </button>

                <button
                  disabled={loading}
                  onClick={() => handleDemoSelect('charlie')}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all text-left group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src="https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80"
                      alt="Charlie"
                      className="w-10 h-10 rounded-full object-cover border border-cyan-500/40"
                    />
                    <div>
                      <div className="font-semibold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                        Charlie Davis
                        <span className="text-[10px] bg-cyan-100 dark:bg-cyan-900/50 text-cyan-800 dark:text-cyan-300 px-1.5 py-0.5 rounded font-normal">
                          User 3
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">@charlie_d • Audio Creator</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-600 transition-colors" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center leading-relaxed">
                Sign in securely with your Google Account to synchronize your real-time messages and
                profile across all your devices.
              </p>
              <button
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full py-3 px-4 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-750 text-zinc-900 dark:text-white font-medium text-sm rounded-xl shadow-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                ) : (
                  <>
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-zinc-50 dark:bg-zinc-950 px-6 py-3 border-t border-zinc-200 dark:border-zinc-800 text-center">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-500 flex items-center justify-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            Powered by Firebase Authentication & Cloud Firestore
          </span>
        </div>
      </div>
    </div>
  );
};
