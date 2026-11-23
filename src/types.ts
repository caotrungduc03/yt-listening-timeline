export interface TimelineItem {
  id: string;
  start: number;
  end: number | null;
  label: string;
  part?: string;     // Level 1: Phần bài lớn (VD: "Part 1", "Section 1")
  section?: string;  // Level 2: Nhóm câu hỏi (VD: "Questions 1-5")
}

export interface LessonRecord {
  id: string;
  videoId: string;
  url: string;
  title: string;
  rawText: string;
  items: TimelineItem[];
  createdAt: string;
  updatedAt: string;
  group?: string;
  tags?: string[];
}

export type PlaybackMode = 'pause' | 'loop' | 'continuous';
