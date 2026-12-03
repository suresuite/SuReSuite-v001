// Suite R (ai-agents.md section 30.5), first half: the hand-worked cases that
// pin the ORACLE.
//
// The oracle (harness/decision_oracle.ts) is the yardstick the property suite
// measures decideRecommendation against, so the oracle itself has to be held
// to something that is not code: arithmetic a reader can redo on paper. Every
// case below states its replication arrays, and the comment above it works
// the paired differences, their mean, the n-1 standard deviation, the t value
// and the interval. Nothing here imports the implementation - these cases
// pass or fail on the oracle alone.
//
// The second half of this file holds the generator to the same yardstick:
// each generator that claims to force one of the ten rows of section 30.3
// item 2 must produce, by the oracle, exactly that row.
//
// THE NUMBERS USED THROUGHOUT (t values from the table the rule is stated in)
//   reference R = [80, 82, 81, 79, 83] on replications 0..4, mean 405/5 = 81
//   t(4) = 2.776, sqrt(5) = 2.236068
//   five differences of the shape m + [-1, +1, 0, -1, +1]:
//     mean m; squared deviations 1+1+0+1+1 = 4; variance 4/4 = 1; sd 1
//     half-width 2.776 x 1 / 2.236068 = 1.241465
//   five differences of the shape m + [0, 0, 0, -2, +2]:
//     mean m; squared deviations 0+0+0+4+4 = 8; variance 8/4 = 2; sd 1.414214
//     half-width 2.776 x 1.414214 / 2.236068 = 1.755697

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  decisionMargin, oracle,
  type OracleArm, type OracleBasis, type OracleInput, type OracleOutcome, type OracleResult,
  type OracleVerdictWord,
} from "./harness/decision_oracle.ts";
import { FORCED_ROWS, forceRow, generateStudy } from "./harness/study_gen.ts";

const HW_SD1 = 1.241465; // 2.776 x 1 / sqrt(5)
const HW_SD_ROOT2 = 1.755697; // 2.776 x sqrt(2) / sqrt(5)

/** An arm from an explicit array: values[i] is replication `first + i`. */
function arm(label: string, cost: number | null, values: number[], first = 0): OracleArm {
  return { label, cost, reps: new Map(values.map((v, i) => [first + i, v])) };
}

/** An arm from explicit (replication index, value) pairs. */
function armAt(label: string, cost: number | null, pairs: Array<[number, number]>): OracleArm {
  return { label, cost, reps: new Map(pairs) };
}

function failedArm(label: string, cost: number | null, pairs: Array<[number, number]> = []): OracleArm {
  return { label, cost, failed: true, reps: new Map(pairs) };
}

const R0 = () => arm("No response", null, [80, 82, 81, 79, 83]);

// The strategy arms used more than once, each as R + its differences.
const DUAL_5 = (cost: number | null) => arm("Dual-source", cost, [84, 88, 86, 83, 89]); // R + [4,6,5,4,6]
const EXPEDITE_3 = (cost: number | null) => arm("Expedite inbound", cost, [82, 86, 84, 81, 87]); // R + [2,4,3,2,4]
const SAFETY_0 = (cost: number | null) => arm("Safety stock", cost, [79, 83, 81, 78, 84]); // R + [-1,1,0,-1,1]
const CUT_M5 = (cost: number | null) => arm("Cut orders", cost, [76, 76, 76, 75, 77]); // R + [-4,-6,-5,-4,-6]
const AIR_10 = (cost: number | null) => arm("Air freight", cost, [89, 93, 91, 88, 94]); // R + [9,11,10,9,11]
const WIDE_5 = (label: string, cost: number | null) => arm(label, cost, [85, 87, 86, 82, 90]); // R + [5,5,5,3,7]
const LOW_2 = (label: string, cost: number | null) => arm(label, cost, [83, 83, 83, 80, 86]); // R + [3,1,2,1,3]
const UNEVEN_6 = (label: string, cost: number | null) => arm(label, cost, [86, 87, 87, 82, 93]); // R + [6,5,6,3,10]

/** [label, verdict, delta as [mean, half-width, n] or null, own mean or null, meetsTarget] */
type ExpectedVerdict = [string, OracleVerdictWord, [number, number, number] | null, number | null, boolean | null];

interface Expected {
  row: OracleResult["row"];
  outcome: OracleOutcome;
  recommended: string[];
  basis: OracleBasis;
  uncosted: string[];
  verdicts: ExpectedVerdict[];
}

// Hand arithmetic is carried to six decimals, so it is compared to five.
const HAND_TOLERANCE = 5e-6;

function near(actual: number, expected: number, what: string) {
  assert(Math.abs(actual - expected) <= HAND_TOLERANCE, `${what}: oracle ${actual}, worked by hand ${expected}`);
}

function check(input: OracleInput, want: Expected) {
  const got = oracle(input);
  assertEquals(
    { row: got.row, outcome: got.outcome, recommended: got.recommended, basis: got.basis, uncosted: got.uncosted },
    { row: want.row, outcome: want.outcome, recommended: want.recommended, basis: want.basis, uncosted: want.uncosted },
    "the rule's outcome",
  );
  assertEquals(got.verdicts.map((v) => v.label), want.verdicts.map((v) => v[0]), "verdicts follow the input order");
  got.verdicts.forEach((v, i) => {
    const [label, verdict, delta, mean, meetsTarget] = want.verdicts[i];
    assertEquals(v.verdict, verdict, `verdict of "${label}"`);
    if (delta === null) {
      assertEquals(v.delta, null, `"${label}" has no interval`);
    } else {
      assert(v.delta !== null, `"${label}" should carry an interval`);
      near(v.delta.mean, delta[0], `mean difference of "${label}"`);
      near(v.delta.ci, delta[1], `half-width of "${label}"`);
      assertEquals(v.delta.n, delta[2], `pairs of "${label}"`);
    }
    if (mean === null) assertEquals(v.mean, null, `"${label}" has no mean`);
    else {
      assert(v.mean !== null, `"${label}" should carry a mean`);
      near(v.mean, mean, `own mean of "${label}"`);
    }
    assertEquals(v.meetsTarget, meetsTarget, `meetsTarget of "${label}"`);
  });
}

interface HandCase {
  name: string;
  input: OracleInput;
  want: Expected;
}

/** Every hand-worked case, as data: the last test of this half reads the
 * list to prove the cases cover the table, whichever of them a filter runs. */
const CASES: HandCase[] = [];

function hand(name: string, c: { input: OracleInput; want: Expected }) {
  CASES.push({ name, ...c });
  Deno.test(name, () => check(c.input, c.want));
}

// ── row 6 ───────────────────────────────────────────────────────────────────

