/**
 * G23 WP X3.8 — the control tower's demo UI, its pure half: demand changes as
 * the mapper reads them, the inputs the agents panel writes, the story by act,
 * and the comparison ladder.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import {
  DEMAND_SHOCK_RULE,
  demandRows,
  describeShock,
  keepWorld,
  newShock,
  readShocks,
  shockProblem,
  withoutWorld,
} from "@/lib/sim/demandShocks";
import {
  RESOLVED_SETTINGS,
  controlTowerOn,
  demandSignalFromShock,
  demandSignalProblem,
  ladderArms,
  nexusScoresFromBattery,
  rankedScores,
  settingValue,
  towerNotes,
  withControlTower,
  withNexusScores,
} from "@/lib/sim/coordination";
import { actSummary, agentConversation, entryAct, filterByAct, normalizeTrace } from "@/lib/sim/decisionTrace";
import registry from "@/lib/policies/registry.generated.json";

const LANES = [
  { customer_id: "K", product_id: "P2" },
  { customer_id: "R1", product_id: "P1" },
  { customer_id: "R1", product_id: "P2" },
  { customer_id: "R2", product_id: "P3" },
  { customer_id: "", product_id: "P4" },
];
const rows = demandRows(LANES);
const val = (cfg: Record<string, unknown>, k: string) =>
  settingValue(cfg as never, RESOLVED_SETTINGS.find((s) => s.key === k)!);

describe("demand changes", () => {
  it("read the bounds the engine validates with", () => {
    expect((registry as { demand_shock: unknown }).demand_shock).toBe(DEMAND_SHOCK_RULE);
    expect(DEMAND_SHOCK_RULE.shock_cap).toBe(10);
    expect(DEMAND_SHOCK_RULE.factor_max).toBe(5);
    expect(DEMAND_SHOCK_RULE.stored_at).toContain("demand_shocks");
  });

  it("name only rows the project sells", () => {
    expect(rows.products).toEqual(["P1", "P2", "P3", "P4"]);
    expect(rows.customers).toEqual(["K", "R1", "R2"]);
    expect(rows.byProduct.P2).toEqual(["K", "R1"]);
    const ok = { product_id: "P2", customer_id: "K", start_week: 30, duration_weeks: 8, factor: 1.8 };
    expect(shockProblem(ok, rows)).toBeNull();
    expect(shockProblem({ ...ok, customer_id: "R2" }, rows)).toContain("does not buy");
    expect(shockProblem({ ...ok, product_id: "PX" }, rows)).toContain("no product");
    expect(shockProblem({ ...ok, duration_weeks: 0 }, rows)).toContain("duration");
    expect(shockProblem({ ...ok, factor: 6 }, rows)).toContain("factor");
    expect(describeShock(ok)).toBe("P2 · K · weeks 30–37 · +80 %");
    expect(describeShock({ ...ok, customer_id: null, factor: 0.5, duration_weeks: 1 }))
      .toBe("P2 · every customer · week 30 · −50 %");
    expect(newShock("P1", 15).start_week).toBe(19);
  });

  it("stay on the scenario when a playbook is applied, and out of a saved playbook", () => {
    const shocks = [{ product_id: "P2", start_week: 30, duration_weeks: 8, factor: 1.8 }];
    const overrides = { enabled: true, demand_shocks: shocks };
    expect(readShocks(overrides)).toEqual(shocks);
    expect(withoutWorld(overrides)).toEqual({ enabled: true });
    expect(keepWorld(overrides, { enabled: false, demand_shocks: [] })).toEqual({ enabled: false, demand_shocks: shocks });
    expect(keepWorld({}, { enabled: false })).toEqual({ enabled: false });
  });
});

describe("the agents panel's control-tower inputs", () => {
  it("the preset turns every act on and leaves budgets alone", () => {
    const cfg = withControlTower({ enabled: true });
    expect(controlTowerOn(cfg)).toBe(true);
    expect(controlTowerOn({ enabled: true })).toBe(false);
    expect(val(cfg, "prep_ranking")).toBe("nexus");
    expect(cfg.prep_budget).toBeUndefined();
    expect(towerNotes(cfg, [])).toEqual(expect.arrayContaining([
      expect.stringContaining("no budget"),
      expect.stringContaining("key account"),
    ]));
  });

  it("the ranking is the battery's own, with where it came from", () => {
    const battery = {
      run_id: "run-9", finished_at: "2026-12-20T10:00:00Z", data_is_current: true,
      materials: [{ id: "mA", average_eur: 9000 }, { id: "mB", average_eur: 1200 }],
      suppliers: [{ id: "A", average_eur: 15000 }],
    };
    expect(nexusScoresFromBattery(battery)).toEqual({ mA: 9000, mB: 1200, A: 15000 });
    const cfg = withNexusScores({ enabled: true }, battery);
    expect(rankedScores(cfg.nexus_scores as Record<string, number>).map(([id]) => id)).toEqual(["A", "mA", "mB"]);
    expect((cfg.provenance as Record<string, Record<string, unknown>>).nexus.run_id).toBe("run-9");
  });

  it("a demand signal for a demand change is heard ahead of it", () => {
    const shock = { product_id: "P2", customer_id: "K", start_week: 30, duration_weeks: 8, factor: 1.8 };
    const sig = demandSignalFromShock(shock);
    expect(sig).toMatchObject({ sensed_week: 22, start_week: 30, factor_estimate: 1.8, customer_id: "K" });
    expect(demandSignalProblem(sig, rows)).toBeNull();
    expect(demandSignalProblem({ ...sig, sensed_week: 31 }, rows)).toContain("warns of nothing");
    expect(towerNotes({ enabled: true }, [shock])).toEqual([expect.stringContaining("no demand signal")]);
    expect(towerNotes({ enabled: true, demand_signals: [sig] }, [shock])).toEqual([]);
  });
});

describe("the comparison ladder", () => {
  it("keeps the scenario's world and adds one act per step", () => {
    const world = {
      enabled: true, risk_signals: [{ target_id: "A" }], key_customers: ["K"],
      nexus_scores: { mA: 1 }, prep_budget: 1000, overtime: false, rehearsal: true,
    };
    const arms = ladderArms(world);
    expect(arms.map((a) => a.suffix)).toEqual([
      "no agents", "central planner", "agents", "+ prepare", "+ internal levers", "+ customer levers", "control tower",
    ]);
    expect(arms[0].coordination.enabled).toBe(false);
    expect(val(arms[1].coordination, "mode")).toBe("central");
    for (const a of arms) expect(a.coordination.key_customers).toEqual(["K"]);
    // v1 agents: no tower lever, not even the one the scenario set.
    expect(val(arms[2].coordination, "managers")).toBe(false);
    expect(val(arms[2].coordination, "rehearsal")).toBe(false);
    expect(arms[3].coordination.prep_budget).toBe(1000);
    expect(val(arms[3].coordination, "prep_ranking")).toBe("nexus");
    // The step's switch wins over the scenario's own "off".
    expect(val(arms[4].coordination, "overtime")).toBe(true);
    expect(val(arms[5].coordination, "pullin")).toBe(true);
    expect(controlTowerOn(arms[6].coordination)).toBe(true);
  });
});

describe("the story by act", () => {
  const rec = (week: number, rationale: string, subject?: string) => ({
    week, policy: "coordinated_planning", catalog_ref: "P-X.2", node_kind: subject ? "agent" : "material",
    node: subject ? "sales" : "M1", rationale, inputs: subject ? { receiver: "customer:K", subject } : {}, decision: {},
  });
  const trace = normalizeTrace({
    run_id: "r",
    weeks: [
      { week: 10, records: [rec(10, "msg_inform", "prep_ranking"), rec(10, "prep_funded")] },
      { week: 22, records: [rec(22, "msg_inform", "assessment")] },
      { week: 30, records: [rec(30, "msg_cfp", "pullin"), rec(30, "orders_pulled_in"),
        rec(30, "msg_request", "overtime"), rec(30, "plan_rehearsed")] },
    ],
  }, "r");
  const weeks = agentConversation(trace);

  it("files every entry under one act", () => {
    expect(weeks.flatMap((w) => w.entries.map(entryAct)))
      .toEqual(["prepare", "prepare", "sense", "recover", "recover", "respond", "rehearse"]);
    const s = Object.fromEntries(actSummary(weeks).map((a) => [a.act, a]));
    expect(s.prepare).toMatchObject({ entries: 2, outcomes: 1, firstWeek: 10 });
    expect(s.recover.firstWeek).toBe(30);
    expect(filterByAct(weeks, "recover").map((w) => w.week)).toEqual([30]);
    expect(filterByAct(weeks, null)).toBe(weeks);
  });
});
