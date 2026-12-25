import { useEffect, useId, useState, type ReactNode } from "react";
import { Ban, CheckCircle2, ChevronRight, CircleDashed, CircleDot, Hourglass, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { DARK_HAIRLINES } from "@/lib/chat/partStyles";
import { runLiveness } from "../../../../supabase/functions/_shared/runLiveness";
import { runsOfStep, statusWord, stepNote, summarizeProcess, type ProcessLineProps, type ProcessStep } from "./processSummary";

/**
 * The process line (ai-agents.md §30.6, §21.2) — a plan as ONE line.
 *
 * It replaces the always-open plan card on the page, the phone and the
 * floating bubble: the line names the state the plan is in, and a chevron
 * opens the full step list for a reader who wants it.
 *
 * THE LAW OF THIS FILE: every word on the line is a state somebody reported.
 * The plan's steps and their status words come from the `chat_plans` row; a
 * run's progress is `runLiveness()` over the `simulation_runs` rows the
 * surface has read; "2 of 4" is a count of those rows. Nothing here is timed,
 * inferred or advanced by a clock — the only clock is the one `runLiveness`
 * is handed, to say how long a run row has sat where it is. A run row that
 * has not been read is absent, and the line then makes no claim about it.
 *
 * Waiting is a visible state and never a spinner (§21.2): no mark of the
 * plan line animates. (The in-flight line's dot below pulses — a request
 * really is in flight then.) The status is always a printed word; the mark
 * and its tone sit beside it and are never the only carrier (§17.2).
 *
 * A pure view: no fetching and no client. `PlanCard` is the connected
 * wrapper that reads the rows and hands them in; the words themselves are
 * `summarizeProcess` (processSummary.ts), so this file only formats.
 */

const KICKER = "font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground";
const ALERT_TONE = "text-[#8a2a30] dark:text-red-400";

/* ── marks: static, beside the word, never the only carrier ───────────── */

const STEP_MARKS: Record<string, { Icon: typeof CheckCircle2; className: string }> = {
  pending: { Icon: CircleDashed, className: "text-muted-foreground" },
  active: { Icon: CircleDot, className: "text-indigo-600 dark:text-indigo-400" },
  done: { Icon: CheckCircle2, className: "text-emerald-700 dark:text-emerald-400" },
  failed: { Icon: XCircle, className: "text-destructive" },
  refused: { Icon: Ban, className: "text-muted-foreground" },
  awaiting_approval: { Icon: Hourglass, className: "text-amber-700 dark:text-amber-400" },
  awaiting_run: { Icon: Hourglass, className: "text-indigo-600 dark:text-indigo-400" },
  closed: { Icon: Ban, className: "text-muted-foreground" },
};

/** A stepper segment's tone, by the status word the plan row reports. */
const SEGMENT_TONE: Record<string, string> = {
  done: "bg-emerald-600 dark:bg-emerald-500",
  active: "bg-indigo-500 dark:bg-indigo-400",
  awaiting_run: "bg-indigo-500 dark:bg-indigo-400",
  awaiting_approval: "bg-amber-500 dark:bg-amber-400",
  failed: "bg-red-600 dark:bg-red-500",
};
const isCurrent = (status: string) => status === "awaiting_approval" || status === "awaiting_run" || status === "active";

/**
 * The plan's steps as a stepper under the line while it is in flight (owner
 * design 2026-12-05): one segment per step of the plan ROW, toned by the
 * status word the row reports and by nothing else — no clock fills it — and,
 * where the line is 560px or wider, the step's own label under its segment.
 * It repeats what the line ("step 2 of 3") and the opened list say in words,
 * so it is hidden from assistive technology, and its colour is never the only
 * carrier of a state (§17.2).
 */
function Stepper({ steps }: { steps: ProcessStep[] }) {
  if (steps.length < 2) return null;
  return (
    // Not a list: the step LIST is the opened panel's, for every reader.
    <div aria-hidden="true" data-stepper="" className="flex gap-1 px-3 pb-2">
      {steps.map((s) => (
        <div key={s.id} data-step-status={s.status} className="min-w-0 flex-1">
          <span className={cn("block h-[3px] rounded-full", SEGMENT_TONE[s.status] ?? "bg-[--zinc-border]")} />
          <span
            className={cn(
              "mt-1 hidden text-[11px] leading-[1.35] [text-wrap:pretty] [@container_(min-width:560px)]:block",
              isCurrent(s.status) ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {s.label}
          </span>
        </div>
      ))}
    </div>
  );
}

function StepList({ plan, runs, stepRuns, proposals, applyErrors, now }: ProcessLineProps) {
  return (
    // aria-live: a step transition is announced politely (§21.2).
    <ol aria-live="polite" className="m-0 mt-1.5 list-none space-y-1.5 p-0">
      {plan.steps.map((s) => {
        const mark = STEP_MARKS[s.status] ?? STEP_MARKS.pending;
        const refs = s.status === "awaiting_run" ? runsOfStep(s, stepRuns) : [];
        const proposal = s.status === "awaiting_approval" && s.ref?.proposal_id ? proposals?.[s.ref.proposal_id] : undefined;
        return (
          <li key={s.id} className="flex items-start gap-2 text-[12.5px] leading-[1.45]">
            <mark.Icon aria-hidden="true" className={cn("mt-[3px] h-3.5 w-3.5 shrink-0", mark.className)} />
            <span className="min-w-0 flex-1 [text-wrap:pretty]">
              <span className="text-foreground">{s.label}</span>
              {/* The status word is always printed — never the mark alone. */}
              <span className={cn("ml-2", KICKER)}>{statusWord(s.status)}</span>
              {proposal ? <span className="ml-2 text-[11.5px] text-muted-foreground">proposal: {proposal}</span> : null}
              {stepNote(s, { proposals, applyErrors }) ? (
                <span className="text-muted-foreground"> — {stepNote(s, { proposals, applyErrors })}</span>
              ) : null}
              {refs.map((ref, i) => {
                const row = runs?.[ref.run_id];
                const live = row ? runLiveness(row, now) : null;
                return (
                  <span key={ref.run_id} className="block text-[11.5px] text-muted-foreground">
                    {refs.length > 1 ? <span>run {i + 1} of {refs.length} · </span> : null}
                    {ref.label ? <span className="text-foreground">{ref.label} · </span> : null}
                    {live ? (
                      <span className={cn(live.state !== "moving" && live.state !== "terminal" && ALERT_TONE)}>{live.line}</span>
                    ) : (
                      <span>not read yet</span>
                    )}
                  </span>
                );
              })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * `toolActivity`: the turn's own tool-activity row, when the turn that carries
 * this plan has one. It sits in the opened list, under the steps, instead of
 * as a second process row beside the line ("Step 2 of 3" a few pixels above
 * "Analyzed project data · 2 steps" read as two counts of one thing; §30.6:
 * the line replaces the activity row).
 *
 * `quiet`: nothing is drawn while the plan waits for an approval (section 37).
 */
export function ProcessLine({ toolActivity, quiet = false, ...props }: ProcessLineProps & { toolActivity?: ReactNode; quiet?: boolean }) {
  const { plan } = props;
  const [open, setOpen] = useState(false);
  const panelId = useId() + "-steps";
  const summary = summarizeProcess(props);
  const mark = STEP_MARKS[summary.kind] ?? STEP_MARKS.pending;
  // The approval card beside it already says what is waited for.
  if (quiet && summary.kind === "awaiting_approval") return null;
  const stalled = summary.details.some((d) => d.alert) && summary.kind === "awaiting_run";

  return (
    <div
      role="region"
      aria-label={"Plan: " + plan.title}
      data-process-state={summary.kind}
      className={cn(
        "my-2 w-full min-w-0 [container-type:inline-size]",
        DARK_HAIRLINES,
        // In flight it is a hairline row on the plan class's rail; finished,
        // it is a quiet line of text.
        summary.secondary
          ? "border-t border-[--zinc-border]"
          : "rounded-sm border border-[--hair-border] border-l-2 border-l-indigo-500 bg-background dark:border-l-indigo-400",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 text-left text-[12.5px] leading-[1.45] md:min-h-0",
          summary.secondary ? "py-1.5 text-muted-foreground hover:text-foreground md:py-1" : "px-3 py-2 md:py-1.5",
        )}
      >
        <ChevronRight aria-hidden="true" className={cn("h-3 w-3 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
        {!summary.secondary && (
          <mark.Icon aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", stalled ? ALERT_TONE : mark.className)} />
        )}
        {/* The words wrap; where the line is too narrow for both, the step
            count drops beneath them. Neither is ever cut short. */}
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          {/* aria-live: the state is announced when it changes (§21.2). */}
          <span aria-live="polite" data-process-line="" className="min-w-0 flex-auto [text-wrap:pretty]">
            <span className={cn("font-medium", !summary.secondary && "text-foreground")}>{summary.state}</span>
            {summary.details.map((d, i) => (
              <span key={i} className={cn(d.alert ? ALERT_TONE : "text-muted-foreground")}>
                <span aria-hidden="true"> · </span>
                {d.text}
              </span>
            ))}
          </span>
          {summary.position ? <span className={cn(KICKER, "ml-auto whitespace-nowrap")}>{summary.position}</span> : null}
        </span>
      </button>
      {/* In flight, the steps at a glance; finished, the line steps back. */}
      {!summary.secondary && !open && <Stepper steps={Array.isArray(plan.steps) ? plan.steps : []} />}
      {open && (
        <div id={panelId} className={cn("pb-2.5", summary.secondary ? "pl-5" : "border-t border-[--hair-border] px-3 pt-2")}>
          <div className="flex flex-wrap items-baseline gap-x-2 text-[12.5px] leading-[1.45]">
            <span className="min-w-0 font-medium text-foreground [text-wrap:pretty]">{plan.title}</span>
            <span className={KICKER}>plan {statusWord(plan.status)}</span>
          </div>
          <StepList {...props} />
          {toolActivity ? <div className="mt-2">{toolActivity}</div> : null}
        </div>
      )}
    </div>
  );
}

/* ── the in-flight line ───────────────────────────────────────────────── */

const elapsedText = (seconds: number) =>
  seconds < 60 ? seconds + " s" : Math.floor(seconds / 60) + " min " + (seconds % 60) + " s";

/**
 * A turn in flight, as one honest line: "Working on it" and the seconds that
 * have really passed since the request left.
 *
 * It names no step. A turn reports nothing until it returns — `send` does not
 * stream — so there is no step to name, and one printed here would be an
 * invention (§30.1 finding U4). The seconds are a clock reading, not a state.
 */
export function InFlightLine({ startedAt, className }: { startedAt?: number | null; className?: string }) {
  // Without a start from the caller, the line's own mount is the start: it is
  // mounted when the request leaves and unmounted when it returns.
  const [mountedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.floor((now - (startedAt ?? mountedAt)) / 1000));
  return (
    <div data-in-flight="" className={cn("flex items-center gap-2 text-[12.5px] leading-[1.45] text-muted-foreground", className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-foreground motion-safe:animate-pulse" />
      {/* The status is announced once; the ticking seconds are not. */}
      <span role="status" className="text-foreground">Working on it</span>
      <span aria-label="elapsed" className="font-mono text-[11px] tabular-nums">{elapsedText(seconds)}</span>
    </div>
  );
}
