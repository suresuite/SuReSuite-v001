/**
 * The planning agents as a study arm (ai-agents.md section 31) are built on the server from a
 * mirror of the Control Tower preset. This holds the mirror equal to its source, and holds every
 * key of it to be a setting the engine's registry knows, so the arm cannot ask for a lever that
 * does not exist.
 */
import { describe, expect, it } from "vitest";
import { CONTROL_TOWER_PRESET, RESOLVED_SETTINGS, readCoordination, withControlTower } from "@/lib/sim/coordination";
import { PLANNING_AGENTS_PRESET, planningAgentsEntry } from "../../../../supabase/functions/_shared/planningAgents";

describe("the server's planning-agents preset", () => {
  it("equals the Control Tower preset", () => {
    expect(PLANNING_AGENTS_PRESET).toEqual(CONTROL_TOWER_PRESET);
  });
  it("names only settings the registry knows, the budget included", () => {
    const keys = new Set(RESOLVED_SETTINGS.map((s) => s.key));
    for (const k of [...Object.keys(PLANNING_AGENTS_PRESET), "prep_budget"]) expect(keys.has(k), k).toBe(true);
  });
  it("switches on what the Control Tower switches on", () => {
    const arm = readCoordination(planningAgentsEntry(null, null).overrides.coordination);
    const tower = withControlTower({ enabled: true });
    for (const k of Object.keys(CONTROL_TOWER_PRESET)) {
      const s = RESOLVED_SETTINGS.find((x) => x.key === k)!;
      expect(arm[k] ?? s.default, k).toEqual(tower[k] ?? s.default);
    }
    expect(arm.enabled).toBe(true);
  });
});