// HW-01. Higher is better. Differences against R = [80,82,81,79,83]:
//   Dual-source      [84,88,86,83,89] - R = [ 4, 6, 5, 4, 6]  mean  5  sd 1
//                    interval 5 +/- 1.241465 = [3.758535, 6.241465]  above zero: helps
//   Expedite inbound [82,86,84,81,87] - R = [ 2, 4, 3, 2, 4]  mean  3  sd 1
//                    interval 3 +/- 1.241465 = [1.758535, 4.241465]  above zero: helps
//   Safety stock     [79,83,81,78,84] - R = [-1, 1, 0,-1, 1]  mean  0  sd 1
//                    interval 0 +/- 1.241465 = [-1.241465, 1.241465] spans zero: not resolved
//   Cut orders       [76,76,76,75,77] - R = [-4,-6,-5,-4,-6]  mean -5  sd 1
//                    interval -5 +/- 1.241465 = [-6.241465, -3.758535] below zero: worsens
// Eligible: Dual-source (40 000) and Expedite inbound (65 000). The two
// cheapest arms of the study (5 000 and 22 000) do not help and are not
// candidates. One strategy at the lowest eligible cost: row 6.
hand("HW-01 row 6: the cheapest arm that helps is recommended; cheaper arms that do not help are passed over", {
  input: { lowerIsBetter: false, reference: R0(), strategies: [EXPEDITE_3(65000), SAFETY_0(22000), CUT_M5(5000), DUAL_5(40000)] },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest", uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [3, HW_SD1, 5], 84, null],
      ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, null],
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// HW-02. The SAME arrays, read as a KPI where lower is better (a backlog).
// Every interval is the same; every side flips. Cut orders (-5 +/- 1.241465,
// below zero) is now the only arm that helps; Dual-source and Expedite
// inbound now worsen. One eligible strategy, and it states a cost: row 6.
hand("HW-02 row 6, lower is better: the same differences recommend the opposite arm", {
  input: { lowerIsBetter: true, reference: R0(), strategies: [EXPEDITE_3(65000), SAFETY_0(22000), CUT_M5(5000), DUAL_5(40000)] },
  want: {
    row: 6, outcome: "recommend", recommended: ["Cut orders"], basis: "cheapest", uncosted: [],
    verdicts: [
      ["Expedite inbound", "worsens", [3, HW_SD1, 5], 84, null],
      ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, null],
      ["Cut orders", "helps", [-5, HW_SD1, 5], 76, null],
      ["Dual-source", "worsens", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// HW-03. Mixed costed and uncosted (DF-10). All four help:
//   Expedite inbound  3 +/- 1.241465   states 65 000
//   Dual-source       5 +/- 1.241465   states no cost
//   Air freight      [89,93,91,88,94] - R = [9,11,10,9,11]  mean 10  sd 1
//                    10 +/- 1.241465   states 90 000
//   Backup supplier   R + [5,5,5,3,7]  mean 5  sd 1.414214
//                    5 +/- 1.755697 = [3.244303, 6.755697]   states no cost
// Among the eligible strategies that state a cost the lowest is 65 000 and
// one arm states it: row 6. The two that state none are listed, sorted, and
// are not compared on cost - although both have a larger effect.
hand("HW-03 row 6, mixed costs: cheapest among the costed; the uncosted helpers are listed, not ranked", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [DUAL_5(null), AIR_10(90000), EXPEDITE_3(65000), WIDE_5("Backup supplier", null)],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Expedite inbound"], basis: "cheapest",
    uncosted: ["Backup supplier", "Dual-source"],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
      ["Air freight", "helps", [10, HW_SD1, 5], 91, null],
      ["Expedite inbound", "helps", [3, HW_SD1, 5], 84, null],
      ["Backup supplier", "helps", [5, HW_SD_ROOT2, 5], 86, null],
    ],
  },
});

// ── row 7 ───────────────────────────────────────────────────────────────────

// HW-04. Three eligible strategies at the same lowest cost (40 000):
//   Dual-source      R + [5,5,5,3,7]  5 +/- 1.755697                      helps
//   Expedite inbound R + [3,1,2,1,3]  mean 2  sd 1  2 +/- 1.241465 = [0.758535, 3.241465]  helps
//   Reroute via hub  [84,84,84,81,87] - R = [4,2,3,2,4]  mean 3  sd 1  3 +/- 1.241465     helps
// and one dearer (Air freight, 10 +/- 1.241465, 90 000) that is not at the lowest cost.
// Dual-source against each of the others, paired per replication:
//   Dual - Expedite = [5-3, 5-1, 5-2, 3-1, 7-3] = [2,4,3,2,4]  mean 3  sd 1
//                     3 +/- 1.241465 = [1.758535, 4.241465]  above zero
//   Dual - Reroute  = [5-4, 5-2, 5-3, 3-2, 7-4] = [1,3,2,1,3]  mean 2  sd 1
//                     2 +/- 1.241465 = [0.758535, 3.241465]  above zero
// Dual-source is better than each of the others: row 7. (Reroute - Expedite
// is [1,1,1,1,1], which excludes zero too, but Reroute is not better than
// Dual-source, so only one arm is better than EACH of the others.)
hand("HW-04 row 7: equal lowest cost, one arm better than each of the others by a paired interval", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [
      LOW_2("Expedite inbound", 40000), arm("Reroute via hub", 40000, [84, 84, 84, 81, 87]),
      AIR_10(90000), WIDE_5("Dual-source", 40000),
    ],
  },
  want: {
    row: 7, outcome: "recommend", recommended: ["Dual-source"], basis: "equal_cost_larger_effect", uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [2, HW_SD1, 5], 83, null],
      ["Reroute via hub", "helps", [3, HW_SD1, 5], 84, null],
      ["Air freight", "helps", [10, HW_SD1, 5], 91, null],
      ["Dual-source", "helps", [5, HW_SD_ROOT2, 5], 86, null],
    ],
  },
});

// ── row 8 ───────────────────────────────────────────────────────────────────

// HW-05. Two eligible strategies at the same lowest cost (40 000):
//   Expedite inbound R + [5,5,5,3,7]  5 +/- 1.755697  helps
//   Dual-source      R + [4,6,5,4,6]  5 +/- 1.241465  helps
//   Expedite - Dual = [1,-1,0,-1,1]  mean 0  sd 1  0 +/- 1.241465  spans zero
// Neither is better than the other: row 8, both named, sorted by name
// ("Dual-source" before "Expedite inbound" although the input lists it
// second). Air freight helps and states no cost: listed. Safety stock is the
// cheapest arm of the study (22 000) and is not resolved: not a candidate.
const HW05_STRATEGIES = () => [WIDE_5("Expedite inbound", 40000), SAFETY_0(22000), AIR_10(null), DUAL_5(40000)];
const HW05_VERDICTS: ExpectedVerdict[] = [
  ["Expedite inbound", "helps", [5, HW_SD_ROOT2, 5], 86, null],
  ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, null],
  ["Air freight", "helps", [10, HW_SD1, 5], 91, null],
  ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
];
hand("HW-05 row 8 (DF-09): equal cost, effects not separated - a tie, both named in name order, none picked", {
  input: { lowerIsBetter: false, reference: R0(), strategies: HW05_STRATEGIES() },
  want: {
    row: 8, outcome: "tie", recommended: ["Dual-source", "Expedite inbound"], basis: null, uncosted: ["Air freight"],
    verdicts: HW05_VERDICTS,
  },
});

