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
    <header className="sticky top-0 z-30 border-b border-[#EFE9D8] bg-[var(--page-bg)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--heading)] sm:text-2xl">
                Class<span className="text-[var(--primary)]">Rescue</span>
              </h1>
              <span className="hidden items-center gap-1 rounded-[4px] bg-[var(--hero-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--heading)] sm:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                {todayLabel}
              </span>
            </div>
            <p className="text-xs font-medium text-[var(--body-text)] sm:text-sm">
              Fix today&apos;s timetable in seconds
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--hero-bg)] px-2.5 py-1 text-xs font-bold text-[var(--heading)] sm:hidden">
            <Calendar className="h-3 w-3 text-[var(--primary)]" aria-hidden="true" />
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
            <PanelRightOpen className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <span className="hidden sm:inline">Resources</span>
            {unavailableCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] bg-[var(--accent)] px-1.5 text-[11px] font-bold text-white">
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
            className="inline-flex max-w-[210px] items-center gap-1.5 rounded-[4px] border border-[#EFE9D8] bg-[var(--card-bg)] px-2.5 py-1 text-xs font-bold text-[var(--heading)]"
            title={user.email}
            data-testid="navbar-user-email"
          >
            <UserCircle2 className="h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <span className="truncate">{user.email}</span>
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

