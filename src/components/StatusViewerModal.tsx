import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { statusService } from '../services/statusService';
import { StatusItem } from '../types';
import {
  X,
  Plus,
  Eye,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Image as ImageIcon,
  Type,
  Send,
  Loader2,
} from 'lucide-react';

interface StatusViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  statuses: StatusItem[];
  initialUserId?: string;
}

const BG_COLORS = [
  '#059669', // Emerald
  '#2563eb', // Blue
  '#7c3aed', // Purple
  '#db2777', // Pink
  '#ea580c', // Orange
  '#0f172a', // Slate dark
];

export const StatusViewerModal: React.FC<StatusViewerModalProps> = ({
  isOpen,
  onClose,
  statuses,
  initialUserId,
}) => {
  const { profile } = useAuth();
  const [viewingUserIndex, setViewingUserIndex] = useState(0);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  // Status creation modal state
  const [isCreating, setIsCreating] = useState(false);
  const [creationType, setCreationType] = useState<'text' | 'image'>('text');
  const [statusText, setStatusText] = useState('');
  const [statusBgColor, setStatusBgColor] = useState(BG_COLORS[0]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Group statuses by user
  const userGroupMap = statuses.reduce<Record<string, StatusItem[]>>((acc, s) => {
    if (!acc[s.userId]) acc[s.userId] = [];
    acc[s.userId].push(s);
    return acc;
  }, {});

  const groupedUserIds = Object.keys(userGroupMap);

  // Set initial user if specified
  useEffect(() => {
    if (initialUserId && groupedUserIds.includes(initialUserId)) {
      setViewingUserIndex(groupedUserIds.indexOf(initialUserId));
      setCurrentSlideIndex(0);
    }
  }, [initialUserId, statuses.length]);

  const currentUserStatuses = groupedUserIds[viewingUserIndex]
    ? userGroupMap[groupedUserIds[viewingUserIndex]]
    : [];
  const currentStatus = currentUserStatuses[currentSlideIndex];

  // Mark as viewed in Firestore
  useEffect(() => {
    if (currentStatus && profile?.uid && currentStatus.userId !== profile.uid) {
      if (!currentStatus.viewers?.includes(profile.uid)) {
        statusService.markAsViewed(currentStatus.statusId, profile.uid);
      }
    }
  }, [currentStatus?.statusId, profile?.uid]);

  // Timer & progress bar loop (5 seconds per slide)
  useEffect(() => {
    if (!isOpen || isCreating || isPaused || !currentStatus) return;

    setProgress(0);
    const stepInterval = 50; // update progress every 50ms
    const totalTime = 5000;
    const stepIncrement = (stepInterval / totalTime) * 100;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          // Advance slide
          if (currentSlideIndex < currentUserStatuses.length - 1) {
            setCurrentSlideIndex((s) => s + 1);
            return 0;
          } else if (viewingUserIndex < groupedUserIds.length - 1) {
            setViewingUserIndex((u) => u + 1);
            setCurrentSlideIndex(0);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + stepIncrement;
      });
    }, stepInterval);

    return () => clearInterval(interval);
  }, [
    isOpen,
    isCreating,
    isPaused,
    currentSlideIndex,
    viewingUserIndex,
    currentUserStatuses.length,
    groupedUserIds.length,
    currentStatus?.statusId,
  ]);

  if (!isOpen) return null;

  const handleNext = () => {
    if (currentSlideIndex < currentUserStatuses.length - 1) {
      setCurrentSlideIndex((s) => s + 1);
      setProgress(0);
    } else if (viewingUserIndex < groupedUserIds.length - 1) {
      setViewingUserIndex((u) => u + 1);
      setCurrentSlideIndex(0);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentSlideIndex > 0) {
      setCurrentSlideIndex((s) => s - 1);
      setProgress(0);
    } else if (viewingUserIndex > 0) {
      setViewingUserIndex((u) => u - 1);
      setCurrentSlideIndex(0);
      setProgress(0);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!currentStatus) return;
    try {
      await statusService.deleteStatus(currentStatus.statusId);
      if (currentUserStatuses.length <= 1) {
        onClose();
      } else {
        handleNext();
      }
    } catch (err) {
      console.error('Failed to delete status:', err);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
      setCreationType('image');
    };
    reader.readAsDataURL(file);
  };

  const handlePublishStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (creationType === 'text' && !statusText.trim()) return;
    if (creationType === 'image' && !imagePreview) return;

    setIsSubmitting(true);
    try {
      if (creationType === 'text') {
        await statusService.createStatus(profile, {
          type: 'text',
          content: statusText.trim(),
          backgroundColor: statusBgColor,
        });
      } else {
        await statusService.createStatus(profile, {
          type: 'image',
          content: imagePreview!,
          caption: imageCaption.trim(),
        });
      }
      setIsCreating(false);
      setStatusText('');
      setImagePreview(null);
      setImageCaption('');
    } catch (err) {
      console.error('Failed to create status:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md">
      {/* Top action bar */}
      <div className="absolute top-4 right-4 z-50 flex items-center gap-3">
        <button
          onClick={() => setIsCreating(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-xs font-semibold shadow-lg transition-transform hover:scale-105"
        >
          <Plus className="w-4 h-4" />
          Add Status
        </button>
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {isCreating ? (
        /* Status Creation View */
        <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-white shadow-2xl relative">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-400" />
              New Status
            </h3>
            <button
              onClick={() => setIsCreating(false)}
              className="p-1 rounded-full hover:bg-zinc-800 text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            <button
              type="button"
              onClick={() => setCreationType('text')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                creationType === 'text'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              <Type className="w-4 h-4" /> Text Status
            </button>
            <button
              type="button"
              onClick={() => {
                setCreationType('image');
                fileInputRef.current?.click();
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                creationType === 'image'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" /> Photo Status
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>

          <form onSubmit={handlePublishStatus} className="space-y-4">
            {creationType === 'text' ? (
              <div
                style={{ backgroundColor: statusBgColor }}
                className="w-full h-64 rounded-xl flex items-center justify-center p-6 text-center transition-colors shadow-inner"
              >
                <textarea
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                  placeholder="Type a status update..."
                  maxLength={250}
                  className="w-full h-full bg-transparent resize-none text-white font-medium text-xl placeholder-white/60 focus:outline-none text-center"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-full h-64 bg-zinc-800 rounded-xl overflow-hidden flex items-center justify-center border border-zinc-700">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-zinc-400 text-xs flex flex-col items-center gap-2 hover:text-white"
                    >
                      <ImageIcon className="w-8 h-8 text-emerald-500" />
                      Click to choose image
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Add a caption..."
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800 rounded-xl text-sm border border-zinc-700 focus:outline-none focus:border-emerald-500 text-white"
                />
              </div>
            )}

            {creationType === 'text' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400 font-medium">Color:</span>
                <div className="flex gap-2">
                  {BG_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setStatusBgColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        statusBgColor === c ? 'scale-125 ring-2 ring-white' : 'opacity-80'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                isSubmitting ||
                (creationType === 'text' && !statusText.trim()) ||
                (creationType === 'image' && !imagePreview)
              }
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold rounded-xl text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Publishing...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" /> Share to Status (24h)
                </>
              )}
            </button>
          </form>
        </div>
      ) : currentStatus ? (
        /* Status Viewing Carousel */
        <div
          onMouseDown={() => setIsPaused(true)}
          onMouseUp={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          className="relative w-full max-w-sm h-[720px] max-h-[92vh] bg-zinc-950 rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between border border-zinc-800 select-none"
        >
          {/* Top Progress Bars */}
          <div className="absolute top-0 left-0 right-0 z-30 p-3 pt-4 flex gap-1.5 bg-gradient-to-b from-black/80 to-transparent">
            {currentUserStatuses.map((s, idx) => {
              let fillWidth = '0%';
              if (idx < currentSlideIndex) fillWidth = '100%';
              else if (idx === currentSlideIndex) fillWidth = `${progress}%`;
              return (
                <div
                  key={s.statusId}
                  className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
                >
                  <div
                    className="h-full bg-white transition-all duration-75"
                    style={{ width: fillWidth }}
                  />
                </div>
              );
            })}
          </div>

          {/* User info bar */}
          <div className="absolute top-7 left-0 right-0 z-30 px-4 py-2 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <img
                src={currentStatus.userPhoto}
                alt={currentStatus.userName}
                className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500"
              />
              <div>
                <h4 className="font-semibold text-sm drop-shadow">{currentStatus.userName}</h4>
                <p className="text-[11px] text-zinc-300 drop-shadow">
                  {new Date(currentStatus.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            {profile?.uid === currentStatus.userId && (
              <button
                onClick={handleDeleteCurrent}
                title="Delete this status"
                className="p-1.5 rounded-full bg-black/40 hover:bg-red-600/80 text-white transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Slide Content */}
          <div className="flex-1 flex items-center justify-center relative overflow-hidden">
            {currentStatus.type === 'text' ? (
              <div
                style={{ backgroundColor: currentStatus.backgroundColor || '#059669' }}
                className="w-full h-full flex items-center justify-center p-8 text-center"
              >
                <p className="text-white text-2xl font-bold leading-relaxed break-words max-w-xs drop-shadow-md">
                  {currentStatus.content}
                </p>
              </div>
            ) : (
              <div className="w-full h-full relative flex items-center justify-center bg-black">
                <img
                  src={currentStatus.content}
                  alt="Status Media"
                  className="w-full h-full object-contain"
                />
                {currentStatus.caption && (
                  <div className="absolute bottom-14 left-0 right-0 p-4 text-center bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                    <p className="text-white text-sm font-medium">{currentStatus.caption}</p>
                  </div>
                )}
              </div>
            )}

            {/* Click navigation overlays */}
            <div
              onClick={handlePrev}
              className="absolute top-16 bottom-16 left-0 w-1/3 cursor-pointer z-20"
            />
            <div
              onClick={handleNext}
              className="absolute top-16 bottom-16 right-0 w-1/3 cursor-pointer z-20"
            />
          </div>

          {/* Bottom Viewers Bar (Only visible to owner) */}
          {profile?.uid === currentStatus.userId && (
            <div className="absolute bottom-2 left-0 right-0 z-30 flex items-center justify-center text-white/90 text-xs font-semibold py-2">
              <span className="flex items-center gap-1.5 bg-black/50 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                {currentStatus.viewers?.length || 0} viewed
              </span>
            </div>
          )}

          {/* Left / Right chevron arrows */}
          <button
            onClick={handlePrev}
            className="absolute -left-12 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white hidden md:block"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={handleNext}
            className="absolute -right-12 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white hidden md:block"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      ) : (
        <div className="text-center text-white">
          <p className="text-lg font-semibold mb-2">No active status updates</p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-emerald-600 rounded-xl text-sm font-semibold hover:bg-emerald-500"
          >
            Create the first status
          </button>
        </div>
      )}
    </div>
  );
};
