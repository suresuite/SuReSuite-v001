import {
  CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ARM_WORDS, arm, money, pct, points1, study, type ArmKey,
} from "@/lib/sim/demoStory";
import { STORY_COLORS, weekRange } from "./storyTheme";
import { fillSummary, stepWords, type Who } from "./storyWords";

const e = study.events;


interface FillProps {
  /** Which plans to draw. The usual plan is always grey and dashed. */
  arms: ArmKey[];
  who: Who;
  /** Draw the agents' line only up to this week (the play control); null draws all of it. */
  upTo: number | null;
  height?: number;
}

const pctTick = (v: number) => `${Math.round(v * 100)} %`;

/** Orders filled, week by week: the usual plan against the agents. */
export function FillChart({ arms, who, upTo, height = 240 }: FillProps) {
  const rows = weekRange().map((w) => {
    const row: Record<string, number | null> = { week: w };
    for (const k of arms) {
      const a = arm(k);
      const v = (who === "key" ? a.weekly.key_fill : a.weekly.fill)[w];
      row[k] = k !== "static" && upTo !== null && w > upTo ? null : v;
    }
    return row;
  });
  return (
    <figure className="m-0">
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 18, right: 12, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="#e6e6e6" vertical={false} />
            <ReferenceArea x1={e.outage.from_week} x2={e.outage.to_week} fill={STORY_COLORS.trouble} fillOpacity={0.08}
              label={{ value: `Supplier ${e.outage.supplier} down`, position: "insideTop", fontSize: 11, fill: STORY_COLORS.trouble }} />
            {upTo !== null && <ReferenceLine x={upTo} stroke="#171717" strokeWidth={1} />}
            <XAxis dataKey="week" type="number" domain={["dataMin", "dataMax"]} tickCount={8}
              tick={{ fontSize: 11, fill: "#6b6b6b" }} tickLine={false} axisLine={{ stroke: "#c9c9c9" }} />
            <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={pctTick} width={52}
              tick={{ fontSize: 11, fill: "#6b6b6b" }} tickLine={false} axisLine={false} />
            <Tooltip
              formatter={(v: number, name: string) => [pct(v), ARM_WORDS[name as ArmKey].name.replace(/^\+ Test before acting$/, "With the agents")]}
              labelFormatter={(w) => `Week ${w}`}
              contentStyle={{ fontSize: 12, borderRadius: 4, borderColor: "#d4d4d4" }} />
            {arms.map((k) => (
              <Line key={k} dataKey={k} type="monotone" dot={false} isAnimationActive={false} connectNulls={false}
                stroke={k === "static" ? STORY_COLORS.usual : STORY_COLORS.agents}
                strokeWidth={k === "static" ? 2 : 2.5}
                strokeDasharray={k === "static" ? "5 4" : undefined} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {arms.map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <svg width="22" height="6" aria-hidden>
              <line x1="0" y1="3" x2="22" y2="3" strokeWidth={k === "static" ? 2 : 2.5}
                stroke={k === "static" ? STORY_COLORS.usual : STORY_COLORS.agents}
                strokeDasharray={k === "static" ? "5 4" : undefined} />
            </svg>
            {k === "static" ? "The usual plan" : "With the agents"}
          </span>
        ))}
        <span>Average of {study.replications} runs. Week numbers count from the start of the run.</span>
      </div>
      <figcaption className="sr-only">{fillSummary(arms, who)}</figcaption>
    </figure>
  );
}

/**
 * The ladder: one row per plan, each adding one thing to the row above. The bar
 * is the share of orders filled (it starts at zero); the whisker is the 95 %
 * interval; the right-hand columns give net revenue and what the step added.
 */
export function ResultLadder() {
  return (
    <div className="flex flex-col" role="table" aria-label="Each step of the comparison, from the usual plan to the full control tower">
      <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.6fr)_7rem_minmax(0,1.2fr)] gap-3 border-b border-border pb-1 text-[11px] text-muted-foreground md:grid" role="row">
        <span role="columnheader">Plan</span>
        <span role="columnheader">Orders filled</span>
        <span role="columnheader" className="text-right">Net revenue</span>
        <span role="columnheader">What this step added to net revenue</span>
      </div>
      {study.ladder.map((a) => {
        const usual = a.key === "static";
        const color = usual ? STORY_COLORS.usual : STORY_COLORS.agents;
        const lo = Math.max(0, a.fill.mean - a.fill.half_width);
        const hi = Math.min(1, a.fill.mean + a.fill.half_width);
        return (
          <div key={a.key} role="row"
            className="grid grid-cols-1 gap-x-3 gap-y-1 border-b border-border/70 py-2.5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.6fr)_7rem_minmax(0,1.2fr)] md:items-center">
            <div role="cell" className="min-w-0">
              <p className="text-sm font-medium">{ARM_WORDS[a.key].name}</p>
              <p className="text-xs text-muted-foreground">{ARM_WORDS[a.key].adds}</p>
            </div>
            <div role="cell" className="flex items-center gap-2">
              <div className="relative h-4 min-w-0 flex-1 rounded-sm bg-muted">
                <div className="h-full rounded-r-[4px]" style={{ width: `${a.fill.mean * 100}%`, background: color }} />
                <div className="absolute top-1/2 h-px bg-foreground" aria-hidden
                  style={{ left: `${lo * 100}%`, width: `${Math.max(0.6, (hi - lo) * 100)}%` }} />
                <div className="absolute top-[3px] h-2.5 w-px bg-foreground" style={{ left: `${lo * 100}%` }} aria-hidden />
                <div className="absolute top-[3px] h-2.5 w-px bg-foreground" style={{ left: `${hi * 100}%` }} aria-hidden />
              </div>
              <span className="w-[4.2rem] shrink-0 text-right text-sm tabular-nums">{pct(a.fill.mean)}</span>
            </div>
            <div role="cell" className="text-sm tabular-nums md:text-right">
              <span className="text-xs text-muted-foreground md:hidden">Net revenue </span>
              {money(a.net_revenue.mean)}
            </div>
            <div role="cell" className="text-sm tabular-nums">
              {a.d_net_revenue ? (
                <span className={a.d_net_revenue.significant ? "" : "text-muted-foreground"}>
                  <span className="text-xs text-muted-foreground md:hidden">This step added </span>
                  {stepWords(a.d_net_revenue)}
                </span>
              ) : (
                <span className="text-muted-foreground">where the comparison starts</span>
              )}
            </div>
          </div>
        );
      })}
      <p className="pt-2 text-xs text-muted-foreground">
        Bars start at zero. The thin black mark on each bar, and every {"\u00b1"}, is the 95 % interval over{" "}
        {study.replications} paired runs: the same demand and the same trouble in every plan.
      </p>
    </div>
  );
}

