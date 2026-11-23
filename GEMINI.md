# GEMINI.md - YouTube Listening Timeline Project Guidelines

## Project Overview
**YouTube Listening Timeline** is an interactive intensive listening application designed for language learners (IELTS, TOEIC, TOEFL, Podcast listeners).
Users paste a YouTube video and a question timeline to practice listening sentence-by-sentence, looping difficult segments, and navigating questions with minimal visual friction.

---

## Core UX & Design Principles

### 1. "Listening-First" Minimalism
- The primary purpose is: **Click any question card to jump to that timestamp and play immediately**.
- Keep visual clutter to a minimum. Do not overcrowd items with redundant buttons or repetitive hint texts.
- Secondary actions (Edit timestamp, Delete question, Loop, Replay) must be placed in a subtle 3-dots `...` menu or global shortcuts, never cluttering every line.

### 2. Surface / Tonal Hierarchy (Hạn chế Border)
- **Do not use heavy, repetitive borders** around every card, button, and container.
- Establish visual structure through background tone contrast:
  - **App Canvas:** `bg-slate-100`
  - **Primary Panels & Cards:** `bg-white rounded-2xl shadow-xs` (no heavy borders)
  - **Secondary Headers & Search Bars:** `bg-slate-50/80`
  - **Segmented Tabs / Filter Pills:** Container `bg-slate-100 p-1 rounded-xl`
    - Inactive Tab: `bg-transparent text-slate-600 hover:text-slate-900` (NO border)
    - Active Tab: `bg-white text-indigo-700 font-bold shadow-xs` (NO border)
  - **Timeline Question Cards:**
    - Inactive: `bg-slate-50/70 hover:bg-slate-100/80`
    - Active: `bg-indigo-50/90 text-indigo-950 font-bold` (or `bg-amber-50/90` when looping)
  - **Dividers:** Only use subtle, hairline dividers (`border-slate-100`) where structural separation is strictly needed.

### 3. Zero Layout Shift (Chống Nhảy Giật UI)
- Never add or remove borders on hover or active state (e.g. inactive having `border` while active has none). This causes 1–2px dimension changes and visual flickering.
- Use `transition-colors duration-150` instead of `transition-all`.
- Every question card has a stable, fixed geometry (`min-h-[50px]`).
- Do not dynamically inject new DOM elements (e.g. separate badges, extra timestamps) that alter the card height when selected. The Equalizer soundwave replaces the Play icon inside the timestamp pill.

### 4. Single-Row Controls (Nút Điều Khiển 1 Dòng)
- All playback transport controls in `PlayerPanel.tsx` must stay on **exactly 1 row**:
  - `[⏮ Trước] [-3s] [ ▶/⏸ Phát ] [↻ Lại] [+3s] [Sau ⏭] | [🔁 Chế độ học] [⚡ 1x]`
  - Mode toggle cycles through: `Pause at end` ➔ `Loop sentence` ➔ `Continuous play`.
  - Speed toggle cycles through: `0.75x ➔ 1x ➔ 1.25x ➔ 1.5x`.

### 5. Tối giản hóa dữ liệu & Cấu trúc Timeline
- **Tối giản hóa dữ liệu:** Chỉ lưu Link YouTube, Tiêu đề video và Danh sách Timeline (rawText, items). Không phân rã thêm các trường rườm rà như sách, bộ đề, nhóm hay thẻ tag.
- **Độ sâu 1 (Level 1 - Part lớn):** `# Part 1` ➔ Render thành **Thanh Tabs ngang** ở đầu danh sách.
- **Độ sâu 2 (Level 2 - Nhóm câu / Dạng bài):** `## Questions 1-5` ➔ Render thành **Section Header phân nhóm mảnh**.
- **Độ sâu 3 (Level 3 - Mốc câu hỏi timeline):** `00:07 - 00:18 Câu 1: ...` ➔ Render thành **Thẻ câu hỏi 1 dòng**.

---

## Technical Architecture
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React icons, Vitest.
- **Player Engine:** Custom YouTube IFrame Player hook with precise second-level timeupdate polling (`useYouTubePlayer`).
- **Data Persistence:** Local JSON storage under `data/<lesson-id>.json` served by an Express backend server.
