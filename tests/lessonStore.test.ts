import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildLessonId,
  deleteLesson,
  LessonStoreError,
  listLessons,
  resolveLessonPath,
  saveLesson,
  slugifyVietnamese,
} from '../server/lessonStore';
import type { LessonRecord } from '../src/types';

function makeLesson(overrides: Partial<LessonRecord> = {}): LessonRecord {
  return {
    id: 'bai-1_dQw4w9WgXcQ',
    videoId: 'dQw4w9WgXcQ',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Bài 1',
    group: 'IELTS Cam 18',
    tags: ['Listening', 'Part 1'],
    rawText: '00:15 - 00:42 Câu 1',
    items: [{ id: 'item-1', start: 15, end: 42, label: 'Câu 1' }],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('lessonStore', () => {
  const tempDirs: string[] = [];

  async function createTempDir(): Promise<string> {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'yt-listening-timeline-test-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(
      tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
    );
  });

  it('creates missing directory on listLessons and returns []', async () => {
    const base = await createTempDir();
    const nested = path.join(base, 'data-subdir');
    await expect(listLessons(nested)).resolves.toEqual([]);
  });

  it('saves, updates (preserving createdAt), sorts by updatedAt desc, and deletes', async () => {
    const dir = await createTempDir();

    const first = await saveLesson(
      dir,
      makeLesson({
        id: 'bai-1_dQw4w9WgXcQ',
        videoId: 'dQw4w9WgXcQ',
        title: 'Bài 1',
        createdAt: '2026-01-01T00:00:00.000Z',
      })
    );
    await new Promise((r) => setTimeout(r, 10));
    const second = await saveLesson(
      dir,
      makeLesson({
        id: 'bai-2_abcDEF12345',
        videoId: 'abcDEF12345',
        title: 'Bài 2',
      })
    );

    let list = await listLessons(dir);
    expect(list.map((l) => l.id)).toEqual([second.id, first.id]);

    await new Promise((r) => setTimeout(r, 10));
    const updatedFirst = await saveLesson(
      dir,
      makeLesson({
        id: first.id,
        videoId: first.videoId,
        title: 'Bài 1 (đã sửa)',
        createdAt: '',
      })
    );
    expect(updatedFirst.createdAt).toBe(first.createdAt);

    list = await listLessons(dir);
    expect(list.map((l) => l.id)).toEqual([first.id, second.id]);

    await expect(deleteLesson(dir, first.id)).resolves.toBe(true);
    await expect(deleteLesson(dir, first.id)).resolves.toBe(false);
  });

  it('rejects duplicate videoId stored under a different lesson id with 409', async () => {
    const dir = await createTempDir();
    await saveLesson(dir, makeLesson({ id: 'old_dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' }));

    await expect(
      saveLesson(dir, makeLesson({ id: 'new_dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' }))
    ).rejects.toMatchObject({
      name: 'LessonStoreError',
      statusCode: 409,
    } satisfies Partial<LessonStoreError>);
  });

  it('skips corrupt or non-schema json files gracefully', async () => {
    const dir = await createTempDir();

    await saveLesson(dir, makeLesson());
    await writeFile(path.join(dir, 'broken.json'), '{not valid json', 'utf8');
    await writeFile(path.join(dir, 'wrong-schema.json'), '{"hello":"world"}', 'utf8');

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const list = await listLessons(dir);
    expect(list).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it('slugifies Vietnamese titles cleanly and rejects path-traversal IDs', () => {
    expect(slugifyVietnamese('Đề 1 - Bài nghe')).toBe('de-1-bai-nghe');
    expect(buildLessonId('Đề 1 - Bài nghe', 'dQw4w9WgXcQ')).toBe(
      'de-1-bai-nghe_dQw4w9WgXcQ'
    );

    expect(() => resolveLessonPath('/tmp/data', '../evil')).toThrow(LessonStoreError);
    expect(() => resolveLessonPath('/tmp/data', 'a/b')).toThrow(LessonStoreError);
    expect(() => resolveLessonPath('/tmp/data', 'foo.bar')).toThrow(LessonStoreError);
    expect(() => resolveLessonPath('/tmp/data', '')).toThrow(LessonStoreError);
  });
});
