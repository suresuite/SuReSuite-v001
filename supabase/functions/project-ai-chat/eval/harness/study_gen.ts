// Suite R (ai-agents.md section 30.5): a seeded generator of studies for the
// decision rule of section 30.3 item 2.
//
// A STUDY here is what the rule is given: a reference arm (the disruption
// with no response), two to six strategy arms, a KPI direction, and
// optionally a target. Each arm is a map from replication index to the KPI
// value of that replication.
//
// TWO GENERATORS, FOR TWO JOBS.
//
//   generateStudy(seed)   the general stream. Arms are built the way a study
//     on common random numbers looks: one noise term per replication that
//     EVERY arm shares, plus the arm's effect, plus small noise of the arm's
//     own. Effects are helpful, harmful or null, sized against the width the
//     paired interval will have, so resolved and unresolved verdicts both
//     occur. Costs are stated, missing, mixed or equal; replication sets are
//     occasionally unequal; a target and a failed arm are optional.
//
//   forceRow(row, seed)   one of the ten rows of the outcome table, ON
//     PURPOSE. A general stream reaches the rare rows by luck; a row that
//     turns up eleven times in five hundred is not tested. These build the
//     row from BOUNDED noise and effect sizes chosen so that every interval
//     the row depends on falls where it must (the arithmetic is in the
//     comment on Bench). They do not ask the oracle what they built - the
//     oracle is checked against them, in decision_oracle_test.ts.
//
// Everything is a function of the seed: a small PRNG (mulberry32), no
// Math.random and no clock, so a failure names a seed and the seed
// reproduces it.

import type { OracleArm, OracleInput, OracleTarget } from "./decision_oracle.ts";

// ── the PRNG ────────────────────────────────────────────────────────────────

/** mulberry32: 32 bits of state, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Rng {
  private readonly draw: () => number;
  private spare: number | null = null;

  constructor(seed: number) {
    this.draw = mulberry32(seed);
  }

  next(): number {
    return this.draw();
  }

  uniform(lo: number, hi: number): number {
    return lo + (hi - lo) * this.draw();
  }

  /** An integer in [lo, hi], both ends included. */
  int(lo: number, hi: number): number {
    return lo + Math.floor(this.draw() * (hi - lo + 1));
  }

  chance(p: number): boolean {
    return this.draw() < p;
  }

  pick<T>(xs: readonly T[]): T {
    return xs[this.int(0, xs.length - 1)];
  }

  weighted<T>(entries: ReadonlyArray<readonly [T, number]>): T {
    let total = 0;
    for (const [, w] of entries) total += w;
    let at = this.draw() * total;
    for (const [value, w] of entries) {
      at -= w;
      if (at < 0) return value;
    }
    return entries[entries.length - 1][0];
  }

  /** Standard normal (Box-Muller; the second value of each pair is kept). */
  gauss(): number {
    if (this.spare !== null) {
      const s = this.spare;
      this.spare = null;
      return s;
    }
    const u = 1 - this.draw(); // (0, 1]: the logarithm is finite
    const v = this.draw();
    const r = Math.sqrt(-2 * Math.log(u));
    this.spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  }

  /** Fisher-Yates, in place. */
  shuffle<T>(xs: T[]): T[] {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  }
}

// ── the vocabulary ──────────────────────────────────────────────────────────

/** What the KPI looks like: its level, the spread of the noise all arms
 * share per replication, and the spread of an arm's own noise. Four scales,
 * five orders of magnitude apart, because a rule that only works near 1.0
 * (or only near 100 000) is wrong. */
const PROFILES = [
  { name: "share", base: 0.9, common: 0.02, noise: 0.002 },
  { name: "points", base: 81, common: 1.5, noise: 0.4 },
  { name: "count", base: 400, common: 40, noise: 4 },
  { name: "money", base: 250000, common: 15000, noise: 1500 },
] as const;

/** Playbook-like names. Every one starts with a different capital letter, so
 * "sorted by name" has one answer whichever comparator reads it (code-unit
 * order and a locale collation agree) - the rule's sort is tested, the
 * choice of comparator is not smuggled in. */
const LABELS = [
  "Air freight", "Backup supplier", "Capacity reservation", "Dual-source", "Expedite inbound", "Forward buy",
  "Hold safety stock", "Insource assembly", "Joint buffer", "Keep spare tooling", "Lane reroute", "Modular redesign",
] as const;

/** The label of the arm appendNullArm adds. Not in LABELS. */
export const NULL_ARM_LABEL = "Zero-effect probe";

