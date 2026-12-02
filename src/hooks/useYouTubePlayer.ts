import { useCallback, useEffect, useRef, useState } from 'react';
import { getEffectiveEnd } from '../lib/timelineParser';
import type { PlaybackMode, TimelineItem } from '../types';

interface YTPlayer {
  destroy(): void;
  cueVideoById(videoId: string): void;
  loadVideoById(videoId: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  setPlaybackRate(suggestedRate: number): void;
  getPlayerState(): number;
}

interface YTPlayerOptions {
  height?: string | number;
  width?: string | number;
  videoId: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YTPlayer }) => void;
    onStateChange?: (event: { target: YTPlayer; data: number }) => void;
    onError?: (event: { target: YTPlayer; data: number }) => void;
  };
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayer;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('Failed to initialize YouTube IFrame API'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Could not load YouTube IFrame API (check your internet connection)'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function mapYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid YouTube URL or Video ID.';
    case 5:
      return 'HTML5 player error for this video.';
    case 100:
      return 'Video not found (it may be deleted or set to Private).';
    case 101:
    case 150:
      return 'Video does not allow embedding (check embed settings or use a Public/Unlisted video).';
    default:
      return `Unable to play YouTube video (error code ${code}).`;
  }
}

export interface UseYouTubePlayerOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoId: string | null;
  items: TimelineItem[];
  activeIndex: number | null;
  playbackMode: PlaybackMode;
  onActiveIndexChange?: (index: number) => void;
}

export interface UseYouTubePlayerResult {
  isReady: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  errorMessage: string | null;
  playSegment: (start: number, end?: number | null) => void;
  togglePlayPause: () => void;
  replayCurrent: () => void;
  seekBy: (deltaSeconds: number) => void;
  seekTo: (targetSeconds: number) => void;
  setRate: (rate: number) => void;
}

