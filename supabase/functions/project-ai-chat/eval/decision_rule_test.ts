// The decision rule, row by row (ai-agents.md section 30.3-2).
//
// decideRecommendation is the ONE place a strategy is picked. Each test
// below is one row of the ten-row table, on a KPI where higher is better
// and again where lower is better - the direction is an input, and a rule
// that only worked one way would recommend the harmful arm on a cost KPI.
//
// The values are small hand-made replications so every interval can be
// checked by eye: a strategy that adds a constant has a paired difference
// with a zero half-width; one that adds noise has an interval spanning zero.

import { assert, assertEquals } from "./harness/asserts.ts";
import { decideRecommendation, type RuleArm, type RuleInput } from "../skills/decisionRule.ts";
import { pairedDelta } from "../skills/common.ts";
import { outcomeWording, type StudyFacts } from "../skills/brief.ts"; // decision-DEC-5

const REF = [0.80, 0.82, 0.84, 0.81, 0.83];
/** Alternating noise: mean 0.002, far inside its own interval. */
const NOISE = [0.03, -0.03, 0.03, -0.03, 0.01];

function arm(label: string, values: number[], cost: number | null = null, failed = false): RuleArm {
  return { label, cost, failed, reps: new Map(values.map((v, i) => [i + 1, v])) };
}
const plus = (d: number) => REF.map((v) => v + d);
const noisy = () => REF.map((v, i) => v + NOISE[i]);

/** The same study on a KPI where LOWER is better: every value negated, and a
 * target mirrored with it. The rule must reach the same outcome. */
function mirrored(input: RuleInput): RuleInput {
  const flip = (a: RuleArm): RuleArm => ({ ...a, reps: new Map([...a.reps].map(([k, v]) => [k, -v])) });
  return {
    lowerIsBetter: !input.lowerIsBetter,
    reference: flip(input.reference),
    strategies: input.strategies.map(flip),
    target: input.target ? { op: input.target.op === ">=" ? "<=" : ">=", value: -input.target.value } : input.target,
  };
}

/** Run a study both ways and require the same outcome, names and basis. */
function both(input: RuleInput) {
  const up = decideRecommendation(input);
  const down = decideRecommendation(mirrored(input));
  assertEquals(
    { outcome: down.outcome, recommended: down.recommended, basis: down.basis, uncosted: down.uncosted, verdicts: down.verdicts.map((v) => v.verdict) },
    { outcome: up.outcome, recommended: up.recommended, basis: up.basis, uncosted: up.uncosted, verdicts: up.verdicts.map((v) => v.verdict) },
    "the lower-is-better mirror of the study reaches another result",
  );
  return up;
}
const study = (strategies: RuleArm[], target?: RuleInput["target"], reference = arm("No recovery", REF)): RuleInput =>
  ({ lowerIsBetter: false, reference, strategies, target });

Deno.test("rule verdicts: helps, worsens, not resolved, no pairs - from the paired interval against the reference", () => {
  const r = both(study([
    arm("helps", plus(0.05)),
    arm("worsens", plus(-0.05)),
    arm("noise", noisy()),
    { label: "one-pair", cost: null, reps: new Map([[1, 0.9]]) },
  ]));
  assertEquals(r.verdicts.map((v) => v.verdict), ["helps", "worsens", "not_resolved", "no_pairs"]);
  assertEquals(r.verdicts.map((v) => v.label), ["helps", "worsens", "noise", "one-pair"], "verdicts keep the input order");
  // The delta IS pairedDelta over the shared replications; the mean is the arm's own.
  assertEquals(r.verdicts[0].delta, pairedDelta(arm("x", plus(0.05)).reps, arm("r", REF).reps));
  assertEquals(r.verdicts[3].delta, null);
  assertEquals(r.verdicts[3].mean, 0.9);
  assertEquals(r.verdicts[0].meetsTarget, null, "no target was stated");
});

