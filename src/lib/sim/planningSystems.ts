// The paper's study, as the app reads it (docs/research/planning-systems.json, built by
// scripts/planning_systems/build.py from the paper's own stored results). Nguyen & Ivanov,
// INCOM 2027: MRP, monthly IBP and a weekly multi-agent system on one supply chain.
// Every figure the page shows about the three planning systems comes from this file.
import raw from "../../../docs/research/planning-systems.json";

export type SystemKey = "MRP" | "IBP" | "MAS";
export const SYSTEM_KEYS: SystemKey[] = ["MRP", "IBP", "MAS"];
export type Weekly = Record<SystemKey, (number | null)[]>;
export interface CycleRow { key: string; label: string; none: number; [duration: string]: number | string }
export interface DisruptionCase { supplier: string; from_week: number; to_week: number; mean: Record<SystemKey, number>; weekly: Weekly }
export interface PaperSupplier { id: string; materials: string; alternative: string; title: string }

export const paper = raw as unknown as {
  paper: { title: string; authors: string; venue: string };
  source: { repository: string; commit: string };
  measure: string;
  design: { data: string; replications: number; warmup_weeks: number; measured_weeks: number; durations: number[]; runs_per_system: number };
  suppliers: PaperSupplier[];
  weeks: number[];
  business_as_usual: { mean: Record<SystemKey, number>; weekly: Weekly; smoothing_weeks: number };
  cycles: CycleRow[];
  disruptions: DisruptionCase[];
  disruption_smoothing_weeks: number;
  limits: string[];
};

/** A share as the paper prints it: one decimal. */
export const pct1 = (v: number) => `${(v * 100).toFixed(1)} %`;
/** A difference of two shares, in points. */
export const points = (a: number, b: number) => `${((a - b) * 100).toFixed(1)} points`;

/** The paper's Table 2 columns: no disruption, then each duration in weeks. */
export const CYCLE_COLUMNS: string[] = ["none", ...paper.design.durations.map(String)];
export const cycleRow = (key: string) => paper.cycles.find((c) => c.key === key)!;

/** How far the weekly system is ahead of monthly IBP, per column of Table 2. */
export function gainOverIbp(): { column: string; points: number }[] {
  const mas = cycleRow("mas_weekly"), ibp = cycleRow("ibp_monthly");
  return CYCLE_COLUMNS.map((c) => ({ column: c, points: (Number(mas[c]) - Number(ibp[c])) * 100 }));
}

/** The paper's two planning processes, step by step (its Fig. 1). */
export const IBP_STEPS = [
  { when: "Week t", what: "Demand review" }, { when: "Week t + 1", what: "Supply review" },
  { when: "Week t + 2", what: "Reconciliation" }, { when: "Week t + 3", what: "Executive review" },
  { when: "Week t + 4", what: "Plan effective", note: "for weeks t + 4 to t + 7" },
];
export const MAS_STEPS = [
  { when: "Week t", what: "Joint planning", note: "Orchestrator, Supply and Fulfillment agents" },
  { when: "Week t + 1", what: "Plan effective", note: "for week t + 1" },
];

/** One planning week of the multi-agent system, in the paper's message order (its Fig. 2). */
export const WEEKLY_LOOP = [
  { n: 1, from: "Weekly execution", to: "All agents", what: "Data", note: "stock, orders, supplier reports" },
  { n: 2, from: "Fulfillment agent", to: "Orchestrator agent", what: "Orders at risk", note: "with priorities" },
  { n: 3, from: "Orchestrator agent", to: "Supply agent", what: "Priorities", note: "what to protect first" },
  { n: 4, from: "Supply agent", to: "Orchestrator agent", what: "Proposal", note: "alternative supplier, expedite, extra stock" },
  { n: 5, from: "Orchestrator agent", to: "Approval", what: "Approval", note: "extra cost only where the margin protected is higher" },
];
export const MAX_ROUNDS = 3;
