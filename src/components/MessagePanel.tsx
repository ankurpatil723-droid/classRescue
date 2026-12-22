import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  HelpCircle,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { EXAMPLE_MESSAGES } from "@/lib/data";
import { MAX_MESSAGE_LENGTH } from "@/lib/parser";
import type { ParsedDisruptionResult } from "@/lib/types";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from "./ui/primitives";

interface MessagePanelProps {
  message: string;
  onMessageChange: (val: string) => void;
  onAnalyse: (overrideMessage?: string) => void;
  isAnalysing: boolean;
  error: string | null;
  clarification: {
    originalMessage: string;
    parsed: ParsedDisruptionResult;
  } | null;
  onClarificationReply: (reply: string) => void;
  onDismissClarification: () => void;
}

export function MessagePanel({
  message,
  onMessageChange,
  onAnalyse,
  isAnalysing,
  error,
  clarification,
  onClarificationReply,
  onDismissClarification,
}: MessagePanelProps) {
  const [replyInput, setReplyInput] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!message.trim() || isAnalysing) return;
    onAnalyse();
  }

  function handleReplySubmit(e: FormEvent) {
    e.preventDefault();
    if (!replyInput.trim() || isAnalysing) return;
    const val = replyInput.trim();
    setReplyInput("");
    onClarificationReply(val);
  }

  function handleChipClick(example: string) {
    onMessageChange(example);
    onAnalyse(example);
  }

  const remaining = MAX_MESSAGE_LENGTH - message.length;

  return (
    <Card className="border-[#EFE9D8]">
      <CardHeader>
        <CardTitle>
          <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          What went wrong today?
        </CardTitle>
        <div className="my-1.5 h-[2px] w-8 bg-[var(--accent)]" aria-hidden="true" />
        <p className="text-xs text-[var(--body-text)] sm:text-sm">
          Type in English or Hinglish. The parser converts it to JSON; plain
          TypeScript schedules and validates everything.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="disruption-input" className="sr-only">
              Describe today&apos;s timetable disruption
            </label>
            <Textarea
              id="disruption-input"
              value={message}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(e) => onMessageChange(e.target.value)}
              placeholder='e.g. "Patil sir is on leave after 11" or "Lab 2 PCs are down today"'
              disabled={isAnalysing}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  if (message.trim() && !isAnalysing) onAnalyse();
                }
              }}
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Ctrl+Enter to analyse</span>
              <span className={remaining < 30 ? "font-semibold text-[#F97316]" : ""}>
                {message.length}/{MAX_MESSAGE_LENGTH}
              </span>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!message.trim() || isAnalysing}
          >
            {isAnalysing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analysing...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Analyse
              </>
            )}
          </Button>
        </form>

        {/* Example chips */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Quick examples
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_MESSAGES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={isAnalysing}
                onClick={() => handleChipClick(example)}
                className="rounded-[4px] border border-[#EFE9D8] bg-[var(--page-bg)] px-2.5 py-1.5 text-left text-xs font-semibold text-[var(--heading)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--hero-bg)] disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        {/* Error alert */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 animate-fade-in"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Clarification prompt */}
        {clarification && (
          <div
            role="region"
            aria-label="Clarification needed"
            className="space-y-3 rounded-lg border-2 border-[var(--primary)] bg-[var(--hero-bg)]/45 p-4 animate-fade-in"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <HelpCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                    Clarification needed
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--heading)]">
                    {clarification.parsed.question}
                  </p>
                  <p className="mt-1 text-xs text-[var(--body-text)]">
                    Original: &ldquo;{clarification.originalMessage}&rdquo;
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissClarification}
                aria-label="Dismiss clarification"
                className="rounded-md p-1 text-slate-500 hover:bg-orange-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {clarification.parsed.options &&
              clarification.parsed.options.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {clarification.parsed.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={isAnalysing}
                      onClick={() => onClarificationReply(opt)}
                      className="rounded-[4px] border border-[var(--primary)] bg-[var(--card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--heading)] shadow-sm transition-colors hover:bg-[var(--hero-bg)] disabled:opacity-50"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

            <form onSubmit={handleReplySubmit} className="flex gap-2">
              <input
                type="text"
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                placeholder="Or type your answer..."
                maxLength={120}
                className="h-9 flex-1 rounded-[4px] border border-[#DFD8C5] bg-[var(--card-bg)] px-3 text-sm text-[var(--heading)] placeholder:text-[#8A8B9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              />
              <Button
                type="submit"
                size="sm"
                variant="accent"
                disabled={!replyInput.trim() || isAnalysing}
              >
                Send
              </Button>
            </form>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