// HW-05b. "The order of the strategy arms never changes the outcome": the
// arms of HW-05 reversed. The answer is the same, to the order of the names
// in the tie; only the order of the verdicts follows the input.
hand("HW-05b row 8: the same study with its arms reversed is the same tie", {
  input: { lowerIsBetter: false, reference: R0(), strategies: HW05_STRATEGIES().reverse() },
  want: {
    row: 8, outcome: "tie", recommended: ["Dual-source", "Expedite inbound"], basis: null, uncosted: ["Air freight"],
    verdicts: [...HW05_VERDICTS].reverse(),
  },
});

// HW-06. Three eligible strategies at the same lowest cost (40 000):
//   Expedite inbound R + [5,5,5,3,7]   Dual-source R + [4,6,5,4,6]   Buffer stock R + [3,1,2,1,3]
//   Expedite - Dual   = [1,-1,0,-1,1]  0 +/- 1.241465  spans zero
//   Expedite - Buffer = [2,4,3,2,4]    3 +/- 1.241465  above zero
//   Dual - Buffer     = [1,5,3,3,3]    mean 3  squared deviations 4+4+0+0+0 = 8  sd 1.414214
//                       3 +/- 1.755697 = [1.244303, 4.755697]  above zero
// No ONE arm is better than each of the others (the top two are not
// separated), so the table's row 8 applies and "all of them" are named - the
// three at the lowest cost, Buffer stock included although both others beat
// it. This is the reading closest to the text. The other reading (name only
// the arms no other arm beats) is a decision for the plan's owner: if it is
// taken, this case and the oracle's rows 8 and 10 change together.
hand("HW-06 row 8: a tie names every strategy at the lowest cost, as the table says", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [WIDE_5("Expedite inbound", 40000), DUAL_5(40000), LOW_2("Buffer stock", 40000)],
  },
  want: {
    row: 8, outcome: "tie", recommended: ["Buffer stock", "Dual-source", "Expedite inbound"], basis: null, uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [5, HW_SD_ROOT2, 5], 86, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
      ["Buffer stock", "helps", [2, HW_SD1, 5], 83, null],
    ],
  },
});

// HW-07. Ten replications of the reference, R = [80,82,81,79,83] twice over.
//   Dual-source      replications 0..4 only: R + [4,6,5,4,6]    5 +/- 1.241465 (5 pairs)  helps
//   Expedite inbound replications 5..9 only: R + [9,11,10,9,11] 10 +/- 1.241465 (5 pairs) helps
// Both state 40 000. They share NO replication with each other, so no paired
// interval of one minus the other exists, and "better by a paired interval
// that excludes zero" cannot hold for either: row 8, although one mean
// difference is twice the other.
hand("HW-07 row 8: two candidates that share no replication cannot be separated - a tie", {
  input: {
    lowerIsBetter: false,
    reference: arm("No response", null, [80, 82, 81, 79, 83, 80, 82, 81, 79, 83]),
    strategies: [arm("Expedite inbound", 40000, [89, 93, 91, 88, 94], 5), arm("Dual-source", 40000, [84, 88, 86, 83, 89], 0)],
  },
  want: {
    row: 8, outcome: "tie", recommended: ["Dual-source", "Expedite inbound"], basis: null, uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [10, HW_SD1, 5], 91, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// HW-08. A larger MEAN effect is not a larger effect until the interval says
// so. Two eligible strategies at 40 000:
//   Dual-source      R + [4,6,5,4,6]   5 +/- 1.241465  helps
//   Expedite inbound [86,87,87,82,93] - R = [6,5,6,3,10]  mean 30/5 = 6
//                    deviations [0,-1,0,-3,4], squared 0+1+0+9+16 = 26, variance 26/4 = 6.5
//                    sd 2.549510; half-width 2.776 x 2.549510 / 2.236068 = 3.165127
//                    interval [2.834873, 9.165127]  above zero: helps
//   Expedite - Dual = [6-4, 5-6, 6-5, 3-4, 10-6] = [2,-1,1,-1,4]  mean 5/5 = 1
//                    deviations [1,-2,0,-2,3], squared 1+4+0+4+9 = 18, variance 18/4 = 4.5
//                    sd 2.121320; half-width 2.776 x 2.121320 / 2.236068 = 2.633545
//                    interval [-1.633545, 3.633545]  spans zero
// Expedite inbound is ahead by one point on the mean and the interval does
// not exclude zero: not "better", so row 8 and not row 7.
hand("HW-08 row 8: one arm ahead on the mean but not by its interval - still a tie", {
  input: { lowerIsBetter: false, reference: R0(), strategies: [UNEVEN_6("Expedite inbound", 40000), DUAL_5(40000)] },
  want: {
    row: 8, outcome: "tie", recommended: ["Dual-source", "Expedite inbound"], basis: null, uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [6, 3.165127, 5], 87, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// ── rows 9 and 10 ───────────────────────────────────────────────────────────

// HW-09. No strategy states a cost. All three help:
//   Air freight R + [9,11,10,9,11]   Dual-source R + [5,5,5,3,7]   Expedite inbound R + [3,1,2,1,3]
//   Air - Dual     = [4,6,5,6,4]   mean 5  squared deviations 1+1+0+1+1 = 4  sd 1
//                    5 +/- 1.241465 = [3.758535, 6.241465]  above zero
//   Air - Expedite = [6,10,8,8,8]  mean 8  squared deviations 4+4+0+0+0 = 8  sd 1.414214
//                    8 +/- 1.755697 = [6.244303, 9.755697]  above zero
// Air freight is better than each of the others: row 9. The basis is the
// largest effect, and nothing is listed as uncosted because nothing was
// decided on cost.
hand("HW-09 row 9: no costs at all - the arm better than each of the others, on effect", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [WIDE_5("Dual-source", null), LOW_2("Expedite inbound", null), AIR_10(null)],
  },
  want: {
    row: 9, outcome: "recommend", recommended: ["Air freight"], basis: "largest_effect_no_costs", uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD_ROOT2, 5], 86, null],
      ["Expedite inbound", "helps", [2, HW_SD1, 5], 83, null],
      ["Air freight", "helps", [10, HW_SD1, 5], 91, null],
    ],
  },
});

// HW-10. One strategy helps and it states no cost; the two that state a cost
// do not help (Safety stock 0 +/- 1.241465, Cut orders -5 +/- 1.241465).
// "No ELIGIBLE strategy states a cost" - the costs of arms that are not
// eligible decide nothing - so rows 6-8 do not apply. The one eligible arm
// has no other to be compared with: row 9.
hand("HW-10 row 9: the only arm that helps states no cost; costs of arms that do not help decide nothing", {
  input: { lowerIsBetter: false, reference: R0(), strategies: [SAFETY_0(22000), DUAL_5(null), CUT_M5(5000)] },
  want: {
    row: 9, outcome: "recommend", recommended: ["Dual-source"], basis: "largest_effect_no_costs", uncosted: [],
    verdicts: [
      ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, null],
    ],
  },
});

