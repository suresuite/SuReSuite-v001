// A use case's inputs as a scenario stores them (docs/design/control-tower-use-cases.md §16).
// The Control Tower writes the same two fields the Lab writes and nothing else:
// `recovery_overrides.coordination` and `disruption_schedule`. The run itself is
// dispatched in the Lab, which holds the one dispatch client and its gates.

import type { Scenario } from "@/hooks/useScenarios";
import { RESOLVED_SETTINGS, readCoordination, withControlTower, withSetting, type CoordinationConfig } from "@/lib/sim/coordination";
import { DISRUPTION_RULE, supplierTarget, type ScheduleEvent } from "@/lib/sim/disruptionEvents";
import { DAYS_PER_WEEK } from "@/lib/sim/planningTime";

export interface Outage { supplier: string; week: number; weeks: number }

export interface LivePlan {
  /** Agent settings the user set on the page, by the engine's own keys. */
  settings: Record<string, unknown>;
  /** The supplier stop of use case 1; absent where the use case sets none. */
  outage?: Outage;
  /**
   * For the Control Tower's own live run of the demo project only (`towerLiveRun`); saving to a
   * project ignores it. `noStop`: no supplier stops. `warning`: the week the warning arrives and
   * the week the supplier stops. `compare`: one more arm, the agents without risk sensing.
   */
  demo?: { noStop?: boolean; warning?: { week: number; stop: number }; compare?: "no_sensing" };
}

/** The coordination entry with the control tower on and the page's settings applied. Unknown keys are dropped. */
export function liveCoordination(current: unknown, settings: Record<string, unknown>): CoordinationConfig {
  let cfg: CoordinationConfig = withControlTower({ ...readCoordination(current), enabled: true });
  for (const [key, value] of Object.entries(settings)) {
    const s = RESOLVED_SETTINGS.find((x) => x.key === key);
    if (s) cfg = withSetting(cfg, s, value);
  }
  return cfg;
}

/** The schedule with the stop set: it replaces an event on the same supplier and keeps every other event. */
export function liveSchedule(current: ScheduleEvent[] | null | undefined, outage: Outage): ScheduleEvent[] {
  const target = supplierTarget(outage.supplier);
  const event: ScheduleEvent = {
    target, target_type: "node",
    start_day: Math.max(0, outage.week) * DAYS_PER_WEEK,
    duration_days: Math.max(1, outage.weeks) * DAYS_PER_WEEK,
    magnitude_pct: DISRUPTION_RULE.full_outage_pct,
  };
  return [...(current ?? []).filter((x) => x.target !== target), event];
}

/** What saving writes to the scenario: only the fields the plan touches. */
export function livePatch(scenario: Pick<Scenario, "recovery_overrides" | "disruption_schedule">, plan: LivePlan): Partial<Scenario> {
  const o = scenario.recovery_overrides ?? {};
  const patch: Partial<Scenario> = { recovery_overrides: { ...o, enabled: true, coordination: liveCoordination(o.coordination, plan.settings) } };
  if (plan.outage) patch.disruption_schedule = liveSchedule(scenario.disruption_schedule, plan.outage);
  return patch;
}

/** The project's suppliers, by name, from its inbound lanes. */
export function suppliersOf(inbound: ReadonlyArray<Record<string, unknown>>): string[] {
  return [...new Set(inbound.map((r) => String(r.supplier_id ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export type LiveState =
  | { kind: "signed-out" } | { kind: "demo" } | { kind: "no-project" } | { kind: "loading" } | { kind: "no-scenario" } | { kind: "ready" };

export function liveState(x: { signedIn: boolean; demo: boolean; projectId: string | null; loading: boolean; scenarios: number }): LiveState {
  if (!x.signedIn) return { kind: "signed-out" };
  if (x.demo) return { kind: "demo" };
  if (!x.projectId) return { kind: "no-project" };
  if (x.loading) return { kind: "loading" };
  if (!x.scenarios) return { kind: "no-scenario" };
  return { kind: "ready" };
}
