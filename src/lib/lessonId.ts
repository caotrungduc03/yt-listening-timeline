const SAFE_LESSON_ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;

export function isSafeLessonId(id: string): boolean {
  return SAFE_LESSON_ID_RE.test(id);
}

export function slugifyVietnamese(text: string): string {
  const normalized = text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (normalized.length <= 40) return normalized;
  return normalized.slice(0, 40).replace(/-+$/g, '');
}

export function buildLessonId(title: string, videoId: string): string {
  const slug = slugifyVietnamese(title);
  const candidate = slug ? `${slug}_${videoId}` : videoId;
  return isSafeLessonId(candidate) ? candidate : videoId;
}