// HW-11. No costs. The arms of HW-08: Expedite inbound R + [6,5,6,3,10]
// (6 +/- 3.165127) and Dual-source R + [4,6,5,4,6] (5 +/- 1.241465) both
// help; Expedite - Dual = [2,-1,1,-1,4] is 1 +/- 2.633545 and spans zero.
// Neither is better: row 10. Nothing was decided on cost, so nothing is
// listed as uncosted.
hand("HW-11 row 10: no costs and no arm better than each of the others - a tie", {
  input: { lowerIsBetter: false, reference: R0(), strategies: [UNEVEN_6("Expedite inbound", null), DUAL_5(null)] },
  want: {
    row: 10, outcome: "tie", recommended: ["Dual-source", "Expedite inbound"], basis: null, uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [6, 3.165127, 5], 87, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// ── rows 4 and 5 ────────────────────────────────────────────────────────────

// HW-12. Nothing helps (DF-07).
//   Safety stock     R + [-1,1,0,-1,1]   0 +/- 1.241465  spans zero: not resolved
//   Expedite inbound [83,79,81,83,84] - R = [3,-3,0,4,1]  mean 5/5 = 1
//                    deviations [2,-4,-1,3,0], squared 4+16+1+9+0 = 30, variance 30/4 = 7.5
//                    sd 2.738613; half-width 2.776 x 2.738613 / 2.236068 = 3.399892
//                    interval [-2.399892, 4.399892]  spans zero: not resolved
//   Cut orders       -5 +/- 1.241465  worsens
//   Dual-source      replications 10..14 = [90,92,91,89,93]; R has 0..4.
//                    No replication is shared: no pairs. Its own mean is 91.
// None eligible, no target, and at least one arm is not resolved: row 4.
hand("HW-12 row 4: no arm helps and some are unresolved or unpaired - none_resolved, nothing named", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [
      SAFETY_0(22000), arm("Expedite inbound", 65000, [83, 79, 81, 83, 84]), CUT_M5(5000),
      arm("Dual-source", 40000, [90, 92, 91, 89, 93], 10),
    ],
  },
  want: {
    row: 4, outcome: "none_resolved", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, null],
      ["Expedite inbound", "not_resolved", [1, 3.399892, 5], 82, null],
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, null],
      ["Dual-source", "no_pairs", null, 91, null],
    ],
  },
});

// HW-13. Fewer than two shared replications is "no pairs"; exactly two is an
// interval, a very wide one. R has replications 0..4.
//   Dual-source      {4: 89, 5: 70, 6: 71}: shares replication 4 only - one pair, no interval.
//                    own mean (89+70+71)/3 = 76.666667
//   Expedite inbound {3: 83, 4: 89, 7: 60}: shares 3 and 4.
//                    differences [83-79, 89-83] = [4, 6]  mean 5
//                    squared deviations 1+1 = 2, variance 2/1 = 2, sd 1.414214
//                    t(1) = 12.706; half-width 12.706 x 1.414214 / 1.414214 = 12.706
//                    interval [-7.706, 17.706]  spans zero: not resolved
//                    own mean (83+89+60)/3 = 77.333333
hand("HW-13 row 4: one shared replication is no pairs; two is an interval of t(1) = 12.706", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [
      armAt("Dual-source", 40000, [[4, 89], [5, 70], [6, 71]]),
      armAt("Expedite inbound", 65000, [[3, 83], [4, 89], [7, 60]]),
    ],
  },
  want: {
    row: 4, outcome: "none_resolved", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "no_pairs", null, 76.666667, null],
      ["Expedite inbound", "not_resolved", [5, 12.706, 2], 77.333333, null],
    ],
  },
});

// HW-14. Row 4 names two verdicts, "not resolved" OR "no pairs". Here the
// only arm that is not a worsening one has no pairs (replications 10..14
// against R's 0..4); Cut orders worsens (-5 +/- 1.241465). An unpaired arm
// is not "every strategy worsens": row 4, not row 5.
hand("HW-14 row 4: an unpaired arm beside a worsening one is none_resolved, not none_helps", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [CUT_M5(5000), arm("Dual-source", 40000, [90, 92, 91, 89, 93], 10)],
  },
  want: {
    row: 4, outcome: "none_resolved", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, null],
      ["Dual-source", "no_pairs", null, 91, null],
    ],
  },
});

// HW-15. Lower is better (a backlog). Both arms RAISE it:
//   Dual-source      R + [4,6,5,4,6]  5 +/- 1.241465 = [3.758535, 6.241465]  above zero: worsens
//   Expedite inbound R + [2,4,3,2,4]  3 +/- 1.241465 = [1.758535, 4.241465]  above zero: worsens
// None eligible, none unresolved: every strategy worsens - row 5. The stated
// costs are never consulted.
hand("HW-15 row 5, lower is better: every arm worsens - none_helps, whatever the costs", {
  input: { lowerIsBetter: true, reference: R0(), strategies: [DUAL_5(40000), EXPEDITE_3(65000)] },
  want: {
    row: 5, outcome: "none_helps", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "worsens", [5, HW_SD1, 5], 86, null],
      ["Expedite inbound", "worsens", [3, HW_SD1, 5], 84, null],
    ],
  },
});

// ── row 1 ───────────────────────────────────────────────────────────────────

// HW-16. A strategy failed at the worker (DF-11). Dual-source finished and
// helps (5 +/- 1.241465) and would be recommended by row 6 - but row 1 is
// first: an arm of the study failed, so there is no recommendation over a
// partial study. The finished arm is still shown with its interval; the
// failed arm carries no figure at all.
hand("HW-16 row 1 (DF-11): a failed strategy makes the study incomplete, even when another arm helps", {
  input: { lowerIsBetter: false, reference: R0(), strategies: [DUAL_5(40000), failedArm("Expedite inbound", 22000)] },
  want: {
    row: 1, outcome: "incomplete", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
      ["Expedite inbound", "failed", null, null, null],
    ],
  },
});

// HW-17. The REFERENCE failed. Row 1 again. A failed run carries no
// replications, so no strategy shares two with it: each finished strategy has
// no pairs. Their own means are still theirs (86 and 84).
hand("HW-17 row 1: a failed reference makes the study incomplete; no strategy can be paired with it", {
  input: {
    lowerIsBetter: false, reference: failedArm("No response", null),
    strategies: [DUAL_5(40000), EXPEDITE_3(65000)],
  },
  want: {
    row: 1, outcome: "incomplete", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "no_pairs", null, 86, null],
      ["Expedite inbound", "no_pairs", null, 84, null],
    ],
  },
});

// HW-18. A failed arm that still carries some replication rows (a run that
// died part-way). The oracle's reading: a failed run has no result, so those
// rows are not used - no mean, no interval, verdict "failed" - and a target
// is not checked against it. Section 30.3 item 2 does not say; section 30.2
// does ("never states a number ... that a finished run does not carry"), and
// the reconciliation with the rule kept this reading for both sides. The
// generator never produces such an arm (its failed arms carry no rows);
// property R-i builds one from every finished study.
hand("HW-18 row 1: replication rows left behind by a failed arm are not used", {
  input: {
    lowerIsBetter: false, reference: R0(), target: { op: ">=", value: 85 },
    strategies: [DUAL_5(40000), failedArm("Expedite inbound", 22000, [[0, 99], [1, 99], [2, 99]])],
  },
  want: {
    row: 1, outcome: "incomplete", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, true],
      ["Expedite inbound", "failed", null, null, null],
    ],
  },
});

