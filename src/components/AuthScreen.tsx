import { useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { logInAccount, signUpAccount, type AuthUser } from "@/lib/auth";
import { Logo } from "./Logo";
import { Button, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setIsSubmitting(true);

    try {
      const result =
        mode === "signup"
          ? await signUpAccount({ name, email, password })
          : await logInAccount({ email, password });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (result.needsEmailConfirmation) {
        setInfo(
          `Account created for ${result.user.email}. Check your email to confirm your account, then log in.`
        );
        setMode("login");
        setPassword("");
        return;
      }

      onAuthenticated(result.user);
    } catch {
      setError("Unable to complete authentication. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(next: "signup" | "login") {
    setMode(next);
    setError(null);
    setInfo(null);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--page-bg)] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center">
          <Logo className="h-14 w-14" />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--heading)]">
            Class<span className="text-[var(--primary)]">Rescue</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-[var(--body-text)]">
            Fix today&apos;s timetable in seconds
          </p>
        </div>

        <Card className="border-[#EFE9D8] shadow-[0_12px_32px_-12px_rgba(31,35,64,0.12)]">
          <CardHeader className="space-y-3 pb-4">
            {/* Mode toggle */}
            <div
              className="grid grid-cols-2 rounded-[4px] bg-[var(--page-bg)] p-1 border border-[#EFE9D8]"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`rounded-[4px] py-2 text-sm font-bold transition-colors ${
                  mode === "signup"
                    ? "bg-[var(--primary)] text-[var(--heading)] shadow-sm"
                    : "text-[var(--body-text)] hover:text-[var(--heading)]"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => switchMode("login")}
                className={`rounded-[4px] py-2 text-sm font-bold transition-colors ${
                  mode === "login"
                    ? "bg-[var(--primary)] text-[var(--heading)] shadow-sm"
                    : "text-[var(--body-text)] hover:text-[var(--heading)]"
                }`}
              >
                Log In
              </button>
            </div>

            <div className="pt-1">
              <CardTitle className="text-lg">
                {mode === "signup"
                  ? "Coordinator Registration"
                  : "Welcome back"}
              </CardTitle>
              <div className="my-2 h-[3px] w-10 bg-[var(--accent)]" aria-hidden="true" />
              <p className="text-xs text-[var(--body-text)]">
                {mode === "signup"
                  ? "Enter your name, email, and password to open your timetable dashboard."
                  : "Sign in with your email and password to access your saved timetable."}
              </p>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Prof. Rohan Patil"
                      className="h-11 w-full rounded-[4px] border border-[#DFD8C5] bg-[var(--card-bg)] pl-10 pr-3.5 text-sm text-[var(--heading)] placeholder:text-[#8A8B9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:border-[var(--primary)]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coordinator@college.edu"
                    className="h-11 w-full rounded-[4px] border border-[#DFD8C5] bg-[var(--card-bg)] pl-10 pr-3.5 text-sm text-[var(--heading)] placeholder:text-[#8A8B9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="h-11 w-full rounded-[4px] border border-[#DFD8C5] bg-[var(--card-bg)] pl-10 pr-10 text-sm text-[var(--heading)] placeholder:text-[#8A8B9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {info && (
                <div
                  role="status"
                  className="rounded-[4px] border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
                >
                  {info}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[4px] border border-red-200 bg-red-50 p-3 text-xs font-medium text-[var(--accent)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Please wait...
                  </>
                ) : mode === "signup" ? (
                  "Create Account & Continue"
                ) : (
                  "Log In"
                )}
              </Button>
            </form>

            <p className="mt-4 text-center text-[11px] text-[var(--body-text)]">
              Authenticated securely via Supabase Auth using your public anon key.
              Timetable changes sync locally in this browser.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

