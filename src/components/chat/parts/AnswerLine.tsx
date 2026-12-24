import { useState } from "react";
import type { AnswerLineChart, AnswerPairChart } from "../../../../supabase/functions/_shared/answerCard";
import { listOf } from "./cardKit";

/**
 * The two forms of ai-agents.md section 32 that are not bars or intervals:
 * one measure over the weeks of a run, and two values of one measure. Both
 * draw only what the payload holds; every number printed is the payload's own
 * `text`.
 */

// The top margin holds the band's words, clear of the line.
const W = 560, H = 160, L = 44, R = 12, T = 22, B = 22;

export function Line({ chart }: { chart: AnswerLineChart }) {
  const points = listOf<AnswerLineChart["points"][number]>(chart.points).filter((p) => Number.isFinite(p.week) && Number.isFinite(p.raw));
  const [at, setAt] = useState<number | null>(null);
  if (points.length < 2) return null;
  const first = points[0].week, last = points[points.length - 1].week;
  const lo = Math.min(...points.map((p) => p.raw)), hi = Math.max(...points.map((p) => p.raw));
  // A flat series still gets a visible band of axis.
  const pad = hi === lo ? Math.max(Math.abs(hi) * 0.1, 0.01) : 0;
  const min = lo - pad, max = hi + pad;
  const x = (w: number) => L + ((w - first) / (last - first)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(p.week).toFixed(1)},${y(p.raw).toFixed(1)}`).join(" ");
  const band = chart.band && Number.isFinite(chart.band.from) && Number.isFinite(chart.band.to) ? chart.band : null;
  const bx0 = band ? x(Math.max(first, band.from)) : 0, bx1 = band ? x(Math.min(last, band.to)) : 0;
  const low = points.reduce((a, p) => (p.raw < a.raw ? p : a), points[0]);
  const end = points[points.length - 1];
  const step = Math.max(1, Math.ceil((last - first) / 6));
  const ticks = points.filter((p) => (p.week - first) % step === 0).map((p) => p.week);
  const hover = at === null ? null : points[at];
  const nearest = (clientX: number, box: DOMRect) => {
    const wk = first + ((((clientX - box.left) / box.width) * W - L) / (W - L - R)) * (last - first);
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(p.week - wk) < Math.abs(points[best].week - wk)) best = i; });
    return best;
  };
  return (
    <div className="relative mt-2" data-line="">
      <svg
        viewBox={`0 0 ${W} ${H}`} role="img" className="block h-auto w-full touch-none"
        aria-label={`${chart.title}: ${points[0].text} in week ${first}, lowest ${low.text} in week ${low.week}, ${end.text} in week ${last}.`}
        onPointerMove={(e) => setAt(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setAt(null)}
      >
        {(hi === lo ? [lo] : [min, max]).map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-[--zinc-border]" strokeWidth={1} />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end" fontSize={10} className="fill-muted-foreground font-mono tabular-nums">
              {(i === 0 ? low : points.reduce((a, p) => (p.raw > a.raw ? p : a), points[0])).text}
            </text>
          </g>
        ))}
        {band && bx1 >= bx0 ? (
          <g data-band="">
            <rect x={bx0} y={T} width={Math.max(2, bx1 - bx0)} height={H - T - B} className="fill-red-700 dark:fill-red-400" opacity={0.08} />
            <text x={Math.min(bx0, W - R - 90)} y={T - 8} fontSize={10} fontWeight={600} className="fill-red-700 dark:fill-red-400">{chart.band!.text}</text>
          </g>
        ) : null}
        <path d={d} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-indigo-600 dark:stroke-indigo-400" />
        {ticks.map((w) => (
          <text key={w} x={x(w)} y={H - 6} textAnchor="middle" fontSize={10} className="fill-muted-foreground font-mono tabular-nums">{w}</text>
        ))}
        <text x={W - R} y={H - 6} textAnchor="end" fontSize={10} className="fill-muted-foreground">week</text>
        {hover ? (
          <g data-hover="">
            <line x1={x(hover.week)} x2={x(hover.week)} y1={T} y2={H - B} className="stroke-foreground" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={x(hover.week)} cy={y(hover.raw)} r={4} className="fill-indigo-600 stroke-background dark:fill-indigo-400" strokeWidth={2} />
          </g>
        ) : null}
      </svg>
      <p className="m-0 mt-1 text-[11.5px] leading-[1.45] text-foreground" aria-live="polite">
        <span aria-hidden="true" className="mr-1.5 inline-block h-0.5 w-3 translate-y-[-3px] bg-indigo-600 dark:bg-indigo-400" />
        {chart.series}
        <span className="text-muted-foreground">
          {hover ? ` · week ${hover.week}: ` : ` · lowest in week ${low.week}: `}
        </span>
        <span className="font-mono tabular-nums">{(hover ?? low).text}</span>
      </p>
    </div>
  );
}

const TONE: Record<string, string> = {
  pick: "bg-indigo-600 dark:bg-indigo-400",
  rest: "bg-[#a3a3a3] dark:bg-neutral-500",
  loss: "bg-red-700 dark:bg-red-400",
};
const TONE_TEXT: Record<string, string> = { loss: "text-red-700 dark:text-red-400" };

export function Pair({ chart }: { chart: AnswerPairChart }) {
  const bars = listOf<AnswerPairChart["bars"][number]>(chart.bars).slice(0, 2);
  const raws = bars.map((b) => (typeof b.raw === "number" && Number.isFinite(b.raw) ? Math.abs(b.raw) : 0));
  const top = Math.max(...raws, 0);
  return (
    <div className="mt-2" data-pair="">
      <ul aria-label={chart.title} className="m-0 list-none p-0">
        {bars.map((b, i) => (
          <li key={i} data-bar={i} data-tone={b.tone} className="border-b border-[--zinc-border] py-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[12.5px] leading-[1.4] text-foreground [overflow-wrap:anywhere]">{b.label}</span>
              <span className="whitespace-nowrap font-mono text-[13px] font-medium tabular-nums text-foreground">{b.text}</span>
            </div>
            <span aria-hidden="true" className="mt-1.5 block h-2 w-full">
              {top > 0 ? <span className={`block h-2 rounded-r-[4px] ${TONE[b.tone] ?? TONE.rest}`} style={{ width: `${Math.max(1, (raws[i] / top) * 100)}%` }} /> : null}
            </span>
          </li>
        ))}
      </ul>
      {chart.change?.text ? (
        <p className="m-0 mt-2 flex items-baseline justify-between gap-3 text-[12.5px]" data-change="" data-tone={chart.change.tone}>
          <span className="text-muted-foreground">{chart.change.label}</span>
          <span className={`font-mono font-medium tabular-nums ${TONE_TEXT[chart.change.tone] ?? "text-foreground"}`}>{chart.change.text}</span>
        </p>
      ) : null}
    </div>
  );
}
