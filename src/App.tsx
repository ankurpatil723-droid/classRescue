import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, X } from "lucide-react";
import { AuthScreen } from "./components/AuthScreen";
import { DisruptionHistory } from "./components/DisruptionHistory";
import { Header } from "./components/Header";
import { LandingPage } from "./components/landing/LandingPage";
import { ManualTimetableModal } from "./components/ManualTimetableModal";
import { MessagePanel } from "./components/MessagePanel";
import { ResourcesDrawer } from "./components/ResourcesDrawer";
import { ResultPanel } from "./components/ResultPanel";
import { StudentNotices } from "./components/StudentNotices";
import { TimetableGrid } from "./components/TimetableGrid";
import { UsersPanel } from "./components/UsersPanel";
import {
  fetchActiveSession,
  getCurrentSession,
  getUserStorageKey,
  signOutAccount,
  subscribeToAuthChanges,
  type AuthUser,
} from "./lib/auth";
import {
  DEFAULT_SCHEDULE_CONFIG,
  cloneTimetable,
  createInitialTimetable,
  createSlotFromBase,
  deriveScheduleConfig,
} from "./lib/data";
import { runSchedulingEngine } from "./lib/engine";
import { generateStudentNotices } from "./lib/notice";
import {
  combineClarificationReply,
  parseDisruptionMessage,
  sanitiseMessage,
} from "./lib/parser";
import type {
  AnalysisResult,
  AppState,
  BaseClassSlot,
  FreeResource,
  HistoryEntry,
  ParsedDisruptionResult,
  PeriodId,
} from "./lib/types";
import { validateTimetable } from "./lib/validator";

  function createDefaultState(): AppState {
    const initial = createInitialTimetable();
    return {
      baseTimetable: cloneTimetable(initial),
      scheduleConfig: {
        classes: [...DEFAULT_SCHEDULE_CONFIG.classes],
        freeResources: DEFAULT_SCHEDULE_CONFIG.freeResources.map((r) => ({ ...r })),
        roomTypes: { ...DEFAULT_SCHEDULE_CONFIG.roomTypes },
        teachers: [...DEFAULT_SCHEDULE_CONFIG.teachers],
        rooms: [...DEFAULT_SCHEDULE_CONFIG.rooms],
      },
      timetable: initial,
      disruptions: [],
      history: [],
      undoStack: [],
    };
  }

    function loadStateForUser(email: string): AppState {
      try {
        const raw = window.localStorage.getItem(getUserStorageKey(email));
        if (!raw) return createDefaultState();
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (
          !Array.isArray(parsed.timetable) ||
          !Array.isArray(parsed.disruptions) ||
          !Array.isArray(parsed.history) ||
          !Array.isArray(parsed.undoStack)
        ) {
          return createDefaultState();
        }
        const baseTimetable = Array.isArray(parsed.baseTimetable)
          ? parsed.baseTimetable
          : cloneTimetable(parsed.timetable);
        const scheduleConfig = parsed.scheduleConfig
          ? parsed.scheduleConfig
          : DEFAULT_SCHEDULE_CONFIG;

        return {
          baseTimetable,
          scheduleConfig,
          timetable: parsed.timetable,
          disruptions: parsed.disruptions,
          history: parsed.history,
          undoStack: parsed.undoStack,
        };
      } catch {
        return createDefaultState();
      }
    }

    interface ToastMessage {
      id: number;
      text: string;
      tone: "success" | "info";
    }

    interface PendingProposal {
      originalMessage: string;
      parsed: ParsedDisruptionResult;
      analysis: AnalysisResult;
    }

    export default function App() {
      const [user, setUser] = useState<AuthUser | null>(() => getCurrentSession());
      const [authChecked, setAuthChecked] = useState(false);
      const [showAuth, setShowAuth] = useState(false);
      const [state, setState] = useState<AppState>(() => {
        const existing = getCurrentSession();
        return existing ? loadStateForUser(existing.email) : createDefaultState();
      });
      const [message, setMessage] = useState("");
      const [isAnalysing, setIsAnalysing] = useState(false);
      const [error, setError] = useState<string | null>(null);
      const [clarification, setClarification] = useState<{
        originalMessage: string;
        parsed: ParsedDisruptionResult;
      } | null>(null);
      const [proposal, setProposal] = useState<PendingProposal | null>(null);
      const [drawerOpen, setDrawerOpen] = useState(false);
      const [getTableOpen, setGetTableOpen] = useState(false);
      const [getTablePrefill, setGetTablePrefill] = useState<{
        periodId?: PeriodId;
        className?: string;
      }>({});
      const [highlightedIds, setHighlightedIds] = useState<string[]>([]);
      const [toast, setToast] = useState<ToastMessage | null>(null);
      const toastTimerRef = useRef<number | null>(null);
      const highlightTimerRef = useRef<number | null>(null);

      // Hydrate session and keep user email synced via Supabase onAuthStateChange
      useEffect(() => {
        let active = true;

        void fetchActiveSession().then((sessionUser) => {
          if (!active) return;
          setUser(sessionUser);
          if (sessionUser) {
            setState(loadStateForUser(sessionUser.email));
          }
          setAuthChecked(true);
        });

        const unsubscribe = subscribeToAuthChanges((nextUser) => {
          setUser(nextUser);
          if (nextUser) {
            setShowAuth(false);
            setState(loadStateForUser(nextUser.email));
          } else {
            setProposal(null);
            setClarification(null);
            setDrawerOpen(false);
            setGetTableOpen(false);
          }
        });

        return () => {
          active = false;
          unsubscribe();
        };
      }, []);

      // Persist user-scoped state to localStorage on every update
      useEffect(() => {
        if (!user) return;
        try {
          window.localStorage.setItem(
            getUserStorageKey(user.email),
            JSON.stringify(state)
          );
        } catch {
          // Ignore storage quota errors gracefully
        }
    }, [user, state]);

    // Clean up timers on unmount
    useEffect(() => {
      return () => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      };
    }, []);

    const showToast = useCallback(
      (text: string, tone: ToastMessage["tone"] = "success") => {
        const id = Date.now();
        setToast({ id, text, tone });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
          setToast((cur) => (cur?.id === id ? null : cur));
        }, 3600);
      },
      []
    );

    const handleAuthenticated = useCallback(
      (authUser: AuthUser) => {
        setUser(authUser);
        setShowAuth(false);
        setState(loadStateForUser(authUser.email));
        setProposal(null);
        setClarification(null);
        setError(null);
        setMessage("");
        showToast(`Welcome, ${authUser.name}!`);
      },
      [showToast]
    );

    const handleSignOut = useCallback(async () => {
      await signOutAccount();
      setUser(null);
      setShowAuth(false);
      setProposal(null);
      setClarification(null);
      setError(null);
      setMessage("");
      setDrawerOpen(false);
      setGetTableOpen(false);
      showToast("Signed out.", "info");
    }, [showToast]);

    const todayLabel = useMemo(() => {
      return new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date());
    }, []);

    const notices = useMemo(
      () => generateStudentNotices(state.timetable),
      [state.timetable]
    );

    const unavailableCount = useMemo(() => {
      const keys = new Set(
        state.disruptions.map((d) => `${d.type}:${d.name.toLowerCase()}`)
      );
      return keys.size;
    }, [state.disruptions]);

    const handleAnalyse = useCallback(
      async (overrideMessage?: string) => {
        const raw = overrideMessage ?? message;
        const clean = sanitiseMessage(raw);
        if (!clean) {
          setError("Please enter a disruption message before analysing.");
          return;
        }

        setError(null);
        setProposal(null);
        setIsAnalysing(true);

        try {
          const parsed = await parseDisruptionMessage(clean, state.scheduleConfig);

          if (parsed.status === "needs_clarification") {
            setClarification({ originalMessage: clean, parsed });
            return;
          }

          setClarification(null);

          const nextStep = state.history.length + 1;
          const analysis = runSchedulingEngine(
            state.timetable,
            state.disruptions,
            parsed.disruptions,
          nextStep,
            state.scheduleConfig
          );

          setProposal({
            originalMessage: clean,
            parsed,
            analysis,
          });
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while analysing the message."
          );
        } finally {
          setIsAnalysing(false);
        }
      },
      [
      message,
      state.timetable,
      state.disruptions,
      state.history.length,
      state.scheduleConfig,
    ]
    );

    const handleClarificationReply = useCallback(
      async (reply: string) => {
        if (!clarification) return;
        const combined = combineClarificationReply(
          clarification.originalMessage,
          reply,
        clarification.parsed.clarificationKind,
          state.scheduleConfig
        );
        setMessage(combined);
        setClarification(null);
        await handleAnalyse(combined);
      },
      [clarification, handleAnalyse, state.scheduleConfig]
    );

    const handleApplyProposal = useCallback(() => {
      if (!proposal) return;

      // Independent clash validator runs again right before committing applied state
      const postCheck = validateTimetable(
        proposal.analysis.proposedTimetable,
      proposal.analysis.allDisruptions,
        state.scheduleConfig
      );

      if (!postCheck.valid) {
        setError(`Apply blocked by clash validator: ${postCheck.errors.join("; ")}`);
        return;
      }

      const fixedCount = proposal.analysis.changes.filter(
        (c) => c.action !== "unresolved" && c.action !== "move"
      ).length;
      const movedCount = proposal.analysis.changes.filter(
        (c) => c.action === "move"
      ).length;
      const unresolvedCount = proposal.analysis.changes.filter(
        (c) => c.action === "unresolved"
      ).length;

      const summaryParts: string[] = [];
      if (proposal.analysis.changes.length === 0) {
        summaryParts.push("No classes affected.");
      } else {
        if (fixedCount > 0) summaryParts.push(`${fixedCount} replaced`);
        if (movedCount > 0) summaryParts.push(`${movedCount} moved`);
        if (unresolvedCount > 0) summaryParts.push(`${unresolvedCount} unresolved`);
      }

      const nowLabel = new Intl.DateTimeFormat("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date());

      const entry: HistoryEntry = {
        id: `step-${Date.now()}`,
        step: state.history.length + 1,
        timestamp: nowLabel,
        originalMessage: proposal.originalMessage,
        disruptions: proposal.parsed.disruptions,
        source: proposal.parsed.source,
        summary: summaryParts.join(", "),
        affectedCount: proposal.analysis.affectedSlotIds.length,
        fixedCount,
        movedCount,
        unresolvedCount,
      };

      const changedIds = proposal.analysis.changes.map((c) => c.slotId);

      setState((prev) => ({
        ...prev,
        timetable: proposal.analysis.proposedTimetable,
        disruptions: proposal.analysis.allDisruptions,
        history: [...prev.history, entry],
        undoStack: [
          ...prev.undoStack,
          {
            timetable: prev.timetable,
            disruptions: prev.disruptions,
            history: prev.history,
          },
        ],
      }));

      setProposal(null);
      setClarification(null);
      setError(null);
      setMessage("");

      if (changedIds.length > 0) {
        setHighlightedIds(changedIds);
        if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedIds([]);
        }, 2800);
      }

      showToast(
        proposal.analysis.changes.length > 0
          ? `Timetable updated (${summaryParts.join(", ")}). Notices ready.`
          : "Disruption recorded. No classes affected."
      );
  }, [proposal, state.history.length, state.scheduleConfig, showToast]);

  const handleOpenGetTable = useCallback(
    (prefill?: { periodId?: PeriodId; className?: string }) => {
      setGetTablePrefill(prefill ?? {});
      setGetTableOpen(true);
    },
    []
  );

  const handleSaveManualTimetable = useCallback(
    (
      slots: BaseClassSlot[],
      freeResources: FreeResource[],
      classes: string[]
    ) => {
      const nextTimetable = slots.map((s) => createSlotFromBase(s));
      const nextConfig = deriveScheduleConfig(slots, freeResources, classes);

      setState({
        baseTimetable: cloneTimetable(nextTimetable),
        scheduleConfig: nextConfig,
        timetable: nextTimetable,
        disruptions: [],
        history: [],
        undoStack: [],
      });
      setProposal(null);
      setClarification(null);
      setError(null);
      setMessage("");
      setHighlightedIds([]);
      showToast(
        `Saved timetable with ${nextTimetable.length} lecture${nextTimetable.length === 1 ? "" : "s"
        }.`
      );
    },
    [showToast]
  );

  const handleUndo = useCallback(() => {
    setState((prev) => {
      if (prev.undoStack.length === 0) return prev;
      const last = prev.undoStack[prev.undoStack.length - 1]!;
      return {
        ...prev,
        timetable: last.timetable,
        disruptions: last.disruptions,
        history: last.history,
        undoStack: prev.undoStack.slice(0, -1),
      };
    });
    setProposal(null);
    setClarification(null);
    setError(null);
    showToast("Last change undone.", "info");
  }, [showToast]);

  const handleReset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timetable: cloneTimetable(prev.baseTimetable),
      disruptions: [],
      history: [],
      undoStack: [],
    }));
    setProposal(null);
    setClarification(null);
    setError(null);
    setMessage("");
    setHighlightedIds([]);
    showToast("Timetable reset to base schedule.", "info");
  }, [showToast]);

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label);
      } catch {
        setError("Clipboard copy failed. Please select and copy the text manually.");
      }
    },
    [showToast]
  );

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)] text-sm font-semibold text-[var(--heading)]">
        Checking session...
      </div>
    );
  }

  if (!user) {
    if (!showAuth) {
      return (
        <LandingPage
          onLoginClick={() => setShowAuth(true)}
          onJoinClick={() => setShowAuth(true)}
        />
      );
    }
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowAuth(false)}
          className="fixed left-4 top-4 z-50 rounded-[4px] border border-[var(--primary)] bg-[var(--card-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--heading)] shadow-sm hover:bg-[var(--hero-bg)]/60"
        >
          ← Back to Home
        </button>
        <AuthScreen onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  const hasChanges = state.history.length > 0 || state.disruptions.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--page-bg)] text-[var(--heading)]">
      <Header
        todayLabel={todayLabel}
        user={user}
        canUndo={state.undoStack.length > 0}
        hasChanges={hasChanges}
        unavailableCount={unavailableCount}
        onUndo={handleUndo}
        onReset={handleReset}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenGetTable={() => handleOpenGetTable()}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left column: Message Panel + Result Panel */}
          <div className="space-y-5 lg:col-span-5">
            <MessagePanel
              message={message}
              onMessageChange={setMessage}
              onAnalyse={handleAnalyse}
              isAnalysing={isAnalysing}
              error={error}
              clarification={clarification}
              onClarificationReply={handleClarificationReply}
              onDismissClarification={() => setClarification(null)}
            />

            {proposal && (
              <ResultPanel
                analysis={proposal.analysis}
                parsed={proposal.parsed}
                originalMessage={proposal.originalMessage}
                onApply={handleApplyProposal}
                onDiscard={() => setProposal(null)}
              />
            )}

            {/* Visible only when logged in */}
            <UsersPanel currentUserEmail={user.email} />
          </div>

          {/* Right column: Timetable Grid + Notices + History */}
          <div className="space-y-5 lg:col-span-7">
            <TimetableGrid
              timetable={state.timetable}
              classes={state.scheduleConfig.classes}
              highlightedIds={highlightedIds}
              onGetTable={handleOpenGetTable}
            />

            <StudentNotices notices={notices} onCopy={handleCopy} />

            <DisruptionHistory history={state.history} />
          </div>
        </div>
      </main>

      <ManualTimetableModal
        open={getTableOpen}
        onClose={() => setGetTableOpen(false)}
        currentBaseTimetable={state.baseTimetable}
        currentConfig={state.scheduleConfig}
        initialPeriodId={getTablePrefill.periodId}
        initialClassName={getTablePrefill.className}
        onSaveTimetable={handleSaveManualTimetable}
      />

      <ResourcesDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        disruptions={state.disruptions}
        timetable={state.timetable}
        config={state.scheduleConfig}
      />

      <footer className="mt-10 border-t border-[#EFE9D8] bg-[var(--card-bg)]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-[var(--body-text)] sm:flex-row sm:items-center sm:px-6">
          <p className="font-bold text-[var(--heading)]">
            Class<span className="text-[var(--primary)]">Rescue</span> · Fix today&apos;s timetable in seconds
          </p>
          <p>Deterministic scheduling &amp; 6-rule clash validation</p>
        </div>
      </footer>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-[4px] border border-[#EFE9D8] bg-[var(--heading)] px-4 py-3 text-sm font-semibold text-white shadow-lg animate-fade-in"
        >
          {toast.tone === "success" ? (
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <Info
              className="h-4 w-4 shrink-0 text-blue-400"
              aria-hidden="true"
            />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
