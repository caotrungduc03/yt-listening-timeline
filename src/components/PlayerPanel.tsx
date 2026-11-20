import { useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Maximize2,
  Minimize2,
  Pause,
  Play,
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
  const [isCollapsed, setIsCollapsed] = useState(false);

  const segmentProgress = (() => {
    if (!activeItem || activeEffectiveEnd === null || activeEffectiveEnd <= activeItem.start) {
      return 0;
    }
    const ratio = (currentTime - activeItem.start) / (activeEffectiveEnd - activeItem.start);
    return Math.max(0, Math.min(100, ratio * 100));
  })();

  const canGoPrev = totalItems > 0 && (activeIndex === null || activeIndex > 0);
  const canGoNext = totalItems > 0 && (activeIndex === null || activeIndex < totalItems - 1);

  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
      <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/60">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <CirclePlay className="w-4 h-4 text-rose-600" />
          <span>Trình phát YouTube</span>
          {videoId && !isReady && !errorMessage && (
            <span className="text-[11px] text-slate-400 font-normal">Đang tải...</span>
          )}
        </div>
        {videoId && (
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <>
                <Maximize2 className="w-3 h-3" />
                Mở rộng video
              </>
            ) : (
              <>
                <Minimize2 className="w-3 h-3" />
                Thu gọn video
              </>
            )}
          </button>
        )}
      </div>

      <div className="p-3.5 space-y-3">
        {/* Keep containerRef mounted cleanly; shrink visually when collapsed instead of display:none so YouTube audio stays reliable. */}
        <div className="flex justify-center">
          <div
            className={`relative bg-slate-950 rounded-lg overflow-hidden transition-all ${
              isCollapsed ? 'w-[240px] aspect-video' : 'w-full aspect-video'
            }`}
          >
            <div ref={containerRef} className="w-full h-full" />
            {!videoId && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                <CirclePlay className="w-9 h-9 mb-2 text-slate-600" />
                <p className="text-xs">Dán link YouTube ở phía trên để nhúng audio/video</p>
              </div>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex-1">
              {activeItem && activeIndex !== null ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold text-[11px] tabular-nums shrink-0">
                    #{activeIndex + 1}
                  </span>
                  <span className="font-medium text-slate-900 truncate">
                    {activeItem.label}
                  </span>
                </div>
              ) : (
                <span className="text-slate-500">
                  {totalItems > 0
                    ? 'Bấm vào một câu bên phải để nghe đúng đoạn'
                    : 'Dán timeline để bắt đầu luyện nghe từng câu'}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
              {formatTime(currentTime)}
              {activeEffectiveEnd !== null
                ? ` / ${formatTime(activeEffectiveEnd)}`
                : duration > 0
                  ? ` / ${formatTime(duration)}`
                  : ''}
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                playbackMode === 'loop' ? 'bg-amber-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${segmentProgress}%` }}
            />
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={onPrevItem}
            disabled={!isReady || !canGoPrev}
            title="Câu trước (↑)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
            Trước
          </button>

          <button
            type="button"
            onClick={() => onSeekBy(-5)}
            disabled={!isReady}
            title="Tua lùi 5 giây (Shift + ←)"
            className="px-2 py-1.5 rounded-md border border-slate-200 text-xs font-mono tabular-nums text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            -5s
          </button>
          <button
            type="button"
            onClick={() => onSeekBy(-3)}
            disabled={!isReady}
            title="Tua lùi 3 giây (←)"
            className="inline-flex items-center gap-0.5 px-2 py-1.5 rounded-md border border-slate-200 text-xs font-mono tabular-nums text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            3s
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={!isReady}
            title="Phát / Tạm dừng (Space)"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Tạm dừng' : 'Phát'}
          </button>

          <button
            type="button"
            onClick={onReplayCurrent}
            disabled={!isReady}
            title="Nghe lại câu hiện tại (R)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nghe lại
          </button>

          <button
            type="button"
            onClick={() => onSeekBy(3)}
            disabled={!isReady}
            title="Tua tới 3 giây (→)"
            className="inline-flex items-center gap-0.5 px-2 py-1.5 rounded-md border border-slate-200 text-xs font-mono tabular-nums text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            3s
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSeekBy(5)}
            disabled={!isReady}
            title="Tua tới 5 giây (Shift + →)"
            className="px-2 py-1.5 rounded-md border border-slate-200 text-xs font-mono tabular-nums text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            +5s
          </button>

          <button
            type="button"
            onClick={onNextItem}
            disabled={!isReady || !canGoNext}
            title="Câu sau (↓)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Sau
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Playback mode + speed */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            {(
              [
                { value: 'pause', label: 'Dừng cuối câu' },
                { value: 'loop', label: 'Lặp lại câu', icon: true },
                { value: 'continuous', label: 'Phát liên tục' },
              ] as const
            ).map((opt) => {
              const active = playbackMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onPlaybackModeChange(opt.value)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? opt.value === 'loop'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {'icon' in opt && opt.icon && <Repeat className="w-3 h-3" />}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1">
            <span className="text-[11px] text-slate-500 mr-1">Tốc độ:</span>
            {SPEED_OPTIONS.map((rate) => {
              const active = playbackRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onRateChange(rate)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white font-medium'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {rate}x
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          Space: Phát/Dừng · R: Nghe lại · ←/→: ±3s (Shift ±5s) · ↑/↓: Câu trước/sau · L: Lặp · Ctrl+S: Lưu
        </p>
      </div>
    </section>
  );
}
