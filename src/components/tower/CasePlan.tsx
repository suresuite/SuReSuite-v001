import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { pct, study } from "@/lib/sim/demoStory";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { formatMoney } from "@/lib/sim/money";
import { PLAN, PLAN_WORDS, planTests, recordedNumber, runLog } from "@/lib/sim/towerCases";
import { pickedExchange } from "@/lib/sim/towerSteps";
import { cn } from "@/lib/utils";
import { AgentRow } from "./AgentRow";
import { PlanProject } from "./ProjectEvidence";
import { EveryMessage } from "./EveryMessage";
import { LiveGate } from "./LiveGate";
import { Actions, Block, Chip, FIELD, Field, Figure, Info, Micro, Phase, RunBar, TopBand } from "./CaseParts";
import { TONE } from "./tone";

/** The calm week the page shows: the first in which the agents changed the plan. */
const tests = planTests(recordedTrace).filter((t) => t.week <= PLAN.calmUntil);
const SHOWN = (tests.find((t) => t.kept !== "as_planned") ?? tests[0]).week;
const HORIZON = recordedNumber("rehearsal_horizon_weeks");

/** Each calm week: what the best other plan would earn over the standing plan. Above zero, the agents switch. */
function TestChart() {
  const W = 520, H = 120, X = 46, Y = 18;
  const diff = tests.map((t) => ({ week: t.week, d: Math.max(...Object.entries(t.scores).filter(([k]) => k !== "as_planned").map(([, v]) => v)) - t.scores.as_planned, switched: t.kept !== "as_planned" }));
  const top = Math.max(...diff.map((p) => Math.abs(p.d)));
  const bw = (W - X - 8) / diff.length;
  const y = (v: number) => Y + H - (v / top) * (H - 4);
  return (
    <svg viewBox={`0 0 ${W} ${H + 34}`} className="h-auto w-full" role="img" data-testid="test-chart"
      aria-label={`Weeks ${diff[0].week} to ${diff[diff.length - 1].week}: the best other plan against the standing plan. The agents switched in ${diff.filter((p) => p.switched).length} of ${diff.length} weeks.`}>
      <line x1={X} x2={W - 8} y1={y(0)} y2={y(0)} stroke="#171717" strokeWidth={1} />
      <text x={X - 6} y={y(0) + 4} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{"\u20ac0"}</text>
      <text x={X - 6} y={y(top) + 8} textAnchor="end" fontSize={10.5} className="fill-muted-foreground">{`+${formatMoney(top)}`}</text>
      {diff.map((p, i) => (
        <g key={p.week} data-week={p.week} data-switched={p.switched}>
          <rect x={X + i * bw + 6} width={bw - 12} y={Math.min(y(0), y(p.d))} height={Math.max(2, Math.abs(y(p.d) - y(0)))} rx={2} fill={p.switched ? TONE.agents : "#c4c4c4"} />
          <text x={X + i * bw + bw / 2} y={Y + H + 14} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{p.week}</text>
          {p.switched && <text x={X + i * bw + bw / 2} y={y(p.d) - 5} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={TONE.agents}>Switch</text>}
        </g>
      ))}
      <text x={X} y={Y + H + 30} fontSize={10.5} className="fill-muted-foreground">Week</text>
    </svg>
  );
}