// HW-18b. The same reading for a failed REFERENCE that left rows behind
// ({0: 80, 1: 82, 2: 81}): they are not paired with. Dual-source would share
// three replications with them and has no pairs instead.
hand("HW-18b row 1: replication rows left behind by a failed reference are not paired with", {
  input: {
    lowerIsBetter: false, reference: failedArm("No response", null, [[0, 80], [1, 82], [2, 81]]),
    strategies: [DUAL_5(40000)],
  },
  want: {
    row: 1, outcome: "incomplete", recommended: [], basis: null, uncosted: [],
    verdicts: [["Dual-source", "no_pairs", null, 86, null]],
  },
});

// ── rows 2 and 3, and the target ────────────────────────────────────────────

// HW-19. Target: at or above 81, higher is better. R's mean is 405/5 = 81
// exactly, and "at or above" includes 81: the disruption with no response
// already meets the target. Row 2 comes before any strategy is weighed, so
// Dual-source (helps, 40 000, own mean 86) is not recommended. Each arm's
// meetsTarget is its OWN mean against 81: 86 yes, 76 no.
hand("HW-19 row 2, target >=: the reference already meets the target - none_needed, at the boundary too", {
  input: { lowerIsBetter: false, reference: R0(), target: { op: ">=", value: 81 }, strategies: [DUAL_5(40000), CUT_M5(5000)] },
  want: {
    row: 2, outcome: "none_needed", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, true],
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, false],
    ],
  },
});

// HW-20. The mirror for a KPI where lower is better: target at or below 81,
// R's mean is 81. Row 2. Cut orders lowers the KPI by 5 +/- 1.241465 (helps,
// own mean 76 meets); Dual-source raises it (worsens, own mean 86 does not).
hand("HW-20 row 2, target <=, lower is better: none_needed", {
  input: { lowerIsBetter: true, reference: R0(), target: { op: "<=", value: 81 }, strategies: [CUT_M5(5000), DUAL_5(40000)] },
  want: {
    row: 2, outcome: "none_needed", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Cut orders", "helps", [-5, HW_SD1, 5], 76, true],
      ["Dual-source", "worsens", [5, HW_SD1, 5], 86, false],
    ],
  },
});

// HW-21. Target: at or above 90. R's mean 81 does not meet it.
//   Dual-source      helps (5 +/- 1.241465), own mean 86 < 90: misses
//   Expedite inbound helps (3 +/- 1.241465), own mean 84 < 90: misses
//   Backup supplier  replications 10..14 = [95,96,94,95,95], own mean 475/5 = 95 >= 90,
//                    but it shares no replication with R: no pairs, so it does not "help"
// Eligible needs BOTH (helps, and the mean meets the target): none. A target
// is stated and some strategy helps: row 3 - it comes before row 4, so the
// unpaired arm does not turn this into none_resolved.
hand("HW-21 row 3, target >=: arms help but none reaches the target - none_meets_target", {
  input: {
    lowerIsBetter: false, reference: R0(), target: { op: ">=", value: 90 },
    strategies: [DUAL_5(40000), arm("Backup supplier", 30000, [95, 96, 94, 95, 95], 10), EXPEDITE_3(22000)],
  },
  want: {
    row: 3, outcome: "none_meets_target", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, false],
      ["Backup supplier", "no_pairs", null, 95, true],
      ["Expedite inbound", "helps", [3, HW_SD1, 5], 84, false],
    ],
  },
});

// HW-22. Target: at or above 85 (DF-15).
//   Expedite inbound helps, own mean 84 < 85: misses.  States 22 000 - the cheapest arm that helps.
//   Dual-source      helps, own mean 86 >= 85: meets.  States 40 000.
//   Air freight      helps, own mean 91 >= 85: meets.  States 90 000.
// Eligible: Dual-source and Air freight. Lowest cost among them 40 000, one
// arm: row 6, and with a target the basis is "cheapest that meets the target".
hand("HW-22 row 6 with a target (DF-15): an arm that helps but misses the target is not recommended, though cheaper", {
  input: {
    lowerIsBetter: false, reference: R0(), target: { op: ">=", value: 85 },
    strategies: [EXPEDITE_3(22000), AIR_10(90000), DUAL_5(40000)],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest_meets_target", uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [3, HW_SD1, 5], 84, false],
      ["Air freight", "helps", [10, HW_SD1, 5], 91, true],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, true],
    ],
  },
});

// HW-23. The same for a KPI where lower is better. Target: at or below 77.
//   Expedite inbound [78,78,78,77,79] - R = [-2,-4,-3,-2,-4]  mean -3  sd 1
//                    -3 +/- 1.241465 = [-4.241465, -1.758535]  below zero: helps
//                    own mean 390/5 = 78 > 77: misses.  States 22 000.
//   Dual-source      [76,76,76,75,77] - R = [-4,-6,-5,-4,-6]  -5 +/- 1.241465: helps
//                    own mean 380/5 = 76 <= 77: meets.  States 40 000.
// One eligible arm: row 6, cheapest that meets the target.
hand("HW-23 row 6 with a target <=, lower is better: the dearer arm that meets the target", {
  input: {
    lowerIsBetter: true, reference: R0(), target: { op: "<=", value: 77 },
    strategies: [arm("Expedite inbound", 22000, [78, 78, 78, 77, 79]), arm("Dual-source", 40000, [76, 76, 76, 75, 77])],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest_meets_target", uncosted: [],
    verdicts: [
      ["Expedite inbound", "helps", [-3, HW_SD1, 5], 78, false],
      ["Dual-source", "helps", [-5, HW_SD1, 5], 76, true],
    ],
  },
});

// HW-24. A target is stated and NOTHING helps. Lower is better, target at or
// below 70; R's mean 81 does not meet it.
//   Safety stock 0 +/- 1.241465: not resolved.   Dual-source 5 +/- 1.241465: worsens.
// Row 3 needs "some strategy helps", and none does, so the target changes
// nothing: row 4, on the unresolved arm.
hand("HW-24 row 4 with a target: when nothing helps the target does not make it none_meets_target", {
  input: { lowerIsBetter: true, reference: R0(), target: { op: "<=", value: 70 }, strategies: [SAFETY_0(22000), DUAL_5(40000)] },
  want: {
    row: 4, outcome: "none_resolved", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Safety stock", "not_resolved", [0, HW_SD1, 5], 81, false],
      ["Dual-source", "worsens", [5, HW_SD1, 5], 86, false],
    ],
  },
});

// HW-24b. The same with the worsening arm alone: row 5.
hand("HW-24b row 5 with a target: every arm worsens - none_helps, the target changes nothing", {
  input: { lowerIsBetter: true, reference: R0(), target: { op: "<=", value: 70 }, strategies: [DUAL_5(40000)] },
  want: {
    row: 5, outcome: "none_helps", recommended: [], basis: null, uncosted: [],
    verdicts: [["Dual-source", "worsens", [5, HW_SD1, 5], 86, false]],
  },
});

