// The Control Tower's replay of a quarter (docs/design/control-tower-page.md):
// what each plan's network looks like in one week. Every value is read from the
// study's file or its recorded run; nothing here is drawn that neither holds.

import { arm, study, type ArmKey } from "@/lib/sim/demoStory";
import { STORY_ACTS, pickEntries } from "@/lib/sim/demoStoryActs";
import type { Act, ConversationEntry, DecisionTrace } from "@/lib/sim/decisionTrace";

const e = study.events;

export type Place = `supplier:${string}` | `customer:${string}` | "plant";

/** One customer's (or all customers') share of orders delivered in a week. */
export interface WeekState {
  week: number;
  /** All orders delivered on time that week, 0..1 (average of the study's runs). */
  fill: number;
  /** The key customer's orders delivered that week, 0..1. */
  keyFill: number;
  /** Units ordered and not yet delivered. */
  backlog: number;
  /** The supplier that is stopped this week, if any. */
  down: string | null;
  /** The key customer is ordering more this week. */
  surge: boolean;
}

export function weekState(key: ArmKey, week: number): WeekState {
  const w = arm(key).weekly;
  return {
    week,
    fill: w.fill[week],
    keyFill: w.key_fill[week],
    backlog: w.backlog_units[week],
    down: week >= e.outage.from_week && week <= e.outage.to_week ? e.outage.supplier : null,
    surge: week >= e.surge.from_week && week <= e.surge.to_week,
  };
}

/**
 * Units the backup supplier delivered in a week of the recorded run: capacity
 * booked in advance and called, plus capacity won that week. Only the recorded
 * run (the full control tower) has it.
 */
export function backupUnits(trace: DecisionTrace, week: number): number {
  const records = trace.weeks.find((w) => w.week === week)?.records ?? [];
  let units = 0;
  for (const r of records) {
    if (r.rationale === "reserved_capacity_used") units += Number(r.decision.called ?? 0);
    if (r.rationale === "alt_confirmed") units += Number(r.decision.confirmed ?? r.decision.units ?? 0);
  }
  return units;
}

/** A decision shown on the map, where and when it was taken. */
export interface Moment { week: number; act: Act; place: Place; label: string; entry: ConversationEntry }

/** Which recorded entry of an act goes on the map, where, and in which few words. */
const ON_THE_MAP: { act: Act; pick: number; place: Place; label: string }[] = [
  { act: "prepare", pick: 1, place: `supplier:${e.rival.supplier}`, label: "Backup capacity booked" },
  { act: "sense", pick: 1, place: `supplier:${e.supply_warning.supplier}`, label: "Warning traced here" },
  { act: "sense", pick: 2, place: `customer:${e.demand_forecast.customer}`, label: "Orders confirmed early" },
  { act: "respond", pick: 1, place: `supplier:${e.rival.supplier}`, label: "Capacity won" },
  { act: "rehearse", pick: 0, place: "plant", label: "Plan tested, then changed" },
  { act: "recover", pick: 1, place: "customer:R1", label: "Agrees to wait" },
];

export function moments(trace: DecisionTrace): Moment[] {
  const out: Moment[] = [];
  for (const m of ON_THE_MAP) {
    const act = STORY_ACTS.find((a) => a.act === m.act);
    const picked = act ? pickEntries(trace, act)[m.pick] : undefined;
    if (picked) out.push({ week: picked.week, act: m.act, place: m.place, label: m.label, entry: picked.entry });
  }
  return out.sort((a, b) => a.week - b.week);
}