/** Stated cost caps, ascending. */
const COSTS = [5000, 12000, 22000, 30000, 40000, 65000, 90000, 120000] as const;

/** A strategy may carry up to this many replications the reference lacks. */
const EXTRA_MAX = 6;

export interface GenStudy {
  seed: number;
  /** "general", or "row-N" for a forced row. */
  kind: string;
  /** The variant, so a failure says what kind of study it is about. */
  shape: string;
  input: OracleInput;
  /** The size of one arm's own noise on this study's KPI scale: what
   * "a small wobble" means here. */
  unit: number;
}

function range(n: number, first = 0): number[] {
  return Array.from({ length: n }, (_, i) => first + i);
}

function meanOfArm(arm: OracleArm): number {
  let sum = 0;
  for (const v of arm.reps.values()) sum += v;
  return sum / arm.reps.size;
}

// ── the general stream ──────────────────────────────────────────────────────

export type CostMode = "stated" | "equal" | "none" | "mixed";

export interface GenOptions {
  /** Strategy arms, inclusive. Default [2, 6]. */
  arms?: [number, number];
  /** Replications of the reference, inclusive. Default [5, 30]. */
  replications?: [number, number];
  lowerIsBetter?: boolean;
  /** Relative weights of the three kinds of effect. Default: by the study's mood. */
  effects?: { helpful: number; harmful: number; null: number };
  /** Effect size of a helpful or harmful arm, in units of the paired
   * interval's expected half-width: below 1 is mostly unresolved, above 2.5
   * mostly resolved. Default: a mix of faint and clear. */
  effectSize?: [number, number];
  /** Multiplies the arms' own noise. Default 1. */
  noise?: number;
  costs?: CostMode;
  /** true/false forces a target on or off. Default: about one study in three. */
  target?: boolean;
  /** true/false forces a failed arm on or off. Default: about one in fourteen. */
  failure?: boolean;
  /** true/false forces unequal replication sets on or off. Default: about one in three. */
  unequal?: boolean;
}

type EffectWeights = { helpful: number; harmful: number; null: number };

// A study's mood biases what its arms do. Without it every outcome that
// needs ALL arms to agree (every arm worsens; no arm resolves) would need a
// coincidence across up to six independent draws and would almost never occur.
const MOODS: ReadonlyArray<readonly [string, number]> = [["mixed", 45], ["rosy", 28], ["murky", 14], ["bleak", 13]];
const MOOD_WEIGHTS: Record<string, EffectWeights> = {
  mixed: { helpful: 45, harmful: 20, null: 35 },
  rosy: { helpful: 85, harmful: 5, null: 10 },
  murky: { helpful: 4, harmful: 16, null: 80 },
  bleak: { helpful: 0, harmful: 92, null: 8 },
};

