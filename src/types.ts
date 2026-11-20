export interface TimelineItem {
  id: string;
  start: number;
  end: number | null;
  label: string;
}

export interface LessonRecord {
  id: string;
  videoId: string;
  url: string;
  title: string;
  group: string;
  tags: string[];
  rawText: string;
  items: TimelineItem[];
  createdAt: string;
  updatedAt: string;
}

export type PlaybackMode = 'pause' | 'loop' | 'continuous';
