import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { callService, ICE_SERVERS } from '../services/callService';
import { soundEffects } from '../utils/audioUtils';
import { CallSession } from '../types';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  AlertCircle,
} from 'lucide-react';

interface CallModalProps {
  activeCall: CallSession | null;
  incomingCall: CallSession | null;
  onClose: () => void;
}

export const CallModal: React.FC<CallModalProps> = ({ activeCall, incomingCall, onClose }) => {
  const { profile } = useAuth();
  const currentSession = activeCall || incomingCall;

  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoDisabled, setIsVideoDisabled] = useState(false);
  const [callStatusText, setCallStatusText] = useState('Connecting...');
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Play ringing sound on incoming call
  useEffect(() => {
    if (incomingCall && incomingCall.status === 'calling') {
      soundEffects.startRinging();
    } else {
      soundEffects.stopRinging();
    }
    return () => {
      soundEffects.stopRinging();
    };
  }, [incomingCall?.status]);

  // Timer for active call
  useEffect(() => {
    let timer: any = null;
    if (currentSession?.status === 'ongoing') {
      setCallStatusText('Connected');
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else if (currentSession?.status === 'calling') {
      setCallStatusText('Ringing...');
      setCallDuration(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [currentSession?.status]);

  // Handle WebRTC Peer Connection setup
  useEffect(() => {
    if (!currentSession || !profile) return;

    const isCaller = currentSession.callerId === profile.uid;

    const setupWebRTC = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: currentSession.callType === 'video',
        });
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const pc = new RTCPeerConnection(ICE_SERVERS);
        pcRef.current = pc;

        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        pc.ontrack = (event) => {
          if (remoteVideoRef.current && event.streams[0]) {
            remoteVideoRef.current.srcObject = event.streams[0];
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate && currentSession.callId) {
            callService.addIceCandidate(currentSession.callId, event.candidate.toJSON(), isCaller);
          }
        };

        if (isCaller && currentSession.offer) {
          // Caller already has offer saved
          await pc.setLocalDescription(JSON.parse(currentSession.offer));
        }
      } catch (err: any) {
        console.warn('WebRTC Media Device initialization notice:', err);
        setPermissionError('Microphone/Camera permission not available or running in restricted iFrame.');
      }
    };

    if (currentSession.status === 'ongoing' || isCaller) {
      setupWebRTC();
    }

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (pcRef.current) {
        pcRef.current.close();
      }
    };
  }, [currentSession?.callId, currentSession?.status]);

  // Listen to remote answer when caller
  useEffect(() => {
    if (!currentSession?.callId || !pcRef.current) return;
    const isCaller = currentSession.callerId === profile?.uid;

    if (isCaller && currentSession.answer && currentSession.status === 'ongoing') {
      const pc = pcRef.current;
      if (pc.signalingState === 'have-local-offer') {
        pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(currentSession.answer))).catch(
          console.warn
        );
      }
    }
  }, [currentSession?.answer, currentSession?.status]);

  if (!currentSession) return null;

  const isIncoming = incomingCall && incomingCall.status === 'calling';
  const otherPersonName =
    currentSession.callerId === profile?.uid
      ? currentSession.receiverName
      : currentSession.callerName;
  const otherPersonPhoto =
    currentSession.callerId === profile?.uid
      ? currentSession.receiverPhoto
      : currentSession.callerPhoto;

  const handleAcceptCall = async () => {
    soundEffects.stopRinging();
    if (!currentSession.offer) {
      await callService.answerCall(currentSession.callId, '{}');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: currentSession.callType === 'video',
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          callService.addIceCandidate(currentSession.callId, event.candidate.toJSON(), false);
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(currentSession.offer)));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await callService.answerCall(currentSession.callId, JSON.stringify(answer));
    } catch (err: any) {
      console.warn('Accept call failed:', err);
      await callService.answerCall(currentSession.callId, JSON.stringify({ type: 'answer', sdp: '' }));
    }
  };

  const handleDeclineOrEnd = async () => {
    soundEffects.stopRinging();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (pcRef.current) {
      pcRef.current.close();
    }
    await callService.endCall(currentSession.callId, isIncoming ? 'rejected' : 'ended');
    onClose();
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoDisabled(!videoTrack.enabled);
      }
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col items-center justify-between min-h-[500px] text-white p-6 relative">
        {/* Top Info Header */}
        <div className="text-center w-full z-20">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-emerald-400 mb-4 backdrop-blur-sm">
            {currentSession.callType === 'video' ? (
              <Video className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            Chatly {currentSession.callType === 'video' ? 'Video Call' : 'Voice Call'}
          </div>

          <h3 className="text-2xl font-bold tracking-tight">{otherPersonName}</h3>
          <p className="text-xs text-zinc-400 mt-1">
            {currentSession.status === 'ongoing' ? formatTimer(callDuration) : callStatusText}
          </p>

          {permissionError && (
            <div className="mt-3 p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-[11px] text-amber-300 flex items-center justify-center gap-1.5 max-w-sm mx-auto">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{permissionError}</span>
            </div>
          )}
        </div>

        {/* Middle Visual Section */}
        <div className="flex-1 w-full flex items-center justify-center relative my-4">
          {currentSession.callType === 'video' ? (
            <div className="w-full h-64 bg-zinc-950 rounded-2xl overflow-hidden relative border border-zinc-800">
              {/* Remote Video */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />

              {/* Local Video Thumbnail */}
              <div className="absolute bottom-3 right-3 w-24 h-32 bg-zinc-800 rounded-xl overflow-hidden border border-white/20 shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>

              {(!localStreamRef.current || isVideoDisabled) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-900/90 text-zinc-400">
                  <img
                    src={otherPersonPhoto}
                    alt={otherPersonName}
                    className="w-20 h-20 rounded-full object-cover border-2 border-emerald-500 mb-2 shadow-lg"
                  />
                  <span className="text-xs">Camera stream connected</span>
                </div>
              )}
            </div>
          ) : (
            /* Voice Call Wave / Avatar */
            <div className="relative flex flex-col items-center justify-center">
              {currentSession.status === 'ongoing' && (
                <div className="absolute w-40 h-40 bg-emerald-500/20 rounded-full animate-ping pointer-events-none" />
              )}
              <div className="relative z-10 w-28 h-28 rounded-full border-4 border-emerald-500/60 p-1 shadow-2xl">
                <img
                  src={otherPersonPhoto}
                  alt={otherPersonName}
                  className="w-full h-full rounded-full object-cover shadow-inner"
                />
              </div>
              <div className="mt-4 flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    className="w-1 bg-emerald-500 rounded-full animate-pulse"
                    style={{
                      height: `${Math.sin(i + 1) * 16 + 18}px`,
                      animationDelay: `${i * 150}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Actions Bar */}
        <div className="w-full z-20 pt-2">
          {isIncoming ? (
            /* Incoming Call Controls: Accept or Decline */
            <div className="flex items-center justify-around w-full max-w-xs mx-auto">
              <button
                onClick={handleDeclineOrEnd}
                className="flex flex-col items-center gap-1 text-xs text-red-400 hover:text-red-300"
              >
                <div className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-white shadow-lg shadow-red-600/40 transition-transform hover:scale-110">
                  <PhoneOff className="w-6 h-6" />
                </div>
                Decline
              </button>

              <button
                onClick={handleAcceptCall}
                className="flex flex-col items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
              >
                <div className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center text-white shadow-lg shadow-emerald-600/40 transition-transform hover:scale-110 animate-bounce">
                  <Phone className="w-6 h-6" />
                </div>
                Accept
              </button>
            </div>
          ) : (
            /* Active Call Controls */
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={toggleMute}
                className={`p-3.5 rounded-full transition-all ${
                  isMuted
                    ? 'bg-amber-500 text-white'
                    : 'bg-white/10 hover:bg-white/20 text-zinc-200'
                }`}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {currentSession.callType === 'video' && (
                <button
                  onClick={toggleVideo}
                  className={`p-3.5 rounded-full transition-all ${
                    isVideoDisabled
                      ? 'bg-amber-500 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-zinc-200'
                  }`}
                  title={isVideoDisabled ? 'Turn on camera' : 'Turn off camera'}
                >
                  {isVideoDisabled ? (
                    <VideoOff className="w-5 h-5" />
                  ) : (
                    <Video className="w-5 h-5" />
                  )}
                </button>
              )}

              <button
                onClick={handleDeclineOrEnd}
                className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/40 transition-transform hover:scale-105"
                title="End Call"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
