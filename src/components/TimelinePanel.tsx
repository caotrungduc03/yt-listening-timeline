import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
  Volume2,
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

const SAMPLE_TIMELINE = `00:05 - 00:18 Câu 1: Giới thiệu chủ đề bài nghe
00:20 - 00:36 Câu 2: Chi tiết thời gian và địa điểm
00:40 Câu 3: Giải thích lý do (tự suy kết thúc tới câu 4)
00:58 Câu 4: Kết luận của người nói`;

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
}: TimelinePanelProps) {
  const [showPasteEditor, setShowPasteEditor] = useState(items.length === 0);
  const [draftRawText, setDraftRawText] = useState(rawText);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Reset editor visibility only when opening a different lesson.
  useEffect(() => {
    setShowPasteEditor(items.length === 0);
    setEditingIndex(null);
    setEditError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonKey]);

  // Keep draftRawText synchronized when rawText changes from outside (lesson load or inline edit).
  useEffect(() => {
    setDraftRawText(rawText);
  }, [rawText]);

  // Smoothly keep the active timeline item visible during keyboard navigation or continuous playback.
  useEffect(() => {
    if (activeIndex === null) return;
    const el = rowRefs.current[activeIndex];
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeIndex]);

  const previewParse = useMemo(() => parseTimelineText(draftRawText), [draftRawText]);

  const startInlineEdit = (index: number, item: TimelineItem) => {
    setEditingIndex(index);
    setEditStart(formatTimePrecise(item.start));
    setEditEnd(item.end !== null ? formatTimePrecise(item.end) : '');
    setEditLabel(item.label);
    setEditError(null);
  };

  const nudgeTimeInput = (currentValue: string, deltaSeconds: number): string => {
    const parsed = parseTimeString(currentValue);
    const base = parsed ?? 0;
    const next = Math.max(0, Math.round((base + deltaSeconds) * 10) / 10);
    return formatTimePrecise(next);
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
      setShowPasteEditor(false);
    }
  };

  const handleAddClick = () => {
    const newIndex = onAddItemAtCurrentTime();
    const startSec = Math.max(0, Math.round(currentTime));
    setShowPasteEditor(false);
    setEditingIndex(newIndex);
    setEditStart(formatTimePrecise(startSec));
    setEditEnd('');
    setEditLabel(`Câu ${newIndex + 1}`);
    setEditError(null);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col min-h-0 overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-slate-800">
            Timeline ({items.length} câu)
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPasteEditor((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
              showPasteEditor
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            {showPasteEditor ? 'Ẩn khung dán text' : 'Dán / Sửa text gốc'}
          </button>

          <button
            type="button"
            onClick={handleAddClick}
            title="Thêm câu mới tại thời điểm đang phát"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm câu
          </button>
        </div>
      </div>

      {showPasteEditor && (
        <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600">
              Dán danh sách mốc thời gian (hỗ trợ cả khoảng <code className="text-indigo-700">00:15 - 00:42</code> và mốc đơn <code className="text-indigo-700">00:15</code>)
            </span>
            <button
              type="button"
              onClick={() => setDraftRawText(SAMPLE_TIMELINE)}
              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
            >
              Dán mẫu thử
            </button>
          </div>

          <textarea
            rows={5}
            value={draftRawText}
            onChange={(e) => setDraftRawText(e.target.value)}
            placeholder={`Ví dụ:\n00:15 - 00:42 Câu 1: Speaker introduces the topic\n00:45 Câu 2: Next question (tự dừng khi tới câu 3)`}
            className="w-full px-3 py-2 text-xs font-mono leading-relaxed bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-slate-600">
              <span>
                Nhận diện{' '}
                <strong className="text-indigo-700 tabular-nums">
                  {previewParse.items.length} câu
                </strong>
              </span>
              {previewParse.skippedLines > 0 && (
                <span className="ml-2 text-amber-700">
                  · Bỏ qua {previewParse.skippedLines} dòng không có mốc thời gian
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleApplyRaw}
              disabled={previewParse.items.length === 0 && draftRawText.trim().length > 0}
              className="px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Áp dụng timeline
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Chưa có câu nào trong timeline. Hãy dán danh sách mốc thời gian ở khung trên hoặc bấm <strong>+ Thêm câu</strong>.
          </div>
        ) : (
          items.map((item, index) => {
            const isActive = activeIndex === index;
            const isEditing = editingIndex === index;
            const effectiveEnd = getEffectiveEnd(items, index, duration);
            const isInferredEnd = item.end === null && effectiveEnd !== null;

            if (isEditing) {
              return (
                <div key={item.id} className="p-3 bg-indigo-50/40 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                        Bắt đầu
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditStart((v) => nudgeTimeInput(v, -1))}
                          className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          -1s
                        </button>
                        <input
                          type="text"
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineEdit(index);
                            if (e.key === 'Escape') setEditingIndex(null);
                          }}
                          className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setEditStart((v) => nudgeTimeInput(v, 1))}
                          className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +1s
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                        Kết thúc (để trống = tự suy)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditEnd((v) => nudgeTimeInput(v, -1))}
                          className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          -1s
                        </button>
                        <input
                          type="text"
                          value={editEnd}
                          onChange={(e) => setEditEnd(e.target.value)}
                          placeholder="Tự động"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineEdit(index);
                            if (e.key === 'Escape') setEditingIndex(null);
                          }}
                          className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setEditEnd((v) => nudgeTimeInput(v, 1))}
                          className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +1s
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitInlineEdit(index);
                        if (e.key === 'Escape') setEditingIndex(null);
                      }}
                      placeholder="Tên câu..."
                      className="flex-1 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => commitInlineEdit(index)}
                      title="Lưu câu"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Lưu
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingIndex(null)}
                      title="Hủy"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {editError && <p className="text-[11px] text-rose-600">{editError}</p>}
                </div>
              );
            }

            return (
              <div
                key={item.id}
                ref={(el) => {
                  rowRefs.current[index] = el;
                }}
                onClick={() => onSelectItem(index)}
                className={`group px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                  isActive
                    ? playbackMode === 'loop'
                      ? 'bg-amber-50/90 border-l-3 border-l-amber-500'
                      : 'bg-indigo-50/80 border-l-3 border-l-indigo-600'
                    : 'hover:bg-slate-50 border-l-3 border-l-transparent'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? playbackMode === 'loop'
                        ? 'bg-amber-500 text-white'
                        : 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700'
                  }`}
                >
                  {isActive && isPlaying ? (
                    playbackMode === 'loop' ? (
                      <Repeat className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )
                  ) : isActive ? (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  ) : (
                    index + 1
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-white/90 text-indigo-900 font-medium'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {formatTime(item.start)}
                      {effectiveEnd !== null
                        ? `${isInferredEnd ? ' → ' : ' – '}${formatTime(effectiveEnd)}`
                        : ' → …'}
                    </span>
                    {isInferredEnd && (
                      <span
                        title="Điểm kết thúc tự động suy theo mốc câu tiếp theo"
                        className="text-[10px] text-slate-400"
                      >
                        tự suy
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-1 text-sm leading-snug ${
                      isActive ? 'font-medium text-slate-950' : 'text-slate-800'
                    }`}
                  >
                    {item.label}
                  </div>
                </div>

                <div
                  className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => startInlineEdit(index, item)}
                    title="Sửa mốc thời gian / tên câu"
                    className="p-1.5 rounded-md text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(index)}
                    title="Xóa câu này"
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
