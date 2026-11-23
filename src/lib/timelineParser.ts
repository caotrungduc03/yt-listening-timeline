import type { TimelineItem } from '../types';

const TIMESTAMP_PATTERN_SRC = '\\d{1,3}:\\d{2}(?::\\d{2})?(?:\\.\\d+)?';
const RANGE_REGEX = new RegExp(
  `(?:\\[|\\()?\\s*(${TIMESTAMP_PATTERN_SRC})\\s*(?:-|–|—|~|->|→|\\bto\\b)\\s*(${TIMESTAMP_PATTERN_SRC})\\s*(?:\\]|\\))?`,
  'i'
);
const SINGLE_TIMESTAMP_REGEX = new RegExp(
  `(?:\\[|\\()?\\s*(${TIMESTAMP_PATTERN_SRC})\\s*(?:\\]|\\))?`
);
const TABLE_DIVIDER_RE = /^\|?[\s:|\-–—]+$/;

export function parseTimeString(raw: string): number | null {
  const cleaned = raw.trim().replace(/^[\[()]+|[\])]+$/g, '');
  if (!cleaned) return null;

  const match = cleaned.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?(\.\d+)?$/);
  if (!match) return null;

  const decimal = match[4] ? Number(match[4]) : 0;

  if (match[3] !== undefined) {
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    if (minutes >= 60 || seconds >= 60) return null;
    return Math.round((hours * 3600 + minutes * 60 + seconds + decimal) * 1000) / 1000;
  }

  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  if (seconds >= 60) return null;
  return Math.round((minutes * 60 + seconds + decimal) * 1000) / 1000;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;

  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const whole = Math.floor(seconds);
  const frac = Math.round((seconds - whole) * 10);
  const base = formatTime(whole);
  return frac > 0 && frac < 10 ? `${base}.${frac}` : base;
}

function isWrappedByPair(text: string, open: string, close: string): boolean {
  if (!text.startsWith(open) || !text.endsWith(close) || text.length < 2) {
    return false;
  }
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0 && i < text.length - 1) return false;
    }
  }
  return depth === 0;
}

function stripUnbalancedEdgeBrackets(text: string, open: string, close: string): string {
  let result = text;
  while (result.length > 0) {
    const opens = result.split(open).length - 1;
    const closes = result.split(close).length - 1;
    if (result.startsWith(close)) {
      result = result.slice(1).trim();
    } else if (result.endsWith(open)) {
      result = result.slice(0, -1).trim();
    } else if (opens > closes && result.startsWith(open)) {
      result = result.slice(1).trim();
    } else if (closes > opens && result.endsWith(close)) {
      result = result.slice(0, -1).trim();
    } else {
      break;
    }
  }
  return result;
}

