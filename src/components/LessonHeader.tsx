import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Keyboard,
  Link2,
  Loader2,
  Save,
  Type,
} from 'lucide-react';
import type { LessonRecord } from '../types';

export interface LessonHeaderProps {
  url: string;
  videoId: string | null;
  title: string;
  duplicateLesson: LessonRecord | null;
  isDirty: boolean;
  isSaving: boolean;
  isSavedOnDisk: boolean;
  onUrlChange: (url: string) => void;
  onTitleChange: (title: string) => void;
  onOpenDuplicate: (lesson: LessonRecord) => void;
  onSave: () => void;
  onOpenShortcuts?: () => void;
}

export function LessonHeader({
  url,
  videoId,
  title,
  duplicateLesson,
  isDirty,
  isSaving,
  isSavedOnDisk,
  onUrlChange,
  onTitleChange,
  onOpenDuplicate,
  onSave,
  onOpenShortcuts,
}: LessonHeaderProps) {
  const hasInvalidUrl = url.trim().length > 0 && !videoId;

  return (
    <header className="bg-white border-b border-slate-100 px-4 py-2.5 shrink-0 shadow-2xs">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Tiêu đề video (Đứng trước) & Link YouTube (Đứng sau) với 2 input thiết kế đồng bộ */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          {/* Ô 1: Tiêu đề video */}
          <div className="relative flex-1 min-w-[180px]">
            <Type className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder={videoId ? `Tiêu đề video (${videoId})...` : 'Tiêu đề video...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100/90 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 transition-colors duration-150 placeholder-slate-400"
            />
          </div>

          {/* Ô 2: Link YouTube */}
          <div className="relative flex-1 min-w-[180px]">
            <Link2 className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="Dán link YouTube..."
              className={`w-full pl-8 ${
                videoId ? 'pr-24' : 'pr-3'
              } py-1.5 text-xs font-medium bg-slate-100/90 rounded-lg focus:outline-none focus:bg-white focus:ring-2 transition-colors duration-150 placeholder-slate-400 ${
                hasInvalidUrl
                  ? 'ring-2 ring-rose-400/50 text-rose-900 bg-rose-50/50'
                  : 'focus:ring-indigo-500/20 text-slate-800'
              }`}
            />
            {/* Chip Video ID & nút mở YouTube nằm gọn gàng bên trong ô input */}
            {videoId && (
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <span className="px-1.5 py-0.5 rounded text-xs font-mono font-semibold bg-white text-slate-600 shadow-2xs">
                  {videoId}
                </span>
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors duration-150"
                    title="Mở trên YouTube"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Nút lưu, trạng thái và phím tắt */}
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          {isSavedOnDisk && !isDirty && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đã lưu</span>
            </span>
          )}
          {isDirty && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="hidden sm:inline">Chưa lưu</span>
            </span>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={!videoId || isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
            title="Lưu video (Ctrl+S)"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Lưu</span>
          </button>

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Phím tắt (?)"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Thông báo video đã tồn tại */}
      {duplicateLesson && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-amber-50 text-xs text-amber-900 font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Link YouTube này đã được lưu với tên:{' '}
              <strong>{duplicateLesson.title || duplicateLesson.id}</strong> ({duplicateLesson.items.length} câu)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDuplicate(duplicateLesson)}
            className="px-2.5 py-0.5 rounded-md bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors cursor-pointer shadow-2xs"
          >
            Mở bản đã lưu
          </button>
        </div>
      )}
    </header>
  );
}
