import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Headphones,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatTime,
  formatTimePrecise,
  getEffectiveEnd,
  parseTimelineText,
  parseTimeString,
} from '../lib/timelineParser';
import type { PlaybackMode, TimelineItem } from '../types';

const SAMPLE_TIMELINE = `# Part 1
## Questions 1-2
00:05 - 00:18 Câu 1: Giới thiệu chủ đề bài nghe
00:20 - 00:36 Câu 2: Chi tiết thời gian và địa điểm

## Questions 3-4
00:40 Câu 3: Giải thích lý do (tự suy kết thúc tới câu 4)
00:58 Câu 4: Kết luận của người nói

# Part 2
## Questions 5-6
01:10 - 01:30 Câu 5: Lời khuyên của chuyên gia
01:35 - 02:00 Câu 6: Tóm tắt nội dung chính`;

interface TimelinePanelProps {
  lessonKey: string;
  items: TimelineItem[];
  rawText: string;
  activeIndex: number | null;
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  playbackMode: PlaybackMode;
  onSelectItem: (index: number) => void;
  onApplyRawText: (rawText: string, items: TimelineItem[]) => void;
  onUpdateItem: (index: number, updated: TimelineItem) => void;
  onDeleteItem: (index: number) => void;
  onAddItemAtCurrentTime: () => number;
  onPlaybackModeChange?: (mode: PlaybackMode) => void;
}

/**
 * Animated Sound Wave Equalizer for currently playing questions (Zero layout shift).
 */
function SoundWaveBars({ isAmber }: { isAmber?: boolean }) {
  const barColor = isAmber ? 'bg-amber-500' : 'bg-indigo-600';
  return (
    <div className="flex items-end gap-0.5 h-3.5 px-0.5 shrink-0" title="Đang phát" aria-hidden="true">
      <span
        className={`w-0.5 ${barColor} rounded-full animate-pulse h-2`}
        style={{ animationDuration: '500ms' }}
      />
      <span
        className={`w-0.5 ${barColor} rounded-full animate-bounce h-3.5`}
        style={{ animationDuration: '400ms' }}
      />
      <span
        className={`w-0.5 ${barColor} rounded-full animate-pulse h-1.5`}
        style={{ animationDuration: '650ms' }}
      />
      <span
        className={`w-0.5 ${barColor} rounded-full animate-bounce h-3`}
        style={{ animationDuration: '500ms' }}
      />
    </div>
  );
}

