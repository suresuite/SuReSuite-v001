// The decision rule (ai-agents.md section 30.3-2).
//
// ONE pure function over the per-replication values of a study's arms.
// Nothing else in the system picks a strategy: the decide and mitigation
// skills call it, print the rule it applied, and never let a model's opinion
// stand in for it (section 30.9). No I/O, no clock, no randomness - the same
// input gives the same result, and the order of the strategy arms never
// changes it.
//
// The rule is the ten-row table of section 30.3-2, read top to bottom; the
// first row that applies is the outcome. An independent oracle
// (eval/harness/decision_oracle.ts, written from the spec alone) is compared
// with this file over generated studies (suite R).

import { mean, pairedDelta } from "./common.ts";

export interface RuleArm {
  label: string;
  /** The cost the playbook states (its cost cap), or null when it states none. */
  cost: number | null;
  /** The arm's run failed: the study is incomplete whatever the others show. */
  failed?: boolean;
  /** Replication index -> the KPI's value in that replication. */
  reps: Map<number, number>;
}

export interface RuleInput {
  lowerIsBetter: boolean;
  /** The disruption with no response - every strategy is compared to it. */
  reference: RuleArm;
  strategies: RuleArm[];
  /** A stated target on the KPI ("keep service level at or above 0.95"). */
  target?: { op: ">=" | "<="; value: number } | null;
}

export type RuleOutcome =
  | "recommend"
  | "tie"
  | "none_resolved"
  | "none_helps"
  | "none_needed"
  | "none_meets_target"
  | "incomplete";

export type RuleBasis =
  | "cheapest"
  | "cheapest_meets_target"
  | "equal_cost_larger_effect"
  | "largest_effect_no_costs"
  | null;

export interface RuleVerdict {
  label: string;
  verdict: "helps" | "worsens" | "not_resolved" | "no_pairs" | "failed";
  /** Strategy minus reference over the replications both share. */
  delta: { mean: number; ci: number; n: number } | null;
  /** The arm's mean over ITS OWN replications. */
  mean: number | null;
  /** With a target: does that mean meet it. null = no target was stated, or
   * the arm has no mean to hold against it (it failed, or carries no
   * replication) - an arm nobody measured is not said to miss the target. */
  meetsTarget: boolean | null;
}

export interface RuleResult {
  outcome: RuleOutcome;
  /** [] for none_* and incomplete; one label for recommend; two or more,
   * sorted ascending, for tie. */
  recommended: string[];
  basis: RuleBasis;
  /** One per strategy, in input order. */
  verdicts: RuleVerdict[];
  /** Eligible strategies that state no cost when the outcome was decided
   * among costed ones (rows 6-8): named, never called cheaper or dearer. */
  uncosted: string[];
}

function ownMean(arm: RuleArm): number | null {
  const xs = [...arm.reps.values()].filter((v) => Number.isFinite(v));
  return xs.length > 0 ? mean(xs) : null;
}

/** Does the paired interval of a minus b exclude zero on the helpful side? */
function measurablyBetter(a: RuleArm, b: RuleArm, lowerIsBetter: boolean): boolean {
  const d = pairedDelta(a.reps, b.reps);
  if (!d) return false;
  return lowerIsBetter ? d.mean + d.ci < 0 : d.mean - d.ci > 0;
}

const statesCost = (arm: RuleArm): boolean => arm.cost !== null && arm.cost !== undefined && Number.isFinite(arm.cost);
const byLabel = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function decideRecommendation(input: RuleInput): RuleResult {
  const { lowerIsBetter, reference, strategies } = input;
  const target = input.target ?? null;
  const meets = (m: number | null): boolean | null =>
    target === null || m === null ? null : target.op === ">=" ? m >= target.value : m <= target.value;
  // A failed run carries no result (section 30.2: no number "that a finished
  // run does not carry"). Rows a reference left behind before it died are not
  // paired with, exactly as a failed strategy's rows are not read: otherwise
  // an incomplete study would still say which strategies "help".
  const referenceReps = reference.failed ? new Map<number, number>() : reference.reps;

  const verdicts: RuleVerdict[] = strategies.map((s) => {
    if (s.failed) return { label: s.label, verdict: "failed" as const, delta: null, mean: null, meetsTarget: null };
    const m = ownMean(s);
    const d = pairedDelta(s.reps, referenceReps);
    if (!d) return { label: s.label, verdict: "no_pairs" as const, delta: null, mean: m, meetsTarget: meets(m) };
    const lo = d.mean - d.ci;
    const hi = d.mean + d.ci;
    const helps = lowerIsBetter ? hi < 0 : lo > 0;
    const worsens = lowerIsBetter ? lo > 0 : hi < 0;
    return {
      label: s.label,
      verdict: helps ? "helps" as const : worsens ? "worsens" as const : "not_resolved" as const,
      delta: d,
      mean: m,
      meetsTarget: meets(m),
    };
  });
  const none = (outcome: RuleOutcome): RuleResult => ({ outcome, recommended: [], basis: null, verdicts, uncosted: [] });

  // Row 1: a partial study is never ranked.
  if (reference.failed || strategies.some((s) => s.failed)) return none("incomplete");
  // Row 2: the target is already met with no response.
  if (target !== null && meets(ownMean(reference)) === true) return none("none_needed");

  const helping = strategies.filter((_, i) => verdicts[i].verdict === "helps");
  const eligible = strategies.filter((_, i) =>
    verdicts[i].verdict === "helps" && (target === null || verdicts[i].meetsTarget === true)
  );
  if (eligible.length === 0) {
    // Row 3: something helps, and nothing that helps reaches the target.
    if (target !== null && helping.length > 0) return none("none_meets_target");
    // Row 4: at least one difference could still be real.
    if (verdicts.some((v) => v.verdict === "not_resolved" || v.verdict === "no_pairs")) return none("none_resolved");
    // Row 5: every strategy worsens.
    return none("none_helps");
  }

  /** One of `among` that is measurably better than each of the others. */
  const dominant = (among: RuleArm[]): RuleArm | null =>
    among.find((a) => among.every((b) => b === a || measurablyBetter(a, b, lowerIsBetter))) ?? null;

  const costed = eligible.filter(statesCost);
  if (costed.length > 0) {
    const lowest = Math.min(...costed.map((s) => s.cost as number));
    const cheapest = costed.filter((s) => s.cost === lowest);
    const uncosted = eligible.filter((s) => !statesCost(s)).map((s) => s.label).sort(byLabel);
    // Row 6: one strategy at the lowest stated cost.
    if (cheapest.length === 1) {
      return {
        outcome: "recommend",
        recommended: [cheapest[0].label],
        basis: target !== null ? "cheapest_meets_target" : "cheapest",
        verdicts,
        uncosted,
      };
    }
    // Row 7: several at that cost, one measurably better than each other one.
    const best = dominant(cheapest);
    if (best) return { outcome: "recommend", recommended: [best.label], basis: "equal_cost_larger_effect", verdicts, uncosted };
    // Row 8: they cannot be separated - all named, none picked.
    return { outcome: "tie", recommended: cheapest.map((s) => s.label).sort(byLabel), basis: null, verdicts, uncosted };
  }

  // Row 9: no eligible strategy states a cost - ranked on effect alone.
  const best = dominant(eligible);
  if (best) return { outcome: "recommend", recommended: [best.label], basis: "largest_effect_no_costs", verdicts, uncosted: [] };
  // Row 10.
  return { outcome: "tie", recommended: eligible.map((s) => s.label).sort(byLabel), basis: null, verdicts, uncosted: [] };
}
