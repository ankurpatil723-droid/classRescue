import {
  DEFAULT_SCHEDULE_CONFIG,
  PERIODS,
  cloneTimetable,
  formatPeriodRange,
  formatRoomLabel,
  getFreeResourceEntryIn,
  getRoomTypeIn,
  isListedFreeIn,
  isResourceUnavailable,
  mergeDisruptions,
  requiredRoomType,
} from "./data";
import type {
  AnalysisResult,
  CandidateRejection,
  Disruption,
  EarlierFixUpdate,
  PeriodId,
  ProposedChange,
  ScheduleConfig,
  TimetableSlot,
} from "./types";
import { validateTimetable } from "./validator";

interface CandidateOption {
  slotId: string;
  kind: "same_time" | "move" | "unresolved";
  periodId: PeriodId;
  teacher: string;
  room: string;
  teacherChangedFromCurrent: boolean;
  roomChangedFromCurrent: boolean;
  keptOriginalTeacher: boolean;
  preservesEarlierFix: boolean;
  unresolvedReason?: string;
}

interface ScoreVector {
  fixedCount: number; // maximize
  timeChangeCount: number; // minimize
  earlierFixesPreserved: number; // maximize
  keptOriginalTeacherOnMoves: number; // maximize
  replacementTeacherLoad: number; // minimize
  lexKey: string; // minimize
}

function isBetterScore(a: ScoreVector, b: ScoreVector): boolean {
  if (a.fixedCount !== b.fixedCount) return a.fixedCount > b.fixedCount;
  if (a.timeChangeCount !== b.timeChangeCount) {
    return a.timeChangeCount < b.timeChangeCount;
  }
  if (a.earlierFixesPreserved !== b.earlierFixesPreserved) {
    return a.earlierFixesPreserved > b.earlierFixesPreserved;
  }
  if (a.keptOriginalTeacherOnMoves !== b.keptOriginalTeacherOnMoves) {
    return a.keptOriginalTeacherOnMoves > b.keptOriginalTeacherOnMoves;
  }
  if (a.replacementTeacherLoad !== b.replacementTeacherLoad) {
    return a.replacementTeacherLoad < b.replacementTeacherLoad;
  }
  return a.lexKey < b.lexKey;
}

function buildTeacherRejectionList(
  chosenTeacher: string | null,
  periodId: PeriodId,
  allDisruptions: readonly Disruption[],
  fullSchedule: readonly TimetableSlot[],
  currentSlotId: string,
  config: ScheduleConfig
): CandidateRejection[] {
  const rejections: CandidateRejection[] = [];
  const otherSlotsAtPeriod = fullSchedule.filter(
    (s) => s.id !== currentSlotId && s.status !== "unresolved" && s.periodId === periodId
  );

  for (const teacher of config.teachers) {
    if (chosenTeacher && teacher === chosenTeacher) continue;

    const unavail = isResourceUnavailable(
      allDisruptions,
      "teacher",
      teacher,
      periodId
    );
    const busy = otherSlotsAtPeriod.find((s) => s.teacher === teacher);
    const freeEntry = getFreeResourceEntryIn(config.freeResources, "teacher", teacher);
    const listedFree = isListedFreeIn(config.freeResources, "teacher", teacher, periodId);

    if (busy) {
      rejections.push({
        kind: "teacher",
        name: teacher,
        reason: `teaching ${busy.className} ${busy.subject}`,
      });
    } else if (unavail) {
      rejections.push({
        kind: "teacher",
        name: teacher,
        reason: `unavailable ${unavail.from}-${unavail.to}`,
      });
    } else if (!listedFree) {
      rejections.push({
        kind: "teacher",
        name: teacher,
        reason: freeEntry
          ? `only free ${freeEntry.from}-${freeEntry.to}`
          : "not listed as free",
      });
    } else if (chosenTeacher) {
      const otherCount = fullSchedule.filter(
        (s) => s.id !== currentSlotId && s.status !== "unresolved" && s.teacher === teacher
      ).length;
      if (otherCount > 0) {
        const sample = fullSchedule.find(
          (s) => s.id !== currentSlotId && s.status !== "unresolved" && s.teacher === teacher
        );
        rejections.push({
          kind: "teacher",
          name: teacher,
          reason: sample
            ? `has ${otherCount} other class today (${sample.className} ${sample.subject} ${sample.periodId})`
            : `has ${otherCount} other class today`,
        });
      }
    }
  }

  return rejections;
}