export function generateStudy(seed: number, options: GenOptions = {}): GenStudy {
  const rng = new Rng(seed);
  const profile = rng.pick(PROFILES);
  const lowerIsBetter = options.lowerIsBetter ?? rng.chance(0.45);
  const dir = lowerIsBetter ? -1 : 1; // the sign of a HELPFUL change
  const n = rng.int(...(options.replications ?? [5, 30]));
  const armCount = rng.int(...(options.arms ?? [2, 6]));
  const noise = profile.noise * (options.noise ?? 1);
  const mood = rng.weighted(MOODS);
  const weights = options.effects ?? MOOD_WEIGHTS[mood];
  const unequal = options.unequal ?? rng.chance(0.3);
  const costMode = options.costs ??
    rng.weighted<CostMode>([["stated", 30], ["equal", 25], ["none", 20], ["mixed", 25]]);
  const wantTarget = options.target ?? rng.chance(0.35);
  const wantFailure = options.failure ?? rng.chance(0.07);

  // Common random numbers: ONE draw per replication index, added to every
  // arm that has that replication. It is large against the arms' own noise,
  // which is exactly why the comparison has to be paired.
  const common = range(n + EXTRA_MAX).map(() => profile.common * rng.gauss());
  const value = (index: number, effect: number) => profile.base + common[index] + effect + noise * rng.gauss();

  // Roughly the half-width a paired difference of two arms will have. Effects
  // are sized in it so "faint" and "clear" mean the same on every KPI scale.
  const halfWidth = ((2 + 4 / n) * noise * Math.SQRT2) / Math.sqrt(n);

  // The reference. In an unequal study it sometimes lacks a few replications
  // the strategies have (never fewer than five of its own).
  let referenceIndices = range(n);
  if (unequal && n >= 7 && rng.chance(0.25)) {
    const drop = new Set(rng.shuffle(range(n)).slice(0, rng.int(1, 2)));
    referenceIndices = referenceIndices.filter((i) => !drop.has(i));
  }
  const reference: OracleArm = {
    label: "No response", cost: null, reps: new Map(referenceIndices.map((i) => [i, value(i, 0)])),
  };

  const indicesFor = (): number[] => {
    if (!unequal || !rng.chance(0.6)) return range(n);
    const how = rng.weighted([["drop", 40], ["extra", 30], ["both", 20], ["one-shared", 5], ["disjoint", 5]] as const);
    if (how === "one-shared") return [rng.int(0, n - 1), ...range(EXTRA_MAX - 1, n)];
    if (how === "disjoint") return range(EXTRA_MAX, n);
    let indices = range(n);
    if (how === "drop" || how === "both") {
      const drop = new Set(rng.shuffle(range(n)).slice(0, rng.int(1, Math.max(1, n - 3))));
      indices = indices.filter((i) => !drop.has(i));
    }
    if (how === "extra" || how === "both") indices = [...indices, ...range(rng.int(1, EXTRA_MAX), n)];
    return indices;
  };

  const equalPool = rng.shuffle([...COSTS]).slice(0, 2);
  const mixedPool = rng.shuffle([...COSTS]).slice(0, 3);
  const costFor = (): number | null => {
    if (costMode === "none") return null;
    if (costMode === "equal") return rng.pick(equalPool);
    if (costMode === "mixed") return rng.chance(0.4) ? null : rng.pick(mixedPool);
    return rng.pick(COSTS);
  };

  const labels = rng.shuffle([...LABELS]).slice(0, armCount);
  const helpfulSizes: number[] = [];
  const strategies: OracleArm[] = labels.map((label) => {
    const kind = rng.weighted([["helpful", weights.helpful], ["harmful", weights.harmful], ["null", weights.null]] as const);
    let size = 0;
    if (kind !== "null") {
      if (options.effectSize) size = rng.uniform(...options.effectSize);
      // Two helpful arms of the SAME size are what a tie is made of, so a
      // helpful arm often repeats the size of an earlier one.
      else if (kind === "helpful" && helpfulSizes.length > 0 && rng.chance(0.4)) size = rng.pick(helpfulSizes);
      else size = rng.chance(0.75) ? rng.uniform(2.5, 8) : rng.uniform(0.2, 1.5);
      if (kind === "helpful") helpfulSizes.push(size);
    }
    const effect = kind === "helpful" ? dir * size * halfWidth : kind === "harmful" ? -dir * size * halfWidth : 0;
    const cost = costFor();
    return { label, cost, reps: new Map(indicesFor().map((i) => [i, value(i, effect)])) };
  });

  // The target sits somewhere on the way from the reference's mean to the
  // best arm's (or short of the first, or beyond the second), so every one
  // of "already met", "some arms meet it" and "none does" occurs.
  let target: OracleTarget | null = null;
  let targetTag = "";
  if (wantTarget) {
    const referenceMean = meanOfArm(reference);
    let reach = 3 * halfWidth;
    for (const s of strategies) reach = Math.max(reach, dir * (meanOfArm(s) - referenceMean));
    const q = rng.pick([-0.6, 0.25, 0.5, 0.75, 1.4]) + rng.uniform(-0.1, 0.1);
    let at = referenceMean + dir * q * reach;
    // Never ON an arm's mean: "meets" must not turn on the last digit.
    const tooClose = (m: number) => Math.abs(m - at) <= 1e-6 * Math.max(Math.abs(m), Math.abs(at));
    while ([reference, ...strategies].some((a) => tooClose(meanOfArm(a)))) at += dir * 0.013 * reach;
    // The operator normally follows the KPI's direction. Now and then it
    // does not (a higher-is-better KPI with a cap): the rule applies the
    // operator it is given.
    const natural: OracleTarget["op"] = lowerIsBetter ? "<=" : ">=";
    const contrary: OracleTarget["op"] = lowerIsBetter ? ">=" : "<=";
    target = { op: rng.chance(0.08) ? contrary : natural, value: at };
    targetTag = target.op === natural ? "target" : "target-contrary";
  }

  // A failed run carries no replication rows.
  let failureTag = "";
  if (wantFailure) {
    const failed = rng.chance(0.3) ? reference : rng.pick(strategies);
    failed.failed = true;
    failed.reps = new Map();
    failureTag = failed === reference ? "failed-reference" : "failed-strategy";
  }

  const shape = [profile.name, mood, costMode, unequal ? "unequal" : "", targetTag, failureTag].filter(Boolean).join("/");
  return { seed, kind: "general", shape, input: { lowerIsBetter, reference, strategies, target }, unit: noise };
}

