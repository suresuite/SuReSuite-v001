import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { pct, study, firm } from "@/lib/sim/demoStory";
import { formatMoney } from "@/lib/sim/money";
import { frameOf, type RunFrame } from "@/lib/sim/towerRunView";
import type { LiveResult } from "@/lib/sim/towerLiveRun";
import { SENSE, recordedNumber, returnEstimates, runLog, warningPath, type ReturnEstimate } from "@/lib/sim/towerCases";
import { ANY_SUPPLIER, pickedExchange } from "@/lib/sim/towerSteps";
import { cn } from "@/lib/utils";
import { AgentRow } from "./AgentRow";
import { SenseProject } from "./ProjectEvidence";
import { EveryMessage } from "./EveryMessage";
import { LiveGate } from "./LiveGate";
import { Actions, Block, FIELD, Field, Figure, Info, Micro, Phase, RunBar, TopBand } from "./CaseParts";
import { TONE } from "./tone";

const e = study.events;
const RED = "#bf2330";
const path = warningPath();
interface SenseView { live: boolean; stop: RunFrame["stop"]; warningWeek: number; notice: number; backWeek: number; unwarned: number | null; warned: number }


/** The warning's way to us: from the firm two tiers up to the products that need its part. */
function WarningPath() {
  // Only the path is drawn: with eleven suppliers and ten parts, the others are a count beside the one that is hit.
  const Node = ({ k, name, of }: { k: string; name: string; of?: string }) => (
    <span className="flex min-w-0 flex-1 flex-col rounded-sm border px-3 py-2" style={{ borderColor: RED }} data-node={name}>
      <Micro className="truncate">{k}</Micro>
      <span className="truncate text-sm font-semibold" style={{ color: RED }}>{name}</span>
      {of && <span className="truncate text-xs text-muted-foreground">{of}</span>}
    </span>
  );
  const Arrow = () => <ArrowRight className="hidden h-4 w-4 shrink-0 self-center text-muted-foreground md:block" aria-hidden />;
  const n = study.network;
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-stretch md:gap-3" data-testid="warning-path" role="img"
      aria-label={`The warning about ${path.upstream} reaches ${firm(path.supplier)}, ${path.parts.map(firm).join(", ")} and ${path.products.length} of ${path.allProducts.length} products.`}>
      <Node k="Tier-2 supplier" name={path.upstream} of="Source of the signal" />
      <Arrow />
      <Node k="Supplier" name={firm(path.supplier)} of={`1 of ${n.suppliers.length} suppliers`} />
      <Arrow />
      <Node k="Material" name={path.parts.map(firm).join(", ")} of={`${path.parts.length} of ${n.materials.length} materials`} />
      <Arrow />
      <Node k="Product" name={path.products.map(firm).join(", ")} of={`${path.products.length} of ${path.allProducts.length} products`} />
    </div>
  );
}