Deno.test("rule verdicts: pairing uses only the replications both arms share", () => {
  // The strategy holds replications 3..7; the reference 1..5. Shared: 3, 4, 5.
  const s: RuleArm = { label: "late", cost: 1, reps: new Map([[3, 0.94], [4, 0.91], [5, 0.93], [6, 0.10], [7, 0.10]]) };
  const r = decideRecommendation(study([s]));
  assertEquals(r.verdicts[0].delta?.n, 3);
  assert(Math.abs(r.verdicts[0].delta!.mean - 0.1) < 1e-12, "the two unshared replications are not in the difference");
  assert(Math.abs(r.verdicts[0].mean! - (0.94 + 0.91 + 0.93 + 0.1 + 0.1) / 5) < 1e-12, "the mean is over the arm's OWN replications");
});

Deno.test("rule row 1: a failed arm - a strategy or the reference - makes the study incomplete; nothing is recommended", () => {
  const a = both(study([arm("good", plus(0.05), 10), arm("dead", [], 5, true)]));
  assertEquals([a.outcome, a.recommended, a.basis], ["incomplete", [], null]);
  assertEquals(a.verdicts.map((v) => v.verdict), ["helps", "failed"]);
  const b = both(study([arm("good", plus(0.05), 10)], null, arm("No recovery", [], null, true)));
  assertEquals(b.outcome, "incomplete");
  // Row 1 comes before row 2: a target the reference would meet changes nothing.
  assertEquals(both(study([arm("dead", [], 5, true)], { op: ">=", value: 0.5 })).outcome, "incomplete");
});

Deno.test("rule row 1: rows a failed arm left behind are not read - nothing helps or worsens against a reference that failed", () => {
  // A reference that died part-way and left three of its five rows. "good"
  // shares all three and would read as helping by a clean +0.05.
  const dead: RuleArm = { label: "No recovery", cost: null, failed: true, reps: new Map([[1, 0.80], [2, 0.82], [3, 0.84]]) };
  const r = both(study([arm("good", plus(0.05), 10)], null, dead));
  assertEquals(r.outcome, "incomplete");
  assertEquals(r.verdicts.map((v) => [v.verdict, v.delta]), [["no_pairs", null]], "no strategy is paired with a failed run");
  // The same for a strategy: its leftover rows give no mean and no interval.
  const s = both(study([arm("good", plus(0.05), 10), { label: "dead", cost: 5, failed: true, reps: new Map([[1, 0.99], [2, 0.99]]) }], { op: ">=", value: 0.5 }));
  assertEquals([s.verdicts[1].verdict, s.verdicts[1].delta, s.verdicts[1].mean, s.verdicts[1].meetsTarget], ["failed", null, null, null]);
});

Deno.test("rule: an arm with no replication has no mean and no answer to the target - it is not said to miss it", () => {
  const r = both(study([arm("unmeasured", [], 1), arm("strong", plus(0.10), 50000)], { op: ">=", value: 0.9 }));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["strong"], "cheapest_meets_target"]);
  assertEquals([r.verdicts[0].verdict, r.verdicts[0].mean, r.verdicts[0].meetsTarget], ["no_pairs", null, null]);
  assertEquals(r.verdicts[1].meetsTarget, true);
  // A reference with no replication does not "already meet" a target.
  const blind = both(study([arm("strong", plus(0.10), 50000)], { op: ">=", value: 0.5 }, arm("No recovery", [])));
  assertEquals([blind.outcome, blind.verdicts[0].verdict], ["none_resolved", "no_pairs"]);
});

