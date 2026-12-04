import { runLiveness, type RunLivenessInput } from "../../../../supabase/functions/_shared/runLiveness";

/**
 * The process line's words, as data (ai-agents.md §30.6, §21.2).
 *
 * `summarizeProcess` turns a plan row, the run rows the surface has read and
 * the bound proposal's status into the ONE line `ProcessLine` prints. It is
 * kept apart from the view so that the view is a formatter and nothing else,
 * and so a test can hold the words without mounting anything.
 *
 * THE LAW OF THIS FILE: every word is a state somebody reported. The steps
 * and their status words come from the `chat_plans` row; a run's progress is
 * `runLiveness()` over the `simulation_runs` rows the surface has read; "2 of
 * 4" is a count of those rows. Nothing is timed, inferred or advanced by a
 * clock — the only clock is the one `runLiveness` is handed, to say how long
 * a run row has sat where it is. A run row that has not been read is absent,
 * and no claim is made about it.
 */

export interface ProcessStep {
  id: string;
  label: string;
  status: string;
  note?: string;
  ref?: { proposal_id?: string; run_id?: string };
}

export interface ProcessPlan {
  plan_id?: string;
  title: string;
  status: string;
  steps: ProcessStep[];
}

/** One run a step waits on, as the applied proposal lists it. */
export interface ProcessRunRef {
  run_id: string;
  /** The arm's own label, when the proposal names one. */
  label?: string;
}

export interface ProcessLineProps {
  plan: ProcessPlan;
  /** Run rows the surface has read, by run id. Absent = not read: never guessed. */
  runs?: Record<string, RunLivenessInput | undefined>;
  /** The runs a waiting step waits on, by step id, in the order the applied
   * proposal lists them. Without an entry the step's own `ref.run_id` is the
   * one run it waits on. */
  stepRuns?: Record<string, ProcessRunRef[]>;
  /** The bound proposal's status word, by proposal id. */
  proposals?: Record<string, string | undefined>;
  /** The bound proposal's stored `apply_error`, by proposal id: the reason
   * the card prints beside Retry. Absent or null = the card prints none. */
  applyErrors?: Record<string, string | null | undefined>;
  /** The clock `runLiveness` reads (ms). The caller owns it. */
  now: number;
}

export type ProcessKind =
  | "awaiting_approval"
  | "awaiting_run"
  | "active"
  | "pending"
  | "refused"
  | "failed"
  | "done"
  | "closed";

export interface ProcessDetail {
  text: string;
  /** A run row that is not moving: printed in the alert tone as well. */
  alert?: boolean;
}

export interface ProcessSummary {
  kind: ProcessKind;
  /** The state, as printed. */
  state: string;
  /** What follows it on the line, each printed as given. */
  details: ProcessDetail[];
  /** "step 2 of 3" — a count of the plan row's own steps. */
  position: string | null;
  /** Finished, one way or another: the line steps back. */
  secondary: boolean;
}

const isOpenRun = (status: string) => status === "queued" || status === "running";
export const statusWord = (status: string) => status.replace(/_/g, " ");
const sentence = (word: string) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word);
const stepCount = (n: number) => n + (n === 1 ? " step" : " steps");
/** A step's note, when it is written for a reader. A skill plan parks the
 * question it will resume with in its answer step's note behind a `skill:`
 * marker (project-ai-chat/skills/runner.ts skillNote); that is the server's
 * bookkeeping, not a reason, and it is not printed. */
export const readerNote = (note: string | undefined) => (note && !note.startsWith("skill:") ? note : undefined);

/** What the line says about a failed step whose proposal card says why.
 * Fixed words: the card owns the reason (§4.6 — it prints the apply error
 * beside Retry, or its own Rejected / Expired), so the line never restates it
 * and never words one of its own. Printed the same on the page, the phone and
 * the bubble. */
export const CARD_OWNS_REASON = "the proposal card says why";

type CardRows = Pick<ProcessLineProps, "proposals" | "applyErrors">;

/** A step that failed ON a proposal card that prints the reason itself, as
 * the card's row says: rejected, expired, or approved with a stored
 * `apply_error`. Only then is the step's note the card's reason rather than
 * the line's. An approved card with no `apply_error` says "applying…" — the
 * daily-quota refusal leaves it exactly there, writing its reason only to the
 * step (review finding ui-F2) — and a card not read yet says nothing the line
 * can vouch for; in both the line prints the note the server wrote. */
const failedOnCard = (step: ProcessStep, cards: CardRows = {}) => {
  const id = step.ref?.proposal_id;
  if (step.status !== "failed" || !id) return false;
  const status = cards.proposals?.[id];
  if (status === "rejected" || status === "expired") return true;
  return status === "approved" && Boolean(cards.applyErrors?.[id]);
};

/** The note the opened step list prints beside a step, if any. */
export function stepNote(step: ProcessStep, cards: CardRows = {}): string | undefined {
  return failedOnCard(step, cards) ? CARD_OWNS_REASON : readerNote(step.note);
}

/** The runs a step waits on: the applied proposal's list, else its own ref. */
export function runsOfStep(step: ProcessStep, stepRuns?: Record<string, ProcessRunRef[]>): ProcessRunRef[] {
  const listed = stepRuns?.[step.id];
  if (listed && listed.length > 0) return listed;
  return step.ref?.run_id ? [{ run_id: step.ref.run_id }] : [];
}

