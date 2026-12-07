import { buildLessonId, isSafeLessonId } from './lessonId';
import { formatTimelineToText } from './timelineParser';
import { extractYouTubeVideoId, toCanonicalYouTubeUrl } from './youtube';
import type { LessonRecord, TimelineItem } from '../types';

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function normalizeTimelineItem(value: unknown, index: number): TimelineItem | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.start !== 'number' || !Number.isFinite(raw.start) || raw.start < 0) {
    return null;
  }
  const end =
    raw.end === null || raw.end === undefined
      ? null
      : typeof raw.end === 'number' && Number.isFinite(raw.end) && raw.end >= 0
        ? raw.end
        : null;
  if (raw.end !== null && raw.end !== undefined && end === null) {
    return null;
  }
  if (typeof raw.label !== 'string') return null;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : `item-${index + 1}`,
    start: raw.start,
    end,
    label: raw.label,
    ...(typeof raw.part === 'string' && raw.part ? { part: raw.part } : {}),
    ...(typeof raw.section === 'string' && raw.section ? { section: raw.section } : {}),
  };
}

function normalizeLessonRecord(value: unknown): LessonRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;

  const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  const videoIdCandidate =
    typeof raw.videoId === 'string' && YOUTUBE_ID_RE.test(raw.videoId.trim())
      ? raw.videoId.trim()
      : extractYouTubeVideoId(rawUrl);

  if (!videoIdCandidate) return null;
  if (!Array.isArray(raw.items)) return null;

  const items: TimelineItem[] = [];
  for (let i = 0; i < raw.items.length; i++) {
    const normalized = normalizeTimelineItem(raw.items[i], i);
    if (!normalized) return null;
    items.push(normalized);
  }

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const id =
    typeof raw.id === 'string' && isSafeLessonId(raw.id.trim())
      ? raw.id.trim()
      : buildLessonId(title, videoIdCandidate);
  const now = new Date().toISOString();

  return {
    id,
    videoId: videoIdCandidate,
    url: rawUrl || toCanonicalYouTubeUrl(videoIdCandidate),
    title: title || `Video ${videoIdCandidate}`,
    rawText: typeof raw.rawText === 'string' ? raw.rawText : formatTimelineToText(items),
    items,
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : now,
  };
}

export function buildBackupJson(lessons: LessonRecord[]): string {
  return (
    JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        lessons,
      },
      null,
      2
    ) + '\n'
  );
}

export function parseImportedLessons(rawJson: string): LessonRecord[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file');
  }

  let candidates: unknown[];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.lessons)) {
      candidates = obj.lessons;
    } else {
      candidates = [parsed];
    }
  } else {
    throw new Error('Invalid lesson backup format');
  }

  const lessons = candidates
    .map(normalizeLessonRecord)
    .filter((item): item is LessonRecord => item !== null);

  if (lessons.length === 0) {
    throw new Error('No valid lessons found in file');
  }

  return lessons;
}
