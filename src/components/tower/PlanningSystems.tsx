import { useState } from "react";
import { cn } from "@/lib/utils";
import { FROZEN_CELL } from "@/components/shared/frozenCell";
import { CYCLE_COLUMNS, IBP_STEPS, MAS_STEPS, MAX_ROUNDS, SYSTEM_KEYS, WEEKLY_LOOP, cycleRow, gainOverIbp, paper, pct1, type SystemKey, type Weekly } from "@/lib/sim/planningSystems";
import { Chip, Info, Micro } from "./CaseParts";
import { TONE } from "./tone";

const CARD = "rounded-sm border border-[var(--hair-border)] bg-card";
// One colour per planning system, everywhere: the agents' teal for the MAS, ink for IBP, grey for MRP.
const INK: Record<SystemKey, string> = { MAS: TONE.agents, IBP: "#18181b", MRP: "#a1a1aa" };
const NAME: Record<SystemKey, string> = { MRP: "MRP alone", IBP: "IBP, monthly", MAS: "Multi-agent, weekly" };

/** Value fill rate per week for the three systems, labelled at the line ends. */
function Lines({ weekly, mean, lo, hi, band, label }: { weekly: Weekly; mean: Record<SystemKey, number>; lo: number; hi: number; band?: [number, number]; label: string }) {
  const W = 560, H = 200, X = 34, R = 78, Y = 10, B = 24;
  const weeks = paper.weeks;
  const x = (w: number) => X + ((w - weeks[0]) / (weeks[weeks.length - 1] - weeks[0])) * (W - X - R);
  const y = (v: number) => Y + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - Y - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  const last = (k: SystemKey) => { const s = weekly[k]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return { i, v: s[i] as number }; return { i: 0, v: lo }; };
  // Spread the end labels so they never sit on each other.
  const ends = SYSTEM_KEYS.map((k) => ({ k, ...last(k), ty: y(last(k).v) })).sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < ends.length; i++) if (ends[i].ty - ends[i - 1].ty < 13) ends[i].ty = ends[i - 1].ty + 13;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label} data-testid="systems-chart">
      {band && <rect x={x(band[0])} y={Y} width={x(band[1]) - x(band[0])} height={H - Y - B} fill="var(--brand-red)" opacity={0.08} />}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={X} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--hair-divider)" />
          <text x={X - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="hsl(var(--muted-foreground))">{`${(t * 100).toFixed(0)}`}</text>
        </g>
      ))}
      {[weeks[0], 48, 68, 88, 108, weeks[weeks.length - 1]].map((w) => (
        <text key={w} x={x(w)} y={H - 7} textAnchor="middle" fontSize={10.5} fill="hsl(var(--muted-foreground))">{w}</text>
      ))}
      {SYSTEM_KEYS.map((k) => {
        const d = weekly[k].map((v, i) => (v == null ? null : `${x(weeks[i]).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean).join(" L");
        return <path key={k} d={`M${d}`} fill="none" stroke={INK[k]} strokeWidth={k === "MAS" ? 2.25 : 1.75} strokeLinejoin="round" data-system={k} />;
      })}
      {ends.map((e) => (
        <text key={e.k} x={W - R + 6} y={e.ty + 3.5} fontSize={11} fontWeight={600} fill={INK[e.k]}>{`${e.k} ${(mean[e.k] * 100).toFixed(1)}`}</text>
      ))}
    </svg>
  );
}

function Steps({ title, steps, tone, signal }: { title: string; steps: { when: string; what: string; note?: string }[]; tone?: string; signal: string }) {
  return (
    <div className="flex flex-col gap-2" data-process={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-semibold">{title}</span>
        <span className="text-[11.5px] font-medium" style={{ color: TONE.pending }}>{signal}</span>
      </div>
      <ol className="flex flex-col gap-1">
        {steps.map((s, i) => (
          <li key={s.when} className="flex items-baseline gap-3 rounded-sm border px-3 py-1.5" style={{ borderColor: tone && i === 0 ? tone : "var(--hair-rule)" }}>
            <span className="w-[74px] shrink-0 text-[11.5px] tabular-nums text-muted-foreground">{s.when}</span>
            <span className="text-[13px] font-medium">{s.what}</span>
            {s.note && <span className="truncate text-[11.5px] text-muted-foreground">{s.note}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The paper's comparison: three planning systems, the same supply chain, the same tools. */
export default function PlanningSystems() {
  const [sup, setSup] = useState(paper.disruptions[0].supplier);
  const bau = paper.business_as_usual;
  const d = paper.disruptions.find((x) => x.supplier === sup)!;
  const who = paper.suppliers.find((s) => s.id === sup)!;
  const gains = gainOverIbp();
  const rows = ["mrp", "ibp_monthly", "ibp_weekly", "mas_weekly"].map(cycleRow);
  return (
    <section id="systems" aria-labelledby="systems-title" className="flex flex-col gap-3" data-testid="planning-systems">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="systems-title" className="text-[15px] font-semibold">Monthly planning or weekly agents?</h2>
        <span className="flex items-center gap-1 text-[12px] text-muted-foreground">
          {`${paper.paper.authors} ${paper.paper.venue}`}
          <Info label="the study">{`${paper.design.data}. ${paper.design.replications} replications, ${paper.design.measured_weeks} measured weeks after a ${paper.design.warmup_weeks}-week warm-up, ${paper.design.runs_per_system} disruption runs per system. Measure: ${paper.measure}. The three systems share one planning model, the same tools and the same data; they differ in when they act.`}</Info>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SYSTEM_KEYS.map((k) => (
          <div key={k} className={cn(CARD, "flex flex-col gap-1 p-4")} data-system-tile={k} style={k === "MAS" ? { borderColor: TONE.agents } : undefined}>
            <Micro>{NAME[k]}</Micro>
            <span className="text-[26px] font-semibold leading-none tabular-nums" style={{ color: k === "MAS" ? TONE.agents : undefined }}>{pct1(bau.mean[k])}</span>
            <span className="text-[12px] text-muted-foreground">value fill rate, no disruption</span>
          </div>
        ))}
      </div>

      <div className={cn(CARD, "grid grid-cols-1 gap-5 p-4 md:grid-cols-2 md:p-5")}>
        <Steps title="Traditional IBP" steps={IBP_STEPS} signal="A disruption signal waits for the next cycle" />
        <Steps title="Multi-agent system" steps={MAS_STEPS} tone={TONE.agents} signal="A disruption signal is used the same week" />
      </div>

      <div className={cn(CARD, "flex flex-col gap-3 p-4")} data-testid="weekly-loop">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Micro>One planning week of the agents</Micro>
          <span className="flex items-center gap-1 text-[12px] text-muted-foreground">{`At most ${MAX_ROUNDS} rounds, then the plan is in force next week`}<Info label="the limits">{paper.limits.join(" ")}</Info></span>
        </div>
        <ol className="grid grid-cols-1 gap-2 md:grid-cols-5">
          {WEEKLY_LOOP.map((m) => (
            <li key={m.n} className="flex flex-col gap-1 rounded-sm border border-[var(--hair-rule)] p-3" data-loop-step={m.n}>
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white" style={{ background: TONE.agents }}>{m.n}</span>
                <span className="text-[13px] font-semibold">{m.what}</span>
              </span>
              <span className="text-[12px]">{`${m.from} \u2192 ${m.to}`}</span>
              <span className="text-[11.5px] text-muted-foreground">{m.note}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className={cn(CARD, "flex flex-col gap-2 p-4")}>
          <div className="flex items-center justify-between gap-2"><Micro>{"Business as usual \u00b7 mean at the line ends"}</Micro><Chip tone={TONE.agents}>{`+${((bau.mean.MAS - bau.mean.IBP) * 100).toFixed(1)} points over IBP`}</Chip></div>
          <Lines weekly={bau.weekly} mean={bau.mean} lo={0.95} hi={0.985} label={`Value fill rate per week without disruption: MAS ${pct1(bau.mean.MAS)}, IBP ${pct1(bau.mean.IBP)}, MRP ${pct1(bau.mean.MRP)}.`} />
        </div>
        <div className={cn(CARD, "flex flex-col gap-2 p-4")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Micro>{`16-week disruption \u00b7 ${who.title}`}</Micro>
            <div role="tablist" aria-label="Disrupted supplier" className="flex gap-1">
              {paper.suppliers.map((s) => (
                <button key={s.id} type="button" role="tab" aria-selected={s.id === sup} data-supplier={s.id} onClick={() => setSup(s.id)}
                  className={cn("h-11 w-11 rounded-sm border text-[13px] font-semibold md:h-7 md:w-8", s.id === sup ? "border-foreground bg-foreground text-background" : "border-[var(--hair-rule)] text-muted-foreground hover:text-foreground")}>
                  {s.id}
                </button>
              ))}
            </div>
          </div>
          <Lines weekly={d.weekly} mean={d.mean} lo={0} hi={1} band={[d.from_week, d.to_week]} label={`Value fill rate per week for a 16-week disruption at supplier ${sup}: MAS ${pct1(d.mean.MAS)}, IBP ${pct1(d.mean.IBP)}, MRP ${pct1(d.mean.MRP)} over the two years.`} />
          <p className="text-[12px] text-muted-foreground">{`Supplier ${sup}: ${who.materials} \u00b7 alternative: ${who.alternative} \u00b7 labels: mean over the two years`}</p>
        </div>
      </div>

      <div className={cn(CARD, "flex flex-col gap-2 p-4")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Micro>Value fill rate by planning cycle and disruption length</Micro>
          <span className="flex items-center gap-1 text-[12px] text-muted-foreground">The gain is timing<Info label="the gain">With a weekly cycle, IBP reaches the same value fill rate as the agents at every disruption length. The gain comes from acting earlier on newer data, and it grows with the disruption.</Info></span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-[13px] tabular-nums" data-testid="cycle-table">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className={cn(FROZEN_CELL, "py-1.5 pr-3 font-medium")}>Disruption, weeks</th>
                {CYCLE_COLUMNS.map((c) => <th key={c} className="px-2 py-1.5 text-right font-medium">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-[var(--hair-divider)]" data-cycle={r.key}>
                  <td className={cn(FROZEN_CELL, "py-1.5 pr-3")} style={r.key === "mas_weekly" ? { color: TONE.agents, fontWeight: 600 } : undefined}>{r.label}</td>
                  {CYCLE_COLUMNS.map((c) => <td key={c} className="px-2 py-1.5 text-right" style={r.key === "mas_weekly" ? { color: TONE.agents, fontWeight: 600 } : undefined}>{(Number(r[c]) * 100).toFixed(1)}</td>)}
                </tr>
              ))}
              <tr className="border-t border-[var(--hair-rule)]" data-cycle="gain">
                <td className={cn(FROZEN_CELL, "py-1.5 pr-3 text-muted-foreground")}>Agents over monthly IBP, points</td>
                {gains.map((g) => <td key={g.column} className="px-2 py-1.5 text-right font-semibold" style={{ color: TONE.agents }}>{`+${g.points.toFixed(1)}`}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