// ── the forced rows ─────────────────────────────────────────────────────────

/** The parts a forced study is assembled from.
 *
 * Every strategy is the reference, replication by replication, plus
 * something BOUNDED, so what the paired interval does is arithmetic and not
 * luck. With `a` the noise unit and n >= 5 shared replications:
 *
 *   if every paired difference lies within h of some centre c, then the sum
 *   of squared deviations is at most n h^2, the sd at most h sqrt(n/(n-1)),
 *   and the half-width at most t(n-1) h / sqrt(n-1) <= 2.776 h / 2 = 1.388 h.
 *
 *   shifted(k) minus the reference lies in (k +/- 1) a      -> h = a
 *     so for |k| >= 8 the mean is at least 7a from zero against a half-width
 *     of at most 1.388a: k >= 8 HELPS and k <= -8 WORSENS, always.
 *   shifted(k1) minus shifted(k2) lies in (k1 - k2 +/- 2) a  -> h = 2a
 *     so 14 apart, the mean is at least 12a against at most 2.776a: BETTER.
 *   twin(x) minus x is a wobble of at most a that sums to zero over the
 *     replications: its mean is zero and its half-width is not, so the two
 *     are NOT SEPARATED - and twin(x) still helps (h = 2a) and is still 14
 *     apart from what x is 14 apart from (h = 3a: 11a against 4.164a).
 *   flat() is twin(the reference): NOT RESOLVED. */
class Bench {
  readonly rng: Rng;
  readonly lowerIsBetter: boolean;
  /** The sign of a helpful change. */
  readonly dir: 1 | -1;
  readonly a: number;
  readonly n: number;
  private readonly profile: (typeof PROFILES)[number];
  private readonly referenceValues: number[];
  private readonly labels: string[];

  constructor(rng: Rng, minReplications = 5) {
    this.rng = rng;
    this.profile = rng.pick(PROFILES);
    this.lowerIsBetter = rng.chance(0.5);
    this.dir = this.lowerIsBetter ? -1 : 1;
    this.a = this.profile.noise;
    this.n = rng.int(minReplications, 30);
    this.referenceValues = range(this.n).map(() =>
      this.profile.base + this.profile.common * rng.gauss() + this.a * rng.uniform(-1, 1)
    );
    this.labels = rng.shuffle([...LABELS]);
  }

  private label(): string {
    return this.labels.pop() as string;
  }

  reference(): OracleArm {
    return { label: "No response", cost: null, reps: new Map(this.referenceValues.map((v, i) => [i, v])) };
  }

  referenceMean(): number {
    return meanOfArm(this.reference());
  }

  /** The reference moved k noise units in the helpful direction (k < 0:
   * the harmful one), with noise of its own in [-a, a]. */
  shifted(k: number, cost: number | null, indices: number[] = range(this.n)): OracleArm {
    const reps = new Map(indices.map((i) =>
      [i, this.referenceValues[i] + this.dir * (k + this.rng.uniform(-1, 1)) * this.a] as [number, number]
    ));
    return { label: this.label(), cost, reps };
  }

  /** `other` plus a wobble that sums to zero over its replications. */
  private wobbled(other: OracleArm, label: string, cost: number | null, amplitude: number): OracleArm {
    const indices = [...other.reps.keys()].sort((x, y) => x - y);
    const reps = new Map<number, number>();
    for (let j = 0; j + 1 < indices.length; j += 2) {
      const w = amplitude * this.a * this.rng.uniform(0.3, 1);
      reps.set(indices[j], (other.reps.get(indices[j]) as number) + w);
      reps.set(indices[j + 1], (other.reps.get(indices[j + 1]) as number) - w);
    }
    // An odd count leaves the last replication unmoved; the sum is still zero.
    if (indices.length % 2 === 1) {
      const last = indices[indices.length - 1];
      reps.set(last, other.reps.get(last) as number);
    }
    return { label, cost, reps };
  }

  /** An arm that cannot be separated from `other`. */
  twin(other: OracleArm, cost: number | null): OracleArm {
    return this.wobbled(other, this.label(), cost, 1);
  }

  /** An arm that cannot be separated from the reference: not resolved. */
  flat(cost: number | null): OracleArm {
    return this.wobbled(this.reference(), this.label(), cost, this.rng.uniform(1, 3));
  }

