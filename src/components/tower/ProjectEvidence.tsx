// The three use cases on the demo project's own data, computed by the platform's engine
// (docs/research/planning-systems-demo.json, scripts/planning_systems/study_demo_project.py).
// Every figure here is read from that file; nothing is drawn that the engine did not compute.
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/sim/money";
import { demo, pct1 } from "@/lib/sim/planningSystems";
import { Chip, Info, Micro } from "./CaseParts";
import { TONE } from "./tone";

const SEG = "h-11 rounded-sm border px-3 text-[12.5px] font-medium md:h-8";
const ON = "border-foreground bg-foreground text-background";
const OFF = "border-[var(--hair-rule)] bg-card text-muted-foreground hover:text-foreground";

function Pick<T extends string>({ label, value, options, onChange, attr }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; attr: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} {...{ [attr]: o.id }} onClick={() => onChange(o.id)} className={cn(SEG, o.id === value ? ON : OFF)}>{o.label}</button>
      ))}
    </div>
  );
}

function Shell({ kind, title, info, children }: { kind: string; title: string; info: string; children: ReactNode }) {
  return (
    <section data-testid="project-evidence" data-kind={kind} aria-label={title} className="flex flex-col gap-3 rounded-sm border border-[var(--hair-rule)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: TONE.agents }} aria-hidden /><span className="text-sm font-semibold">{title}</span></span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">{`${demo.project} \u00b7 engine ${demo.engine}`}<Info label="this data">{info}</Info></span>
      </div>
      {children}
    </section>
  );
}

const BASE_INFO = `${demo.design.replications} replications, ${demo.design.horizon_weeks} weeks, seed ${demo.design.seed}, the supplier ships nothing during the disruption. ${demo.measure}.`;
const short = (name: string) => name.split(" ")[0];
const bar = (v: number, color: string) => (
  <span className="block h-1.5 w-full rounded-sm bg-[var(--hair-divider)]"><span className="block h-1.5 rounded-sm" style={{ width: `${v * 100}%`, background: color }} /></span>
);

