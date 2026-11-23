# AGENTS.md - Multi-Agent System & Domain Ownership Guide

This repository is maintained and developed collaboratively by autonomous and subagent teams.
`AGENTS.md` is the master overview file that defines agent roles, domain boundaries, and links to specialized skills and rules stored under the [`.agents/`](file:///D:/Learn%20code/Frontend/yt-listening-timeline/.agents) directory.

---

## 1. Linked Agent Rules & Skills Index

All agents operating in this codebase must reference and strictly adhere to the following guidelines and skills:

| Resource | File Path | Scope & Purpose |
| :--- | :--- | :--- |
| **Project Guidelines** | [`GEMINI.md`](file:///D:/Learn%20code/Frontend/yt-listening-timeline/GEMINI.md) | Core application principles: listening-first minimalism, surface tonal hierarchy, single-row controls, and minimal data schema (link YouTube + title + timeline). |
| **UI Design System** | [`.agents/rules/ui-guidelines.md`](file:///D:/Learn%20code/Frontend/yt-listening-timeline/.agents/rules/ui-guidelines.md) | Surface & tonal color hierarchy, zero layout shift rules (anti-flicker), fixed card geometry, and single-row controls. |
| **Timeline Parser Skill** | [`.agents/skills/listening-timeline/SKILL.md`](file:///D:/Learn%20code/Frontend/yt-listening-timeline/.agents/skills/listening-timeline/SKILL.md) | Specification for parsing and rendering 3-level depth timelines (`# Part`, `## Questions`, and timestamps) with 100% backward compatibility. |

---

## 2. Roster & Domain Ownership

| Agent Role | Domain Files | Primary Responsibilities |
| :--- | :--- | :--- |
| `@ui-player` | `src/components/PlayerPanel.tsx` | YouTube player panel, unified single-row transport controls, audio focus mode, speed & playback mode cycling. |
| `@ui-timeline` | `src/components/TimelinePanel.tsx`<br>`src/lib/timelineParser.ts`<br>`src/types.ts`<br>`tests/timelineParser.test.ts` | Question list, 3-level depth parser, zero layout shift card rendering, Part horizontal tabs, Section dividers, raw text editor. |
| `@ui-layout` | `src/App.tsx`<br>`src/components/LessonHeader.tsx`<br>`src/components/Sidebar.tsx` | Main application shell, video list sidebar, surface tonal hierarchy, streamlined 2-input header (Title before Link), shortcuts modal. |
| `@ux-critic` | Project Rules & Specs (`GEMINI.md`, `AGENTS.md`, `.agents/`) | Design review, UX feedback analysis, specification authoring, design consistency enforcement. |
| `@verifier` | Test runners & build scripts (`tests/`, `package.json`, `vite.config.ts`) | Typechecking (`tsc --noEmit`), unit test validation (`vitest run`), production build verification (`vite build`). |

---

## 3. Collaboration Protocol

1. **Strict File Ownership:**
   - Agents must only modify files within their assigned domain. Cross-file edits must be coordinated or delegated to the respective domain owner.
2. **Design System Adherence:**
   - Always comply with [`.agents/rules/ui-guidelines.md`](file:///D:/Learn%20code/Frontend/yt-listening-timeline/.agents/rules/ui-guidelines.md) before making styling changes.
   - Never introduce ad-hoc borders that toggle on active/hover states.
   - Maintain the Surface/Tonal hierarchy: `bg-slate-100` (canvas) ➔ `bg-white` (surface) ➔ `bg-slate-50` (subsurface).
3. **Data Minimalism:**
   - Store only YouTube URL, Video ID, Title, and Timeline items (`rawText`, `items`). Avoid adding unnecessary metadata fields (books, groups, tags).
4. **Verification Before Hand-off:**
   - Run `npx tsc --noEmit` to verify type safety.
   - Run `npx vitest run` to ensure all parser and store tests pass.
   - Create clean, atomic git commits for every set of code changes.
