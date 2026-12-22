import { CalendarCheck2, MessageSquareText, Sparkles } from "lucide-react";

const FEATURE_ITEMS = [
  {
    id: "natural-input",
    title: "Natural Language Input",
    description:
      "Report absences or broken labs in everyday English or Hinglish. Zod validation and a built-in fallback keep parsing reliable.",
    icon: Sparkles,
  },
  {
    id: "clash-free",
    title: "Clash-Free Backtracking",
    description:
      "Deterministic TypeScript scheduling checks free teachers, classrooms, and labs, and verifies every change with 6 clash rules.",
    icon: CalendarCheck2,
  },
  {
    id: "student-notices",
    title: "Instant Student Notices",
    description:
      "Generate clear under-300-character updates for every changed or moved class, ready to copy or share directly on WhatsApp.",
    icon: MessageSquareText,
  },
];

export function FeatureStrip() {
  return (
    <section
      id="features"
      aria-label="ClassRescue key capabilities"
      className="relative z-20 mx-auto -mt-14 max-w-6xl px-4 pb-16 sm:-mt-16 sm:px-6 lg:px-8"
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {FEATURE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.id}
              className="flex h-full flex-col rounded-lg border border-[#EFE9D8] bg-[var(--card-bg)] p-7 shadow-[0_12px_32px_-12px_rgba(31,35,64,0.12)] transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-[4px] bg-[var(--hero-bg)] text-[var(--primary)]">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>

              <h3 className="text-lg font-extrabold tracking-tight text-[var(--heading)]">
                {item.title}
              </h3>

              {/* Short red line under card titles (--accent) */}
              <div
                aria-hidden="true"
                className="my-3 h-[3px] w-10 bg-[var(--accent)]"
              />

              <p className="text-sm leading-relaxed text-[var(--body-text)]">
                {item.description}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
