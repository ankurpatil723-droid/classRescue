# ClassRescue

**Fix today's timetable in seconds.**

ClassRescue is a single-dashboard web app for college timetable coordinators. Type what went wrong in everyday English or Hinglish and the app identifies affected classes, computes a clash-free recovery plan, updates the live timetable, and generates student notices ready to copy or share on WhatsApp.

## Core Architecture

The AI layer **never** chooses a teacher, chooses a room, or modifies the timetable.

```
User message (English / Hinglish)
        │
        ▼
api/parse.ts (server-side Lovable AI Gateway)
  └─ OR built-in regex fallback (6s timeout / offline / no API key)
        │
        ▼  (validated strictly with Zod)
Structured Disruption JSON
        │
        ▼
src/lib/engine.ts  (pure TypeScript backtracking scheduler)
        │
        ▼
src/lib/validator.ts (independent 6-rule clash validator)
        │
        ▼
User clicks "Apply fix" -> Live Timetable + localStorage + Undo
        │
        ▼
src/lib/notice.ts (template-based notices, <300 chars, no AI)
```

## Module Breakdown

| File | Responsibility |
| --- | --- |
| `src/lib/data.ts` | Exact seed timetable, periods (`P1`–`P3`), and the only allowed free resources. |
| `src/lib/parser.ts` | Zod schema, input sanitization (300-char limit), `/api/parse` client with 6s timeout, English/Hinglish regex fallback, and clarification reply combining. |
| `src/lib/engine.ts` | Deterministic backtracking engine: Step A (same time), Step B (move requiring approval), Step C (unresolved), earlier-fix validation/repair, and retry of unresolved slots. |
| `src/lib/validator.ts` | Independent clash validator checking teacher, class, and room clashes, resource unavailability, room-type matching, and free-list compliance. |
| `src/lib/notice.ts` | Template-based student notice generator (`<300` chars) with Copy, Copy all, and WhatsApp share links. |
| `api/parse.ts` / `api/parse-core.js` | Server-side Lovable AI Gateway caller. Keeps `LOVABLE_API_KEY` off the browser. |

## Scheduling Priority Rules

When multiple classes are affected, exhaustive backtracking compares all valid assignments in this exact priority order:
1. Fix the most classes.
2. Fewest time changes (Step A same-time always preferred over Step B move).
3. Keep earlier fixes unchanged.
4. Keep the original teacher when moving a class, if listed free.
5. Replacement teacher with fewest classes that day.
6. Alphabetical order.

## Assumptions & Guardrails

- **Strict free-resource list:** Only explicitly listed free windows are used as replacements. Unlisted resources (e.g. Room `301` at `11:00`) are never treated as free.
- **No subject expertise data:** Whenever a teacher is replaced, the UI displays *"Subject suitability: coordinator to confirm"*.
- **No invented data:** When no valid replacement exists, the slot stays on the grid with red `UNRESOLVED` status and an exact reason.
- **No database or login:** State persists in browser `localStorage` with Undo and Reset support.

## Running Locally

```bash
npm install
npm run test      # Run unit tests including T1–T7
npm run dev       # Start Vite dev server
npm run build     # Type-check and build for production
```

### Enabling Lovable AI Gateway (Optional)

Set the server-side environment variable before running `npm run dev` or deploying:

```bash
LOVABLE_API_KEY=your_key_here
```

If `LOVABLE_API_KEY` is not set (or the call fails/times out after 6 seconds), ClassRescue seamlessly falls back to the built-in deterministic English/Hinglish parser.