function cleanLabelText(raw: string): string {
  let label = raw
    .replace(/\*\*/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const stripOuterSeparators = (s: string) =>
    s.replace(/^[\s\-–—•*:|.,;]+/, '').replace(/[\s\-–—:|.,;]+$/, '').trim();

  label = stripOuterSeparators(label);

  // Unwrap enclosing brackets like "(Câu 1)" without stripping balanced inner suffixes like "Câu 1 (Part A)".
  let prev: string;
  do {
    prev = label;
    if (isWrappedByPair(label, '(', ')') || isWrappedByPair(label, '[', ']')) {
      label = stripOuterSeparators(label.slice(1, -1));
    }
    label = stripOuterSeparators(stripUnbalancedEdgeBrackets(label, '(', ')'));
    label = stripOuterSeparators(stripUnbalancedEdgeBrackets(label, '[', ']'));
  } while (label !== prev);

  return label;
}

export function parseTimelineText(rawText: string): {
  items: TimelineItem[];
  skippedLines: number;
} {
  const lines = rawText.split(/\r?\n/);
  const items: TimelineItem[] = [];
  let skippedLines = 0;

  let currentPart: string | undefined;
  let currentSection: string | undefined;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (TABLE_DIVIDER_RE.test(trimmed)) continue;

    // Strip leading markdown bullet before matching timestamps so "- 00:15 - 00:42" parses cleanly.
    const line = trimmed.replace(/^[-*•]+\s+/, '');

    let start: number | null = null;
    let end: number | null = null;
    let remainder = '';

    const rangeMatch = line.match(RANGE_REGEX);
    if (rangeMatch && rangeMatch.index !== undefined) {
      const parsedStart = parseTimeString(rangeMatch[1]);
      const parsedEnd = parseTimeString(rangeMatch[2]);
      if (parsedStart !== null && parsedEnd !== null) {
        start = parsedStart;
        end = parsedEnd > parsedStart ? parsedEnd : null;
        remainder =
          line.slice(0, rangeMatch.index) +
          ' ' +
          line.slice(rangeMatch.index + rangeMatch[0].length);
      }
    }

    if (start === null) {
      const singleMatch = line.match(SINGLE_TIMESTAMP_REGEX);
      if (singleMatch && singleMatch.index !== undefined) {
        const parsedStart = parseTimeString(singleMatch[1]);
        if (parsedStart !== null) {
          start = parsedStart;
          end = null;
          remainder =
            line.slice(0, singleMatch.index) +
            ' ' +
            line.slice(singleMatch.index + singleMatch[0].length);
        }
      }
    }

    // Line without timestamps: check for Level 1 (Part) or Level 2 (Section) headings
    if (start === null) {
      // Check Level 2 markdown: ## Questions 1-5
      const level2MdMatch = line.match(/^#{2,3}\s*(.+)$/);
      if (level2MdMatch) {
        currentSection = cleanLabelText(level2MdMatch[1]);
        continue;
      }

      // Check Level 1 markdown: # Part 1
      const level1MdMatch = line.match(/^#\s*(.+)$/);
      if (level1MdMatch) {
        currentPart = cleanLabelText(level1MdMatch[1]);
        currentSection = undefined;
        continue;
      }

      // Check Level 2 text: Questions 1-5, Questions 6-10, Câu 1-5...
      const level2TextMatch = line.match(/^(?:questions?|câu)\s+\d+\s*(?:-|–|—|to)\s*\d+.*$/i);
      if (level2TextMatch) {
        currentSection = cleanLabelText(line);
        continue;
      }

      // Check Level 1 text: Part 1, Section 1, Bài 1, Test 1...
      const level1TextMatch = line.match(/^(?:part|section|bài|test)\s+\d+.*$/i);
      if (level1TextMatch) {
        currentPart = cleanLabelText(line);
        currentSection = undefined;
        continue;
      }

      // Unrecognized non-timestamp line
      skippedLines += 1;
      continue;
    }

    const index = items.length;
    const label = cleanLabelText(remainder) || `Câu ${index + 1}`;
    const item: TimelineItem = {
      id: `item-${index + 1}`,
      start,
      end,
      label,
      ...(currentPart ? { part: currentPart } : {}),
      ...(currentSection ? { section: currentSection } : {}),
    };
    items.push(item);
  }

  return { items, skippedLines };
}

export function getEffectiveEnd(
  items: TimelineItem[],
  index: number,
  videoDuration: number
): number | null {
  const current = items[index];
  if (!current) return null;
  if (current.end !== null && current.end > current.start) {
    return current.end;
  }

  for (let i = index + 1; i < items.length; i += 1) {
    if (items[i].start > current.start) {
      return items[i].start;
    }
  }

  return videoDuration > current.start ? videoDuration : null;
}

export function formatTimelineToText(items: TimelineItem[]): string {
  const lines: string[] = [];
  let lastPart: string | undefined;
  let lastSection: string | undefined;

  for (const item of items) {
    if (item.part && item.part !== lastPart) {
      lastPart = item.part;
      lastSection = undefined;
      lines.push(`# ${item.part}`);
    }
    if (item.section && item.section !== lastSection) {
      lastSection = item.section;
      lines.push(`## ${item.section}`);
    }
    const startStr = formatTimePrecise(item.start);
    if (item.end !== null && item.end > item.start) {
      lines.push(`${startStr} - ${formatTimePrecise(item.end)} ${item.label}`.trim());
    } else {
      lines.push(`${startStr} ${item.label}`.trim());
    }
  }

  return lines.join('\n');
}
