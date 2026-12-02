import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Headphones,
  MoreHorizontal,
  Pencil,
  Play,
  Repeat,
  RotateCcw,
  Search,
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
00:05 - 00:18 Question 1: Introduction
00:20 - 00:36 Question 2: Schedule details

## Questions 3-4
00:40 Question 3: Main reason
00:58 Question 4: Conclusion

# Part 2
## Questions 5-6
01:10 - 01:30 Question 5: Key advice
01:35 - 02:00 Question 6: Summary`;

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
  onPlaybackModeChange?: (mode: PlaybackMode) => void;
}

/**
 * Animated Sound Wave Equalizer for currently playing questions (Zero layout shift).
 */
function SoundWaveBars() {
  const barColor = 'bg-white';
  return (
    <div className="flex items-end gap-0.5 h-3.5 px-0.5 shrink-0" title="Playing" aria-hidden="true">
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
  onPlaybackModeChange,
}: TimelinePanelProps) {
  // View mode: 'study' (Practice) or 'editor' (Edit timeline)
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

  // Smoothly keep the active timeline item visible in study mode and sync keyboard focus.
  useEffect(() => {
    if (activeIndex === null || activeTab !== 'study') return;
    const el = rowRefs.current[activeIndex];
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const activeEl = document.activeElement as HTMLDivElement | null;
    if (activeEl && activeEl !== el && rowRefs.current.includes(activeEl)) {
      el.focus({ preventScroll: true });
    }
  }, [activeIndex, activeTab]);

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
        if (selectedPart !== 'all' && item.part !== selectedPart) {
          return false;
        }

        if (!q) return true;
        const questionNumberStr = `question ${originalIndex + 1}`;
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
      setEditError('Invalid start time (use MM:SS or HH:MM:SS).');
      return;
    }

    let endSec: number | null = null;
    if (editEnd.trim()) {
      const parsedEnd = parseTimeString(editEnd);
      if (parsedEnd === null) {
        setEditError('Invalid end time (leave blank to auto-infer from the next item).');
        return;
      }
      if (parsedEnd <= startSec) {
        setEditError('End time must be greater than start time.');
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
      label: editLabel.trim() || `Question ${index + 1}`,
    });
    setEditingIndex(null);
    setEditError(null);
  };

  const handleRawTextChange = (nextText: string) => {
    setDraftRawText(nextText);
    const parsed = parseTimelineText(nextText);
    onApplyRawText(nextText, parsed.items);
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

  return (
    <section className="bg-white rounded-xl border border-zinc-200/80 shadow-2xs flex flex-col min-h-0 h-full overflow-hidden">
      {/* Header Bar */}
      <div className="px-3 sm:px-4 py-2 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-bold text-zinc-900 tracking-tight">
            Questions
          </h2>
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-200/70 text-zinc-700 tabular-nums">
            {items.length}
          </span>
        </div>

        {/* Mode switch: Practice vs Edit timeline */}
        <div className="inline-flex p-1 bg-zinc-200/70 rounded-lg text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              activeTab === 'study'
                ? 'bg-white text-blue-700 font-medium shadow-2xs'
                : 'bg-transparent text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Headphones className="w-3.5 h-3.5 shrink-0" />
            <span>Practice</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              activeTab === 'editor'
                ? 'bg-white text-blue-700 font-medium shadow-2xs'
                : 'bg-transparent text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Edit timeline</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: EDIT TIMELINE (EDITOR MODE) */}
      {activeTab === 'editor' ? (
        <div className="flex-1 flex flex-col p-4 sm:p-6 bg-zinc-50/50 overflow-y-auto">
          <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  Paste timestamps
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Format:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-200/70 text-zinc-800 font-mono"># Part 1</code>
                  {' · '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-200/70 text-zinc-800 font-mono">## Questions 1-5</code>
                  {' · '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-200/70 text-zinc-800 font-mono">00:15 - 00:42 Question 1</code>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRawTextChange(SAMPLE_TIMELINE)}
                  className="h-8 px-2.5 rounded-lg text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Load sample
                </button>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('study')}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                    <span>Start practice ({items.length})</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={12}
              value={draftRawText}
              onChange={(e) => handleRawTextChange(e.target.value)}
              aria-label="Paste timeline timestamps"
              placeholder={`# Part 1\n## Questions 1-2\n00:05 - 00:18 Question 1: Introduction\n00:20 - 00:35 Question 2: Schedule\n\n# Part 2\n## Questions 3-4\n01:10 - 01:30 Question 3: Key advice`}
              className="w-full flex-1 min-h-[240px] p-3.5 text-sm font-mono leading-relaxed bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 resize-y text-zinc-800 placeholder-zinc-400"
            />
          </div>
        </div>
      ) : (
        /* VIEW 2: PRACTICE (STUDY MODE) */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* LEVEL 1: Part Filter Tabs (Surface-based Segmented Pills - ZERO BORDER FLICKER) */}
          {availableParts.length > 0 && (
            <div className="px-3 sm:px-4 py-2 bg-zinc-100/70 border-b border-zinc-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setSelectedPart('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  selectedPart === 'all'
                    ? 'bg-white text-blue-700 font-bold shadow-2xs'
                    : 'bg-transparent text-zinc-600 hover:text-zinc-900 hover:bg-white/60'
                }`}
              >
                All ({items.length})
              </button>
              {availableParts.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedPart(name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    selectedPart === name
                      ? 'bg-white text-blue-700 font-bold shadow-2xs'
                      : 'bg-transparent text-zinc-600 hover:text-zinc-900 hover:bg-white/60'
                  }`}
                >
                  <span>{name}</span>
                  <span
                    className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
                      selectedPart === name
                        ? 'bg-blue-100 text-blue-700 font-medium'
                        : 'bg-zinc-200/80 text-zinc-600'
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
            <div className="px-3 sm:px-4 py-2 bg-white border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Filter questions"
                  placeholder="Filter questions..."
                  className="w-full h-9 pl-8 pr-7 text-sm bg-zinc-100 hover:bg-zinc-200/60 focus:bg-white rounded-lg border border-transparent focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-colors duration-150 text-zinc-900 placeholder-zinc-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchQuery && (
                <span className="text-xs font-medium text-zinc-600 tabular-nums">
                  {filteredItems.length} / {items.length} items
                </span>
              )}
            </div>
          )}

          {/* Cards List or Single Empty State */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Headphones className="w-6 h-6" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h3 className="text-base font-bold text-zinc-900">
                    No questions yet
                  </h3>
                  <p className="text-sm text-zinc-500 leading-relaxed">
                    Paste timestamps from a YouTube description or workbook to start practicing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('editor')}
                    className="h-9 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors duration-150 cursor-pointer"
                  >
                    Paste timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleRawTextChange(SAMPLE_TIMELINE);
                      setActiveTab('editor');
                    }}
                    className="h-9 px-4 rounded-lg bg-zinc-100 text-zinc-700 text-sm font-medium hover:bg-zinc-200 transition-colors duration-150 cursor-pointer"
                  >
                    Load sample
                  </button>
                </div>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-400 space-y-2">
                <p>No questions match the current filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedPart('all');
                  }}
                  className="text-blue-600 font-medium hover:underline cursor-pointer"
                >
                  Clear filters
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
                const openMenuUpward =
                  filteredItems.length > 3 && listIdx >= filteredItems.length - 2;

                if (isEditing) {
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 bg-zinc-100 rounded-xl space-y-3 border border-zinc-200"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-zinc-900">
                          Edit item #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingIndex(null)}
                          aria-label="Close edit form"
                          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-zinc-700">
                              Start time
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditTimeToCurrent('start')}
                              className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                            >
                              Use current ({formatTime(currentTime)})
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditStart((v) => nudgeTimeInput(v, -1))}
                              className="h-8 px-2 rounded-lg bg-white border border-zinc-200 text-xs font-mono font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                            >
                              -1s
                            </button>
                            <input
                              type="text"
                              value={editStart}
                              onChange={(e) => setEditStart(e.target.value)}
                              aria-label="Start time"
                              className="w-full h-8 px-2.5 text-sm font-mono font-medium bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-400"
                            />
                            <button
                              type="button"
                              onClick={() => setEditStart((v) => nudgeTimeInput(v, 1))}
                              className="h-8 px-2 rounded-lg bg-white border border-zinc-200 text-xs font-mono font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                            >
                              +1s
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-zinc-700">
                              End time
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditTimeToCurrent('end')}
                              className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                            >
                              Use current ({formatTime(currentTime)})
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditEnd((v) => nudgeTimeInput(v, -1))}
                              className="h-8 px-2 rounded-lg bg-white border border-zinc-200 text-xs font-mono font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                            >
                              -1s
                            </button>
                            <input
                              type="text"
                              value={editEnd}
                              onChange={(e) => setEditEnd(e.target.value)}
                              aria-label="End time"
                              placeholder="Auto"
                              className="w-full h-8 px-2.5 text-sm font-mono font-medium bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-400"
                            />
                            <button
                              type="button"
                              onClick={() => setEditEnd((v) => nudgeTimeInput(v, 1))}
                              className="h-8 px-2 rounded-lg bg-white border border-zinc-200 text-xs font-mono font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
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
                          aria-label="Question label"
                          placeholder="Question label..."
                          className="w-full h-9 px-3 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-400"
                        />
                      </div>

                      {editError && (
                        <p className="text-xs text-rose-600 font-medium">{editError}</p>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingIndex(null)}
                          className="h-8 px-3 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => commitInlineEdit(index)}
                          className="h-8 inline-flex items-center gap-1 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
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
                        <span className="text-xs font-bold text-zinc-700 bg-zinc-200/70 px-2.5 py-0.5 rounded-md">
                          {item.section}
                        </span>
                        <div className="h-px bg-zinc-200 flex-1" />
                      </div>
                    )}

                    {/* LEVEL 3: Zero-Shift Single-Row Question Card (Surface/Tonal-Based, NO BORDER) */}
                    <div
                      ref={(el) => {
                        rowRefs.current[index] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={(e) => {
                        if (e.detail > 0) e.currentTarget.blur();
                        onSelectItem(index);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          onSelectItem(index);
                        }
                      }}
                      className={`relative min-h-[50px] px-2.5 sm:px-3.5 py-2 rounded-lg transition-colors duration-150 cursor-pointer select-none flex items-center justify-between gap-2 sm:gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50/90 text-blue-950 font-medium'
                          : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      {/* Left: Play Trigger & Timestamps */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          title={isInferredEnd ? 'End time inferred from next item' : undefined}
                          className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-xs font-mono font-medium tabular-nums transition-colors duration-150 ${
                            isActive
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-zinc-700 border border-zinc-200/80'
                          }`}
                        >
                          {isActive && isPlaying ? (
                            <SoundWaveBars />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span>{formatTime(item.start)}</span>
                          <span className={isActive ? 'text-white/60' : 'text-zinc-400'}>→</span>
                          <span>
                            {effectiveEnd !== null ? formatTime(effectiveEnd) : '…'}
                          </span>
                        </div>
                      </div>

                      {/* Center: Question Label */}
                      <div className="flex-1 min-w-0 pr-1">
                        <p
                          className={`text-sm sm:text-base truncate ${
                            isActive
                              ? 'text-zinc-950 font-bold'
                              : 'text-zinc-800 font-medium'
                          }`}
                          title={item.label}
                        >
                          {item.label}
                        </p>
                      </div>

                      {/* Right: Duration & Quick 3-Dots Menu */}
                      <div className="flex items-center gap-2 shrink-0">
                        {itemDuration > 0 && (
                          <span className="hidden sm:inline-block text-xs font-mono text-zinc-400 tabular-nums">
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
                            title="Item options"
                            aria-label="Item options"
                            aria-haspopup="menu"
                            aria-expanded={menuOpenIndex === index}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 transition-colors duration-150 cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {/* Action Popover Menu */}
                          {menuOpenIndex === index && (
                            <div
                              role="menu"
                              className={`absolute right-0 w-44 bg-white border border-zinc-200 rounded-xl shadow-lg py-1 z-30 ${
                                openMenuUpward ? 'bottom-full mb-1' : 'top-full mt-1'
                              }`}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={(e) => handleReplayItem(index, e)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 flex items-center gap-2 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-zinc-600" />
                                <span>Replay from start</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={(e) => handleToggleLoopItem(index, e)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-amber-50 hover:text-amber-800 flex items-center gap-2 cursor-pointer"
                              >
                                <Repeat className="w-3.5 h-3.5 text-amber-600" />
                                <span>{isLoopMode ? 'Stop looping' : 'Loop this item'}</span>
                              </button>

                              <div className="my-1 border-t border-zinc-100" />

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => startInlineEdit(index, item)}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 flex items-center gap-2 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onDeleteItem(index);
                                  setMenuOpenIndex(null);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                <span>Delete</span>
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
