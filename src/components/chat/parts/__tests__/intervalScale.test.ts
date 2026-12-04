/**
 * The one piece of arithmetic the client does on a brief: placing marks. It is
 * tested as placement and nothing else — a position between 0 and 100 on a
 * scale every row shares.
 */
import { describe, expect, it } from "vitest";
import { intervalEnds, scalePosition, sharedIntervalScale } from "../intervalScale";

describe("the shared interval scale", () => {
  it("always holds zero, even when every interval sits on one side of it", () => {
    const scale = sharedIntervalScale([{ mean: 0.05, ci: 0.01 }, { mean: 0.03, ci: 0.01 }]);
    expect(scale).not.toBeNull();
    expect(scale!.min).toBeLessThan(0);
    expect(scale!.max).toBeGreaterThan(0.06);
    const zero = scalePosition(scale!, 0);
    expect(zero).toBeGreaterThan(0);
    expect(zero).toBeLessThan(100);
  });

  it("is one scale for all rows: a wider interval is drawn wider", () => {
    const narrow = { mean: 0.05, ci: 0.01 };
    const wide = { mean: -0.06, ci: 0.03 };
    const scale = sharedIntervalScale([narrow, wide])!;
    const width = (i: { mean: number; ci: number }) =>
      scalePosition(scale, intervalEnds(i).high) - scalePosition(scale, intervalEnds(i).low);
    expect(width(wide)).toBeCloseTo(width(narrow) * 3, 6);
    // Both sides of zero, in order.
    expect(scalePosition(scale, wide.mean)).toBeLessThan(scalePosition(scale, 0));
    expect(scalePosition(scale, narrow.mean)).toBeGreaterThan(scalePosition(scale, 0));
  });

  it("keeps every end inside the plot, with air at both edges", () => {
    const intervals = [{ mean: 0.0523, ci: 0.0108 }, { mean: -0.0608, ci: 0.0091 }];
    const scale = sharedIntervalScale(intervals)!;
    for (const i of intervals) {
      const { low, high } = intervalEnds(i);
      expect(scalePosition(scale, low)).toBeGreaterThan(0);
      expect(scalePosition(scale, high)).toBeLessThan(100);
    }
  });

  it("skips rows with no interval and is null when no row has one", () => {
    expect(sharedIntervalScale([null, undefined])).toBeNull();
    expect(sharedIntervalScale([])).toBeNull();
    expect(sharedIntervalScale([null, { mean: Number.NaN, ci: 0.1 }])).toBeNull();
    expect(sharedIntervalScale([null, { mean: 0.02, ci: 0.01 }])).not.toBeNull();
  });

  it("still has a zero line to draw when every interval is exactly zero", () => {
    const scale = sharedIntervalScale([{ mean: 0, ci: 0 }])!;
    expect(scalePosition(scale, 0)).toBe(50);
  });

  it("reads a negative half-width as its size and clamps a point off the scale", () => {
    expect(intervalEnds({ mean: 1, ci: -0.25 })).toEqual({ low: 0.75, high: 1.25 });
    const scale = { min: -1, max: 1 };
    expect(scalePosition(scale, -5)).toBe(0);
    expect(scalePosition(scale, 5)).toBe(100);
    expect(scalePosition({ min: 0, max: 0 }, 0)).toBe(0);
  });
});
