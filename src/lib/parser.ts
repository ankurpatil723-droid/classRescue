import { z } from "zod";
import {
  DAY_END,
  DAY_START,
  DEFAULT_SCHEDULE_CONFIG,
  PERIODS,
  toMinutes,
} from "./data";
import type { Disruption, ParsedDisruptionResult, ScheduleConfig } from "./types";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const MAX_MESSAGE_LENGTH = 300;
export const AI_TIMEOUT_MS = 6000;

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DisruptionSchema = z.object({
  type: z.enum(["teacher", "room"]),
  name: z.string().min(1).max(60),
  from: z.string().regex(HHMM_REGEX, "Invalid HH:MM time"),
  to: z.string().regex(HHMM_REGEX, "Invalid HH:MM time"),
});

export const AIParserOutputSchema = z.object({
  status: z.enum(["ok", "needs_clarification"]),
  question: z.string().nullable(),
  disruptions: z.array(DisruptionSchema),
});

export type AIParserOutput = z.infer<typeof AIParserOutputSchema>;

/**
 * Sanitise user input: strip control characters, collapse excess whitespace,
 * enforce max 300 characters.
 */
export function sanitiseMessage(raw: string): string {
  // Remove non-printable ASCII control chars except spaces
  let cleaned = "";
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += raw[i];
    } else if (code === 10 || code === 13 || code === 9) {
      cleaned += " ";
    }
  }
  return cleaned.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_LENGTH);
}

/**
 * Normalize an hour number (like "11", "1", "12", "10", "13") into HH:MM within the college day.
 * In college timetable context 10-13, "1" means "13:00".
 */
