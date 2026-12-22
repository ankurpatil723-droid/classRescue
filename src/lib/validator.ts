import {
  DEFAULT_SCHEDULE_CONFIG,
  formatPeriodRange,
  formatRoomLabel,
  getRoomTypeIn,
  isListedFreeIn,
  isResourceUnavailable,
  requiredRoomType,
} from "./data";
import type {
  Disruption,
  ScheduleConfig,
  TimetableSlot,
  ValidationCheck,
  ValidationResult,
} from "./types";

/**
 * Independent clash validator.
 * Runs completely separately from the scheduling engine on the full proposed
 * timetable before showing Apply, and again after applying.
 */
export function validateTimetable(
  timetable: readonly TimetableSlot[],
  disruptions: readonly Disruption[],
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): ValidationResult {
  const activeSlots = timetable.filter((s) => s.status !== "unresolved");

  // 1. No teacher has two classes in one period
  const teacherConflicts: string[] = [];
  const teacherMap = new Map<string, TimetableSlot[]>();
  for (const slot of activeSlots) {
    const key = `${slot.periodId}::${slot.teacher.toLowerCase()}`;
    const list = teacherMap.get(key) ?? [];
    list.push(slot);
    teacherMap.set(key, list);
  }
  for (const slots of teacherMap.values()) {
    if (slots.length > 1) {
      const first = slots[0]!;
      const names = slots.map((s) => `${s.className} ${s.subject}`).join(" and ");
      teacherConflicts.push(
        `${first.teacher} is double-booked in ${first.periodId} (${formatPeriodRange(first.periodId)}): ${names}`
      );
    }
  }

  // 2. No class has two lectures/sessions in one period
  const classConflicts: string[] = [];
  const classMap = new Map<string, TimetableSlot[]>();
  for (const slot of activeSlots) {
    const key = `${slot.periodId}::${slot.className}`;
    const list = classMap.get(key) ?? [];
    list.push(slot);
    classMap.set(key, list);
  }
  for (const slots of classMap.values()) {
    if (slots.length > 1) {
      const first = slots[0]!;
      const names = slots.map((s) => s.subject).join(" and ");
      classConflicts.push(
        `${first.className} has two sessions in ${first.periodId} (${formatPeriodRange(first.periodId)}): ${names}`
      );
    }
  }

  // 3. No room has two classes in one period
  const roomConflicts: string[] = [];
  const roomMap = new Map<string, TimetableSlot[]>();
  for (const slot of activeSlots) {
    const key = `${slot.periodId}::${slot.room.toLowerCase()}`;
    const list = roomMap.get(key) ?? [];
    list.push(slot);
    roomMap.set(key, list);
  }
  for (const slots of roomMap.values()) {
    if (slots.length > 1) {
      const first = slots[0]!;
      const names = slots.map((s) => `${s.className} ${s.subject}`).join(" and ");
      roomConflicts.push(
        `${formatRoomLabel(first.room)} is double-booked in ${first.periodId} (${formatPeriodRange(first.periodId)}): ${names}`
      );
    }
  }

  // 4. No active class uses an unavailable teacher or room
  const unavailableConflicts: string[] = [];
  for (const slot of activeSlots) {
    const tHit = isResourceUnavailable(
      disruptions,
      "teacher",
      slot.teacher,
      slot.periodId
    );
    if (tHit) {
      unavailableConflicts.push(
        `${slot.className} ${slot.subject} (${slot.periodId}) uses unavailable teacher ${slot.teacher} (${tHit.from}-${tHit.to})`
      );
    }
    const rHit = isResourceUnavailable(
      disruptions,
      "room",
      slot.room,
      slot.periodId
    );
    if (rHit) {
      unavailableConflicts.push(
        `${slot.className} ${slot.subject} (${slot.periodId}) uses unavailable room ${formatRoomLabel(slot.room)} (${rHit.from}-${rHit.to})`
      );
    }
  }

  // 5. Every lab session is in a lab (and every lecture in a classroom)
  const roomTypeConflicts: string[] = [];
  for (const slot of activeSlots) {
    const needed = requiredRoomType(slot.type);
    const actual = getRoomTypeIn(config.roomTypes, slot.room);
    if (actual !== needed) {
      roomTypeConflicts.push(
        `${slot.className} ${slot.subject} (${slot.type}) is assigned to ${formatRoomLabel(slot.room)} (${actual ?? "unknown"}) instead of a ${needed}`
      );
    }
  }

  // 6. Every replacement was listed as free for that whole period
  const freeResourceConflicts: string[] = [];
  for (const slot of activeSlots) {
    const moved = slot.periodId !== slot.originalPeriodId;
    const teacherChanged = slot.teacher !== slot.originalTeacher;
    const roomChanged = slot.room !== slot.originalRoom;

    if (teacherChanged || moved) {
      if (!isListedFreeIn(config.freeResources, "teacher", slot.teacher, slot.periodId)) {
        freeResourceConflicts.push(
          `${slot.className} ${slot.subject} (${slot.periodId}) uses ${slot.teacher}, who is not listed as free during ${formatPeriodRange(slot.periodId)}`
        );
      }
    }

    if (roomChanged || moved) {
      if (!isListedFreeIn(config.freeResources, "room", slot.room, slot.periodId)) {
        freeResourceConflicts.push(
          `${slot.className} ${slot.subject} (${slot.periodId}) uses ${formatRoomLabel(slot.room)}, which is not listed as free during ${formatPeriodRange(slot.periodId)}`
        );
      }
    }
  }

  const checks: ValidationCheck[] = [
    {
      id: "teacher-clash",
      label: "No teacher double-booked in any period",
      passed: teacherConflicts.length === 0,
      details:
        teacherConflicts.length === 0
          ? "All active teachers have at most one class per period."
          : teacherConflicts.join("; "),
    },
    {
      id: "class-clash",
      label: "No class has two sessions in any period",
      passed: classConflicts.length === 0,
      details:
        classConflicts.length === 0
          ? "Each class has at most one session per period."
          : classConflicts.join("; "),
    },
    {
      id: "room-clash",
      label: "No room double-booked in any period",
      passed: roomConflicts.length === 0,
      details:
        roomConflicts.length === 0
          ? "Every room holds at most one active class per period."
          : roomConflicts.join("; "),
    },
    {
      id: "unavailable-check",
      label: "No active class uses an unavailable teacher or room",
      passed: unavailableConflicts.length === 0,
      details:
        unavailableConflicts.length === 0
          ? "All active classes use available teachers and rooms."
          : unavailableConflicts.join("; "),
    },
    {
      id: "room-type-check",
      label: "Every lab session is in a lab (and lectures in classrooms)",
      passed: roomTypeConflicts.length === 0,
      details:
        roomTypeConflicts.length === 0
          ? "Room types match every active session."
          : roomTypeConflicts.join("; "),
    },
    {
      id: "listed-free-check",
      label: "Every replacement was listed as free",
      passed: freeResourceConflicts.length === 0,
      details:
        freeResourceConflicts.length === 0
          ? "All replacement teachers and rooms come strictly from the free list."
          : freeResourceConflicts.join("; "),
    },
  ];

  const errors = checks.filter((c) => !c.passed).map((c) => c.details);

  return {
    valid: errors.length === 0,
    checks,
    errors,
  };
}

