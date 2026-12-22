import { CheckCircle2, Table2, Undo2 } from "lucide-react";
import { FeatureStrip } from "./FeatureStrip";
import { HeroSection } from "./HeroSection";
import { Navbar } from "./Navbar";

interface LandingPageProps {
  onLoginClick: () => void;
  onJoinClick: () => void;
}

export function LandingPage({ onLoginClick, onJoinClick }: LandingPageProps) {
  function scrollToFeatures() {
    const el = document.getElementById("workflow");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--page-bg)] text-[var(--body-text)]">
      <Navbar onLoginClick={onLoginClick} onJoinClick={onJoinClick} />

      <main className="flex-1">
        <HeroSection
          onPrimaryAction={onJoinClick}
          onSecondaryAction={scrollToFeatures}
        />

        <FeatureStrip />

        {/* Workflow Section */}
        <section
          id="workflow"
          className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6 lg:px-8"
        >
          <div className="rounded-lg border border-[#EFE9D8] bg-[var(--card-bg)] p-7 shadow-[0_10px_30px_-12px_rgba(31,35,64,0.08)] sm:p-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                Coordinator Workflow
              </p>
              <h2 className="mt-1.5 text-2xl font-extrabold text-[var(--heading)] sm:text-3xl">
                Built for Real-Time Campus Scheduling
              </h2>
              <div
                aria-hidden="true"
                className="my-3 h-[3px] w-12 bg-[var(--accent)]"
              />
              <p className="text-sm leading-relaxed text-[var(--body-text)] sm:text-base">
                Every action is deterministic and transparent—no black-box
                decisions, no double-booked rooms, and full undo support.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div className="rounded-lg border border-[#EFE9D8] bg-[var(--page-bg)] p-5">
                <Table2 className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[var(--heading)]">
                  Manual Table Builder
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--body-text)]">
                  Use Get Table to start blank or load the seed schedule and add
                  lectures manually with clash checks.
                </p>
              </div>

              <div className="rounded-lg border border-[#EFE9D8] bg-[var(--page-bg)] p-5">
                <CheckCircle2 className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[var(--heading)]">
                  Verified Before Apply
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--body-text)]">
                  Review affected classes, rejected candidates, and 6
                  independent clash checks before committing changes.
                </p>
              </div>

              <div className="rounded-lg border border-[#EFE9D8] bg-[var(--page-bg)] p-5">
                <Undo2 className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[var(--heading)]">
                  Undo &amp; Full History
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--body-text)]">
                  Track every disruption step, revert any change with Undo, or
                  reset to your base timetable anytime.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Consistent Cream/White Footer */}
      <footer
        id="contact"
        className="border-t border-[#EFE9D8] bg-[var(--card-bg)]"
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-base font-extrabold text-[var(--heading)]">
              Class<span className="text-[var(--primary)]">Rescue</span>
            </p>
            <p className="mt-1 text-xs text-[var(--body-text)]">
              Fix today&apos;s timetable in seconds. Deterministic scheduling &amp;
              instant student notices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onLoginClick}
              className="rounded-[4px] border border-[var(--primary)] bg-[var(--card-bg)] px-4 py-2 text-xs font-bold text-[var(--heading)] hover:bg-[var(--hero-bg)]/50"
            >
              Coordinator Login
            </button>
            <button
              type="button"
              onClick={onJoinClick}
              className="rounded-[4px] bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--heading)] shadow-sm hover:bg-[#e67700]"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