/** Risk's estimate of the week the supplier is back, as it changed week by week, against what happened. */
function ReturnChart({ est, v }: { est: ReturnEstimate[]; v: SenseView }) {
  if (!est.length || !v.stop) return <p className="text-[13px] text-muted-foreground" data-testid="return-chart">The risk sensor gave no recovery estimate in this run.</p>;
  const backs = [...est.map((p) => p.back), v.backWeek];
  const W = 520, H = 170, X = 42, Y = 10, from = Math.min(v.warningWeek, est[0].week), to = Math.max(v.stop.to, from + 1);
  const lo = v.live ? Math.floor(Math.min(...backs) - 2) : 38, hi = v.live ? Math.ceil(Math.max(...backs) + 2) : 50;
  const grid = v.live ? [lo + (hi - lo) / 4, lo + (hi - lo) / 2, lo + (3 * (hi - lo)) / 4].map(Math.round) : [40, 44, 48];
  const ticks = v.live ? Array.from({ length: Math.floor((to - from) / 4) + 1 }, (_, i) => from + i * 4) : [22, 26, 30, 34, 38, 42];
  const x = (w: number) => X + ((w - from) / (to - from)) * (W - X - 8);
  const y = (b: number) => Y + H - ((b - lo) / (hi - lo)) * H;
  const d = est.map((p, i) => `${i ? "L" : "M"}${x(p.week).toFixed(1)},${y(p.back).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H + 30}`} className="h-auto w-full" role="img" data-testid="return-chart"
      aria-label={`The week the risk sensor expects ${firm(v.stop.supplier)} to recover, estimated each week from ${from} to ${to}. It recovered in week ${v.backWeek}.`}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={X} x2={W - 8} y1={y(g)} y2={y(g)} className="stroke-[var(--hair-divider)]" />
          <text x={X - 6} y={y(g) + 4} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{`wk ${g}`}</text>
        </g>
      ))}
      <rect x={x(v.stop.from)} y={Y} width={x(to) - x(v.stop.from)} height={H} fill={RED} opacity={0.06} />
      <text x={x(v.stop.from) + 6} y={Y + 14} fontSize={10.5} fontWeight={600} fill={RED}>{`${firm(v.stop.supplier).toUpperCase()} DISRUPTED`}</text>
      <line x1={X} x2={W - 8} y1={y(v.backWeek)} y2={y(v.backWeek)} stroke="#171717" strokeWidth={1.5} strokeDasharray="4 4" />
      <text x={X + 4} y={y(v.backWeek) - 6} fontSize={11} fontWeight={600} className="fill-foreground">{`Actual recovery: week ${v.backWeek}`}</text>
      <path d={d} fill="none" stroke={TONE.agents} strokeWidth={2.5} />
      {est.map((p) => <circle key={p.week} cx={x(p.week)} cy={y(p.back)} r={2.5} fill={TONE.agents} />)}
      <text x={x(from) + 4} y={y(est[0].back) + 18} fontSize={11} fontWeight={600} fill={TONE.agents}>Risk sensor{"\u2019"}s estimate</text>
      {ticks.map((w) => (
        <text key={w} x={x(w)} y={Y + H + 16} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{w}</text>
      ))}
    </svg>
  );
}

