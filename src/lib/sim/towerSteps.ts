// The Control Tower as a guided story: one step of the quarter per screen
// (docs/design/control-tower-page.md, CT5). Every word that carries a number
// reads it from the study; every picture is one week of one plan.

import { study, type ArmKey } from "@/lib/sim/demoStory";
import type { Act, DecisionTrace } from "@/lib/sim/decisionTrace";
import { CHAPTERS, type ChapterId } from "@/lib/sim/storyChapters";
import { backupUnits, customerFill, moments, weeksFile, ORDER_WEEKS } from "@/lib/sim/towerReplay";

const e = study.events;

export interface TowerStep {
  id: ChapterId;
  label: string;
  /** The week the picture shows; null for the result, which is the whole quarter. */
  week: number | null;
  /** The plan the picture shows. */
  arm: ArmKey;
  /** What happens, in a few words. */
  headline: string;
  /** What is done about it: the half of the headline drawn in the accent. */
  answer: string;
  /** The decisions of the recorded run that belong to this step. */
  acts: Act[];
}

const TEXT: Record<ChapterId, Omit<TowerStep, "id" | "label">> = {
  problem: {
    week: e.surge.from_week + 4, arm: "static", acts: [],
    headline: `Supplier ${e.outage.supplier} stops for ${e.outage.weeks} weeks.`,
    answer: "The usual plan has no answer.",
  },
  prepare: {
    week: e.supply_warning.week - 2, arm: "tower", acts: ["prepare"],
    headline: "Weeks before any trouble,",
    answer: `the agents book backup capacity at Supplier ${e.rival.supplier}.`,
  },
  sense: {
    week: e.demand_forecast.week + 2, arm: "tower", acts: ["sense"],
    headline: "A warning arrives.",
    answer: `The agents trace it to Supplier ${e.outage.supplier} and stock up.`,
  },
  respond: {
    week: e.outage.from_week, arm: "tower", acts: ["respond", "rehearse"],
    headline: `Supplier ${e.outage.supplier} stops.`,
    answer: `The agents buy from Supplier ${e.rival.supplier} the same week.`,
  },
  recover: {
    week: e.surge.from_week + 4, arm: "tower", acts: ["recover"],
    headline: `Customer ${e.surge.customer} orders ${((e.surge.factor - 1) * 100).toFixed(0)} % more.`,
    answer: "The agents move other orders to make room.",
  },
  result: { week: null, arm: "tower", acts: [], headline: "The same quarter,", answer: "two outcomes." },
};

export const TOWER_STEPS: TowerStep[] = CHAPTERS.map((c) => ({ id: c.id, label: c.label, ...TEXT[c.id] }));

export function towerStep(id: string | null): TowerStep {
  return TOWER_STEPS.find((s) => s.id === id) ?? TOWER_STEPS[0];
}

export type SupplierStatus = "stopped" | "backup" | "booked" | "warned" | "running";

export interface SupplierNode { id: string; status: SupplierStatus; unitsPerWeek: number }
export interface CustomerNode { id: string; key: boolean; delivered: number; late: boolean; orderingMore: boolean }
export interface NetworkState { suppliers: SupplierNode[]; customers: CustomerNode[] }

/** A customer counts as waiting in a week below this share of its orders. */
export const LATE = 0.95;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** The network in one week under one plan: each supplier's state and each customer's deliveries. */
export function networkState(arm: ArmKey, week: number, trace: DecisionTrace): NetworkState {
  const series = weeksFile.arms.find((a) => a.key === arm)!;
  const agents = arm === "tower";
  const booked = agents ? moments(trace).find((m) => m.act === "prepare")?.week ?? Infinity : Infinity;
  const down = week >= e.outage.from_week && week <= e.outage.to_week;
  const surge = week >= e.surge.from_week && week <= e.surge.to_week;
  return {
    suppliers: study.network.suppliers.map((s) => {
      const units = mean(series.supplier_ordered_units[s.id].slice(Math.max(0, week - ORDER_WEEKS + 1), week + 1));
      let status: SupplierStatus = "running";
      if (s.id === e.outage.supplier && down) status = "stopped";
      else if (s.id === e.outage.supplier && agents && week >= e.supply_warning.week && week < e.outage.from_week) status = "warned";
      else if (s.id === e.rival.supplier && agents && down && backupUnits(trace, week) > 0) status = "backup";
      else if (s.id === e.rival.supplier && agents && week >= booked) status = "booked";
      return { id: s.id, status, unitsPerWeek: units };
    }),
    customers: study.network.customers.map((c) => {
      const delivered = customerFill(arm, c.id, week);
      return { id: c.id, key: !!c.key, delivered, late: delivered < LATE, orderingMore: !!c.key && surge };
    }),
  };
}

export const STATUS_WORDS: Record<SupplierStatus, string> = {
  stopped: "Stopped",
  backup: "Backup in use",
  booked: "Backup booked",
  warned: "Warning",
  running: "Running",
};
