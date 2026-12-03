import { cn } from "@/lib/utils";
import { intervalEnds, scalePosition, type IntervalScale, type PlottedInterval } from "./intervalScale";

/**
 * One row of the Decision Brief's interval plot (ai-agents.md §30.6): a
 * whisker from mean − ci to mean + ci and a dot at the mean, drawn against a
 * marked zero line on the scale every row shares.
 *
 * The plot conveys nothing on its own. The interval is printed beside it as
 * the server wrote it, and that printed text — never a number formatted here —
 * is what the accessible name and the hover title carry. `mean` and `ci`
 * place the marks and are used for nothing else.
 *
 * Marks are ink, not hue: hue in a brief belongs to the verdict word. The dot
 * carries a ring in the surface colour so it stays legible where it sits on
 * the zero line or on a cap. Every x position is a percentage of the SVG's
 * own width, so the plot follows its column and no viewBox stretches the dot;
 * the SVG fills its cell, so the zero line runs the full height of the row.
 */

const pct = (n: number) => n + "%";

/** Half the height of a whisker's end cap, in px. */
const CAP = 4.5;

export interface IntervalPlotProps {
  /** The shared scale; a row is drawn on nothing else. */
  scale: IntervalScale;
  /** The interval to draw. Null draws the zero line alone, so a row with no
   * interval (the baseline, a failed arm) still carries the line. */
  interval: PlottedInterval | null;
  /** The row's label — for the accessible name only. */
  label: string;
  /** The interval exactly as the server printed it — for the accessible name only. */
  intervalText: string;
  /** Where the whisker sits, in px from the top of the row: the middle of the
   * row's first text line, so the mark and its printed interval share a line
   * however far the row's label wraps. Left out, the whisker is centred. */
  markY?: number;
  className?: string;
}

function ZeroLine({ at }: { at: string }) {
  return <line x1={at} x2={at} y1="0" y2="100%" className="stroke-[#a3a3a3]" strokeWidth={1} shapeRendering="crispEdges" />;
}

/** A whisker's end cap: a short tick centred on the whisker. */
function EndCap({ at, y }: { at: string; y: string | number }) {
  return (
    <rect x={at} y={y} width={1.5} height={CAP * 2} transform={"translate(-0.75 -" + CAP + ")"} className="fill-foreground" />
  );
}

export function IntervalPlot({ scale, interval, label, intervalText, markY, className }: IntervalPlotProps) {
  const zero = pct(scalePosition(scale, 0));
  const drawn = interval && Number.isFinite(interval.mean) && Number.isFinite(interval.ci) ? interval : null;

  if (!drawn) {
    return (
      <svg aria-hidden="true" focusable="false" className={cn("block h-full w-full", className)}>
        <ZeroLine at={zero} />
      </svg>
    );
  }

  const ends = intervalEnds(drawn);
  const low = pct(scalePosition(scale, ends.low));
  const high = pct(scalePosition(scale, ends.high));
  const name = label + ": " + intervalText;
  const y = typeof markY === "number" ? markY : "50%";

  return (
    <svg role="img" aria-label={name} focusable="false" className={cn("block h-full w-full", className)}>
      <title>{name}</title>
      <ZeroLine at={zero} />
      <line x1={low} x2={high} y1={y} y2={y} className="stroke-foreground" strokeWidth={2} />
      <EndCap at={low} y={y} />
      <EndCap at={high} y={y} />
      <circle
        cx={pct(scalePosition(scale, drawn.mean))}
        cy={y}
        r={4.5}
        className="fill-foreground stroke-background"
        strokeWidth={2}
      />
    </svg>
  );
}
