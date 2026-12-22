// Demand changes for a scenario — the WORLD side of the control tower
// (docs/design/multi-agent-coordination.md §11.3).
//
// A demand shock multiplies what customers order: one product, optionally one
// customer of it, from an absolute engine week for a number of weeks, by a
// factor (1.8 = an 80 % surge, 0.5 = half). It is part of the world, so it
// applies whether or not recovery or the agents are on, and the agents learn of
// it only through a demand SIGNAL, never from the shock itself.
//
// STORED in `recovery_overrides.demand_shocks`: that is the scenario JSON a run
// carries whole (the dispatcher resolves it into the run's envelope, and the
// scenario row is the run spec, so a shock is part of the RunKey). It is not a
// recovery lever and not part of a playbook: `keepWorld`/`withoutWorld` keep it
// on the scenario when a playbook is applied and out of a playbook when one is
// saved. `project_map.py::_map_demand_shocks` is the one reader; the cap and the
// bounds below are its own, exported as `registry.demand_shock`.

import registry from "@/lib/policies/registry.generated.json";

export interface DemandShockRule {
  shock_cap: number;
  start_week_min: number;
  duration_weeks_min: number;
  duration_weeks_max: number;
  factor_min: number;
  factor_max: number;
  stored_at: string;
  weeks: string;
}

export const DEMAND_SHOCK_RULE = (registry as unknown as { demand_shock: DemandShockRule }).demand_shock;

export interface DemandShock {
  product_id: string;
  /** null / absent = every customer of the product. */
  customer_id?: string | null;
  start_week: number;
  duration_weeks: number;
  factor: number;
}

/** Override keys that describe the scenario's world, not its recovery playbook. */
export const WORLD_OVERRIDE_KEYS = ["demand_shocks"] as const;

/** A recovery_overrides object without its world keys — what a playbook holds. */
export function withoutWorld(o: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(o ?? {}) };
  for (const k of WORLD_OVERRIDE_KEYS) delete out[k];
  return out;
}

/** `next` with the world keys of `from` carried over — applying a playbook
 *  replaces the recovery levers, never the scenario's demand. */
export function keepWorld(
  from: Record<string, unknown> | null | undefined,
  next: Record<string, unknown>,
): Record<string, unknown> {
  const out = withoutWorld(next);
  for (const k of WORLD_OVERRIDE_KEYS) {
    if (from && from[k] !== undefined && from[k] !== null) out[k] = from[k];
  }
  return out;
}

export function readShocks(overrides: Record<string, unknown> | null | undefined): DemandShock[] {
  const raw = overrides?.demand_shocks;
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is DemandShock => !!x && typeof x === "object" && "product_id" in x);
}

/** The customer × product rows a project sells — the targets a shock can name. */
export interface DemandRows {
  products: string[];
  customers: string[];
  /** customer → the products it buys. */
  byCustomer: Record<string, string[]>;
  /** product → the customers that buy it. */
  byProduct: Record<string, string[]>;
}

export function demandRows(outbound: ReadonlyArray<Record<string, unknown>>): DemandRows {
  const byCustomer: Record<string, Set<string>> = {};
  const byProduct: Record<string, Set<string>> = {};
  for (const r of outbound) {
    const c = String(r.customer_id ?? "").trim();
    const p = String(r.product_id ?? "").trim();
    if (!p) continue;
    (byProduct[p] ??= new Set());
    if (c) {
      byProduct[p].add(c);
      (byCustomer[c] ??= new Set()).add(p);
    }
  }
  const sorted = (m: Record<string, Set<string>>) =>
    Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].sort()]));
  return {
    products: Object.keys(byProduct).sort(),
    customers: Object.keys(byCustomer).sort(),
    byCustomer: sorted(byCustomer),
    byProduct: sorted(byProduct),
  };
}

/** A new shock: a 50 % surge of `product`, eight weeks long, starting four weeks
 *  into the measured window. */
export function newShock(product: string, warmupWeek: number | null): DemandShock {
  return {
    product_id: product,
    customer_id: null,
    start_week: Math.max(DEMAND_SHOCK_RULE.start_week_min, (warmupWeek ?? 0) + 4),
    duration_weeks: 8,
    factor: 1.5,
  };
}

/** Why the mapper would skip this shock, or null. Mirrors `_map_demand_shocks`. */
export function shockProblem(s: DemandShock, rows: DemandRows): string | null {
  const r = DEMAND_SHOCK_RULE;
  if (!rows.products.includes(s.product_id)) return `no product named ${s.product_id} in this project — skipped`;
  if (s.customer_id && !(rows.byProduct[s.product_id] ?? []).includes(s.customer_id)) {
    return `${s.customer_id} does not buy ${s.product_id} — skipped`;
  }
  if (!Number.isInteger(s.start_week) || s.start_week < r.start_week_min) {
    return `the start must be a whole week of at least ${r.start_week_min}`;
  }
  if (!Number.isInteger(s.duration_weeks) || s.duration_weeks < r.duration_weeks_min
      || s.duration_weeks > r.duration_weeks_max) {
    return `the duration must be ${r.duration_weeks_min}–${r.duration_weeks_max} whole weeks`;
  }
  if (!(s.factor >= r.factor_min && s.factor <= r.factor_max)) {
    return `the factor must be ${r.factor_min}–${r.factor_max}`;
  }
  return null;
}

/** "+80 %" / "−50 %" / "no change". */
export function factorLabel(f: number): string {
  if (Math.abs(f - 1) < 1e-9) return "no change";
  const pct = Math.round((f - 1) * 100);
  return pct > 0 ? `+${pct} %` : `−${Math.abs(pct)} %`;
}

/** "P2 · K · weeks 34–45 · +80 %". */
export function describeShock(s: DemandShock): string {
  const end = s.start_week + s.duration_weeks - 1;
  const win = s.duration_weeks <= 1 ? `week ${s.start_week}` : `weeks ${s.start_week}–${end}`;
  return `${s.product_id} · ${s.customer_id || "every customer"} · ${win} · ${factorLabel(s.factor)}`;
}