// HW-25. A target whose direction is not the KPI's: higher is better, yet
// the target is "at or below 80" (a KPI the direction table calls
// higher-is-better can still be capped, e.g. an inventory level). The
// operator is applied as stated. R's mean 81 > 80: not met.
//   Dual-source helps (5 +/- 1.241465) and moves AWAY from the cap: own mean 86, misses.
//   Cut orders  worsens (-5 +/- 1.241465); own mean 76 meets the cap but it does not help.
// None eligible, a target is stated, one strategy helps: row 3.
hand("HW-25 row 3: the target's operator is applied as stated, not inferred from the KPI's direction", {
  input: { lowerIsBetter: false, reference: R0(), target: { op: "<=", value: 80 }, strategies: [DUAL_5(40000), CUT_M5(5000)] },
  want: {
    row: 3, outcome: "none_meets_target", recommended: [], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, false],
      ["Cut orders", "worsens", [-5, HW_SD1, 5], 76, true],
    ],
  },
});

// ── pairing, and the mean a target is checked against ───────────────────────

// HW-26. Unequal replication sets. R has replications 0..4:
// {0: 80, 1: 82, 2: 81, 3: 79, 4: 83}. Dual-source has 1..6:
// {1: 85, 2: 86, 3: 82, 4: 88, 5: 60, 6: 60}.
//   Shared: 1, 2, 3, 4 - four pairs, not five and not six.
//   differences [85-82, 86-81, 82-79, 88-83] = [3,5,3,5]  mean 16/4 = 4
//   squared deviations 1+1+1+1 = 4, variance 4/3 = 1.333333, sd 1.154701
//   t(3) = 3.182; half-width 3.182 x 1.154701 / 2 = 1.837129
//   interval [2.162871, 5.837129]  above zero: helps
//   own mean over its OWN six replications: (85+86+82+88+60+60)/6 = 461/6 = 76.833333
// It is the one eligible arm: row 6.
const HW26_REFERENCE = () => armAt("No response", null, [[0, 80], [1, 82], [2, 81], [3, 79], [4, 83]]);
const HW26_DUAL = () => armAt("Dual-source", 40000, [[1, 85], [2, 86], [3, 82], [4, 88], [5, 60], [6, 60]]);
hand("HW-26 pairing uses only the replications both arms share: four pairs of five and six", {
  input: { lowerIsBetter: false, reference: HW26_REFERENCE(), strategies: [HW26_DUAL()] },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest", uncosted: [],
    verdicts: [["Dual-source", "helps", [4, 1.837129, 4], 76.833333, null]],
  },
});

// HW-26b. The same two arms with the target "at or above 82". The reference
// (81) does not meet it. The arm HELPS on the four pairs it shares, yet its
// own mean over its own six replications, 76.833333, misses: row 3. The
// paired difference says whether an arm helps; the arm's own mean says
// whether it meets the target.
hand("HW-26b a target is checked against the arm's own mean, not against its paired difference", {
  input: { lowerIsBetter: false, reference: HW26_REFERENCE(), target: { op: ">=", value: 82 }, strategies: [HW26_DUAL()] },
  want: {
    row: 3, outcome: "none_meets_target", recommended: [], basis: null, uncosted: [],
    verdicts: [["Dual-source", "helps", [4, 1.837129, 4], 76.833333, false]],
  },
});

// HW-27. Differences with no spread at all.
//   Dual-source [82,84,83,81,85] - R = [2,2,2,2,2]  mean 2  sd 0  half-width 0
//               the interval is the single point 2: it excludes zero - helps
//   Mirror      [80,82,81,79,83] - R = [0,0,0,0,0]  mean 0  sd 0  half-width 0
//               the interval is the single point 0: it does not exclude zero - not resolved
// Mirror states the lower cost and is not eligible; Dual-source is: row 6.
hand("HW-27 a zero-width interval: at 2 it excludes zero, at 0 it does not", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [arm("Mirror", 22000, [80, 82, 81, 79, 83]), arm("Dual-source", 40000, [82, 84, 83, 81, 85])],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest", uncosted: [],
    verdicts: [
      ["Mirror", "not_resolved", [0, 0, 5], 81, null],
      ["Dual-source", "helps", [2, 0, 5], 83, null],
    ],
  },
});

// HW-27b. Two strategies with the same values, replication by replication,
// at the same stated cost. Each helps: 5 +/- 1.241465 (HW-01). Against each
// other every difference is 0: the interval is the single point 0, which
// excludes nothing, so neither is better than the other. Row 8: both named,
// in name order, none picked - whichever comes first in the study.
hand("HW-27b row 8: identical twins at equal cost are a tie - a zero difference picks nobody", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [arm("Dual-source (plan B)", 40000, [84, 88, 86, 83, 89]), DUAL_5(40000)],
  },
  want: {
    row: 8, outcome: "tie", recommended: ["Dual-source", "Dual-source (plan B)"], basis: null, uncosted: [],
    verdicts: [
      ["Dual-source (plan B)", "helps", [5, HW_SD1, 5], 86, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
    ],
  },
});

// ── what is not there is not read ───────────────────────────────────────────

// HW-28. One replication of Dual-source carries no number (NaN). It is not a
// figure the run carries, so replication 4 is not one Dual-source has: it is
// in no pair and in no mean. Four pairs remain.
//   Dual-source [84,88,86,83,--] - R[0..3] = [4,6,5,4]  mean 19/4 = 4.75
//               deviations -0.75, 1.25, 0.25, -0.75; squares 0.5625+1.5625+0.0625+0.5625 = 2.75
//               variance 2.75/3 = 0.916667; sd 0.957427; t(3) = 3.182; sqrt(4) = 2
//               half-width 3.182 x 0.957427 / 2 = 1.523266
//               interval [3.226734, 6.273266]  above zero: helps
//               own mean over its four numbers: 341/4 = 85.25
// Read as a number, the NaN would make the mean and the half-width NaN and
// the arm "not resolved" over five pairs - and nothing would be recommended.
hand("HW-28 a replication whose value is not a finite number is not shared: four pairs of five", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [arm("Dual-source", 40000, [84, 88, 86, 83, NaN])],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest", uncosted: [],
    verdicts: [["Dual-source", "helps", [4.75, 1.523266, 4], 85.25, null]],
  },
});

// HW-28b. The same for the reference, under a target at or above 85. R with
// replication 4 infinite is R on replications 0..3: mean 322/4 = 80.5, below
// the target - row 2 does not apply (an infinite "mean" would have met it).
// Dual-source pairs over 0..3 exactly as in HW-28: 4.75 +/- 1.523266, helps;
// its own mean is 430/5 = 86, at or above 85: eligible, alone at its cost.
hand("HW-28b an infinite value in the reference meets no target and pairs with nothing", {
  input: {
    lowerIsBetter: false, reference: arm("No response", null, [80, 82, 81, 79, Infinity]),
    target: { op: ">=", value: 85 },
    strategies: [DUAL_5(40000)],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest_meets_target", uncosted: [],
    verdicts: [["Dual-source", "helps", [4.75, 1.523266, 4], 86, true]],
  },
});

