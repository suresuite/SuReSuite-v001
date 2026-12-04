// Suite R (ai-agents.md section 30.5): the INDEPENDENT oracle for the decision
// rule of section 30.3 item 2.
//
// WHY THIS FILE EXISTS. "Recommendation correctness" (section 30.4) is
// measured as agreement between the skill's rule and a second statement of
// the same rule written by someone who never read the first. This is that
// second statement. It was written from the ten-row outcome table and its
// prose ALONE: it imports nothing from skills/decisionRule.ts, and its author
// did not open that file, skills/decision.ts, skills/mitigation.ts or
// skills/study.ts. Two independent authors agreeing on every generated study
// is evidence; one author checked against itself is not.
//
// It is deliberately a plain, unoptimised translation: one `if` per row, in
// the order the table lists them, so a reader can hold the table beside the
// code and tick the rows off. Do not make it clever and do not share code
// with the implementation - both would spend the independence it is for.
//
// The ONE shared definition is the 95% t value (tCritical95: a table to 30
// degrees of freedom, then 1.96). It is the definition of "the 95% interval"
// the rule is stated in, not a piece of the rule. Mean, standard deviation
// and pairing are re-stated here.

import { tCritical95 } from "../../skills/common.ts";

// The shapes mirror the signature of decideRecommendation. They are declared
// here rather than imported so the oracle compiles, and its hand-worked cases
// run, whether or not the implementation exists.

export interface OracleArm {
  label: string;
  /** The playbook's stated cost cap; null = none stated. */
  cost: number | null;
  failed?: boolean;
  /** replication index -> KPI value */
  reps: Map<number, number>;
}

export interface OracleTarget {
  op: ">=" | "<=";
  value: number;
}

export interface OracleInput {
  lowerIsBetter: boolean;
  reference: OracleArm;
  strategies: OracleArm[];
  target?: OracleTarget | null;
}

export type OracleOutcome =
  | "recommend"
  | "tie"
  | "none_resolved"
  | "none_helps"
  | "none_needed"
  | "none_meets_target"
  | "incomplete";

export type OracleBasis =
  | "cheapest"
  | "cheapest_meets_target"
  | "equal_cost_larger_effect"
  | "largest_effect_no_costs"
  | null;

export type OracleVerdictWord = "helps" | "worsens" | "not_resolved" | "no_pairs" | "failed";

export interface OracleInterval {
  mean: number;
  ci: number;
  n: number;
}

export interface OracleVerdict {
  label: string;
  verdict: OracleVerdictWord;
  /** strategy minus reference over the replications both share */
  delta: OracleInterval | null;
  /** the arm's mean over ITS OWN replications */
  mean: number | null;
  meetsTarget: boolean | null;
}

export interface OracleResult {
  outcome: OracleOutcome;
  recommended: string[];
  basis: OracleBasis;
  verdicts: OracleVerdict[];
  uncosted: string[];
  /** Which of the ten rows of section 30.3 item 2 applied. Not part of the
   * implementation's result: it lets a generator that forces a row check that
   * it forced THAT row, and lets a failure name the row it is about. */
  row: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
}

// ── statistics, re-stated ───────────────────────────────────────────────────

/** Arithmetic mean; null for no values (there is no mean of nothing). */
export function meanOf(xs: number[]): number | null {
  if (xs.length === 0) return null;
  let sum = 0;
  for (const x of xs) sum += x;
  return sum / xs.length;
}

/** The n-1 sample standard deviation. Needs two values. */
export function sampleSd(xs: number[]): number {
  const m = meanOf(xs) as number;
  let ss = 0;
  for (const x of xs) ss += (x - m) * (x - m);
  return Math.sqrt(ss / (xs.length - 1));
}

/** The replication indices two arms BOTH carry, ascending. */
export function sharedIndices(a: Map<number, number>, b: Map<number, number>): number[] {
  const out: number[] = [];
  for (const k of a.keys()) if (b.has(k)) out.push(k);
  out.sort((x, y) => x - y);
  return out;
}

/** The paired 95% interval of `a` minus `b` over the replications both
 * share. null = "no pairs": fewer than two shared replications, so no
 * interval can be formed. */
