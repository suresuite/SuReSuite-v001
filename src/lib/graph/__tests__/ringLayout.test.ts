import { describe, expect, it } from "vitest";
import { countCrossings, ringLayout } from "../ringLayout";

/** A small firm network: a plant, 6 direct suppliers, 8 tier-2 firms and 6 tier-3, wired in two clusters. */
function network() {
  const plant = ["P"];
  const t1 = ["a1", "a2", "a3", "b1", "b2", "b3"];
  const t2 = ["a4", "a5", "a6", "a7", "b4", "b5", "b6", "b7"];
  const t3 = ["a8", "a9", "a10", "b8", "b9", "b10"];
  const edges: Array<[string, string]> = [
    ...t1.map((t): [string, string] => ["P", t]),
    ["a4", "a1"], ["a5", "a1"], ["a5", "a2"], ["a6", "a2"], ["a7", "a3"], ["a6", "a3"],
    ["b4", "b1"], ["b5", "b1"], ["b5", "b2"], ["b6", "b2"], ["b7", "b3"], ["b6", "b3"],
    ["a8", "a4"], ["a9", "a5"], ["a10", "a7"], ["b8", "b4"], ["b9", "b5"], ["b10", "b7"],
  ];
  return { rings: [plant, t1, t2, t3], edges };
}

const radius = (k: number) => 180 * k;
const center = { x: 400, y: 300 };

/** What the page did before: tier members spread round their ring in the order given, ignoring the edges. */
function naive(rings: string[][]) {
  const pos = new Map<string, { x: number; y: number }>();
  rings.forEach((ids, k) => ids.forEach((id, i) => {
    const a = k === 0 ? 0 : (i * 2 * Math.PI) / ids.length + k;
    const r = k === 0 ? 0 : radius(k);
    pos.set(id, { x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r });
  }));
  return pos;
}

describe("ringLayout", () => {
  it("puts every node on its own ring, and the plant in the middle", () => {
    const { rings, edges } = network();
    const pos = ringLayout({ rings, edges, center, radius });
    expect(pos.size).toBe(rings.flat().length);
    expect(pos.get("P")).toEqual(center);
    rings.forEach((ids, k) => {
      if (k === 0) return;
      for (const id of ids) {
        const p = pos.get(id)!;
        expect(Math.hypot(p.x - center.x, p.y - center.y)).toBeCloseTo(radius(k), 6);
      }
    });
  });

  it("leaves fewer crossings than placing the rings blind to the edges", () => {
    const { rings, edges } = network();
    const arranged = countCrossings(ringLayout({ rings, edges, center, radius }), edges);
    const blind = countCrossings(naive(rings), edges);
    expect(arranged).toBeLessThan(blind);
  });

  it("is deterministic: the same graph gives the same picture", () => {
    const { rings, edges } = network();
    const a = ringLayout({ rings, edges, center, radius });
    const b = ringLayout({ rings, edges, center, radius });
    expect([...a.entries()]).toEqual([...b.entries()]);
  });

  it("keeps connected firms on the same side of the picture", () => {
    const { rings, edges } = network();
    const pos = ringLayout({ rings, edges, center, radius });
    const angle = (id: string) => Math.atan2(pos.get(id)!.y - center.y, pos.get(id)!.x - center.x);
    const gap = (a: string, b: string) => { const d = Math.abs(angle(a) - angle(b)); return d > Math.PI ? 2 * Math.PI - d : d; };
    // a tier-2 firm sits within a quarter turn of the direct supplier it feeds
    for (const [a, b] of edges) {
      if (a === "P") continue;
      expect(gap(a, b)).toBeLessThan(Math.PI / 2);
    }
  });

  it("ignores edges to unknown ids and copes with an empty ring", () => {
    const pos = ringLayout({ rings: [["P"], ["x"], []], edges: [["P", "x"], ["x", "ghost"]], center, radius });
    expect(pos.size).toBe(2);
  });
});