Deno.test("rule: a value or a cost that is not a finite number is not there", () => {
  // One NaN replication is dropped from the pairs and from the arm's mean.
  const values = plus(0.05);
  values[4] = NaN;
  const r = decideRecommendation(study([arm("holed", values, 10)]));
  assertEquals([r.outcome, r.recommended, r.verdicts[0].delta?.n], ["recommend", ["holed"], 4]);
  assert(Math.abs(r.verdicts[0].mean! - (0.85 + 0.87 + 0.89 + 0.86) / 4) < 1e-12, "the mean is over the four numbers");
  // An infinite value in the reference does not meet a target.
  const ref = [...REF];
  ref[0] = Infinity;
  assertEquals(decideRecommendation(study([arm("good", plus(0.05), 10)], { op: ">=", value: 0.99 }, arm("No recovery", ref))).outcome, "none_meets_target");
  // A cost of NaN or infinity states nothing: the arm is listed as uncosted.
  for (const bad of [NaN, Infinity, -Infinity]) {
    const c = both(study([arm("strong", plus(0.10), bad), arm("modest", plus(0.04), 20000)]));
    assertEquals([c.outcome, c.recommended, c.basis, c.uncosted], ["recommend", ["modest"], "cheapest", ["strong"]], `cost ${bad}`);
  }
});

Deno.test("rule row 2: a stated target the reference already meets - no response is needed", () => {
  const r = both(study([arm("good", plus(0.05), 10)], { op: ">=", value: 0.82 }));
  assertEquals([r.outcome, r.recommended], ["none_needed", []]);
  // Exactly at the target counts as meeting it; just above it does not.
  const mean = REF.reduce((x, y) => x + y, 0) / REF.length;
  assertEquals(decideRecommendation(study([arm("good", plus(0.05), 10)], { op: ">=", value: mean })).outcome, "none_needed");
  assertEquals(decideRecommendation(study([arm("good", plus(0.05), 10)], { op: ">=", value: mean + 1e-9 })).outcome, "recommend");
});

Deno.test("rule row 3: a strategy helps but none that helps meets the target", () => {
  const r = both(study([arm("small", plus(0.02), 10), arm("noise", noisy(), 1)], { op: ">=", value: 0.9 }));
  assertEquals([r.outcome, r.recommended], ["none_meets_target", []]);
  assertEquals(r.verdicts[0].meetsTarget, false);
});

Deno.test("rule row 4: nothing helps and a difference is unresolved (or has no pairs) - no winner is named", () => {
  const r = both(study([arm("noise", noisy(), 1), arm("worse", plus(-0.05), 2)]));
  assertEquals([r.outcome, r.recommended, r.basis], ["none_resolved", [], null]);
  const n = both(study([{ label: "one-pair", cost: 1, reps: new Map([[1, 0.99]]) }, arm("worse", plus(-0.05), 2)]));
  assertEquals(n.outcome, "none_resolved");
  // With a target and nothing that helps, row 3 does not apply: still unresolved.
  assertEquals(both(study([arm("noise", noisy(), 1)], { op: ">=", value: 0.9 })).outcome, "none_resolved");
});

Deno.test("rule row 5: every strategy worsens", () => {
  const r = both(study([arm("worse", plus(-0.05), 1), arm("worst", plus(-0.1), 2)]));
  assertEquals([r.outcome, r.recommended], ["none_helps", []]);
});

Deno.test("rule row 6: the cheapest strategy that measurably helps - not the most effective, never a cheaper one that does not help", () => {
  const r = both(study([
    arm("strong", plus(0.10), 50000),
    arm("modest", plus(0.04), 20000),
    arm("cheap-noise", noisy(), 100),
    arm("cheap-harm", plus(-0.05), 1),
  ]));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["modest"], "cheapest"]);
  assertEquals(r.uncosted, []);
});

Deno.test("rule row 6 with a target: the cheapest that helps AND meets it; a cheaper arm that helps but misses is passed over", () => {
  const r = both(study(
    [arm("strong", plus(0.10), 50000), arm("modest", plus(0.04), 20000)],
    { op: ">=", value: 0.9 },
  ));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["strong"], "cheapest_meets_target"]);
  assertEquals(r.verdicts.map((v) => v.meetsTarget), [true, false]);
});

