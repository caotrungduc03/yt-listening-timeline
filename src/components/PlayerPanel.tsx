import { useState } from 'react';
import {
  AlertCircle,
  Headphones,
  MonitorPlay,
  Pause,
  PauseCircle,
  Play,
  PlayCircle,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { formatTime } from '../lib/timelineParser';
import type { PlaybackMode, TimelineItem } from '../types';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];
const MODE_ORDER: PlaybackMode[] = ['pause', 'loop', 'continuous'];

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
  onSeekTo: (targetSeconds: number) => void;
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
  onSeekTo,
  onRateChange,
}: PlayerPanelProps) {
  // Audio-first: video PiP is hidden by default and toggled only when needed.
  const [showVideo, setShowVideo] = useState(false);

  const segmentStart = activeItem ? activeItem.start : 0;
  const segmentEnd = activeEffectiveEnd ?? (activeItem?.end ?? duration);
  const segmentDuration = Math.max(0, segmentEnd - segmentStart);
  const currentSegmentElapsed = activeItem
    ? Math.max(0, Math.min(segmentDuration, currentTime - segmentStart))
    : currentTime;

  const hasSegmentRange =
    Boolean(activeItem) && activeEffectiveEnd !== null && activeEffectiveEnd > (activeItem?.start ?? 0);

  const segmentProgress = (() => {
    if (!hasSegmentRange || !activeItem || activeEffectiveEnd === null) {
      if (duration > 0) {
        return Math.max(0, Math.min(100, (currentTime / duration) * 100));
      }
      return 0;
    }
    const ratio = (currentTime - activeItem.start) / (activeEffectiveEnd - activeItem.start);
    return Math.max(0, Math.min(100, ratio * 100));
  })();

  const handleScrubChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isReady) return;
    const ratio = Math.max(0, Math.min(1, Number(e.target.value) / 1000));
    if (hasSegmentRange && activeItem && activeEffectiveEnd !== null) {
      onSeekTo(activeItem.start + ratio * (activeEffectiveEnd - activeItem.start));
    } else if (duration > 0) {
      onSeekTo(ratio * duration);
    }
  };

  const handleCycleMode = () => {
    const idx = MODE_ORDER.indexOf(playbackMode);
    const next = MODE_ORDER[(idx + 1) % MODE_ORDER.length];
    onPlaybackModeChange(next);
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onRateChange(next);
  };

  const canGoPrev = totalItems > 0 && (activeIndex === null || activeIndex > 0);
  const canGoNext = totalItems > 0 && (activeIndex === null || activeIndex < totalItems - 1);
  const isLooping = playbackMode === 'loop';
  const isContinuous = playbackMode === 'continuous';

  return (
    <>
      {/* Single persistent YouTube container: never unmounts when toggling PiP */}
      <div
        className={
          showVideo && videoId
            ? 'fixed bottom-[108px] sm:bottom-[86px] right-3 sm:right-4 z-40 w-[300px] sm:w-[360px] bg-zinc-950 rounded-xl overflow-hidden shadow-2xl ring-1 ring-zinc-900/15'
            : 'fixed bottom-0 right-0 w-[200px] h-[112px] opacity-0 pointer-events-none -z-10'
        }
        aria-hidden={!showVideo || !videoId}
      >
        {showVideo && videoId && (
          <div className="px-3 py-1.5 bg-zinc-900 flex items-center justify-between text-xs text-zinc-200 border-b border-zinc-800">
            <span className="font-medium">YouTube Video</span>
            <button
              type="button"
              onClick={() => setShowVideo(false)}
              title="Hide video"
              aria-label="Hide video"
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className="w-full aspect-video bg-zinc-950">
          <div ref={containerRef} className="w-full h-full" />
        </div>
      </div>

      {/* Compact YouTube Error Strip */}
      {errorMessage && (
        <div className="shrink-0 px-3 sm:px-4 py-1.5 bg-rose-50 text-rose-800 border-t border-rose-200 flex items-center gap-2 text-xs z-30">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-semibold text-rose-900 shrink-0">YouTube error:</span>
          <span className="truncate">{errorMessage}</span>
        </div>
      )}

      {/* Full-Width Light Bottom Audio Deck */}
      <section className="shrink-0 bg-white text-zinc-900 border-t border-zinc-200 relative z-30 select-none">
        {/* Full-Width Scrub Bar along top edge */}
        <div className="relative h-1.5 bg-zinc-200 group">
          <div
            className={`h-full transition-[width] duration-100 ${
              isLooping ? 'bg-amber-500' : isContinuous ? 'bg-emerald-600' : 'bg-blue-600'
            }`}
            style={{ width: `${segmentProgress}%` }}
          />
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(segmentProgress * 10)}
            onChange={handleScrubChange}
            disabled={!isReady}
            aria-label="Seek audio"
            title={isReady ? 'Drag or click to seek' : undefined}
            className="audio-range-slider absolute -top-1.5 left-0 w-full h-5 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>

        {/* 3-Column Controls Bar */}
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2 md:gap-4">
          {/* Col 1 (Left): Now Playing Info */}
          <div className="min-w-0 flex items-center justify-between gap-3">
            {activeItem && activeIndex !== null ? (
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-xs tabular-nums shrink-0 ${
                    isLooping
                      ? 'bg-amber-500 text-white'
                      : isContinuous
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 text-white'
                  }`}
                >
                  #{activeIndex + 1}
                </span>
                <p
                  className="text-sm font-medium text-zinc-900 truncate min-w-0"
                  title={activeItem.label}
                >
                  {activeItem.label}
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
                <Headphones className="w-4 h-4 text-zinc-400 shrink-0" />
                {!videoId ? (
                  <span className="truncate">Paste a YouTube link above to play</span>
                ) : !isReady && !errorMessage ? (
                  <span className="text-amber-600 font-medium animate-pulse truncate">
                    Connecting to YouTube player...
                  </span>
                ) : totalItems > 0 ? (
                  <span className="truncate">Select a question to listen</span>
                ) : (
                  <span className="truncate">Paste timeline timestamps to start</span>
                )}
              </div>
            )}

            <span
              className={`font-mono text-xs font-medium tabular-nums shrink-0 ${
                isLooping ? 'text-amber-600' : 'text-zinc-500'
              }`}
            >
              {formatTime(currentSegmentElapsed)}
              <span className="text-zinc-300 mx-1">/</span>
              <span>
                {hasSegmentRange ? formatTime(segmentDuration) : formatTime(duration)}
              </span>
            </span>
          </div>

          {/* Col 2 (Center): Uniform h-9 Transport */}
          <div className="flex items-center justify-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPrevItem}
              disabled={!isReady || !canGoPrev}
              title="Previous (↑)"
              aria-label="Previous question"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSeekBy(-3)}
              disabled={!isReady}
              title="Seek backward 3s (←)"
              className="h-9 px-2.5 inline-flex items-center justify-center rounded-lg text-xs font-mono font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 disabled:hover:bg-zinc-100 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
            >
              -3s
            </button>

            <button
              type="button"
              onClick={onTogglePlayPause}
              disabled={!isReady}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className={`h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap disabled:bg-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed ${
                isLooping
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current shrink-0" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current ml-0.5 shrink-0" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeekBy(3)}
              disabled={!isReady}
              title="Seek forward 3s (→)"
              className="h-9 px-2.5 inline-flex items-center justify-center rounded-lg text-xs font-mono font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 disabled:hover:bg-zinc-100 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
            >
              +3s
            </button>

            <button
              type="button"
              onClick={onNextItem}
              disabled={!isReady || !canGoNext}
              title="Next (↓)"
              aria-label="Next question"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Col 3 (Right): Uniform h-9 1-Click Study Controls */}
          <div className="flex items-center justify-center md:justify-end gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onReplayCurrent}
              disabled={!isReady}
              title="Replay current segment (R)"
              aria-label="Replay current segment"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-zinc-700 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 disabled:hover:bg-zinc-100 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* 1-Click Playback Mode Cycle */}
            <button
              type="button"
              onClick={handleCycleMode}
              title="Click to cycle mode: Stop at end → Loop → Continuous (Press L to toggle loop)"
              className={`h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                isLooping
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : isContinuous
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {isLooping ? (
                <>
                  <Repeat className="w-3.5 h-3.5 shrink-0" />
                  <span>Loop</span>
                </>
              ) : isContinuous ? (
                <>
                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Continuous</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Stop at end</span>
                </>
              )}
            </button>

            {/* 1-Click Speed Cycle */}
            <button
              type="button"
              onClick={handleCycleSpeed}
              title={`Playback speed: ${playbackRate}x (click to cycle)`}
              className="h-9 px-2.5 inline-flex items-center justify-center rounded-lg text-xs font-mono font-medium bg-zinc-100 text-zinc-800 hover:bg-zinc-200 cursor-pointer transition-colors tabular-nums whitespace-nowrap"
            >
              {playbackRate}x
            </button>

            {/* Optional PiP Video Toggle */}
            <button
              type="button"
              onClick={() => setShowVideo((prev) => !prev)}
              disabled={!videoId}
              title={showVideo ? 'Hide video' : 'Show YouTube video (PiP)'}
              aria-label={showVideo ? 'Hide video' : 'Show YouTube video'}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                showVideo && videoId
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900'
              }`}
            >
              <MonitorPlay className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
