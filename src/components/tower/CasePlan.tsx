import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { pct, signedMoney, study } from "@/lib/sim/demoStory";
import { frameOf } from "@/lib/sim/towerRunView";
import type { LiveResult } from "@/lib/sim/towerLiveRun";
import { formatMoney } from "@/lib/sim/money";
import { PLAN, PLAN_WORDS, planTests, recordedNumber, runLog, type PlanTest } from "@/lib/sim/towerCases";
import { pickedExchange } from "@/lib/sim/towerSteps";
import { cn } from "@/lib/utils";
import { AgentRow } from "./AgentRow";
import { PlanProject } from "./ProjectEvidence";
import { EveryMessage } from "./EveryMessage";
import { LiveGate } from "./LiveGate";
import { Actions, Block, Chip, FIELD, Field, Figure, Info, Micro, Phase, RunBar, TopBand } from "./CaseParts";
import { TONE } from "./tone";

const HORIZON = recordedNumber("rehearsal_horizon_weeks");

/** Each tested week: what the best other plan would earn over the standing plan. Above zero, the agents switch. */
function TestChart({ tests }: { tests: PlanTest[] }) {
  const W = 520, H = 120, X = 52, Y = 18;
  if (!tests.length) return <p className="text-[13px] text-muted-foreground" data-testid="test-chart">The agents tested no plan in this run.</p>;
  const diff = tests.map((t) => ({ week: t.week, d: Math.max(...Object.entries(t.scores).filter(([k]) => k !== "as_planned").map(([, v]) => v)) - t.scores.as_planned, switched: t.kept !== "as_planned" }));
  const hi = Math.max(0, ...diff.map((p) => p.d)), lo = Math.min(0, ...diff.map((p) => p.d));
  const bw = (W - X - 8) / diff.length;
  const y = (v: number) => Y + ((hi - v) / (hi - lo || 1)) * (H - Y);
  return (
    <svg viewBox={`0 0 ${W} ${H + 34}`} className="h-auto w-full" role="img" data-testid="test-chart"
      aria-label={`Weeks ${diff[0].week} to ${diff[diff.length - 1].week}: the best other plan against the current plan. The agents switched in ${diff.filter((p) => p.switched).length} of ${diff.length} weeks.`}>
      <line x1={X} x2={W - 8} y1={y(0)} y2={y(0)} stroke="#171717" strokeWidth={1} />
      <text x={X - 6} y={y(0) + 4} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{"\u20ac0"}</text>
      {lo < 0 && <text x={X - 6} y={y(lo)} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{`\u2212${formatMoney(-lo)}`}</text>}
      {diff.map((p, i) => (
        <g key={p.week} data-week={p.week} data-switched={p.switched}>
          <rect x={X + i * bw + 2} width={Math.max(2, bw - 4)} y={Math.min(y(0), y(p.d))} height={Math.max(2, Math.abs(y(p.d) - y(0)))} rx={1} fill={p.switched ? TONE.agents : "#c4c4c4"}>
            <title>{`Week ${p.week}: ${p.d >= 0 ? "+" : "\u2212"}${formatMoney(Math.abs(p.d))}`}</title>
          </rect>
          {(i === 0 || p.week % 5 === 0) && <text x={X + i * bw + bw / 2} y={H + 14} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{p.week}</text>}
        </g>
      ))}
      {diff.some((p) => p.switched) && (() => { const i = diff.findIndex((p) => p.switched); return <text x={X + i * bw} y={Y - 6} fontSize={10.5} fontWeight={600} fill={TONE.agents}>Switch</text>; })()}
      <text x={X} y={H + 30} fontSize={10.5} className="fill-muted-foreground">Week</text>
    </svg>
  );
}

