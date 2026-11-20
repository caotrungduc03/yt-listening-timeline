import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { LessonHeader } from './components/LessonHeader';
import { PlayerPanel } from './components/PlayerPanel';
import { Sidebar, type LibraryFilter } from './components/Sidebar';
import { TimelinePanel } from './components/TimelinePanel';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import {
  deleteLessonApi,
  fetchLessons,
  fetchYouTubeTitle,
  saveLessonApi,
} from './lib/api';
import { buildLessonId } from './lib/lessonId';
import { formatTimelineToText, getEffectiveEnd } from './lib/timelineParser';
import { extractYouTubeVideoId, toCanonicalYouTubeUrl } from './lib/youtube';
import type { LessonRecord, PlaybackMode, TimelineItem } from './types';

interface LessonDraft {
  id: string | null;
  draftKey: string;
  url: string;
  title: string;
  group: string;
  tagsInput: string;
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
    group: '',
    tagsInput: '',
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
    group: lesson.group,
    tagsInput: lesson.tags.join(', '),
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
  const [isDirty, setIsDirty] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('pause');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<LibraryFilter>({ type: 'all' });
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

  const existingGroups = useMemo(
    () =>
      Array.from(new Set(lessons.map((l) => l.group.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'vi')
      ),
    [lessons]
  );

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
        text: err instanceof Error ? err.message : 'Không thể đọc thư mục data/',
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
      setToast({ kind: 'error', text: 'Hãy nhập link hoặc Video ID YouTube hợp lệ trước khi lưu.' });
      return;
    }

    const conflict = lessons.find((l) => l.videoId === vid && l.id !== current.id);
    if (conflict) {
      setToast({
        kind: 'error',
        text: `Video này đã lưu ở bài "${conflict.title || conflict.id}". Hãy bấm "Mở bản đã lưu".`,
      });
      return;
    }

    let targetId = current.isSavedOnDisk && current.id ? current.id : buildLessonId(current.title, vid);
    if (!current.isSavedOnDisk && lessons.some((l) => l.id === targetId)) {
      targetId = `${targetId}_${Date.now().toString(36).slice(-4)}`;
    }

    const tags = Array.from(
      new Set(
        current.tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );

    const payload: LessonRecord = {
      id: targetId,
      videoId: vid,
      url: current.url.trim() || toCanonicalYouTubeUrl(vid),
      title: current.title.trim() || `Video ${vid}`,
      group: current.group.trim(),
      tags,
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
      setToast({ kind: 'success', text: `Đã lưu data/${saved.id}.json` });
    } catch (err) {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Lưu bài học thất bại',
      });
    } finally {
      setIsSaving(false);
    }
  }, [lessons]);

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
        setToast({ kind: 'success', text: `Đã xóa data/${id}.json` });
      } catch (err) {
        setToast({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Không thể xóa bài học',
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

  const handleAddItemAtCurrentTime = useCallback((): number => {
    const currentList = draftRef.current.items;
    const newIndex = currentList.length;
    const startSec = Math.max(0, Math.round(player.currentTime));
    const newItem: TimelineItem = {
      id: `item-${Date.now()}-${newIndex + 1}`,
      start: startSec,
      end: null,
      label: `Câu ${newIndex + 1}`,
    };
    const nextItems = [...currentList, newItem];
    setDraft((prev) => ({
      ...prev,
      items: nextItems,
      rawText: formatTimelineToText(nextItems),
    }));
    setIsDirty(true);
    return newIndex;
  }, [player.currentTime]);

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

  return (
    <div className="h-screen flex flex-col lg:flex-row bg-slate-100 text-slate-900 overflow-hidden">
      <Sidebar
        lessons={lessons}
        selectedLessonId={draft.id}
        isLoading={isLoading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedFilter={selectedFilter}
        onFilterChange={setSelectedFilter}
        onSelectLesson={handleSelectLesson}
        onNewLesson={handleNewLesson}
        onRefresh={() => void loadLibrary(false)}
        onDeleteLesson={(id) => void handleDeleteLesson(id)}
      />

      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        <LessonHeader
          url={draft.url}
          videoId={videoId}
          title={draft.title}
          group={draft.group}
          tagsInput={draft.tagsInput}
          existingGroups={existingGroups}
          duplicateLesson={duplicateLesson}
          isDirty={isDirty}
          isSaving={isSaving}
          isSavedOnDisk={draft.isSavedOnDisk}
          onUrlChange={handleUrlChange}
          onTitleChange={(title) => {
            setDraft((prev) => ({ ...prev, title }));
            setIsDirty(true);
          }}
          onGroupChange={(group) => {
            setDraft((prev) => ({ ...prev, group }));
            setIsDirty(true);
          }}
          onTagsInputChange={(tagsInput) => {
            setDraft((prev) => ({ ...prev, tagsInput }));
            setIsDirty(true);
          }}
          onOpenDuplicate={handleSelectLesson}
          onSave={() => void handleSave()}
        />

        <div className="flex-1 min-h-0 p-4 overflow-y-auto lg:overflow-hidden">
          <div className="h-full grid grid-cols-1 lg:grid-cols-[minmax(360px,460px)_1fr] gap-4 items-start lg:items-stretch">
            <div className="lg:overflow-y-auto lg:max-h-full">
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
                onRateChange={player.setRate}
              />
            </div>

            <div className="min-h-[340px] lg:min-h-0 lg:h-full flex flex-col">
              <TimelinePanel
                lessonKey={draft.draftKey}
                items={draft.items}
                rawText={draft.rawText}
                activeIndex={activeIndex}
                isPlaying={player.isPlaying}
                duration={player.duration}
                currentTime={player.currentTime}
                playbackMode={playbackMode}
                onSelectItem={handleSelectItem}
                onApplyRawText={handleApplyRawText}
                onUpdateItem={handleUpdateItem}
                onDeleteItem={handleDeleteItem}
                onAddItemAtCurrentTime={handleAddItemAtCurrentTime}
              />
            </div>
          </div>
        </div>
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-lg shadow-lg border text-xs font-medium ${
            toast.kind === 'success'
              ? 'bg-emerald-950 text-emerald-50 border-emerald-800'
              : 'bg-rose-950 text-rose-50 border-rose-800'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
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
