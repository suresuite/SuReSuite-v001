/**
 * WP CT2 (docs/design/control-tower-page.md): the page's three decisions are the
 * Lab's own settings, and "Your company" has a screen for every state.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, demo: false }) }));

import {
  CONTROL_TOWER_PRESET, RESOLVED_SETTINGS, controlTowerOn, readCoordination, settingValue, withControlTower, withSetting,
} from "@/lib/sim/coordination";
import {
  BRIEF_ACTS, SITUATIONS, actsFor, applyBrief, briefCoordination, companyState, customersBySize, fineTuned, readBrief,
  type Brief, type CompanyState,
} from "@/lib/sim/towerBrief";
import { YourCompanyView, type ViewProps } from "@/components/tower/YourCompany";

const allOn = actsFor("supplier");
const brief = (over: Partial<Brief> = {}): Brief => ({ keyCustomers: ["K"], prepBudget: 1000, acts: allOn, ...over });
const words = (s: string) => s.replace(/<[^>]+>/g, " ").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));

describe("the three decisions write what the Lab writes", () => {
  it("every step on is the Lab's \u201cTurn everything on\u201d, plus the two lists", () => {
    const page = briefCoordination(undefined, brief());
    const budget = RESOLVED_SETTINGS.find((s) => s.key === "prep_budget")!;
    const lab = { ...withSetting(withControlTower({ enabled: true }), budget, 1000), key_customers: ["K"] };
    expect(page).toEqual(lab);
    expect(controlTowerOn(page)).toBe(true);
  });

  it("stores only settings the Lab's panel knows, with values it accepts", () => {
    const cfg = briefCoordination(undefined, brief({ acts: actsFor("customer") }));
    const known = new Set([...RESOLVED_SETTINGS.map((s) => s.key), "enabled", "key_customers"]);
    for (const k of Object.keys(cfg)) expect(known.has(k), k).toBe(true);
    for (const [k] of Object.entries(CONTROL_TOWER_PRESET)) {
      const s = RESOLVED_SETTINGS.find((x) => x.key === k)!;
      expect(["boolean", "string"]).toContain(typeof settingValue(cfg, s));
    }
  });

  it("keeps everything else the scenario holds", () => {
    const before = {
      demand_shocks: [{ product: "P2", factor: 1.8 }], response: ["backup_supplier"],
      coordination: { enabled: true, cycle_weeks: 2, risk_signals: [{ target: "A" }], nexus_scores: { mA: 5 } },
    };
    const after = applyBrief(before, brief());
    expect(after.demand_shocks).toEqual(before.demand_shocks);
    expect(after.response).toEqual(before.response);
    const c = after.coordination as Record<string, unknown>;
    expect(c.cycle_weeks).toBe(2);
    expect(c.risk_signals).toEqual(before.coordination.risk_signals);
    expect(c.nexus_scores).toEqual(before.coordination.nexus_scores);
    expect(fineTuned(after)).toBe(1); // cycle_weeks, changed in the Lab
  });

  it("reads back what it wrote, for every situation and every single step", () => {
    const cases: Brief[] = [
      ...SITUATIONS.map((s) => brief({ acts: actsFor(s.id) })),
      ...BRIEF_ACTS.map((a) => brief({ acts: { ...actsFor("supplier"), [a.id]: false } })),
    ];
    for (const b of cases) {
      const expected = b.acts.prepare ? b : { ...b, prepBudget: 0 };
      expect(readBrief(applyBrief({}, b))).toEqual(expected);
    }
  });

  it("no step on turns the agents off and spends nothing", () => {
    const none = Object.fromEntries(BRIEF_ACTS.map((a) => [a.id, false])) as Brief["acts"];
    const cfg = readCoordination(applyBrief({}, brief({ acts: none })).coordination);
    expect(cfg.enabled).toBe(false);
    expect(cfg.prep_budget).toBeUndefined();
    expect(cfg.managers).toBeUndefined();
  });

  it("offers the customer that orders most as the key customer", () => {
    expect(customersBySize([
      { customer_id: "R1", product_id: "P1", volume: 10 }, { customer_id: "K", product_id: "P2", volume: 30 },
      { customer_id: "K", product_id: "P1", volume: 5 }, { customer_id: "R2", product_id: "P3", volume: "10" },
      { customer_id: "", product_id: "P3", volume: 99 },
    ])).toEqual(["K", "R1", "R2"]);
  });
});

describe("\u201cYour company\u201d has a screen for every state", () => {
  it("decides the state in one order: account, project, loading, scenario, customers", () => {
    const base = { signedIn: true, projectId: "p", loading: false, scenarios: 1, customers: 1 };
    expect(companyState({ ...base, signedIn: false }).kind).toBe("signed-out");
    expect(companyState({ ...base, projectId: null }).kind).toBe("no-project");
    expect(companyState({ ...base, loading: true }).kind).toBe("loading");
    expect(companyState({ ...base, scenarios: 0 }).kind).toBe("no-scenario");
    expect(companyState({ ...base, customers: 0 }).kind).toBe("no-customers");
    expect(companyState(base).kind).toBe("ready");
  });

  const props = (over: Partial<ViewProps> = {}): ViewProps => ({
    state: { kind: "ready" }, readOnly: false, scenarios: [{ id: "s1", name: "Port strike" }], scenarioId: "s1",
    onScenario: () => undefined, customers: ["K", "R1"], situation: "supplier", onSituation: () => undefined,
    brief: brief(), onBrief: () => undefined, tuned: 0, dirty: true, saving: false, saved: false, error: null,
    onSave: () => undefined, ...over,
  });
  const render = (p: ViewProps) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(YourCompanyView, p)));

  it("says what is missing and links to where it is fixed", () => {
    const where: Record<string, string> = {
      "signed-out": "/auth", "no-project": "/project-manager", "no-scenario": "/simulation-lab", "no-customers": "/project-manager",
    };
    for (const [kind, to] of Object.entries(where)) {
      const html = render(props({ state: { kind } as CompanyState }));
      expect(html).toContain(`data-state="${kind}"`);
      expect(html).toContain(`href="${to}"`);
      expect(words(html).length, kind).toBeLessThanOrEqual(12);
    }
    expect(render(props({ state: { kind: "loading" } }))).toContain('data-state="loading"');
  });

  it("the ready screen: three decisions, one primary button, within the text budget", () => {
    const html = render(props());
    expect(html).toContain("Key customer");
    expect(html).toContain("Preparation budget");
    expect(html).toContain("The agents may");
    expect(words(html.replace(/<option[\s\S]*?<\/option>/g, " ")).length).toBeLessThanOrEqual(60);
    for (const b of [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)]) expect(words(b[1]).length).toBeLessThanOrEqual(3);
    expect([...html.matchAll(/class="([^"]*)"/g)].filter((m) => /(^| )bg-primary( |$)/.test(m[1]))).toHaveLength(1);
  });

  it("a demo session reads and cannot save", () => {
    const html = render(props({ readOnly: true }));
    expect(html).toContain("The demo cannot save.");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-testid="save-brief"/);
    expect(html).not.toMatch(/<(select|input)(?![^>]*disabled)[^>]*>/);
  });

  it("says when the agents are off, when the Lab changed more, and when a save failed", () => {
    const none = Object.fromEntries(BRIEF_ACTS.map((a) => [a.id, false])) as Brief["acts"];
    expect(render(props({ brief: brief({ acts: none }) }))).toContain("The agents are off.");
    expect(render(props({ tuned: 3 }))).toContain("3 more settings changed in the Lab.");
    expect(render(props({ error: "permission denied" }))).toContain("Not saved: permission denied");
    expect(render(props({ saved: true, dirty: false }))).toContain("Saved to the scenario.");
  });
});
