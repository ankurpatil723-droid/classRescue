import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { formatPeriodRange, formatRoomLabel } from "@/lib/data";
import type { AnalysisResult, ParsedDisruptionResult } from "@/lib/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";

interface ResultPanelProps {
  analysis: AnalysisResult;
  parsed: ParsedDisruptionResult;
  originalMessage: string;
  onApply: () => void;
  onDiscard: () => void;
}

export function ResultPanel({
  analysis,
  parsed,
  originalMessage,
  onApply,
  onDiscard,
}: ResultPanelProps) {
  const canApply = analysis.validation.valid && analysis.hasAnyActionableChange;

  return (
    <Card className="border-2 border-[var(--primary)]/40 bg-[var(--card-bg)] animate-fade-in">
      <CardHeader className="border-b border-[#EFE9D8] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg">
              Proposed Fix
              <Badge variant={parsed.source === "ai" ? "primary" : "default"}>
                {parsed.source === "ai" ? "AI parsed" : "Built-in parser"}
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                {analysis.computeMs} ms
              </Badge>
            </CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              From: &ldquo;{originalMessage}&rdquo;
            </p>
          </div>
          <button
            type="button"
            onClick={onDiscard}
            aria-label="Discard proposed fix"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {parsed.fallbackNotice && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
            <Info className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            {parsed.fallbackNotice}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-5 pt-4">
        {/* 1. Understood disruption */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Understood disruption
          </h3>
          <div className="flex flex-wrap gap-2">
            {analysis.disruptionsAdded.map((d, i) => (
              <div
                key={`${d.type}-${d.name}-${d.from}-${d.to}-${i}`}
                className="inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-sm font-semibold text-orange-900"
              >
                <span className="rounded bg-orange-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  {d.type}
                </span>
                <span>
                  {d.type === "room" ? formatRoomLabel(d.name) : d.name}
                </span>
                <span className="text-xs font-medium text-orange-800">
                  unavailable {d.from}–{d.to}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Earlier fix status banner */}
        {analysis.earlierFixesStatus !== "none" && (
          <section
            className={
              analysis.earlierFixesStatus === "all_valid"
                ? "rounded-xl border border-emerald-300 bg-emerald-50 p-3.5"
                : "rounded-xl border border-amber-300 bg-amber-50 p-3.5"
            }
          >
            <div className="flex items-start gap-2">
              {analysis.earlierFixesStatus === "all_valid" ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-1.5 text-sm">
                <p
                  className={
                    analysis.earlierFixesStatus === "all_valid"
                      ? "font-bold text-emerald-900"
                      : "font-bold text-amber-900"
                  }
                >
                  {analysis.earlierFixesStatus === "all_valid"
                    ? "Earlier fixes are still valid"
                    : "Earlier fix no longer valid"}
                </p>
                <ul className="space-y-1 text-xs">
                  {analysis.earlierFixUpdates.map((u) => (
                    <li
                      key={u.slotId}
                      className={
                        u.valid ? "text-emerald-800" : "text-amber-900"
                      }
                    >
                      <span className="font-semibold">{u.label}:</span>{" "}
                      {u.valid ? u.reason : `Invalid because ${u.reason}.`}
                      {u.repairedDescription && (
                        <span className="block font-semibold text-[#0F172A]">
                          Repair: {u.repairedDescription}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* 2. Affected classes */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            2. Affected classes ({analysis.affectedDescriptions.length})
          </h3>
          {analysis.affectedDescriptions.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              No scheduled classes are affected during this time window.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {analysis.affectedDescriptions.map((desc) => (
                <li
                  key={desc}
                  className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-[#0F172A]"
                >
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]"
                    aria-hidden="true"
                  />
                  <span>{desc}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Suggestions with real explanations */}
        {analysis.changes.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3. Suggestion &amp; reasoning
            </h3>

            {analysis.changes.map((c) => (
              <div
                key={c.slotId}
                className={
                  c.action === "unresolved"
                    ? "space-y-2.5 rounded-xl border-2 border-red-300 bg-red-50/70 p-4"
                    : c.needsApproval
                    ? "space-y-2.5 rounded-xl border-2 border-[#1D4ED8]/50 bg-blue-50/50 p-4"
                    : "space-y-2.5 rounded-xl border-2 border-emerald-300 bg-emerald-50/40 p-4"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#0F172A]">
                    {c.className} {c.subject}{" "}
                    <span className="font-normal text-slate-600">
                      ({c.previousPeriodId},{" "}
                      {formatPeriodRange(c.previousPeriodId)})
                    </span>
                  </p>

                  {c.action === "unresolved" ? (
                    <Badge variant="destructive">Cannot be fixed</Badge>
                  ) : c.needsApproval ? (
                    <Badge variant="accent">
                      Time change - needs your approval
                    </Badge>
                  ) : (
                    <Badge variant="success">Same-time replacement</Badge>
                  )}
                </div>

                {/* Before -> After summary */}
                {c.action === "unresolved" ? (
                  <p className="text-sm font-semibold text-red-900">
                    Cannot be fixed: {c.className} {c.subject} (
                    {formatPeriodRange(c.originalPeriodId)}) —{" "}
                    {c.unresolvedReason}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white/90 px-3 py-2 text-sm border border-slate-200">
                    <span className="line-through text-slate-400">
                      {c.previousPeriodId} ({formatPeriodRange(c.previousPeriodId)})
                      {" · "}
                      {c.previousTeacher}
                      {" · "}
                      {formatRoomLabel(c.previousRoom)}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                    <span className="font-bold text-[#0F172A]">
                      {c.nextPeriodId} ({formatPeriodRange(c.nextPeriodId)})
                      {" · "}
                      {c.nextTeacher}
                      {" · "}
                      {formatRoomLabel(c.nextRoom)}
                    </span>
                  </div>
                )}

                {/* Why chosen */}
                {c.action !== "unresolved" && (
                  <p className="text-sm text-slate-800">
                    <span className="font-semibold">Why this works:</span>{" "}
                    {c.reason}
                  </p>
                )}

                {/* Explicit teacher replacement note when repairing earlier fix */}
                {c.wasEarlierFix &&
                  c.action !== "unresolved" &&
                  c.nextTeacher !== c.previousTeacher && (
                    <p className="text-xs font-semibold text-amber-900">
                      {c.nextTeacher} replaces {c.previousTeacher} (original
                      scheduled teacher: {c.originalTeacher}).
                    </p>
                  )}

                {/* Subject suitability disclaimer whenever teacher is changed */}
                {c.action !== "unresolved" &&
                  c.nextTeacher !== c.originalTeacher && (
                    <p className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                      <Info
                        className="h-3.5 w-3.5 text-[#1D4ED8]"
                        aria-hidden="true"
                      />
                      {analysis.subjectSuitabilityNote}
                    </p>
                  )}

                {/* Rejected candidates */}
                {c.rejectedCandidates.length > 0 && (
                  <div className="rounded-lg border border-slate-200/80 bg-white/80 p-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Other candidates rejected
                    </p>
                    <ul className="mt-1 space-y-0.5 text-xs text-slate-700">
                      {c.rejectedCandidates.map((r, i) => (
                        <li key={`${r.kind}-${r.name}-${i}`}>
                          <span className="font-semibold">{r.name}:</span>{" "}
                          {r.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        {/* 4. Independent clash validator checklist */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              4. Clash check (independent validator)
            </h3>
            {analysis.validation.valid ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                All checks passed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Apply blocked
              </span>
            )}
          </div>

          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
            {analysis.validation.checks.map((chk) => (
              <li
                key={chk.id}
                className="flex items-start gap-2.5 px-3 py-2 text-xs sm:text-sm"
              >
                {chk.passed ? (
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <span
                    className={
                      chk.passed
                        ? "font-medium text-slate-800"
                        : "font-bold text-red-800"
                    }
                  >
                    {chk.label}
                  </span>
                  {!chk.passed && (
                    <p className="mt-0.5 text-xs text-red-700">{chk.details}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          {analysis.hasAnyActionableChange ? (
            <Button
              type="button"
              size="lg"
              variant={analysis.requiresApproval ? "accent" : "default"}
              disabled={!canApply}
              onClick={onApply}
              className="flex-1 sm:flex-none"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {analysis.requiresApproval
                ? "Approve & Apply fix"
                : "Apply fix"}
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              variant="secondary"
              onClick={onApply}
              className="flex-1 sm:flex-none"
            >
              Record disruption
            </Button>
          )}
          <Button type="button" size="lg" variant="outline" onClick={onDiscard}>
            Discard
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