/** Same budget, two ways to aim it: what the stress test ranks first, or the biggest spend. */
export function BudgetCompare() {
  return (
    <div className="flex flex-col gap-3">
      {study.budgets.map((b) => (
        <div key={b.budget} className="flex flex-col gap-1">
          <p className="text-xs font-medium">A budget of {money(b.budget)}</p>
          {([["nexus", "Aimed by the stress test", STORY_COLORS.agents], ["volume", "Aimed at the biggest spend", STORY_COLORS.usual]] as const).map(
            ([k, label, color]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-[10.5rem] shrink-0 text-xs text-muted-foreground">{label}</span>
                <div className="h-3 min-w-0 flex-1 rounded-sm bg-muted">
                  <div className="h-full rounded-r-[4px]" style={{ width: `${b[k].fill.mean * 100}%`, background: color }} />
                </div>
                <span className="w-[3.6rem] shrink-0 text-right text-xs tabular-nums">{pct(b[k].fill.mean)}</span>
              </div>
            ))}
          <p className="text-xs text-muted-foreground">
            {b.d_net_revenue.identical
              ? "No difference: this budget is large enough to protect everything, so the order does not matter."
              : `The stress test's order earns ${stepWords(b.d_net_revenue)} more net revenue (${points1(b.d_fill.mean)} points of orders filled).`}
          </p>
        </div>
      ))}
    </div>
  );
}
