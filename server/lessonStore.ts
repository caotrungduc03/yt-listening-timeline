import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { LessonRecord, TimelineItem } from '../src/types';
import { buildLessonId, isSafeLessonId, slugifyVietnamese } from '../src/lib/lessonId.ts';

export { buildLessonId, isSafeLessonId, slugifyVietnamese };

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export class LessonStoreError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'LessonStoreError';
    this.statusCode = statusCode;
  }
}

export function resolveLessonPath(dataDir: string, id: string): string {
  if (!isSafeLessonId(id)) {
    throw new LessonStoreError('ID bài học không hợp lệ', 400);
  }
  const resolvedDir = path.resolve(dataDir);
  const target = path.resolve(resolvedDir, `${id}.json`);
  if (!target.startsWith(resolvedDir + path.sep)) {
    throw new LessonStoreError('Đường dẫn lưu trữ không hợp lệ', 400);
  }
  return target;
}

function isValidTimelineItem(value: unknown): value is TimelineItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.start === 'number' &&
    Number.isFinite(item.start) &&
    item.start >= 0 &&
    (item.end === null ||
      (typeof item.end === 'number' && Number.isFinite(item.end) && item.end >= 0)) &&
    typeof item.label === 'string'
  );
}

function isValidLessonRecord(value: unknown): value is LessonRecord {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    isSafeLessonId(rec.id) &&
    typeof rec.videoId === 'string' &&
    YOUTUBE_ID_RE.test(rec.videoId) &&
    typeof rec.url === 'string' &&
    typeof rec.title === 'string' &&
    typeof rec.group === 'string' &&
    Array.isArray(rec.tags) &&
    typeof rec.rawText === 'string' &&
    Array.isArray(rec.items) &&
    rec.items.every(isValidTimelineItem)
  );
}

export async function listLessons(dataDir: string): Promise<LessonRecord[]> {
  const resolvedDir = path.resolve(dataDir);
  await mkdir(resolvedDir, { recursive: true });
  const entries = await readdir(resolvedDir, { withFileTypes: true });
  const lessons: LessonRecord[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json') || entry.name.startsWith('.')) {
      continue;
    }
    const filePath = path.join(resolvedDir, entry.name);
    try {
      const raw = await readFile(filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!isValidLessonRecord(parsed)) {
        console.warn(`[lessonStore] Skipping invalid lesson schema: ${entry.name}`);
        continue;
      }
      lessons.push(parsed);
    } catch (err) {
      console.warn(`[lessonStore] Skipping unreadable JSON file ${entry.name}:`, err);
    }
  }

  return lessons.sort((a, b) => {
    const tA = Date.parse(a.updatedAt || '') || 0;
    const tB = Date.parse(b.updatedAt || '') || 0;
    return tB - tA;
  });
}

export async function saveLesson(dataDir: string, lesson: LessonRecord): Promise<LessonRecord> {
  if (!isSafeLessonId(lesson.id)) {
    throw new LessonStoreError('ID bài học không hợp lệ', 400);
  }
  if (!YOUTUBE_ID_RE.test(lesson.videoId)) {
    throw new LessonStoreError('YouTube videoId không hợp lệ', 400);
  }
  if (!Array.isArray(lesson.items) || !lesson.items.every(isValidTimelineItem)) {
    throw new LessonStoreError('Danh sách timeline không hợp lệ', 400);
  }

  const resolvedDir = path.resolve(dataDir);
  const targetPath = resolveLessonPath(resolvedDir, lesson.id);
  const existing = await listLessons(resolvedDir);

  const conflict = existing.find(
    (other) => other.videoId === lesson.videoId && other.id !== lesson.id
  );
  if (conflict) {
    throw new LessonStoreError(
      `Video này đã được lưu ở bài "${conflict.title || conflict.id}" (${conflict.id}.json)`,
      409
    );
  }

  const sameIdExisting = existing.find((other) => other.id === lesson.id);
  const now = new Date().toISOString();

  const record: LessonRecord = {
    id: lesson.id,
    videoId: lesson.videoId,
    url: typeof lesson.url === 'string' ? lesson.url : '',
    title: typeof lesson.title === 'string' ? lesson.title.trim() : '',
    group: typeof lesson.group === 'string' ? lesson.group.trim() : '',
    tags: Array.isArray(lesson.tags)
      ? lesson.tags.map((t) => String(t).trim()).filter(Boolean)
      : [],
    rawText: typeof lesson.rawText === 'string' ? lesson.rawText : '',
    items: lesson.items.map((item) => ({
      id: item.id,
      start: item.start,
      end: item.end,
      label: item.label,
    })),
    createdAt: sameIdExisting?.createdAt || lesson.createdAt || now,
    updatedAt: now,
  };

  const tmpName = `.tmp-${lesson.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.tmp`;
  const tmpPath = path.join(resolvedDir, tmpName);

  try {
    await writeFile(tmpPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
    await rename(tmpPath, targetPath);
  } catch (err) {
    await unlink(tmpPath).catch(() => undefined);
    throw err;
  }

  return record;
}

export async function deleteLesson(dataDir: string, id: string): Promise<boolean> {
  const targetPath = resolveLessonPath(dataDir, id);
  try {
    await unlink(targetPath);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw err;
  }
}
