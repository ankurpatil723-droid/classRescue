import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "../Logo";

interface NavbarProps {
  onLoginClick: () => void;
  onJoinClick: () => void;
}

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Workflow", href: "#workflow" },
  { label: "Contact", href: "#contact" },
];

export function Navbar({ onLoginClick, onJoinClick }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EFE9D8] bg-[var(--page-bg)]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Logo + Navigation Links */}
        <div className="flex items-center gap-8 lg:gap-10">
          <a
            href="#home"
            className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[var(--heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[4px] px-1"
          >
            <Logo className="h-8 w-8 shrink-0" />
            <span>
              Class<span className="text-[var(--primary)]">Rescue</span>
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-semibold text-[var(--body-text)] transition-colors hover:text-[var(--heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[4px] px-1 py-0.5"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        {/* Right: Login + Orange CTA */}
        <div className="hidden items-center gap-5 md:flex">
          <button
            type="button"
            onClick={onLoginClick}
            className="text-sm font-bold text-[var(--heading)] transition-colors hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[4px] px-2 py-1"
          >
            Login
          </button>

          <button
            type="button"
            onClick={onJoinClick}
            className="inline-flex items-center gap-2 rounded-[4px] bg-[var(--primary)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--heading)] shadow-sm transition-colors hover:bg-[#e67700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
          >
            <span>Get Started</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex items-center justify-center rounded-[4px] p-2 text-[var(--heading)] hover:bg-[var(--hero-bg)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#EFE9D8] bg-[var(--page-bg)] px-4 pb-5 pt-3 shadow-lg md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-[4px] px-3 py-2.5 text-sm font-semibold text-[var(--heading)] hover:bg-[var(--hero-bg)]/60"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#EFE9D8] pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLoginClick();
              }}
              className="w-full rounded-[4px] border border-[var(--primary)] bg-[var(--card-bg)] py-2.5 text-sm font-bold text-[var(--heading)] hover:bg-[var(--hero-bg)]/40"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onJoinClick();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[var(--primary)] py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--heading)] shadow-sm hover:bg-[#e67700]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
