import {
  Calendar,
  LogOut,
  PanelRightOpen,
  RotateCcw,
  Table2,
  Undo2,
  UserCircle2,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import { Logo } from "./Logo";
import { Button } from "./ui/primitives";

interface HeaderProps {
  todayLabel: string;
  user: AuthUser;
  canUndo: boolean;
  hasChanges: boolean;
  unavailableCount: number;
  onUndo: () => void;
  onReset: () => void;
  onOpenDrawer: () => void;
  onOpenGetTable: () => void;
  onSignOut: () => void;
}

export function Header({
  todayLabel,
  user,
  canUndo,
  hasChanges,
  unavailableCount,
  onUndo,
  onReset,
  onOpenDrawer,
  onOpenGetTable,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
                Class<span className="text-[#1D4ED8]">Rescue</span>
              </h1>
              <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 sm:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                {todayLabel}
              </span>
            </div>
            <p className="text-xs font-medium text-slate-600 sm:text-sm">
              Fix today&apos;s timetable in seconds
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 sm:hidden">
            <Calendar className="h-3 w-3 text-[#1D4ED8]" aria-hidden="true" />
            {todayLabel}
          </span>

          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onOpenGetTable}
            aria-label="Open manual timetable builder"
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
            <span>Get Table</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenDrawer}
            aria-label="Open free teachers and rooms drawer"
          >
            <PanelRightOpen className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span className="hidden sm:inline">Resources</span>
            {unavailableCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                {unavailableCount}
              </span>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo last applied fix"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Undo</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            disabled={!hasChanges}
            aria-label="Reset timetable to original schedule"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </Button>

          <div
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 md:inline-flex"
            title={user.email}
          >
            <UserCircle2 className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span className="max-w-[120px] truncate">{user.name}</span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onSignOut}
            aria-label="Sign out"
            title={`Sign out (${user.email})`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden lg:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  );
}

