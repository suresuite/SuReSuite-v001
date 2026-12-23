/**
 * WP CT21: what the Control Tower saves to a scenario. It writes the Lab's own
 * two fields, keeps what it does not own, and a visitor or a demo session cannot save.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, demo: false }) }));

import { LiveRunView, type LiveViewProps } from "@/components/tower/LiveRunView";
import { RESOLVED_SETTINGS, readCoordination, settingValue } from "@/lib/sim/coordination";
import { DISRUPTION_RULE, supplierTarget } from "@/lib/sim/disruptionEvents";
import { DAYS_PER_WEEK } from "@/lib/sim/planningTime";
import { disruptionWeeks } from "@/lib/sim/runWindow";
import { liveCoordination, livePatch, liveSchedule, liveState, suppliersOf } from "@/lib/sim/towerLive";

const setting = (k: string) => RESOLVED_SETTINGS.find((s) => s.key === k)!;
const base: LiveViewProps = {
  state: { kind: "ready" }, scenarios: [{ id: "s1", name: "Baseline" }], scenarioId: "s1", onScenario: () => undefined,
  suppliers: ["Acme", "Bolt"], supplier: "Acme", onSupplier: () => undefined, writes: ["Stop in week 30 for 16 weeks"],
  saving: false, saved: false, error: null, onSave: () => undefined,
};
const render = (p: Partial<LiveViewProps>) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(LiveRunView, { ...base, ...p })));

describe("what the Control Tower saves", () => {
  it("turns the agents on and applies the page's settings by the engine's own keys", () => {
    const cfg = liveCoordination({ enabled: false, key_customers: ["K"] }, { prep_budget: 2500, alert_threshold: 0.7, not_a_setting: 1 });
    expect(cfg.enabled).toBe(true);
    expect(settingValue(cfg, setting("prep_budget"))).toBe(2500);
    expect(settingValue(cfg, setting("alert_threshold"))).toBe(0.7);
    expect(settingValue(cfg, setting("rehearsal"))).toBe(true);
    expect(cfg.key_customers).toEqual(["K"]);
    expect("not_a_setting" in cfg).toBe(false);
  });
  it("writes the stop in whole engine weeks, as a full outage at the supplier", () => {
    const [ev] = liveSchedule([], { supplier: "Acme", week: 30, weeks: 16 });
    expect(ev.target).toBe(supplierTarget("Acme"));
    expect(ev.magnitude_pct).toBe(DISRUPTION_RULE.full_outage_pct);
    expect(ev.start_day).toBe(30 * DAYS_PER_WEEK);
    expect(disruptionWeeks(ev.start_day, ev.duration_days)).toEqual({ startWeek: 30, durationWeeks: 16 });
  });
  it("replaces an event on the same supplier and keeps every other event", () => {
    const other = { target: supplierTarget("Bolt"), target_type: "node" as const, start_day: 70, duration_days: 28, magnitude_pct: 50 };
    const old = { target: supplierTarget("Acme"), target_type: "node" as const, start_day: 7, duration_days: 7, magnitude_pct: 100 };
    const next = liveSchedule([other, old], { supplier: "Acme", week: 12, weeks: 4 });
    expect(next).toHaveLength(2);
    expect(next[0]).toEqual(other);
    expect(next[1].start_day).toBe(12 * DAYS_PER_WEEK);
  });
  it("patches only the fields the plan touches and keeps the scenario's other overrides", () => {
    const scenario = { recovery_overrides: { demand_shocks: [{ a: 1 }], coordination: { enabled: false } }, disruption_schedule: [] };
    const settingsOnly = livePatch(scenario, { settings: { cycle_weeks: 2 } });
    expect(Object.keys(settingsOnly)).toEqual(["recovery_overrides"]);
    expect(settingsOnly.recovery_overrides?.demand_shocks).toEqual([{ a: 1 }]);
    expect(readCoordination(settingsOnly.recovery_overrides?.coordination).cycle_weeks).toBe(2);
    const withStop = livePatch(scenario, { settings: {}, outage: { supplier: "Acme", week: 30, weeks: 16 } });
    expect(Object.keys(withStop).sort()).toEqual(["disruption_schedule", "recovery_overrides"]);
  });
  it("lists the project's suppliers once each, by name", () => {
    expect(suppliersOf([{ supplier_id: "Bolt" }, { supplier_id: "Acme" }, { supplier_id: "Bolt" }, { supplier_id: " " }, {}])).toEqual(["Acme", "Bolt"]);
  });
});

describe("the live step, in every state", () => {
  it("resolves the state in order: visitor, demo, project, loading, scenario", () => {
    const x = { signedIn: true, demo: false, projectId: "p", loading: false, scenarios: 1 };
    expect(liveState({ ...x, signedIn: false }).kind).toBe("signed-out");
    expect(liveState({ ...x, demo: true }).kind).toBe("demo");
    expect(liveState({ ...x, projectId: null }).kind).toBe("no-project");
    expect(liveState({ ...x, loading: true }).kind).toBe("loading");
    expect(liveState({ ...x, scenarios: 0 }).kind).toBe("no-scenario");
    expect(liveState(x).kind).toBe("ready");
  });
  it("offers no save to a visitor, a demo session, or a project that is not ready", () => {
    for (const kind of ["signed-out", "demo", "no-project", "loading", "no-scenario"] as const) {
      const h = render({ state: { kind } });
      expect(h, kind).toContain(`data-state="${kind}"`);
      expect(h, kind).not.toContain('data-testid="live-save"');
    }
    expect(render({ state: { kind: "signed-out" } })).toContain('href="/auth"');
    expect(render({ state: { kind: "demo" } })).toContain("reads and cannot save");
  });
  it("says what it saves, and offers the Lab only after a save", () => {
    const ready = render({});
    expect(ready).toContain('data-testid="live-save"');
    expect(ready).toContain("Stop in week 30 for 16 weeks");
    expect(ready).not.toContain('data-testid="live-lab"');
    expect(render({ saved: true })).toContain('href="/simulation-lab"');
    expect(render({ error: "denied" })).toContain("Not saved: denied");
  });
});
