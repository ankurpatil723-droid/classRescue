import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
  MapPin,
  MoveRight,
  Plus,
  Table2,
  User,
} from "lucide-react";
import { PERIODS, formatPeriodRange, formatRoomLabel } from "@/lib/data";
import type { ClassName, PeriodId, TimetableSlot } from "@/lib/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";
import { cn } from "@/lib/utils";

interface TimetableGridProps {
  timetable: readonly TimetableSlot[];
  classes: readonly ClassName[];
  highlightedIds?: readonly string[];
  onGetTable?: (prefill?: { periodId?: PeriodId; className?: string }) => void;
}

function SlotCard({
  slot,
  isHighlighted,
}: {
  slot: TimetableSlot;
  isHighlighted: boolean;
}) {
  const teacherChanged = slot.teacher !== slot.originalTeacher;
  const roomChanged = slot.room !== slot.originalRoom;
  const periodChanged = slot.periodId !== slot.originalPeriodId;

  const statusConfig = {
    unchanged: {
      border: "border-slate-300 bg-white",
      badgeVariant: "default" as const,
      label: "Unchanged",
      icon: null,
    },
    changed: {
      border: "border-2 border-emerald-500 bg-emerald-50/40",
      badgeVariant: "success" as const,
      label: "Changed",
      icon: <CheckCircle2 className="h-3 w-3" aria-hidden="true" />,
    },
    moved: {
      border: "border-2 border-[#1D4ED8] bg-blue-50/50",
      badgeVariant: "primary" as const,
      label: "Moved",
      icon: <MoveRight className="h-3 w-3" aria-hidden="true" />,
    },
    unresolved: {
      border: "border-2 border-red-500 bg-red-50/60",
      badgeVariant: "destructive" as const,
      label: "UNRESOLVED",
      icon: <AlertTriangle className="h-3 w-3" aria-hidden="true" />,
    },
  }[slot.status];

  return (
    <div
      className={cn(
        "rounded-xl p-3.5 transition-all",
        statusConfig.border,
        isHighlighted && "ring-2 ring-[#F97316] ring-offset-1"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-base font-bold text-[#0F172A] leading-tight">
              {slot.subject}
            </h3>
            {slot.type === "lab" ? (
              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <FlaskConical className="h-3 w-3 text-[#1D4ED8]" aria-hidden="true" />
                Lab
              </span>
            ) : (
              <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                Lecture
              </span>
            )}
          </div>
        </div>
        <Badge variant={statusConfig.badgeVariant} className="shrink-0">
          {statusConfig.icon}
          {statusConfig.label}
        </Badge>
      </div>

      <div className="mt-3 space-y-1.5 text-sm">
        {/* Moved time indicator */}
        {periodChanged && slot.status === "moved" && (
          <div className="flex items-center gap-1.5 text-xs">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            <span className="line-through text-slate-400">
              {slot.originalPeriodId} ({formatPeriodRange(slot.originalPeriodId)})
            </span>
            <ArrowRight className="h-3 w-3 text-[#1D4ED8]" aria-hidden="true" />
            <span className="font-bold text-[#1D4ED8]">
              {slot.periodId} ({formatPeriodRange(slot.periodId)})
            </span>
          </div>
        )}

        {/* Teacher */}
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-1.5">
            {teacherChanged && slot.status !== "unresolved" ? (
              <>
                <span className="line-through text-slate-400">
                  {slot.previousTeacher && slot.previousTeacher !== slot.teacher
                    ? slot.previousTeacher
                    : slot.originalTeacher}
                </span>
                <ArrowRight className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                <span className="font-bold text-[#0F172A]">{slot.teacher}</span>
                {slot.previousTeacher &&
                  slot.previousTeacher !== slot.originalTeacher && (
                    <span className="text-[11px] text-slate-500">
                      (orig: {slot.originalTeacher})
                    </span>
                  )}
              </>
            ) : (
              <span
                className={cn(
                  "font-medium",
                  slot.status === "unresolved"
                    ? "text-red-800"
                    : "text-slate-800"
                )}
              >
                {slot.teacher}
              </span>
            )}
          </div>
        </div>

        {/* Room */}
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-1.5">
            {roomChanged && slot.status !== "unresolved" ? (
              <>
                <span className="line-through text-slate-400">
                  {formatRoomLabel(slot.originalRoom)}
                </span>
                <ArrowRight className="h-3 w-3 text-[#1D4ED8]" aria-hidden="true" />
                <span className="font-bold text-[#0F172A]">
                  {formatRoomLabel(slot.room)}
                </span>
              </>
            ) : (
              <span
                className={cn(
                  "font-medium",
                  slot.status === "unresolved"
                    ? "text-red-800"
                    : "text-slate-800"
                )}
              >
                {formatRoomLabel(slot.room)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Unresolved reason */}
      {slot.status === "unresolved" && slot.unresolvedReason && (
        <p className="mt-2.5 rounded-lg border border-red-200 bg-red-100/70 px-2.5 py-1.5 text-xs font-medium text-red-900">
          Cannot be fixed: {slot.unresolvedReason}
        </p>
      )}
    </div>
  );
}

export function TimetableGrid({
  timetable,
  classes,
  highlightedIds = [],
  onGetTable,
}: TimetableGridProps) {
  const displayClasses = Array.from(
    new Set([...classes, ...timetable.map((s) => s.className)])
  );

  const getSlots = (className: ClassName, periodId: PeriodId) =>
    timetable.filter(
      (s) => s.className === className && s.periodId === periodId
    );

  return (
    <Card className="border-[#EFE9D8]">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Today&apos;s Timetable</CardTitle>
          <div className="my-1.5 h-[2px] w-8 bg-[var(--accent)]" aria-hidden="true" />
          <p className="text-xs text-[var(--body-text)] sm:text-sm">
            Live schedule for {displayClasses.join(", ")} (10:00–13:00)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onGetTable && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onGetTable()}
            >
              <Table2 className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              Get Table / Add Lecture
            </Button>
          )}
        </div>
      </CardHeader>

      <div className="px-5 pb-3">
        {/* Accessible legend with text labels */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700">
            Unchanged
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
            Changed
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-400 bg-blue-50 px-2 py-0.5 font-semibold text-[#1D4ED8]">
            Moved
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-red-400 bg-red-50 px-2 py-0.5 font-semibold text-red-800">
            UNRESOLVED
          </span>
        </div>
      </div>

      <CardContent className="pt-0">
        {/* Desktop grid: periods as columns, classes as rows */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-separate border-spacing-2.5">
            <thead>
              <tr>
                <th className="w-24 rounded-lg bg-slate-100 px-3 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-slate-600">
                  Class
                </th>
                {PERIODS.map((p) => (
                  <th
                    key={p.id}
                    className="rounded-lg bg-slate-100 px-4 py-2.5 text-left"
                  >
                    <div className="text-sm font-extrabold text-[#0F172A]">
                      {p.label}
                    </div>
                    <div className="text-xs font-medium text-slate-600">
                      {p.from}–{p.to}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayClasses.map((className) => (
                <tr key={className}>
                  <th
                    scope="row"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-4 text-center align-middle text-base font-extrabold text-[#0F172A]"
                  >
                    {className}
                  </th>
                  {PERIODS.map((p) => {
                    const slots = getSlots(className, p.id);
                    return (
                      <td
                        key={`${className}-${p.id}`}
                        className="w-[30%] align-top"
                      >
                        {slots.length === 0 ? (
                          onGetTable ? (
                            <button
                              type="button"
                              onClick={() =>
                                onGetTable({ periodId: p.id, className })
                              }
                              className="flex min-h-[120px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#DFD8C5] bg-[var(--page-bg)] px-3 py-6 text-xs font-semibold text-[var(--body-text)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--hero-bg)]/50 hover:text-[var(--heading)]"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                              <span>Add lecture</span>
                            </button>
                          ) : (
                            <div className="flex min-h-[120px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-6 text-xs font-medium text-slate-400">
                              No class scheduled
                            </div>
                          )
                        ) : (
                          <div className="space-y-2">
                            {slots.map((slot) => (
                              <SlotCard
                                key={slot.id}
                                slot={slot}
                                isHighlighted={highlightedIds.includes(slot.id)}
                              />
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile layout: stacked card list per period */}
        <div className="space-y-5 md:hidden">
          {PERIODS.map((p) => {
            const periodSlots = timetable
              .filter((s) => s.periodId === p.id)
              .sort((a, b) => a.className.localeCompare(b.className));
            return (
              <section key={p.id} aria-label={`${p.label} ${p.from}-${p.to}`}>
                <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2">
                  <span className="text-sm font-extrabold text-[#0F172A]">
                    {p.label}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    {p.from}–{p.to}
                  </span>
                </div>
                {periodSlots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-400">
                    No classes scheduled
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {periodSlots.map((slot) => (
                      <div key={slot.id} className="space-y-1">
                        <span className="inline-block text-xs font-bold uppercase tracking-wide text-slate-500">
                          {slot.className}
                        </span>
                        <SlotCard
                          slot={slot}
                          isHighlighted={highlightedIds.includes(slot.id)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

