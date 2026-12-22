import { Copy, MessageSquare, Share2 } from "lucide-react";
import { buildWhatsAppUrl, formatCopyAllNotices } from "@/lib/notice";
import type { StudentNotice } from "@/lib/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";

interface StudentNoticesProps {
  notices: readonly StudentNotice[];
  onCopy: (text: string, label: string) => void;
}

export function StudentNotices({ notices, onCopy }: StudentNoticesProps) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle>
            <MessageSquare className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            Student Notices
          </CardTitle>
          <p className="mt-0.5 text-xs text-slate-600">
            Template-based updates for applied changes only (&lt;300 chars).
          </p>
        </div>

        {notices.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onCopy(formatCopyAllNotices(notices), "All notices copied")
            }
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy all
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {notices.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
            No notices yet. Apply a timetable fix to generate student notices.
          </p>
        ) : (
          <div className="space-y-3">
            {notices.map((notice) => (
              <div
                key={notice.slotId}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0F172A]">
                      {notice.className} · {notice.subject}
                    </span>
                    <Badge
                      variant={
                        notice.status === "unresolved"
                          ? "destructive"
                          : notice.status === "moved"
                          ? "primary"
                          : "success"
                      }
                    >
                      {notice.status === "unresolved"
                        ? "UNRESOLVED"
                        : notice.status === "moved"
                        ? "Moved"
                        : "Changed"}
                    </Badge>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {notice.text.length}/300
                  </span>
                </div>

                <p className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-[#0F172A]">
                  {notice.text}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onCopy(notice.text, `Copied ${notice.className} notice`)
                    }
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </Button>
                  <a
                    href={buildWhatsAppUrl(notice.text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Share on WhatsApp
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

