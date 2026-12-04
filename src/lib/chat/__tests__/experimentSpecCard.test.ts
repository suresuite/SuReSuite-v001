import { describe, expect, it } from "vitest";
import { experimentSpecRows, specGate, specSummary } from "../experimentSpecCard";

// The payload the §20.8 what-if loop files for "what if disruption with S001
// at week 22 and duration of 4 weeks" (draft_experiment_spec's stored shape).
const payload = {
  schema_version: 1,
  new_scenario: {
    name: "What-if: supplier S001 outage (lead-time delay), weeks 22–25",
    horizon_days: 238,
    disruption_schedule: [
      { target: "supplier:S001", target_type: "node", start_day: 154, duration_days: 28, magnitude_pct: 100 },
    ],
    recovery_overrides: {},
  },
  policy_version_id: "4e6b609b-cb1a-412e-9408-15912bacd780",
  policy_version_label: "Min, Max S1=90k, S4=25k",
  replications: 161,
  acknowledge_warnings: false,
  findings_preview: [
    { severity: "warn", field: "products.demand_cv", message: "products.demand_cv is missing for 1 row(s)" },
    { severity: "info", field: "x", message: "not gating" },
  ],
};

describe("experiment_spec card (§5.4 / §20.8)", () => {
  it("shows the spec itself — the disruption, length, version and replications — not an empty table", () => {
    const rows = experimentSpecRows(payload);
    expect(rows.map((r) => [r.field, r.value])).toEqual([
      ["disruption", "supplier S001, outage (lead-time delay), weeks 22–25"],
      ["simulated length", "34 weeks"],
      ["policy version", "bound"],
      ["replications", "161"],
    ]);
  });

  it("a warning with no block REQUIRES the reviewer's acknowledgment (the gate_blocked ack_required case)", () => {
    const g = specGate(payload);
    expect(g.findings).toHaveLength(1);
    expect(g.ackRequired).toBe(true);
    expect(g.blocked).toBe(false);
  });

  it("a block cannot be acknowledged away", () => {
    const g = specGate({
      findings_preview: [
        { severity: "warn", field: "a", message: "w" },
        { severity: "block", field: "b", message: "b" },
      ],
    });
    expect(g.blocked).toBe(true);
    expect(g.ackRequired).toBe(false);
  });

  it("a clean pre-check asks nothing", () => {
    expect(specGate({ findings_preview: [] })).toEqual({ findings: [], ackRequired: false, blocked: false });
    expect(specGate(undefined).ackRequired).toBe(false);
  });

  it("an existing-scenario re-run and a capacity cut read correctly", () => {
    const rows = experimentSpecRows({ scenario_id: "x", scenario_name: "Baseline", replications: 30 });
    expect(rows[0]).toMatchObject({ entity: "Baseline", value: "re-run as stored" });
    const cut = experimentSpecRows({
      new_scenario: { name: "n", horizon_days: 70, disruption_schedule: [{ target: "node:plant", start_day: 70, duration_days: 7, magnitude_pct: 40 }] },
    });
    expect(cut[0].value).toBe("the plant, 40% capacity reduction, week 10");
  });

  it("a comparison card lists every arm, the reference first, and the total replications (§26 M.2)", () => {
    const rows = experimentSpecRows({
      experiment_type: "comparison",
      new_scenario: { name: "Mitigation: S001", horizon_days: 238, disruption_schedule: payload.new_scenario.disruption_schedule },
      arms: [
        { label: "No recovery", recovery_overrides: {} },
        { label: "Expedite Shipments", recovery_overrides: { responses: ["expedite"] } },
      ],
      replications: 5,
    });
    expect(rows[0]).toMatchObject({ entity: "No recovery", field: "reference arm" });
    expect(rows[0].value).toContain("no recovery response");
    expect(rows[1]).toMatchObject({ entity: "Expedite Shipments", field: "arm 2" });
    expect(rows[1].value).toContain("with recovery response");
    expect(rows.at(-1)!.value).toBe("5 per arm × 2 arms = 10 (same random numbers in every arm)");
  });

  it("§27: a card that follows a Validated Model says so first, with its protocol and every deviation", () => {
    const rows = experimentSpecRows({
      validated_model_id: "88888888-8888-4888-8888-888888888802",
      model_name: "Q4 baseline",
      protocol: { replications: 30, horizon_weeks: 52, warmup_week: 12, root_seed: 42, crn: true },
      deviations: [{ key: "replications", label: "Replications", model: 30, run: 10 }],
      new_scenario: payload.new_scenario,
      policy_version_id: payload.policy_version_id,
      replications: 10,
    });
    expect(rows[0]).toMatchObject({ entity: "Q4 baseline", field: "follows", value: "Validated Model" });
    expect(rows[1].value).toBe("30 replications · 52 weeks · measured from week 13 · seed 42 · common random numbers");
    expect(rows[2]).toMatchObject({ entity: "Replications", field: "DEVIATION", value: "model 30 → this run 10" });
  });

  it("§10 38(al): a replications deviation the chat's 30 cap made is labelled as the cap, with how to run the protocol", () => {
    const rows = experimentSpecRows({
      validated_model_id: "88888888-8888-4888-8888-888888888802",
      model_name: "Q4 baseline",
      protocol: { replications: 161 },
      deviations: [{ key: "replications", label: "Replications", model: 161, run: 30 }],
      replications_cap: 30,
      replications: 30,
    });
    expect(rows[2]).toMatchObject({
      field: "DEVIATION",
      source: "chat limit",
      value: 'model 161 → this run 30 (chat runs use at most 30; say "with 161 replications" to run the full protocol)',
    });
  });

  it("§27: an exploratory card is labelled as not a validated result", () => {
    const rows = experimentSpecRows({ run_mode: "exploratory", new_scenario: payload.new_scenario, replications: 5 });
    expect(rows[0]).toMatchObject({ field: "EXPLORATORY" });
    expect(rows[0].value).toContain("not a validated result");
  });
});

