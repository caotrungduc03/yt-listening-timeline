import { useState } from 'react';
import { Plus, RefreshCw, Search, SquarePlay, Trash2 } from 'lucide-react';
import type { LessonRecord } from '../types';

interface SidebarProps {
  lessons: LessonRecord[];
  selectedLessonId: string | null;
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectLesson: (lesson: LessonRecord) => void;
  onNewLesson: () => void;
  onRefresh: () => void;
  onDeleteLesson: (id: string) => void;
}

export function Sidebar({
  lessons,
  selectedLessonId,
  isLoading,
  searchQuery,
  onSearchChange,
  onSelectLesson,
  onNewLesson,
  onRefresh,
  onDeleteLesson,
}: SidebarProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLessons = lessons.filter((lesson) => {
    if (!normalizedQuery) return true;
    const haystack = [lesson.title, lesson.url, lesson.videoId]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-100 flex flex-col max-h-[42vh] lg:max-h-none lg:h-full select-none">
      {/* Header Sidebar */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
            <SquarePlay className="w-4 h-4 text-rose-600" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-slate-900 truncate leading-tight">Danh sách video</h1>
            <p className="text-xs text-slate-400 font-medium leading-none mt-0.5">YT Listening</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Tải lại từ thư mục data/"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onNewLesson}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Video mới</span>
          </button>
        </div>
      </div>

      {/* Tìm kiếm */}
      <div className="p-3 border-b border-slate-100/80 bg-slate-50/50">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tiêu đề, link, ID..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-100/80 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 text-slate-800 placeholder-slate-400 font-medium transition-colors duration-150"
          />
        </div>
      </div>

      {/* Danh sách video */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredLessons.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            {lessons.length === 0
              ? 'Chưa có video nào trong thư mục data/. Dán link YouTube để bắt đầu.'
              : 'Không tìm thấy video phù hợp.'}
          </div>
        ) : (
          filteredLessons.map((lesson) => {
            const isSelected = lesson.id === selectedLessonId;
            const isConfirming = confirmDeleteId === lesson.id;

            return (
              <div
                key={lesson.id}
                onClick={() => {
                  setConfirmDeleteId(null);
                  onSelectLesson(lesson);
                }}
                className={`p-3 rounded-xl cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/90 text-indigo-950 font-medium shadow-2xs'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-bold truncate ${
                        isSelected ? 'text-indigo-950' : 'text-slate-800'
                      }`}
                    >
                      {lesson.title || `Video ${lesson.videoId}`}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 font-medium">
                      <span className="font-mono text-slate-400 text-xs">{lesson.videoId}</span>
                      <span>•</span>
                      <span className="tabular-nums">
                        {lesson.items.length > 0
                          ? `${lesson.items.length} câu`
                          : 'Chưa có timeline'}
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
                          className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer shadow-2xs"
                        >
                          Xác nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(lesson.id)}
                        title="Xóa video"
                        className="p-1 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
      <div className="px-3.5 py-2.5 bg-slate-50/80 text-xs text-slate-500 flex items-center justify-between border-t border-slate-100">
        <span>Thư mục: data/*.json</span>
        <span className="tabular-nums font-semibold text-slate-600">{lessons.length} video</span>
      </div>
    </aside>
  );
}
