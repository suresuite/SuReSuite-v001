// The demonstration's numbers, read from the study (docs/demo/plan.md, WP D1).
//
// `docs/research/control-tower.json` is written by
// `scsim/scripts/study_control_tower.py` from the same arrays as the published
// page, and `--check` fails when it drifts. This module is the ONE place the
// story screen, the video recorder and the paper's figures read it: nothing
// here retypes a number, and `demoStory.test.ts` holds the storyline to it.

import raw from "../../../docs/research/control-tower.json";
import { formatMoney } from "@/lib/sim/money";

export interface Stat { mean: number; half_width: number }
export interface Delta extends Stat { identical: boolean; significant: boolean }

export type ArmKey = "static" | "central" | "agents_v1" | "prepare" | "internal" | "revenue" | "tower";

export interface Weekly { fill: number[]; key_fill: number[]; backlog_units: number[] }

export interface LadderArm {
  key: ArmKey;
  label: string;
  fill: Stat;
  key_fill: Stat | null;
  key_fill_observed: Stat;
  lost_sales: Stat;
  cost_of_resilience: Stat;
  net_revenue: Stat;
  d_fill: Delta | null;
  d_net_revenue: Delta | null;
  activity: {
    reserved_units_drawn: number; overtime_units: number; pushed_out_units: number;
    pulled_in_units: number; confirmed_early_units: number; rehearsals: number; plans_switched: number;
  } | null;
  weekly: Weekly;
}

export interface Study {
  generated_by: string;
  engine_version: string;
  seed: number;
  replications: number;
  horizon_weeks: number;
  measured_weeks: { from: number; to: number };
  preparedness_budget: number;
  events: {
    supply_warning: { week: number; upstream: string; supplier: string };
    demand_forecast: { week: number; customer: string; product: string; weeks_ahead: number };
    outage: { supplier: string; from_week: number; to_week: number; weeks: number };
    rival: { supplier: string; units_per_week: number; from_week: number; to_week: number };
    surge: { customer: string; product: string; from_week: number; to_week: number; factor: number };
  };
  network: {
    suppliers: { id: string; capacity_per_week: number }[];
    materials: { id: string; cost: number }[];
    products: { id: string; unit_price: number; demand_per_week: number; demand_cv: number; capacity_per_week: number }[];
    bom: { product: string; material: string; rate: number }[];
    supply: { supplier: string; material: string; cost: number; lead_time_weeks: number }[];
    customers: { id: string; key: boolean }[];
    sales: { customer: string; product: string; share: number }[];
  };
  /** The project the study runs on, and what each of its ids is called. */
  project: string;
  names: Record<string, { name: string; short: string }>;
  supplier_a_capacity: number[];
  nexus: { rank: number; target: string; kind: string; average_loss: number }[];
  ladder: LadderArm[];
  end_to_end: Record<"vs_static" | "vs_agents_v1", { fill: Delta; net_revenue: Delta; lost_sales: Delta }>;
  budgets: {
    budget: number;
    nexus: { fill: Stat; lost_sales: Stat };
    volume: { fill: Stat; lost_sales: Stat };
    d_fill: Delta;
    d_net_revenue: Delta;
  }[];
  worlds: {
    key: string;
    description: string;
    fill: { static: Stat; v1_agents: Stat; control_tower: Stat };
    net_revenue: { v1_agents: Stat; control_tower: Stat };
    d_net_revenue: Delta;
  }[];
  limits: string[];
}

export const study = raw as unknown as Study;

/** What an id of the study's project is called in a sentence: "Kestrel" for S-MCU. An unknown id stays as it is. */
export function firm(id: string): string {
  return study.names[id]?.short ?? id;
}
const IDS = Object.keys(study.names).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const NAMED = new RegExp(`(?:(?:Supplier|Customer|[Pp]art|[Pp]roduct|[Mm]aterial) )?(?<![A-Za-z0-9-])(${IDS.join("|")})(?![A-Za-z0-9-])`, "g");
/** A sentence with every id of the project replaced by its name: "Supplier S-MCU is down" becomes "Kestrel is down". */
export function named(text: string): string {
  return text.replace(NAMED, (_m, id: string) => firm(id));
}

const byKey = new Map(study.ladder.map((a) => [a.key, a]));
export function arm(key: ArmKey): LadderArm {
  const a = byKey.get(key);
  if (!a) throw new Error(`demoStory: the study has no arm "${key}"`);
  return a;
}
export function world(key: string) {
  const w = study.worlds.find((x) => x.key === key);
  if (!w) throw new Error(`demoStory: the study has no world "${key}"`);
  return w;
}
export function budget(eur: number) {
  const b = study.budgets.find((x) => x.budget === eur);
  if (!b) throw new Error(`demoStory: the study has no budget ${eur}`);
  return b;
}

