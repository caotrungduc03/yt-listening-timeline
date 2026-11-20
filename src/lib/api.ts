import type { LessonRecord } from '../types';

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return fallback;
}

export async function fetchLessons(): Promise<LessonRecord[]> {
  const response = await fetch('/api/lessons');
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể tải danh sách bài học'));
  }
  const data = (await response.json()) as { lessons: LessonRecord[] };
  return data.lessons;
}

export async function saveLessonApi(lesson: LessonRecord): Promise<LessonRecord> {
  const response = await fetch(`/api/lessons/${encodeURIComponent(lesson.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lesson),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể lưu bài học'));
  }
  const data = (await response.json()) as { lesson: LessonRecord };
  return data.lesson;
}

export async function deleteLessonApi(id: string): Promise<void> {
  const response = await fetch(`/api/lessons/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể xóa bài học'));
  }
}

export async function fetchYouTubeTitle(videoId: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/youtube-meta?videoId=${encodeURIComponent(videoId)}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown };
    return typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  }
}