  /** An arm on replications the reference does not have: no pairs. Its own
   * mean sits k noise units to the helpful side of the reference's mean. */
  unpaired(k: number, cost: number | null): OracleArm {
    const centre = this.referenceMean() + this.dir * k * this.a;
    const reps = new Map(range(this.rng.int(5, 8), this.n + 3).map((i) =>
      [i, centre + this.rng.uniform(-1, 1) * this.a] as [number, number]
    ));
    return { label: this.label(), cost, reps };
  }

  /** A target the reference's mean meets, with room to spare. */
  targetMetByReference(): OracleTarget {
    return { op: this.naturalOp(), value: this.referenceMean() - this.dir * this.rng.uniform(3, 8) * this.a };
  }

  /** A target the reference's mean misses, by at least three noise units. */
  targetMissedByReference(): OracleTarget {
    return { op: this.naturalOp(), value: this.referenceMean() + this.dir * this.rng.uniform(3, 8) * this.a };
  }

  /** A target beyond the mean of every one of `arms`. */
  targetBeyond(arms: OracleArm[]): OracleTarget {
    let furthest = -Infinity;
    for (const s of arms) furthest = Math.max(furthest, this.dir * meanOfArm(s));
    return { op: this.naturalOp(), value: this.dir * furthest + this.dir * this.rng.uniform(3, 8) * this.a };
  }

  /** A target halfway between two means: the nearer one misses it, the
   * further one meets it. */
  targetBetween(misses: number, meets: number): OracleTarget {
    return { op: this.naturalOp(), value: (misses + meets) / 2 };
  }

  /** The least helpful own mean among `arms`. */
  weakestMean(arms: OracleArm[]): number {
    let weakest = Infinity;
    for (const s of arms) weakest = Math.min(weakest, this.dir * meanOfArm(s));
    return this.dir * weakest;
  }

  private naturalOp(): OracleTarget["op"] {
    return this.lowerIsBetter ? "<=" : ">=";
  }
}

function failedCopy(arm: OracleArm): OracleArm {
  return { label: arm.label, cost: arm.cost, failed: true, reps: new Map() };
}

export const FORCED_ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type ForcedRow = (typeof FORCED_ROWS)[number];

interface Built {
  shape: string;
  reference?: OracleArm;
  strategies: OracleArm[];
  target?: OracleTarget | null;
}

const LOW_COSTS = COSTS.slice(0, 2); // cheaper than any candidate
const MID_COSTS = COSTS.slice(2, 5); // the candidates
const HIGH_COSTS = COSTS.slice(5); // dearer than any candidate

// Row 1 - an arm of the study failed. The rest of the study is one row 6
// would recommend from, so a rule that forgets row 1 names an arm.
function buildRow1(b: Bench): Built {
  const shape = b.rng.pick(["strategy-failed", "reference-failed", "two-failed"]);
  const strategies = [
    b.shifted(b.rng.uniform(8, 20), b.rng.pick(MID_COSTS)),
    b.shifted(b.rng.uniform(8, 20), b.rng.pick(HIGH_COSTS)),
    b.flat(b.rng.pick(LOW_COSTS)),
  ];
  let reference = b.reference();
  // Sometimes with a target the reference meets: row 1 still comes first.
  const target = b.rng.chance(0.3) ? b.targetMetByReference() : null;
  const failOne = () => {
    const live = strategies.map((s, i) => (s.failed ? -1 : i)).filter((i) => i >= 0);
    const at = b.rng.pick(live);
    strategies[at] = failedCopy(strategies[at]);
  };
  if (shape === "reference-failed") reference = failedCopy(reference);
  else if (shape === "strategy-failed") failOne();
  else {
    failOne();
    if (b.rng.chance(0.5)) reference = failedCopy(reference);
    else failOne();
  }
  return { shape: target ? `${shape}+target` : shape, reference, strategies, target };
}

// Row 2 - a target the reference already meets.
function buildRow2(b: Bench): Built {
  const shape = b.rng.pick(["helper-present", "nothing-helps"]);
  const strategies = shape === "helper-present"
    ? [b.shifted(b.rng.uniform(8, 30), b.rng.pick(MID_COSTS)), b.flat(b.rng.pick(LOW_COSTS)), b.shifted(-b.rng.uniform(8, 20), null)]
    : [b.flat(b.rng.pick(COSTS)), b.shifted(-b.rng.uniform(8, 20), b.rng.pick(COSTS))];
  return { shape, strategies, target: b.targetMetByReference() };
}

