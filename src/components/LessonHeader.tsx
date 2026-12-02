import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Keyboard,
  Link2,
  Loader2,
  PanelLeft,
  Pencil,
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
  isDesktopSidebarOpen?: boolean;
  onUrlChange: (url: string) => void;
  onTitleChange: (title: string) => void;
  onOpenDuplicate: (lesson: LessonRecord) => void;
  onSave: () => void;
  onOpenShortcuts?: () => void;
  onToggleSidebar?: () => void;
}

export function LessonHeader({
  url,
  videoId,
  title,
  duplicateLesson,
  isDirty,
  isSaving,
  isSavedOnDisk,
  isDesktopSidebarOpen = true,
  onUrlChange,
  onTitleChange,
  onOpenDuplicate,
  onSave,
  onOpenShortcuts,
  onToggleSidebar,
}: LessonHeaderProps) {
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  // Return to compact study header whenever a saved lesson is loaded.
  useEffect(() => {
    setIsEditingMeta(false);
  }, [videoId, isSavedOnDisk]);

  const hasInvalidUrl = url.trim().length > 0 && !videoId;
  const showInputs = !isSavedOnDisk || !videoId || isEditingMeta;

  return (
    <header className="bg-white border-b border-zinc-200 px-3 sm:px-4 py-2 shrink-0">
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 min-h-9">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Sidebar toggle on both desktop (split-screen) & mobile */}
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={isDesktopSidebarOpen ? 'Hide library' : 'Show library'}
              aria-label="Toggle library sidebar"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}

          {showInputs ? (
            /* Edit / New Lesson Mode: Title (first) + YouTube URL (second), full width */
            <div className="order-last sm:order-none w-full sm:w-auto sm:flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Type className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  aria-label="Lesson title"
                  placeholder={videoId ? `Lesson title (${videoId})...` : 'Lesson title...'}
                  className="w-full h-9 pl-9 pr-3 text-sm font-normal text-zinc-900 bg-zinc-100 rounded-lg border border-transparent focus:outline-none focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-colors duration-150 placeholder-zinc-400"
                />
              </div>

              <div className="relative flex-1 min-w-0">
                <Link2 className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={url}
                  onChange={(e) => onUrlChange(e.target.value)}
                  aria-label="YouTube URL"
                  placeholder="Paste YouTube URL..."
                  className={`w-full h-9 pl-9 ${
                    videoId ? 'pr-24' : 'pr-3'
                  } text-sm font-normal rounded-lg border focus:outline-none focus:bg-white transition-colors duration-150 placeholder-zinc-400 ${
                    hasInvalidUrl
                      ? 'border-rose-400 text-rose-900 bg-rose-50/60'
                      : 'border-transparent bg-zinc-100 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 text-zinc-900'
                  }`}
                />
                {videoId && (
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded text-xs font-mono font-medium bg-white text-zinc-600 border border-zinc-200">
                      {videoId}
                    </span>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors duration-150"
                        title="Open on YouTube"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {isSavedOnDisk && videoId && (
                <button
                  type="button"
                  onClick={() => setIsEditingMeta(false)}
                  className="h-9 inline-flex items-center justify-center gap-1 px-3 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Done</span>
                </button>
              )}
            </div>
          ) : (
            /* Compact Study Header for saved lessons */
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <h1
                className="text-sm sm:text-base font-bold text-zinc-900 truncate"
                title={title || `Video ${videoId}`}
              >
                {title || `Video ${videoId}`}
              </h1>

              <button
                type="button"
                onClick={() => setIsEditingMeta(true)}
                title="Edit title or YouTube URL"
                className="h-7 inline-flex items-center gap-1 px-2 rounded-md text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>

              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  title="Open on YouTube"
                  aria-label="Open on YouTube"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Save status, Save button & Shortcuts */}
        <div className="ml-auto sm:ml-0 flex items-center gap-1.5 shrink-0">
          {isSavedOnDisk && !isDirty && (
            <span className="h-9 inline-flex items-center gap-1 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Saved</span>
            </span>
          )}
          {isDirty && (
            <span className="h-9 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-medium whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="hidden sm:inline">Unsaved</span>
            </span>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={!videoId || isSaving}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            title="Save lesson (Ctrl+S)"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save</span>
          </button>

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Duplicate video warning */}
      {duplicateLesson && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-amber-50 text-xs text-amber-900 font-medium border border-amber-200/80">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              This YouTube URL is already saved as{' '}
              <strong>{duplicateLesson.title || duplicateLesson.id}</strong> ({duplicateLesson.items.length} items)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDuplicate(duplicateLesson)}
            className="px-2.5 py-1 rounded-md bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 transition-colors cursor-pointer"
          >
            Open saved
          </button>
        </div>
      )}
    </header>
  );
}
