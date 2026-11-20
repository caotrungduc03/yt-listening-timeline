import { describe, expect, it } from 'vitest';
import { extractYouTubeVideoId, toCanonicalYouTubeUrl } from '../src/lib/youtube';

describe('extractYouTubeVideoId', () => {
  it('extracts IDs from standard watch URLs and query parameters', () => {
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?list=PL123&v=abc_DEF-123&t=42s')
    ).toBe('abc_DEF-123');
    expect(
      extractYouTubeVideoId('https://m.youtube.com/watch?v=dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ');
    expect(
      extractYouTubeVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ')
    ).toBe('dQw4w9WgXcQ');
  });

  it('extracts IDs from short, embed, shorts, live, and protocol-less URLs', () => {
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=15')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('accepts raw 11-char IDs and rejects invalid inputs', () => {
    expect(extractYouTubeVideoId('  dQw4w9WgXcQ  ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('')).toBeNull();
    expect(extractYouTubeVideoId('short')).toBeNull();
    expect(extractYouTubeVideoId('https://vimeo.com/123456789')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=too_short')).toBeNull();
  });

  it('formats canonical YouTube URLs', () => {
    expect(toCanonicalYouTubeUrl('dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    );
  });
});
