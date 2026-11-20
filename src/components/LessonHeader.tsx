import { AlertTriangle, CheckCircle2, Link2, Loader2, Save } from 'lucide-react';
import type { LessonRecord } from '../types';

interface LessonHeaderProps {
  url: string;
  videoId: string | null;
  title: string;
  group: string;
  tagsInput: string;
  existingGroups: string[];
  duplicateLesson: LessonRecord | null;
  isDirty: boolean;
  isSaving: boolean;
  isSavedOnDisk: boolean;
  onUrlChange: (url: string) => void;
  onTitleChange: (title: string) => void;
  onGroupChange: (group: string) => void;
  onTagsInputChange: (tags: string) => void;
  onOpenDuplicate: (lesson: LessonRecord) => void;
  onSave: () => void;
}

export function LessonHeader({
  url,
  videoId,
  title,
  group,
  tagsInput,
  existingGroups,
  duplicateLesson,
  isDirty,
  isSaving,
  isSavedOnDisk,
  onUrlChange,
  onTitleChange,
  onGroupChange,
  onTagsInputChange,
  onOpenDuplicate,
  onSave,
}: LessonHeaderProps) {
  const hasInvalidUrl = url.trim().length > 0 && !videoId;

  return (
    <header className="bg-white border-b border-slate-200 px-4 py-3 space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[260px]">
          <div className="relative">
            <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="Dán link YouTube hoặc Video ID (Public / Unlisted)..."
              className={`w-full pl-9 pr-24 py-1.5 text-sm rounded-lg border bg-slate-50/60 focus:outline-none focus:ring-2 ${
                hasInvalidUrl
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {videoId && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-mono">
                {videoId}
              </span>
            )}
          </div>
          {hasInvalidUrl && (
            <p className="mt-1 text-[11px] text-rose-600">
              Không nhận diện được link YouTube hợp lệ (hỗ trợ watch, youtu.be, shorts, live, embed hoặc ID 11 ký tự).
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isSavedOnDisk && !isDirty && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Đã lưu
            </span>
          )}
          {isDirty && (
            <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-700 text-xs font-medium">
              Chưa lưu
            </span>
          )}
          <button
            type="button"
            onClick={onSave}
            disabled={!videoId || isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Lưu
          </button>
        </div>
      </div>

      {duplicateLesson && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Link YouTube này đã có trong thư viện:{' '}
              <strong>{duplicateLesson.title || duplicateLesson.id}</strong> (
              {duplicateLesson.items.length} câu)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDuplicate(duplicateLesson)}
            className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 transition-colors cursor-pointer"
          >
            Mở bản đã lưu
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
            Tên bài
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="VD: Cam 18 Test 1 - Part 2"
            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
            Nhóm
          </label>
          <input
            type="text"
            list="lesson-groups-datalist"
            value={group}
            onChange={(e) => onGroupChange(e.target.value)}
            placeholder="VD: IELTS Cam 18, TOEIC ETS..."
            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <datalist id="lesson-groups-datalist">
            {existingGroups.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
            Tag (ngăn cách dấu phẩy)
          </label>
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => onTagsInputChange(e.target.value)}
            placeholder="VD: Listening, Part 2, Lần 1"
            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>
      </div>
    </header>
  );
}
