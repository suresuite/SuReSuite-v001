// The Decision Brief — the `brief` chat message part (ai-agents.md §30.3, §30.6).
//
// ONE definition, read by the server that emits it
// (project-ai-chat/skills/) and by the three chat surfaces that render it
// (src/components/chat/parts/). Pure types and two pure guards: no Deno API,
// no React, so both sides import this file.
//
// THE LAW THIS FILE EXISTS TO HOLD (§4.6 non-negotiable 1, T1): the server
// computes; the client formats and NEVER computes. Every figure a surface
// prints is a `text` field of this payload, written by the same formatter the
// reply text uses. A `raw`/`mean`/`ci` number is here for ONE purpose — to
// place a mark on the interval plot — and is never printed, rounded, summed
// or compared by a client.
//
// A brief is emitted only from finished runs, a stored analysis or a named
// default (T1, T2). It carries its own trust line (T4) and its own limits
// (T3: `assumptions`).

export const DECISION_BRIEF_VERSION = 1 as const;

/** What the decision rule (§30.3-2) concluded. A closed set: a client renders
 * each one with fixed wording and never invents a ninth. */
export type BriefOutcome =
  /** One strategy is recommended by the stated rule. */
  | "recommend"
  /** Two or more strategies cannot be separated by the rule; all are named,
   * none is picked. */
  | "tie"
  /** No strategy's paired interval excludes zero in the helpful direction,
   * and at least one is unresolved: no winner is named. */
  | "none_resolved"
  /** Every compared strategy measurably worsens the KPI. */
  | "none_helps"
  /** A target was stated and the disruption with NO response already meets it. */
  | "none_needed"
  /** A target was stated and no strategy that measurably helps meets it. */
  | "none_meets_target"
  /** An arm of the study failed: the finished arms are shown and NO
   * recommendation is made over a partial study. */
  | "incomplete"
  /** A what-if: the impact against the baseline, no strategies compared. */
  | "impact_only";

export type BriefArmRole =
  /** The no-disruption run the impact is measured against. */
  | "baseline"
  /** The disruption with no response — every strategy is compared to it. */
  | "reference"
  /** The disruption plus one response. */
  | "strategy";

/** The verdict word of one arm on the brief's KPI. */
export type BriefVerdict =
  | "helps"
  | "worsens"
  | "not_resolved"
  /** Fewer than two shared replications: no interval can be formed. */
  | "no_pairs"
  | "reference"
  | "baseline"
  | "failed";

/** A figure as printed, with the number behind it and where it came from. */
export interface BriefFigure {
  /** Exactly what a surface prints. */
  text: string;
  /** For plot placement only; null when the figure is not a finite number. */
  raw: number | null;
  /** The run this figure was read from, when it is one run's. */
  run_id: string | null;
}

/** A difference with its 95% interval. */
export interface BriefInterval {
  /** Exactly what a surface prints, e.g. "+0.052 ± 0.011". */
  text: string;
  /** Plot placement only. */
  mean: number;
  /** Half-width of the 95% interval. Plot placement only. */
  ci: number;
  /** Replications the difference is formed over. */
  n: number;
  /** true = paired per replication on common random numbers; false = a
   * descriptive difference of two means (labelled as such by `basis`). */
  paired: boolean;
  /** Printed beside the interval: "paired, 95%" or "descriptive — not like-for-like". */
  basis: string;
}

export interface BriefArm {
  label: string;
  role: BriefArmRole;
  state: "done" | "failed";
  /** The arm's own mean on the brief's KPI. */
  value: BriefFigure | null;
  /** strategy: this arm minus the reference arm. reference: the reference
   * minus the baseline (the disruption's impact). baseline: null. */
  delta: BriefInterval | null;
  /** The playbook's stated cost cap — stated, never simulated. null = none stated. */
  stated_cost: BriefFigure | null;
  verdict: BriefVerdict;
  /** The verdict as printed: "helps", "makes it worse", "not resolved",
   * "no response", "baseline", "failed", "cannot be compared". */
  verdict_text: string;
  /** With a stated target: does this arm's mean meet it. null = no target,
   * or an arm with no mean (failed, or no replication) — "misses the target"
   * is never printed beside an arm nobody measured. */
  meets_target: boolean | null;
  /** true on the arm(s) the outcome names: one for `recommend`, several for `tie`. */
  recommended: boolean;
}

/** One next step. `send` posts `message` as the user's next chat message
 * (exactly as if typed); `link` navigates inside the app (`href` starts "/"). */
export interface BriefAction {
  id: string;
  label: string;
  kind: "send" | "link";
  message?: string;
  href?: string;
  /** At most one action is primary. */
  primary?: boolean;
}

/** One step that was ACTUALLY taken to produce the brief — reported by the
 * procedure, never inferred or timed by a client. */
export interface BriefStep {
  id: string;
  label: string;
  /** What the step found, in a few words; null when the label says it all. */
  detail: string | null;
  status: "done" | "skipped" | "failed";
}

/** A table shown only on request (layer 3). Cells are printed as given. */
export interface BriefTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface DecisionBriefData {
  version: typeof DECISION_BRIEF_VERSION;
  /** The skill that produced it: "decide" | "mitigation" | "whatif". */
  skill: string;
  /** The persona lens it was asked under (null = none). Colour never encodes
   * the persona (§17.2); this is the kicker text only. */
  persona: { id: string; name: string } | null;

