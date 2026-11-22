/**
 * Concentric-ring placement for the Firm-Level Network: the plant in the middle, one ring per tier, and, the part
 * that matters, WHERE on its ring each firm sits.
 *
 * The page used to put each tier's firms round their ring by a golden-angle spiral, which knows nothing about who
 * supplies whom. Connected firms landed on opposite sides and every line crossed every other. A firm belongs next to
 * its neighbours, so this orders each ring by the angle of the firms it is connected to (the barycentre heuristic for
 * crossing minimisation), sweeps outward and inward until nothing moves, and keeps the best of several starts by the
 * number of crossings it leaves. Radii, sizes and colours are the page's own; only the angle changes.
 *
 * Pure and deterministic (a seeded start, no Math.random): the same graph always gives the same picture, which a
 * recorded demo needs, and which makes it testable.
 */

export interface RingPoint {
  x: number;
  y: number;
}

export interface RingLayoutInput {
  /** `rings[0]` is the centre (the plant), `rings[1]` the first ring, and so on: node ids. */
  rings: string[][];
  /** Undirected pairs of node ids; edges to unknown ids are ignored. */
  edges: ReadonlyArray<readonly [string, string]>;
  center: RingPoint;
  /** Radius of ring k (k >= 1). */
  radius: (ring: number) => number;
  /** How many differently-ordered starts to try; the one with the fewest crossings wins. */
  starts?: number;
}

const TAU = Math.PI * 2;
/** Pair checks a layout may spend counting crossings (all starts together). */
const CROSSING_BUDGET = 6_000_000;

/** A small deterministic generator (mulberry32), so a layout never changes between runs. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const angleDiff = (a: number, b: number): number => {
  const d = Math.abs(((a - b) % TAU + TAU) % TAU);
  return d > Math.PI ? TAU - d : d;
};

/** Where k of n evenly spaced slots sit on a ring. */
const slot = (k: number, n: number): number => (TAU * k) / n;

/**
 * Give the ring's nodes the evenly spaced slots in the order of their target angles, rotated to where they were (so a
 * sweep refines the picture instead of spinning it). The best rotation is the circular mean of how far each node's slot
 * is from its current angle: O(n), where trying every shift was O(n^2) and froze the page at a thousand firms.
 */
function assign(order: string[], target: Map<string, number>, current: Map<string, number>): void {
  const n = order.length;
  if (n === 0) return;
  const sorted = [...order].sort((a, b) => (target.get(a) ?? 0) - (target.get(b) ?? 0));
  let sx = 0;
  let sy = 0;
  sorted.forEach((id, i) => {
    const d = (current.get(id) ?? 0) - slot(i, n);
    sx += Math.cos(d);
    sy += Math.sin(d);
  });
  const rotation = Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9 ? 0 : Math.atan2(sy, sx);
  sorted.forEach((id, i) => current.set(id, ((slot(i, n) + rotation) % TAU + TAU) % TAU));
}

/** The direction of the neighbours, as the circular mean of their angles; null when none is placed. */
function meanAngle(ids: string[], angle: Map<string, number>): number | null {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const id of ids) {
    const a = angle.get(id);
    if (a === undefined) continue;
    sx += Math.cos(a);
    sy += Math.sin(a);
    n++;
  }
  if (n === 0 || (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9)) return null;
  const m = Math.atan2(sy, sx);
  return m < 0 ? m + TAU : m;
}

/** Number of pairs of straight edges that cross (edges sharing a node do not count). */
export function countCrossings(pos: Map<string, RingPoint>, edges: ReadonlyArray<readonly [string, string]>): number {
  const cross = (o: RingPoint, a: RingPoint, b: RingPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  let count = 0;
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    const p1 = pos.get(a), p2 = pos.get(b);
    if (!p1 || !p2) continue;
    for (let j = i + 1; j < edges.length; j++) {
      const [c, d] = edges[j];
      if (a === c || a === d || b === c || b === d) continue;
      const p3 = pos.get(c), p4 = pos.get(d);
      if (!p3 || !p4) continue;
      const d1 = cross(p1, p2, p3), d2 = cross(p1, p2, p4), d3 = cross(p3, p4, p1), d4 = cross(p3, p4, p2);
      if (d1 * d2 < 0 && d3 * d4 < 0) count++;
    }
  }
  return count;
}

