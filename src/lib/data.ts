import type {
  BaseClassSlot,
  ClassName,
  Disruption,
  FreeResource,
  Period,
  PeriodId,
  RoomType,
  ScheduleConfig,
  TimetableSlot,
} from "./types";

export const DAY_START = "10:00";
export const DAY_END = "13:00";

export const PERIODS: readonly Period[] = [
  { id: "P1", label: "P1", from: "10:00", to: "11:00" },
  { id: "P2", label: "P2", from: "11:00", to: "12:00" },
  { id: "P3", label: "P3", from: "12:00", to: "13:00" },
] as const;

export const CLASSES: readonly ClassName[] = ["SY-A", "SY-B"] as const;

export const BASE_TIMETABLE: readonly BaseClassSlot[] = [
  {
    id: "slot-sya-dsa-p1",
    periodId: "P1",
    className: "SY-A",
    subject: "DSA",
    type: "lecture",
    teacher: "Patil",
    room: "301",
  },
  {
    id: "slot-sya-dbms-p2",
    periodId: "P2",
    className: "SY-A",
    subject: "DBMS Lab",
    type: "lab",
    teacher: "Kulkarni",
    room: "Lab 2",
  },
  {
    id: "slot-syb-dsa-p2",
    periodId: "P2",
    className: "SY-B",
    subject: "DSA",
    type: "lecture",
    teacher: "Patil",
    room: "302",
  },
  {
    id: "slot-syb-maths-p3",
    periodId: "P3",
    className: "SY-B",
    subject: "Maths",
    type: "lecture",
    teacher: "Joshi",
    room: "302",
  },
] as const;

/**
 * The ONLY times these resources may be used as replacements.
 * Never treat any other teacher or room as free, even if the grid looks empty.
 */
export const FREE_RESOURCES: readonly FreeResource[] = [
  { kind: "teacher", name: "Joshi", from: "10:00", to: "12:00" },
  { kind: "teacher", name: "Deshmukh", from: "11:00", to: "13:00" },
  { kind: "teacher", name: "Kulkarni", from: "12:00", to: "13:00" },
  { kind: "room", name: "303", roomType: "classroom", from: "10:00", to: "13:00" },
  { kind: "room", name: "Lab 1", roomType: "lab", from: "12:00", to: "13:00" },
] as const;

export const ROOM_TYPES: Readonly<Record<string, RoomType>> = {
  "301": "classroom",
  "302": "classroom",
  "303": "classroom",
  "Lab 1": "lab",
  "Lab 2": "lab",
};

export const ALL_TEACHERS: readonly string[] = Array.from(
  new Set([
    ...BASE_TIMETABLE.map((s) => s.teacher),
    ...FREE_RESOURCES.filter((r) => r.kind === "teacher").map((r) => r.name),
  ])
).sort();

export const ALL_ROOMS: readonly string[] = Array.from(
  new Set([
    ...BASE_TIMETABLE.map((s) => s.room),
    ...FREE_RESOURCES.filter((r) => r.kind === "room").map((r) => r.name),
  ])
).sort();

export const FREE_TEACHER_NAMES: readonly string[] = Array.from(
  new Set(FREE_RESOURCES.filter((r) => r.kind === "teacher").map((r) => r.name))
).sort();

export const FREE_ROOM_NAMES: readonly string[] = Array.from(
  new Set(FREE_RESOURCES.filter((r) => r.kind === "room").map((r) => r.name))
).sort();

export const EXAMPLE_MESSAGES: readonly string[] = [
  "Patil sir is on leave after 11",
  "Lab 2 PCs are down today",
  "Deshmukh sir is also absent",
  "Joshi sir is also absent today",
];

export function toMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

export function getPeriodById(periodId: PeriodId): Period {
  const found = PERIODS.find((p) => p.id === periodId);
  if (!found) {
    throw new Error(`Unknown period: ${periodId}`);
  }
  return found;
}

export function formatPeriodRange(periodId: PeriodId): string {
  const p = getPeriodById(periodId);
  return `${p.from}-${p.to}`;
}

export function formatRoomLabel(room: string): string {
  return room.toLowerCase().startsWith("lab") ? room : `Room ${room}`;
}

export function rangesOverlap(
  aFrom: string,
  aTo: string,
  bFrom: string,
  bTo: string
): boolean {
  return toMinutes(aFrom) < toMinutes(bTo) && toMinutes(bFrom) < toMinutes(aTo);
}

export function rangeCoversPeriod(
  from: string,
  to: string,
  periodId: PeriodId
): boolean {
  const p = getPeriodById(periodId);
  return toMinutes(from) <= toMinutes(p.from) && toMinutes(to) >= toMinutes(p.to);
}

export function getRoomType(room: string): RoomType | null {
  return ROOM_TYPES[room] ?? null;
}

export function requiredRoomType(sessionType: "lecture" | "lab"): RoomType {
  return sessionType === "lab" ? "lab" : "classroom";
}

export function isResourceUnavailable(
  disruptions: readonly Disruption[],
  kind: "teacher" | "room",
  name: string,
  periodId: PeriodId
): Disruption | null {
  const period = getPeriodById(periodId);
  for (const d of disruptions) {
    if (
      d.type === kind &&
      d.name.toLowerCase() === name.toLowerCase() &&
      rangesOverlap(d.from, d.to, period.from, period.to)
    ) {
      return d;
    }
  }
  return null;
}

export function getFreeResourceEntry(
  kind: "teacher" | "room",
  name: string
): FreeResource | null {
  return (
    FREE_RESOURCES.find(
      (r) => r.kind === kind && r.name.toLowerCase() === name.toLowerCase()
    ) ?? null
  );
}