// Row 3 - strategies help, a target is stated, and no helper's mean reaches it.
function buildRow3(b: Bench): Built {
  const shape = b.rng.pick(["all-miss", "non-helper-meets"]);
  const helpers = range(b.rng.int(1, 3)).map(() =>
    b.shifted(b.rng.uniform(8, 40), b.rng.chance(0.25) ? null : b.rng.pick(COSTS))
  );
  const others = [b.flat(b.rng.pick(LOW_COSTS))];
  if (b.rng.chance(0.5)) others.push(b.shifted(-b.rng.uniform(8, 20), b.rng.pick(COSTS)));
  const target = b.targetBeyond([...helpers, ...others]);
  // An arm whose own mean is past the target but which shares no replication
  // with the reference: it meets the target and does not "help".
  if (shape === "non-helper-meets") others.push(b.unpaired(80, b.rng.pick(LOW_COSTS)));
  return { shape, strategies: [...helpers, ...others], target };
}

// Row 4 - nothing helps and at least one arm is not resolved or has no pairs.
function buildRow4(b: Bench): Built {
  const shape = b.rng.pick(["all-flat", "flat-and-worse", "unpaired"]);
  const strategies: OracleArm[] = [];
  if (shape === "all-flat") {
    for (let i = b.rng.int(2, 4); i > 0; i--) strategies.push(b.flat(b.rng.chance(0.3) ? null : b.rng.pick(COSTS)));
  } else if (shape === "flat-and-worse") {
    strategies.push(b.flat(b.rng.pick(COSTS)), b.shifted(-b.rng.uniform(8, 30), b.rng.pick(COSTS)));
    if (b.rng.chance(0.5)) strategies.push(b.shifted(-b.rng.uniform(8, 30), null));
  } else {
    strategies.push(b.unpaired(b.rng.uniform(20, 60), b.rng.pick(COSTS)), b.shifted(-b.rng.uniform(8, 30), b.rng.pick(COSTS)));
    if (b.rng.chance(0.5)) strategies.push(b.flat(null));
  }
  // With a target the reference misses: nothing helps, so it changes nothing.
  const target = b.rng.chance(0.35) ? b.targetMissedByReference() : null;
  return { shape: target ? `${shape}+target` : shape, strategies, target };
}

// Row 5 - every strategy worsens.
function buildRow5(b: Bench): Built {
  const strategies = range(b.rng.int(2, 5)).map(() =>
    b.shifted(-b.rng.uniform(8, 40), b.rng.chance(0.3) ? null : b.rng.pick(COSTS))
  );
  const target = b.rng.chance(0.35) ? b.targetMissedByReference() : null;
  return { shape: target ? "all-worse+target" : "all-worse", strategies, target };
}

// Row 6 - one eligible strategy at the lowest stated cost. Whatever is
// cheaper does not help (or, with a target, helps and misses it).
function buildRow6(b: Bench, withTarget: boolean): Built {
  const shape = b.rng.pick(["plain", "uncosted-helper", "cheaper-nonhelpers"]);
  const k = b.rng.uniform(24, 34);
  const [winnerCost, dearerCost] = b.rng.shuffle([...MID_COSTS]).slice(0, 2).sort((x, y) => x - y);
  // Everything that helps (and, with a target, meets it): the winner, one
  // dearer arm, and in one shape an arm that states no cost.
  const eligible = [
    b.shifted(k, winnerCost),
    b.shifted(k + b.rng.uniform(0, 20), b.rng.chance(0.5) ? dearerCost : b.rng.pick(HIGH_COSTS)),
  ];
  if (shape === "uncosted-helper") eligible.push(b.shifted(k + 20, null));
  const strategies = [...eligible];
  if (shape === "cheaper-nonhelpers") {
    strategies.push(b.flat(b.rng.pick(LOW_COSTS)), b.shifted(-b.rng.uniform(8, 20), b.rng.pick(LOW_COSTS)));
  }
  let target: OracleTarget | null = null;
  if (withTarget) {
    // A helper 14 units short of the winner, at a LOWER cost: it helps, and
    // the target sits between its mean and the weakest eligible arm's - at
    // least six noise units from either.
    const weak = b.shifted(k - 14, b.rng.pick(LOW_COSTS));
    target = b.targetBetween(meanOfArm(weak), b.weakestMean(eligible));
    strategies.push(weak);
  }
  return { shape: withTarget ? `${shape}+target` : shape, strategies, target };
}