export function TimelinePanel({
  lessonKey,
  items,
  rawText,
  activeIndex,
  isPlaying,
  duration,
  currentTime,
  playbackMode,
  onSelectItem,
  onApplyRawText,
  onUpdateItem,
  onDeleteItem,
  onAddItemAtCurrentTime,
  onPlaybackModeChange,
}: TimelinePanelProps) {
  // View mode: 'study' (Focus Listening) or 'editor' (Raw Text & Timeline Config)
  const [activeTab, setActiveTab] = useState<'study' | 'editor'>(
    items.length === 0 ? 'editor' : 'study'
  );
  const [draftRawText, setDraftRawText] = useState(rawText);
  const [searchQuery, setSearchQuery] = useState('');

  // Level 1: Part filter tab ('all' or specific part name like "Part 1")
  const [selectedPart, setSelectedPart] = useState<string>('all');

  // Popover menu for item actions (...)
  const [menuOpenIndex, setMenuOpenIndex] = useState<number | null>(null);

  // Inline editing state for a question card
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Close popup menu when clicking outside
  useEffect(() => {
    if (menuOpenIndex === null) return;
    const handleDocumentClick = () => setMenuOpenIndex(null);
    window.addEventListener('click', handleDocumentClick);
    return () => window.removeEventListener('click', handleDocumentClick);
  }, [menuOpenIndex]);

  // Reset editor tab & inline edits when opening a different lesson.
  useEffect(() => {
    setActiveTab(items.length === 0 ? 'editor' : 'study');
    setEditingIndex(null);
    setEditError(null);
    setSearchQuery('');
    setSelectedPart('all');
    setMenuOpenIndex(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonKey]);

  // Keep draftRawText synchronized when rawText changes from outside.
  useEffect(() => {
    setDraftRawText(rawText);
  }, [rawText]);

  // Smoothly keep the active timeline item visible in study mode.
  useEffect(() => {
    if (activeIndex === null || activeTab !== 'study') return;
    const el = rowRefs.current[activeIndex];
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeIndex, activeTab]);

  const previewParse = useMemo(() => parseTimelineText(draftRawText), [draftRawText]);

  // Extract distinct Parts (Level 1) from items
  const availableParts = useMemo(() => {
    const partsMap = new Map<string, number>();
    for (const item of items) {
      if (item.part) {
        partsMap.set(item.part, (partsMap.get(item.part) || 0) + 1);
      }
    }
    return Array.from(partsMap.entries()).map(([partName, count]) => ({
      name: partName,
      count,
    }));
  }, [items]);

  // Filtered items based on active Part filter (Level 1) and Search query
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return items
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item, originalIndex }) => {
        // Part filter
        if (selectedPart !== 'all' && item.part !== selectedPart) {
          return false;
        }

        // Search query filter
        if (!q) return true;
        const questionNumberStr = `câu ${originalIndex + 1}`;
        const labelLower = item.label.toLowerCase();
        const startStr = formatTime(item.start);
        const sectionLower = item.section ? item.section.toLowerCase() : '';
        const partLower = item.part ? item.part.toLowerCase() : '';

        return (
          labelLower.includes(q) ||
          questionNumberStr.includes(q) ||
          startStr.includes(q) ||
          sectionLower.includes(q) ||
          partLower.includes(q)
        );
      });
  }, [items, selectedPart, searchQuery]);

  const startInlineEdit = (index: number, item: TimelineItem) => {
    setEditingIndex(index);
    setEditStart(formatTimePrecise(item.start));
    setEditEnd(item.end !== null ? formatTimePrecise(item.end) : '');
    setEditLabel(item.label);
    setEditError(null);
    setMenuOpenIndex(null);
  };

  const nudgeTimeInput = (currentValue: string, deltaSeconds: number): string => {
    const parsed = parseTimeString(currentValue);
    const base = parsed ?? 0;
    const next = Math.max(0, Math.round((base + deltaSeconds) * 10) / 10);
    return formatTimePrecise(next);
  };

  const setEditTimeToCurrent = (which: 'start' | 'end') => {
    const timeFormatted = formatTimePrecise(Math.max(0, currentTime));
    if (which === 'start') {
      setEditStart(timeFormatted);
    } else {
      setEditEnd(timeFormatted);
    }
  };

  const commitInlineEdit = (index: number) => {
    const startSec = parseTimeString(editStart);
    if (startSec === null) {
      setEditError('Mốc bắt đầu không hợp lệ (dùng MM:SS hoặc HH:MM:SS).');
      return;
    }

    let endSec: number | null = null;
    if (editEnd.trim()) {
      const parsedEnd = parseTimeString(editEnd);
      if (parsedEnd === null) {
        setEditError('Mốc kết thúc không hợp lệ (để trống nếu tự suy theo câu sau).');
        return;
      }
      if (parsedEnd <= startSec) {
        setEditError('Mốc kết thúc phải lớn hơn mốc bắt đầu.');
        return;
      }
      endSec = parsedEnd;
    }

    const existing = items[index];
    if (!existing) return;

    onUpdateItem(index, {
      ...existing,
      start: startSec,
      end: endSec,
      label: editLabel.trim() || `Câu ${index + 1}`,
    });
    setEditingIndex(null);
    setEditError(null);
  };

  const handleApplyRaw = () => {
    onApplyRawText(draftRawText, previewParse.items);
    if (previewParse.items.length > 0) {
      setActiveTab('study');
    }
  };

  const handleAddClick = () => {
    const newIndex = onAddItemAtCurrentTime();
    const startSec = Math.max(0, Math.round(currentTime));
    setActiveTab('study');
    setEditingIndex(newIndex);
    setEditStart(formatTimePrecise(startSec));
    setEditEnd('');
    setEditLabel(`Câu ${newIndex + 1}`);
    setEditError(null);
  };

  const handleReplayItem = (index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    onSelectItem(index);
    setMenuOpenIndex(null);
  };

  const handleToggleLoopItem = (index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (onPlaybackModeChange) {
      if (activeIndex === index && playbackMode === 'loop') {
        onPlaybackModeChange('pause');
      } else {
        onSelectItem(index);
        onPlaybackModeChange('loop');
      }
    } else {
      onSelectItem(index);
    }
    setMenuOpenIndex(null);
  };

  const handlePrevQuestion = () => {
    if (activeIndex === null) {
      if (items.length > 0) onSelectItem(0);
      return;
    }
    if (activeIndex > 0) {
      onSelectItem(activeIndex - 1);
    }
  };

  const handleNextQuestion = () => {
    if (activeIndex === null) {
      if (items.length > 0) onSelectItem(0);
      return;
    }
    if (activeIndex < items.length - 1) {
      onSelectItem(activeIndex + 1);
    }
  };

  return (
    <section className="bg-white rounded-2xl shadow-xs flex flex-col min-h-0 h-full overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-100/80 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-2xs">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                Danh sách câu hỏi
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 tabular-nums">
                {items.length} câu
              </span>
            </div>
            {activeIndex !== null && items[activeIndex] && (
              <p className="text-xs text-slate-500 font-medium">
                Đang nghe: <span className="text-indigo-600 font-bold">Câu {activeIndex + 1}</span>{' '}
                {playbackMode === 'loop' && (
                  <span className="text-amber-600 font-bold">(Lặp câu)</span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Action Controls & Tab switcher */}
        <div className="flex items-center gap-2">
          {/* Quick Prev / Next navigation */}
          {items.length > 1 && (
            <div className="flex items-center bg-slate-200/60 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={handlePrevQuestion}
                disabled={activeIndex === null || activeIndex <= 0}
                title="Câu trước (Phím ↑)"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors duration-150 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono px-1.5 text-slate-600 font-semibold tabular-nums">
                {activeIndex !== null ? `${activeIndex + 1}/${items.length}` : `—/${items.length}`}
              </span>
              <button
                type="button"
                onClick={handleNextQuestion}
                disabled={activeIndex === null || activeIndex >= items.length - 1}
                title="Câu sau (Phím ↓)"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors duration-150 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Mode switch: Luyện nghe vs Dán timeline (Segmented Tonal Pill - Zero border flicker) */}
          <div className="inline-flex p-1 bg-slate-200/60 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('study')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer ${
                activeTab === 'study'
                  ? 'bg-white text-indigo-700 font-bold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Luyện nghe</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-indigo-700 font-bold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Dán timeline</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddClick}
            title="Thêm câu mới tại mốc thời gian đang phát"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 shadow-xs transition-colors duration-150 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thêm câu</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: DÁN TIMELINE (EDITOR MODE) */}
      {activeTab === 'editor' ? (
        <div className="flex-1 flex flex-col p-4 sm:p-5 bg-slate-50/50 overflow-y-auto space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Nhập danh sách mốc thời gian bài nghe (Hỗ trợ 3 độ sâu)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Độ sâu 1: <code className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-semibold"># Part 1</code> · Độ sâu 2: <code className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-semibold">## Questions 1-5</code> · Độ sâu 3: <code className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-semibold">00:15 - 00:42 Câu 1</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraftRawText(SAMPLE_TIMELINE)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
            >
              Dán mẫu chuẩn 3 độ sâu
            </button>
          </div>

          <textarea
            rows={10}
            value={draftRawText}
            onChange={(e) => setDraftRawText(e.target.value)}
            placeholder={`# Part 1\n## Questions 1-5\n00:07 - 00:18 Câu 1: Name of applicant\n00:20 - 00:35 Câu 2: Contact number\n\n# Part 2\n## Questions 6-10\n01:10 - 01:30 Câu 6: Address`}
            className="w-full flex-1 min-h-[200px] p-3.5 text-sm font-mono leading-relaxed bg-white rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-sm text-slate-600">
              Nhận diện:{' '}
              <strong className="text-indigo-700 font-bold tabular-nums">
                {previewParse.items.length} câu
              </strong>
              {previewParse.skippedLines > 0 && (
                <span className="ml-2 text-amber-700 font-medium">
                  · Bỏ qua {previewParse.skippedLines} dòng không có mốc
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('study')}
                  className="px-4 py-2 rounded-xl bg-slate-200/70 text-slate-700 text-sm font-semibold hover:bg-slate-200 transition-colors duration-150 cursor-pointer"
                >
                  Quay lại luyện nghe
                </button>
              )}
              <button
                type="button"
                onClick={handleApplyRaw}
                disabled={previewParse.items.length === 0 && draftRawText.trim().length > 0}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors duration-150 cursor-pointer"
              >
                Áp dụng timeline
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* VIEW 2: LUYỆN NGHE (STUDY MODE) */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* LEVEL 1: Part Filter Tabs (Surface-based Segmented Pills - ZERO BORDER FLICKER) */}
          {availableParts.length > 0 && (
            <div className="px-4 py-2 bg-slate-100/60 border-b border-slate-100/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setSelectedPart('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  selectedPart === 'all'
                    ? 'bg-white text-indigo-700 font-bold shadow-xs'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                Tất cả ({items.length})
              </button>
              {availableParts.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedPart(name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    selectedPart === name
                      ? 'bg-white text-indigo-700 font-bold shadow-xs'
                      : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <span>{name}</span>
                  <span
                    className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
                      selectedPart === name
                        ? 'bg-indigo-100 text-indigo-700 font-bold'
                        : 'bg-slate-200/80 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Quick Search Header if there are items */}
          {items.length > 0 && (
            <div className="px-4 py-2 bg-white border-b border-slate-100/60 flex items-center justify-between gap-3 shrink-0">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm câu hỏi..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs sm:text-sm bg-slate-100/80 hover:bg-slate-100 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-colors duration-150"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchQuery && (
                <span className="text-xs font-semibold text-indigo-600 tabular-nums">
                  Khớp {filteredItems.length} / {items.length} câu
                </span>
              )}
            </div>
          )}

          {/* Cards List or Single Empty State */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-xs">
                  <Headphones className="w-7 h-7" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900">
                    Chưa có danh sách câu hỏi
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    Dán mốc timeline từ mô tả YouTube để bắt đầu luyện nghe.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('editor')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-colors duration-150 shadow-xs cursor-pointer"
                  >
                    Dán timeline câu hỏi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftRawText(SAMPLE_TIMELINE);
                      setActiveTab('editor');
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 transition-colors duration-150 cursor-pointer"
                  >
                    Dùng mẫu thử có sẵn
                  </button>
                </div>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400 space-y-2">
                <p>Không tìm thấy câu hỏi nào phù hợp với bộ lọc hiện tại.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedPart('all');
                  }}
                  className="text-indigo-600 font-semibold hover:underline cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              filteredItems.map(({ item, originalIndex: index }, listIdx) => {
                const isActive = activeIndex === index;
                const isEditing = editingIndex === index;
                const effectiveEnd = getEffectiveEnd(items, index, duration);
                const isInferredEnd = item.end === null && effectiveEnd !== null;
                const isLoopMode = isActive && playbackMode === 'loop';

                const itemDuration =
                  effectiveEnd !== null && effectiveEnd > item.start
                    ? effectiveEnd - item.start
                    : 0;

                // LEVEL 2: Section divider between question groups
                const prevItem = listIdx > 0 ? filteredItems[listIdx - 1]?.item : null;
                const isNewSection = item.section && item.section !== prevItem?.section;

                if (isEditing) {
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 bg-slate-100/80 rounded-xl space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-800">
                          Sửa Câu {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingIndex(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-bold text-slate-700">
                              Mốc bắt đầu
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditTimeToCurrent('start')}
                              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                            >
                              Giờ hiện tại ({formatTime(currentTime)})
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditStart((v) => nudgeTimeInput(v, -1))}
                              className="px-2 py-1 rounded-lg bg-white text-xs font-mono font-bold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                            >
                              -1s
                            </button>
                            <input
                              type="text"
                              value={editStart}
                              onChange={(e) => setEditStart(e.target.value)}
                              className="w-full px-2.5 py-1 text-sm font-mono font-bold bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                            <button
                              type="button"
                              onClick={() => setEditStart((v) => nudgeTimeInput(v, 1))}
                              className="px-2 py-1 rounded-lg bg-white text-xs font-mono font-bold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                            >
                              +1s
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-bold text-slate-700">
                              Mốc kết thúc (để trống = tự suy)
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditTimeToCurrent('end')}
                              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                            >
                              Giờ hiện tại ({formatTime(currentTime)})
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditEnd((v) => nudgeTimeInput(v, -1))}
                              className="px-2 py-1 rounded-lg bg-white text-xs font-mono font-bold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                            >
                              -1s
                            </button>
                            <input
                              type="text"
                              value={editEnd}
                              onChange={(e) => setEditEnd(e.target.value)}
                              placeholder="Tự động"
                              className="w-full px-2.5 py-1 text-sm font-mono font-bold bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                            <button
                              type="button"
                              onClick={() => setEditEnd((v) => nudgeTimeInput(v, 1))}
                              className="px-2 py-1 rounded-lg bg-white text-xs font-mono font-bold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                            >
                              +1s
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          placeholder="Tên / Nội dung câu..."
                          className="w-full px-3 py-1.5 text-sm bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>

                      {editError && (
                        <p className="text-xs text-rose-600 font-semibold">{editError}</p>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingIndex(null)}
                          className="px-3 py-1 rounded-lg bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 shadow-2xs cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => commitInlineEdit(index)}
                          className="inline-flex items-center gap-1 px-3.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-xs cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Lưu
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={item.id} className="space-y-1">
                    {/* LEVEL 2: Section Header Divider */}
                    {isNewSection && (
                      <div className="pt-2.5 pb-1 flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700 bg-slate-200/70 px-2.5 py-0.5 rounded-md">
                          {item.section}
                        </span>
                        <div className="h-px bg-slate-100 flex-1" />
                      </div>
                    )}

                    {/* LEVEL 3: Zero-Shift Single-Row Question Card (Surface/Tonal-Based, NO BORDER) */}
                    <div
                      ref={(el) => {
                        rowRefs.current[index] = el;
                      }}
                      onClick={() => onSelectItem(index)}
                      className={`relative min-h-[50px] px-3.5 py-2 rounded-xl transition-colors duration-150 cursor-pointer select-none flex items-center justify-between gap-3 ${
                        isActive
                          ? isLoopMode
                            ? 'bg-amber-50/90 text-amber-950 font-semibold shadow-xs'
                            : 'bg-indigo-50/90 text-indigo-950 font-semibold shadow-xs'
                          : 'bg-slate-50/70 hover:bg-slate-100/90 text-slate-800'
                      }`}
                    >
                      {/* Left: Play Trigger & Timestamps */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums transition-colors duration-150 ${
                            isActive
                              ? isLoopMode
                                ? 'bg-amber-100/90 text-amber-900'
                                : 'bg-indigo-100/90 text-indigo-900'
                              : 'bg-white text-slate-700 shadow-2xs'
                          }`}
                        >
                          {isActive && isPlaying ? (
                            <SoundWaveBars isAmber={isLoopMode} />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span>{formatTime(item.start)}</span>
                          <span className="text-slate-400 font-normal">→</span>
                          <span>
                            {effectiveEnd !== null ? formatTime(effectiveEnd) : '…'}
                          </span>
                          {isInferredEnd && (
                            <span className="text-xs font-sans font-normal text-slate-400">
                              (tự suy)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Center: Question Label */}
                      <div className="flex-1 min-w-0 pr-1">
                        <p
                          className={`text-sm sm:text-base font-semibold truncate ${
                            isActive
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-800 hover:text-indigo-950'
                          }`}
                          title={item.label}
                        >
                          {item.label}
                        </p>
                      </div>

                      {/* Right: Duration & Quick 3-Dots Menu */}
                      <div className="flex items-center gap-2 shrink-0">
                        {itemDuration > 0 && (
                          <span className="hidden sm:inline-block text-xs font-mono text-slate-400 tabular-nums">
                            {Math.round(itemDuration)}s
                          </span>
                        )}

                        {/* 3-dots Menu Button */}
                        <div
                          className="relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setMenuOpenIndex(menuOpenIndex === index ? null : index)
                            }
                            title="Tùy chọn câu"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors duration-150 cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {/* Action Popover Menu */}
                          {menuOpenIndex === index && (
                            <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-slate-100 rounded-xl shadow-lg py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                              <button
                                type="button"
                                onClick={(e) => handleReplayItem(index, e)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Nghe lại từ đầu</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleToggleLoopItem(index, e)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2 cursor-pointer"
                              >
                                <Repeat className="w-3.5 h-3.5 text-amber-600" />
                                <span>{isLoopMode ? 'Tắt lặp câu' : 'Lặp lại câu này'}</span>
                              </button>

                              <div className="my-1 border-t border-slate-100" />

                              <button
                                type="button"
                                onClick={() => startInlineEdit(index, item)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-slate-500" />
                                <span>Chỉnh sửa</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteItem(index);
                                  setMenuOpenIndex(null);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                <span>Xóa câu này</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
