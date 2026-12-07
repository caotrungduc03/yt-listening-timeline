import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { LessonHeader } from './components/LessonHeader';
import { PlayerPanel } from './components/PlayerPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Sidebar } from './components/Sidebar';
import { TimelinePanel } from './components/TimelinePanel';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import {
  deleteLessonApi,
  fetchLessons,
  fetchYouTubeTitle,
  saveLessonApi,
} from './lib/api';
import { buildBackupJson, parseImportedLessons } from './lib/lessonBackup';
import { buildLessonId } from './lib/lessonId';
import { formatTimelineToText, getEffectiveEnd } from './lib/timelineParser';
import { extractYouTubeVideoId, toCanonicalYouTubeUrl } from './lib/youtube';
import type { LessonRecord, PlaybackMode, TimelineItem } from './types';

interface LessonDraft {
  id: string | null;
  draftKey: string;
  url: string;
  title: string;
  rawText: string;
  items: TimelineItem[];
  createdAt: string;
  updatedAt: string;
  isSavedOnDisk: boolean;
}

function createEmptyDraft(): LessonDraft {
  return {
    id: null,
    draftKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url: '',
    title: '',
    rawText: '',
    items: [],
    createdAt: '',
    updatedAt: '',
    isSavedOnDisk: false,
  };
}

function lessonToDraft(lesson: LessonRecord): LessonDraft {
  return {
    id: lesson.id,
    draftKey: lesson.id,
    url: lesson.url || toCanonicalYouTubeUrl(lesson.videoId),
    title: lesson.title,
    rawText: lesson.rawText || formatTimelineToText(lesson.items),
    items: lesson.items,
    createdAt: lesson.createdAt,
    updatedAt: lesson.updatedAt,
    isSavedOnDisk: true,
  };
}

function sortLessonsDesc(list: LessonRecord[]): LessonRecord[] {
  return [...list].sort((a, b) => {
    const tA = Date.parse(a.updatedAt || '') || 0;
    const tB = Date.parse(b.updatedAt || '') || 0;
    return tB - tA;
  });
}

