import { useState } from "react";
import { cn } from "@/lib/utils";
import { FROZEN_CELL } from "@/components/shared/frozenCell";
import { CYCLE_COLUMNS, IBP_STEPS, LONGEST, MAS_STEPS, MAX_ROUNDS, SYSTEM_KEYS, WEEKLY_LOOP, cycleRow, demo, demoHeadline, demoPolicy, paper, pct1, type SystemKey, type Weekly } from "@/lib/sim/planningSystems";
import { Chip, Info, Micro } from "./CaseParts";
import { TONE } from "./tone";

const CARD = "rounded-sm border border-[var(--hair-border)] bg-card";
// One colour per planning system, everywhere: the agents' teal for the MAS, ink for IBP, grey for MRP.
const INK: Record<SystemKey, string> = { MAS: TONE.agents, IBP: "#18181b", MRP: "#a1a1aa" };
const NAME: Record<SystemKey, string> = { MRP: "MRP alone", IBP: "IBP, monthly", MAS: "Multi-agent, weekly" };

/** Value fill rate per week for the three systems, labelled at the line ends. */
function Lines({ weeks, weekly, mean, lo, hi, band, label }: { weeks: number[]; weekly: Weekly; mean: Record<SystemKey, number>; lo: number; hi: number; band?: [number, number]; label: string }) {
  const W = 560, H = 200, X = 34, R = 78, Y = 10, B = 24;
  const x = (w: number) => X + ((w - weeks[0]) / (weeks[weeks.length - 1] - weeks[0])) * (W - X - R);
  const y = (v: number) => Y + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - Y - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  const last = (k: SystemKey) => { const s = weekly[k]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return { i, v: s[i] as number }; return { i: 0, v: lo }; };
  // End labels: highest mean on top, spread so they never sit on each other.
  const ends = SYSTEM_KEYS.map((k) => ({ k, ty: y(last(k).v) })).sort((p, q) => mean[q.k] - mean[p.k]);
  ends[0].ty = Math.min(...ends.map((e) => e.ty));
  for (let i = 1; i < ends.length; i++) ends[i].ty = Math.max(ends[i].ty, ends[i - 1].ty + 13);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label} data-testid="systems-chart">
      {band && <rect x={x(band[0])} y={Y} width={x(band[1]) - x(band[0])} height={H - Y - B} fill="var(--brand-red)" opacity={0.08} />}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={X} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--hair-divider)" />
          <text x={X - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="hsl(var(--muted-foreground))">{`${(t * 100).toFixed(0)}`}</text>
        </g>
      ))}
      {[weeks[0], 30, 50, 70, 90, 110, weeks[weeks.length - 1]].map((w) => (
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

/** Fill rate per supplier case for the longest outage: one row a case, one bar a system. */
function Cases({ rows }: { rows: { id: string; title: string; mean: Record<SystemKey, number> }[] }) {
  return (
    <ul className="flex flex-col gap-3" data-testid="supplier-cases">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-1" data-case={r.id}>
          <span className="text-[12px] font-medium">{r.title}</span>
          {SYSTEM_KEYS.slice().reverse().map((k) => (
            <span key={k} className="flex items-center gap-2 text-[11.5px] tabular-nums">
              <span className="w-8 shrink-0 text-muted-foreground">{k}</span>
              <span className="h-2 flex-1 rounded-sm bg-[var(--hair-divider)]"><span className="block h-2 rounded-sm" style={{ width: `${r.mean[k] * 100}%`, background: INK[k] }} /></span>
              <span className="w-12 shrink-0 text-right font-semibold" style={{ color: INK[k] }}>{(r.mean[k] * 100).toFixed(1)}</span>
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

const SEG = "h-11 rounded-sm border px-3 text-[12.5px] font-medium md:h-8";
function Switch<T extends string>({ label, value, options, onChange, attr }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; attr: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} {...{ [attr]: o.id }} onClick={() => onChange(o.id)}
          className={cn(SEG, o.id === value ? "border-foreground bg-foreground text-background" : "border-[var(--hair-rule)] bg-card text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Monthly planning or weekly agents: on the demo project with our engine, and in the paper. */
export default function PlanningSystems() {
  const [source, setSource] = useState<"project" | "paper">("project");
  const [policyKey, setPolicyKey] = useState(demo.policies[0].key);
  const [sup, setSup] = useState("");
  const own = source === "project";
  const pol = demoPolicy(policyKey);
  const suppliers = own ? demo.suppliers : paper.suppliers;
  const cases = own ? pol.disruptions : paper.disruptions;
  const d = cases.find((x) => x.supplier === sup) ?? cases[0];
  const who = suppliers.find((s) => s.id === d.supplier)!;
  const weeks = own ? demo.weeks : paper.weeks;
  const rows = own ? pol.cycles : ["mrp", "ibp_monthly", "ibp_weekly", "mas_weekly"].map(cycleRow);
  const cell = (key: string, c: string) => Number(rows.find((r) => r.key === key)![c]);
  const head = (k: SystemKey) => (own ? demoHeadline(pol, k) : paper.business_as_usual.mean[k]);
  const headNote = own ? `fill rate, ${LONGEST}-week supplier outage` : "value fill rate, no disruption";
  const info = own
    ? `${demo.project}: ${demo.design.runs} runs of ${demo.design.replications} replications on engine ${demo.engine}, ${demo.design.horizon_weeks} weeks, seed ${demo.design.seed}. Outages of ${demo.design.durations.join(", ")} weeks starting in week ${demo.design.starts.join(", ")}, at four suppliers. Measure: ${demo.measure}. ${demo.limits.join(" ")}`
    : `${paper.design.data}. ${paper.design.replications} replications, ${paper.design.measured_weeks} measured weeks after a ${paper.design.warmup_weeks}-week warm-up, ${paper.design.runs_per_system} disruption runs per system. Measure: ${paper.measure}. ${paper.limits.join(" ")}`;
  return (
    <section id="systems" aria-labelledby="systems-title" className="flex flex-col gap-3" data-testid="planning-systems" data-source={source}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="systems-title" className="text-[15px] font-semibold">Monthly planning or weekly agents?</h2>
        <Switch label="Source" value={source} onChange={(v) => { setSource(v); setSup(""); }} attr="data-source-tab"
          options={[{ id: "project", label: "Demo project \u00b7 our engine" }, { id: "paper", label: "Paper \u00b7 INCOM 2027" }]} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {own ? (
          <span className="flex flex-wrap items-center gap-2">
            <Micro>Policies</Micro>
            <Switch label="Policy version" value={policyKey} onChange={setPolicyKey} attr="data-policy" options={demo.policies.map((p) => ({ id: p.key, label: p.label }))} />
          </span>
        ) : <span className="text-[12px] text-muted-foreground">{`${paper.paper.authors} ${paper.paper.venue} \u00b7 a separate study on its own data`}</span>}
        <span className="flex items-center gap-1 text-[12px] text-muted-foreground">{own ? `Computed by engine ${demo.engine}` : "The paper\u2019s stored results"}<Info label="the study">{info}</Info></span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SYSTEM_KEYS.map((k) => (
          <div key={k} className={cn(CARD, "flex flex-col gap-1 p-4")} data-system-tile={k} style={k === "MAS" ? { borderColor: TONE.agents } : undefined}>
            <Micro>{NAME[k]}</Micro>
            <span className="text-[26px] font-semibold leading-none tabular-nums" style={{ color: k === "MAS" ? TONE.agents : undefined }}>{pct1(head(k))}</span>
            <span className="text-[12px] text-muted-foreground">{headNote}</span>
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
          <span className="text-[12px] text-muted-foreground">{`At most ${MAX_ROUNDS} rounds, then the plan is in force next week`}</span>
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
        <div className={cn(CARD, "flex flex-col gap-3 p-4")}>
          {own ? (
            <>
              <div className="flex items-center justify-between gap-2"><Micro>{`Fill rate by supplier case \u00b7 ${LONGEST}-week outage`}</Micro><Chip tone={TONE.agents}>{`No disruption: all ${pct1(pol.business_as_usual.mean.MAS)}`}</Chip></div>
              <Cases rows={pol.disruptions.map((x) => ({ id: x.supplier, title: `${demo.suppliers.find((s) => s.id === x.supplier)!.title} \u00b7 ${demo.suppliers.find((s) => s.id === x.supplier)!.name}`, mean: x.mean }))} />
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2"><Micro>{"Business as usual \u00b7 mean at the line ends"}</Micro><Chip tone={TONE.agents}>{`+${((paper.business_as_usual.mean.MAS - paper.business_as_usual.mean.IBP) * 100).toFixed(1)} points over IBP`}</Chip></div>
              <Lines weeks={weeks} weekly={paper.business_as_usual.weekly} mean={paper.business_as_usual.mean} lo={0.95} hi={0.985} label={`Value fill rate per week without disruption: MAS ${pct1(paper.business_as_usual.mean.MAS)}, IBP ${pct1(paper.business_as_usual.mean.IBP)}, MRP ${pct1(paper.business_as_usual.mean.MRP)}.`} />
            </>
          )}
        </div>
        <div className={cn(CARD, "flex flex-col gap-2 p-4")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Micro>{`${LONGEST}-week outage \u00b7 ${who.title}`}</Micro>
            <div role="tablist" aria-label="Disrupted supplier" className="flex gap-1">
              {suppliers.map((s, i) => (
                <button key={s.id} type="button" role="tab" aria-selected={s.id === d.supplier} aria-label={own ? (s as { name?: string }).name ?? s.id : `Supplier ${s.id}`} data-supplier={s.id} onClick={() => setSup(s.id)}
                  className={cn("h-11 w-11 rounded-sm border text-[13px] font-semibold md:h-7 md:w-8", s.id === d.supplier ? "border-foreground bg-foreground text-background" : "border-[var(--hair-rule)] text-muted-foreground hover:text-foreground")}>
                  {own ? i + 1 : s.id}
                </button>
              ))}
            </div>
          </div>
          <Lines weeks={weeks} weekly={d.weekly} mean={d.mean} lo={0} hi={1} band={[d.from_week, d.to_week]} label={`Fill rate per week for a ${LONGEST}-week outage at ${own ? (who as { name?: string }).name : `supplier ${who.id}`}: MAS ${pct1(d.mean.MAS)}, IBP ${pct1(d.mean.IBP)}, MRP ${pct1(d.mean.MRP)}.`} />
          <p className="text-[12px] text-muted-foreground">{`${own ? (who as { name?: string }).name : `Supplier ${who.id}`}: ${who.materials} \u00b7 alternative: ${who.alternative}`}</p>
        </div>
      </div>

      <div className={cn(CARD, "flex flex-col gap-2 p-4")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Micro>{own ? "Fill rate by planning cycle and outage length" : "Value fill rate by planning cycle and disruption length"}</Micro>
          <span className="flex items-center gap-1 text-[12px] text-muted-foreground">The gain is timing<Info label="the gain">With a weekly cycle, IBP reaches the same fill rate as the agents at every outage length. The gain comes from acting earlier on newer data, and it grows with the outage.</Info></span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-[13px] tabular-nums" data-testid="cycle-table">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className={cn(FROZEN_CELL, "py-1.5 pr-3 font-medium")}>Outage, weeks</th>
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
                {CYCLE_COLUMNS.map((c) => { const g = (cell("mas_weekly", c) - cell("ibp_monthly", c)) * 100; return <td key={c} className="px-2 py-1.5 text-right font-semibold" style={{ color: TONE.agents }}>{`${g >= 0 ? "+" : "\u2212"}${Math.abs(g).toFixed(1)}`}</td>; })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