// §30.6: the short form — what a person approving needs, read from the payload.
describe("experiment_spec summary (§30.6)", () => {
  const comparison = {
    ...payload,
    experiment_type: "comparison",
    question: "  Which response protects the fill rate best?  ",
    replications: 30,
    arms: [{ label: "no response" }, { label: "dual-source" }, { label: "expedite" }],
  };

  it("states the question, the model and the total compute exactly as the replications row does", () => {
    const s = specSummary({ ...comparison, validated_model_id: "0b7d7f4e-52a1", model_name: "2026Q4 baseline", deviations: [] });
    expect(s.question).toBe("Which response protects the fill rate best?");
    expect(s.basis).toEqual({ kind: "validated", text: 'Follows Validated Model "2026Q4 baseline"' });
    expect(s.arms).toBe(3);
    expect(s.compute).toBe("30 per arm × 3 arms = 90 (same random numbers in every arm)");
    // One author for the figure: the row behind the disclosure says the same.
    const row = experimentSpecRows(comparison).find((r) => r.field === "replications");
    expect(row?.value).toBe(s.compute);
  });

  it("a single run states its replications and lists no arms", () => {
    const s = specSummary(payload);
    expect(s.arms).toBe(0);
    expect(s.compute).toBe("161 replications");
    expect(s.question).toBeNull();
  });

  it("exploratory is said; a card that states neither says that it names no model", () => {
    expect(specSummary({ ...payload, run_mode: "exploratory" }).basis).toEqual({
      kind: "exploratory",
      text: "Exploratory — follows no Validated Model, not a validated result",
    });
    expect(specSummary(payload).basis.kind).toBe("unstated");
    expect(specSummary(undefined).basis.kind).toBe("unstated");
    expect(specSummary(undefined).compute).toBeNull();
  });

  it("counts the deviations the card lists, and only for a Validated Model", () => {
    const devs = [{ key: "replications", model: 30, run: 10 }, { key: "horizon_weeks", model: 52, run: 34 }];
    expect(specSummary({ ...payload, validated_model_id: "m", deviations: devs }).deviations).toBe(2);
    expect(specSummary({ ...payload, deviations: devs }).deviations).toBe(0);
    // A model with no stored name is named by its id, as the row names it.
    expect(specSummary({ ...payload, validated_model_id: "0b7d7f4e-52a1-4a43" }).basis.text).toBe("Follows Validated Model 0b7d7f4e");
  });
});