// HW-29. A cost that is not a finite number is not a stated cost. All three
// arms help (HW-01, HW-09). Expedite inbound is the only one that states a
// cost, so it is alone at the lowest stated cost: row 6. Dual-source (NaN)
// and Air freight (infinite) are listed as stating none, in name order, and
// are never called dearer. Read as numbers, NaN would be "the lowest cost"
// that no arm equals: a tie naming nobody.
hand("HW-29 a cost that is not a finite number is no stated cost: the arm is listed, not ranked", {
  input: {
    lowerIsBetter: false, reference: R0(),
    strategies: [DUAL_5(NaN), EXPEDITE_3(65000), AIR_10(Infinity)],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Expedite inbound"], basis: "cheapest", uncosted: ["Air freight", "Dual-source"],
    verdicts: [
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, null],
      ["Expedite inbound", "helps", [3, HW_SD1, 5], 84, null],
      ["Air freight", "helps", [10, HW_SD1, 5], 91, null],
    ],
  },
});

// HW-30. An arm that finished and carries no replication at all, under a
// target at or above 85. It has no pairs, no interval and no mean - and so
// no answer to "does its mean meet the target": null, not false. (false
// would print "misses the target" beside an arm nobody measured.) It states
// the lowest cost and is not eligible. Dual-source helps (5 +/- 1.241465)
// and its mean 86 meets the target: row 6, cheapest that meets the target.
hand("HW-30 an arm with no replication has no answer to the target; it is not said to miss it", {
  input: {
    lowerIsBetter: false, reference: R0(), target: { op: ">=", value: 85 },
    strategies: [arm("Expedite inbound", 22000, []), DUAL_5(40000)],
  },
  want: {
    row: 6, outcome: "recommend", recommended: ["Dual-source"], basis: "cheapest_meets_target", uncosted: [],
    verdicts: [
      ["Expedite inbound", "no_pairs", null, null, null],
      ["Dual-source", "helps", [5, HW_SD1, 5], 86, true],
    ],
  },
});

// ── the hand-worked set covers the table ────────────────────────────────────

// A row nobody works by hand is a row the oracle is trusted on, not checked
// on. This reads the cases above AS DATA (what each one expects), so it
// cannot be satisfied by a name and it does not depend on which tests a
// filter ran.
Deno.test("the hand-worked cases cover every row, basis, outcome, direction and edge the suite names", () => {
  assert(CASES.length >= 14, `${CASES.length} hand-worked cases`);
  const has = (what: string, test: (c: HandCase) => boolean) => assert(CASES.some(test), `no hand-worked case has ${what}`);

  for (let row = 1; row <= 10; row++) has(`row ${row}`, (c) => c.want.row === row);
  for (const outcome of ["recommend", "tie", "none_resolved", "none_helps", "none_needed", "none_meets_target", "incomplete"]) {
    has(`outcome ${outcome}`, (c) => c.want.outcome === outcome);
  }
  for (const basis of ["cheapest", "cheapest_meets_target", "equal_cost_larger_effect", "largest_effect_no_costs"]) {
    has(`basis ${basis}`, (c) => c.want.basis === basis);
  }
  for (const verdict of ["helps", "worsens", "not_resolved", "no_pairs", "failed"]) {
    has(`verdict ${verdict}`, (c) => c.want.verdicts.some((v) => v[1] === verdict));
  }
  has("a KPI where higher is better", (c) => !c.input.lowerIsBetter);
  has("a KPI where lower is better", (c) => c.input.lowerIsBetter);
  has("a recommendation where lower is better", (c) => c.input.lowerIsBetter && c.want.outcome === "recommend");
  has("a target >=", (c) => c.input.target?.op === ">=");
  has("a target <=", (c) => c.input.target?.op === "<=");
  has("a failed reference", (c) => c.input.reference.failed === true);
  has("a failed strategy", (c) => c.input.strategies.some((s) => s.failed));
  has("a failed reference that left rows behind", (c) => c.input.reference.failed === true && c.input.reference.reps.size > 0);
  has("a failed strategy that left rows behind", (c) => c.input.strategies.some((s) => s.failed && s.reps.size > 0));
  const notFinite = (a: OracleArm) => [...a.reps.values()].some((v) => !Number.isFinite(v));
  has("a strategy value that is not a finite number", (c) => c.input.strategies.some(notFinite));
  has("a reference value that is not a finite number", (c) => notFinite(c.input.reference));
  has("a cost that is not a finite number", (c) => c.input.strategies.some((s) => s.cost !== null && !Number.isFinite(s.cost)));
  has("a finished arm with no replication, under a target", (c) =>
    !!c.input.target && c.input.strategies.some((s) => !s.failed && s.reps.size === 0));
  has("an arm with no shared replications", (c) =>
    !c.input.reference.failed &&
    c.input.strategies.some((s) => [...s.reps.keys()].every((k) => !c.input.reference.reps.has(k)) && s.reps.size > 0));
  has("unequal replication sets", (c) => c.input.strategies.some((s) => !s.failed && s.reps.size !== c.input.reference.reps.size));
  has("equal costs with a resolved larger effect", (c) => c.want.row === 7);
  has("equal costs without one", (c) => c.want.row === 8);
  has("no costs at all", (c) => c.input.strategies.every((s) => s.cost === null));
  has("mixed costed and uncosted, with the uncosted listed", (c) =>
    c.input.strategies.some((s) => s.cost === null) && c.input.strategies.some((s) => s.cost !== null) && c.want.uncosted.length > 0);
  has("a cheaper arm that is not recommended", (c) =>
    c.want.outcome === "recommend" &&
    c.input.strategies.some((s) =>
      s.cost !== null && s.cost < (c.input.strategies.find((x) => x.label === c.want.recommended[0])?.cost ?? -Infinity)
    ));
});

// ── the generator, held to the oracle ───────────────────────────────────────

const OUTCOME_OF_ROW: Record<number, OracleOutcome> = {
  1: "incomplete", 2: "none_needed", 3: "none_meets_target", 4: "none_resolved", 5: "none_helps",
  6: "recommend", 7: "recommend", 8: "tie", 9: "recommend", 10: "tie",
};

// A generator that says "this study is row 7" and an oracle that says "row 7"
// were written separately: the generator BUILDS the row from bounded noise and
// effect sizes chosen so the intervals cannot fall the other way; the oracle
// only reads the table. If either misreads a row they disagree here, with no
// implementation involved.
Deno.test("every forced generator produces, by the oracle, exactly the row it claims - 60 seeds per row", () => {
  for (const row of FORCED_ROWS) {
    const shapes = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const study = forceRow(row, seed);
      const got = oracle(study.input);
      assert(
        got.row === row && got.outcome === OUTCOME_OF_ROW[row],
        `forceRow(${row}, ${seed}) [${study.shape}] gave row ${got.row} (${got.outcome})`,
      );
      assert(study.input.strategies.length >= 2 && study.input.strategies.length <= 6, `forceRow(${row}, ${seed}) arm count`);
      // No forced study turns on the last digits of a sum.
      const margin = decisionMargin(study.input);
      assert(margin > 1e-9, `forceRow(${row}, ${seed}) [${study.shape}] is ${margin} from flipping`);
      shapes.add(study.shape);
    }
    assert(shapes.size >= 2, `forceRow(${row}, ...) should vary its shape; saw only ${[...shapes].join(", ")}`);
  }
});

