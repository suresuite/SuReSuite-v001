import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { pct, study, firm } from "@/lib/sim/demoStory";
import { formatMoney } from "@/lib/sim/money";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { SENSE, recordedNumber, returnEstimates, runLog, warningPath } from "@/lib/sim/towerCases";
import { pickedExchange } from "@/lib/sim/towerSteps";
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
const MONITOR_WEEK = SENSE.stopWeek + 1;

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
      <Node k="Two tiers up" name={path.upstream} of="The firm in the news" />
      <Arrow />
      <Node k="Supplier" name={firm(path.supplier)} of={`1 of ${n.suppliers.length} suppliers`} />
      <Arrow />
      <Node k="Part" name={path.parts.map(firm).join(", ")} of={`${path.parts.length} of ${n.materials.length} parts`} />
      <Arrow />
      <Node k="Product" name={path.products.map(firm).join(", ")} of={`${path.products.length} of ${path.allProducts.length} products`} />
    </div>
  );
}

/** Risk's estimate of the week the supplier is back, as it changed week by week, against what happened. */
function ReturnChart() {
  const est = returnEstimates(recordedTrace);
  const W = 520, H = 170, X = 42, Y = 10, from = SENSE.warningWeek, to = e.outage.to_week, lo = 38, hi = 50;
  const x = (w: number) => X + ((w - from) / (to - from)) * (W - X - 8);
  const y = (b: number) => Y + H - ((b - lo) / (hi - lo)) * H;
  const d = est.map((p, i) => `${i ? "L" : "M"}${x(p.week).toFixed(1)},${y(p.back).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H + 30}`} className="h-auto w-full" role="img" data-testid="return-chart"
      aria-label={`The week Risk expects ${firm(e.outage.supplier)} back, estimated each week from ${from} to ${to}. It was back in week ${SENSE.backWeek}.`}>
      {[40, 44, 48].map((g) => (
        <g key={g}>
          <line x1={X} x2={W - 8} y1={y(g)} y2={y(g)} className="stroke-[var(--hair-divider)]" />
          <text x={X - 6} y={y(g) + 4} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{`wk ${g}`}</text>
        </g>
      ))}
      <rect x={x(SENSE.stopWeek)} y={Y} width={x(to) - x(SENSE.stopWeek)} height={H} fill={RED} opacity={0.06} />
      <text x={x(SENSE.stopWeek) + 6} y={Y + 14} fontSize={10.5} fontWeight={600} fill={RED}>{`${firm(e.outage.supplier).toUpperCase()} STOPPED`}</text>
      <line x1={X} x2={W - 8} y1={y(SENSE.backWeek)} y2={y(SENSE.backWeek)} stroke="#171717" strokeWidth={1.5} strokeDasharray="4 4" />
      <text x={X + 4} y={y(SENSE.backWeek) - 6} fontSize={11} fontWeight={600} className="fill-foreground">{`Really back: week ${SENSE.backWeek}`}</text>
      <path d={d} fill="none" stroke={TONE.agents} strokeWidth={2.5} />
      {est.map((p) => <circle key={p.week} cx={x(p.week)} cy={y(p.back)} r={2.5} fill={TONE.agents} />)}
      <text x={x(from) + 4} y={y(est[0].back) + 18} fontSize={11} fontWeight={600} fill={TONE.agents}>Risk{"\u2019"}s estimate</text>
      {[22, 26, 30, 34, 38, 42].map((w) => (
        <text key={w} x={x(w)} y={Y + H + 16} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{w}</text>
      ))}
    </svg>
  );
}

