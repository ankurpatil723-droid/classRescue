import { History } from "lucide-react";
import { formatRoomLabel } from "@/lib/data";
import type { HistoryEntry } from "@/lib/types";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";

interface DisruptionHistoryProps {
  history: readonly HistoryEntry[];
}

export function DisruptionHistory({ history }: DisruptionHistoryProps) {
  return (
    <Card className="border-[#EFE9D8]">
      <CardHeader>
        <CardTitle>
          <History className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Disruption History ({history.length})
        </CardTitle>
        <div className="my-1.5 h-[2px] w-8 bg-[var(--accent)]" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
            No disruptions applied yet today.
          </p>
        ) : (
          <ol className="space-y-3">
            {[...history].reverse().map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">
                    Step {entry.step} · {entry.timestamp}
                  </span>
                  <Badge variant={entry.source === "ai" ? "primary" : "default"}>
                    {entry.source === "ai" ? "AI" : "Built-in rules"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  &ldquo;{entry.originalMessage}&rdquo;
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entry.disruptions.map((d, i) => (
                    <span
                      key={`${entry.id}-${d.type}-${d.name}-${i}`}
                      className="rounded bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-900"
                    >
                      {d.type === "room" ? formatRoomLabel(d.name) : d.name} (
                      {d.from}–{d.to})
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{entry.summary}</p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

