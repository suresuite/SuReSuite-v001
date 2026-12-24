// A live run of the demo project from the Control Tower: the real engine, in the
// visitor's browser (`pyodideEngine`), on the demo project's own data, policies and
// scenario (scripts/control_tower_project), with the page's inputs applied the way
// the Lab would store them (`livePatch`). Nothing here is recorded: every figure a
// live run shows is what this call returned. With the recorded inputs it must equal
// docs/research/control-tower-replay.json, which `matchesPublished` says.

import datasetJson from "../../../scripts/control_tower_project/dataset.json";
import replayJson from "../../../docs/research/control-tower-replay.json";
import { ladderArms, readCoordination } from "@/lib/sim/coordination";
import { normalizeTrace, type DecisionTrace } from "@/lib/sim/decisionTrace";
import { platformView, replayScenarioFields } from "@/lib/sim/demoReplayProject";
import type { EngineResult, LoadPhase, RunArgs } from "@/lib/sim/pyodideEngine";
import { supplierTarget } from "@/lib/sim/disruptionEvents";
import { liveCoordination, livePatch, type LivePlan, type Outage } from "@/lib/sim/towerLive";

const TABLES = ["suppliers", "materials", "products", "customers", "bom", "inbound", "outbound"] as const;
const KPIS = ["fill_rate", "revenue", "lost_sales_value", "cost_of_resilience"] as const;
type Kpi = (typeof KPIS)[number];

export type LiveArmKey = "usual" | "agents" | "compare";
export interface LiveArm {
  fill: number; revenue: number; lostSales: number; cost: number;
  /** Revenue less every resilience cost except lost sales, which revenue already lacks. */
  net: number;
  /** Fill rate per week, the mean of the replications. */
  weekly: number[];
  replications: number;
}
export interface LiveResult {
  usual: LiveArm; agents: LiveArm;
  /** The plan's extra arm (the agents without risk sensing), where it asked for one. */
  compare: LiveArm | null;
  /** The inputs this run was computed from. */
  plan: LivePlan;
  /** The stop this run simulated; null when no supplier stops. */
  outage: Outage | null;
  /** The week the warning arrived in this run; null when the scenario senses none. */
  warningWeek: number | null;
  /** One replication of the agents' arm with the decision log on. */
  trace: DecisionTrace | null;
  engine: string; replications: number; seed: number; horizonWeeks: number; seconds: number;
  /** With the recorded inputs: does every KPI equal the published run? null when the inputs differ. */
  matchesPublished: boolean | null;
}
export type LiveProgress =
  | { step: "engine"; phase: LoadPhase }
  | { step: LiveArmKey | "log"; done: number; total: number };

type Row = Record<string, unknown>;

/** The page's stop as the demo scenario writes one (weeks, and the scenario's own depth), replacing its stop. */
/** The supplier stop of a schedule, in weeks. */
export function stopOf(schedule: Row[]): Outage | null {
  const own = schedule.find((x) => String(x.target).startsWith("supplier:"));
  return own ? { supplier: String(own.target).slice("supplier:".length), week: Number(own.start_week), weeks: Number(own.duration_weeks) } : null;
}

function demoSchedule(current: Row[], o: Outage): Row[] {
  const own = current.find((x) => String(x.target).startsWith("supplier:"));
  if (!own) throw new Error("the demo scenario has no supplier stop");
  return [...current.filter((x) => x !== own), { ...own, target: supplierTarget(o.supplier), start_week: o.week, duration_weeks: o.weeks }];
}

/** The two scenario rows a live run computes: the usual plan (no agents) and the page's plan. */
export function liveRows(plan: LivePlan): Record<"usual" | "agents", Row> & { compare: Row | null } {
  const base = replayScenarioFields() as unknown as Row & { recovery_overrides: Row; disruption_schedule: never[] };
  const patched = { ...base, ...livePatch(base as never, { settings: plan.settings }) } as Row & { recovery_overrides: Row };
  if (plan.outage) patched.disruption_schedule = demoSchedule(base.disruption_schedule as Row[], plan.outage);
  const w = plan.demo?.warning;
  if (w) {
    const own = stopOf(patched.disruption_schedule as Row[]);
    if (own) patched.disruption_schedule = demoSchedule(patched.disruption_schedule as Row[], { ...own, week: w.stop });
    const c = patched.recovery_overrides.coordination as Row & { risk_signals?: Row[] };
    patched.recovery_overrides = { ...patched.recovery_overrides, coordination: { ...c,
      risk_signals: (c.risk_signals ?? []).map((s, i) => (i ? s : { ...s, sensed_week: w.week, onset_delay_weeks: Math.max(0, w.stop - w.week) })) } };
  }
  if (plan.demo?.noStop) patched.disruption_schedule = (patched.disruption_schedule as Row[]).filter((x) => !String(x.target).startsWith("supplier:"));
  const coordination = patched.recovery_overrides.coordination;
  const off = ladderArms(readCoordination(coordination))[0].coordination;
  return {
    usual: { ...patched, recovery_overrides: { ...patched.recovery_overrides, coordination: off } },
    agents: patched,
    compare: plan.demo?.compare === "no_sensing"
      ? { ...patched, recovery_overrides: { ...patched.recovery_overrides, coordination: liveCoordination(coordination, { risk_sensing: false }) } } : null,
  };
}

