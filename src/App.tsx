import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Keyboard, X, XCircle } from 'lucide-react';
import { LessonHeader } from './components/LessonHeader';
import { PlayerPanel } from './components/PlayerPanel';
import { Sidebar } from './components/Sidebar';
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
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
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
      setToast({ kind: 'success', text: `Đã lưu data/${saved.id}.json` });
    } catch (err) {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Lưu video thất bại',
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
          text: err instanceof Error ? err.message : 'Không thể xóa video',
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

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setShowShortcutsModal(false);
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
        onSelectLesson={handleSelectLesson}
        onNewLesson={handleNewLesson}
        onRefresh={() => void loadLibrary(false)}
        onDeleteLesson={(id) => void handleDeleteLesson(id)}
      />

      <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-100 overflow-hidden">
        <LessonHeader
          url={draft.url}
          videoId={videoId}
          title={draft.title}
          duplicateLesson={duplicateLesson}
          isDirty={isDirty}
          isSaving={isSaving}
          isSavedOnDisk={draft.isSavedOnDisk}
          onOpenShortcuts={() => setShowShortcutsModal(true)}
          onUrlChange={handleUrlChange}
          onTitleChange={(title) => {
            setDraft((prev) => ({ ...prev, title }));
            setIsDirty(true);
          }}
          onOpenDuplicate={handleSelectLesson}
          onSave={() => void handleSave()}
        />

        {/* Khung học tập chính: Surface Hierarchy trên nền bg-slate-100 */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-hidden">
          <div className="h-full grid grid-cols-1 lg:grid-cols-[minmax(380px,460px)_1fr] gap-4 items-stretch">
            <div className="h-full overflow-y-auto lg:overflow-hidden">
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

            <div className="h-full overflow-hidden flex flex-col">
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

      {/* Modal Bảng tra cứu phím tắt (Surface Card) */}
      {showShortcutsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setShowShortcutsModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Keyboard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Phím tắt luyện nghe</h3>
                  <p className="text-xs text-slate-500 font-medium">Thao tác nhanh không cần rời tay khỏi phím</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 text-sm text-slate-700">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Phát / Tạm dừng</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                  Space
                </kbd>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Nghe lại câu hiện tại</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                  R
                </kbd>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Bật / Tắt lặp lại câu</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                  L
                </kbd>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Chuyển câu Trước / Sau</span>
                <div className="flex items-center gap-1">
                  <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                    ↑
                  </kbd>
                  <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                    ↓
                  </kbd>
                </div>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Tua lùi / tiến 3 giây</span>
                <div className="flex items-center gap-1">
                  <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                    ←
                  </kbd>
                  <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                    →
                  </kbd>
                </div>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                <span className="font-medium text-xs text-slate-700">Lưu video</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-white shadow-2xs font-mono text-xs font-bold text-slate-800">
                  Ctrl + S
                </kbd>
              </div>
            </div>

            <div className="pt-1 text-right">
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-xl shadow-xl text-xs font-medium ${
            toast.kind === 'success'
              ? 'bg-emerald-950 text-emerald-50'
              : 'bg-rose-950 text-rose-50'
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
