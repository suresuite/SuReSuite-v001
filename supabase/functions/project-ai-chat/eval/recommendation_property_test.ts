// Suite R (ai-agents.md section 30.5), second half: recommendation
// correctness as PROPERTIES of decideRecommendation over generated studies.
//
// Closes F5 (section 30.1): the recommendation was "one rule with thin
// proof" - one test, two seeded arms. Here the rule of section 30.3 item 2
// is run over 600 general studies, 40 studies forced into each of its ten
// rows and 120 studies of two arms (the reference and ONE strategy), and held
// to an INDEPENDENT oracle (harness/decision_oracle.ts, written from the
// table by an author who did not read the implementation) and to properties
// that follow from the table whatever the oracle says:
//
//   R-a  outcome, recommended, basis and uncosted equal the oracle's exactly
//        (R-a': and have the shape the outcome allows)
//   R-b  every verdict equals the oracle's; every interval agrees to 1e-9
//   R-c  the recommended arm helps, and no eligible costed arm is cheaper
//   R-d  an arm that worsens is never recommended, even when it is cheapest
//   R-e  the order of the strategy arms changes nothing but the order of the verdicts
//   R-f  adding an arm that is not resolved changes neither outcome nor recommendation
//   R-g  pairing uses only the replications both arms share
//        (R-g': and the rule still agrees with the oracle on the thinned studies)
//   R-h  the unit the KPI is measured in changes nothing
//        (R-h': nor does the unit the stated costs are in)
//   R-i  rows a failed arm left behind are not read
//   R-j  an arm with no replication has no mean, no interval and no answer
//        to the target
//   R-k  a value or a cost that is not a finite number is not there
//   R-l  an arm identical to the reference is not resolved; an identical
//        twin of the recommended arm makes a tie (exact zero differences)
//
// R-i, R-j and R-k were added when the rule and the oracle were reconciled.
// The generator makes none of these inputs (its failed arms carry no rows,
// every arm has replications, every number is finite), so until then the two
// were never compared on them - and they disagreed on all three. R-l was
// added because the generator keeps every study OFF the boundaries (R-0), so
// "an interval that only touches zero" could be read as helping with every
// property green; an exact zero difference is the one boundary two correct
// implementations must agree on to the last bit, and on common random
// numbers a response that changes nothing produces exactly that.
//
// The measure this serves is section 30.4's "Recommendation correctness:
// 100% over >= 500 seeded cases". The first test below is what keeps that
// figure honest: it fails if the generator stops producing an outcome, a
// basis or a row, so the suite cannot pass by testing nothing.
//
// The oracle is pinned separately, by hand arithmetic, in
// decision_oracle_test.ts. If a property fails, the message names the kind
// of study, its seed and its shape: generateStudy(seed), forceRow(row, seed)
// or, for a "two-arm" study, generateStudy(seed, { arms: [1, 1] }) rebuilds it.

import { assert, assertEquals } from "./harness/asserts.ts";
import { decideRecommendation } from "../skills/decisionRule.ts";
import {
  decisionMargin, meanOf, oracle, pairedInterval, sharedIndices, sideOf,
  type OracleArm, type OracleInput, type OracleInterval, type OracleResult,
} from "./harness/decision_oracle.ts";
import {
  appendNullArm, chooseIndices, cloneInput, FORCED_ROWS, forceRow, generateStudy, type GenStudy, NULL_ARM_LABEL,
  permuteStrategies, scaleStudy,
} from "./harness/study_gen.ts";

const GENERAL_CASES = 600;
const FORCED_PER_ROW = 40;
/** A count below this is not coverage: an outcome, a basis or a row that
 * occurs fewer times than this is treated as not tested. */
const COVERAGE_FLOOR = 20;
/** The same floor for the small two-arm stream, per row it can reach. */
const TWO_ARM_FLOOR = 4;

const GENERAL: GenStudy[] = Array.from({ length: GENERAL_CASES }, (_, i) => generateStudy(i + 1));
const FORCED: GenStudy[] = FORCED_ROWS.flatMap((row) =>
  Array.from({ length: FORCED_PER_ROW }, (_, i) => forceRow(row, i + 1))
);
// Section 30.5 asks for studies of "2-6 arms". The generator counts STRATEGY
// arms (two to six, so three to seven arms with the reference); counted the
// way row 1 counts ("an arm of the study (the reference included)") the
// smallest study is the reference and one strategy - a project with a single
// playbook, the commonest study there is - and the general stream never
// makes one. This stream does, so both readings of the sentence are covered.
const TWO_ARM_CASES = 120;
const TWO_ARM: GenStudy[] = Array.from(
  { length: TWO_ARM_CASES },
  (_, i) => ({ ...generateStudy(i + 1, { arms: [1, 1] }), kind: "two-arm" }),
);
const CORPUS: GenStudy[] = [...GENERAL, ...FORCED, ...TWO_ARM];

type Decided = ReturnType<typeof decideRecommendation>;

/** The implementation always gets its own deep copy, so nothing it does to
 * its argument can reach the oracle's or another property's. */
function decide(input: OracleInput): Decided {
  return decideRecommendation(cloneInput(input));
}

function name(study: GenStudy): string {
  return `${study.kind} seed ${study.seed} [${study.shape}]`;
}