export function ringLayout({ rings, edges, center, radius, starts = 24 }: RingLayoutInput): Map<string, RingPoint> {
  const ringOf = new Map<string, number>();
  rings.forEach((ids, k) => ids.forEach((id) => ringOf.set(id, k)));

  // neighbours, only along known nodes, and never the centre (the plant is at the middle: it has no direction)
  const nb = new Map<string, string[]>();
  const clean: Array<[string, string]> = [];
  for (const [a, b] of edges) {
    if (!ringOf.has(a) || !ringOf.has(b) || a === b) continue;
    clean.push([a, b]);
    if (ringOf.get(a) === 0 || ringOf.get(b) === 0) continue;
    (nb.get(a) ?? nb.set(a, []).get(a)!).push(b);
    (nb.get(b) ?? nb.set(b, []).get(b)!).push(a);
  }

  const place = (angle: Map<string, number>): Map<string, RingPoint> => {
    const out = new Map<string, RingPoint>();
    rings.forEach((ids, k) => {
      if (k === 0) {
        // the plant: one in the middle, several on a small circle
        ids.forEach((id, i) => {
          const r = ids.length === 1 ? 0 : Math.min(30, 15 + ids.length * 2);
          const a = ids.length === 1 ? 0 : slot(i, ids.length);
          out.set(id, { x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r });
        });
        return;
      }
      for (const id of ids) {
        const a = angle.get(id) ?? 0;
        out.set(id, { x: center.x + Math.cos(a) * radius(k), y: center.y + Math.sin(a) * radius(k) });
      }
    });
    return out;
  };

  // Counting crossings is O(edges^2) per start. Within the budget (about 6 million pair checks in all) several starts are
  // tried and the best kept; above it one start is used and nothing is counted, so a project of thousands of firms is placed
  // in a moment (the barycentre sweeps alone already put connected firms side by side).
  const E = clean.length;
  const affordable = E === 0 ? starts : Math.floor(CROSSING_BUDGET / (E * E));
  const tries = Math.max(1, Math.min(starts, affordable));
  const counting = tries > 1;

  let best: Map<string, RingPoint> | null = null;
  let bestCrossings = Infinity;

  for (let s = 0; s < tries; s++) {
    const rand = rng(1234567 + s * 7919);
    const angle = new Map<string, number>();
    // a start: each ring's nodes in a (shuffled for s > 0) order on evenly spaced slots
    rings.forEach((ids, k) => {
      if (k === 0) return;
      const order = [...ids];
      if (s > 0) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      order.forEach((id, i) => angle.set(id, slot(i, order.length)));
    });

    let previous = "";
    for (let sweep = 0; sweep < 14; sweep++) {
      const ringIndexes = rings.map((_, k) => k).filter((k) => k >= 1);
      const sequence = sweep % 2 === 0 ? ringIndexes : [...ringIndexes].reverse();
      for (const k of sequence) {
        const ids = rings[k];
        const target = new Map<string, number>();
        for (const id of ids) target.set(id, meanAngle(nb.get(id) ?? [], angle) ?? angle.get(id) ?? 0);
        assign(ids, target, angle);
      }
      const key = [...angle.entries()].map(([id, a]) => `${id}:${a.toFixed(3)}`).join("|");
      if (key === previous) break; // nothing moved
      previous = key;
    }

    const pos = place(angle);
    const crossings = counting ? countCrossings(pos, clean) : 0;
    if (crossings < bestCrossings) {
      bestCrossings = crossings;
      best = pos;
    }
  }
  return best ?? place(new Map());
}