// What rows 7 and 8 put beside the candidates. None of these is a candidate:
// one helps more and costs more, one helps more and states no cost (it is
// eligible, so it must be LISTED), one is the cheapest arm and does not help.
function bystanders(b: Bench, strongerThan: number): { arms: OracleArm[]; tag: string } {
  const arms: OracleArm[] = [];
  const tags: string[] = [];
  if (b.rng.chance(0.5)) {
    arms.push(b.shifted(strongerThan + 30, b.rng.pick(HIGH_COSTS))); // helps more, costs more
    tags.push("dearer-stronger");
  }
  if (b.rng.chance(0.4)) {
    arms.push(b.shifted(strongerThan + 30, null)); // helps more, states no cost
    tags.push("uncosted-helper");
  }
  if (b.rng.chance(0.5)) {
    arms.push(b.flat(b.rng.pick(LOW_COSTS))); // cheapest of all, does not help
    tags.push("cheap-flat");
  }
  return { arms, tag: tags.join("+") };
}

// What rows 9 and 10 put beside the candidates: arms that DO state a cost
// and are not eligible. "No eligible strategy states a cost" must not be
// read as "no strategy states a cost".
function costedNonHelpers(b: Bench): { arms: OracleArm[]; tag: string } {
  const arms = [b.flat(b.rng.pick(COSTS))];
  if (b.rng.chance(0.5)) arms.push(b.shifted(-b.rng.uniform(8, 20), b.rng.pick(COSTS)));
  return { arms, tag: "costed-nonhelpers" };
}

// Rows 7 and 9 - one candidate better than each of the others. `cost` is the
// candidates' shared cost: a number for row 7, null for row 9.
function buildOneBest(b: Bench, cost: number | null): Built {
  const shape = b.rng.pick(cost === null ? ["sole", "clear-best", "best-of-three"] : ["clear-best", "best-of-three", "best-over-twins"]);
  const k = b.rng.uniform(8, 14);
  const candidates: OracleArm[] = [];
  if (shape !== "sole") {
    const second = b.shifted(k, cost);
    candidates.push(second);
    if (shape === "best-of-three") candidates.push(b.shifted(k + b.rng.uniform(0, 4), cost));
    if (shape === "best-over-twins") candidates.push(b.twin(second, cost));
  }
  candidates.push(b.shifted(k + 18 + b.rng.uniform(0, 10), cost));
  const extra = cost === null ? costedNonHelpers(b) : bystanders(b, k + 28);
  // With a target every candidate meets and the reference does not.
  const target = b.rng.chance(0.3) ? b.targetBetween(b.referenceMean(), b.weakestMean(candidates)) : null;
  return {
    shape: [shape, extra.tag, target ? "target" : ""].filter(Boolean).join("+"),
    strategies: [...candidates, ...extra.arms], target,
  };
}

// Rows 8 and 10 - several candidates, none better than each of the others.
function buildTie(b: Bench, cost: number | null): Built {
  const shape = b.rng.pick(["twins", "twins+dominated", "triplets", "disjoint"]);
  const candidates: OracleArm[] = [];
  let k = b.rng.uniform(24, 34);
  if (shape === "disjoint") {
    // Two helpers on separate halves of the replications: each pairs with
    // the reference, they do not pair with each other, so neither can be
    // "better by a paired interval" - however far apart their effects are.
    const cut = b.rng.int(5, b.n - 5);
    candidates.push(b.shifted(k, cost, range(cut)), b.shifted(k + b.rng.uniform(0, 40), cost, range(b.n - cut, cut)));
    k += 40;
  } else {
    const first = b.shifted(k, cost);
    candidates.push(first, b.twin(first, cost));
    if (shape === "triplets") candidates.push(b.twin(first, cost));
    // A third candidate both twins beat. No ONE arm is better than each of
    // the others, so it is a tie and the table names "all of them".
    if (shape === "twins+dominated") candidates.push(b.shifted(k - 14, cost));
  }
  const extra = cost === null ? costedNonHelpers(b) : bystanders(b, k);
  // Not for "disjoint": a half's own mean is not comparable to the
  // reference's mean over all replications, so no safe midpoint exists.
  const target = shape !== "disjoint" && b.rng.chance(0.3)
    ? b.targetBetween(b.referenceMean(), b.weakestMean(candidates))
    : null;
  return {
    shape: [shape, extra.tag, target ? "target" : ""].filter(Boolean).join("+"),
    strategies: [...candidates, ...extra.arms], target,
  };
}

/** A study built so that row `row` of the outcome table, and no earlier
 * one, applies. Row 6 alternates by seed: odd seeds state a target (basis
 * "cheapest that meets the target"), even seeds do not ("cheapest"). */
