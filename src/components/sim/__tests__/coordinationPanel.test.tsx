/**
 * WP X2.3 — the coordinating agents' section of the recovery card.
 * Rendered to static markup (vitest runs in node): what a reader sees for an
 * entry the Sentinel wrote, and the warnings that must sit beside the switch.
 */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

import { CoordinationPanel } from "../CoordinationPanel";
import { RESOLVED_SETTINGS, SETTING_STEPS, settingMeaning, settingStep, withControlTower } from "@/lib/sim/coordination";

type Props = Parameters<typeof CoordinationPanel>[0];
const base: Props = {
  value: undefined,
  onChange: () => {},
  projectId: "p1",
  supplierIds: ["S1", "S2"],
  suppliers: [{ supplier_id: "S1", name: "Bolt Works" }, { supplier_id: "S2", name: null }],
  responses: [],
  recoveryEnabled: true,
  warmup: { days: 105, mode: "manual", horizonDays: 728 },
};
const render = (p: Partial<Props>) => renderToStaticMarkup(createElement(CoordinationPanel, { ...base, ...p }));

describe("CoordinationPanel", () => {
  it("off: the switch and the explanation only", () => {
    const html = render({});
    expect(html).toContain("Coordinating agents");
    expect(html).toContain("P-X.2");
    expect(html).not.toContain("Risk warnings");
    expect(html).not.toContain("Load from Network Cartographer");
  });

  it("on: every setting with the engine's default, the signal and the map", () => {
    const html = render({
      value: {
        enabled: true,
        cycle_weeks: 2,
        risk_signals: [{
          target: "Acme Metals", sensed_day: 1, duration_days: 56, status: "corroborated",
          event_type: "strike", provenance: { evidence_ids: ["e1"] },
        }],
        exposure_map: [{ upstream_id: "Acme Metals", supplier_id: "S1", confidence: "verified",
          provenance: { source: "disruption-sentinel" } }],
      },
    });
    for (const label of ["Who plans", "Plan every", "Ask other suppliers for capacity", "Weekly spending limit", "More settings"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("1 setting changed");
    expect(html).toContain("from Disruption Sentinel");
    // Sensed on day 1 with a fixed warm-up of week 15: the move is said.
    expect(html).toContain("moved to week 15");
    expect(html).toContain("Load from Network Cartographer");
    expect(html).toContain("Acme Metals");
    // A world assumption is never offered.
    expect(html).not.toContain("Supplier Eta Bias");
  });

  it("says when recovery is off and when P-S.1 would be suppressed", () => {
    const html = render({ value: { enabled: true }, recoveryEnabled: false, responses: ["dual_source_activate"] });
    expect(html).toContain("Recovery is switched off above");
    expect(html).toContain("it is not added");
  });

  it("names an edge the mapper will skip", () => {
    const html = render({ value: { enabled: true, exposure_map: [{ upstream_id: "X", supplier_id: "S9" }] } });
    expect(html).toContain("S9 is not a supplier of this project");
  });
});

describe("CoordinationPanel — the control tower (WP X3.8)", () => {
  const rows = { products: ["P1", "P2"], customers: ["K", "R1"], byCustomer: { K: ["P2"], R1: ["P1", "P2"] },
    byProduct: { P1: ["R1"], P2: ["K", "R1"] } };
  it("offers the preset, key accounts, the ranking import, signals and the ladder", () => {
    const html = render({
      value: { enabled: true, key_customers: ["K"], nexus_scores: { mA: 9000, A: 15000 },
        provenance: { nexus: { run_id: "x", data_is_current: false } } },
      demandRows: rows,
      shocks: [{ product_id: "P2", customer_id: "K", start_week: 30, duration_weeks: 8, factor: 1.8 }],
      onBuildLadder: async () => {},
    });
    expect(html).toContain("Turn everything on");
    expect(html).toContain("Key customers");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Update from stress test");
    expect(html).toContain("€15,000");
    expect(html).toContain("per outage");
    expect(html).toContain("Department managers");
    // A lever's details stay hidden while the lever is off.
    expect(html).not.toContain("Discount for waiting");
    expect(html).toContain("Warn 8 weeks ahead of the demand change");
    expect(html).toContain("nobody has told the agents");
    expect(html).toContain("Create the comparison scenarios");
    expect(html).toContain("+ move customer orders");
  });
});

describe("CoordinationPanel in line with the Control Tower page (WP CT3)", () => {
  const html = render({ value: withControlTower({ enabled: true }) });
  it("groups the levers by the story's steps, each with a one-line count", () => {
    const at = SETTING_STEPS.map((s) => html.indexOf(`data-step="${s.id}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html).toMatch(/1 Prepare<span[^>]*>2 of 2 on/);
    expect(html).toMatch(/Test first<span[^>]*>1 of 1 on/);
  });
  it("places every lever and every detail in a step, so none is lost in the regrouping", () => {
    for (const s of RESOLVED_SETTINGS.filter((x) => x.group === "capabilities" || x.group === "tower")) {
      expect(settingStep(s), s.key).not.toBeNull();
    }
    for (const s of RESOLVED_SETTINGS.filter((x) => x.kind === "boolean")) expect(html, s.key).toContain(`aria-label="${s.label.replace(/'/g, "&#x27;")}"`);
  });
  it("says every number with its unit", () => {
    for (const s of RESOLVED_SETTINGS.filter((x) => x.kind === "integer" || x.kind === "number")) {
      const said = settingMeaning(s.key, s.default);
      expect(said, s.key).toBeTruthy();
      expect(said!, s.key).toMatch(/[A-Za-z%\u20ac$\u00a3]/);
    }
    expect(settingMeaning("overtime_factor", 1.25)).toBe("+25 % capacity with overtime");
    expect(settingMeaning("prep_reserve_share", 0.5)).toBe("Book 50 % of weekly need at the alternative supplier");
    expect(settingMeaning("rehearsal_horizon_weeks", 10)).toBe("Test each plan 10 weeks ahead");
    expect(settingMeaning("reserve_fee_pct", 5)).toBe("5 % of the part\u2019s cost, each week");
    expect(html).toContain('data-meaning="overtime_factor"');
    expect(settingMeaning("overtime", true)).toBeNull();
  });
  it("links to the page and keeps the catalogue code out of the heading", () => {
    expect(html).toContain('href="/control-tower"');
    expect(html).toContain('href="/control-tower?view=company"');
    expect(html).not.toMatch(/>P-X\.2</);
  });
});
