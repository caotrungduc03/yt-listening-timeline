import { describe, expect, it } from 'vitest';
import { buildBackupJson, parseImportedLessons } from '../src/lib/lessonBackup';
import type { LessonRecord } from '../src/types';

const sampleLesson: LessonRecord = {
  id: 'sample_dQw4w9WgXcQ',
  videoId: 'dQw4w9WgXcQ',
  url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Sample Lesson',
  rawText: '00:05 First line',
  items: [{ id: 'item-1', start: 5, end: 10, label: 'First line' }],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('lessonBackup', () => {
  it('round-trips lessons via backup JSON format', () => {
    const json = buildBackupJson([sampleLesson]);
    const parsed = parseImportedLessons(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe(sampleLesson.id);
    expect(parsed[0].videoId).toBe(sampleLesson.videoId);
    expect(parsed[0].items).toEqual(sampleLesson.items);
  });

  it('imports a single lesson JSON object and normalizes missing fields', () => {
    const singleJson = JSON.stringify({
      url: 'https://youtu.be/dQw4w9WgXcQ',
      title: 'Quick Clip',
      items: [{ start: 12, end: null, label: 'Clip line' }],
    });
    const parsed = parseImportedLessons(singleJson);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].videoId).toBe('dQw4w9WgXcQ');
    expect(parsed[0].id).toBe('quick-clip_dQw4w9WgXcQ');
    expect(parsed[0].rawText).toBe('00:12 Clip line');
  });

  it('throws on invalid JSON or empty lesson payloads', () => {
    expect(() => parseImportedLessons('{bad json')).toThrow('Invalid JSON file');
    expect(() => parseImportedLessons('{"lessons":[]}')).toThrow('No valid lessons found in file');
  });
});