function runState(
  step: ProcessStep,
  runs: ProcessLineProps["runs"],
  stepRuns: ProcessLineProps["stepRuns"],
  now: number,
): { state: string; details: ProcessDetail[] } {
  const refs = runsOfStep(step, stepRuns);
  const total = refs.length;
  const rows = refs.map((r) => runs?.[r.run_id]);
  // A row that has not been read is not counted and not described.
  if (total === 0 || rows.some((r) => !r)) {
    return { state: total > 1 ? "Waiting on " + total + " runs" : "Waiting on the run", details: [] };
  }
  const read = rows as RunLivenessInput[];
  const at = read.findIndex((r) => isOpenRun(String(r.status)));
  if (at === -1) {
    // Every row says it ended. What the bound run's row says is printed.
    const last = runLiveness(read[read.length - 1], now);
    return {
      state: total > 1 ? "All " + total + " runs ended" : "Run ended",
      details: [{ text: last.line }],
    };
  }
  const ended = read.filter((r) => !isOpenRun(String(r.status))).length;
  const row = read[at];
  const live = runLiveness(row, now);
  const running = String(row.status) === "running";
  const state =
    total > 1
      ? running
        ? "Running " + (ended + 1) + " of " + total
        : "Run " + (ended + 1) + " of " + total + " queued"
      : running
        ? "Running"
        : "Run queued";
  return { state, details: [{ text: live.line, alert: live.state !== "moving" }] };
}

/**
 * The one line, as data. Exported so a test can hold the words without
 * mounting anything, and so the view below is a formatter and nothing else.
 */
export function summarizeProcess({ plan, runs, stepRuns, proposals, applyErrors, now }: ProcessLineProps): ProcessSummary {
  const steps = Array.isArray(plan.steps) ? plan.steps : [];
  const count = stepCount(steps.length);
  const positionOf = (step: ProcessStep) => "step " + (steps.indexOf(step) + 1) + " of " + steps.length;

  if (plan.status === "done") {
    return { kind: "done", state: "Done", details: [{ text: count }], position: null, secondary: true };
  }
  if (plan.status === "abandoned" || plan.status === "expired") {
    return { kind: "closed", state: sentence(statusWord(plan.status)), details: [{ text: count }], position: null, secondary: true };
  }

  const failedStep = steps.find((s) => s.status === "failed");
  const current =
    plan.status === "failed"
      ? undefined
      : steps.find((s) => s.status === "awaiting_approval" || s.status === "awaiting_run" || s.status === "active");

  if (!current && (plan.status === "failed" || failedStep)) {
    // The failed state and its REASON, as the server wrote it. The failed
    // step's own label describes what the step was for ("Run it — waits for
    // your approval"), which read as a state between the word and the reason;
    // it stays in the opened list, beside its status. A step that failed with
    // no reason given is named by its label — the line never says less than
    // which step it was.
    //
    // A step that failed on a proposal card that says why (a stored apply
    // error, a rejection) is the exception: the card prints that reason
    // beside Retry, from its own row, so the line says only that the step
    // failed and where the reason is (§30.6: the process as one line; the
    // card keeps its §4.6 contract).
    const reason = readerNote(failedStep?.note);
    const details: ProcessDetail[] = failedStep && failedOnCard(failedStep, { proposals, applyErrors })
      ? [{ text: CARD_OWNS_REASON }]
      : reason
        ? [{ text: reason, alert: true }]
        : failedStep
          ? [{ text: failedStep.label }]
          : [{ text: count }];
    return { kind: "failed", state: "Failed", details, position: failedStep ? positionOf(failedStep) : null, secondary: false };
  }

  if (current?.status === "awaiting_approval") {
    const proposal = current.ref?.proposal_id ? proposals?.[current.ref.proposal_id] : undefined;
    // The bound card's own status is printed once it is anything but waiting.
    const details = proposal && proposal !== "proposed" && proposal !== "draft" ? [{ text: "proposal: " + proposal }] : [];
    return { kind: "awaiting_approval", state: "Waiting for your approval", details, position: positionOf(current), secondary: false };
  }
  if (current?.status === "awaiting_run") {
    const run = runState(current, runs, stepRuns, now);
    return { kind: "awaiting_run", ...run, position: positionOf(current), secondary: false };
  }
  if (current) {
    return { kind: "active", state: "Active", details: [{ text: current.label }], position: positionOf(current), secondary: false };
  }

  const refused = steps.find((s) => s.status === "refused");
  const next = steps.find((s) => s.status === "pending") ?? refused;
  if (next) {
    return {
      kind: next.status === "refused" ? "refused" : "pending",
      state: sentence(statusWord(next.status)),
      details: [{ text: next.label }, ...(readerNote(next.note) ? [{ text: readerNote(next.note)! }] : [])],
      position: positionOf(next),
      secondary: false,
    };
  }
  // No step is open and the plan row has not closed: the row's own word.
  return { kind: "active", state: sentence(statusWord(plan.status || "active")), details: [{ text: count }], position: null, secondary: false };
}

/**
 * §30.6: "when the brief arrives the line folds into layer 2". A message that
 * carries a Decision Brief shows its plan inside the brief's "How this was
 * worked out" layer — but only a plan whose part says it is done. A plan that
 * is still waiting keeps its own line under the answer, because a waiting
 * state is never one click down.
 */
export function isFinishedPlanPart(part: { kind: string; data?: unknown }): boolean {
  return part.kind === "plan" && (part.data as { status?: unknown } | null | undefined)?.status === "done";
}