export function useYouTubePlayer({
  containerRef,
  videoId,
  items,
  activeIndex,
  playbackMode,
  onActiveIndexChange,
}: UseYouTubePlayerOptions): UseYouTubePlayerResult {
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playerRef = useRef<YTPlayer | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const latestVideoIdRef = useRef<string | null>(videoId);
  const itemsRef = useRef(items);
  const activeIndexRef = useRef(activeIndex);
  const playbackModeRef = useRef(playbackMode);
  const onActiveIndexChangeRef = useRef(onActiveIndexChange);
  const playbackRateRef = useRef(playbackRate);
  const durationRef = useRef(duration);
  const seekGuardUntilRef = useRef(0);
  const pausedAtEndRef = useRef(false);
  const activeRangeRef = useRef<{ start: number; end: number | null } | null>(null);
  const pendingPlayRef = useRef<{ start: number; end: number | null } | null>(null);

  latestVideoIdRef.current = videoId;
  itemsRef.current = items;
  activeIndexRef.current = activeIndex;
  playbackModeRef.current = playbackMode;
  onActiveIndexChangeRef.current = onActiveIndexChange;
  playbackRateRef.current = playbackRate;
  durationRef.current = duration;

  useEffect(() => {
    if (activeIndex !== null && items[activeIndex]) {
      activeRangeRef.current = {
        start: items[activeIndex].start,
        end: getEffectiveEnd(items, activeIndex, duration),
      };
    } else {
      activeRangeRef.current = null;
    }
  }, [activeIndex, items, duration]);

  const getActiveBounds = useCallback((): { start: number; end: number | null } | null => {
    const idx = activeIndexRef.current;
    const list = itemsRef.current;
    if (idx !== null && list[idx]) {
      return {
        start: list[idx].start,
        end: getEffectiveEnd(list, idx, durationRef.current),
      };
    }
    return activeRangeRef.current;
  }, []);

  // Create or tear down the YouTube player instance based on whether a videoId exists.
  useEffect(() => {
    const container = containerRef.current;
    if (!videoId || !container) {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore YT destroy errors during teardown.
        }
        playerRef.current = null;
      }
      if (container) {
        container.innerHTML = '';
      }
      loadedVideoIdRef.current = null;
      pausedAtEndRef.current = false;
      setIsReady(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setErrorMessage(null);
      return;
    }

    // Reuse existing player when switching between valid YouTube videos.
    if (playerRef.current) {
      if (loadedVideoIdRef.current !== videoId) {
        loadedVideoIdRef.current = videoId;
        pausedAtEndRef.current = false;
        setErrorMessage(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        try {
          playerRef.current.cueVideoById(videoId);
        } catch {
          // Player may not have finished onReady yet; onReady handles latestVideoIdRef.
        }
      }
      return;
    }

    let cancelled = false;
    setIsReady(false);
    setErrorMessage(null);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || !latestVideoIdRef.current) return;

        const targetEl = document.createElement('div');
        targetEl.className = 'w-full h-full';
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(targetEl);

        const initialVideoId = latestVideoIdRef.current;
        loadedVideoIdRef.current = initialVideoId;

        const player = new YT.Player(targetEl, {
          width: '100%',
          height: '100%',
          videoId: initialVideoId,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const ytPlayer = event.target;
              setIsReady(true);
              setErrorMessage(null);

              if (
                latestVideoIdRef.current &&
                latestVideoIdRef.current !== initialVideoId
              ) {
                loadedVideoIdRef.current = latestVideoIdRef.current;
                ytPlayer.cueVideoById(latestVideoIdRef.current);
              }

              const dur = ytPlayer.getDuration();
              if (Number.isFinite(dur) && dur > 0) {
                setDuration(dur);
              }
              if (playbackRateRef.current !== 1) {
                ytPlayer.setPlaybackRate(playbackRateRef.current);
              }

              if (pendingPlayRef.current) {
                const pending = pendingPlayRef.current;
                pendingPlayRef.current = null;
                activeRangeRef.current = pending;
                pausedAtEndRef.current = false;
                seekGuardUntilRef.current = Date.now() + 450;
                ytPlayer.seekTo(pending.start, true);
                ytPlayer.playVideo();
                setCurrentTime(pending.start);
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const ytPlayer = event.target;
              const dur = ytPlayer.getDuration();
              if (Number.isFinite(dur) && dur > 0) {
                setDuration(dur);
              }

              const state = event.data;
              if (state === YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                setErrorMessage(null);
                if (ytPlayer.getPlaybackRate() !== playbackRateRef.current) {
                  ytPlayer.setPlaybackRate(playbackRateRef.current);
                }
              } else if (state === YT.PlayerState.PAUSED || state === YT.PlayerState.CUED) {
                setIsPlaying(false);
                const t = ytPlayer.getCurrentTime();
                if (Number.isFinite(t)) setCurrentTime(t);
              } else if (state === YT.PlayerState.ENDED) {
                const bounds = getActiveBounds();
                if (playbackModeRef.current === 'loop' && bounds) {
                  pausedAtEndRef.current = false;
                  seekGuardUntilRef.current = Date.now() + 450;
                  ytPlayer.seekTo(bounds.start, true);
                  ytPlayer.playVideo();
                } else {
                  if (playbackModeRef.current === 'pause' && bounds) {
                    pausedAtEndRef.current = true;
                  }
                  setIsPlaying(false);
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              setIsPlaying(false);
              setErrorMessage(mapYouTubeError(event.data));
            },
          },
        });

        playerRef.current = player;
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to load YouTube player');
        }
      });

    return () => {
      cancelled = true;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore YT destroy errors during StrictMode cleanup.
        }
        playerRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      loadedVideoIdRef.current = null;
    };
    // Intentionally keyed on Boolean(videoId): switching between two valid IDs cues in-place above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(videoId), containerRef, getActiveBounds]);

  // Also ensure videoId updates while effect dependencies didn't re-mount trigger cueVideoById.
  useEffect(() => {
    const player = playerRef.current;
    if (!videoId || !player || loadedVideoIdRef.current === videoId) return;
    loadedVideoIdRef.current = videoId;
    pausedAtEndRef.current = false;
    setErrorMessage(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    if (isReady) {
      player.cueVideoById(videoId);
    }
  }, [videoId, isReady]);

  // Poll player timestamp while playing to enforce segment pause/loop and track continuous index.
  useEffect(() => {
    if (!isPlaying || !isReady) return;

    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      const t = player.getCurrentTime();
      if (!Number.isFinite(t)) return;
      setCurrentTime(t);

      const dur = player.getDuration();
      if (Number.isFinite(dur) && dur > 0 && dur !== durationRef.current) {
        setDuration(dur);
      }

      if (Date.now() < seekGuardUntilRef.current) {
        return;
      }

      const mode = playbackModeRef.current;
      const bounds = getActiveBounds();

      if (mode === 'pause' && bounds && bounds.end !== null && t >= bounds.end - 0.08) {
        pausedAtEndRef.current = true;
        player.pauseVideo();
        setIsPlaying(false);
        return;
      }

      if (mode === 'loop' && bounds && bounds.end !== null && t >= bounds.end - 0.08) {
        pausedAtEndRef.current = false;
        seekGuardUntilRef.current = Date.now() + 450;
        player.seekTo(bounds.start, true);
        setCurrentTime(bounds.start);
        return;
      }

      if (mode === 'continuous') {
        const list = itemsRef.current;
        const effectiveDuration = Number.isFinite(dur) && dur > 0 ? dur : durationRef.current;
        for (let i = 0; i < list.length; i += 1) {
          const segStart = list[i].start;
          const segEnd = getEffectiveEnd(list, i, effectiveDuration);
          if (t >= segStart - 0.05 && (segEnd === null || t < segEnd - 0.05)) {
            if (activeIndexRef.current !== i) {
              onActiveIndexChangeRef.current?.(i);
            }
            break;
          }
        }
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [isPlaying, isReady, getActiveBounds]);

  const playSegment = useCallback((start: number, end: number | null = null) => {
    const player = playerRef.current;
    activeRangeRef.current = { start, end };
    pausedAtEndRef.current = false;

    if (!player || !isReady) {
      pendingPlayRef.current = { start, end };
      return;
    }

    seekGuardUntilRef.current = Date.now() + 450;
    player.seekTo(start, true);
    player.playVideo();
    setCurrentTime(start);
  }, [isReady]);

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player || !isReady) return;

    if (isPlaying) {
      pausedAtEndRef.current = false;
      player.pauseVideo();
      return;
    }

    const bounds = getActiveBounds();
    const t = player.getCurrentTime();
    if (
      bounds &&
      (pausedAtEndRef.current || (bounds.end !== null && t >= bounds.end - 0.15))
    ) {
      pausedAtEndRef.current = false;
      seekGuardUntilRef.current = Date.now() + 450;
      player.seekTo(bounds.start, true);
      player.playVideo();
      setCurrentTime(bounds.start);
      return;
    }

    pausedAtEndRef.current = false;
    player.playVideo();
  }, [isReady, isPlaying, getActiveBounds]);

  const replayCurrent = useCallback(() => {
    const player = playerRef.current;
    if (!player || !isReady) return;

    const bounds = getActiveBounds();
    let targetStart = 0;
    if (bounds) {
      targetStart = bounds.start;
    } else if (itemsRef.current.length > 0) {
      targetStart = itemsRef.current[0].start;
      onActiveIndexChangeRef.current?.(0);
    }

    pausedAtEndRef.current = false;
    seekGuardUntilRef.current = Date.now() + 450;
    player.seekTo(targetStart, true);
    player.playVideo();
    setCurrentTime(targetStart);
  }, [isReady, getActiveBounds]);

  const seekBy = useCallback((deltaSeconds: number) => {
    const player = playerRef.current;
    if (!player || !isReady) return;

    const t = player.getCurrentTime();
    const dur = player.getDuration() || durationRef.current;
    const rawNext = t + deltaSeconds;
    const next = Math.max(0, dur > 0 ? Math.min(dur, rawNext) : rawNext);

    pausedAtEndRef.current = false;
    seekGuardUntilRef.current = Date.now() + 450;
    player.seekTo(next, true);
    setCurrentTime(next);
  }, [isReady]);

  const seekTo = useCallback((targetSeconds: number) => {
    const player = playerRef.current;
    if (!player || !isReady) return;

    const dur = player.getDuration() || durationRef.current;
    const clamped = Math.max(0, dur > 0 ? Math.min(dur, targetSeconds) : targetSeconds);

    pausedAtEndRef.current = false;
    seekGuardUntilRef.current = Date.now() + 450;
    player.seekTo(clamped, true);
    setCurrentTime(clamped);
  }, [isReady]);

  const setRate = useCallback((rate: number) => {
    playbackRateRef.current = rate;
    setPlaybackRate(rate);
    if (playerRef.current && isReady) {
      playerRef.current.setPlaybackRate(rate);
    }
  }, [isReady]);

  return {
    isReady,
    isPlaying,
    currentTime,
    duration,
    playbackRate,
    errorMessage,
    playSegment,
    togglePlayPause,
    replayCurrent,
    seekBy,
    seekTo,
    setRate,
  };
}
