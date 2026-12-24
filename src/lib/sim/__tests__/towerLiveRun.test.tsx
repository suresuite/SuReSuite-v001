/**
 * WP CT31: the Control Tower's live run. The demo project is computed by the real
 * engine in the browser; these tests hold the inputs it sends and what the page
 * says about the result. The engine itself is not run here (it is WebAssembly).
 */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import replay from "../../../../docs/research/control-tower-replay.json";
import { RESOLVED_SETTINGS } from "@/lib/sim/coordination";
import { replayArms, replayScenarioFields } from "@/lib/sim/demoReplayProject";
import { RECORDED_SCENARIO, RECORDED_SETTINGS } from "@/lib/sim/towerCases";
import { armOf, equalsPublished, liveRows, progressLine, runLive, type LiveProgress, type Runner } from "@/lib/sim/towerLiveRun";
import { LiveEngineView } from "@/components/tower/LiveEngineView";

const recordedPlan = {
  settings: { ...RECORDED_SETTINGS, prep_budget: RECORDED_SCENARIO.budget },
  outage: { supplier: RECORDED_SCENARIO.supplier, week: RECORDED_SCENARIO.week, weeks: RECORDED_SCENARIO.weeks },
};
const arms = replayArms();
const published = (key: string) => (replay as unknown as { arms: { key: string; run_row: { aggregate_kpis: Record<string, number> } }[] }).arms.find((a) => a.key === key)!.run_row.aggregate_kpis;
const fakeRun = (key: string, reps = 2) => ({
  engineVersion: "scsim-test", runUpdate: { aggregate_kpis: published(key) },
  replications: Array.from({ length: reps }, () => ({ time_series: { fill_rate: [1, 0.5, 1] } })),
});

describe("what a live run sends the engine", () => {
  it("with the recorded inputs, the two rows are the published ladder's first and last arm", () => {
    const rows = liveRows(recordedPlan);
    // The page states the planning mode; the ladder leaves it at the engine's default, which is the same value.
    const mode = RESOLVED_SETTINGS.find((x) => x.key === "mode")!.default;
    expect((rows.agents.recovery_overrides as { coordination: unknown }).coordination).toEqual({ ...arms[arms.length - 1].coordination, mode });
    expect((rows.usual.recovery_overrides as { coordination: unknown }).coordination).toEqual(arms[0].coordination);
  });
  it("keeps every other scenario field of the demo project", () => {
    const base = replayScenarioFields() as unknown as Record<string, unknown>;
    const rows = liveRows(recordedPlan);
    for (const k of ["seed", "replications", "horizon_days", "crn", "warmup_mode", "warmup_days", "demand_model"]) expect(rows.agents[k]).toEqual(base[k]);
    // the recorded stop is the demo scenario's own event, untouched
    expect(rows.agents.disruption_schedule).toEqual(base.disruption_schedule);
    expect(rows.usual.disruption_schedule).toEqual(rows.agents.disruption_schedule);
  });
  it("applies the page's inputs: a budget, and another stop", () => {
    const rows = liveRows({ settings: { prep_budget: 2500 }, outage: { supplier: "S-PCB", week: 20, weeks: 4 } });
    expect((rows.agents.recovery_overrides as { coordination: { prep_budget: number } }).coordination.prep_budget).toBe(2500);
    expect(rows.agents.disruption_schedule).toEqual([{ ...(replayScenarioFields().disruption_schedule[0]), target: "supplier:S-PCB", start_week: 20, duration_weeks: 4 }]);
  });
});

describe("what a live run reports", () => {
  it("reads an arm from the engine's own run row and weekly series", () => {
    const a = armOf(fakeRun("tower"));
    const k = published("tower");
    expect(a.fill).toBe(k.fill_rate);
    expect(a.net).toBeCloseTo(k.revenue - (k.cost_of_resilience - k.lost_sales_value), 6);
    expect(a.weekly).toEqual([1, 0.5, 1]);
    expect(() => armOf({ runUpdate: {}, replications: [] })).toThrow();
  });
  it("runs the usual plan, the agents and one logged replication, and compares with the published run", async () => {
    const seen: string[] = [];
    const steps: LiveProgress[] = [];
    const runner: Runner = async (a, _p, onRep) => {
      seen.push(a.runId);
      onRep?.({}, 1, 2);
      const r = fakeRun(a.runId === "live-usual" ? "static" : "tower");
      return a.runId === "live-log" ? { ...r, decisionTrace: { weeks: [], dropped: 0, record_count: 0 } } : r;
    };
    const r = await runLive(recordedPlan, true, runner, (p) => steps.push(p));
    expect(seen).toEqual(["live-usual", "live-agents", "live-log"]);
    expect(r.matchesPublished).toBe(true);
    expect(r.trace).not.toBeNull();
    expect(steps.some((s) => s.step === "agents" && "done" in s && s.done === 1)).toBe(true);
    // other inputs: no claim about the published run
    expect((await runLive({ settings: { prep_budget: 2500 } }, false, runner, () => {})).matchesPublished).toBeNull();
    // a run that returns other numbers is said to differ
    expect(equalsPublished("tower", { ...armOf(fakeRun("tower")), fill: 0.5 })).toBe(false);
  });
});

describe("the live panel", () => {
  const html = (state: Parameters<typeof LiveEngineView>[0]["state"]) => renderToStaticMarkup(createElement(LiveEngineView, { state, onRun: () => {}, onCancel: () => {} }));
  it("offers the run and never calls it a replay", () => {
    const idle = html({ kind: "idle" });
    expect(idle).toContain("Run live");
    expect(idle).not.toMatch(/replay/i);
  });
  it("shows progress by step", () => {
    expect(progressLine({ step: "agents", done: 3, total: 12 }).text).toBe("With agents: run 3 of 12");
    expect(progressLine({ step: "agents", done: 12, total: 12 }).share).toBeGreaterThan(progressLine({ step: "usual", done: 12, total: 12 }).share);
    expect(html({ kind: "running", progress: { step: "usual", done: 1, total: 12 } })).toContain("Traditional planning: run 1 of 12");
  });
  it("labels a result live, with its engine, runs and seed, and only the run's own numbers", () => {
    const usual = armOf(fakeRun("static")), agents = armOf(fakeRun("tower"));
    const done = html({ kind: "done", result: { usual, agents, compare: null, plan: recordedPlan, outage: null, warningWeek: null, trace: null, engine: "scsim-0.0.0", replications: 12, seed: 2027, horizonWeeks: 80, seconds: 40, matchesPublished: true } });
    expect(done).toContain("Live");
    expect(done).toContain("engine scsim scsim-0.0.0");
    expect(done).toContain("12 runs");
    expect(done).toContain("Equal to the published run");
    expect(done).toContain(`${(agents.fill * 100).toFixed(1)} %`);
    expect(done).toContain(`${(usual.fill * 100).toFixed(1)} %`);
    expect(html({ kind: "error", message: "boom" })).toContain("The run failed: boom");
  });
});