export default function CasePlan({ onAgent, changed, settings, initialRun = null }: { onAgent: (id: string) => void; changed: boolean; settings: Record<string, unknown>; /** A live run to open on (tests). */ initialRun?: LiveResult | null }) {
  const recorded = { cycle: recordedNumber("cycle_weeks"), horizon: HORIZON };
  const [sc, setSc] = useState(recorded);
  const [run, setRun] = useState<LiveResult | null>(initialRun);
  const f = useMemo(() => frameOf(run), [run]);
  /** Every plan test of the run. The engine tests only when something looks wrong, so none falls in a calm week. */
  const tests = useMemo(() => planTests(f.trace), [f]);
  /** The tested week the page shows: the first in which the agents changed the plan. */
  const shown = (tests.find((t) => t.kept !== "as_planned") ?? tests[0]) as PlanTest | undefined;
  const SHOWN = shown?.week ?? f.warningWeek;
  /** The calm week whose messages the page shows: the last before the warning. */
  const CALM = f.warningWeek - 1;
  const first = f.trace.weeks[0]?.week ?? CALM;
  const CALM_WEEKS = Math.max(0, CALM - first + 1);
  const horizon = f.live ? Number((f.live.plan.settings as { rehearsal_horizon_weeks?: unknown }).rehearsal_horizon_weeks ?? HORIZON) : HORIZON;
  const week = useMemo(() => pickedExchange([
    { week: CALM, sender: "production", receiver: "orchestrator", subject: "priorities", performative: "inform" },
    { week: CALM, sender: "orchestrator", receiver: "procurement", subject: "proposal", performative: "request" },
    { week: CALM, sender: "procurement", receiver: "orchestrator", subject: "proposal", performative: "propose" },
    { week: CALM, sender: "finance", receiver: "orchestrator", subject: "approval", performative: "inform" },
  ], ["production", "procurement", "orchestrator", "finance"], f.trace, CALM, f.stop), [f, CALM]);
  const log = useMemo(() => runLog(f.trace, (w) => (f.live ? true : w === CALM || w === SHOWN)), [f, CALM, SHOWN]);
  const switched = tests.filter((t) => t.kept !== "as_planned").length;
  const livePlan = { settings: { ...settings, rehearsal: true, cycle_weeks: sc.cycle, rehearsal_horizon_weeks: sc.horizon }, demo: { noStop: true } };
  // The page's two numbers: the study's demand-surge world, or the live run of the same world (no supplier stops).
  const surge = f.live ? { usual: f.usual.fill, agents: f.agents.fill } : { usual: PLAN.demandOnly.static.mean, agents: PLAN.demandOnly.control_tower.mean };
  const stale = changed || sc.cycle !== recorded.cycle || sc.horizon !== recorded.horizon;
  const num = (k: keyof typeof sc) => (ev: React.ChangeEvent<HTMLInputElement>) => setSc({ ...sc, [k]: Number(ev.target.value) });
  const recommend = [
    tests.length ? `Keep the plan test: it changed the plan in ${switched} of ${tests.length} tested weeks.` : "The agents tested no plan in this run: check that plan tests are on.",
    `Keep the look-ahead at ${horizon} weeks.`,
    f.live ? `With the agents this scenario earns ${signedMoney(f.gain)} net revenue against traditional planning.` : `Review the advance stock: without a disruption it costs ${formatMoney(-PLAN.calmNet)} and adds no deliveries.`,
  ];
  const basis = f.basis;
  const message = ["Subject: Weekly planning with plan tests", "",
    f.live ? `When the key customer orders more and no supplier is disrupted, the planning agents reach a fill rate of ${pct(surge.agents)}, traditional planning ${pct(surge.usual)}.${shown ? ` They test ${Object.keys(shown.scores).length} plans ${horizon} weeks ahead and keep the best.` : ""}`
      : `In simulated business as usual the planning agents reach a fill rate of ${pct(PLAN.calm.control_tower.mean)}, traditional planning ${pct(PLAN.calm.static.mean)}. Once a signal arrives they test ${Object.keys(shown?.scores ?? {}).length} plans ${HORIZON} weeks ahead each week and keep the best.`,
    "", "Proposed:", ...recommend.map((r) => `- ${r}`), "", basis].join("\n");
  const report = ["# Business as usual: run report", "",
    ...(f.live ? [] : [`- Business as usual, fill rate: traditional planning ${pct(PLAN.calm.static.mean)}, with the agents ${pct(PLAN.calm.control_tower.mean)}.`]),
    `- Demand rise only: traditional planning ${pct(surge.usual)}, with the agents ${pct(surge.agents)}.`,
    f.live ? `- Net revenue with the agents: ${signedMoney(f.gain)} against traditional planning.` : `- Business as usual, net revenue with the agents: ${formatMoney(PLAN.calmNet)} against the agents without advance stock.`,
    `- Plan tests: none in the ${CALM_WEEKS} weeks of business as usual, ${tests.length} after the signal; the plan changed in ${switched}.`, "",
    "## Recommendation", ...recommend.map((r) => `- ${r}`), "", "## Reproducibility",
    f.reproducibility].join("\n");
  return (
    <div className="flex flex-col gap-4" data-screen="case" data-case="plan">
      <TopBand n={3} name="Business as usual" problem="No supplier is disrupted. A key customer orders more." answer="The agents replan weekly."
        label="Fill rate, demand rise" before={pct(surge.usual)} after={pct(surge.agents)} />

      <Block n={1} id="scenario" title="Scenario" aside="Demo project">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Plan every (weeks)"><Input type="number" className={FIELD} min={1} max={8} value={sc.cycle} onChange={num("cycle")} data-input="cycle" /></Field>
          <Field label="Look ahead (weeks)"><Input type="number" className={FIELD} min={1} max={26} value={sc.horizon} onChange={num("horizon")} data-input="horizon" /></Field>
        </div>
      </Block>

      <Block n={2} id="agents" title="How the agents work" aside="Click an agent for its rules and settings">
        <div className="flex flex-col gap-3" data-phase="collect">
          <Phase name="Collect and approve" when={`Week ${CALM} \u00b7 business as usual`} ask="What does each department need?" />
          <AgentRow lanes={week.lanes.map((l) => l.id)} lines={week.lines} onAgent={onAgent} />
        </div>
        <div className="flex flex-col gap-3" data-phase="test">
          <span className="flex items-center gap-1"><Phase name="Test" when={`Week ${SHOWN} \u00b7 after the signal`} ask="Which plan earns the most?" />
            <Info label="the test">{`The planning lead runs each plan in the digital shadow for the next ${horizon} weeks and compares net revenue. It sees what the company believes, never the real future. No test in the ${CALM_WEEKS} weeks of business as usual.`}</Info></span>
          <ul className="grid gap-2 md:grid-cols-3" data-testid="plan-test">
            {!shown && <li className="text-[13px] text-muted-foreground">The agents tested no plan in this run.</li>}
            {Object.entries(shown?.scores ?? {}).map(([k, v]) => (
              <li key={k} data-plan={k} data-kept={k === shown?.kept}
                className={cn("flex items-center justify-between gap-3 rounded-sm border px-3 py-2.5", k === shown?.kept ? "border-2" : "border-[var(--hair-rule)]")}
                style={k === shown?.kept ? { borderColor: TONE.agents } : undefined}>
                <span className="flex flex-col"><span className="text-sm font-semibold">{PLAN_WORDS[k] ?? k}</span>
                  <span className="text-[13px] tabular-nums text-muted-foreground">{formatMoney(v)}</span></span>
                {k === shown?.kept && <Chip tone={TONE.agents}>Kept</Chip>}
              </li>
            ))}
          </ul>
        </div>
        <EveryMessage key={f.live ? "live" : "recorded"} trace={f.trace} stop={f.stop} from={first} to={f.live ? f.live.horizonWeeks : PLAN.calmUntil} start={CALM} onAgent={onAgent} />
      </Block>

      <Block n={3} id="run" title="Run"><RunBar stale={stale} log={log} plan={livePlan} live={run} onLive={setRun} />
        <LiveGate stops={false} plan={livePlan}
          writes={[sc.cycle === 1 ? "A plan every week" : `A plan every ${sc.cycle} weeks`, `Look ahead ${sc.horizon} weeks`, `${Object.keys(settings).length} agent settings changed`]} />
      </Block>

      <Block n={4} id="result" title="Result" aside={`The plan changed in ${switched} of ${tests.length} tested weeks`}>
        <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3" data-result="tests">
            <span className="flex items-center gap-1"><Micro>Best other plan against current plan, by week</Micro>
              <Info label="the chart">{`Net revenue of the next ${horizon} weeks in the digital shadow. Above zero another plan earns more, and the agents switch. A monthly planning cycle is not part of this study.`}</Info></span>
            <TestChart tests={tests} />
          </div>
          <dl className="flex flex-col gap-4" data-result="figures">
            {f.live ? (
              <>
                <Figure label="Demand rise, with the agents" value={pct(surge.agents)} strong />
                <Figure label="Demand rise, traditional planning" value={pct(surge.usual)} />
                <Figure label="Net revenue over traditional planning" value={signedMoney(f.gain)} />
                <Figure label="Weeks with a changed plan" value={`${switched} of ${tests.length}`} strong />
              </>
            ) : (
              <>
                <Figure label="No disruption, with agents" value={pct(PLAN.calm.control_tower.mean)} strong />
                <Figure label="No disruption, traditional planning" value={pct(PLAN.calm.static.mean)} />
                <Figure label="Advance stock cost" value={formatMoney(-PLAN.calmNet)} />
                <Figure label={`Demand rise only: ${pct(PLAN.demandOnly.static.mean)} becomes`} value={pct(PLAN.demandOnly.control_tower.mean)} strong />
              </>
            )}
          </dl>
        </div>
        <PlanProject />
      </Block>

      <Block n={5} id="actions" title="Recommendation and actions">
        <Actions recommend={recommend} message={message} reportName="plan-a-normal-week-report.md" report={report} />
      </Block>
    </div>
  );
}
