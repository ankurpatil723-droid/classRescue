import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Plus,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  BASE_TIMETABLE,
  FREE_RESOURCES,
  PERIODS,
  formatPeriodRange,
  formatRoomLabel,
  inferRoomType,
} from "@/lib/data";
import type {
  BaseClassSlot,
  FreeResource,
  PeriodId,
  RoomType,
  ScheduleConfig,
  SessionType,
  TimetableSlot,
} from "@/lib/types";
import { Badge, Button } from "./ui/primitives";

interface ManualTimetableModalProps {
  open: boolean;
  onClose: () => void;
  currentBaseTimetable: readonly TimetableSlot[];
  currentConfig: ScheduleConfig;
  initialPeriodId?: PeriodId;
  initialClassName?: string;
  onSaveTimetable: (
    slots: BaseClassSlot[],
    freeResources: FreeResource[],
    classes: string[]
  ) => void;
}

export function ManualTimetableModal({
  open,
  onClose,
  currentBaseTimetable,
  currentConfig,
  initialPeriodId,
  initialClassName,
  onSaveTimetable,
}: ManualTimetableModalProps) {
  const [draftSlots, setDraftSlots] = useState<BaseClassSlot[]>([]);
  const [draftFreeResources, setDraftFreeResources] = useState<FreeResource[]>([]);
  const [classes, setClasses] = useState<string[]>(["SY-A", "SY-B"]);

  // Add lecture form state
  const [periodId, setPeriodId] = useState<PeriodId>("P1");
  const [className, setClassName] = useState("SY-A");
  const [subject, setSubject] = useState("");
  const [sessionType, setSessionType] = useState<SessionType>("lecture");
  const [teacher, setTeacher] = useState("");
  const [room, setRoom] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Add custom free resource state
  const [showFreeEditor, setShowFreeEditor] = useState(false);
  const [resKind, setResKind] = useState<"teacher" | "room">("teacher");
  const [resName, setResName] = useState("");
  const [resRoomType, setResRoomType] = useState<RoomType>("classroom");
  const [resFrom, setResFrom] = useState("10:00");
  const [resTo, setResTo] = useState("13:00");
  const [resError, setResError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraftSlots(
      currentBaseTimetable.map((s) => ({
        id: s.id,
        periodId: s.originalPeriodId,
        className: s.className,
        subject: s.subject,
        type: s.type,
        teacher: s.originalTeacher,
        room: s.originalRoom,
      }))
    );
    setDraftFreeResources(currentConfig.freeResources.map((r) => ({ ...r })));
    setClasses(
      currentConfig.classes.length > 0
        ? [...currentConfig.classes]
        : ["SY-A", "SY-B"]
    );
    setPeriodId(initialPeriodId ?? "P1");
    setClassName(initialClassName ?? currentConfig.classes[0] ?? "SY-A");
    setSubject("");
    setSessionType("lecture");
    setTeacher("");
    setRoom("");
    setFormError(null);
    setResError(null);
    setShowFreeEditor(false);
  }, [open, currentBaseTimetable, currentConfig, initialPeriodId, initialClassName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const teacherSuggestions = Array.from(
    new Set([
      ...currentConfig.teachers,
      ...draftSlots.map((s) => s.teacher),
      ...draftFreeResources.filter((r) => r.kind === "teacher").map((r) => r.name),
    ])
  ).sort();

  const roomSuggestions = Array.from(
    new Set([
      ...currentConfig.rooms,
      ...draftSlots.map((s) => s.room),
      ...draftFreeResources.filter((r) => r.kind === "room").map((r) => r.name),
    ])
  ).sort();

  function handleStartBlank() {
    setDraftSlots([]);
    setFormError(null);
  }

  function handleLoadDefault() {
    setDraftSlots(BASE_TIMETABLE.map((s) => ({ ...s })));
    setDraftFreeResources(FREE_RESOURCES.map((r) => ({ ...r })));
    setClasses(["SY-A", "SY-B"]);
    setFormError(null);
  }

  function handleAddLecture(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const cleanClass = className.trim();
    const cleanSubject = subject.trim();
    const cleanTeacher = teacher.trim();
    const cleanRoom = room.trim();

    if (!cleanClass) {
      setFormError("Please enter or select a class (e.g. SY-A).");
      return;
    }
    if (!cleanSubject) {
      setFormError("Please enter the subject name (e.g. DSA).");
      return;
    }
    if (!cleanTeacher) {
      setFormError("Please enter the teacher name.");
      return;
    }
    if (!cleanRoom) {
      setFormError("Please enter the room or lab name (e.g. 301 or Lab 2).");
      return;
    }

    // Immediate clash check before adding
    const classClash = draftSlots.find(
      (s) =>
        s.periodId === periodId &&
        s.className.toLowerCase() === cleanClass.toLowerCase()
    );
    if (classClash) {
      setFormError(
        `${cleanClass} already has ${classClash.subject} in ${periodId}. Delete it first or pick another period.`
      );
      return;
    }

    const teacherClash = draftSlots.find(
      (s) =>
        s.periodId === periodId &&
        s.teacher.toLowerCase() === cleanTeacher.toLowerCase()
    );
    if (teacherClash) {
      setFormError(
        `${cleanTeacher} is already teaching ${teacherClash.className} ${teacherClash.subject} in ${periodId}.`
      );
      return;
    }

    const roomClash = draftSlots.find(
      (s) =>
        s.periodId === periodId &&
        s.room.toLowerCase() === cleanRoom.toLowerCase()
    );
    if (roomClash) {
      setFormError(
        `${formatRoomLabel(cleanRoom)} is already booked by ${roomClash.className} ${roomClash.subject} in ${periodId}.`
      );
      return;
    }

    const newSlot: BaseClassSlot = {
      id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      periodId,
      className: cleanClass,
      subject: cleanSubject,
      type: sessionType,
      teacher: cleanTeacher,
      room: cleanRoom,
    };

    setDraftSlots((prev) => [...prev, newSlot]);
    if (!classes.some((c) => c.toLowerCase() === cleanClass.toLowerCase())) {
      setClasses((prev) => [...prev, cleanClass]);
    }
    setSubject("");
    setTeacher("");
    setRoom("");
  }

  function handleRemoveSlot(id: string) {
    setDraftSlots((prev) => prev.filter((s) => s.id !== id));
  }

  function handleAddFreeResource(e: FormEvent) {
    e.preventDefault();
    setResError(null);
    const cleanName = resName.trim();
    if (!cleanName) {
      setResError("Enter a teacher or room name.");
      return;
    }
    if (resFrom >= resTo) {
      setResError("End time must be after start time.");
      return;
    }
    const duplicate = draftFreeResources.some(
      (r) =>
        r.kind === resKind &&
        r.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setResError(`${cleanName} is already in the free resource list.`);
      return;
    }
    const entry: FreeResource =
      resKind === "room"
        ? {
            kind: "room",
            name: cleanName,
            roomType: resRoomType,
            from: resFrom,
            to: resTo,
          }
        : {
            kind: "teacher",
            name: cleanName,
            from: resFrom,
            to: resTo,
          };
    setDraftFreeResources((prev) => [...prev, entry]);
    setResName("");
  }

  function handleRemoveFreeResource(index: number) {
    setDraftFreeResources((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSave() {
    onSaveTimetable(draftSlots, draftFreeResources, classes);
    onClose();
  }

  const allDisplayClasses = Array.from(
    new Set([...classes, ...draftSlots.map((s) => s.className)])
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Get Table and manually build timetable"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
              <Table2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Get Table — Manual Timetable Builder
              </h2>
              <p className="text-xs text-slate-600">
                Start blank or load the default table, then add or remove lectures manually.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close timetable builder"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Quick starter templates */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs font-semibold text-slate-700">
              Choose table starter:
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStartBlank}
              >
                Blank Table
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLoadDefault}
              >
                Load Default Seed Table
              </Button>
              <Button
                type="button"
                variant={showFreeEditor ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowFreeEditor((v) => !v)}
              >
                {showFreeEditor ? "Hide Free Resources" : "Edit Free Resources"} (
                {draftFreeResources.length})
              </Button>
            </div>
          </div>

          {/* Add Lecture Form */}
          <form
            onSubmit={handleAddLecture}
            className="space-y-3 rounded-xl border-2 border-blue-100 bg-blue-50/40 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
              <Plus className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              Add Lecture / Lab Manually
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label
                  htmlFor="manual-period"
                  className="text-xs font-semibold text-slate-700"
                >
                  Period
                </label>
                <select
                  id="manual-period"
                  value={periodId}
                  onChange={(e) => setPeriodId(e.target.value as PeriodId)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  {PERIODS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.from}–{p.to})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="manual-class"
                  className="text-xs font-semibold text-slate-700"
                >
                  Class
                </label>
                <input
                  id="manual-class"
                  list="class-suggestions"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="SY-A, SY-B, TY-A..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                />
                <datalist id="class-suggestions">
                  {allDisplayClasses.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="manual-subject"
                  className="text-xs font-semibold text-slate-700"
                >
                  Subject
                </label>
                <input
                  id="manual-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. DSA, Maths, OS Lab"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="manual-type"
                  className="text-xs font-semibold text-slate-700"
                >
                  Session Type
                </label>
                <select
                  id="manual-type"
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value as SessionType)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <option value="lecture">Lecture (Classroom)</option>
                  <option value="lab">Lab (Laboratory)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="manual-teacher"
                  className="text-xs font-semibold text-slate-700"
                >
                  Teacher
                </label>
                <input
                  id="manual-teacher"
                  list="teacher-suggestions"
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  placeholder="e.g. Patil"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                />
                <datalist id="teacher-suggestions">
                  {teacherSuggestions.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="manual-room"
                  className="text-xs font-semibold text-slate-700"
                >
                  Room / Lab
                </label>
                <input
                  id="manual-room"
                  list="room-suggestions"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder={sessionType === "lab" ? "e.g. Lab 2" : "e.g. 301"}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                />
                <datalist id="room-suggestions">
                  {roomSuggestions.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Lecture to Table
              </Button>
            </div>
          </form>

          {/* Optional Free Resources Editor */}
          {showFreeEditor && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Free Resources for Automatic Replacements
                </h3>
                <p className="text-xs text-slate-600">
                  ClassRescue only uses teachers and rooms listed here when fixing disruptions.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {draftFreeResources.map((r, i) => (
                  <span
                    key={`${r.kind}-${r.name}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                  >
                    <Badge variant={r.kind === "teacher" ? "primary" : "default"}>
                      {r.kind === "room"
                        ? r.roomType ?? inferRoomType(r.name)
                        : "teacher"}
                    </Badge>
                    <span className="font-semibold">
                      {r.kind === "room" ? formatRoomLabel(r.name) : r.name}
                    </span>
                    <span className="text-slate-500">
                      {r.from}–{r.to}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFreeResource(i)}
                      aria-label={`Remove free resource ${r.name}`}
                      className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleAddFreeResource}
                className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-3"
              >
                <select
                  value={resKind}
                  onChange={(e) =>
                    setResKind(e.target.value as "teacher" | "room")
                  }
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
                >
                  <option value="teacher">Teacher</option>
                  <option value="room">Room</option>
                </select>
                <input
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder={resKind === "room" ? "304 or Lab 3" : "Teacher name"}
                  className="h-9 w-36 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                />
                {resKind === "room" && (
                  <select
                    value={resRoomType}
                    onChange={(e) => setResRoomType(e.target.value as RoomType)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value="classroom">Classroom</option>
                    <option value="lab">Lab</option>
                  </select>
                )}
                <select
                  value={resFrom}
                  onChange={(e) => setResFrom(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="10:00">10:00</option>
                  <option value="11:00">11:00</option>
                  <option value="12:00">12:00</option>
                </select>
                <span className="pb-2 text-xs text-slate-500">to</span>
                <select
                  value={resTo}
                  onChange={(e) => setResTo(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="11:00">11:00</option>
                  <option value="12:00">12:00</option>
                  <option value="13:00">13:00</option>
                </select>
                <Button type="submit" size="sm" variant="secondary">
                  Add Free
                </Button>
              </form>
              {resError && (
                <p className="text-xs font-medium text-red-700">{resError}</p>
              )}
            </div>
          )}

          {/* Live Table Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Draft Table Preview ({draftSlots.length} lectures)
              </h3>
            </div>

            {draftSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Table is empty. Use the form above to add lectures manually.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Period</th>
                      <th className="px-3 py-2.5">Class</th>
                      <th className="px-3 py-2.5">Subject</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Teacher</th>
                      <th className="px-3 py-2.5">Room</th>
                      <th className="px-3 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {[...draftSlots]
                      .sort((a, b) =>
                        a.periodId === b.periodId
                          ? a.className.localeCompare(b.className)
                          : a.periodId.localeCompare(b.periodId)
                      )
                      .map((slot) => (
                        <tr key={slot.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-semibold text-[#0F172A]">
                            {slot.periodId}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              ({formatPeriodRange(slot.periodId)})
                            </span>
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-800">
                            {slot.className}
                          </td>
                          <td className="px-3 py-2 font-medium text-[#0F172A]">
                            {slot.subject}
                          </td>
                          <td className="px-3 py-2">
                            {slot.type === "lab" ? (
                              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                                <FlaskConical className="h-3 w-3" />
                                Lab
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                Lecture
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {slot.teacher}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {formatRoomLabel(slot.room)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(slot.id)}
                              aria-label={`Remove ${slot.className} ${slot.subject}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="accent" onClick={handleSave}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Save Timetable ({draftSlots.length})
          </Button>
        </div>
      </div>
    </div>
  );
}

