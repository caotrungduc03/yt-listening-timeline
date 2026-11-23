import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CirclePlay,
  Headphones,
  Maximize2,
  Pause,
  PauseCircle,
  Play,
  PlayCircle,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { formatTime } from '../lib/timelineParser';
import type { PlaybackMode, TimelineItem } from '../types';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

interface PlayerPanelProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoId: string | null;
  isReady: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  errorMessage: string | null;
  activeItem: TimelineItem | null;
  activeIndex: number | null;
  activeEffectiveEnd: number | null;
  totalItems: number;
  playbackMode: PlaybackMode;
  onPlaybackModeChange: (mode: PlaybackMode) => void;
  onTogglePlayPause: () => void;
  onReplayCurrent: () => void;
  onPrevItem: () => void;
  onNextItem: () => void;
  onSeekBy: (deltaSeconds: number) => void;
  onRateChange: (rate: number) => void;
}

export function PlayerPanel({
  containerRef,
  videoId,
  isReady,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  errorMessage,
  activeItem,
  activeIndex,
  activeEffectiveEnd,
  totalItems,
  playbackMode,
  onPlaybackModeChange,
  onTogglePlayPause,
  onReplayCurrent,
  onPrevItem,
  onNextItem,
  onSeekBy,
  onRateChange,
}: PlayerPanelProps) {
  // 'video' for standard full view, 'audio' for compact Audio Focus mode
  const [viewMode, setViewMode] = useState<'video' | 'audio'>('video');

  const segmentStart = activeItem ? activeItem.start : 0;
  const segmentEnd = activeEffectiveEnd ?? (activeItem?.end ?? duration);
  const segmentDuration = Math.max(0, segmentEnd - segmentStart);
  const currentSegmentElapsed = activeItem
    ? Math.max(0, Math.min(segmentDuration, currentTime - segmentStart))
    : 0;
  const remainingSegmentTime = activeItem
    ? Math.max(0, segmentEnd - currentTime)
    : 0;

  const segmentProgress = (() => {
    if (!activeItem || activeEffectiveEnd === null || activeEffectiveEnd <= activeItem.start) {
      if (duration > 0) {
        return Math.max(0, Math.min(100, (currentTime / duration) * 100));
      }
      return 0;
    }
    const ratio = (currentTime - activeItem.start) / (activeEffectiveEnd - activeItem.start);
    return Math.max(0, Math.min(100, ratio * 100));
  })();

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isReady) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

    if (activeItem && activeEffectiveEnd !== null && activeEffectiveEnd > activeItem.start) {
      const targetTime = activeItem.start + clickRatio * (activeEffectiveEnd - activeItem.start);
      onSeekBy(targetTime - currentTime);
    } else if (duration > 0) {
      const targetTime = clickRatio * duration;
      onSeekBy(targetTime - currentTime);
    }
  };

  // Cycle playback mode: pause -> loop -> continuous -> pause
  const handleCycleMode = () => {
    if (playbackMode === 'pause') onPlaybackModeChange('loop');
    else if (playbackMode === 'loop') onPlaybackModeChange('continuous');
    else onPlaybackModeChange('pause');
  };

  // Cycle speed: 0.75 -> 1 -> 1.25 -> 1.5 -> 0.75
  const handleCycleSpeed = () => {
    const currentIndex = SPEED_OPTIONS.indexOf(playbackRate);
    const nextIndex = (currentIndex + 1) % SPEED_OPTIONS.length;
    onRateChange(SPEED_OPTIONS[nextIndex]);
  };

  const canGoPrev = totalItems > 0 && (activeIndex === null || activeIndex > 0);
  const canGoNext = totalItems > 0 && (activeIndex === null || activeIndex < totalItems - 1);
  const isLooping = playbackMode === 'loop';

  return (
    <section className="bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col">
      {/* 1. Header Bar: Surface-based Tonal Hierarchy */}
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-50/80">
        <div className="flex items-center gap-2 min-w-0">
          <CirclePlay className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800 tracking-tight shrink-0">
            Trình phát
          </span>

          {videoId ? (
            !isReady && !errorMessage ? (
              <span className="text-xs text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded-md font-medium shrink-0 animate-pulse">
                Đang tải audio...
              </span>
            ) : isReady ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded-md font-medium shrink-0">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Sẵn sàng
              </span>
            ) : null
          ) : (
            <span className="text-xs text-slate-400">Chưa có video</span>
          )}
        </div>

        {/* View Mode Switcher: Segmented Background Pill (No borders, zero jitter) */}
        {videoId && (
          <div className="inline-flex items-center p-0.5 bg-slate-200/60 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('video')}
              title="Chế độ xem video YouTube đầy đủ"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                viewMode === 'video'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Video</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('audio')}
              title="Thu nhỏ video để tập trung tối đa vào nghe"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                viewMode === 'audio'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Chỉ nghe</span>
            </button>
          </div>
        )}
      </div>

      <div className="p-3 sm:p-3.5 space-y-2.5">
        {/* 2. Video Player & Audio Focus Mode Container */}
        {/* Note: containerRef stays mounted at all times to avoid iframe reloads or audio interruption */}
        <div className="flex justify-center">
          {viewMode === 'video' ? (
            /* Standard Full Video Mode */
            <div className="w-full relative bg-slate-950 rounded-xl overflow-hidden shadow-xs aspect-video">
              <div ref={containerRef} className="w-full h-full" />
              {!videoId && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                  <CirclePlay className="w-8 h-8 mb-2 text-slate-600" />
                  <p className="text-xs font-medium text-slate-300">
                    Dán link YouTube ở trên để bắt đầu nghe
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Audio Focus Mode */
            <div className="w-full flex items-center gap-3 p-2.5 bg-slate-900 text-white rounded-xl shadow-xs">
              <div className="w-32 aspect-video rounded-lg overflow-hidden bg-black shrink-0 relative shadow-sm">
                <div ref={containerRef} className="w-full h-full" />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-indigo-300 font-medium">
                  <Headphones className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Chế độ tập trung nghe</span>
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {activeItem && activeIndex !== null
                    ? `Câu ${activeIndex + 1}: ${activeItem.label}`
                    : 'Nhấp mốc timeline bất kỳ để nghe'}
                </p>
                {isPlaying && (
                  <div className="inline-flex items-center gap-1 text-xs text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Đang phát</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Error message alert */}
        {errorMessage && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-rose-900">Lỗi phát YouTube</p>
              <p className="text-rose-700">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* 3. Current Question Banner (Surface-based: background colors distinguish state, NO border toggling) */}
        <div
          className={`p-3 rounded-xl min-h-[72px] flex flex-col justify-between transition-colors ${
            isLooping
              ? 'bg-amber-100/70 text-amber-950'
              : activeItem
                ? 'bg-indigo-50/80 text-slate-900'
                : 'bg-slate-50/90 text-slate-600'
          }`}
        >
          {/* Sentence Title & Status */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {activeItem && activeIndex !== null ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded font-bold text-xs tabular-nums shrink-0 ${
                      isLooping ? 'bg-amber-500 text-white' : 'bg-indigo-600 text-white'
                    }`}
                  >
                    #{activeIndex + 1}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug truncate">
                    {activeItem.label}
                  </h3>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-600 text-xs py-0.5">
                  <Headphones className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>
                    {totalItems > 0
                      ? 'Bấm vào câu hỏi ở danh sách để nghe'
                      : 'Dán timeline để bắt đầu luyện nghe'}
                  </span>
                </div>
              )}
            </div>

            {/* Time counters */}
            <div className="text-right shrink-0 flex items-center gap-1.5 text-xs">
              {activeItem && activeEffectiveEnd !== null ? (
                <>
                  <span className={`font-mono font-bold ${isLooping ? 'text-amber-700' : 'text-indigo-700'}`}>
                    {formatTime(currentSegmentElapsed)}
                  </span>
                  <span className="text-slate-400 font-normal">/</span>
                  <span className="text-slate-600 font-mono">{formatTime(segmentDuration)}</span>
                </>
              ) : (
                <div className="font-mono text-xs text-slate-600">
                  {formatTime(currentTime)}
                  {duration > 0 && <span className="text-slate-400"> / {formatTime(duration)}</span>}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Progress Bar */}
          <div className="mt-2 space-y-1">
            <div
              onClick={handleProgressBarClick}
              title={isReady ? 'Bấm vào thanh để tua đoạn câu này' : undefined}
              className={`relative h-2 w-full rounded-full bg-slate-200/80 overflow-hidden cursor-pointer group ${
                isReady ? '' : 'cursor-not-allowed opacity-60'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  isLooping ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${segmentProgress}%` }}
              />
            </div>

            {activeItem && activeEffectiveEnd !== null && (
              <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-0.5">
                <span>{formatTime(activeItem.start)}</span>
                <span className="text-slate-500">Còn -{formatTime(remainingSegmentTime)}</span>
                <span>{formatTime(activeEffectiveEnd)}</span>
              </div>
            )}
          </div>
        </div>

        {/* 4. UNIFIED SINGLE-ROW CONTROL BAR: Surface-based Tonal Buttons (No borders, zero jitter) */}
        <div className="p-1 rounded-xl bg-slate-100/90 flex items-center justify-between gap-1 w-full">
          {/* Left: Previous Sentence */}
          <button
            type="button"
            onClick={onPrevItem}
            disabled={!isReady || !canGoPrev}
            title="Câu trước (Phím tắt: ↑)"
            className="p-2 rounded-lg text-slate-700 hover:bg-white hover:shadow-2xs active:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          {/* Rewind 3s */}
          <button
            type="button"
            onClick={() => onSeekBy(-3)}
            disabled={!isReady}
            title="Tua lùi 3s (Phím tắt: ←)"
            className="px-2 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white/70 hover:bg-white active:bg-white shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
          >
            -3s
          </button>

          {/* Play / Pause - Prominent Center */}
          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={!isReady}
            title={isPlaying ? 'Tạm dừng (Phím tắt: Space)' : 'Phát (Phím tắt: Space)'}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
              isPlaying
                ? 'bg-slate-800 hover:bg-slate-900 active:bg-slate-950'
                : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800'
            } disabled:opacity-30 disabled:cursor-not-allowed`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-white" />
                <span>Dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                <span>Phát</span>
              </>
            )}
          </button>

          {/* Replay Current Sentence */}
          <button
            type="button"
            onClick={onReplayCurrent}
            disabled={!isReady}
            title="Nghe lại câu hiện tại (Phím tắt: R)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer flex items-center gap-1 shrink-0 ${
              isLooping
                ? 'bg-amber-500 text-white hover:bg-amber-600 active:bg-amber-700'
                : 'bg-white text-indigo-700 hover:bg-indigo-50 active:bg-indigo-100'
            } disabled:opacity-30 disabled:cursor-not-allowed`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Lại</span>
          </button>

          {/* Forward 3s */}
          <button
            type="button"
            onClick={() => onSeekBy(3)}
            disabled={!isReady}
            title="Tua tới 3s (Phím tắt: →)"
            className="px-2 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white/70 hover:bg-white active:bg-white shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
          >
            +3s
          </button>

          {/* Next Sentence */}
          <button
            type="button"
            onClick={onNextItem}
            disabled={!isReady || !canGoNext}
            title="Câu sau (Phím tắt: ↓)"
            className="p-2 rounded-lg text-slate-700 hover:bg-white hover:shadow-2xs active:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {/* Subtle divider */}
          <div className="h-4 w-px bg-slate-200 shrink-0 mx-0.5" />

          {/* Playback Mode (Cycle button: Pause -> Loop -> Continuous) */}
          <button
            type="button"
            onClick={handleCycleMode}
            title={`Chế độ: ${
              playbackMode === 'pause'
                ? 'Dừng cuối câu (Bấm để đổi)'
                : playbackMode === 'loop'
                  ? 'Lặp lại câu (Bấm để đổi)'
                  : 'Phát liên tục (Bấm để đổi)'
            }`}
            className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer flex items-center gap-1 shrink-0 ${
              playbackMode === 'loop'
                ? 'bg-amber-500 text-white hover:bg-amber-600 active:bg-amber-700'
                : playbackMode === 'continuous'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800'
                  : 'bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
            }`}
          >
            {playbackMode === 'loop' ? (
              <>
                <Repeat className="w-3.5 h-3.5" />
                <span>Lặp</span>
              </>
            ) : playbackMode === 'continuous' ? (
              <>
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Tục</span>
              </>
            ) : (
              <>
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Dừng</span>
              </>
            )}
          </button>

          {/* Speed Toggle Pill: 0.75x -> 1x -> 1.25x -> 1.5x */}
          <button
            type="button"
            onClick={handleCycleSpeed}
            title={`Tốc độ phát: ${playbackRate}x (Bấm để đổi)`}
            className="px-2 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-800 bg-white hover:bg-slate-50 active:bg-slate-100 shadow-2xs cursor-pointer transition-colors shrink-0"
          >
            {playbackRate}x
          </button>
        </div>
      </div>
    </section>
  );
}