export function pairedInterval(a: Map<number, number>, b: Map<number, number>): OracleInterval | null {
  const shared = sharedIndices(a, b);
  if (shared.length < 2) return null;
  const diffs = shared.map((k) => (a.get(k) as number) - (b.get(k) as number));
  const n = diffs.length;
  const mean = meanOf(diffs) as number;
  const ci = (tCritical95(n - 1) * sampleSd(diffs)) / Math.sqrt(n);
  return { mean, ci, n };
}

/** Which side of zero the interval lies on. "Excludes zero" is strict: an
 * interval that touches zero, or the zero-width interval AT zero, does not
 * exclude it and is not resolved. */
export function sideOf(d: OracleInterval, lowerIsBetter: boolean): "helps" | "worsens" | "not_resolved" {
  const lo = d.mean - d.ci;
  const hi = d.mean + d.ci;
  if (lo > 0) return lowerIsBetter ? "worsens" : "helps";
  if (hi < 0) return lowerIsBetter ? "helps" : "worsens";
  return "not_resolved";
}

function meets(mean: number, target: OracleTarget): boolean {
  return target.op === ">=" ? mean >= target.value : mean <= target.value;
}

/** The replications an arm can be read on. A failed run carries no result,
 * so none of its rows is used. And a value that is not a finite number is
 * not a figure a run carries (section 30.2), so that replication is not one
 * the arm has: it is in no mean and in no pair.
 *
 * WHY THE SECOND HALF IS HERE. Section 30.3 item 2 does not mention such a
 * value, and the first oracle read it as a number: one NaN made an arm's
 * interval NaN and the arm "not resolved", and a reference with one infinite
 * value "already met" every target. The reconciliation with the rule chose
 * the other reading for both sides (property R-k; HW-28). */
function usableReps(arm: OracleArm): Map<number, number> {
  const usable = new Map<number, number>();
  if (arm.failed) return usable;
  for (const [index, value] of arm.reps) if (Number.isFinite(value)) usable.set(index, value);
  return usable;
}

/** "The cost its playbook states, or none": a cost that is not a finite
 * number states nothing that can be ordered, so it is none. Read as a
 * number, NaN made "the lowest stated cost" a cost no arm has - a tie that
 * named nobody (property R-k; HW-29). */
function statesCost(arm: OracleArm): boolean {
  return arm.cost !== null && Number.isFinite(arm.cost);
}

/** "A is better than B by a paired interval that excludes zero": the interval
 * of A minus B over THEIR shared replications lies on the helpful side.
 * No pairs = no interval = not better. */
function isBetter(a: OracleArm, b: OracleArm, lowerIsBetter: boolean): boolean {
  const d = pairedInterval(usableReps(a), usableReps(b));
  return d !== null && sideOf(d, lowerIsBetter) === "helps";
}

/** The candidates that are better than EACH of the other candidates. */
function betterThanAllOthers(candidates: OracleArm[], lowerIsBetter: boolean): OracleArm[] {
  return candidates.filter((a) => candidates.every((b) => b === a || isBetter(a, b, lowerIsBetter)));
}

/** "Sorted by name": plain code-unit order, the order Array.prototype.sort
 * gives with no comparator. */
function sortedLabels(arms: OracleArm[]): string[] {
  return arms.map((a) => a.label).sort();
}

// ── the rule ────────────────────────────────────────────────────────────────