/** What the rule concluded, without the per-arm detail. */
function head(r: { outcome: string; recommended: string[]; basis: string | null; uncosted: string[] }) {
  return { outcome: r.outcome, recommended: r.recommended, basis: r.basis, uncosted: r.uncosted };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Agreement to 1e-9, relative above 1 and absolute below it: the KPI scales
 * here run from 0.9 to 250 000, and a fixed absolute tolerance would be
 * loose on one and impossible on the other. */
function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Collects every counter-example instead of stopping at the first: one
 * wrong row usually shows as a pattern of seeds, and the pattern is the
 * diagnosis. */
class Findings {
  private readonly lines: string[] = [];
  checked = 0;

  add(study: GenStudy, what: string) {
    this.lines.push(`${name(study)}: ${what}`);
  }

  /** Fails with the first few counter-examples; `atLeast` is the number of
   * checks below which the property was not really exercised. */
  conclude(property: string, atLeast: number) {
    assert(this.checked >= atLeast, `${property}: exercised on ${this.checked} cases, fewer than ${atLeast} - the property is vacuous`);
    assert(
      this.lines.length === 0,
      `${property}: ${this.lines.length} counter-example(s) in ${this.checked} checks\n  ` + this.lines.slice(0, 8).join("\n  "),
    );
  }
}

/** Which side of the reference an arm falls on, from the interval alone -
 * NOT from the rule (neither the oracle's ten rows nor the implementation's). */
function sideAgainstReference(input: OracleInput, arm: OracleArm): string {
  if (arm.failed) return "failed";
  const d = input.reference.failed ? null : pairedInterval(arm.reps, input.reference.reps);
  return d === null ? "no_pairs" : sideOf(d, input.lowerIsBetter);
}

function meetsTarget(input: OracleInput, arm: OracleArm): boolean {
  if (!input.target) return true;
  const m = meanOf([...arm.reps.values()]);
  if (m === null) return false;
  return input.target.op === ">=" ? m >= input.target.value : m <= input.target.value;
}

function intervalsAgree(got: OracleInterval | null, want: OracleInterval | null): string | null {
  if (want === null) return got === null ? null : `an interval ${JSON.stringify(got)} where there are no pairs`;
  if (got === null) return `no interval, expected ${JSON.stringify(want)}`;
  if (got.n !== want.n) return `n ${got.n}, expected ${want.n}`;
  // 1e-9 of the INTERVAL's size, not of the mean's: an unresolved arm's mean
  // difference is a sum that cancels to nearly zero, and what is left of it
  // is rounding on the scale of the values, not on the scale of the result.
  const tolerance = 1e-9 * Math.max(1, Math.abs(want.mean), want.ci);
  if (Math.abs(got.mean - want.mean) > tolerance) return `mean difference ${got.mean}, expected ${want.mean}`;
  if (Math.abs(got.ci - want.ci) > tolerance) return `half-width ${got.ci}, expected ${want.ci}`;
  return null;
}

/** Compares every verdict with the oracle's, in order; null when they agree. */
function verdictsAgree(got: Decided, want: OracleResult): string | null {
  if (got.verdicts.length !== want.verdicts.length) return `${got.verdicts.length} verdicts for ${want.verdicts.length} strategies`;
  for (let i = 0; i < want.verdicts.length; i++) {
    const g = got.verdicts[i], w = want.verdicts[i];
    if (g.label !== w.label) return `verdict ${i} is for "${g.label}", the input has "${w.label}" there`;
    if (g.verdict !== w.verdict) return `"${w.label}" is ${g.verdict}, expected ${w.verdict}`;
    const interval = intervalsAgree(g.delta, w.delta);
    if (interval !== null) return `"${w.label}": ${interval}`;
    if (w.mean === null ? g.mean !== null : g.mean === null || !close(g.mean, w.mean)) {
      return `"${w.label}": own mean ${g.mean}, expected ${w.mean}`;
    }
    if (g.meetsTarget !== w.meetsTarget) return `"${w.label}": meetsTarget ${g.meetsTarget}, expected ${w.meetsTarget}`;
  }
  return null;
}

function tally<T extends string | number>(values: T[]): Map<T, number> {
  const out = new Map<T, number>();
  for (const v of values) out.set(v, (out.get(v) ?? 0) + 1);
  return out;
}

const OUTCOMES = ["recommend", "tie", "none_resolved", "none_helps", "none_needed", "none_meets_target", "incomplete"];
const BASES = ["cheapest", "cheapest_meets_target", "equal_cost_larger_effect", "largest_effect_no_costs"];

// ── the suite cannot go vacuous ─────────────────────────────────────────────

Deno.test("R-0 coverage: the generator reached every outcome, every basis and every row, and no study sits on a boundary", () => {
  assert(GENERAL.length >= 500, `${GENERAL.length} general cases; section 30.4 gates on at least 500`);
  const decided = (studies: GenStudy[]) => studies.map((s) => decide(s.input));

  // Counted twice. By the ORACLE: did the generator produce the studies. By
  // the IMPLEMENTATION: did the rule ever reach the conclusion - a rule that
  // never says "tie" must not be able to hide behind an oracle that does.
  for (const [stream, studies] of [["general stream", GENERAL], ["whole corpus", CORPUS]] as const) {
    const expected = studies.map((s) => oracle(s.input));
    const results = decided(studies);
    for (const [who, list] of [["the oracle", expected], ["the implementation", results]] as const) {
      const outcomes = tally(list.map((r) => r.outcome as string));
      const bases = tally(list.filter((r) => r.basis !== null).map((r) => r.basis as string));
      for (const o of OUTCOMES) {
        assert((outcomes.get(o) ?? 0) >= COVERAGE_FLOOR, `${stream}: ${who} concluded ${o} ${outcomes.get(o) ?? 0} times`);
      }
      for (const b of BASES) {
        assert((bases.get(b) ?? 0) >= COVERAGE_FLOOR, `${stream}: ${who} gave the basis ${b} ${bases.get(b) ?? 0} times`);
      }
      assertEquals([...outcomes.keys()].filter((o) => !OUTCOMES.includes(o)), [], `${stream}: ${who} concluded outside the closed set`);
      assertEquals([...bases.keys()].filter((b) => !BASES.includes(b)), [], `${stream}: ${who} gave a basis outside the closed set`);
    }
  }

  // The ten rows, by the oracle (the implementation's result does not carry
  // its row): at least 30 forced and 20 from the general stream, each.
  const forcedRows = tally(FORCED.map((s) => oracle(s.input).row));
  const generalRows = tally(GENERAL.map((s) => oracle(s.input).row));
  for (const row of FORCED_ROWS) {
    assert((forcedRows.get(row) ?? 0) >= 30, `row ${row}: ${forcedRows.get(row) ?? 0} forced cases`);
    assert((generalRows.get(row) ?? 0) >= COVERAGE_FLOOR, `row ${row}: ${generalRows.get(row) ?? 0} cases in the general stream`);
  }

  // One strategy can reach rows 1 to 6 and row 9 (rows 7, 8 and 10 need two
  // eligible strategies). Each has to occur, or "two arms are covered" is a
  // claim about the stream's name.
  assert(TWO_ARM.every((s) => s.input.strategies.length === 1), "a two-arm study has exactly one strategy");
  const twoArmRows = tally(TWO_ARM.map((s) => oracle(s.input).row));
  for (const row of [1, 2, 3, 4, 5, 6, 9] as const) {
    assert((twoArmRows.get(row) ?? 0) >= TWO_ARM_FLOOR, `row ${row}: ${twoArmRows.get(row) ?? 0} two-arm cases`);
  }
  assertEquals([...twoArmRows.keys()].filter((row) => row === 7 || row === 8 || row === 10), [], "one strategy cannot tie");

  // Two correct implementations differ in the sixteenth digit. A study
  // whose answer turns on it would make this suite red with nobody wrong.
  for (const s of CORPUS) {
    const margin = decisionMargin(s.input);
    assert(margin > 1e-9, `${name(s)} is within ${margin} of a boundary; pick another seed range`);
  }
});

// ── R-a and R-b: the oracle ─────────────────────────────────────────────────

Deno.test("R-a outcome, recommended, basis and uncosted equal the independent oracle's on every study", () => {
  const f = new Findings();
  for (const study of CORPUS) {
    const want = oracle(study.input);
    const got = decide(study.input);
    f.checked++;
    if (!same(head(got), head(want))) {
      f.add(study, `row ${want.row}: got ${JSON.stringify(head(got))}, oracle ${JSON.stringify(head(want))}`);
    }
  }
  f.conclude("R-a", GENERAL_CASES + FORCED_PER_ROW * 10);
});

Deno.test("R-b every verdict equals the oracle's and every interval agrees to 1e-9", () => {
  const f = new Findings();
  let intervals = 0;
  for (const study of CORPUS) {
    const want = oracle(study.input);
    const got = decide(study.input);
    f.checked++;
    intervals += want.verdicts.filter((v) => v.delta !== null).length;
    const difference = verdictsAgree(got, want);
    if (difference !== null) f.add(study, difference);
  }
  assert(intervals >= 2000, `only ${intervals} intervals compared`);
  f.conclude("R-b", GENERAL_CASES + FORCED_PER_ROW * 10);
});

// What `recommended`, `basis` and `uncosted` may hold for each outcome, as
// section 30.3 item 2 words it: exactly one arm for a recommendation; two or
// more, sorted by name, none picked, for a tie; no arm otherwise; and
// uncosted arms listed only where the decision was made among costed ones.
// R-a implies all of it; this says WHICH part broke.
Deno.test("R-a' the result has the shape its outcome allows", () => {
  const f = new Findings();
  for (const study of CORPUS) {
    const r = decide(study.input);
    const labels = new Set(study.input.strategies.map((s) => s.label));
    f.checked++;
    const sorted = (xs: string[]) => same(xs, [...xs].sort());
    if (r.outcome === "recommend") {
      if (r.recommended.length !== 1) f.add(study, `recommend names ${r.recommended.length} arms`);
      if (r.basis === null) f.add(study, "recommend states no basis");
      // "Cheapest that measurably helps" without a target; "cheapest that
      // meets the target" with one. The other two bases are used either way.
      if (r.basis === "cheapest" && study.input.target) f.add(study, "basis cheapest although a target is stated");
      if (r.basis === "cheapest_meets_target" && !study.input.target) f.add(study, "basis cheapest_meets_target with no target");
    } else if (r.outcome === "tie") {
      if (r.recommended.length < 2) f.add(study, `a tie names ${r.recommended.length} arm(s)`);
      if (!sorted(r.recommended)) f.add(study, `a tie's arms are not sorted by name: ${JSON.stringify(r.recommended)}`);
      if (r.basis !== null) f.add(study, `a tie states the basis ${r.basis}`);
    } else {
      if (r.recommended.length !== 0) f.add(study, `${r.outcome} names ${JSON.stringify(r.recommended)}`);
      if (r.basis !== null) f.add(study, `${r.outcome} states the basis ${r.basis}`);
      if (r.uncosted.length !== 0) f.add(study, `${r.outcome} lists uncosted arms`);
    }
    if (!sorted(r.uncosted)) f.add(study, `uncosted is not sorted: ${JSON.stringify(r.uncosted)}`);
    if (r.basis === "largest_effect_no_costs" && r.uncosted.length !== 0) f.add(study, "nothing was decided on cost, yet uncosted arms are listed");
    for (const label of [...r.recommended, ...r.uncosted]) {
      if (!labels.has(label)) f.add(study, `"${label}" is not a strategy of the study`);
    }
    if (r.recommended.some((l) => r.uncosted.includes(l))) f.add(study, "an arm is both recommended and listed as uncosted");
    if (new Set(r.recommended).size !== r.recommended.length) f.add(study, "an arm is named twice");
    if (!same(r.verdicts.map((v) => v.label), study.input.strategies.map((s) => s.label))) {
      f.add(study, "verdicts are not in the input order of the strategies");
    }
  }
  f.conclude("R-a'", GENERAL_CASES + FORCED_PER_ROW * 10);
});

// ── R-c and R-d: what a recommendation may never be ─────────────────────────

Deno.test("R-c a recommended arm measurably helps, and no eligible arm states a lower cost", () => {
  const f = new Findings();
  let literal = 0, passedOver = 0;
  for (const study of CORPUS) {
    const { input } = study;
    const r = decide(input);
    if (r.recommended.length === 0) continue;
    const helpful = input.strategies.filter((s) => sideAgainstReference(input, s) === "helps");
    // With a target, an arm that helps and misses it is not a candidate
    // (row 3; DF-15) - so "no cheaper arm in the helpful set" is true of the
    // arms that also meet the target, and literally true without one.
    const eligible = helpful.filter((s) => meetsTarget(input, s));
    for (const label of r.recommended) {
      const arm = input.strategies.find((s) => s.label === label);
      f.checked++;
      if (!arm) { f.add(study, `"${label}" is not a strategy`); continue; }
      if (!helpful.includes(arm)) { f.add(study, `"${label}" is recommended and is ${sideAgainstReference(input, arm)}`); continue; }
      if (!eligible.includes(arm)) { f.add(study, `"${label}" is recommended and its mean misses the target`); continue; }
      if (arm.cost === null) {
        const costed = eligible.filter((s) => s.cost !== null);
        if (costed.length > 0) f.add(study, `"${label}" states no cost and is recommended over costed "${costed[0].label}"`);
      } else {
        const cheaper = eligible.filter((s) => s.cost !== null && s.cost < (arm.cost as number));
        if (cheaper.length > 0) f.add(study, `"${label}" (${arm.cost}) is recommended; "${cheaper[0].label}" (${cheaper[0].cost}) helps and is cheaper`);
      }
      if (!input.target) literal++;
      // How often the temptation was real: a cheaper arm existed and was
      // rightly not taken (it does not help, or it misses the target).
      if (arm.cost !== null && input.strategies.some((s) => s.cost !== null && s.cost < (arm.cost as number))) passedOver++;
    }
  }
  assert(literal >= 200, `only ${literal} recommendations without a target`);
  assert(passedOver >= 100, `a cheaper arm was passed over only ${passedOver} times`);
  f.conclude("R-c", 400);
});

Deno.test("R-d an arm that worsens is never recommended - not when it is the cheapest, not in a tie (DF-08)", () => {
  const f = new Findings();
  let cheapestWorsens = 0;
  for (const study of CORPUS) {
    const { input } = study;
    const r = decide(input);
    // Every arm the rule names, or lists as "also helps", carries the rule's
    // OWN verdict "helps" - in every study, with or without a worsening arm.
    for (const label of [...r.recommended, ...r.uncosted]) {
      const v = r.verdicts.find((x) => x.label === label);
      if (!v || v.verdict !== "helps") f.add(study, `"${label}" is named with the verdict ${v ? v.verdict : "missing"}`);
    }
    const worsening = input.strategies.filter((s) => sideAgainstReference(input, s) === "worsens");
    if (worsening.length === 0) continue;
    f.checked++;
    for (const s of worsening) {
      if (r.recommended.includes(s.label)) f.add(study, `"${s.label}" worsens the KPI and is ${r.outcome === "tie" ? "named in the tie" : "recommended"}`);
      if (r.uncosted.includes(s.label)) f.add(study, `"${s.label}" worsens the KPI and is listed as "also helps"`);
    }
    const stated = input.strategies.filter((s) => s.cost !== null);
    const lowest = Math.min(...stated.map((s) => s.cost as number));
    if (r.recommended.length > 0 && worsening.some((s) => s.cost === lowest)) cheapestWorsens++;
  }
  // The case DF-08 is about has to actually occur: a recommendation made
  // while the cheapest arm of the study is one that worsens.
  assert(cheapestWorsens >= COVERAGE_FLOOR, `the cheapest arm worsened in only ${cheapestWorsens} recommending studies`);
  f.conclude("R-d", 300);
});

// ── R-e: order ──────────────────────────────────────────────────────────────

Deno.test("R-e permuting the strategy arms changes nothing but the order of the verdicts", () => {
  const f = new Findings();
  for (const study of CORPUS) {
    if (study.input.strategies.length < 2) continue;
    const before = decide(study.input);
    const byLabel = new Map(before.verdicts.map((v) => [v.label, v]));
    for (const seed of [study.seed * 31 + 7, study.seed * 131 + 3]) {
      const permuted = permuteStrategies(study.input, seed);
      // A permutation that left the order alone would prove nothing.
      assert(
        !same(permuted.strategies.map((s) => s.label), study.input.strategies.map((s) => s.label)),
        `${name(study)}: the permutation is the original order`,
      );
      const after = decide(permuted);
      f.checked++;
      if (!same(head(after), head(before))) {
        f.add(study, `order ${JSON.stringify(permuted.strategies.map((s) => s.label))} gives ${JSON.stringify(head(after))}, was ${JSON.stringify(head(before))}`);
        continue;
      }
      if (!same(after.verdicts.map((v) => v.label), permuted.strategies.map((s) => s.label))) {
        f.add(study, "the verdicts do not follow the permuted input order");
        continue;
      }
      // Each arm's verdict is its own: the same object, to the last digit.
      for (const v of after.verdicts) {
        if (!same(v, byLabel.get(v.label))) f.add(study, `the verdict of "${v.label}" changed with the order of the arms`);
      }
    }
  }
  f.conclude("R-e", 1500);
});

// ── R-f: an arm that decides nothing ────────────────────────────────────────

Deno.test("R-f appending an arm that is not resolved changes neither the outcome nor the recommendation", () => {
  const f = new Findings();
  let named = 0, flipped = 0;
  for (const study of CORPUS) {
    const { input } = study;
    // The probe is built on the reference's replications, so it needs a
    // finished reference with at least two of them.
    if (input.reference.failed || input.reference.reps.size < 2) continue;
    const before = decide(input);
    // Once as the CHEAPEST arm of the study (the tempting one), once with no cost.
    for (const cost of [1, null]) {
      const widened = appendNullArm(study, study.seed * 17 + (cost === null ? 1 : 2), cost);
      const probe = oracle(widened).verdicts.find((v) => v.label === NULL_ARM_LABEL);
      assert(probe && probe.verdict === "not_resolved", `${name(study)}: the probe arm is ${probe?.verdict}, not unresolved`);
      const after = decide(widened);
      f.checked++;
      if (before.outcome === "recommend" || before.outcome === "tie") named++;
      // The table's one exception: with every arm worsening (row 5), an
      // unresolved arm is exactly what row 4 asks for.
      const expected = before.outcome === "none_helps" ? { ...head(before), outcome: "none_resolved" } : head(before);
      if (before.outcome === "none_helps") flipped++;
      if (!same(head(after), expected)) {
        f.add(study, `with an unresolved arm at cost ${cost}: ${JSON.stringify(head(after))}, expected ${JSON.stringify(expected)}`);
        continue;
      }
      if (after.recommended.includes(NULL_ARM_LABEL) || after.uncosted.includes(NULL_ARM_LABEL)) {
        f.add(study, "the unresolved arm is named");
      }
      const others = after.verdicts.filter((v) => v.label !== NULL_ARM_LABEL);
      if (!same(others, before.verdicts)) f.add(study, "adding an arm changed another arm's verdict");
    }
  }
  assert(named >= 400, `only ${named} checks on a recommend or tie study`);
  assert(flipped >= COVERAGE_FLOOR, `row 5 to row 4 was exercised only ${flipped} times`);
  f.conclude("R-f", 1200);
});

// ── R-g: pairing ────────────────────────────────────────────────────────────

/** The interval of one strategy against the reference, straight from the
 * replications both carry - the definition, with no rule around it. */
function expectedDelta(input: OracleInput, arm: OracleArm): OracleInterval | null {
  if (arm.failed || input.reference.failed) return null;
  return pairedInterval(arm.reps, input.reference.reps);
}

/** One study with replications taken from, or given to, ONE strategy arm. */
interface Thinning {
  /** The strategy that was touched, by position. */
  arm: number;
  label: string;
  /** Replications that strategy shared with the reference before. */
  shared: number[];
  dropCount: number;
  /** 1. `dropCount` shared replications deleted from the strategy. */
  thinStrategy: OracleInput;
  /** 2. The same replications deleted from the reference instead. */
  thinReference: OracleInput;
  /** 3. Three replications the reference lacks ADDED to the strategy. */
  extended: OracleInput;
  /** 4. All but one shared replication deleted from the strategy. */
  single: OracleInput;
}

/** null when no strategy of the study shares four replications with a
 * finished reference (there is nothing to thin and still have pairs). */
function thin(study: GenStudy): Thinning | null {
  const { input } = study;
  if (input.reference.failed) return null;
  const candidates = input.strategies
    .map((s, i) => ({ i, shared: s.failed ? [] : sharedIndices(s.reps, input.reference.reps) }))
    .filter((c) => c.shared.length >= 4);
  if (candidates.length === 0) return null;
  const { i, shared } = candidates[study.seed % candidates.length];
  const dropCount = 1 + (study.seed % (shared.length - 2)); // leaves at least two pairs
  const dropped = chooseIndices(shared, dropCount, study.seed * 7 + 5);

  const thinStrategy = cloneInput(input);
  for (const k of dropped) thinStrategy.strategies[i].reps.delete(k);

  const thinReference = cloneInput(input);
  for (const k of dropped) thinReference.reference.reps.delete(k);

  const extended = cloneInput(input);
  const beyond = 1000 + Math.max(...input.reference.reps.keys(), ...input.strategies[i].reps.keys());
  const sample = input.strategies[i].reps.get(shared[0]) as number;
  for (let k = 1; k <= 3; k++) extended.strategies[i].reps.set(beyond + k, sample * 3 + 1);

  const single = cloneInput(input);
  for (const k of shared.slice(1)) single.strategies[i].reps.delete(k);

  return { arm: i, label: input.strategies[i].label, shared, dropCount, thinStrategy, thinReference, extended, single };
}

Deno.test("R-g pairing uses only the replications both arms share: delete some and the n in delta follows", () => {
  const f = new Findings();
  let studies = 0;
  for (const study of CORPUS) {
    const t = thin(study);
    if (t === null) continue;
    studies++;
    const before = decide(study.input);

    /** Every interval of the variant equals the definition over the shared
     * replications, and the touched arm is paired over exactly `pairs`. */
    const run = (variant: OracleInput, what: string, pairs: number | null) => {
      const got = decide(variant);
      f.checked++;
      for (let j = 0; j < variant.strategies.length; j++) {
        const difference = intervalsAgree(got.verdicts[j]?.delta ?? null, expectedDelta(variant, variant.strategies[j]));
        if (difference !== null) f.add(study, `${what}: "${variant.strategies[j].label}": ${difference}`);
      }
      const n = got.verdicts[t.arm]?.delta?.n ?? null;
      if (n !== pairs) f.add(study, `${what}: "${t.label}" is paired over ${n}; ${pairs} replications are shared`);
      return got;
    };
    const touched = (r: Decided) => r.verdicts[t.arm]?.delta ?? null;

    // 1. Replications deleted from the STRATEGY: its n drops by exactly
    //    that many, and no other arm's interval moves at all.
    const afterStrategy = run(t.thinStrategy, `${t.dropCount} replication(s) deleted from the strategy`, t.shared.length - t.dropCount);
    for (let j = 0; j < study.input.strategies.length; j++) {
      if (j !== t.arm && !same(afterStrategy.verdicts[j]?.delta, before.verdicts[j]?.delta)) {
        f.add(study, `deleting replications of "${t.label}" moved the interval of "${study.input.strategies[j].label}"`);
      }
    }

    // 2. The same replications deleted from the REFERENCE instead: the same
    //    pairs are lost, so the same interval results.
    const afterReference = run(t.thinReference, `${t.dropCount} replication(s) deleted from the reference`, t.shared.length - t.dropCount);
    if (intervalsAgree(touched(afterReference), touched(afterStrategy)) !== null) {
      f.add(study, `"${t.label}": losing the same pairs from the other arm gave another interval`);
    }

    // 3. Replications ADDED to the strategy that the reference lacks pair
    //    with nothing. The interval does not move; the arm's OWN mean does.
    const afterExtended = run(t.extended, "3 unshared replications added to the strategy", t.shared.length);
    if (intervalsAgree(touched(afterExtended), touched(before)) !== null) {
      f.add(study, `"${t.label}": replications the reference lacks moved the paired interval`);
    }
    const ownMean = meanOf([...t.extended.strategies[t.arm].reps.values()]) as number;
    const reported = afterExtended.verdicts[t.arm]?.mean;
    if (reported === null || reported === undefined || !close(reported, ownMean)) {
      f.add(study, `"${t.label}": own mean ${reported}; over its own ${t.extended.strategies[t.arm].reps.size} replications it is ${ownMean}`);
    }

    // 4. All but ONE shared replication deleted: fewer than two pairs is no
    //    interval at all, and an arm with no interval is never named.
    const afterSingle = run(t.single, "all but one shared replication deleted", null);
    if (afterSingle.verdicts[t.arm]?.verdict !== "no_pairs") {
      f.add(study, `"${t.label}" shares one replication and is ${afterSingle.verdicts[t.arm]?.verdict}`);
    }
    if (afterSingle.recommended.includes(t.label) || afterSingle.uncosted.includes(t.label)) {
      f.add(study, `"${t.label}" shares one replication and is named`);
    }
  }
  assert(studies >= 500, `only ${studies} studies had an arm to thin`);
  f.conclude("R-g", 2000);
});

// The thinned studies are studies in their own right, with replication sets
// more ragged than the generator makes on its own: the whole rule, not only
// the pairing, must still agree with the oracle on each of them.
Deno.test("R-g' on every thinned study the rule still agrees with the oracle, outcome and verdicts", () => {
  const f = new Findings();
  for (const study of CORPUS) {
    const t = thin(study);
    if (t === null) continue;
    for (const [what, variant] of Object.entries({ thinStrategy: t.thinStrategy, thinReference: t.thinReference, extended: t.extended, single: t.single })) {
      const want = oracle(variant);
      const got = decide(variant);
      f.checked++;
      if (!same(head(got), head(want))) {
        f.add(study, `${what} ("${t.label}"), row ${want.row}: got ${JSON.stringify(head(got))}, oracle ${JSON.stringify(head(want))}`);
        continue;
      }
      const difference = verdictsAgree(got, want);
      if (difference !== null) f.add(study, `${what} ("${t.label}"): ${difference}`);
    }
  }
  f.conclude("R-g'", 2000);
});

// ── R-h: units ──────────────────────────────────────────────────────────────

Deno.test("R-h scaling every value and the target by a positive constant changes no outcome", () => {
  const f = new Findings();
  // Powers of two scale a double exactly; 0.01, 100 and 3.7 do not, which is
  // the realistic case (a share restated as a percentage, euros as thousands).
  const factors = [0.125, 8, 0.01, 100, 3.7];
  for (const study of CORPUS) {
    const before = decide(study.input);
    for (const factor of factors) {
      const after = decide(scaleStudy(study.input, factor));
      f.checked++;
      if (!same(head(after), head(before))) {
        f.add(study, `x${factor}: ${JSON.stringify(head(after))}, was ${JSON.stringify(head(before))}`);
        continue;
      }
      for (let j = 0; j < before.verdicts.length; j++) {
        const b = before.verdicts[j], a = after.verdicts[j];
        if (!a || a.verdict !== b.verdict || a.meetsTarget !== b.meetsTarget) {
          f.add(study, `x${factor}: "${b.label}" is ${a?.verdict}/${a?.meetsTarget}, was ${b.verdict}/${b.meetsTarget}`);
          break;
        }
        const scaled = b.delta === null ? null : { mean: b.delta.mean * factor, ci: b.delta.ci * factor, n: b.delta.n };
        const difference = intervalsAgree(a.delta, scaled);
        if (difference !== null) { f.add(study, `x${factor}: "${b.label}": ${difference}`); break; }
      }
    }
  }
  f.conclude("R-h", 5000);
});

// Costs are the playbooks' stated caps: the rule ORDERS them and tests them
// for equality, and does nothing else with them (section 30.3 item 2: "the
// lowest stated cost"). So restating every cost in another currency - here
// by a power of two, which keeps equal costs exactly equal - changes nothing.
Deno.test("R-h' restating every stated cost in another unit changes no outcome", () => {
  const f = new Findings();
  for (const study of CORPUS) {
    const before = decide(study.input);
    for (const factor of [0.5, 4]) {
      const restated = cloneInput(study.input);
      for (const s of restated.strategies) if (s.cost !== null) s.cost *= factor;
      const after = decide(restated);
      f.checked++;
      if (!same(head(after), head(before))) f.add(study, `costs x${factor}: ${JSON.stringify(head(after))}, was ${JSON.stringify(head(before))}`);
    }
  }
  f.conclude("R-h'", 2000);
});

// ── R-i, R-j, R-k: what is not there is not read ────────────────────────────
//
// Each of these is stated against the DEFINITION first - the same study with
// the unusable thing removed must give the same result, to the last digit -
// and only then against the oracle, so neither can pass by the two sides
// being wrong together.

/** null when the rule and the oracle agree on a study: outcome and verdicts. */
function disagreement(input: OracleInput): string | null {
  const want = oracle(input);
  const got = decide(input);
  if (!same(head(got), head(want))) return `row ${want.row}: got ${JSON.stringify(head(got))}, oracle ${JSON.stringify(head(want))}`;
  return verdictsAgree(got, want);
}

const finished = (input: OracleInput) => !input.reference.failed && !input.strategies.some((s) => s.failed);

/** The study with one arm failed. `keepRows` leaves its replication rows in
 * place (a run that died part-way through); without it they are removed,
 * which is the only failed arm the generator makes. */
function failArm(input: OracleInput, which: "reference" | number, keepRows: boolean): OracleInput {
  const copy = cloneInput(input);
  const arm = which === "reference" ? copy.reference : copy.strategies[which];
  arm.failed = true;
  if (!keepRows) arm.reps = new Map();
  return copy;
}

// Section 30.2: no number, ranking or recommendation "that a finished run
// does not carry". A run that failed is not a finished run, so a strategy is
// not said to help, or to worsen, against rows a failed reference left behind.
Deno.test("R-i rows a failed arm left behind are not read: the result is the one with those rows removed", () => {
  const f = new Findings();
  let wouldHavePaired = 0;
  for (const study of CORPUS) {
    const { input } = study;
    if (!finished(input)) continue;
    for (const which of ["reference", study.seed % input.strategies.length] as const) {
      const what = which === "reference" ? "the reference" : `"${input.strategies[which].label}"`;
      const left = failArm(input, which, true);
      const got = decide(left);
      f.checked++;
      if (which === "reference" && input.strategies.some((s) => sharedIndices(s.reps, input.reference.reps).length >= 2)) wouldHavePaired++;
      if (!same(got, decide(failArm(input, which, false)))) {
        f.add(study, `${what} failed and left its rows behind: ${JSON.stringify(got.verdicts.map((v) => [v.label, v.verdict, v.delta?.n ?? null]))}; with the rows removed the result differs`);
        continue;
      }
      if (got.outcome !== "incomplete" || got.recommended.length > 0 || got.uncosted.length > 0) {
        f.add(study, `${what} failed: ${JSON.stringify(head(got))}`);
      }
      if (which === "reference") {
        for (const v of got.verdicts) {
          if (v.verdict !== "no_pairs" || v.delta !== null) f.add(study, `"${v.label}" is ${v.verdict} against a reference that failed`);
        }
      } else {
        const v = got.verdicts[which];
        if (v.verdict !== "failed" || v.delta !== null || v.mean !== null || v.meetsTarget !== null) {
          f.add(study, `${what} failed and is reported as ${JSON.stringify(v)}`);
        }
      }
      const difference = disagreement(left);
      if (difference !== null) f.add(study, `${what} failed with rows left behind: ${difference}`);
    }
  }
  // The rows left behind must be rows that WOULD pair, or nothing was tested.
  assert(wouldHavePaired >= 800, `only ${wouldHavePaired} failed references left rows a strategy shares`);
  f.conclude("R-i", 1800);
});

// "Does this arm's mean meet the target" has no answer for an arm with no
// mean. Answering "no" prints "misses the target" beside an arm nobody
// measured, so the answer is null - the same null a failed arm gets.
Deno.test("R-j an arm with no replication has no mean, no interval and no answer to the target, and is never named", () => {
  const f = new Findings();
  let underTarget = 0;
  for (const study of CORPUS) {
    const { input } = study;
    if (!finished(input)) continue;
    const at = study.seed % input.strategies.length;

    // 1. One strategy carries nothing.
    const emptied = cloneInput(input);
    emptied.strategies[at].reps = new Map();
    const got = decide(emptied);
    const v = got.verdicts[at];
    f.checked++;
    if (input.target) underTarget++;
    if (v.verdict !== "no_pairs" || v.delta !== null || v.mean !== null) {
      f.add(study, `"${v.label}" carries no replication and is reported as ${JSON.stringify(v)}`);
    }
    if (v.meetsTarget !== null) {
      f.add(study, `"${v.label}" carries no replication and is said to ${v.meetsTarget ? "meet" : "miss"} the target`);
    }
    if (got.recommended.includes(v.label) || got.uncosted.includes(v.label)) f.add(study, `"${v.label}" carries no replication and is named`);
    const first = disagreement(emptied);
    if (first !== null) f.add(study, `"${v.label}" emptied: ${first}`);

    // 2. The reference carries nothing: no strategy pairs with it, a target
    //    is not "already met" by a mean that does not exist, nothing is named.
    const blind = cloneInput(input);
    blind.reference.reps = new Map();
    const b = decide(blind);
    f.checked++;
    if (b.outcome !== "none_resolved" || b.recommended.length > 0) f.add(study, `a reference with no replication: ${JSON.stringify(head(b))}`);
    if (b.verdicts.some((x) => x.verdict !== "no_pairs" || x.delta !== null)) f.add(study, "a strategy is paired with a reference that carries no replication");
    const second = disagreement(blind);
    if (second !== null) f.add(study, `reference emptied: ${second}`);
  }
  assert(underTarget >= 300, `only ${underTarget} emptied arms under a stated target`);
  f.conclude("R-j", 1800);
});

// The loader stores only finite KPI values and a playbook's cost cap is read
// as a finite number or as none, so NaN and the infinities never reach the
// rule from the product. If one ever does it is not a figure a run carries
// (section 30.2) and not a cost a playbook states: that replication is not
// shared, that arm states no cost.
Deno.test("R-k a value or a cost that is not a finite number is not there: the result is the one without it", () => {
  const f = new Findings();
  const NOT_NUMBERS = [NaN, Infinity, -Infinity];
  let values = 0, costs = 0;
  for (const study of CORPUS) {
    const bad = NOT_NUMBERS[study.seed % NOT_NUMBERS.length];
    const t = thin(study);
    if (t !== null) {
      const k = t.shared[study.seed % t.shared.length];
      for (const side of ["strategy", "reference"] as const) {
        const armOf = (i: OracleInput) => (side === "strategy" ? i.strategies[t.arm] : i.reference);
        const spoiled = cloneInput(study.input);
        armOf(spoiled).reps.set(k, bad);
        const removed = cloneInput(study.input);
        armOf(removed).reps.delete(k);
        const got = decide(spoiled);
        f.checked++;
        values++;
        if (!same(got, decide(removed))) {
          f.add(study, `replication ${k} of the ${side} set to ${bad}: ${JSON.stringify(head(got))}; with it removed the result differs`);
          continue;
        }
        const difference = disagreement(spoiled);
        if (difference !== null) f.add(study, `replication ${k} of the ${side} set to ${bad}: ${difference}`);
      }
    }
    const costed = study.input.strategies.map((s, i) => (s.cost !== null ? i : -1)).filter((i) => i >= 0);
    if (costed.length === 0) continue;
    const i = costed[study.seed % costed.length];
    const spoiled = cloneInput(study.input);
    spoiled.strategies[i].cost = bad;
    const removed = cloneInput(study.input);
    removed.strategies[i].cost = null;
    const got = decide(spoiled);
    f.checked++;
    costs++;
    if (!same(got, decide(removed))) {
      f.add(study, `the cost of "${spoiled.strategies[i].label}" set to ${bad}: ${JSON.stringify(head(got))}; stating no cost gives another result`);
      continue;
    }
    const difference = disagreement(spoiled);
    if (difference !== null) f.add(study, `the cost of "${spoiled.strategies[i].label}" set to ${bad}: ${difference}`);
  }
  assert(values >= 1500, `only ${values} values were spoiled`);
  assert(costs >= 600, `only ${costs} costs were spoiled`);
  f.conclude("R-k", 2100);
});


// ── R-l: exact zero differences ─────────────────────────────────────────────

/** A copy of one arm under another name: every replication value identical. */
function twinOf(arm: OracleArm, label: string, cost: number | null): OracleArm {
  return { label, cost, reps: new Map(arm.reps) };
}

const MIRROR_LABEL = "Mirror of the reference";
const TWIN_LABEL = "Twin of the recommended arm";

// On common random numbers a response that changes nothing returns the
// reference's values exactly: every paired difference is 0 and the interval
// is the single point 0. Section 30.3 item 2: "helps (the interval excludes
// zero on the helpful side)" - the point 0 excludes nothing, so the arm is
// not resolved, whatever its cost. The same between two strategies: twins
// are not "better than each other", so neither is picked.
Deno.test("R-l exact zero differences: a mirror of the reference is not resolved, and a twin of the recommended arm makes a tie", () => {
  const f = new Findings();
  let mirrors = 0, twins = 0;
  for (const study of CORPUS) {
    const { input } = study;
    if (!finished(input) || input.reference.reps.size < 2) continue;
    const before = decide(input);

    // 1. The reference again, as the CHEAPEST strategy of the study.
    for (const first of [true, false]) {
      const widened = cloneInput(input);
      const mirror = twinOf(input.reference, MIRROR_LABEL, 0);
      if (first) widened.strategies.unshift(mirror);
      else widened.strategies.push(mirror);
      const after = decide(widened);
      const v = after.verdicts[first ? 0 : after.verdicts.length - 1];
      f.checked++;
      mirrors++;
      if (!v || v.verdict !== "not_resolved" || v.delta === null || v.delta.mean !== 0 || v.delta.ci !== 0) {
        f.add(study, `a mirror of the reference is ${v?.verdict} with the interval ${JSON.stringify(v?.delta)}`);
        continue;
      }
      // As in R-f: the one thing an unresolved arm changes is row 5 to row 4.
      const expected = before.outcome === "none_helps" ? { ...head(before), outcome: "none_resolved" } : head(before);
      if (!same(head(after), expected)) f.add(study, `with a mirror of the reference at cost 0: ${JSON.stringify(head(after))}, expected ${JSON.stringify(expected)}`);
      const difference = disagreement(widened);
      if (difference !== null) f.add(study, `with a mirror of the reference: ${difference}`);
    }

    // 2. A twin of the recommended arm, at the same stated cost.
    if (before.outcome !== "recommend") continue;
    const winner = input.strategies.find((x) => x.label === before.recommended[0]) as OracleArm;
    for (const first of [true, false]) {
      const widened = cloneInput(input);
      const twin = twinOf(winner, TWIN_LABEL, winner.cost);
      if (first) widened.strategies.unshift(twin);
      else widened.strategies.push(twin);
      const after = decide(widened);
      f.checked++;
      twins++;
      if (after.outcome !== "tie" || after.basis !== null || !after.recommended.includes(winner.label) || !after.recommended.includes(TWIN_LABEL)) {
        f.add(study, `"${winner.label}" and its twin (twin ${first ? "first" : "last"}): ${JSON.stringify(head(after))} - not a tie naming both`);
        continue;
      }
      const difference = disagreement(widened);
      if (difference !== null) f.add(study, `with a twin of "${winner.label}": ${difference}`);
    }
  }
  assert(mirrors >= 1800, `only ${mirrors} mirrors of a reference`);
  assert(twins >= 600, `only ${twins} twins of a recommended arm`);
  f.conclude("R-l", 2400);
});