// ── words for the arms (the study's labels are a researcher's) ───────────────

export const ARM_WORDS: Record<ArmKey, { name: string; adds: string }> = {
  static: { name: "The usual plan", adds: "Nobody changes the plan when trouble comes." },
  central: { name: "One central planner", adds: "One planner re-plans every week, with no early warning." },
  agents_v1: { name: "Earlier agents", adds: "Department agents hear the warning and bargain with suppliers." },
  prepare: { name: "+ Prepare", adds: "A small budget protects what the stress test ranks first." },
  internal: { name: "+ Overtime", adds: "Production adds overtime when it pays." },
  revenue: { name: "+ Move orders with customers", adds: "Sales moves orders later or earlier, and the key customer confirms early." },
  tower: { name: "+ Test before acting", adds: "Every weekly plan is tried in the simulator first." },
};

// ── formatting: one place, so a number reads the same on every surface ───────

/** `73.7 %` — a share with one decimal, as the storyline writes it. */
export function pct(x: number): string {
  return `${(x * 100).toFixed(1)} %`;
}
/** `+26` — a difference between two shares, in whole points. */
export function points(x: number): string {
  const p = Math.round(x * 100);
  return `${p > 0 ? "+" : ""}${p}`;
}
/** `+4.3` — a difference between two shares, in points with one decimal. */
export function points1(x: number): string {
  const p = x * 100;
  return `${p > 0 ? "+" : p < 0 ? "\u2212" : ""}${Math.abs(p).toFixed(1)}`;
}
/** `99.97 %` — a share with two decimals, where one would round a near-miss up to 100. */
export function pct2(x: number): string {
  return `${(x * 100).toFixed(2)} %`;
}
/** `±0.04` — the 95 % half-width of a share, in points with two decimals. */
export function plusMinusPoints(x: number): string {
  return `\u00b1${(x * 100).toFixed(2)}`;
}
/** `33 %` — a share the storyline quotes in whole per cent. */
export function wholePct(x: number): string {
  return `${Math.round(x * 100)} %`;
}
/** "about 5" — a per-run average the storyline quotes as a whole count. */
export function about(x: number): number {
  return Math.round(x);
}
export const money = formatMoney;
/** `+€83,813` / `−€22,955`. */
export function signedMoney(x: number): string {
  return `${x > 0 ? "+" : x < 0 ? "\u2212" : ""}${formatMoney(Math.abs(x))}`;
}
/** `±€1,436`. */
export function plusMinusMoney(x: number): string {
  return `\u00b1${formatMoney(x)}`;
}

// ── the headline, derived once ───────────────────────────────────────────────

const usual = arm("static");
const tower = arm("tower");
const earlier = arm("agents_v1");

export const headline = {
  usual: {
    fill: usual.fill.mean,
    keyFill: usual.key_fill_observed.mean,
    lostSales: usual.lost_sales.mean,
    netRevenue: usual.net_revenue.mean,
  },
  tower: {
    fill: tower.fill.mean,
    keyFill: tower.key_fill!.mean,
    lostSales: tower.lost_sales.mean,
    netRevenue: tower.net_revenue.mean,
  },
  /** Net revenue gained over the usual plan, after every cost. */
  gain: study.end_to_end.vs_static.net_revenue,
  /** The same gain as a share of the usual plan's net revenue. */
  gainShare: study.end_to_end.vs_static.net_revenue.mean / usual.net_revenue.mean,
  /** Orders filled gained over the usual plan. */
  fillGain: study.end_to_end.vs_static.fill,
  /** Lost sales cut against the earlier agents. */
  lostSalesVsEarlier: study.end_to_end.vs_agents_v1.lost_sales,
  earlier: { fill: earlier.fill.mean, netRevenue: earlier.net_revenue.mean },
} as const;

/** Where every figure comes from, said on every view (T3/T4). */
export function provenanceLine(): string {
  const m = study.measured_weeks;
  return `Engine ${study.engine_version}, seed ${study.seed}, ${study.replications} paired runs per plan, `
    + `weeks ${m.from}\u2013${m.to} measured.`;
}
/** "80 %" — how much more the key customer orders during its surge. */
export const SURGE_MORE = wholePct(study.events.surge.factor - 1);
/** "33 %" — the gain as a share of the usual plan's net revenue. */
export const GAIN_SHARE = wholePct(headline.gainShare);
export const HONEST_LIMIT =
  "A small invented network. It shows how the agents work, not how much a real company saves.";