export default function CaseSense({ onAgent, changed, settings }: { onAgent: (id: string) => void; changed: boolean; settings: Record<string, unknown> }) {
  const recorded = { week: SENSE.warningWeek, stop: SENSE.stopWeek, threshold: recordedNumber("alert_threshold") * 100 };
  const [sc, setSc] = useState(recorded);
  const sense = useMemo(() => pickedExchange([
    { week: SENSE.warningWeek, sender: "network_analyst", receiver: "risk", subject: "exposure", performative: "inform" },
    { week: SENSE.warningWeek, sender: "risk", receiver: "orchestrator", subject: "assessment", performative: "inform" },
    { week: SENSE.warningWeek, sender: "orchestrator", receiver: "procurement", subject: "proposal", performative: "request" },
    { week: SENSE.warningWeek, sender: "procurement", receiver: `supplier:${e.rival.supplier}`, subject: "spare_capacity", performative: "accept" },
  ], ["network_analyst", "risk", "orchestrator", "procurement", `supplier:${e.rival.supplier}`], recordedTrace, SENSE.warningWeek), []);
  const monitor = useMemo(() => pickedExchange([
    { week: MONITOR_WEEK, sender: `supplier:${e.outage.supplier}`, receiver: "risk", subject: "eta", performative: "inform" },
    { week: MONITOR_WEEK, sender: "risk", receiver: "orchestrator", subject: "assessment", performative: "inform" },
  ], [`supplier:${e.outage.supplier}`, "risk", "orchestrator"], recordedTrace, MONITOR_WEEK), []);
  const est = useMemo(() => returnEstimates(recordedTrace), []);
  const log = useMemo(() => runLog(recordedTrace, (w) => w === SENSE.warningWeek || w === MONITOR_WEEK), []);
  const livePlan = { settings: { ...settings, risk_sensing: true, alert_threshold: sc.threshold / 100 } };
  const stale = changed || sc.week !== recorded.week || sc.stop !== recorded.stop || sc.threshold !== recorded.threshold;
  const booked = sense.lines.find((l) => l.message.subject === "spare_capacity");
  const first = est[0];
  const off = Math.abs(first.back - SENSE.backWeek);
  const offWords = `${off.toFixed(0)} weeks off`;
  const num = (k: keyof typeof sc) => (ev: React.ChangeEvent<HTMLInputElement>) => setSc({ ...sc, [k]: Number(ev.target.value) });
  const recommend = [
    `Keep risk sensing on: it gave ${SENSE.notice} weeks of notice.`,
    booked ? `Book backup capacity on an alert: ${Number(booked.message.content.units).toFixed(0)} units at ${firm(e.rival.supplier)} in week ${SENSE.warningWeek}.` : "",
    `Ask a stopped supplier for its return date every week.`,
  ].filter(Boolean);
  const basis = `Basis: ${study.replications} simulated runs on the demo project\u2019s data (scsim ${study.engine_version}, seed ${study.seed}). It shows how the agents work, not what a real company saves.`;
  const message = [`Subject: Early warning on ${firm(path.supplier)}`, "",
    `A warning about ${path.upstream}, two tiers up, reaches ${firm(path.supplier)}, the ${path.parts.map(firm).join(", ").toLowerCase()} and ${path.products.length} of ${path.allProducts.length} products. In the simulated quarter the agents knew ${SENSE.notice} weeks before the stop.`,
    "", "Proposed:", ...recommend.map((r) => `- ${r}`), "", basis].join("\n");
  const report = ["# Sense, assess, monitor: run report", "",
    `- Warning in week ${SENSE.warningWeek} about ${path.upstream}; ${firm(path.supplier)} stops in week ${SENSE.stopWeek}.`,
    `- Notice: ${SENSE.notice} weeks. The usual plan has none.`,
    `- First estimate of the return: week ${first.back.toFixed(0)}. Really back: week ${SENSE.backWeek}.`,
    `- A warning with nothing behind it: ${pct(SENSE.falseAlarm.control_tower.mean)} of orders delivered (calm quarter ${pct(SENSE.calm.control_tower.mean)}).`, "",
    "## Recommendation", ...recommend.map((r) => `- ${r}`), "", "## Reproducibility",
    `Engine scsim ${study.engine_version}, seed ${study.seed}, ${study.replications} runs; decisions from run ${recordedRun.replication} of ${recordedRun.ofReplications}. Replayed from the study, not a live run. The demo project\u2019s data.`].join("\n");
  return (
    <div className="flex flex-col gap-4" data-screen="case" data-case="sense">
      <TopBand n={2} name="Sense, assess, monitor" problem="A firm two tiers away is in trouble." answer={`The agents know ${SENSE.notice} weeks before ${firm(path.supplier)} stops.`}
        label="Lost sales, unwarned and warned" before={formatMoney(SENSE.unwarned.lost_sales)} after={formatMoney(SENSE.warned.lost_sales)} />

      <Block n={1} id="scenario" title="Scenario" aside="Demo project">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Warning about"><select className={FIELD} defaultValue={path.upstream} data-input="upstream"><option>{path.upstream}</option></select></Field>
          <Field label="Warning arrives in week"><Input type="number" className={FIELD} min={1} max={study.horizon_weeks} value={sc.week} onChange={num("week")} data-input="week" /></Field>
          <Field label="Supplier stops in week"><Input type="number" className={FIELD} min={1} max={study.horizon_weeks} value={sc.stop} onChange={num("stop")} data-input="stop" /></Field>
          <Field label="Alert at a chance of (%)"><Input type="number" className={FIELD} min={0} max={100} step={5} value={sc.threshold} onChange={num("threshold")} data-input="threshold" /></Field>
        </div>
      </Block>

      <Block n={2} id="agents" title="How the agents work" aside="Click an agent for its rules and settings">
        <div className="flex flex-col gap-3" data-phase="sense">
          <Phase name="Sense" when={`Week ${SENSE.warningWeek}`} ask="Does the warning reach us?" />
          <WarningPath />
        </div>
        <div className="flex flex-col gap-3" data-phase="assess">
          <Phase name="Assess" when="The same week" ask="How serious, and what now?" />
          <AgentRow lanes={sense.lanes.map((l) => l.id)} lines={sense.lines} onAgent={onAgent} />
        </div>
        <div className="flex items-center gap-3 text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-[var(--hair-divider)]" /><ArrowDown className="h-4 w-4" />
          <Micro>{`${MONITOR_WEEK - SENSE.warningWeek} weeks later`}</Micro><span className="h-px flex-1 bg-[var(--hair-divider)]" />
        </div>
        <div className="flex flex-col gap-3" data-phase="monitor">
          <Phase name="Monitor" when={`Week ${MONITOR_WEEK} \u00b7 every week of the stop`} ask="When is the supplier back?" />
          <AgentRow lanes={monitor.lanes.map((l) => l.id)} lines={monitor.lines} onAgent={onAgent}
            notes={Object.fromEntries(monitor.lanes.filter((l) => l.note).map((l) => [l.id, l.note!]))} />
        </div>
        <EveryMessage from={SENSE.warningWeek} to={e.outage.to_week} start={SENSE.warningWeek} onAgent={onAgent}
          marks={{ [SENSE.warningWeek]: "Warning arrives", [e.outage.from_week]: `${firm(e.outage.supplier)} stops` }} />
      </Block>

      <Block n={3} id="run" title="Run"><RunBar stale={stale} log={log} plan={livePlan} />
        <LiveGate stops={false} plan={livePlan}
          writes={[`Alert at ${sc.threshold} % or more`, `${Object.keys(settings).length} agent settings changed`]} />
      </Block>

      <Block n={4} id="result" title="Result" aside={`${SENSE.notice} weeks to prepare, none in the usual plan`}>
        <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3" data-result="monitor">
            <span className="flex items-center gap-1"><Micro>Monitor {"\u00b7"} expected return, re-estimated weekly</Micro>
              <Info label="the estimate">Before the stop the estimate comes from the warning; during it, from the supplier{"\u2019"}s own weekly report, corrected for how late such reports usually are.</Info></span>
            <ReturnChart />
          </div>
          <dl className="flex flex-col gap-4" data-result="figures">
            <Figure label="Notice before the stop" value={`${SENSE.notice} weeks`} strong />
            <Figure label={`First estimate, ${SENSE.backWeek - first.week} weeks ahead`} value={offWords} />
            <div className="flex items-end gap-1"><Figure label="If the warning is wrong" value={pct(SENSE.falseAlarm.control_tower.mean)} />
              <Info label="a false alarm">{`Orders delivered when both warnings come and nothing happens. A calm quarter gives ${pct(SENSE.calm.control_tower.mean)}.`}</Info></div>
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