export default function CasePlan({ onAgent, changed, settings }: { onAgent: (id: string) => void; changed: boolean; settings: Record<string, unknown> }) {
  const recorded = { cycle: recordedNumber("cycle_weeks"), horizon: HORIZON };
  const [sc, setSc] = useState(recorded);
  const week = useMemo(() => pickedExchange([
    { week: SHOWN, sender: "production", receiver: "orchestrator", subject: "priorities", performative: "inform" },
    { week: SHOWN, sender: "orchestrator", receiver: "procurement", subject: "proposal", performative: "request" },
    { week: SHOWN, sender: "procurement", receiver: "orchestrator", subject: "proposal", performative: "propose" },
    { week: SHOWN, sender: "finance", receiver: "orchestrator", subject: "approval", performative: "inform" },
  ], ["production", "procurement", "orchestrator", "finance"], recordedTrace, SHOWN), []);
  const log = useMemo(() => runLog(recordedTrace, (w) => w === SHOWN), []);
  const shown = tests.find((t) => t.week === SHOWN)!;
  const switched = tests.filter((t) => t.kept !== "as_planned").length;
  const stale = changed || sc.cycle !== recorded.cycle || sc.horizon !== recorded.horizon;
  const num = (k: keyof typeof sc) => (ev: React.ChangeEvent<HTMLInputElement>) => setSc({ ...sc, [k]: Number(ev.target.value) });
  const recommend = [
    `Keep the weekly plan test on: it changed the plan in ${switched} of ${tests.length} calm weeks.`,
    `Keep the look-ahead at ${HORIZON} weeks.`,
    "Review the standing plan when the test switches several weeks in a row.",
  ];
  const basis = `Basis: ${study.replications} simulated runs on a small demonstration network (scsim ${study.engine_version}, seed ${study.seed}). It shows how the agents work, not what a real company saves.`;
  const message = ["Subject: Weekly planning with plan tests", "",
    `In a simulated calm quarter the planning agents deliver ${pct(PLAN.calm.control_tower.mean)} of orders, the usual plan ${pct(PLAN.calm.static.mean)}. Each week they test ${Object.keys(shown.scores).length} plans ${HORIZON} weeks ahead and keep the best.`,
    "", "Proposed:", ...recommend.map((r) => `- ${r}`), "", basis].join("\n");
  const report = ["# Plan a normal week: run report", "",
    `- Calm quarter, orders delivered: usual plan ${pct(PLAN.calm.static.mean)}, with the agents ${pct(PLAN.calm.control_tower.mean)}.`,
    `- Demand surge only: usual plan ${pct(PLAN.demandOnly.static.mean)}, with the agents ${pct(PLAN.demandOnly.control_tower.mean)}.`,
    `- Plan tests in calm weeks: ${tests.length}; the plan changed in ${switched}.`, "",
    "## Recommendation", ...recommend.map((r) => `- ${r}`), "", "## Reproducibility",
    `Engine scsim ${study.engine_version}, seed ${study.seed}, ${study.replications} runs; decisions from run ${recordedRun.replication} of ${recordedRun.ofReplications}. Replayed from the study, not a live run. A small invented network.`].join("\n");
  return (
    <div className="flex flex-col gap-4" data-screen="case" data-case="plan">
      <TopBand n={3} name="Plan a normal week" problem="No disruption, a normal week." answer="The agents test three plans and keep the best."
        label="Orders delivered, calm quarter" before={pct(PLAN.calm.static.mean)} after={pct(PLAN.calm.control_tower.mean)} />

      <Block n={1} id="scenario" title="Scenario" aside="Demo network">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Plan every (weeks)"><Input type="number" className={FIELD} min={1} max={8} value={sc.cycle} onChange={num("cycle")} data-input="cycle" /></Field>
          <Field label="Look ahead (weeks)"><Input type="number" className={FIELD} min={1} max={26} value={sc.horizon} onChange={num("horizon")} data-input="horizon" /></Field>
        </div>
      </Block>

      <Block n={2} id="agents" title="How the agents work" aside="Click an agent for its rules and settings">
        <div className="flex flex-col gap-3" data-phase="collect">
          <Phase name="Collect and approve" when={`Week ${SHOWN} \u00b7 calm`} ask="What does each department need?" />
          <AgentRow lanes={week.lanes.map((l) => l.id)} lines={week.lines} onAgent={onAgent} />
        </div>
        <div className="flex flex-col gap-3" data-phase="test">
          <span className="flex items-center gap-1"><Phase name="Test" when="The same week" ask="Which plan earns the most?" />
            <Info label="the test">{`The Orchestrator agent runs each plan in the simulator for the next ${HORIZON} weeks and compares net revenue. It sees what the company believes, never the real future.`}</Info></span>
          <ul className="grid gap-2 md:grid-cols-3" data-testid="plan-test">
            {Object.entries(shown.scores).map(([k, v]) => (
              <li key={k} data-plan={k} data-kept={k === shown.kept}
                className={cn("flex items-center justify-between gap-3 rounded-sm border px-3 py-2.5", k === shown.kept ? "border-2" : "border-[var(--hair-rule)]")}
                style={k === shown.kept ? { borderColor: TONE.agents } : undefined}>
                <span className="flex flex-col"><span className="text-sm font-semibold">{PLAN_WORDS[k] ?? k}</span>
                  <span className="text-[13px] tabular-nums text-muted-foreground">{formatMoney(v)}</span></span>
                {k === shown.kept && <Chip tone={TONE.agents}>Kept</Chip>}
              </li>
            ))}
          </ul>
        </div>
        <EveryMessage from={10} to={PLAN.calmUntil} start={shown.week} onAgent={onAgent} />
      </Block>

      <Block n={3} id="run" title="Run"><RunBar stale={stale} log={log} />
        <LiveGate stops={false} plan={{ settings: { ...settings, rehearsal: true, cycle_weeks: sc.cycle, rehearsal_horizon_weeks: sc.horizon } }}
          writes={[sc.cycle === 1 ? "A plan every week" : `A plan every ${sc.cycle} weeks`, `Look ahead ${sc.horizon} weeks`, `${Object.keys(settings).length} agent settings changed`]} />
      </Block>

      <Block n={4} id="result" title="Result" aside={`The plan changed in ${switched} of ${tests.length} calm weeks`}>
        <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3" data-result="tests">
            <span className="flex items-center gap-1"><Micro>Best other plan against the standing plan, by week</Micro>
              <Info label="the chart">{`Net revenue of the next ${HORIZON} weeks in the simulator. Above zero another plan earns more, and the agents switch. A monthly planning cycle is not part of this study.`}</Info></span>
            <TestChart />
          </div>
          <dl className="flex flex-col gap-4" data-result="figures">
            <Figure label="Calm quarter, with the agents" value={pct(PLAN.calm.control_tower.mean)} strong />
            <Figure label="Calm quarter, usual plan" value={pct(PLAN.calm.static.mean)} />
            <Figure label={`Demand surge only: ${pct(PLAN.demandOnly.static.mean)} becomes`} value={pct(PLAN.demandOnly.control_tower.mean)} strong />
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
