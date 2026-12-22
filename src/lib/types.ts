export type PeriodId = "P1" | "P2" | "P3";

export type ClassName = string;

export type SessionType = "lecture" | "lab";

export type RoomType = "classroom" | "lab";

export type SlotStatus = "unchanged" | "changed" | "moved" | "unresolved";

export interface Period {
  id: PeriodId;
  label: string;
  from: string; // "HH:MM"
  to: string; // "HH:MM"
}

export interface BaseClassSlot {
  id: string;
  periodId: PeriodId;
  className: ClassName;
  subject: string;
  type: SessionType;
  teacher: string;
  room: string;
}

export interface FreeResource {
  kind: "teacher" | "room";
  name: string;
  roomType?: RoomType;
  from: string; // "HH:MM"
  to: string; // "HH:MM"
}

export interface ScheduleConfig {
  classes: ClassName[];
  freeResources: FreeResource[];
  roomTypes: Record<string, RoomType>;
  teachers: string[];
  rooms: string[];
}

export interface Disruption {
  type: "teacher" | "room";
  name: string;
  from: string; // "HH:MM"
  to: string; // "HH:MM"
}

export interface CandidateRejection {
  kind: "teacher" | "room" | "period";
  name: string;
  reason: string;
}

export interface TimetableSlot {
  id: string;
  className: ClassName;
  subject: string;
  type: SessionType;
  // Current scheduled assignment
  periodId: PeriodId;
  teacher: string;
  room: string;
  // Original (seed) assignment
  originalPeriodId: PeriodId;
  originalTeacher: string;
  originalRoom: string;
  // Previous assignment before the latest change (for struck-through display)
  previousPeriodId: PeriodId | null;
  previousTeacher: string | null;
  previousRoom: string | null;
  // Status & metadata
  status: SlotStatus;
  unresolvedReason: string | null;
  needsApproval: boolean;
  /** True when this slot has an active fix (changed or moved) applied by a disruption */
  hasFix: boolean;
  /** True if teacher was changed from originalTeacher via a free replacement */
  teacherIsReplacement: boolean;
  /** True if room was changed from originalRoom via a free replacement */
  roomIsReplacement: boolean;
  /** Explanation generated from real schedule data */
  explanation: string | null;
  /** Why other candidate teachers/rooms/periods were rejected */
  rejectedCandidates: CandidateRejection[];
  /** Number of the disruption history step that last modified this slot */
  fixStep: number | null;
}

export interface ParsedDisruptionResult {
  status: "ok" | "needs_clarification";
  question: string | null;
  disruptions: Disruption[];
  /** Clickable clarification options generated deterministically */
  options?: string[];
  /** Clarification hint to help combine reply with original message */
  clarificationKind?: "teacher" | "room" | "resource" | "time" | "unknown_name";
  /** Source of the parse */
  source: "ai" | "regex";
  /** Optional non-blocking notice (e.g. AI fallback) */
  fallbackNotice?: string;
}

export interface ValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  details: string;
}

export interface ValidationResult {
  valid: boolean;
  checks: ValidationCheck[];
  errors: string[];
}

export interface EarlierFixUpdate {
  slotId: string;
  label: string;
  valid: boolean;
  reason: string;
  repairedDescription?: string;
}

export interface ProposedChange {
  slotId: string;
  className: ClassName;
  subject: string;
  type: SessionType;
  action: "unchanged" | "replace_teacher" | "replace_room" | "replace_both" | "move" | "unresolved";
  previousPeriodId: PeriodId;
  previousTeacher: string;
  previousRoom: string;
  originalPeriodId: PeriodId;
  originalTeacher: string;
  originalRoom: string;
  nextPeriodId: PeriodId;
  nextTeacher: string;
  nextRoom: string;
  needsApproval: boolean;
  reason: string;
  unresolvedReason: string | null;
  rejectedCandidates: CandidateRejection[];
  wasEarlierFix: boolean;
  wasRetriedUnresolved: boolean;
}

export interface AnalysisResult {
  disruptionsAdded: Disruption[];
  allDisruptions: Disruption[];
  affectedSlotIds: string[];
  affectedDescriptions: string[];
  proposedTimetable: TimetableSlot[];
  changes: ProposedChange[];
  earlierFixesStatus: "none" | "all_valid" | "invalidated";
  earlierFixUpdates: EarlierFixUpdate[];
  retriedUnresolvedIds: string[];
  validation: ValidationResult;
  requiresApproval: boolean;
  hasAnyActionableChange: boolean;
  computeMs: number;
  subjectSuitabilityNote: string;
}

export interface HistoryEntry {
  id: string;
  step: number;
  timestamp: string;
  originalMessage: string;
  disruptions: Disruption[];
  source: "ai" | "regex";
  summary: string;
  affectedCount: number;
  fixedCount: number;
  movedCount: number;
  unresolvedCount: number;
}

export interface StudentNotice {
  slotId: string;
  className: ClassName;
  subject: string;
  status: "changed" | "moved" | "unresolved";
  text: string;
}

export interface PersistedSnapshot {
  timetable: TimetableSlot[];
  disruptions: Disruption[];
  history: HistoryEntry[];
}

export interface AppState {
  baseTimetable: TimetableSlot[];
  scheduleConfig: ScheduleConfig;
  timetable: TimetableSlot[];
  disruptions: Disruption[];
  history: HistoryEntry[];
  undoStack: PersistedSnapshot[];
}

