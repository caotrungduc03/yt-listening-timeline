import { useState } from 'react';
import { FolderOpen, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import type { LessonRecord } from '../types';

export type LibraryFilter =
  | { type: 'all' }
  | { type: 'group'; value: string }
  | { type: 'tag'; value: string };

interface SidebarProps {
  lessons: LessonRecord[];
  selectedLessonId: string | null;
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedFilter: LibraryFilter;
  onFilterChange: (filter: LibraryFilter) => void;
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
  selectedFilter,
  onFilterChange,
  onSelectLesson,
  onNewLesson,
  onRefresh,
  onDeleteLesson,
}: SidebarProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const uniqueGroups = Array.from(
    new Set(lessons.map((l) => l.group.trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'vi'));

  const uniqueTags = Array.from(
    new Set(lessons.flatMap((l) => l.tags.map((t) => t.trim()).filter(Boolean)))
  ).sort((a, b) => a.localeCompare(b, 'vi'));

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLessons = lessons.filter((lesson) => {
    if (selectedFilter.type === 'group' && lesson.group.trim() !== selectedFilter.value) {
      return false;
    }
    if (
      selectedFilter.type === 'tag' &&
      !lesson.tags.some((t) => t.trim() === selectedFilter.value)
    ) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystack = [
      lesson.title,
      lesson.group,
      lesson.tags.join(' '),
      lesson.url,
      lesson.videoId,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col max-h-[42vh] lg:max-h-none lg:h-full">
      <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FolderOpen className="w-4 h-4 text-indigo-600 shrink-0" />
          <h1 className="font-semibold text-sm text-slate-900 truncate">YT Listening Timeline</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Tải lại từ thư mục data/"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onNewLesson}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Bài mới
          </button>
        </div>
      </div>

      <div className="p-3 border-b border-slate-100 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tên bài, nhóm, tag..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        {(uniqueGroups.length > 0 || uniqueTags.length > 0) && (
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
            <button
              type="button"
              onClick={() => onFilterChange({ type: 'all' })}
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                selectedFilter.type === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({lessons.length})
            </button>
            {uniqueGroups.map((group) => {
              const active =
                selectedFilter.type === 'group' && selectedFilter.value === group;
              return (
                <button
                  key={`g-${group}`}
                  type="button"
                  onClick={() =>
                    onFilterChange(active ? { type: 'all' } : { type: 'group', value: group })
                  }
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  {group}
                </button>
              );
            })}
            {uniqueTags.map((tag) => {
              const active =
                selectedFilter.type === 'tag' && selectedFilter.value === tag;
              return (
                <button
                  key={`t-${tag}`}
                  type="button"
                  onClick={() =>
                    onFilterChange(active ? { type: 'all' } : { type: 'tag', value: tag })
                  }
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {filteredLessons.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            {lessons.length === 0
              ? 'Chưa có bài học nào trong thư mục data/. Dán link YouTube bên phải để tạo bài đầu tiên.'
              : 'Không tìm thấy bài học phù hợp.'}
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
                className={`p-3 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/70 border-l-2 border-l-indigo-600'
                    : 'hover:bg-slate-50 border-l-2 border-l-transparent'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-medium truncate ${
                        isSelected ? 'text-indigo-950' : 'text-slate-900'
                      }`}
                    >
                      {lesson.title || `Video ${lesson.videoId}`}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {lesson.group && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100/80 text-indigo-800 text-[10px] font-medium">
                          {lesson.group}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {lesson.items.length} câu
                      </span>
                    </div>
                    {lesson.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {lesson.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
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
                          className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-medium hover:bg-rose-700 cursor-pointer"
                        >
                          Xác nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] hover:bg-slate-200 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(lesson.id)}
                        title="Xóa bài học"
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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

      <div className="px-3.5 py-2 border-t border-slate-200 bg-slate-50/80 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Lưu local: data/*.json</span>
        <span className="tabular-nums font-medium">{lessons.length} file</span>
      </div>
    </aside>
  );
}
