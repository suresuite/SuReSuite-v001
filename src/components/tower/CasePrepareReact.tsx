import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, FileText, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { pct, signedMoney, study, firm } from "@/lib/sim/demoStory";
import { RECORDED_FRAME, frameOf, type RunFrame } from "@/lib/sim/towerRunView";
import type { LiveResult } from "@/lib/sim/towerLiveRun";
import { formatMoney } from "@/lib/sim/money";
import { PREPARE_REACT, RECORDED_SCENARIO, prepItems, prepSpend, prepWords, runLog, sameScenario, weakPoints, type Scenario } from "@/lib/sim/towerCases";
import { firstWeek, stepExchange, stepExchangeAt, towerStep } from "@/lib/sim/towerSteps";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import { AgentRow } from "./AgentRow";
import { PrepareReactProject } from "./ProjectEvidence";
import { EveryMessage } from "./EveryMessage";
import { LiveGate } from "./LiveGate";
import { Info, Block, Micro, RunBar } from "./CaseParts";
import { TONE } from "./tone";

const e = study.events;
const FIELD = "h-11 rounded-sm border border-[var(--hair-rule)] bg-card px-2 text-sm tabular-nums md:h-8";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1"><Micro>{label}</Micro>{children}</label>;
}

/** Orders delivered each week through the outage: the usual plan against the agents. */
function Deliveries({ f }: { f: RunFrame }) {
  const stop = f.stop!;
  const W = 520, H = 170, X = 42, Y = 10, from = Math.max(0, stop.from - 4), to = Math.min(f.usual.weekly.length - 1, stop.to + 5);
  const at = Math.min(stop.from + 8, to - 3);
  const x = (w: number) => X + ((w - from) / (to - from)) * (W - X - 6);
  const y = (f: number) => Y + H - f * H;
  const line = (s: number[]) => Array.from({ length: to - from + 1 }, (_, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(s[from + i] ?? 0).toFixed(1)}`).join(" ");
  const low = Math.min(...f.usual.weekly.slice(stop.from, stop.to + 1));
  return (
    <svg viewBox={`0 0 ${W} ${H + 30}`} className="h-auto w-full" role="img" data-testid="deliveries"
      aria-label={`Fill rate each week, weeks ${from} to ${to}: traditional planning falls to ${pct(low)} while ${firm(stop.supplier)} is disrupted; with the agents the fill rate is ${pct(f.agents.fill)}.`}>
      {[0, 0.5, 1].map((g) => (
        <g key={g}>
          <line x1={X} x2={W - 6} y1={y(g)} y2={y(g)} className="stroke-[var(--hair-divider)]" />
          <text x={X - 6} y={y(g) + 4} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{`${(g * 100).toFixed(0)} %`}</text>
        </g>
      ))}
      <rect x={x(stop.from)} y={Y} width={x(Math.min(to, stop.to + 1)) - x(stop.from)} height={H} fill={STORY_COLORS.trouble} opacity={0.07} />
      <text x={x(stop.from) + 6} y={y(0.5) + 4} fontSize={10.5} fontWeight={600} className="fill-[var(--brand-red)]">{`${firm(stop.supplier).toUpperCase()} DISRUPTED`}</text>
      <path d={line(f.usual.weekly)} fill="none" stroke={STORY_COLORS.trouble} strokeWidth={2} strokeDasharray="4 4" />
      <path d={line(f.agents.weekly)} fill="none" stroke={TONE.agents} strokeWidth={2.5} />
      <text x={x(at)} y={y(1) + 18} fontSize={12} fontWeight={600} className="fill-foreground">With the agents</text>
      <text x={x(at)} y={y(0) - 8} fontSize={12} fontWeight={600} className="fill-[var(--brand-red)]">Traditional planning</text>
      {Array.from({ length: Math.floor((to - from) / 4) + 1 }, (_, i) => from + i * 4).map((w) => (
        <text key={w} x={x(w)} y={Y + H + 16} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{w}</text>
      ))}
    </svg>
  );
}

export default function CasePrepareReact({ onAgent, changed, settings, initialRun = null }: { onAgent: (id: string) => void; changed: boolean; settings: Record<string, unknown>; /** A live run to open on (tests). */ initialRun?: LiveResult | null }) {
  const [sc, setSc] = useState<Scenario>(RECORDED_SCENARIO);
  const [draft, setDraft] = useState<string | null>(null);
  const [run, setRun] = useState<LiveResult | null>(initialRun);
  // What the page draws from: the recorded run, or the live run once there is one. This use case always has a stop.
  const f = useMemo(() => { const x = frameOf(run); return x.stop ? x : { ...x, stop: RECORDED_FRAME.stop }; }, [run]);
  const stop = f.stop!;
  const prepWeek = f.live ? firstWeek(f.trace, 0, (m) => m.subject === "prep" || m.subject === "prep_ranking") ?? f.trace.weeks[0]?.week ?? 0 : towerStep("prepare").week ?? 0;
  const reactWeek = f.live
    ? firstWeek(f.trace, stop.from, (m) => m.sender === "procurement" && m.subject === "spare_capacity" && m.performative === "accept") ?? stop.from
    : towerStep("respond").week ?? 0;
  const prepare = useMemo(() => (f.live ? stepExchangeAt("prepare", f.trace, prepWeek, stop) : stepExchange("prepare", f.trace)), [f, prepWeek, stop]);
  const react = useMemo(() => (f.live ? stepExchangeAt("respond", f.trace, reactWeek, stop) : stepExchange("respond", f.trace)), [f, reactWeek, stop]);
  const items = useMemo(() => prepItems(f.trace), [f]);
  const points = useMemo(() => weakPoints(f.trace), [f]);
  const spent = prepSpend(items);
  const funded = items.filter((i) => i.funded);
  const refused = [...new Set(items.filter((i) => !i.funded).map((i) => i.part))];
  const backup = funded.find((i) => i.action === "reserve");
  const log = useMemo(() => runLog(f.trace, (w) => (f.live ? true : w === prepWeek || (w >= stop.from && w <= stop.from + 3))), [f, prepWeek, stop]);
  const livePlan = { settings: { ...settings, prep_budget: sc.budget }, outage: { supplier: sc.supplier, week: sc.week, weeks: sc.weeks } };
  const stale = !sameScenario(sc) || changed;
  const maxLoss = Math.max(1, ...points.map((p) => p.loss));
  const booked = react.lines.find((l) => l.message.performative === "accept" && l.message.subject === "spare_capacity");
  const stocked = [...new Set(funded.filter((i) => i.action === "buffer").map((i) => firm(i.part).toLowerCase()))];
  const recommend = [
    backup ? `Keep the capacity booked${f.live ? "" : ` at ${firm(e.rival.supplier)}`}: ${backup.units.toFixed(0)} units a week of ${firm(backup.part).toLowerCase()}, ${formatMoney(backup.cost)}.` : "",
    stocked.length ? `Hold the extra stock of ${stocked.join(", ")}.` : "",
    refused.length ? `${refused.map(firm).join(", ")} stayed unfunded. Review the ${formatMoney(f.budget)} budget before the next cycle.` : "",
    !backup && !stocked.length && !refused.length ? `The agents spent nothing to prepare. Review the ${formatMoney(f.budget)} budget.` : "",
  ].filter(Boolean);
  const message = [
    `Subject: ${firm(stop.supplier)} disruption plan`,
    "",
    `If ${firm(stop.supplier)} is disrupted in week ${stop.from} for ${stop.weeks} weeks, the simulated plan reaches a fill rate of ${pct(f.agents.fill)} with the planning agents and ${pct(f.usual.fill)} without.`,
    "",
    "Proposed:",
    ...recommend.map((r) => `- ${r}`),
    "",
    f.basis,
  ].join("\n");
  const report = () => {
    const md = [
      "# Prepare and react: run report", "",
      `- Scenario: ${firm(stop.supplier)} is disrupted in week ${stop.from} for ${stop.weeks} weeks; resilience budget ${formatMoney(f.budget)}.`,
      `- Fill rate: traditional planning ${pct(f.usual.fill)}, with the agents ${pct(f.agents.fill)}.`,
      `- Net revenue: ${signedMoney(f.gain)} against traditional planning.`,
      ...(f.live ? [] : [`- Reacting alone ${pct(PREPARE_REACT.reactOnly)}; preparing first ${pct(PREPARE_REACT.prepared)}.`]),
      `- Spent to prepare: ${formatMoney(spent)}.`, "",
      "## Recommendation", ...recommend.map((r) => `- ${r}`), "",
      "## Reproducibility",
      f.reproducibility,
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = "prepare-and-react-report.md";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const num = (k: keyof Scenario) => (ev: React.ChangeEvent<HTMLInputElement>) => setSc({ ...sc, [k]: Number(ev.target.value) });
  return (
    <div className="flex flex-col gap-4" data-screen="case" data-case="prepare-react">
      <section aria-labelledby="case-title" data-testid="top-band" className="flex flex-col gap-4 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:flex-row md:items-end md:justify-between md:p-6">
        <div className="flex flex-col gap-1.5">
          <Micro>Use case 1 {"\u00b7"} Prepare and react</Micro>
          <div className="max-w-[40rem] text-xl font-semibold leading-snug tracking-tight md:text-[26px]">
            <h2 id="case-title" className="inline text-[length:inherit] font-semibold text-muted-foreground">{`${firm(stop.supplier)} is disrupted for ${stop.weeks} weeks.`}</h2>{" "}
            <p className="inline text-foreground">{!f.live || booked ? "The agents prepare on the signal, then order from the alternative supplier." : "The agents prepare with the budget, then react."}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col md:items-end">
          <Micro>Fill rate</Micro>
          <span className="whitespace-nowrap text-3xl font-semibold tabular-nums tracking-tight md:text-[40px] md:leading-none" data-testid="case-number">
            <span className="text-[var(--brand-red)]">{pct(f.usual.fill)}</span>
            <span className="mx-2 text-muted-foreground" aria-label="becomes">{"\u2192"}</span>
            <span style={{ color: TONE.agents }}>{pct(f.agents.fill)}</span>
          </span>
        </div>
      </section>

      <Block n={1} id="scenario" title="Scenario" aside="Demo project">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Disrupted supplier">
            <select className={FIELD} value={sc.supplier} onChange={(ev) => setSc({ ...sc, supplier: ev.target.value })} data-input="supplier">
              {study.network.suppliers.map((s) => <option key={s.id} value={s.id}>{`${firm(s.id)}`}</option>)}
            </select>
          </Field>
          <Field label="Disruption starts in week"><Input type="number" className={FIELD} min={1} max={study.horizon_weeks} value={sc.week} onChange={num("week")} data-input="week" /></Field>
          <Field label="Duration (weeks)"><Input type="number" className={FIELD} min={1} max={52} value={sc.weeks} onChange={num("weeks")} data-input="weeks" /></Field>
          <Field label={"Resilience budget (\u20ac)"}><Input type="number" className={FIELD} min={0} step={100} value={sc.budget} onChange={num("budget")} data-input="budget" /></Field>
          <Field label="Other buyers (units a week)"><Input type="number" className={FIELD} min={0} value={sc.rivalUnits} onChange={num("rivalUnits")} data-input="rival" /></Field>
        </div>
      </Block>

      <Block n={2} id="agents" title="How the agents work" aside="Click an agent for its rules and settings">
        <div className="flex flex-col gap-3" data-phase="prepare">
          <div className="flex flex-wrap items-baseline gap-x-3"><span className="text-sm font-semibold">Prepare</span><Micro>{`Week ${prepWeek} \u00b7 business as usual`}</Micro>
            <span className="text-[13px] text-muted-foreground">Where does a limited budget do the most good?</span></div>
          <AgentRow lanes={prepare.lanes.map((l) => l.id)} lines={prepare.lines} onAgent={onAgent} />
        </div>
        <div className="flex items-center gap-3 text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-[var(--hair-divider)]" /><ArrowDown className="h-4 w-4" />
          <Micro>{`${reactWeek - prepWeek} weeks later`}</Micro><span className="h-px flex-1 bg-[var(--hair-divider)]" />
        </div>
        <div className="flex flex-col gap-3" data-phase="react">
          <div className="flex flex-wrap items-baseline gap-x-3"><span className="text-sm font-semibold">React</span><Micro>{`Week ${reactWeek} \u00b7 ${firm(stop.supplier)} disrupted since week ${stop.from}`}</Micro>
            <span className="text-[13px] text-muted-foreground">What do we do now?</span></div>
          <AgentRow lanes={react.lanes.map((l) => l.id)} lines={react.lines} onAgent={onAgent}
            notes={Object.fromEntries(react.lanes.filter((l) => l.note).map((l) => [l.id, l.note!]))} />
        </div>
        <EveryMessage key={f.live ? "live" : "recorded"} trace={f.trace} stop={stop} from={Math.min(10, stop.from)} to={stop.to} start={stop.from} onAgent={onAgent}
          marks={{ [f.warningWeek]: "Signal arrives", [stop.from]: `${firm(stop.supplier)} is disrupted`, [e.surge.from_week]: `${firm(e.surge.customer)} orders more` }} />
      </Block>

      <Block n={3} id="run" title="Run"><RunBar stale={stale} log={log} plan={livePlan} live={run} onLive={setRun} />
        <LiveGate stops plan={livePlan}
          writes={[`Disruption in week ${sc.week} for ${sc.weeks} weeks`, `Budget ${formatMoney(sc.budget)}`, `${Object.keys(settings).length} agent settings changed`]} />
      </Block>

      <Block n={4} id="result" title="Result" aside={`${signedMoney(f.gain)} net revenue over traditional planning`}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3" data-result="prepare">
            <span className="flex items-center gap-1"><Micro>Prepare {"\u00b7"} nexus materials first</Micro><Info label="the ranking">Bar: what a disruption of the material would cost. Right: what the agents spent on it.</Info></span>
            <ol className="flex flex-col gap-2">
              {points.map((p) => {
                const mine = items.filter((i) => i.part === p.part);
                const ok = mine.some((i) => i.funded);
                return (
                  <li key={p.part} className="grid grid-cols-[1.25rem_7.5rem_minmax(0,1fr)_auto] items-center gap-2 text-[13px]" data-part={p.part} data-funded={ok}>
                    <span className="tabular-nums text-muted-foreground">{p.rank}</span>
                    <span className="truncate font-semibold" title={firm(p.part)}>{firm(p.part)}</span>
                    <span className="h-2.5 rounded-[2px] bg-[hsl(var(--surface-sunken))]"><span className="block h-full rounded-[2px]" style={{ width: `${(p.loss / maxLoss) * 100}%`, background: ok ? TONE.agents : "hsl(var(--gray-400))" }} /></span>
                    <span className={ok ? "tabular-nums" : "font-semibold text-[var(--brand-red)]"}>{ok ? formatMoney(mine.filter((i) => i.funded).reduce((a, i) => a + i.cost, 0)) : "Refused"}</span>
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-col gap-1">
              <div className="flex h-7 gap-0.5" role="img" aria-label={`${formatMoney(spent)} of ${formatMoney(f.budget)} spent`} data-testid="budget-bar">
                {funded.map((i) => (
                  <span key={`${i.part}-${i.action}`} title={`${prepWords(i)} ${formatMoney(i.cost)}`} className="flex min-w-0 items-center overflow-hidden rounded-[2px] bg-foreground text-[11px] font-medium text-background"
                    style={{ width: `${(i.cost / Math.max(1, f.budget)) * 100}%` }}><span className="truncate px-1">{i.cost / Math.max(1, f.budget) > 0.12 ? prepWords(i) : ""}</span></span>
                ))}
                <span className="flex-1 rounded-[2px] border border-[var(--hair-rule)]" />
              </div>
              <div className="flex justify-between text-xs"><span className="font-semibold tabular-nums">{`${formatMoney(spent)} spent`}</span><span className="text-muted-foreground">{`Budget ${formatMoney(f.budget)}`}</span></div>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-3" data-result="react">
            <span className="flex items-center gap-1"><Micro>React {"\u00b7"} fill rate, by week</Micro><Info label="the result">{`The full team reaches ${pct(f.agents.fill)}: ${signedMoney(f.gain)} net revenue over traditional planning.`}</Info></span>
            <Deliveries f={f} />
            <dl className="grid grid-cols-2 gap-4">
              <div className="flex flex-col"><dt><Micro>{f.live ? "Traditional planning" : "Reacting alone"}</Micro></dt><dd className="text-[26px] font-semibold leading-tight tabular-nums">{pct(f.live ? f.usual.fill : PREPARE_REACT.reactOnly)}</dd></div>
              <div className="flex flex-col"><dt><Micro>{f.live ? "With the agents" : "Preparing first"}</Micro></dt><dd className="text-[26px] font-semibold leading-tight tabular-nums" style={{ color: TONE.agents }}>{pct(f.live ? f.agents.fill : PREPARE_REACT.prepared)}</dd></div>
            </dl>
          </div>
        </div>
        <PrepareReactProject />
      </Block>

      <Block n={5} id="actions" title="Recommendation and actions">
        <ul className="flex flex-col gap-1.5 text-sm" data-testid="recommendation">
          {recommend.map((r) => <li key={r} className="flex gap-2"><ArrowRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{r}</li>)}
        </ul>
        <div className="flex flex-col gap-2 md:flex-row">
          <Button asChild className="min-h-11 md:h-9 md:min-h-0"><a href="#own-data" data-action="adopt">Adopt for next cycle</a></Button>
          <Button variant="outline" className="min-h-11 md:h-9 md:min-h-0" onClick={() => setDraft(message)} data-action="message"><Mail className="mr-1.5 h-4 w-4" aria-hidden />Draft a message</Button>
          <Button variant="outline" className="min-h-11 md:h-9 md:min-h-0" onClick={report} data-action="report"><FileText className="mr-1.5 h-4 w-4" aria-hidden />Stakeholder report</Button>
        </div>
      </Block>

      <Dialog open={draft !== null} onOpenChange={(o) => { if (!o) setDraft(null); }}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-2xl p-4 md:p-6">
          <DialogHeader><DialogTitle>Draft message</DialogTitle><DialogDescription>Edit and copy. Nothing is sent from here.</DialogDescription></DialogHeader>
          <Textarea value={draft ?? ""} onChange={(ev) => setDraft(ev.target.value)} rows={12} className="text-sm" aria-label="Message" />
          <Button className="min-h-11 self-end md:h-9 md:min-h-0" onClick={() => { void navigator.clipboard?.writeText(draft ?? ""); }}>Copy</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