function buildRoomRejectionList(
  chosenRoom: string | null,
  slot: TimetableSlot,
  periodId: PeriodId,
  allDisruptions: readonly Disruption[],
  fullSchedule: readonly TimetableSlot[],
  config: ScheduleConfig
): CandidateRejection[] {
  const rejections: CandidateRejection[] = [];
  const needed = requiredRoomType(slot.type);
  const otherSlotsAtPeriod = fullSchedule.filter(
    (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === periodId
  );

  for (const room of config.rooms) {
    if (chosenRoom && room === chosenRoom) continue;
    const roomType = getRoomTypeIn(config.roomTypes, room);
    const unavail = isResourceUnavailable(allDisruptions, "room", room, periodId);
    const busy = otherSlotsAtPeriod.find((s) => s.room === room);
    const freeEntry = getFreeResourceEntryIn(config.freeResources, "room", room);
    const listedFree = isListedFreeIn(config.freeResources, "room", room, periodId);

    if (roomType !== needed) {
      rejections.push({
        kind: "room",
        name: formatRoomLabel(room),
        reason: `${roomType ?? "unknown"}, needs a ${needed}`,
      });
    } else if (unavail) {
      rejections.push({
        kind: "room",
        name: formatRoomLabel(room),
        reason: `unavailable ${unavail.from}-${unavail.to}`,
      });
    } else if (busy) {
      rejections.push({
        kind: "room",
        name: formatRoomLabel(room),
        reason: `booked by ${busy.className} ${busy.subject}`,
      });
    } else if (!listedFree) {
      rejections.push({
        kind: "room",
        name: formatRoomLabel(room),
        reason: freeEntry
          ? `only free ${freeEntry.from}-${freeEntry.to}`
          : "not listed as free",
      });
    }
  }

  return rejections;
}

function buildUnresolvedReason(
  slot: TimetableSlot,
  allDisruptions: readonly Disruption[],
  finalSchedule: readonly TimetableSlot[],
  config: ScheduleConfig
): string {
  const periodId = slot.originalPeriodId;
  const pRange = formatPeriodRange(periodId);
  const needed = requiredRoomType(slot.type);
  const teacherUnavail = isResourceUnavailable(
    allDisruptions,
    "teacher",
    slot.teacher,
    periodId
  );
  const origTeacherUnavail = isResourceUnavailable(
    allDisruptions,
    "teacher",
    slot.originalTeacher,
    periodId
  );
  const roomUnavail = isResourceUnavailable(
    allDisruptions,
    "room",
    slot.room,
    periodId
  );

  const reasons: string[] = [];

  if (teacherUnavail || origTeacherUnavail) {
    const freeTeachersAtP = config.freeResources.filter(
      (r) =>
        r.kind === "teacher" &&
        isListedFreeIn(config.freeResources, "teacher", r.name, periodId) &&
        !isResourceUnavailable(allDisruptions, "teacher", r.name, periodId) &&
        !finalSchedule.some(
          (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === periodId && s.teacher === r.name
        )
    );
    if (freeTeachersAtP.length === 0) {
      reasons.push(`no free teacher available during ${pRange}`);
    }
  }

  if (roomUnavail) {
    const freeRoomsAtP = config.freeResources.filter(
      (r) =>
        r.kind === "room" &&
        r.roomType === needed &&
        isListedFreeIn(config.freeResources, "room", r.name, periodId) &&
        !isResourceUnavailable(allDisruptions, "room", r.name, periodId) &&
        !finalSchedule.some(
          (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === periodId && s.room === r.name
        )
    );
    if (freeRoomsAtP.length === 0) {
      reasons.push(`no free ${needed} available during ${pRange}`);
    }
  }

  // Explain why moving to other periods also failed
  const otherPeriodFailures: string[] = [];
  for (const p of PERIODS) {
    if (p.id === periodId) continue;
    const classBusy = finalSchedule.find(
      (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === p.id && s.className === slot.className
    );
    if (classBusy) {
      otherPeriodFailures.push(`${p.id}: ${slot.className} has ${classBusy.subject}`);
      continue;
    }
    const freeRoom = config.freeResources.find(
      (r) =>
        r.kind === "room" &&
        r.roomType === needed &&
        isListedFreeIn(config.freeResources, "room", r.name, p.id) &&
        !isResourceUnavailable(allDisruptions, "room", r.name, p.id) &&
        !finalSchedule.some(
          (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === p.id && s.room === r.name
        )
    );
    if (!freeRoom) {
      otherPeriodFailures.push(`${p.id}: no free ${needed}`);
      continue;
    }
    const freeTeacher = config.freeResources.find(
      (r) =>
        r.kind === "teacher" &&
        isListedFreeIn(config.freeResources, "teacher", r.name, p.id) &&
        !isResourceUnavailable(allDisruptions, "teacher", r.name, p.id) &&
        !finalSchedule.some(
          (s) => s.id !== slot.id && s.status !== "unresolved" && s.periodId === p.id && s.teacher === r.name
        )
    );
    if (!freeTeacher) {
      otherPeriodFailures.push(`${p.id}: no free teacher`);
    }
  }

  const head =
    reasons.length > 0
      ? reasons.join(" and ")
      : `no valid slot available at ${pRange}`;
  if (otherPeriodFailures.length > 0) {
    return `${head}; cannot move (${otherPeriodFailures.join("; ")})`;
  }
  return head;
}

function buildPositiveExplanation(
  slot: TimetableSlot,
  option: CandidateOption,
  finalSchedule: readonly TimetableSlot[],
  config: ScheduleConfig
): string {
  const parts: string[] = [];
  const pRange = formatPeriodRange(option.periodId);

  if (option.kind === "move") {
    const needed = requiredRoomType(slot.type);
    const tFree = getFreeResourceEntryIn(config.freeResources, "teacher", option.teacher);
    const rFree = getFreeResourceEntryIn(config.freeResources, "room", option.room);
    parts.push(
      `No free ${needed} is available at ${formatPeriodRange(slot.periodId)}.`
    );
    parts.push(
      `Moving to ${option.periodId} (${pRange}) works because ${slot.className} is free` +
      `${rFree ? `, ${formatRoomLabel(option.room)} (${needed}) is free ${rFree.from}-${rFree.to}` : ""}` +
      `${tFree ? `, and ${option.teacher}${option.keptOriginalTeacher ? " (original teacher)" : ""} is free ${tFree.from}-${tFree.to}` : ""}.`
    );
    return parts.join(" ");
  }

  if (option.teacherChangedFromCurrent) {
    const tFree = getFreeResourceEntryIn(config.freeResources, "teacher", option.teacher);
    const otherClasses = finalSchedule.filter(
      (s) =>
        s.id !== slot.id &&
        s.status !== "unresolved" &&
        s.teacher === option.teacher
    );
    const classLoadText =
      otherClasses.length === 0
        ? "has no other class today"
        : `has ${otherClasses.length} other class today (${otherClasses
          .map((c) => `${c.className} ${c.subject} ${c.periodId}`)
          .join(", ")})`;
    parts.push(
      `${option.teacher} is free ${tFree ? `${tFree.from}-${tFree.to}` : pRange}, ${classLoadText}, and is not on leave.`
    );
  }

  if (option.roomChangedFromCurrent) {
    const rFree = getFreeResourceEntryIn(config.freeResources, "room", option.room);
    const rType = getRoomTypeIn(config.roomTypes, option.room);
    parts.push(
      `${formatRoomLabel(option.room)} (${rType ?? "room"}) is free ${rFree ? `${rFree.from}-${rFree.to}` : pRange} and is not booked or unavailable.`
    );
  }

  if (parts.length === 0) {
    return `${option.teacher} and ${formatRoomLabel(option.room)} are available during ${pRange}.`;
  }

  return parts.join(" ");
}

function generateCandidatesForSlot(
  slot: TimetableSlot,
  allDisruptions: readonly Disruption[],
  config: ScheduleConfig
): CandidateOption[] {
  const options: CandidateOption[] = [];
  const needed = requiredRoomType(slot.type);
  const basePeriodId = slot.status === "unresolved" ? slot.originalPeriodId : slot.periodId;
  const baseTeacher = slot.status === "unresolved" ? slot.originalTeacher : slot.teacher;
  const baseRoom = slot.status === "unresolved" ? slot.originalRoom : slot.room;

  // Step A: same time (basePeriodId)
  const teacherUnavail = isResourceUnavailable(
    allDisruptions,
    "teacher",
    baseTeacher,
    basePeriodId
  );
  const roomUnavail = isResourceUnavailable(
    allDisruptions,
    "room",
    baseRoom,
    basePeriodId
  );

  // If teacher is available (and wasn't invalidated), keep teacher.
  // If teacher was unavailable, search ONLY teachers listed free for basePeriodId.
  const teacherCandidatesAtSameTime: string[] = [];
  if (!teacherUnavail) {
    // Also check if an unresolved slot's originalTeacher is available
    teacherCandidatesAtSameTime.push(baseTeacher);
  } else {
    for (const res of config.freeResources) {
      if (res.kind !== "teacher") continue;
      if (!isListedFreeIn(config.freeResources, "teacher", res.name, basePeriodId)) continue;
      if (isResourceUnavailable(allDisruptions, "teacher", res.name, basePeriodId)) {
        continue;
      }
      teacherCandidatesAtSameTime.push(res.name);
    }
  }

  const roomCandidatesAtSameTime: string[] = [];
  if (!roomUnavail && getRoomTypeIn(config.roomTypes, baseRoom) === needed) {
    roomCandidatesAtSameTime.push(baseRoom);
  } else {
    for (const res of config.freeResources) {
      if (res.kind !== "room") continue;
      if (res.roomType !== needed) continue;
      if (!isListedFreeIn(config.freeResources, "room", res.name, basePeriodId)) continue;
      if (isResourceUnavailable(allDisruptions, "room", res.name, basePeriodId)) {
        continue;
      }
      roomCandidatesAtSameTime.push(res.name);
    }
  }

  for (const teacher of teacherCandidatesAtSameTime) {
    for (const room of roomCandidatesAtSameTime) {
      options.push({
        slotId: slot.id,
        kind: "same_time",
        periodId: basePeriodId,
        teacher,
        room,
        teacherChangedFromCurrent: teacher !== slot.teacher,
        roomChangedFromCurrent: room !== slot.room,
        keptOriginalTeacher: teacher === slot.originalTeacher,
        preservesEarlierFix:
          slot.hasFix &&
          periodIdMatches(basePeriodId, slot.periodId) &&
          teacher === slot.teacher &&
          room === slot.room,
      });
    }
  }

  // Step B: move to another period today where class, a listed-free teacher, and a listed-free suitable room are all free
  for (const targetPeriod of PERIODS) {
    if (targetPeriod.id === basePeriodId) continue;

    const moveTeachers: string[] = [];
    for (const res of config.freeResources) {
      if (res.kind !== "teacher") continue;
      if (!isListedFreeIn(config.freeResources, "teacher", res.name, targetPeriod.id)) continue;
      if (isResourceUnavailable(allDisruptions, "teacher", res.name, targetPeriod.id)) {
        continue;
      }
      moveTeachers.push(res.name);
    }

    const moveRooms: string[] = [];
    for (const res of config.freeResources) {
      if (res.kind !== "room") continue;
      if (res.roomType !== needed) continue;
      if (!isListedFreeIn(config.freeResources, "room", res.name, targetPeriod.id)) continue;
      if (isResourceUnavailable(allDisruptions, "room", res.name, targetPeriod.id)) {
        continue;
      }
      moveRooms.push(res.name);
    }

    for (const teacher of moveTeachers) {
      for (const room of moveRooms) {
        options.push({
          slotId: slot.id,
          kind: "move",
          periodId: targetPeriod.id,
          teacher,
          room,
          teacherChangedFromCurrent: teacher !== slot.teacher,
          roomChangedFromCurrent: room !== slot.room,
          keptOriginalTeacher: teacher === slot.originalTeacher,
          preservesEarlierFix: false,
        });
      }
    }
  }

  // Step C: always allow unresolved fallback
  options.push({
    slotId: slot.id,
    kind: "unresolved",
    periodId: slot.originalPeriodId,
    teacher: slot.originalTeacher,
    room: slot.originalRoom,
    teacherChangedFromCurrent: false,
    roomChangedFromCurrent: false,
    keptOriginalTeacher: true,
    preservesEarlierFix: false,
  });

  return options;
}

function periodIdMatches(a: PeriodId, b: PeriodId): boolean {
  return a === b;
}

/**
 * Pure deterministic scheduling engine.
 * Always starts from the CURRENT updated timetable, never from the original.
 * Uses exhaustive backtracking over affected & unresolved slots.
 */
export function runSchedulingEngine(
  currentTimetable: readonly TimetableSlot[],
  previousDisruptions: readonly Disruption[],
  incomingDisruptions: readonly Disruption[],
  nextStepNumber: number,
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): AnalysisResult {
  const startTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  const allDisruptions = mergeDisruptions(
    previousDisruptions,
    incomingDisruptions
  );

  // Step 1 & 2: Identify affected slots, invalidated earlier fixes, and unresolved slots to retry
  const affectedSet = new Set<string>();
  const retriedUnresolvedIds: string[] = [];
  const earlierFixUpdates: EarlierFixUpdate[] = [];
  const slotReasonMap = new Map<string, string>();

  for (const slot of currentTimetable) {
    if (slot.status === "unresolved") {
      affectedSet.add(slot.id);
      retriedUnresolvedIds.push(slot.id);
      slotReasonMap.set(slot.id, "Previously unresolved — retrying");
      continue;
    }

    const tHit = isResourceUnavailable(
      allDisruptions,
      "teacher",
      slot.teacher,
      slot.periodId
    );
    const rHit = isResourceUnavailable(
      allDisruptions,
      "room",
      slot.room,
      slot.periodId
    );

    const reasons: string[] = [];
    if (tHit) {
      reasons.push(`teacher ${slot.teacher} is unavailable ${tHit.from}-${tHit.to}`);
    }
    if (rHit) {
      reasons.push(
        `room ${formatRoomLabel(slot.room)} is unavailable ${rHit.from}-${rHit.to}`
      );
    }

    if (slot.hasFix) {
      const label = `${slot.className} ${slot.subject} (${slot.periodId})`;
      if (reasons.length > 0) {
        earlierFixUpdates.push({
          slotId: slot.id,
          label,
          valid: false,
          reason: reasons.join(" and "),
        });
      } else {
        earlierFixUpdates.push({
          slotId: slot.id,
          label,
          valid: true,
          reason: `${slot.teacher} and ${formatRoomLabel(slot.room)} remain available during ${formatPeriodRange(slot.periodId)}.`,
        });
      }
    }

    if (reasons.length > 0) {
      affectedSet.add(slot.id);
      slotReasonMap.set(slot.id, reasons.join(" and "));
    }
  }

  let earlierFixesStatus: AnalysisResult["earlierFixesStatus"] = "none";
  if (earlierFixUpdates.length > 0) {
    earlierFixesStatus = earlierFixUpdates.some((u) => !u.valid)
      ? "invalidated"
      : "all_valid";
  }

  const targetSlots = currentTimetable
    .filter((s) => affectedSet.has(s.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  const fixedSlots = currentTimetable.filter((s) => !affectedSet.has(s.id));

  // Pre-build occupancy lookup from fixed (unaffected, active) slots
  const baseTeacherOcc = new Set<string>();
  const baseRoomOcc = new Set<string>();
  const baseClassOcc = new Set<string>();
  for (const s of fixedSlots) {
    if (s.status === "unresolved") continue;
    baseTeacherOcc.add(`${s.periodId}::${s.teacher}`);
    baseRoomOcc.add(`${s.periodId}::${s.room}`);
    baseClassOcc.add(`${s.periodId}::${s.className}`);
  }

  // Generate candidate options per target slot
  const candidatesBySlot = targetSlots.map((slot) =>
    generateCandidatesForSlot(slot, allDisruptions, config)
  );

  // Backtracking search across all combinations of target slot assignments
  let bestScore: ScoreVector | null = null;
  let bestAssignment: CandidateOption[] = [];

  const chosen: CandidateOption[] = new Array(targetSlots.length);

  function evaluate(): void {
    let fixedCount = 0;
    let timeChangeCount = 0;
    let earlierFixesPreserved = 0;
    let keptOriginalTeacherOnMoves = 0;

    // Count total classes per teacher across the full proposed schedule
    const teacherDayLoad = new Map<string, number>();
    for (const s of fixedSlots) {
      if (s.status === "unresolved") continue;
      teacherDayLoad.set(s.teacher, (teacherDayLoad.get(s.teacher) ?? 0) + 1);
    }
    for (const opt of chosen) {
      if (opt.kind === "unresolved") continue;
      teacherDayLoad.set(opt.teacher, (teacherDayLoad.get(opt.teacher) ?? 0) + 1);
    }

    let replacementTeacherLoad = 0;
    const keyParts: string[] = [];

    for (let i = 0; i < chosen.length; i++) {
      const opt = chosen[i]!;
      const slot = targetSlots[i]!;
      if (opt.kind !== "unresolved") {
        fixedCount++;
        if (opt.kind === "move") {
          timeChangeCount++;
          if (opt.keptOriginalTeacher) {
            keptOriginalTeacherOnMoves++;
          }
        }
        if (opt.preservesEarlierFix) {
          earlierFixesPreserved++;
        }
        if (opt.teacher !== slot.originalTeacher) {
          replacementTeacherLoad += teacherDayLoad.get(opt.teacher) ?? 0;
        }
      }
      keyParts.push(`${slot.id}:${opt.kind}:${opt.periodId}:${opt.teacher}:${opt.room}`);
    }

    const score: ScoreVector = {
      fixedCount,
      timeChangeCount,
      earlierFixesPreserved,
      keptOriginalTeacherOnMoves,
      replacementTeacherLoad,
      lexKey: keyParts.join("|"),
    };

    if (!bestScore || isBetterScore(score, bestScore)) {
      bestScore = score;
      bestAssignment = chosen.slice();
    }
  }

  function backtrack(idx: number): void {
    if (idx === targetSlots.length) {
      evaluate();
      return;
    }

    const slot = targetSlots[idx]!;
    const options = candidatesBySlot[idx]!;

    for (const opt of options) {
      if (opt.kind === "unresolved") {
        chosen[idx] = opt;
        backtrack(idx + 1);
        continue;
      }

      const tKey = `${opt.periodId}::${opt.teacher}`;
      const rKey = `${opt.periodId}::${opt.room}`;
      const cKey = `${opt.periodId}::${slot.className}`;

      if (
        baseTeacherOcc.has(tKey) ||
        baseRoomOcc.has(rKey) ||
        baseClassOcc.has(cKey)
      ) {
        continue;
      }

      baseTeacherOcc.add(tKey);
      baseRoomOcc.add(rKey);
      baseClassOcc.add(cKey);
      chosen[idx] = opt;

      backtrack(idx + 1);

      baseTeacherOcc.delete(tKey);
      baseRoomOcc.delete(rKey);
      baseClassOcc.delete(cKey);
    }
  }

  if (targetSlots.length > 0) {
    backtrack(0);
  }

  // Construct proposed timetable
  const assignmentBySlotId = new Map<string, CandidateOption>();
  for (let i = 0; i < targetSlots.length; i++) {
    const slot = targetSlots[i]!;
    const opt = bestAssignment[i]!;
    assignmentBySlotId.set(slot.id, opt);
  }

  // First pass: apply periods, teachers, rooms, statuses
  const proposedTimetable = cloneTimetable(currentTimetable);
  for (const slot of proposedTimetable) {
    const opt = assignmentBySlotId.get(slot.id);
    if (!opt) continue;

    if (opt.kind === "unresolved") {
      slot.previousPeriodId = slot.periodId;
      slot.previousTeacher = slot.teacher;
      slot.previousRoom = slot.room;
      slot.periodId = slot.originalPeriodId;
      slot.teacher = slot.originalTeacher;
      slot.room = slot.originalRoom;
      slot.status = "unresolved";
      slot.needsApproval = false;
      slot.hasFix = false;
      slot.teacherIsReplacement = false;
      slot.roomIsReplacement = false;
      slot.fixStep = nextStepNumber;
    } else if (opt.kind === "move") {
      slot.previousPeriodId = slot.periodId;
      slot.previousTeacher = slot.teacher;
      slot.previousRoom = slot.room;
      slot.periodId = opt.periodId;
      slot.teacher = opt.teacher;
      slot.room = opt.room;
      slot.status = "moved";
      slot.unresolvedReason = null;
      slot.needsApproval = true;
      slot.hasFix = true;
      slot.teacherIsReplacement = opt.teacher !== slot.originalTeacher;
      slot.roomIsReplacement = opt.room !== slot.originalRoom;
      slot.fixStep = nextStepNumber;
    } else {
      // same_time
      slot.previousPeriodId = slot.periodId;
      slot.previousTeacher = slot.teacher;
      slot.previousRoom = slot.room;
      slot.periodId = opt.periodId;
      slot.teacher = opt.teacher;
      slot.room = opt.room;
      slot.status =
        slot.periodId !== slot.originalPeriodId ? "moved" : "changed";
      slot.unresolvedReason = null;
      slot.needsApproval = slot.periodId !== slot.originalPeriodId;
      slot.hasFix = true;
      slot.teacherIsReplacement = opt.teacher !== slot.originalTeacher;
      slot.roomIsReplacement = opt.room !== slot.originalRoom;
      slot.fixStep = nextStepNumber;
    }
  }

  // Second pass: build detailed explanations and rejected candidate lists
  const changes: ProposedChange[] = [];
  const affectedDescriptions: string[] = [];

  for (const prevSlot of currentTimetable) {
    const nextSlot = proposedTimetable.find((s) => s.id === prevSlot.id)!;
    const opt = assignmentBySlotId.get(prevSlot.id);
    if (!opt) continue;

    const triggerReason = slotReasonMap.get(prevSlot.id) ?? "Affected";
    affectedDescriptions.push(
      `${prevSlot.className} ${prevSlot.subject} (${prevSlot.periodId}, ${formatPeriodRange(prevSlot.periodId)}): ${triggerReason}`
    );

    const rejected: CandidateRejection[] = [];

    if (opt.kind === "unresolved") {
      const reason = buildUnresolvedReason(
        prevSlot,
        allDisruptions,
        proposedTimetable,
        config
      );
      nextSlot.unresolvedReason = reason;
      nextSlot.explanation = reason;

      rejected.push(
        ...buildTeacherRejectionList(
          null,
          prevSlot.originalPeriodId,
          allDisruptions,
          proposedTimetable,
          prevSlot.id,
          config
        )
      );
      const roomUnavail = isResourceUnavailable(
        allDisruptions,
        "room",
        prevSlot.originalRoom,
        prevSlot.originalPeriodId
      );
      if (roomUnavail) {
        rejected.push(
          ...buildRoomRejectionList(
            null,
            prevSlot,
            prevSlot.originalPeriodId,
            allDisruptions,
            proposedTimetable,
            config
          )
        );
      }
      nextSlot.rejectedCandidates = rejected;

      const earlierUpdate = earlierFixUpdates.find(
        (u) => u.slotId === prevSlot.id && !u.valid
      );
      if (earlierUpdate) {
        earlierUpdate.repairedDescription = "Cannot be fixed with available resources.";
      }

      changes.push({
        slotId: prevSlot.id,
        className: prevSlot.className,
        subject: prevSlot.subject,
        type: prevSlot.type,
        action: "unresolved",
        previousPeriodId: prevSlot.periodId,
        previousTeacher: prevSlot.teacher,
        previousRoom: prevSlot.room,
        originalPeriodId: prevSlot.originalPeriodId,
        originalTeacher: prevSlot.originalTeacher,
        originalRoom: prevSlot.originalRoom,
        nextPeriodId: nextSlot.periodId,
        nextTeacher: nextSlot.teacher,
        nextRoom: nextSlot.room,
        needsApproval: false,
        reason,
        unresolvedReason: reason,
        rejectedCandidates: rejected,
        wasEarlierFix: prevSlot.hasFix,
        wasRetriedUnresolved: prevSlot.status === "unresolved",
      });
    } else if (opt.kind === "move") {
      const reason = buildPositiveExplanation(prevSlot, opt, proposedTimetable, config);
      nextSlot.explanation = reason;

      rejected.push(
        ...buildRoomRejectionList(
          null,
          prevSlot,
          prevSlot.periodId,
          allDisruptions,
          proposedTimetable,
          config
        )
      );
      nextSlot.rejectedCandidates = rejected;

      const earlierUpdate = earlierFixUpdates.find(
        (u) => u.slotId === prevSlot.id && !u.valid
      );
      if (earlierUpdate) {
        earlierUpdate.repairedDescription = `Moved to ${opt.periodId} (${formatPeriodRange(opt.periodId)}) in ${formatRoomLabel(opt.room)} with ${opt.teacher}.`;
      }

      changes.push({
        slotId: prevSlot.id,
        className: prevSlot.className,
        subject: prevSlot.subject,
        type: prevSlot.type,
        action: "move",
        previousPeriodId: prevSlot.periodId,
        previousTeacher: prevSlot.teacher,
        previousRoom: prevSlot.room,
        originalPeriodId: prevSlot.originalPeriodId,
        originalTeacher: prevSlot.originalTeacher,
        originalRoom: prevSlot.originalRoom,
        nextPeriodId: opt.periodId,
        nextTeacher: opt.teacher,
        nextRoom: opt.room,
        needsApproval: true,
        reason,
        unresolvedReason: null,
        rejectedCandidates: rejected,
        wasEarlierFix: prevSlot.hasFix,
        wasRetriedUnresolved: prevSlot.status === "unresolved",
      });
    } else {
      const reason = buildPositiveExplanation(prevSlot, opt, proposedTimetable, config);
      nextSlot.explanation = reason;

      if (opt.teacherChangedFromCurrent || prevSlot.status === "unresolved") {
        rejected.push(
          ...buildTeacherRejectionList(
            opt.teacher,
            opt.periodId,
            allDisruptions,
            proposedTimetable,
            prevSlot.id,
            config
          )
        );
      }
      if (opt.roomChangedFromCurrent) {
        rejected.push(
          ...buildRoomRejectionList(
            opt.room,
            prevSlot,
            opt.periodId,
            allDisruptions,
            proposedTimetable,
            config
          )
        );
      }
      nextSlot.rejectedCandidates = rejected;

      const action: ProposedChange["action"] =
        opt.teacherChangedFromCurrent && opt.roomChangedFromCurrent
          ? "replace_both"
          : opt.roomChangedFromCurrent
            ? "replace_room"
            : "replace_teacher";

      const earlierUpdate = earlierFixUpdates.find(
        (u) => u.slotId === prevSlot.id && !u.valid
      );
      if (earlierUpdate) {
        earlierUpdate.repairedDescription = `${opt.teacher} replaces ${prevSlot.teacher} in ${formatRoomLabel(opt.room)}.`;
      }

      changes.push({
        slotId: prevSlot.id,
        className: prevSlot.className,
        subject: prevSlot.subject,
        type: prevSlot.type,
        action,
        previousPeriodId: prevSlot.periodId,
        previousTeacher: prevSlot.teacher,
        previousRoom: prevSlot.room,
        originalPeriodId: prevSlot.originalPeriodId,
        originalTeacher: prevSlot.originalTeacher,
        originalRoom: prevSlot.originalRoom,
        nextPeriodId: opt.periodId,
        nextTeacher: opt.teacher,
        nextRoom: opt.room,
        needsApproval: false,
        reason,
        unresolvedReason: null,
        rejectedCandidates: rejected,
        wasEarlierFix: prevSlot.hasFix,
        wasRetriedUnresolved: prevSlot.status === "unresolved",
      });
    }
  }

  // Independent clash validator on the full proposed timetable
  const validation = validateTimetable(proposedTimetable, allDisruptions, config);

  const endTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    disruptionsAdded: [...incomingDisruptions],
    allDisruptions,
    affectedSlotIds: targetSlots.map((s) => s.id),
    affectedDescriptions,
    proposedTimetable,
    changes,
    earlierFixesStatus,
    earlierFixUpdates,
    retriedUnresolvedIds,
    validation,
    requiresApproval: changes.some((c) => c.needsApproval),
    hasAnyActionableChange: changes.length > 0,
    computeMs: Math.round((endTime - startTime) * 100) / 100,
    subjectSuitabilityNote: "Subject suitability: coordinator to confirm",
  };
}