Deno.test("rule rows 6-8: an eligible strategy that states no cost is listed as uncosted, never ranked on cost", () => {
  const r = both(study([arm("strong", plus(0.10), null), arm("modest", plus(0.04), 20000), arm("also", plus(0.06), null)]));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["modest"], "cheapest"]);
  assertEquals(r.uncosted, ["also", "strong"], "sorted ascending");
});

Deno.test("rule row 7: equal lowest cost - the one measurably better than each of the others", () => {
  const r = both(study([arm("b", plus(0.04), 100), arm("a", plus(0.09), 100), arm("dear", plus(0.2), 900)]));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["a"], "equal_cost_larger_effect"]);
});

Deno.test("rule row 8: equal lowest cost and no measurable difference - a tie, all named, sorted, none picked", () => {
  const z = REF.map((v, i) => v + 0.05 + NOISE[i] / 10);
  const r = both(study([arm("zeta", z, 100), arm("alpha", plus(0.05), 100), arm("dear", plus(0.2), 900)]));
  assertEquals([r.outcome, r.recommended, r.basis], ["tie", ["alpha", "zeta"], null]);
  // The order of the strategy arms never changes the outcome.
  const swapped = decideRecommendation(study([arm("dear", plus(0.2), 900), arm("alpha", plus(0.05), 100), arm("zeta", z, 100)]));
  assertEquals([swapped.outcome, swapped.recommended], ["tie", ["alpha", "zeta"]]);
});

Deno.test("rule row 9: no eligible strategy states a cost - ranked on effect alone", () => {
  const r = both(study([arm("small", plus(0.03)), arm("large", plus(0.09)), arm("priced-noise", noisy(), 5)]));
  assertEquals([r.outcome, r.recommended, r.basis], ["recommend", ["large"], "largest_effect_no_costs"]);
  assertEquals(r.uncosted, [], "nothing was decided on cost");
  // One eligible strategy with no cost is better than each of the (no) others.
  const one = both(study([arm("only", plus(0.03))]));
  assertEquals([one.outcome, one.recommended, one.basis], ["recommend", ["only"], "largest_effect_no_costs"]);
});

Deno.test("rule row 10: no stated cost and no measurable difference between them - a tie", () => {
  const z = REF.map((v, i) => v + 0.05 + NOISE[i] / 10);
  const r = both(study([arm("zeta", z), arm("alpha", plus(0.05))]));
  assertEquals([r.outcome, r.recommended, r.basis], ["tie", ["alpha", "zeta"], null]);
});

Deno.test("rule: costs compare by exact numeric equality, and a cost of zero is a stated cost", () => {
  const near = both(study([arm("a", plus(0.05), 100), arm("b", plus(0.09), 100.0000001)]));
  assertEquals([near.outcome, near.recommended, near.basis], ["recommend", ["a"], "cheapest"]);
  const free = both(study([arm("free", plus(0.02), 0), arm("paid", plus(0.09), 10)]));
  assertEquals(free.recommended, ["free"]);
});

Deno.test("rule: an exact zero difference excludes nothing - a mirror of the reference is not resolved, twins tie", () => {
  // On common random numbers a response that changes nothing returns the
  // reference's values exactly: the interval is the single point 0.
  const m = both(study([arm("mirror", [...REF], 0), arm("modest", plus(0.04), 20000)]));
  assertEquals(m.verdicts[0].verdict, "not_resolved");
  assertEquals([m.verdicts[0].delta?.mean, m.verdicts[0].delta?.ci], [0, 0]);
  assertEquals([m.outcome, m.recommended], ["recommend", ["modest"]], "the free arm that does nothing is not the cheapest that helps");
  assertEquals(both(study([arm("mirror", [...REF], 0)])).outcome, "none_resolved");
  // Two identical arms are not better than each other, in either order.
  for (const order of [["b-twin", "a-twin"], ["a-twin", "b-twin"]]) {
    const t = both(study(order.map((label) => arm(label, plus(0.05), 100))));
    assertEquals([t.outcome, t.recommended, t.basis], ["tie", ["a-twin", "b-twin"], null]);
    const u = both(study(order.map((label) => arm(label, plus(0.05)))));
    assertEquals([u.outcome, u.recommended, u.basis], ["tie", ["a-twin", "b-twin"], null]);
  }
});