  /** T4 — what this result stands on. */
  trust: {
    /** "model" = every run follows the Validated Model; else exploratory. */
    mode: "model" | "exploratory";
    /** The line as printed: `follows Validated Model "2026Q4 baseline"` or
     * `EXPLORATORY — not a validated result`. */
    text: string;
    model_name: string | null;
    /** Replications per arm the comparison is formed over. */
    replications: number;
    /** Protocol deviations, each as printed (empty = none). */
    deviations: string[];
  };

  /** What was asked, as the procedure understood it. */
  question: {
    /** The disruption, e.g. "S1 down, weeks 22–25 (4 wk)". */
    disruption: string;
    /** The KPI the brief is about. */
    kpi: { key: string; label: string; lower_is_better: boolean };
    /** A stated target on that KPI, or null. `text` is what is printed. */
    target: { text: string; raw: number; op: ">=" | "<=" } | null;
  };

  outcome: BriefOutcome;
  /** The answer in one line: "Recommend: Dual-source S1's two critical parts"
   * / "No strategy shows a measurable effect at 30 replications". */
  headline: string;
  /** One sentence: why, from the rule and the figures. */
  reason: string;
  /** The decision rule applied, as printed (§30.3-2). Empty for `impact_only`. */
  rule: string;
  /** The optional verified interpretation (at most three sentences), added by
   * the turn runner after the verifier passed it; null otherwise. */
  interpretation: string | null;

  /** The KPI at up to three points: baseline, with the disruption, and (for
   * `recommend`) with the recommended strategy. Labels are printed as given. */
  figures: Array<BriefFigure & { label: string }>;

  /** One row per arm: baseline first when it exists, then the reference,
   * then the strategies in the order the rule ranks them. */
  arms: BriefArm[];

  /** Zero or more next steps; the first `primary` one is the button. */
  next_steps: BriefAction[];

  /** Layer 2 — "Show your work", the Steps tab (§30.11). */
  method: BriefStep[];
  /** The collapsed line's text, e.g. "4 runs · 6 steps". */
  method_summary: string;

  /** Layer 2 — "Show your work", the Assumptions tab: every default taken, every protocol
   * deviation, that costs are stated caps and not simulated, what was not
   * tested, any cap on the arms compared (no silent truncation). */
  assumptions: string[];

  /** Layer 3 — evidence shown on request. */
  details: BriefTable[];
  /** Every run the brief read, for the links out (/simulation-lab?run=<id>). */
  runs: Array<{ id: string; label: string }>;
}

const OUTCOMES: ReadonlySet<string> = new Set<BriefOutcome>([
  "recommend", "tie", "none_resolved", "none_helps", "none_needed", "none_meets_target", "incomplete", "impact_only",
]);

/** Is `data` a brief this build can render? A surface that gets `false`
 * renders the message's text instead and never a half-understood brief. */
export function isDecisionBrief(data: unknown): data is DecisionBriefData {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return d.version === DECISION_BRIEF_VERSION &&
    typeof d.headline === "string" &&
    typeof d.outcome === "string" && OUTCOMES.has(d.outcome) &&
    Array.isArray(d.arms) && Array.isArray(d.figures) &&
    Array.isArray(d.method) && Array.isArray(d.assumptions) &&
    !!d.trust && typeof d.trust === "object" &&
    !!d.question && typeof d.question === "object";
}

/** The invariants a brief must hold whatever produced it. Returns the list of
 * violations (empty = sound). Run by the server before it emits one and by
 * the tests of every surface, so a malformed brief is caught where it is made. */
export function briefViolations(b: DecisionBriefData): string[] {
  const out: string[] = [];
  const named = b.arms.filter((a) => a.recommended);
  if (b.outcome === "recommend" && named.length !== 1) out.push("recommend names exactly one arm");
  if (b.outcome === "tie" && named.length < 2) out.push("tie names at least two arms");
  if (b.outcome !== "recommend" && b.outcome !== "tie" && named.length > 0) {
    out.push(`${b.outcome} names no arm`);
  }
  for (const a of named) {
    if (a.role !== "strategy") out.push(`"${a.label}" is named but is not a strategy`);
    if (a.verdict !== "helps") out.push(`"${a.label}" is named but its verdict is ${a.verdict}`);
    if (a.state !== "done") out.push(`"${a.label}" is named but did not finish`);
  }
  if (b.outcome === "incomplete" && !b.arms.some((a) => a.state === "failed")) {
    out.push("incomplete needs a failed arm");
  }
  if (b.outcome !== "incomplete" && b.arms.some((a) => a.state === "failed")) {
    out.push("a failed arm makes the brief incomplete");
  }
  if (b.arms.filter((a) => a.role === "reference").length > 1) out.push("at most one reference arm");
  if (b.arms.filter((a) => a.role === "baseline").length > 1) out.push("at most one baseline arm");
  if (b.next_steps.filter((s) => s.primary).length > 1) out.push("at most one primary next step");
  for (const s of b.next_steps) {
    if (s.kind === "send" && !s.message) out.push(`next step "${s.id}" sends nothing`);
    if (s.kind === "link" && !(s.href ?? "").startsWith("/")) out.push(`next step "${s.id}" links outside the app`);
  }
  if (b.trust.mode === "exploratory" && !/exploratory/i.test(b.trust.text)) {
    out.push("an exploratory brief must say so in its trust line");
  }
  return out;
}