export function isListedFreeForPeriod(
  kind: "teacher" | "room",
  name: string,
  periodId: PeriodId
): boolean {
  const entry = getFreeResourceEntry(kind, name);
  if (!entry) return false;
  return rangeCoversPeriod(entry.from, entry.to, periodId);
}

export function createInitialTimetable(): TimetableSlot[] {
  return BASE_TIMETABLE.map((s) => ({
    id: s.id,
    className: s.className,
    subject: s.subject,
    type: s.type,
    periodId: s.periodId,
    teacher: s.teacher,
    room: s.room,
    originalPeriodId: s.periodId,
    originalTeacher: s.teacher,
    originalRoom: s.room,
    previousPeriodId: null,
    previousTeacher: null,
    previousRoom: null,
    status: "unchanged",
    unresolvedReason: null,
    needsApproval: false,
    hasFix: false,
    teacherIsReplacement: false,
    roomIsReplacement: false,
    explanation: null,
    rejectedCandidates: [],
    fixStep: null,
  }));
}

export function cloneTimetable(slots: readonly TimetableSlot[]): TimetableSlot[] {
  return slots.map((s) => ({
    ...s,
    rejectedCandidates: s.rejectedCandidates.map((r) => ({ ...r })),
  }));
}

export function getBaseSlotById(slotId: string): BaseClassSlot | undefined {
  return BASE_TIMETABLE.find((s) => s.id === slotId);
}

export const DEFAULT_SCHEDULE_CONFIG: ScheduleConfig = {
  classes: [...CLASSES],
  freeResources: FREE_RESOURCES.map((r) => ({ ...r })),
  roomTypes: { ...ROOM_TYPES },
  teachers: [...ALL_TEACHERS],
  rooms: [...ALL_ROOMS],
};

export function createSlotFromBase(base: BaseClassSlot): TimetableSlot {
  return {
    id: base.id,
    className: base.className,
    subject: base.subject,
    type: base.type,
    periodId: base.periodId,
    teacher: base.teacher,
    room: base.room,
    originalPeriodId: base.periodId,
    originalTeacher: base.teacher,
    originalRoom: base.room,
    previousPeriodId: null,
    previousTeacher: null,
    previousRoom: null,
    status: "unchanged",
    unresolvedReason: null,
    needsApproval: false,
    hasFix: false,
    teacherIsReplacement: false,
    roomIsReplacement: false,
    explanation: null,
    rejectedCandidates: [],
    fixStep: null,
  };
}

export function inferRoomType(room: string, sessionType?: "lecture" | "lab"): RoomType {
  if (ROOM_TYPES[room]) return ROOM_TYPES[room];
  if (sessionType === "lab" || room.toLowerCase().includes("lab")) return "lab";
  return "classroom";
}

export function deriveScheduleConfig(
  baseSlots: readonly BaseClassSlot[],
  freeResources: readonly FreeResource[] = FREE_RESOURCES,
  explicitClasses?: readonly string[]
): ScheduleConfig {
  const roomTypes: Record<string, RoomType> = {};
  for (const r of freeResources) {
    if (r.kind === "room") {
      roomTypes[r.name] = r.roomType ?? inferRoomType(r.name);
    }
  }
  for (const s of baseSlots) {
    if (!roomTypes[s.room]) {
      roomTypes[s.room] = inferRoomType(s.room, s.type);
    }
  }

  const classSet = new Set<string>(explicitClasses ?? []);
  for (const s of baseSlots) {
    classSet.add(s.className);
  }
  if (classSet.size === 0) {
    classSet.add("SY-A");
    classSet.add("SY-B");
  }

  const teachers = Array.from(
    new Set([
      ...baseSlots.map((s) => s.teacher),
      ...freeResources.filter((r) => r.kind === "teacher").map((r) => r.name),
    ])
  ).sort();

  const rooms = Array.from(
    new Set([
      ...baseSlots.map((s) => s.room),
      ...freeResources.filter((r) => r.kind === "room").map((r) => r.name),
    ])
  ).sort();

  return {
    classes: Array.from(classSet),
    freeResources: freeResources.map((r) => ({ ...r })),
    roomTypes,
    teachers,
    rooms,
  };
}

export function getFreeResourceEntryIn(
  freeResources: readonly FreeResource[],
  kind: "teacher" | "room",
  name: string
): FreeResource | null {
  return (
    freeResources.find(
      (r) => r.kind === kind && r.name.toLowerCase() === name.toLowerCase()
    ) ?? null
  );
}

export function isListedFreeIn(
  freeResources: readonly FreeResource[],
  kind: "teacher" | "room",
  name: string,
  periodId: PeriodId
): boolean {
  const entry = getFreeResourceEntryIn(freeResources, kind, name);
  if (!entry) return false;
  return rangeCoversPeriod(entry.from, entry.to, periodId);
}

export function getRoomTypeIn(
  roomTypes: Readonly<Record<string, RoomType>>,
  room: string
): RoomType | null {
  return roomTypes[room] ?? null;
}

/** Merge/deduplicate disruption entries */
export function mergeDisruptions(
  existing: readonly Disruption[],
  incoming: readonly Disruption[]
): Disruption[] {
  const result: Disruption[] = existing.map((d) => ({ ...d }));
  for (const d of incoming) {
    const duplicate = result.some(
      (e) =>
        e.type === d.type &&
        e.name.toLowerCase() === d.name.toLowerCase() &&
        e.from === d.from &&
        e.to === d.to
    );
    if (!duplicate) {
      result.push({ ...d });
    }
  }
  return result;
}

