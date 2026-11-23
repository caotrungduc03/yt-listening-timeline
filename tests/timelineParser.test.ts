import { describe, expect, it } from 'vitest';
import {
  formatTime,
  formatTimelineToText,
  getEffectiveEnd,
  parseTimelineText,
  parseTimeString,
} from '../src/lib/timelineParser';

describe('parseTimeString & formatTime', () => {
  it('parses MM:SS, >99-minute MM:SS, HH:MM:SS, and decimals', () => {
    expect(parseTimeString('00:15')).toBe(15);
    expect(parseTimeString('3:05.5')).toBe(185.5);
    expect(parseTimeString('105:30')).toBe(6330);
    expect(parseTimeString('1:02:03')).toBe(3723);
    expect(parseTimeString('[01:20]')).toBe(80);
  });

  it('rejects malformed or out-of-range timestamps', () => {
    expect(parseTimeString('')).toBeNull();
    expect(parseTimeString('01:60')).toBeNull();
    expect(parseTimeString('1:65:00')).toBeNull();
    expect(parseTimeString('abc')).toBeNull();
  });

  it('formats seconds cleanly', () => {
    expect(formatTime(15)).toBe('00:15');
    expect(formatTime(3723)).toBe('1:02:03');
  });
});

describe('parseTimelineText', () => {
  it('parses diverse range formats, markdown rows, and long timestamps', () => {
    const input = `
- **00:15 - 00:42** Câu 1: Mở đầu
[00:45 – 01:10] Câu 2
01:12 — 01:30.5 Câu 3
(01:35 ~ 01:55) Câu 4
| 02:00 -> 02:20 | Câu 5 |
| --- | --- |
Câu 6: 02:25 → 02:45
Câu 7 02:50 to 03:10
1:05:00 - 1:05:30 Câu 8
105:30 - 106:00 Câu 9
`;
    const { items, skippedLines } = parseTimelineText(input);
    expect(skippedLines).toBe(0);
    expect(items).toHaveLength(9);
    expect(items[0]).toMatchObject({ start: 15, end: 42, label: 'Câu 1: Mở đầu' });
    expect(items[1]).toMatchObject({ start: 45, end: 70, label: 'Câu 2' });
    expect(items[2]).toMatchObject({ start: 72, end: 90.5, label: 'Câu 3' });
    expect(items[3]).toMatchObject({ start: 95, end: 115, label: 'Câu 4' });
    expect(items[4]).toMatchObject({ start: 120, end: 140, label: 'Câu 5' });
    expect(items[5]).toMatchObject({ start: 145, end: 165, label: 'Câu 6' });
    expect(items[6]).toMatchObject({ start: 170, end: 190, label: 'Câu 7' });
    expect(items[7]).toMatchObject({ start: 3900, end: 3930, label: 'Câu 8' });
    expect(items[8]).toMatchObject({ start: 6330, end: 6360, label: 'Câu 9' });
  });

  it('parses start-only lines and mixed range + start-only inputs', () => {
    const input = `
00:10 - 00:25 Câu 1
00:30 Câu 2
Câu 3: 00:48
`;
    const { items, skippedLines } = parseTimelineText(input);
    expect(skippedLines).toBe(0);
    expect(items).toEqual([
      { id: 'item-1', start: 10, end: 25, label: 'Câu 1' },
      { id: 'item-2', start: 30, end: null, label: 'Câu 2' },
      { id: 'item-3', start: 48, end: null, label: 'Câu 3' },
    ]);
  });

  it('preserves balanced parentheses inside labels while unwrapping enclosing brackets', () => {
    const input = `
00:40 Câu 3: Giải thích (tự suy)
Question 1 (Part A) [00:15 - 00:42]
01:00 (Câu 4)
(01:15 Câu 5)
`;
    const { items } = parseTimelineText(input);
    expect(items[0].label).toBe('Câu 3: Giải thích (tự suy)');
    expect(items[1].label).toBe('Question 1 (Part A)');
    expect(items[2].label).toBe('Câu 4');
    expect(items[3].label).toBe('Câu 5');
  });

  it('handles inverted ranges, heading detection, and missing labels', () => {
    const input = `
# Part 1: Listening Section
01:00 - 00:30 Câu đảo ngược
01:20
`;
    const { items, skippedLines } = parseTimelineText(input);
    expect(skippedLines).toBe(0);
    expect(items).toEqual([
      { id: 'item-1', start: 60, end: null, label: 'Câu đảo ngược', part: 'Part 1: Listening Section' },
      { id: 'item-2', start: 80, end: null, label: 'Câu 2', part: 'Part 1: Listening Section' },
    ]);
  });

  it('parses 3-level depth hierarchy (Part, Section, Timeline items)', () => {
    const input = `
# Part 1
## Questions 1-5
00:07 - 00:18 Câu 1: Name of applicant
00:20 - 00:35 Câu 2: Contact number
## Questions 6-10
00:45 - 01:02 Câu 6: Delivery address

# Part 2
## Questions 11-15
02:10 - 02:40 Câu 11: Main event topic
`;
    const { items, skippedLines } = parseTimelineText(input);
    expect(skippedLines).toBe(0);
    expect(items).toHaveLength(4);

    expect(items[0]).toMatchObject({
      start: 7,
      end: 18,
      label: 'Câu 1: Name of applicant',
      part: 'Part 1',
      section: 'Questions 1-5',
    });

    expect(items[1]).toMatchObject({
      start: 20,
      end: 35,
      label: 'Câu 2: Contact number',
      part: 'Part 1',
      section: 'Questions 1-5',
    });

    expect(items[2]).toMatchObject({
      start: 45,
      end: 62,
      label: 'Câu 6: Delivery address',
      part: 'Part 1',
      section: 'Questions 6-10',
    });

    expect(items[3]).toMatchObject({
      start: 130,
      end: 160,
      label: 'Câu 11: Main event topic',
      part: 'Part 2',
      section: 'Questions 11-15',
    });

    // Test round-trip formatTimelineToText
    const formatted = formatTimelineToText(items);
    const reparsed = parseTimelineText(formatted);
    expect(reparsed.items).toEqual(items);
  });

  it('computes effective end and round-trips via formatTimelineToText', () => {
    const { items } = parseTimelineText('00:10 - 00:22 Câu 1\n00:25 Câu 2\n00:45 Câu 3');
    expect(getEffectiveEnd(items, 0, 120)).toBe(22);
    expect(getEffectiveEnd(items, 1, 120)).toBe(45);
    expect(getEffectiveEnd(items, 2, 120)).toBe(120);
    expect(getEffectiveEnd(items, 2, 0)).toBeNull();

    const formatted = formatTimelineToText(items);
    const reparsed = parseTimelineText(formatted);
    expect(reparsed.items).toEqual(items);
  });
});