export function forceRow(row: ForcedRow, seed: number): GenStudy {
  const rng = new Rng((Math.imul(row, 0x9E3779B1) + seed) >>> 0);
  const tie = row === 8 || row === 10;
  // A tie may put two candidates on separate halves: at least five each.
  const b = new Bench(rng, tie ? 10 : 5);
  let built: Built;
  switch (row) {
    case 1: built = buildRow1(b); break;
    case 2: built = buildRow2(b); break;
    case 3: built = buildRow3(b); break;
    case 4: built = buildRow4(b); break;
    case 5: built = buildRow5(b); break;
    case 6: built = buildRow6(b, seed % 2 === 1); break;
    case 7: built = buildOneBest(b, rng.pick(MID_COSTS)); break;
    case 8: built = buildTie(b, rng.pick(MID_COSTS)); break;
    case 9: built = buildOneBest(b, null); break;
    default: built = buildTie(b, null); break;
  }
  return {
    seed, kind: `row-${row}`, shape: built.shape, unit: b.a,
    input: {
      lowerIsBetter: b.lowerIsBetter,
      reference: built.reference ?? b.reference(),
      // The order the arms were built in says which one is the candidate.
      // The rule must not be able to read that.
      strategies: rng.shuffle(built.strategies),
      target: built.target ?? null,
    },
  };
}

// ── variants of a study ─────────────────────────────────────────────────────

export function cloneArm(arm: OracleArm): OracleArm {
  const copy: OracleArm = { label: arm.label, cost: arm.cost, reps: new Map(arm.reps) };
  if (arm.failed !== undefined) copy.failed = arm.failed;
  return copy;
}

/** A deep copy: nothing a callee does to it reaches the original. */
export function cloneInput(input: OracleInput): OracleInput {
  return {
    lowerIsBetter: input.lowerIsBetter,
    reference: cloneArm(input.reference),
    strategies: input.strategies.map(cloneArm),
    target: input.target ? { ...input.target } : null,
  };
}

/** The same study with its strategy arms in another order - never the
 * original order when there are two arms or more. */
export function permuteStrategies(input: OracleInput, seed: number): OracleInput {
  const copy = cloneInput(input);
  const before = copy.strategies.map((s) => s.label).join("\n");
  new Rng(seed).shuffle(copy.strategies);
  if (copy.strategies.length > 1 && copy.strategies.map((s) => s.label).join("\n") === before) {
    copy.strategies.push(copy.strategies.shift() as OracleArm);
  }
  return copy;
}

/** The same study plus one arm that CANNOT be resolved against the
 * reference: the reference, replication by replication, plus a wobble that
 * sums to zero. Its mean difference is zero and its interval is not a point.
 * `cost` is the caller's to choose - the cheapest arm in the study is the
 * interesting choice, since it must still not be recommended. */
export function appendNullArm(study: GenStudy, seed: number, cost: number | null): OracleInput {
  const rng = new Rng(seed);
  const copy = cloneInput(study.input);
  const indices = [...copy.reference.reps.keys()].sort((x, y) => x - y);
  const reps = new Map<number, number>();
  for (let j = 0; j + 1 < indices.length; j += 2) {
    const w = study.unit * rng.uniform(0.5, 2);
    reps.set(indices[j], (copy.reference.reps.get(indices[j]) as number) + w);
    reps.set(indices[j + 1], (copy.reference.reps.get(indices[j + 1]) as number) - w);
  }
  if (indices.length % 2 === 1) {
    const last = indices[indices.length - 1];
    reps.set(last, copy.reference.reps.get(last) as number);
  }
  copy.strategies.splice(rng.int(0, copy.strategies.length), 0, { label: NULL_ARM_LABEL, cost, reps });
  return copy;
}

/** The same study with every KPI value, and the target, multiplied by a
 * positive constant. Stated costs are money, not the KPI: untouched. */
export function scaleStudy(input: OracleInput, factor: number): OracleInput {
  const copy = cloneInput(input);
  for (const arm of [copy.reference, ...copy.strategies]) {
    for (const [index, v] of arm.reps) arm.reps.set(index, v * factor);
  }
  if (copy.target) copy.target.value *= factor;
  return copy;
}

/** A seeded choice of `count` of the given replication indices. */
export function chooseIndices(indices: number[], count: number, seed: number): number[] {
  return new Rng(seed).shuffle([...indices]).slice(0, count).sort((x, y) => x - y);
}