export function oracle(input: OracleInput): OracleResult {
  const { lowerIsBetter, reference, strategies } = input;
  const target = input.target ?? null;

  // Verdict per strategy, in the input order of the strategies.
  const verdicts: OracleVerdict[] = strategies.map((s) => {
    if (s.failed) return { label: s.label, verdict: "failed", delta: null, mean: null, meetsTarget: null };
    const own = meanOf([...usableReps(s).values()]);
    const meetsTarget = target !== null && own !== null ? meets(own, target) : null;
    const delta = pairedInterval(usableReps(s), usableReps(reference));
    const verdict: OracleVerdictWord = delta === null ? "no_pairs" : sideOf(delta, lowerIsBetter);
    return { label: s.label, verdict, delta, mean: own, meetsTarget };
  });

  const none = (outcome: OracleOutcome, row: OracleResult["row"]): OracleResult => ({
    outcome, recommended: [], basis: null, verdicts, uncosted: [], row,
  });

  // Row 1 - an arm of the study (the reference included) failed.
  if (reference.failed || strategies.some((s) => s.failed)) return none("incomplete", 1);

  // Row 2 - a target is stated and the reference's mean already meets it.
  const referenceMean = meanOf([...usableReps(reference).values()]);
  if (target !== null && referenceMean !== null && meets(referenceMean, target)) return none("none_needed", 2);

  // Eligible = strategies that help and, with a target, whose mean meets it.
  const helps = strategies.filter((_, i) => verdicts[i].verdict === "helps");
  const eligible = strategies.filter((_, i) =>
    verdicts[i].verdict === "helps" && (target === null || verdicts[i].meetsTarget === true)
  );

  if (eligible.length === 0) {
    // Row 3 - a target is stated while some strategy helps.
    if (target !== null && helps.length > 0) return none("none_meets_target", 3);
    // Row 4 - at least one strategy is not resolved or has no pairs.
    if (verdicts.some((v) => v.verdict === "not_resolved" || v.verdict === "no_pairs")) return none("none_resolved", 4);
    // Row 5 - otherwise: every strategy worsens.
    return none("none_helps", 5);
  }

  const costed = eligible.filter(statesCost);

  if (costed.length > 0) {
    // Rows 6-8 are decided among the eligible strategies that state a cost.
    // An eligible strategy that states none is listed, never ranked on cost.
    let lowest = costed[0].cost as number;
    for (const s of costed) if ((s.cost as number) < lowest) lowest = s.cost as number;
    const atLowest = costed.filter((s) => s.cost === lowest);
    const uncosted = sortedLabels(eligible.filter((s) => !statesCost(s)));

    // Row 6 - one strategy at the lowest stated cost.
    if (atLowest.length === 1) {
      return {
        outcome: "recommend", recommended: [atLowest[0].label],
        basis: target !== null ? "cheapest_meets_target" : "cheapest",
        verdicts, uncosted, row: 6,
      };
    }
    // Row 7 - several at that cost, one better than each of the others.
    const best = betterThanAllOthers(atLowest, lowerIsBetter);
    if (best.length === 1) {
      return {
        outcome: "recommend", recommended: [best[0].label], basis: "equal_cost_larger_effect",
        verdicts, uncosted, row: 7,
      };
    }
    // Row 8 - otherwise: all of them named, sorted by name, none picked.
    return { outcome: "tie", recommended: sortedLabels(atLowest), basis: null, verdicts, uncosted, row: 8 };
  }

  // Row 9 - no eligible strategy states a cost; one is better than each of the others.
  const best = betterThanAllOthers(eligible, lowerIsBetter);
  if (best.length === 1) {
    return {
      outcome: "recommend", recommended: [best[0].label], basis: "largest_effect_no_costs",
      verdicts, uncosted: [], row: 9,
    };
  }
  // Row 10 - otherwise.
  return { outcome: "tie", recommended: sortedLabels(eligible), basis: null, verdicts, uncosted: [], row: 10 };
}

// ── how far a study is from flipping ────────────────────────────────────────

/** The smallest RELATIVE distance between any quantity the rule compares and
 * the boundary it is compared against: an interval edge against zero, an
 * arm's mean against the target. 1 = nowhere near; 0 = on the line.
 *
 * WHY: two correct implementations sum in different orders and differ in the
 * sixteenth digit. A study whose answer turns on the sixteenth digit can
 * make them disagree with neither being wrong, so the property suite asserts
 * that the generator produced none - it does not skip them silently. */
export function decisionMargin(input: OracleInput): number {
  const target = input.target ?? null;
  let margin = 1;
  const edge = (d: OracleInterval | null) => {
    if (d === null) return;
    const scale = Math.max(Math.abs(d.mean), d.ci);
    if (scale === 0) { margin = 0; return; }
    margin = Math.min(margin, Math.min(Math.abs(d.mean - d.ci), Math.abs(d.mean + d.ci)) / scale);
  };
  const line = (arm: OracleArm) => {
    const m = meanOf([...usableReps(arm).values()]);
    if (target === null || m === null) return;
    const scale = Math.max(Math.abs(m), Math.abs(target.value));
    if (scale === 0) { margin = 0; return; }
    margin = Math.min(margin, Math.abs(m - target.value) / scale);
  };
  line(input.reference);
  for (const s of input.strategies) {
    line(s);
    edge(pairedInterval(usableReps(s), usableReps(input.reference)));
    for (const o of input.strategies) if (o !== s) edge(pairedInterval(usableReps(s), usableReps(o)));
  }
  return margin;
}
