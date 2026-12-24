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
import { actSummary, agentConversation, entryAct, filterByAct, normalizeTrace, type AgentMessage, type AgentOutcome } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence, rehearsalScores, units } from "@/lib/sim/conversationText";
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
    expect(shockProblem({ ...ok, customer_id: "R2" }, rows)).toContain("doesn't buy");
    expect(shockProblem({ ...ok, product_id: "PX" }, rows)).toContain("no product called PX");
    expect(shockProblem({ ...ok, duration_weeks: 0 }, rows)).toContain("must last between");
    expect(shockProblem({ ...ok, factor: 6 }, rows)).toContain("+400 %");
    expect(describeShock(ok)).toBe("Customer K orders 80 % more P2 in weeks 30–37.");
    expect(describeShock({ ...ok, customer_id: null, factor: 0.5, duration_weeks: 1 }))
      .toBe("All customers order 50 % less P2 in week 30.");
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
      expect.stringContaining("budget is 0"),
      expect.stringContaining("key customers"),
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
    expect(demandSignalProblem({ ...sig, sensed_week: 31 }, rows)).toContain("no help");
    expect(towerNotes({ enabled: true }, [shock])).toEqual([expect.stringContaining("nobody has told the agents")]);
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
      "no agents", "one central planner", "agents", "+ prepare in advance", "+ overtime", "+ move customer orders",
      "+ test plans first",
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

  it("a message carrying a preparedness action is Prepare, whatever its subject", () => {
    const m = (subject: string, content: Record<string, unknown>) =>
      ({ kind: "message", week: 10, round: 1, sender: "procurement", receiver: "finance", performative: "request",
        subject, content }) as const;
    expect(entryAct(m("approval", { prep: "buffer mA", spend_eur: 640 }))).toBe("prepare");
    expect(entryAct(m("approval", { spend: 900 }))).toBe("respond");
  });

  it("an outcome reads as a sentence naming what changed, never a raw node kind", () => {
    const o = (rationale: string, nodeKind: string, node: string, inputs = {}, decision = {}): AgentOutcome =>
      ({ kind: "outcome", week: 30, rationale, nodeKind, node, inputs, decision });
    // As the engine records them (p_x2_coordinated_planning.py).
    expect(outcomeSentence(o("orders_pushed_out", "agent", "sales", { weeks: 3 }, { units: 25.4 })))
      .toBe("25 units of customer orders moved to a later date.");
    expect(outcomeSentence(o("overtime_granted", "plant", "plant", { factor: 1.25 }, { products: 2 })))
      .toBe("Overtime approved for 2 products.");
    expect(outcomeSentence(o("prep_funded", "agent", "finance", {}, { buffers: ["mA"], reservations: ["mC"], spend_estimate: 928.4 })))
      .toBe("Resilience budget approved: safety stock for mA; spare capacity for mC (€928).");
    expect(outcomeSentence(o("alt_confirmed", "material", "mA", { supplier: "B" }, { confirmed: 90 })))
      .toBe("90 units of mA secured from supplier B.");
    expect(outcomeSentence(o("brand_new_code", "material", "mA", {}, { units: 3 }))).toContain("brand new code (mA)");
    expect(rehearsalScores({ scores: { as_planned: 4120, aggressive: 4410.6 } })).toBe("aggressive €4,411 · as planned €4,120");
    expect(units(12.6)).toBe("13");
    expect(units(2.34)).toBe("2.3");
  });

  it("a message reads as what a planner would say", () => {
    const m = (sender: string, receiver: string, performative: string, subject: string, content: Record<string, unknown>): AgentMessage =>
      ({ kind: "message", week: 27, round: 1, sender, receiver, performative, subject, content });
    expect(messageSentence(m("sales", "customer:R1", "cfp", "pushout", { product: "P2", units: 25, weeks: 3 })))
      .toBe("Fulfillment agent asks Customer R1 to take 25 units of P2 3 weeks later.");
    expect(messageSentence(m("customer:R2", "sales", "refuse", "pullin", { product: "P1", units: 20 })))
      .toBe("Customer R2 says no to taking 20 units of P1 early.");
    expect(messageSentence(m("finance", "procurement", "accept", "prep", { action: "buffer", material: "mA", units: 160, cost: 640 })))
      .toBe("Finance funds a safety stock of 160 units of mA (€640).");
    expect(messageSentence(m("supplier:B", "orchestrator", "propose", "spare_capacity",
      { spare_units: 90, contested_units: 30, market_premium_pct: 12 })))
      .toBe("Supplier B can spare 90 units, but other buyers want 30 of them (market price +12 %).");
    expect(messageSentence(m("orchestrator", "orchestrator", "inform", "rehearsal",
      { scores: { as_planned: 1, cautious: 2, aggressive: 3 }, committed: "aggressive" })))
      .toBe('Orchestrator agent tries 3 plans in the simulator and goes with "aggressive".');
    // An unknown subject is still shown, with who, whom and its fields.
    expect(messageSentence(m("risk", "orchestrator", "inform", "new_thing", { x: 1 })))
      .toBe("Risk agent → Orchestrator agent: new thing (x 1).");
  });

});