export function App() {
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [draft, setDraft] = useState<LessonDraft>(() => createEmptyDraft());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('pause');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const draftRef = useRef(draft);
  const metaSeqRef = useRef(0);

  draftRef.current = draft;

  const videoId = useMemo(() => extractYouTubeVideoId(draft.url), [draft.url]);

  const duplicateLesson = useMemo(() => {
    if (!videoId) return null;
    return lessons.find((l) => l.videoId === videoId && l.id !== draft.id) ?? null;
  }, [lessons, videoId, draft.id]);

  const player = useYouTubePlayer({
    containerRef: playerContainerRef,
    videoId,
    items: draft.items,
    activeIndex,
    playbackMode,
    onActiveIndexChange: setActiveIndex,
  });

  const activeItem =
    activeIndex !== null && draft.items[activeIndex] ? draft.items[activeIndex] : null;
  const activeEffectiveEnd =
    activeIndex !== null ? getEffectiveEnd(draft.items, activeIndex, player.duration) : null;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadLibrary = useCallback(async (selectFirstIfEmptyDraft: boolean) => {
    setIsLoading(true);
    try {
      const loaded = await fetchLessons();
      const sorted = sortLessonsDesc(loaded);
      setLessons(sorted);
      if (selectFirstIfEmptyDraft) {
        if (sorted.length > 0) {
          setDraft(lessonToDraft(sorted[0]));
        } else {
          setDraft(createEmptyDraft());
        }
        setIsDirty(false);
        setActiveIndex(null);
      }
    } catch (err) {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to read data/ directory',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLibrary(true);
  }, [loadLibrary]);

  const handleSelectLesson = useCallback((lesson: LessonRecord) => {
    setDraft(lessonToDraft(lesson));
    setIsDirty(false);
    setActiveIndex(null);
  }, []);

  const handleNewLesson = useCallback(() => {
    setDraft(createEmptyDraft());
    setIsDirty(false);
    setActiveIndex(null);
  }, []);

  const handleUrlChange = useCallback(
    (nextUrl: string) => {
      setDraft((prev) => ({ ...prev, url: nextUrl }));
      setIsDirty(true);

      const parsedId = extractYouTubeVideoId(nextUrl);
      if (!parsedId) return;

      const isDup = lessons.some((l) => l.videoId === parsedId && l.id !== draftRef.current.id);
      if (isDup || draftRef.current.title.trim()) return;

      const seq = ++metaSeqRef.current;
      void fetchYouTubeTitle(parsedId).then((fetchedTitle) => {
        if (!fetchedTitle || metaSeqRef.current !== seq) return;
        const current = draftRef.current;
        if (extractYouTubeVideoId(current.url) !== parsedId || current.title.trim()) return;
        setDraft((prev) =>
          prev.title.trim() ? prev : { ...prev, title: fetchedTitle }
        );
      });
    },
    [lessons]
  );

  const handleSave = useCallback(async () => {
    const current = draftRef.current;
    const vid = extractYouTubeVideoId(current.url);
    if (!vid) {
      setToast({ kind: 'error', text: 'Enter a valid YouTube URL or Video ID before saving.' });
      return;
    }

    const conflict = lessons.find((l) => l.videoId === vid && l.id !== current.id);
    if (conflict) {
      setToast({
        kind: 'error',
        text: `This video is already saved as "${conflict.title || conflict.id}". Click "Open saved".`,
      });
      return;
    }

    let targetId = current.isSavedOnDisk && current.id ? current.id : buildLessonId(current.title, vid);
    if (!current.isSavedOnDisk && lessons.some((l) => l.id === targetId)) {
      targetId = `${targetId}_${Date.now().toString(36).slice(-4)}`;
    }

    const payload: LessonRecord = {
      id: targetId,
      videoId: vid,
      url: current.url.trim() || toCanonicalYouTubeUrl(vid),
      title: current.title.trim() || `Video ${vid}`,
      rawText: current.rawText,
      items: current.items,
      createdAt: current.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      const saved = await saveLessonApi(payload);
      setLessons((prev) =>
        sortLessonsDesc([...prev.filter((l) => l.id !== saved.id), saved])
      );
      setDraft(lessonToDraft(saved));
      setIsDirty(false);
      setToast({ kind: 'success', text: `Saved "${saved.title}"` });
    } catch (err) {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to save lesson',
      });
    } finally {
      setIsSaving(false);
    }
  }, [lessons]);

  const handleExportLessons = useCallback(() => {
    if (lessons.length === 0) return;
    const json = buildBackupJson(lessons);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yt-listening-timeline-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToast({
      kind: 'success',
      text: `Exported ${lessons.length} ${lessons.length === 1 ? 'lesson' : 'lessons'}`,
    });
  }, [lessons]);

  const handleImportLessons = useCallback(
    async (file: File) => {
      setIsImporting(true);
      try {
        const rawText = await file.text();
        const incoming = parseImportedLessons(rawText);

        let updatedLessons = [...lessons];
        for (const item of incoming) {
          const existingByVideo = updatedLessons.find((l) => l.videoId === item.videoId);
          const payload: LessonRecord = {
            ...item,
            id: existingByVideo ? existingByVideo.id : item.id,
          };
          const saved = await saveLessonApi(payload);
          const existingIdx = updatedLessons.findIndex((l) => l.id === saved.id);
          if (existingIdx >= 0) {
            updatedLessons[existingIdx] = saved;
          } else {
            updatedLessons.unshift(saved);
          }
        }

        const sorted = sortLessonsDesc(updatedLessons);
        setLessons(sorted);
        if (!draftRef.current.isSavedOnDisk && !draftRef.current.url.trim() && sorted.length > 0) {
          setDraft(lessonToDraft(sorted[0]));
          setIsDirty(false);
          setActiveIndex(null);
        }
        setToast({
          kind: 'success',
          text: `Imported ${incoming.length} ${incoming.length === 1 ? 'lesson' : 'lessons'}`,
        });
      } catch (err) {
        setToast({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to import lessons',
        });
      } finally {
        setIsImporting(false);
      }
    },
    [lessons]
  );

  const handleDeleteLesson = useCallback(
    async (id: string) => {
      try {
        await deleteLessonApi(id);
        setLessons((prev) => {
          const remaining = prev.filter((l) => l.id !== id);
          if (draftRef.current.id === id) {
            if (remaining.length > 0) {
              setDraft(lessonToDraft(remaining[0]));
            } else {
              setDraft(createEmptyDraft());
            }
            setIsDirty(false);
            setActiveIndex(null);
          }
          return remaining;
        });
        setToast({ kind: 'success', text: 'Lesson deleted' });
      } catch (err) {
        setToast({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to delete lesson',
        });
      }
    },
    []
  );

  const handleSelectItem = useCallback(
    (index: number) => {
      const item = draftRef.current.items[index];
      if (!item) return;
      setActiveIndex(index);
      const end = getEffectiveEnd(draftRef.current.items, index, player.duration);
      player.playSegment(item.start, end);
    },
    [player]
  );

  const handlePrevItem = useCallback(() => {
    const list = draftRef.current.items;
    if (list.length === 0) return;
    const nextIdx = activeIndex === null ? 0 : Math.max(0, activeIndex - 1);
    handleSelectItem(nextIdx);
  }, [activeIndex, handleSelectItem]);

  const handleNextItem = useCallback(() => {
    const list = draftRef.current.items;
    if (list.length === 0) return;
    const nextIdx =
      activeIndex === null ? 0 : Math.min(list.length - 1, activeIndex + 1);
    handleSelectItem(nextIdx);
  }, [activeIndex, handleSelectItem]);

  const handleApplyRawText = useCallback((rawText: string, items: TimelineItem[]) => {
    setDraft((prev) => ({ ...prev, rawText, items }));
    setIsDirty(true);
    setActiveIndex(null);
  }, []);

  const handleUpdateItem = useCallback((index: number, updated: TimelineItem) => {
    setDraft((prev) => {
      const nextItems = prev.items.map((item, i) => (i === index ? updated : item));
      return {
        ...prev,
        items: nextItems,
        rawText: formatTimelineToText(nextItems),
      };
    });
    setIsDirty(true);
  }, []);

  const handleDeleteItem = useCallback((index: number) => {
    setDraft((prev) => {
      const nextItems = prev.items.filter((_, i) => i !== index);
      return {
        ...prev,
        items: nextItems,
        rawText: formatTimelineToText(nextItems),
      };
    });
    setIsDirty(true);
    setActiveIndex((prevIdx) => {
      if (prevIdx === null) return null;
      if (prevIdx === index) return null;
      return prevIdx > index ? prevIdx - 1 : prevIdx;
    });
  }, []);

  const shortcutHandlersRef = useRef({
    handleSave,
    togglePlayPause: player.togglePlayPause,
    replayCurrent: player.replayCurrent,
    seekBy: player.seekBy,
    handlePrevItem,
    handleNextItem,
  });

  shortcutHandlersRef.current = {
    handleSave,
    togglePlayPause: player.togglePlayPause,
    replayCurrent: player.replayCurrent,
    seekBy: player.seekBy,
    handlePrevItem,
    handleNextItem,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void shortcutHandlersRef.current.handleSave();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setShowShortcutsModal(false);
        setIsSidebarOpen(false);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        shortcutHandlersRef.current.togglePlayPause();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        shortcutHandlersRef.current.replayCurrent();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        shortcutHandlersRef.current.seekBy(e.shiftKey ? -5 : -3);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        shortcutHandlersRef.current.seekBy(e.shiftKey ? 5 : 3);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        shortcutHandlersRef.current.handlePrevItem();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        shortcutHandlersRef.current.handleNextItem();
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setPlaybackMode((prev) => (prev === 'loop' ? 'pause' : 'loop'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleSidebar = useCallback(() => {
    if (window.innerWidth >= 1024) {
      setIsDesktopSidebarOpen((prev) => !prev);
    } else {
      setIsSidebarOpen((prev) => !prev);
    }
  }, []);

  return (
    <div className="h-dvh flex flex-col bg-zinc-100 text-zinc-900 overflow-hidden">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          lessons={lessons}
          selectedLessonId={draft.id}
          isLoading={isLoading}
          isImporting={isImporting}
          isOpen={isSidebarOpen}
          isDesktopOpen={isDesktopSidebarOpen}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectLesson={handleSelectLesson}
          onNewLesson={handleNewLesson}
          onRefresh={() => void loadLibrary(false)}
          onExportLessons={handleExportLessons}
          onImportLessons={(file) => void handleImportLessons(file)}
          onDeleteLesson={(id) => void handleDeleteLesson(id)}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-zinc-100 overflow-hidden">
          <LessonHeader
            url={draft.url}
            videoId={videoId}
            title={draft.title}
            duplicateLesson={duplicateLesson}
            isDirty={isDirty}
            isSaving={isSaving}
            isSavedOnDisk={draft.isSavedOnDisk}
            isDesktopSidebarOpen={isDesktopSidebarOpen}
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onToggleSidebar={handleToggleSidebar}
            onUrlChange={handleUrlChange}
            onTitleChange={(title) => {
              setDraft((prev) => ({ ...prev, title }));
              setIsDirty(true);
            }}
            onOpenDuplicate={handleSelectLesson}
            onSave={() => void handleSave()}
          />

          {/* Main Study Area */}
          <div className="flex-1 min-h-0 p-2 sm:p-3 overflow-hidden flex flex-col">
            <TimelinePanel
              lessonKey={draft.draftKey}
              items={draft.items}
              rawText={draft.rawText}
              activeIndex={activeIndex}
              isPlaying={player.isPlaying}
              duration={player.duration}
              currentTime={player.currentTime}
              onSelectItem={handleSelectItem}
              onApplyRawText={handleApplyRawText}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
            />
          </div>
        </main>
      </div>

      {/* Full-Width Bottom Audio Deck + Persistent YouTube PiP */}
      <PlayerPanel
        containerRef={playerContainerRef}
        videoId={videoId}
        isReady={player.isReady}
        isPlaying={player.isPlaying}
        currentTime={player.currentTime}
        duration={player.duration}
        playbackRate={player.playbackRate}
        errorMessage={player.errorMessage}
        activeItem={activeItem}
        activeIndex={activeIndex}
        activeEffectiveEnd={activeEffectiveEnd}
        totalItems={draft.items.length}
        playbackMode={playbackMode}
        onPlaybackModeChange={setPlaybackMode}
        onTogglePlayPause={player.togglePlayPause}
        onReplayCurrent={player.replayCurrent}
        onPrevItem={handlePrevItem}
        onNextItem={handleNextItem}
        onSeekBy={player.seekBy}
        onSeekTo={player.seekTo}
        onRateChange={player.setRate}
      />

      <ShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed top-14 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-xl shadow-lg text-xs font-medium ${
            toast.kind === 'success'
              ? 'bg-emerald-700 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-100 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-100 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Close notification"
            className="ml-1 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