Deno.test("rule: adding an arm that does nothing changes no recommendation", () => {
  const base = [arm("strong", plus(0.10), 50000), arm("modest", plus(0.04), 20000)];
  const a = decideRecommendation(study(base));
  const b = decideRecommendation(study([...base, arm("null", noisy(), 1)]));
  assertEquals([b.outcome, b.recommended, b.basis], [a.outcome, a.recommended, a.basis]);
});

Deno.test("rule: pure - the same input twice gives the same result and the input is not touched", () => {
  const input = study([arm("b", plus(0.04), 100), arm("a", plus(0.09), 100)]);
  const before = JSON.stringify(input.strategies.map((s) => [s.label, [...s.reps]]));
  assertEquals(decideRecommendation(input), decideRecommendation(input));
  assertEquals(JSON.stringify(input.strategies.map((s) => [s.label, [...s.reps]])), before);
});

// ── the words say only what the rule compared (decision-DEC-5) ──────────────


function wordingOf(input: RuleInput, costs: Record<string, number | null>, target: StudyFacts["target"]): string {
  const rule = decideRecommendation(input);
  const facts = {
    kpi: { label: "fill rate" },
    target,
    rule,
    resolve: null,
    strategies: input.strategies.map((s) => ({ label: s.label, cost: costs[s.label] ?? null })),
  } as unknown as StudyFacts;
  return outcomeWording(facts).reason;
}
const repsOf = (xs: number[]) => new Map(xs.map((x, i) => [i + 1, x]));
const armOf = (label: string, xs: number[], cost: number | null = null): RuleArm => ({ label, cost, failed: false, reps: repsOf(xs) });

Deno.test("DEC-5 (a): with a target, row 9 never claims a paired comparison it did not make", () => {
  const reference = armOf("No recovery", [0.80, 0.81, 0.79, 0.80, 0.82]);
  const A = armOf("A", [0.90, 0.92, 0.89, 0.91, 0.93]);
  const B = armOf("B", [0.90, 0.89, 0.90, 0.88, 0.92]);
  // A - B spans zero: they are NOT separated; only A meets the target.
  const ab = pairedDelta(A.reps, B.reps)!;
  assert(ab.mean - ab.ci < 0, "the probe needs an unresolved A - B");
  const target = { text: "fill rate ≥ 0.905", value: 0.905, op: ">=" as const };
  for (const bCost of [null, 5000]) {
    const reason = wordingOf({ lowerIsBetter: false, reference, strategies: [A, { ...B, cost: bCost }], target: { op: ">=", value: 0.905 } }, { B: bCost }, target);
    assert(!/measurably larger than each of the others/.test(reason), reason);
    assert(!/No strategy that measurably helps states a cost/.test(reason), reason);
    assert(/only strategy that measurably helps and meets the target/.test(reason), reason);
  }
});

Deno.test("DEC-5 (b): a three-way tie does not claim that no pair differs", () => {
  const reference = armOf("No recovery", [0.80, 0.80, 0.80, 0.80, 0.80]);
  const A = armOf("A", [0.92, 0.93, 0.90, 0.95, 0.91], 20000);
  const B = armOf("B", [0.90, 0.91, 0.88, 0.93, 0.89], 20000);
  const C = armOf("C", [0.95, 0.85, 0.97, 0.86, 0.93], 20000);
  const rule = decideRecommendation({ lowerIsBetter: false, reference, strategies: [A, B, C], target: null });
  assertEquals(rule.outcome, "tie");
  const reason = wordingOf({ lowerIsBetter: false, reference, strategies: [A, B, C], target: null }, { A: 20000, B: 20000, C: 20000 }, null);
  assert(!/no paired difference between them excludes zero/.test(reason), reason);
  assert(/none is measurably better than each of the others/.test(reason), reason);
});