const dataset = () => ({ schema_version: 3, inputs: Object.fromEntries(TABLES.map((k) => [k, (datasetJson as unknown as Record<string, unknown>)[k]])) });

function args(id: string, row: Row): RunArgs {
  return {
    runId: id, projectId: "control-tower-demo",
    snapshot: platformView().policy as unknown as Record<string, unknown>,
    scenario: row as unknown as RunArgs["scenario"],
    projectModel: null,
    dataset: dataset(),
  };
}

export function armOf(r: Pick<EngineResult, "runUpdate" | "replications">): LiveArm {
  const k = (r.runUpdate.aggregate_kpis ?? {}) as Record<Kpi, number>;
  for (const key of KPIS) if (typeof k[key] !== "number") throw new Error(`the run returned no ${key}`);
  const series = r.replications.map((x) => ((x.time_series as Record<string, number[]> | undefined)?.fill_rate ?? []));
  const n = Math.min(...series.map((s) => s.length));
  const weekly = Array.from({ length: Number.isFinite(n) ? n : 0 }, (_, w) => series.reduce((a, s) => a + s[w], 0) / series.length);
  return {
    fill: k.fill_rate, revenue: k.revenue, lostSales: k.lost_sales_value, cost: k.cost_of_resilience,
    net: k.revenue - (k.cost_of_resilience - k.lost_sales_value), weekly, replications: r.replications.length,
  };
}

interface Published { arms: { key: string; run_row: { aggregate_kpis: Record<Kpi, number> } }[] }
const published = (key: "static" | "tower") => (replayJson as unknown as Published).arms.find((a) => a.key === key)!.run_row.aggregate_kpis;

/** Every KPI of a live arm against the published run, to the four decimals a run row keeps. */
export function equalsPublished(key: "static" | "tower", a: LiveArm): boolean {
  const want = published(key);
  return [[a.fill, want.fill_rate], [a.revenue, want.revenue], [a.lostSales, want.lost_sales_value], [a.cost, want.cost_of_resilience]]
    .every(([got, w]) => Math.abs(got - w) <= 5e-5 * Math.max(1, Math.abs(w)));
}

export type Runner = (a: RunArgs, onPhase?: (p: LoadPhase) => void, onRep?: (rep: Row, done: number, total: number) => void) => Promise<EngineResult>;

/** Run the usual plan, the agents' plan, and one logged replication of the agents' plan. */
export async function runLive(plan: LivePlan, recorded: boolean, runner: Runner, onProgress: (p: LiveProgress) => void): Promise<LiveResult> {
  const t0 = Date.now();
  const rows = liveRows(plan);
  const phase = (p: LoadPhase) => onProgress({ step: "engine", phase: p });
  const one = async (step: LiveArmKey) => {
    const row = rows[step]!;
    const total = Number(row.replications);
    onProgress({ step, done: 0, total });
    return runner(args(`live-${step}`, row), phase, (_r, done, t) => onProgress({ step, done, total: t }));
  };
  const usualRun = await one("usual");
  const agentsRun = await one("agents");
  const compareRun = rows.compare ? await one("compare") : null;
  onProgress({ step: "log", done: 0, total: 1 });
  const logged = await runner(args("live-log", { ...rows.agents, replications: 1, inspection: true }), phase);
  onProgress({ step: "log", done: 1, total: 1 });
  const usual = armOf(usualRun), agents = armOf(agentsRun);
  return {
    usual, agents, compare: compareRun ? armOf(compareRun) : null, plan,
    outage: stopOf(rows.agents.disruption_schedule as Row[]),
    warningWeek: (() => { const s = ((rows.agents.recovery_overrides as { coordination: { risk_signals?: Row[] } }).coordination.risk_signals ?? [])[0]; return s ? Number(s.sensed_week) : null; })(),
    trace: logged.decisionTrace ? normalizeTrace(logged.decisionTrace, "control-tower-live") : null,
    engine: agentsRun.engineVersion, replications: agents.replications,
    seed: Number(rows.agents.seed), horizonWeeks: Math.round(Number(rows.agents.horizon_days) / 7),
    seconds: Math.round((Date.now() - t0) / 1000),
    matchesPublished: recorded && !plan.demo?.noStop ? equalsPublished("static", usual) && equalsPublished("tower", agents) : null,
  };
}

const STEP: Record<LiveArmKey | "log", string> = { usual: "Traditional planning", agents: "With agents", compare: "Agents without the signal", log: "Decision log" };

/** Where a running live run is, in a few words, and how far (0 to 1). */
export function progressLine(p: LiveProgress | null): { text: string; share: number } {
  if (!p) return { text: "Starting\u2026", share: 0 };
  if (p.step === "engine") return { text: p.phase === "ready" ? "Engine ready" : "Loading the engine\u2026", share: 0.05 };
  const at = { usual: 0.1, agents: 0.2, compare: 0.6, log: 0.95 }[p.step], span = { usual: 0.1, agents: 0.4, compare: 0.35, log: 0.05 }[p.step];
  return { text: p.step === "log" ? STEP.log : `${STEP[p.step]}: run ${p.done} of ${p.total}`, share: at + span * (p.total ? p.done / p.total : 0) };
}