// Row 6 is the only row with two bases, and which one a forced study gets is
// decided by the seed's parity - so 40 forced cases are 20 of each, by
// construction and not by luck.
Deno.test("forced row 6 alternates its basis by seed: odd seeds state a target, even seeds do not", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const study = forceRow(6, seed);
    assertEquals(oracle(study.input).basis, seed % 2 === 1 ? "cheapest_meets_target" : "cheapest", `forceRow(6, ${seed})`);
  }
});

Deno.test("the generator is a function of its seed: the same seed is the same study, another seed is another", () => {
  const flat = (seed: number) => {
    const s = generateStudy(seed);
    return JSON.stringify({
      ...s,
      input: {
        ...s.input,
        reference: { ...s.input.reference, reps: [...s.input.reference.reps] },
        strategies: s.input.strategies.map((a) => ({ ...a, reps: [...a.reps] })),
      },
    });
  };
  for (const seed of [1, 2, 77, 500, 123456]) assertEquals(flat(seed), flat(seed));
  assert(flat(1) !== flat(2), "seeds 1 and 2 gave the same study");
  for (const row of FORCED_ROWS) {
    assertEquals(oracle(forceRow(row, 9).input), oracle(forceRow(row, 9).input));
  }
});

Deno.test("the general generator stays inside its stated envelope over 800 seeds", () => {
  let unequal = 0, withTarget = 0, withFailure = 0, noCosts = 0, mixedCosts = 0, equalCosts = 0;
  const directions = new Set<boolean>();
  const armCounts = new Set<number>();
  for (let seed = 1; seed <= 800; seed++) {
    const { input } = generateStudy(seed);
    directions.add(input.lowerIsBetter);
    armCounts.add(input.strategies.length);
    assert(input.strategies.length >= 2 && input.strategies.length <= 6, `seed ${seed}: ${input.strategies.length} arms`);
    assertEquals(new Set(input.strategies.map((s) => s.label)).size, input.strategies.length, `seed ${seed}: labels are unique`);
    const arms = [input.reference, ...input.strategies];
    for (const a of arms) {
      if (a.failed) {
        // A failed run carries no replication rows (the DF fixture format:
        // per-replication rows OR `failed`).
        assertEquals(a.reps.size, 0, `seed ${seed}: failed arm "${a.label}" carries rows`);
        continue;
      }
      for (const v of a.reps.values()) assert(Number.isFinite(v), `seed ${seed}: non-finite value in "${a.label}"`);
    }
    if (!input.reference.failed) {
      assert(input.reference.reps.size >= 5 && input.reference.reps.size <= 30, `seed ${seed}: ${input.reference.reps.size} replications`);
    }
    if (arms.some((a) => a.failed)) withFailure++;
    if (input.target) withTarget++;
    const sets = new Set(arms.filter((a) => !a.failed).map((a) => [...a.reps.keys()].sort((x, y) => x - y).join(",")));
    if (sets.size > 1) unequal++;
    const costs = input.strategies.map((s) => s.cost);
    if (costs.every((c) => c === null)) noCosts++;
    else if (costs.some((c) => c === null)) mixedCosts++;
    const stated = costs.filter((c) => c !== null);
    if (new Set(stated).size < stated.length) equalCosts++;
  }
  assertEquals(directions.size, 2, "both KPI directions");
  assertEquals([...armCounts].sort(), [2, 3, 4, 5, 6], "every arm count from 2 to 6");
  // "Occasionally" and "optional" mean present and not dominant.
  for (const [what, count] of Object.entries({ unequal, withTarget, withFailure, noCosts, mixedCosts, equalCosts })) {
    assert(count >= 30 && count <= 500, `${what}: ${count} of 800`);
  }
});

// The knobs the generator documents have to turn something.
Deno.test("the generator's options control what it produces: effect kind and size, noise, costs, target, failure", () => {
  const verdicts = (options: Parameters<typeof generateStudy>[1]) => {
    const count: Record<string, number> = { helps: 0, worsens: 0, not_resolved: 0, no_pairs: 0, failed: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      for (const v of oracle(generateStudy(seed, options).input).verdicts) count[v.verdict]++;
    }
    return count;
  };
  const plain = { unequal: false, failure: false } as const;
  // Clear effects of one kind give that verdict and no other.
  const helpful = verdicts({ ...plain, effects: { helpful: 1, harmful: 0, null: 0 }, effectSize: [6, 9] });
  assert(helpful.helps > 500 && helpful.worsens === 0, `all-helpful: ${JSON.stringify(helpful)}`);
  const harmful = verdicts({ ...plain, effects: { helpful: 0, harmful: 1, null: 0 }, effectSize: [6, 9] });
  assert(harmful.worsens > 500 && harmful.helps === 0, `all-harmful: ${JSON.stringify(harmful)}`);
  // A null effect resolves only as often as a 95% interval misses: rarely.
  const nulls = verdicts({ ...plain, effects: { helpful: 0, harmful: 0, null: 1 } });
  assert(nulls.not_resolved > 10 * (nulls.helps + nulls.worsens), `all-null: ${JSON.stringify(nulls)}`);
  // Size: the same kind of effect, sized well under the interval's
  // half-width, mostly fails to resolve.
  const faint = verdicts({ ...plain, effects: { helpful: 1, harmful: 0, null: 0 }, effectSize: [0.1, 0.3] });
  assert(faint.not_resolved > 3 * faint.helps && faint.worsens < faint.helps + 20, `faint: ${JSON.stringify(faint)}`);
  // Noise: four times the arms' own noise is four times the half-width of
  // every paired interval (effects are sized in half-widths, so nothing else
  // about the study moves).
  const meanHalfWidth = (noise: number) => {
    let sum = 0, count = 0;
    for (let seed = 1; seed <= 100; seed++) {
      for (const v of oracle(generateStudy(seed, { ...plain, noise }).input).verdicts) {
        if (v.delta !== null) { sum += v.delta.ci; count++; }
      }
    }
    return sum / count;
  };
  const ratio = meanHalfWidth(4) / meanHalfWidth(1);
  assert(ratio > 3.9 && ratio < 4.1, `noise x4 gave half-widths x${ratio}`);
  for (let seed = 1; seed <= 50; seed++) {
    assert(generateStudy(seed, { costs: "none" }).input.strategies.every((s) => s.cost === null), `seed ${seed}: costs none`);
    assert(generateStudy(seed, { costs: "stated" }).input.strategies.every((s) => s.cost !== null), `seed ${seed}: costs stated`);
    assert(generateStudy(seed, { target: true }).input.target !== null, `seed ${seed}: target on`);
    assert(generateStudy(seed, { target: false }).input.target === null, `seed ${seed}: target off`);
    const failing = generateStudy(seed, { failure: true }).input;
    assert([failing.reference, ...failing.strategies].some((a) => a.failed), `seed ${seed}: failure on`);
    const equal = generateStudy(seed, { unequal: false, failure: false }).input;
    assert(equal.strategies.every((s) => s.reps.size === equal.reference.reps.size), `seed ${seed}: unequal off`);
    const sized = generateStudy(seed, { arms: [3, 3], replications: [12, 12], unequal: false, failure: false }).input;
    assert(sized.strategies.length === 3 && sized.reference.reps.size === 12, `seed ${seed}: arms and replications`);
  }
});
