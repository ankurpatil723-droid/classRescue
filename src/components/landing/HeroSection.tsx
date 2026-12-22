import { BarChart3, Check, Clock, Send, ShieldCheck } from "lucide-react";

interface HeroSectionProps {
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

export function HeroSection({
  onPrimaryAction,
  onSecondaryAction,
}: HeroSectionProps) {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[var(--hero-bg)] pb-24 pt-12 sm:pb-32 sm:pt-16 lg:pt-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Tagline, Headline, Description, Dual CTAs */}
          <div className="space-y-6 lg:col-span-6">
            <p className="text-sm font-bold uppercase tracking-wider text-[var(--primary)]">
              Instant Timetable Recovery
            </p>

            <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-[var(--heading)] sm:text-5xl">
              Fix Today&apos;s Timetable in Seconds
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[var(--body-text)] sm:text-[17px]">
              Type who is absent or which lab is down in plain English or
              Hinglish. ClassRescue finds affected lectures, proposes a
              clash-free replacement, updates the live grid, and drafts student
              notices.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onPrimaryAction}
                className="rounded-[4px] bg-[var(--primary)] px-7 py-3.5 text-sm font-bold text-[var(--heading)] shadow-sm transition-colors hover:bg-[#e67700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
              >
                Open ClassRescue
              </button>

              <button
                type="button"
                onClick={onSecondaryAction}
                className="rounded-[4px] border-2 border-[var(--primary)] bg-[var(--card-bg)] px-7 py-3 text-sm font-bold text-[var(--heading)] transition-colors hover:bg-[var(--page-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
              >
                How It Works
              </button>
            </div>
          </div>

          {/* Right Column: Hero Photo + Floating Stat Cards + Light Doodles */}
          <div className="relative mx-auto flex w-full max-w-[480px] items-center justify-center lg:col-span-6">
            {/* Light doodles (circles, hearts, dashed path) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 420 380"
              className="pointer-events-none absolute inset-0 h-full w-full text-[var(--primary)]/25"
              fill="none"
            >
              <path
                d="M28 190 C 85 160, 75 70, 150 48"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeDasharray="5 5"
              />
              <circle cx="88" cy="84" r="14" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="336" cy="64" r="11" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="372" cy="212" r="16" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M168 42 C168 34, 178 34, 178 42 C178 34, 188 34, 188 42 C188 51, 178 58, 178 58 C178 58, 168 51, 168 42Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M350 112 C350 104, 360 104, 360 112 C360 104, 370 104, 370 112 C370 121, 360 128, 360 128 C360 128, 350 121, 350 112Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>

            {/* Paper-plane doodle accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-6 z-20 flex h-10 w-10 items-center justify-center rounded-[4px] bg-[var(--card-bg)] text-[var(--primary)] shadow-md sm:left-8"
            >
              <Send className="h-4 w-4 -rotate-12" />
            </div>

            {/* Clock icon badge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-40 z-20 flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#EFE9D8] bg-[var(--card-bg)] text-[var(--primary)] shadow-md sm:left-6"
            >
              <Clock className="h-5 w-5" />
            </div>

            {/* Cut-out Student Photo — never stretched */}
            <div className="relative z-10 flex items-end justify-center px-6 pt-4">
              <img
                src="/images/hero.png"
                alt="College coordinator holding class notebooks"
                className="h-auto max-h-[340px] w-auto max-w-full rounded-t-2xl object-contain mix-blend-multiply sm:max-h-[410px]"
              />
            </div>

            {/* Floating Stat Card 1: Clash Validation */}
            <div className="absolute right-0 top-10 z-20 flex items-center gap-2.5 rounded-lg border border-[#EFE9D8] bg-[var(--card-bg)] px-3.5 py-2.5 shadow-md sm:right-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[var(--hero-bg)] text-[var(--heading)]">
                <ShieldCheck className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[var(--body-text)]">
                  Clash Checks
                </p>
                <p className="text-sm font-extrabold text-[var(--heading)]">
                  6 / 6 Passed
                </p>
              </div>
            </div>

            {/* Floating Stat Card 2: Engine Speed */}
            <div className="absolute bottom-6 left-0 z-20 flex items-center gap-3 rounded-lg border border-[#EFE9D8] bg-[var(--card-bg)] px-4 py-2.5 shadow-md sm:left-2">
              <div>
                <p className="text-[11px] font-semibold text-[var(--body-text)]">
                  Schedule Engine
                </p>
                <p className="text-sm font-extrabold text-[var(--heading)]">
                  &lt; 100 ms
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[var(--hero-bg)] text-[var(--primary)]">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            {/* Floating Check Badge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-10 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-[4px] bg-[var(--primary)] text-[var(--heading)] shadow-md"
            >
              <Check className="h-4 w-4" strokeWidth={3} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