function normalizeHour(hourStr: string, minStr?: string): string {
  let h = Number(hourStr);
  const m = minStr ? Number(minStr) : 0;
  if (h === 1) h = 13;
  if (h < 0 || h > 23 || m < 0 || m > 59) return DAY_START;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function clampToDay(from: string, to: string): { from: string; to: string } {
  const startMin = toMinutes(DAY_START);
  const endMin = toMinutes(DAY_END);
  const f = Math.max(startMin, Math.min(endMin, toMinutes(from)));
  const t = Math.max(startMin, Math.min(endMin, toMinutes(to)));
  const fStr = `${String(Math.floor(f / 60)).padStart(2, "0")}:${String(f % 60).padStart(2, "0")}`;
  const tStr = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  return { from: fStr, to: tStr };
}

/** Extract time range from English or Hinglish text */
function parseTimeRange(text: string): {
  from: string;
  to: string;
  ambiguous: boolean;
} {
  const lower = text.toLowerCase();

  // Explicit ambiguous time expressions
  const ambiguousPattern =
    /\b(late|maybe|might|around|approx|possibly|some\s*time|thodi\s*der|kuch\s*der|early|jaldi|half\s*day|second\s*half|first\s*half|subah|dopahar)\b/i;
  // Only flag ambiguous if no concrete clock hour or period is given
  const hasExplicitTime =
    /\b(p[123]|\d{1,2}(?::\d{2})?)\b/i.test(lower);
  if (ambiguousPattern.test(lower) && !hasExplicitTime) {
    return { from: DAY_START, to: DAY_END, ambiguous: true };
  }

  // Explicit period (P1, P2, P3)
  const pMatch = /\b(p[123])\b/i.exec(lower);
  if (pMatch) {
    const p = PERIODS.find((x) => x.id.toLowerCase() === pMatch[1]!.toLowerCase());
    if (p) return { from: p.from, to: p.to, ambiguous: false };
  }

  // Explicit range: "11 to 12", "11:00-12:00", "between 11 and 12", "11 se 12"
  const rangeMatch =
    /\b(?:between\s+)?(\d{1,2})(?::(\d{2}))?\s*(?:to|-|–|and|se)\s*(\d{1,2})(?::(\d{2}))?\b/i.exec(
      lower
    );
  if (rangeMatch && !/\blab\s+\d\s*(?:to|-)\s*\d/i.test(lower)) {
    const rawFrom = Number(rangeMatch[1]);
    const rawTo = Number(rangeMatch[3]);
    if (rawFrom >= 9 && rawFrom <= 13 && rawTo >= 1 && rawTo <= 14) {
      const f = normalizeHour(rangeMatch[1]!, rangeMatch[2]);
      const t = normalizeHour(rangeMatch[3]!, rangeMatch[4]);
      if (toMinutes(f) < toMinutes(t)) {
        return { ...clampToDay(f, t), ambiguous: false };
      }
    }
  }

  // Hinglish "11 ke baad" / "11 baje ke baad" / "11 se"
  const hinglishAfter =
    /\b(\d{1,2})(?::(\d{2}))?\s*(?:baje\s*)?(?:ke\s*baad|se\b)/i.exec(lower);
  if (hinglishAfter) {
    const h = Number(hinglishAfter[1]);
    if (h >= 10 && h <= 13) {
      const f = normalizeHour(hinglishAfter[1]!, hinglishAfter[2]);
      return { ...clampToDay(f, DAY_END), ambiguous: false };
    }
  }

  // Hinglish "12 tak" / "12 baje tak" / "12 se pehle"
  const hinglishTill =
    /\b(\d{1,2})(?::(\d{2}))?\s*(?:baje\s*)?(?:tak|se\s*pehle)\b/i.exec(lower);
  if (hinglishTill) {
    const h = Number(hinglishTill[1]);
    if (h >= 10 && h <= 13) {
      const t = normalizeHour(hinglishTill[1]!, hinglishTill[2]);
      return { ...clampToDay(DAY_START, t), ambiguous: false };
    }
  }

  // English "after 11", "post 11", "from 11", "starting 11", "11 onwards"
  const afterMatch =
    /\b(?:after|post|from|starting(?:\s+at)?)\s+(\d{1,2})(?::(\d{2}))?\b|\b(\d{1,2})(?::(\d{2}))?\s*(?:onwards|onward)\b/i.exec(
      lower
    );
  if (afterMatch) {
    const hr = afterMatch[1] ?? afterMatch[3];
    const mn = afterMatch[2] ?? afterMatch[4];
    if (hr) {
      const h = Number(hr);
      if (h >= 10 && h <= 13) {
        const f = normalizeHour(hr, mn);
        return { ...clampToDay(f, DAY_END), ambiguous: false };
      }
    }
  }

  // English "till 12", "until 12", "before 12", "up to 12"
  const tillMatch =
    /\b(?:till|until|before|up\s*to)\s+(\d{1,2})(?::(\d{2}))?\b/i.exec(lower);
  if (tillMatch) {
    const h = Number(tillMatch[1]);
    if (h >= 10 && h <= 13) {
      const t = normalizeHour(tillMatch[1]!, tillMatch[2]);
      return { ...clampToDay(DAY_START, t), ambiguous: false };
    }
  }

  // "at 11" -> single 1-hour slot 11:00 to 12:00
  const atMatch = /\b(?:at|for)\s+(\d{1,2})(?::(\d{2}))?\b/i.exec(lower);
  if (atMatch) {
    const h = Number(atMatch[1]);
    if (h >= 10 && h <= 12) {
      const f = normalizeHour(atMatch[1]!, atMatch[2]);
      const t = normalizeHour(String(h + 1), atMatch[2]);
      return { ...clampToDay(f, t), ambiguous: false };
    }
  }

  // Default: whole day 10:00 to 13:00 ("today" or clear statement with no time)
  return { from: DAY_START, to: DAY_END, ambiguous: false };
}

/** Find matching canonical teacher name (case-insensitive, ignoring sir/ma'am/madam) */
function matchKnownTeachers(text: string, teachers: readonly string[]): string[] {
  const cleaned = text.replace(/\b(sir|ma'?am|madam|prof\.?|professor|dr\.?|mr\.?|mrs\.?|ms\.?)\b/gi, " ");
  const found: string[] = [];
  for (const teacher of teachers) {
    const re = new RegExp(`\\b${escapeRegex(teacher)}\\b`, "i");
    if (re.test(cleaned)) {
      found.push(teacher);
    }
  }
  return found;
}

/** Find matching canonical room name */
function matchKnownRooms(text: string, rooms: readonly string[]): string[] {
  const found: string[] = [];
  for (const room of rooms) {
    if (room.toLowerCase().startsWith("lab")) {
      const num = room.replace(/[^0-9]/g, "");
      const re = num
        ? new RegExp(`\\blab\\s*-?\\s*${escapeRegex(num)}\\b`, "i")
        : new RegExp(`\\b${escapeRegex(room)}\\b`, "i");
      if (re.test(text)) found.push(room);
    } else {
      const re = new RegExp(`\\b(?:room\\s*)?${escapeRegex(room)}\\b`, "i");
      if (re.test(text)) found.push(room);
    }
  }
  return found;
}

/** Detect an unknown teacher name like "Sharma sir is absent" */
function detectUnknownTeacherName(
  text: string,
  teachers: readonly string[]
): string | null {
  const honorificMatch =
    /\b([A-Za-z][A-Za-z'-]{1,24})\s+(?:sir|ma'?am|madam|prof\.?|professor)\b/i.exec(
      text
    );
  if (honorificMatch) {
    const candidate = honorificMatch[1]!;
    const stopWords = new Set([
      "the",
      "a",
      "our",
      "my",
      "this",
      "that",
      "teacher",
      "faculty",
      "class",
      "hod",
      "dean",
      "one",
      "some",
      "no",
    ]);
    if (!stopWords.has(candidate.toLowerCase())) {
      const isKnown = teachers.some(
        (t) => t.toLowerCase() === candidate.toLowerCase()
      );
      if (!isKnown) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
      }
    }
  }
  return null;
}

/** Detect an unknown room name like "Room 405 is unavailable" or "Lab 3 is down" */
function detectUnknownRoomName(
  text: string,
  rooms: readonly string[]
): string | null {
  const labMatch = /\blab\s*-?\s*(\d+)\b/i.exec(text);
  if (labMatch) {
    const candidate = `Lab ${labMatch[1]}`;
    if (!rooms.some((r) => r.toLowerCase() === candidate.toLowerCase())) {
      return candidate;
    }
  }
  const roomMatch = /\broom\s*-?\s*(\d{2,4}[A-Za-z]?)\b/i.exec(text);
  if (roomMatch) {
    const candidate = roomMatch[1]!;
    if (!rooms.some((r) => r.toLowerCase() === candidate.toLowerCase())) {
      return `Room ${candidate}`;
    }
  }
  return null;
}

const ROOM_ISSUE_PATTERN =
  /\b(pcs?\s*down|computers?\s*down|projector|seminar|ac\b|broken|kharab|band|occupied|unavailable|closed|maintenance|power\s*cut|light\s*gone|no\s*power|not\s*working|down|issue)\b/i;

const TEACHER_LEAVE_PATTERN =
  /\b(leave|absent|not\s+coming|won'?t\s+be\s+(?:there|here|available|coming)|nahi\s+aayeng[ei]|nahi\s+aane|nahi\s+hai|chhutti|sick|unwell|ill|unavailable|busy|emergency|out\s+of\s+town|missing|off\s+today|not\s+available)\b/i;

/**
 * Deterministic built-in regex parser covering English & Hinglish rules.
 * Used as the reliable fallback whenever the AI gateway is unavailable or times out.
 */
export function parseWithRegex(
  rawMessage: string,
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): ParsedDisruptionResult {
  const message = sanitiseMessage(rawMessage);
  const teachers = config.teachers;
  const rooms = config.rooms;

  if (!message) {
    return {
      status: "needs_clarification",
      question: "Please describe which teacher or room is unavailable today.",
      disruptions: [],
      options: [...teachers, ...rooms],
      clarificationKind: "resource",
      source: "regex",
    };
  }

  const time = parseTimeRange(message);
  const knownTeachers = matchKnownTeachers(message, teachers);
  const knownRooms = matchKnownRooms(message, rooms);

  // Check if an unknown room or teacher was explicitly named
  const unknownRoom = knownRooms.length === 0 ? detectUnknownRoomName(message, rooms) : null;
  if (unknownRoom) {
    return {
      status: "needs_clarification",
      question: `${unknownRoom} is not in today's data. Which room is unavailable?`,
      disruptions: [],
      options: [...rooms],
      clarificationKind: "unknown_name",
      source: "regex",
    };
  }

  const unknownTeacher =
    knownTeachers.length === 0 ? detectUnknownTeacherName(message, teachers) : null;
  if (unknownTeacher) {
    return {
      status: "needs_clarification",
      question: `${unknownTeacher} is not in today's data. Which teacher is absent?`,
      disruptions: [],
      options: [...teachers],
      clarificationKind: "unknown_name",
      source: "regex",
    };
  }

  // Known teacher(s) and/or room(s) matched!
  if (knownTeachers.length > 0 || knownRooms.length > 0) {
    if (time.ambiguous) {
      const target =
        knownTeachers[0] ?? (knownRooms[0] ? `Room ${knownRooms[0]}` : "this");
      return {
        status: "needs_clarification",
        question: `What time range is ${target} unavailable today?`,
        disruptions: [],
        options: [
          "All day (10:00-13:00)",
          "After 11 (11:00-13:00)",
          "Till 12 (10:00-12:00)",
          "P1 (10:00-11:00)",
          "P2 (11:00-12:00)",
          "P3 (12:00-13:00)",
        ],
        clarificationKind: "time",
        source: "regex",
      };
    }

    if (toMinutes(time.from) >= toMinutes(time.to)) {
      return {
        status: "needs_clarification",
        question: "The time range is unclear. Which period is affected?",
        disruptions: [],
        options: [
          "All day (10:00-13:00)",
          "After 11 (11:00-13:00)",
          "Till 12 (10:00-12:00)",
          "P1 (10:00-11:00)",
          "P2 (11:00-12:00)",
          "P3 (12:00-13:00)",
        ],
        clarificationKind: "time",
        source: "regex",
      };
    }

    const disruptions: Disruption[] = [];
    for (const t of knownTeachers) {
      disruptions.push({ type: "teacher", name: t, from: time.from, to: time.to });
    }
    for (const r of knownRooms) {
      disruptions.push({ type: "room", name: r, from: time.from, to: time.to });
    }

    return {
      status: "ok",
      question: null,
      disruptions,
      source: "regex",
    };
  }

  // No known name matched — check for generic references ("sir is on leave", "the lab is broken")
  const mentionsLab = /\blabs?\b/i.test(message);
  const mentionsRoom = /\b(room|classroom|hall)\b/i.test(message) || ROOM_ISSUE_PATTERN.test(message);
  const mentionsTeacher =
    /\b(sir|ma'?am|madam|teacher|faculty|prof(?:essor)?)\b/i.test(message) ||
    TEACHER_LEAVE_PATTERN.test(message);

  if (mentionsLab && !mentionsTeacher) {
    const labs = rooms.filter((r) => r.toLowerCase().startsWith("lab"));
    return {
      status: "needs_clarification",
      question: "Which lab is unavailable?",
      disruptions: [],
      options: labs,
      clarificationKind: "room",
      source: "regex",
    };
  }

  if (mentionsRoom && !mentionsTeacher) {
    return {
      status: "needs_clarification",
      question: "Which room is unavailable?",
      disruptions: [],
      options: [...rooms],
      clarificationKind: "room",
      source: "regex",
    };
  }

  if (mentionsTeacher) {
    return {
      status: "needs_clarification",
      question: "Which teacher is on leave?",
      disruptions: [],
      options: [...teachers],
      clarificationKind: "teacher",
      source: "regex",
    };
  }

  return {
    status: "needs_clarification",
    question: "Which teacher or room is affected today?",
    disruptions: [],
    options: [...teachers, ...rooms],
    clarificationKind: "resource",
    source: "regex",
  };
}

/**
 * Validate and canonicalize parsed AI output against active schedule data.
 * Never lets hallucinated names or out-of-range times pass through.
 */
function verifyAndEnrichAIOutput(
  output: AIParserOutput,
  source: "ai" | "regex",
  config: ScheduleConfig,
  fallbackNotice?: string
): ParsedDisruptionResult {
  const teachers = config.teachers;
  const rooms = config.rooms;

  if (output.status === "needs_clarification") {
    const q = output.question?.trim() || "Which teacher or room is affected today?";
    const lowerQ = q.toLowerCase();
    const isLab = lowerQ.includes("lab");
    const isRoom = lowerQ.includes("room");
    const isTime = lowerQ.includes("time") || lowerQ.includes("when") || lowerQ.includes("period");

    let options: string[];
    let clarificationKind: ParsedDisruptionResult["clarificationKind"];
    if (isTime) {
      options = [
        "All day (10:00-13:00)",
        "After 11 (11:00-13:00)",
        "Till 12 (10:00-12:00)",
        "P1 (10:00-11:00)",
        "P2 (11:00-12:00)",
        "P3 (12:00-13:00)",
      ];
      clarificationKind = "time";
    } else if (isLab && !lowerQ.includes("teacher")) {
      options = rooms.filter((r) => r.toLowerCase().startsWith("lab"));
      clarificationKind = "room";
    } else if (isRoom && !lowerQ.includes("teacher")) {
      options = [...rooms];
      clarificationKind = "room";
    } else {
      options = [...teachers];
      clarificationKind = "teacher";
    }

    return {
      status: "needs_clarification",
      question: q,
      disruptions: [],
      options,
      clarificationKind,
      source,
      fallbackNotice,
    };
  }

  // status === "ok" — strictly verify every disruption name & time range
  if (output.disruptions.length === 0) {
    return {
      status: "needs_clarification",
      question: "Which teacher or room is affected today?",
      disruptions: [],
      options: [...teachers, ...rooms],
      clarificationKind: "resource",
      source,
      fallbackNotice,
    };
  }

  const canonicalDisruptions: Disruption[] = [];
  for (const d of output.disruptions) {
    const cleanName = d.name
      .replace(/\b(sir|ma'?am|madam|prof\.?|professor|room)\b/gi, "")
      .trim();

    if (d.type === "teacher") {
      const match = teachers.find(
        (t) => t.toLowerCase() === cleanName.toLowerCase()
      );
      if (!match) {
        return {
          status: "needs_clarification",
          question: `${cleanName || d.name} is not in today's data. Which teacher is absent?`,
          disruptions: [],
          options: [...teachers],
          clarificationKind: "unknown_name",
          source,
          fallbackNotice,
        };
      }
      const clamped = clampToDay(d.from, d.to);
      if (toMinutes(clamped.from) >= toMinutes(clamped.to)) {
        return {
          status: "needs_clarification",
          question: `What time range is ${match} unavailable today?`,
          disruptions: [],
          options: [
            "All day (10:00-13:00)",
            "After 11 (11:00-13:00)",
            "Till 12 (10:00-12:00)",
          ],
          clarificationKind: "time",
          source,
          fallbackNotice,
        };
      }
      canonicalDisruptions.push({
        type: "teacher",
        name: match,
        from: clamped.from,
        to: clamped.to,
      });
    } else {
      const match = rooms.find(
        (r) =>
          r.toLowerCase() === cleanName.toLowerCase() ||
          r.toLowerCase() === d.name.trim().toLowerCase()
      );
      if (!match) {
        return {
          status: "needs_clarification",
          question: `${d.name} is not in today's data. Which room is unavailable?`,
          disruptions: [],
          options: [...rooms],
          clarificationKind: "unknown_name",
          source,
          fallbackNotice,
        };
      }
      const clamped = clampToDay(d.from, d.to);
      if (toMinutes(clamped.from) >= toMinutes(clamped.to)) {
        return {
          status: "needs_clarification",
          question: `What time range is ${match} unavailable today?`,
          disruptions: [],
          options: [
            "All day (10:00-13:00)",
            "After 11 (11:00-13:00)",
            "Till 12 (10:00-12:00)",
          ],
          clarificationKind: "time",
          source,
          fallbackNotice,
        };
      }
      canonicalDisruptions.push({
        type: "room",
        name: match,
        from: clamped.from,
        to: clamped.to,
      });
    }
  }

  return {
    status: "ok",
    question: null,
    disruptions: canonicalDisruptions,
    source,
    fallbackNotice,
  };
}

/**
 * Combine a user's clarification reply cleanly with the original message.
 * For unknown names (e.g. "Sharma sir is absent" + "Patil"), replaces the unknown name.
 */
export function combineClarificationReply(
  originalMessage: string,
  reply: string,
  kind?: ParsedDisruptionResult["clarificationKind"],
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): string {
  const cleanOrig = sanitiseMessage(originalMessage);
  const cleanReply = sanitiseMessage(reply);
  if (!cleanReply) return cleanOrig;

  // Replace unknown teacher/room name if that's what triggered clarification
  if (kind === "unknown_name") {
    const unknownTeacher = detectUnknownTeacherName(cleanOrig, config.teachers);
    if (unknownTeacher) {
      return sanitiseMessage(
        cleanOrig.replace(new RegExp(`\\b${escapeRegex(unknownTeacher)}\\b`, "i"), cleanReply)
      );
    }
    const unknownRoom = detectUnknownRoomName(cleanOrig, config.rooms);
    if (unknownRoom) {
      const bare = unknownRoom.replace(/^Room\s+/i, "");
      return sanitiseMessage(
        cleanOrig
          .replace(new RegExp(`\\b${escapeRegex(unknownRoom)}\\b`, "i"), cleanReply)
          .replace(new RegExp(`\\b${escapeRegex(bare)}\\b`, "i"), cleanReply)
      );
    }
  }

  // Handle clickable time option format like "After 11 (11:00-13:00)"
  if (kind === "time") {
    const normalized = cleanReply.replace(/All day \(10:00-13:00\)/i, "today");
    return sanitiseMessage(`${cleanOrig} ${normalized}`);
  }

  // Handle generic teacher/room placeholder replacement
  if (kind === "teacher") {
    if (/\b(?:the\s+)?(?:teacher|sir|ma'?am|madam|faculty)\b/i.test(cleanOrig)) {
      return sanitiseMessage(
        cleanOrig.replace(
          /\b(?:the\s+)?(?:teacher|sir|ma'?am|madam|faculty)\b/i,
          cleanReply
        )
      );
    }
  }

  if (kind === "room") {
    if (/\b(?:the\s+)?(?:lab|room|classroom)\b/i.test(cleanOrig)) {
      return sanitiseMessage(
        cleanOrig.replace(/\b(?:the\s+)?(?:lab|room|classroom)\b/i, cleanReply)
      );
    }
  }

  return sanitiseMessage(`${cleanReply} — ${cleanOrig}`);
}

/**
 * Primary parser: calls server-side /api/parse (Lovable AI Gateway) with a strict 6s timeout,
 * validates response with Zod, and seamlessly falls back to the built-in regex parser.
 */
export async function parseDisruptionMessage(
  rawMessage: string,
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): Promise<ParsedDisruptionResult> {
  const sanitised = sanitiseMessage(rawMessage);
  if (!sanitised) {
    return parseWithRegex("", config);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: sanitised }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        ...parseWithRegex(sanitised, config),
        fallbackNotice:
          response.status === 503
            ? "Parsed locally (AI gateway key not set)."
            : "AI parser unavailable — parsed with built-in rules.",
      };
    }

    const json: unknown = await response.json();
    const validated = AIParserOutputSchema.safeParse(json);

    if (!validated.success) {
      return {
        ...parseWithRegex(sanitised, config),
        fallbackNotice: "AI output failed validation — parsed with built-in rules.",
      };
    }

    return verifyAndEnrichAIOutput(validated.data, "ai", config);
  } catch (err) {
    clearTimeout(timeoutId);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      ...parseWithRegex(sanitised, config),
      fallbackNotice: isTimeout
        ? "AI parser timed out after 6s — parsed with built-in rules."
        : "Parsed with built-in rules (offline fallback).",
    };
  }
}

