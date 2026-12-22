import { useEffect } from "react";
import { DoorOpen, UserCheck, X } from "lucide-react";
import {
  formatRoomLabel,
  getRoomTypeIn,
  rangesOverlap,
} from "@/lib/data";
import type { Disruption, ScheduleConfig, TimetableSlot } from "@/lib/types";
import { Badge } from "./ui/primitives";

interface ResourcesDrawerProps {
  open: boolean;
  onClose: () => void;
  disruptions: readonly Disruption[];
  timetable: readonly TimetableSlot[];
  config: ScheduleConfig;
}

export function ResourcesDrawer({
  open,
  onClose,
  disruptions,
  timetable,
  config,
}: ResourcesDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const freeTeachers = config.freeResources.filter((r) => r.kind === "teacher");
  const freeRooms = config.freeResources.filter((r) => r.kind === "room");

  const unavailableTeachers = config.teachers
    .map((name) => ({
      name,
      hits: disruptions.filter(
        (d) =>
          d.type === "teacher" && d.name.toLowerCase() === name.toLowerCase()
      ),
    }))
    .filter((x) => x.hits.length > 0);

  const unavailableRooms = config.rooms
    .map((name) => ({
      name,
      hits: disruptions.filter(
        (d) => d.type === "room" && d.name.toLowerCase() === name.toLowerCase()
      ),
    }))
    .filter((x) => x.hits.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Free teachers, rooms, and unavailable resources"
    >
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Resource Availability
            </h2>
            <p className="text-xs text-slate-600">
              Only listed free windows may be used as replacements.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close resource drawer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Free teachers */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <UserCheck className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              Listed Free Teachers
            </h3>
            <ul className="space-y-2">
              {freeTeachers.map((t) => {
                const hits = disruptions.filter(
                  (d) =>
                    d.type === "teacher" &&
                    d.name.toLowerCase() === t.name.toLowerCase() &&
                    rangesOverlap(d.from, d.to, t.from, t.to)
                );
                const assignedReplacements = timetable.filter(
                  (s) =>
                    s.status !== "unresolved" &&
                    s.teacher === t.name &&
                    s.teacherIsReplacement
                );
                return (
                  <li
                    key={t.name}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0F172A]">{t.name}</p>
                        <p className="text-xs text-slate-600">
                          Free window: {t.from}–{t.to}
                        </p>
                      </div>
                      {hits.length > 0 ? (
                        <Badge variant="destructive">Unavailable</Badge>
                      ) : assignedReplacements.length > 0 ? (
                        <Badge variant="primary">Assigned</Badge>
                      ) : (
                        <Badge variant="success">Available</Badge>
                      )}
                    </div>
                    {hits.length > 0 && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">
                        Reported absent:{" "}
                        {hits.map((h) => `${h.from}–${h.to}`).join(", ")}
                      </p>
                    )}
                    {assignedReplacements.length > 0 && (
                      <p className="mt-1.5 text-xs font-medium text-[#1D4ED8]">
                        Covering:{" "}
                        {assignedReplacements
                          .map((s) => `${s.className} ${s.subject} (${s.periodId})`)
                          .join(", ")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Free rooms */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <DoorOpen className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              Listed Free Rooms
            </h3>
            <ul className="space-y-2">
              {freeRooms.map((r) => {
                const hits = disruptions.filter(
                  (d) =>
                    d.type === "room" &&
                    d.name.toLowerCase() === r.name.toLowerCase() &&
                    rangesOverlap(d.from, d.to, r.from, r.to)
                );
                const assigned = timetable.filter(
                  (s) =>
                    s.status !== "unresolved" &&
                    s.room === r.name &&
                    s.roomIsReplacement
                );
                return (
                  <li
                    key={r.name}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0F172A]">
                          {formatRoomLabel(r.name)}{" "}
                          <span className="text-xs font-medium text-slate-500">
                            ({r.roomType ?? getRoomTypeIn(config.roomTypes, r.name)})
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">
                          Free window: {r.from}–{r.to}
                        </p>
                      </div>
                      {hits.length > 0 ? (
                        <Badge variant="destructive">Unavailable</Badge>
                      ) : assigned.length > 0 ? (
                        <Badge variant="primary">Booked</Badge>
                      ) : (
                        <Badge variant="success">Available</Badge>
                      )}
                    </div>
                    {hits.length > 0 && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">
                        Reported unavailable:{" "}
                        {hits.map((h) => `${h.from}–${h.to}`).join(", ")}
                      </p>
                    )}
                    {assigned.length > 0 && (
                      <p className="mt-1.5 text-xs font-medium text-[#1D4ED8]">
                        Assigned to:{" "}
                        {assigned
                          .map((s) => `${s.className} ${s.subject} (${s.periodId})`)
                          .join(", ")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* All currently unavailable resources */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-red-700">
              Currently Unavailable ({unavailableTeachers.length + unavailableRooms.length})
            </h3>
            {unavailableTeachers.length === 0 && unavailableRooms.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No teachers or rooms marked unavailable.
              </p>
            ) : (
              <ul className="space-y-2">
                {unavailableTeachers.map((item) => (
                  <li
                    key={`t-${item.name}`}
                    className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm"
                  >
                    <span className="font-semibold text-red-900">
                      {item.name} (teacher)
                    </span>
                    <span className="text-xs font-medium text-red-700">
                      {item.hits.map((h) => `${h.from}–${h.to}`).join(", ")}
                    </span>
                  </li>
                ))}
                {unavailableRooms.map((item) => (
                  <li
                    key={`r-${item.name}`}
                    className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm"
                  >
                    <span className="font-semibold text-red-900">
                      {formatRoomLabel(item.name)} (room)
                    </span>
                    <span className="text-xs font-medium text-red-700">
                      {item.hits.map((h) => `${h.from}–${h.to}`).join(", ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <strong>Strict rule:</strong> Any teacher or room not listed above
            (e.g., Room 301 at 11:00) is never treated as free, even if the grid
            appears empty.
          </p>
        </div>
      </aside>
    </div>
  );
}

