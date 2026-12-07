import { useRef, useState } from 'react';
import { Download, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import type { LessonRecord } from '../types';

interface SidebarProps {
  lessons: LessonRecord[];
  selectedLessonId: string | null;
  isLoading: boolean;
  isImporting: boolean;
  isOpen: boolean;
  isDesktopOpen: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectLesson: (lesson: LessonRecord) => void;
  onNewLesson: () => void;
  onRefresh: () => void;
  onExportLessons: () => void;
  onImportLessons: (file: File) => void;
  onDeleteLesson: (id: string) => void;
  onClose: () => void;
}

export function Sidebar({
  lessons,
  selectedLessonId,
  isLoading,
  isImporting,
  isOpen,
  isDesktopOpen,
  searchQuery,
  onSearchChange,
  onSelectLesson,
  onNewLesson,
  onRefresh,
  onExportLessons,
  onImportLessons,
  onDeleteLesson,
  onClose,
}: SidebarProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLessons = lessons.filter((lesson) => {
    if (!normalizedQuery) return true;
    const haystack = [lesson.title, lesson.url, lesson.videoId]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-900/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] bg-white border-r border-zinc-200 h-full select-none shadow-2xl lg:shadow-none transform transition-transform duration-200 ease-out lg:static lg:translate-x-0 lg:shrink-0 lg:overflow-hidden lg:transition-[width,opacity] lg:duration-200 lg:ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          isDesktopOpen
            ? 'lg:w-72 lg:opacity-100 lg:border-r'
            : 'lg:w-0 lg:opacity-0 lg:border-r-0 lg:pointer-events-none'
        }`}
        aria-hidden={!isOpen && !isDesktopOpen}
      >
        <div className="w-72 max-w-[85vw] lg:w-72 h-full flex flex-col shrink-0">
          {/* Top Bar: Library title + New + Refresh */}
        <div className="h-13 px-3 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
          <h2 className="font-bold text-sm text-zinc-900 truncate pl-1">
            Library
          </h2>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewLesson();
                onClose();
              }}
              className="h-8 inline-flex items-center justify-center gap-1 px-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>New</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh library"
              aria-label="Refresh library"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close library"
              aria-label="Close library"
              className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search Box */}
        <div className="p-2.5 border-b border-zinc-200 bg-zinc-50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search lessons"
              placeholder="Search lessons..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-100 rounded-lg border border-transparent focus:outline-none focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 text-zinc-900 placeholder-zinc-400 transition-colors duration-150"
            />
          </div>
        </div>

        {/* Lessons List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredLessons.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-400 leading-relaxed">
              {lessons.length === 0
                ? 'No saved lessons yet. Paste a YouTube link to get started.'
                : 'No matching lessons found.'}
            </div>
          ) : (
            filteredLessons.map((lesson) => {
              const isSelected = lesson.id === selectedLessonId;
              const isConfirming = confirmDeleteId === lesson.id;

              return (
                <div
                  key={lesson.id}
                  role="button"
                  tabIndex={0}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={(e) => {
                    if (e.detail > 0) e.currentTarget.blur();
                    setConfirmDeleteId(null);
                    onSelectLesson(lesson);
                    onClose();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setConfirmDeleteId(null);
                      onSelectLesson(lesson);
                      onClose();
                    }
                  }}
                  className={`p-2.5 rounded-lg cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isSelected
                      ? 'bg-blue-50 text-blue-950 font-medium'
                      : 'hover:bg-zinc-50 text-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          isSelected ? 'text-blue-950 font-bold' : 'text-zinc-800'
                        }`}
                      >
                        {lesson.title || `Video ${lesson.videoId}`}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                        <span className="font-mono text-zinc-400">{lesson.videoId}</span>
                        <span className="text-zinc-300">·</span>
                        <span className="tabular-nums">
                          {lesson.items.length > 0
                            ? `${lesson.items.length} items`
                            : 'No timeline'}
                        </span>
                      </div>
                    </div>

                    <div
                      className="shrink-0 flex items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteLesson(lesson.id);
                            }}
                            className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded-md bg-zinc-200 text-zinc-700 text-xs font-medium hover:bg-zinc-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(lesson.id)}
                          title="Delete lesson"
                          aria-label={`Delete ${lesson.title || lesson.videoId}`}
                          className="p-1 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Sidebar */}
        <div className="px-2.5 py-2 bg-zinc-50 text-xs text-zinc-500 flex items-center justify-between gap-2 border-t border-zinc-200 shrink-0">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  onImportLessons(file);
                }
              }}
            />
            <button
              type="button"
              onClick={onExportLessons}
              disabled={lessons.length === 0}
              title="Export all lessons to JSON"
              className="h-7 px-2 inline-flex items-center gap-1 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              title="Import lessons from JSON"
              className="h-7 px-2 inline-flex items-center gap-1 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>{isImporting ? 'Importing...' : 'Import'}</span>
            </button>
          </div>

          <span className="tabular-nums font-medium text-zinc-600 pr-1">
            {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}
          </span>
        </div>
        </div>
      </aside>
    </>
  );
}