/** Use case 1: prepare (the stock policy) against react (the planning system), per supplier and outage length. */
export function PrepareReactProject() {
  const [sup, setSup] = useState(demo.suppliers[0].id);
  const [weeks, setWeeks] = useState(String(Math.max(...demo.design.durations)));
  const cols = [["mrp", "MRP alone"], ["ibp_monthly", "IBP, monthly"], ["mas_weekly", "Agents, weekly"]] as const;
  const cell = (p: (typeof demo.policies)[number], k: string) => p.cycles.find((c) => c.key === k)!.cells[sup][weeks];
  const all = demo.policies.flatMap((p) => cols.map(([k]) => cell(p, k).fill));
  const best = Math.max(...all), worst = Math.min(...all);
  const who = demo.suppliers.find((s) => s.id === sup)!;
  return (
    <Shell kind="prepare-react" title="The same disruption, by planning system and policy" info={`Disruption from about week ${demo.design.outage_from_week}, averaged over three start weeks. ${BASE_INFO}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Pick label="Supplier" value={sup} onChange={setSup} attr="data-ev-supplier" options={demo.suppliers.map((s) => ({ id: s.id, label: short(s.name) }))} />
        <Pick label="Disruption duration" value={weeks} onChange={setWeeks} attr="data-ev-weeks" options={demo.design.durations.map((d) => ({ id: String(d), label: `${d} wk` }))} />
      </div>
      <p className="text-xs text-muted-foreground">{`${who.title} \u00b7 ${who.materials} \u00b7 alternative: ${who.alternative}`}</p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[520px] grid-cols-[130px_repeat(3,minmax(0,1fr))] gap-2" data-testid="prepare-react-matrix">
          <Micro className="self-end">Prepare \ React</Micro>
          {cols.map(([k, l]) => <Micro key={k} className="self-end">{l}</Micro>)}
          {demo.policies.map((p) => [
            <div key={p.key} className="flex flex-col justify-center text-[12.5px] font-medium"><span>{p.label}</span><span className="text-[11.5px] font-normal text-muted-foreground">{`${formatMoney(p.calm.stock)} stock`}</span></div>,
            ...cols.map(([k]) => {
              const c = cell(p, k); const top = c.fill === best && best > worst;
              return (
                <div key={`${p.key}-${k}`} data-cell={`${p.key}:${k}`} className="flex flex-col gap-1 rounded-sm border p-3" style={{ borderColor: top ? TONE.agents : "var(--hair-rule)" }}>
                  <span className="text-[20px] font-semibold leading-none tabular-nums" style={{ color: top ? TONE.agents : undefined }}>{pct1(c.fill)}</span>
                  {bar(c.fill, top ? TONE.agents : "#18181b")}
                  <span className="text-[11.5px] tabular-nums text-muted-foreground">{`${formatMoney(c.lost_sales)} lost sales`}</span>
                </div>
              );
            }),
          ])}
        </div>
      </div>
    </Shell>
  );
}

/** Use case 2: how early a warning has to come, per supplier and for a shared tier-2 firm. */
export function SenseProject() {
  const s = demo.sensing;
  const [id, setId] = useState(s.cases[s.cases.length - 1].id);
  const c = s.cases.find((x) => x.id === id)!;
  const none = c.notices[0];
  const enough = c.notices.find((n) => n.fill >= 0.995);
  const sup = demo.suppliers.find((x) => x.id === id);
  const chain = c.tier === 2 ? `${s.shared_upstream.industry}, ${s.shared_upstream.country} \u2192 ${s.shared_upstream.feeds.map(short).join(", ")}` : (sup?.upstream ?? []).map((u) => `${u.name} (${u.country})`).join(" \u00b7 ");
  return (
    <Shell kind="sense" title="How early must the signal come?" info={`A ${s.outage_weeks}-week disruption from week ${demo.design.outage_from_week}, planned by the weekly agents under the baseline policies. The warning is a verified signal that arrives the stated number of weeks before the outage. The tier-2 case stops every supplier the firm feeds. ${BASE_INFO} ${demo.limits[3]}`}>
      <Pick label="Where the disruption starts" value={id} onChange={setId} attr="data-ev-sense" options={s.cases.map((x) => ({ id: x.id, label: x.tier === 2 ? `${short(x.name)} \u00b7 tier 2` : short(x.name) }))} />
      <p className="text-xs text-muted-foreground">{`${c.tier === 2 ? "Feeds" : "Behind it"}: ${chain}`}</p>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4" data-testid="notice-row">
        {c.notices.map((n) => {
          const good = n.fill >= 0.995;
          return (
            <li key={n.notice_weeks} data-notice={n.notice_weeks} className="flex flex-col gap-1 rounded-sm border p-3" style={{ borderColor: good ? TONE.agents : "var(--hair-rule)" }}>
              <Micro>{n.notice_weeks ? `${n.notice_weeks} weeks\u2019 notice` : "No signal"}</Micro>
              <span className="text-[20px] font-semibold leading-none tabular-nums" style={{ color: good ? TONE.agents : undefined }}>{pct1(n.fill)}</span>
              {bar(n.fill, good ? TONE.agents : "#18181b")}
              <span className="text-[11.5px] tabular-nums text-muted-foreground">{`${formatMoney(n.lost_sales)} lost sales`}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={TONE.pending}>{`Longest lead time: ${c.lead_time_weeks} weeks`}</Chip>
        {enough && <Chip tone={TONE.agents}>{`${enough.notice_weeks} weeks\u2019 notice saves ${formatMoney(none.lost_sales - enough.lost_sales)}`}</Chip>}
      </div>
    </Shell>
  );
}

/** Use case 3: a calm quarter. What the stock policy costs every week, and what it buys when a supplier stops. */
export function PlanProject() {
  const [a, b] = demo.policies;
  const row = (p: typeof a) => p.cycles.find((c) => c.key === "mas_weekly")!;
  const cols = ["none", ...demo.design.durations.map(String)];
  const extra = b.calm.stock - a.calm.stock;
  return (
    <Shell kind="plan" title="Stock, by policy version" info={`No disruption: the two policy versions deliver the same and differ only in the stock they hold. The disruption columns are the weekly agents, averaged over the four supplier cases and three start weeks. ${BASE_INFO} ${demo.limits[0]}`}>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {[a, b].map((p, i) => (
          <div key={p.key} data-calm={p.key} className="flex flex-col gap-1 rounded-sm border border-[var(--hair-rule)] p-3">
            <Micro>{p.label}</Micro>
            <span className="flex items-baseline gap-3"><span className="text-[20px] font-semibold leading-none tabular-nums">{formatMoney(p.calm.stock)}</span><span className="text-xs text-muted-foreground">stock held</span></span>
            <span className="text-[11.5px] tabular-nums text-muted-foreground">{`${pct1(p.calm.fill)} delivered, no disruption${i ? ` \u00b7 +${formatMoney(extra)} stock` : ""}`}</span>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-[13px] tabular-nums" data-testid="stock-buys">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="sticky left-0 z-[1] bg-card py-1.5 pr-3 font-medium md:static">Supplier disruption, weeks</th>
              {cols.map((c) => <th key={c} className="px-2 py-1.5 text-right font-medium">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {[a, b].map((p, i) => (
              <tr key={p.key} className="border-t border-[var(--hair-divider)]">
                <td className="sticky left-0 z-[1] bg-card py-1.5 pr-3 md:static">{p.label}</td>
                {cols.map((c) => <td key={c} className="px-2 py-1.5 text-right" style={i ? { color: TONE.agents, fontWeight: 600 } : undefined}>{(Number(row(p)[c]) * 100).toFixed(1)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