export default function CaseSense({ onAgent, changed, settings, initialRun = null }: { onAgent: (id: string) => void; changed: boolean; settings: Record<string, unknown>; /** A live run to open on (tests). */ initialRun?: LiveResult | null }) {
  const recorded = { week: SENSE.warningWeek, stop: SENSE.stopWeek, threshold: recordedNumber("alert_threshold") * 100 };
  const [sc, setSc] = useState(recorded);
  const [run, setRun] = useState<LiveResult | null>(initialRun);
  const f = useMemo(() => frameOf(run), [run]);
  // The page's own figures of the run it shows: the recorded study's, or the live run's.
  const v: SenseView = useMemo(() => {
    const stop = f.stop, warningWeek = f.warningWeek;
    return {
      live: !!f.live, stop, warningWeek,
      notice: stop ? stop.from - warningWeek : 0,
      backWeek: stop ? stop.to + 1 : 0,
      unwarned: f.live ? f.live.compare?.lostSales ?? null : SENSE.unwarned.lost_sales,
      warned: f.live ? f.live.agents.lostSales : SENSE.warned.lost_sales,
    };
  }, [f]);
  const MONITOR_WEEK = (v.stop?.from ?? v.warningWeek) + 1;
  const backup = f.live ? ANY_SUPPLIER : `supplier:${e.rival.supplier}`;
  const sense = useMemo(() => pickedExchange([
    { week: v.warningWeek, sender: "network_analyst", receiver: "risk", subject: "exposure", performative: "inform" },
    { week: v.warningWeek, sender: "risk", receiver: "orchestrator", subject: "assessment", performative: "inform" },
    { week: v.warningWeek, sender: "orchestrator", receiver: "procurement", subject: "proposal", performative: "request" },
    { week: v.warningWeek, sender: "procurement", receiver: backup, subject: "spare_capacity", performative: "accept" },
  ], ["network_analyst", "risk", "orchestrator", "procurement", backup], f.trace, v.warningWeek, v.stop), [f, v, backup]);
  const monitor = useMemo(() => pickedExchange([
    { week: MONITOR_WEEK, sender: `supplier:${v.stop?.supplier}`, receiver: "risk", subject: "eta", performative: "inform" },
    { week: MONITOR_WEEK, sender: "risk", receiver: "orchestrator", subject: "assessment", performative: "inform" },
  ], [`supplier:${v.stop?.supplier ?? e.outage.supplier}`, "risk", "orchestrator"], f.trace, MONITOR_WEEK, v.stop), [f, v, MONITOR_WEEK]);
  const est = useMemo(() => returnEstimates(f.trace), [f]);
  const log = useMemo(() => runLog(f.trace, (w) => (f.live ? true : w === v.warningWeek || w === MONITOR_WEEK)), [f, v, MONITOR_WEEK]);
  const livePlan = { settings: { ...settings, risk_sensing: true, alert_threshold: sc.threshold / 100 }, demo: { warning: { week: sc.week, stop: sc.stop }, compare: "no_sensing" as const } };
  const stale = changed || sc.week !== recorded.week || sc.stop !== recorded.stop || sc.threshold !== recorded.threshold;
  const booked = sense.lines.find((l) => l.message.subject === "spare_capacity");
  const first = est[0] as ReturnEstimate | undefined;
  const offWords = first ? `${Math.abs(first.back - v.backWeek).toFixed(0)} weeks off` : "No estimate";
  const saved = v.unwarned === null ? null : v.unwarned - v.warned;
  const num = (k: keyof typeof sc) => (ev: React.ChangeEvent<HTMLInputElement>) => setSc({ ...sc, [k]: Number(ev.target.value) });
  const recommend = [
    f.live && saved !== null && saved <= 0 ? `In this run the signal did not reduce lost sales: ${formatMoney(v.unwarned ?? 0)} without it, ${formatMoney(v.warned)} with it.` : `Keep risk sensing on: it gave ${v.notice} weeks of notice.`,
    booked ? `Book spare capacity on an alert: ${Number(booked.message.content.units).toFixed(0)} units at ${firm(booked.to.slice("supplier:".length))} in week ${v.warningWeek}.` : "",
    `Ask a disrupted supplier for its recovery date every week.`,
  ].filter(Boolean);
  const basis = f.basis;
  const message = [`Subject: Disruption signal for ${firm(path.supplier)}`, "",
    `A signal from ${path.upstream}, a tier-2 supplier, reaches ${firm(path.supplier)}, the ${path.parts.map(firm).join(", ").toLowerCase()} and ${path.products.length} of ${path.allProducts.length} products. In the simulated quarter the agents knew ${v.notice} weeks before the disruption.`,
    "", "Proposed:", ...recommend.map((r) => `- ${r}`), "", basis].join("\n");
  const report = ["# Sense, assess, monitor: run report", "",
    `- Signal in week ${v.warningWeek} about ${path.upstream}; ${firm(path.supplier)} is disrupted in week ${v.stop?.from}.`,
    `- Notice: ${v.notice} weeks. Traditional planning has none.`,
    ...(v.unwarned !== null ? [`- Lost sales with the agents: ${formatMoney(v.unwarned)} without the signal, ${formatMoney(v.warned)} with it.`] : []),
    ...(first ? [`- First estimate of the recovery: week ${first.back.toFixed(0)}. Actual recovery: week ${v.backWeek}.`] : []),
    ...(f.live ? [] : [`- A signal that does not materialize: ${pct(SENSE.falseAlarm.control_tower.mean)} of fill rate (calm quarter ${pct(SENSE.calm.control_tower.mean)}).`]), "",
    "## Recommendation", ...recommend.map((r) => `- ${r}`), "", "## Reproducibility",
    f.reproducibility].join("\n");
  return (
    <div className="flex flex-col gap-4" data-screen="case" data-case="sense">
      <TopBand n={2} name="Sense, assess, monitor" problem="A tier-2 supplier reports a problem." answer={`The agents know ${v.notice} weeks before ${firm(path.supplier)} is disrupted.`}
        label={f.live ? "Lost sales, traditional planning and agents" : "Lost sales, without and with the signal"} before={formatMoney(f.live ? f.live.usual.lostSales : SENSE.unwarned.lost_sales)} after={formatMoney(v.warned)} />

      <Block n={1} id="scenario" title="Scenario" aside="Demo project">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Signal from"><select className={FIELD} defaultValue={path.upstream} data-input="upstream"><option>{path.upstream}</option></select></Field>
          <Field label="Signal arrives in week"><Input type="number" className={FIELD} min={1} max={study.horizon_weeks} value={sc.week} onChange={num("week")} data-input="week" /></Field>
          <Field label="Disruption starts in week"><Input type="number" className={FIELD} min={1} max={study.horizon_weeks} value={sc.stop} onChange={num("stop")} data-input="stop" /></Field>
          <Field label="Alert at a chance of (%)"><Input type="number" className={FIELD} min={0} max={100} step={5} value={sc.threshold} onChange={num("threshold")} data-input="threshold" /></Field>
        </div>
      </Block>

      <Block n={2} id="agents" title="How the agents work" aside="Click an agent for its rules and settings">
        <div className="flex flex-col gap-3" data-phase="sense">
          <Phase name="Sense" when={`Week ${v.warningWeek}`} ask="Does the signal affect our suppliers?" />
          <WarningPath />
        </div>
        <div className="flex flex-col gap-3" data-phase="assess">
          <Phase name="Assess" when="The same week" ask="How serious, and what now?" />
          <AgentRow lanes={sense.lanes.map((l) => l.id)} lines={sense.lines} onAgent={onAgent} />
        </div>
        <div className="flex items-center gap-3 text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-[var(--hair-divider)]" /><ArrowDown className="h-4 w-4" />
          <Micro>{`${MONITOR_WEEK - v.warningWeek} weeks later`}</Micro><span className="h-px flex-1 bg-[var(--hair-divider)]" />
        </div>
        <div className="flex flex-col gap-3" data-phase="monitor">
          <Phase name="Monitor" when={`Week ${MONITOR_WEEK} \u00b7 every week of the disruption`} ask="When does the supplier recover?" />
          <AgentRow lanes={monitor.lanes.map((l) => l.id)} lines={monitor.lines} onAgent={onAgent}
            notes={Object.fromEntries(monitor.lanes.filter((l) => l.note).map((l) => [l.id, l.note!]))} />
        </div>
        <EveryMessage key={f.live ? "live" : "recorded"} trace={f.trace} stop={v.stop} from={v.warningWeek} to={v.stop?.to ?? v.warningWeek + 24} start={v.warningWeek} onAgent={onAgent}
          marks={{ [v.warningWeek]: "Signal arrives", ...(v.stop ? { [v.stop.from]: `${firm(v.stop.supplier)} is disrupted` } : {}) }} />
      </Block>

      <Block n={3} id="run" title="Run"><RunBar stale={stale} log={log} plan={livePlan} live={run} onLive={setRun} />
        <LiveGate stops={false} plan={livePlan}
          writes={[`Alert at ${sc.threshold} % or more`, `${Object.keys(settings).length} agent settings changed`]} />
      </Block>

      <Block n={4} id="result" title="Result" aside={`${v.notice} weeks to prepare, none in traditional planning`}>
        <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3" data-result="monitor">
            <span className="flex items-center gap-1"><Micro>Monitor {"\u00b7"} expected recovery, re-estimated weekly</Micro>
              <Info label="the estimate">Before the disruption the estimate comes from the signal; during it, from the supplier{"\u2019"}s own weekly report, corrected for how late such reports usually are.</Info></span>
            <ReturnChart est={est} v={v} />
          </div>
          <dl className="flex flex-col gap-4" data-result="figures">
            <Figure label="Notice before the disruption" value={`${v.notice} weeks`} strong />
            <Figure label={first ? `First estimate, ${v.backWeek - first.week} weeks ahead` : "First estimate"} value={offWords} />
            {f.live ? <Figure label="Lost sales, agents without the signal" value={v.unwarned === null ? "Not run" : formatMoney(v.unwarned)} /> : (
              <div className="flex items-end gap-1"><Figure label="If the signal does not materialize" value={pct(SENSE.falseAlarm.control_tower.mean)} />
                <Info label="a signal that does not materialize">{`Fill rate when both signals arrive but do not materialize. Business as usual gives ${pct(SENSE.calm.control_tower.mean)}.`}</Info></div>
            )}
          </dl>
        </div>
        <SenseProject />
      </Block>

      <Block n={5} id="actions" title="Recommendation and actions">
        <Actions recommend={recommend} message={message} reportName="sense-assess-monitor-report.md" report={report} />
      </Block>
    </div>
  );
}
