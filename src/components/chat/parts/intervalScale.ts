/**
 * The ONE horizontal scale every interval plot of a Decision Brief shares
 * (ai-agents.md §30.6).
 *
 * This is the only arithmetic the client does on a brief, and it does it for
 * one purpose: to PLACE marks. `mean` and `ci` are read here and turned into a
 * position between 0 and 100; nothing in this module formats, rounds, sums,
 * compares or labels a result, and nothing it returns is ever printed. The
 * figures a reader sees are the payload's `text` fields
 * (supabase/functions/_shared/decisionBrief.ts).
 */

/** The numbers behind one interval, as the payload carries them. */
export interface PlottedInterval {
  mean: number;
  ci: number;
}

/** A linear scale over the padded span of every interval, always holding zero. */
export interface IntervalScale {
  min: number;
  max: number;
}

/** Air on both sides, so an end cap or the zero label never sits on the edge. */
const PAD = 0.07;

const usable = (i: PlottedInterval | null | undefined): i is PlottedInterval =>
  !!i && Number.isFinite(i.mean) && Number.isFinite(i.ci);

/** The low and high end of an interval; a negative half-width reads as its size. */
export function intervalEnds(i: PlottedInterval): { low: number; high: number } {
  const half = Math.abs(i.ci);
  return { low: i.mean - half, high: i.mean + half };
}

/**
 * One scale for all rows, so the lengths of two whiskers can be compared by
 * eye. It always includes zero — the line every row is read against — and it
 * is null when no row has an interval to draw.
 */
export function sharedIntervalScale(intervals: Array<PlottedInterval | null | undefined>): IntervalScale | null {
  let low = 0;
  let high = 0;
  let any = false;
  for (const i of intervals) {
    if (!usable(i)) continue;
    any = true;
    const ends = intervalEnds(i);
    if (ends.low < low) low = ends.low;
    if (ends.high > high) high = ends.high;
  }
  if (!any) return null;
  // Every interval is exactly zero: there is still a zero line to draw.
  if (high === low) return { min: -1, max: 1 };
  const pad = (high - low) * PAD;
  return { min: low - pad, max: high + pad };
}

/** Where `x` sits on the scale, as a percentage of the plot's width. */
export function scalePosition(scale: IntervalScale, x: number): number {
  const at = ((x - scale.min) / (scale.max - scale.min)) * 100;
  if (!Number.isFinite(at)) return 0;
  return at < 0 ? 0 : at > 100 ? 100 : at;
}
