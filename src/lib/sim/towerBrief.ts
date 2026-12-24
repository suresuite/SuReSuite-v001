// The Control Tower page's three decisions (docs/design/control-tower-page.md,
// questions 2 to 4): the key customer, the preparation budget, and which steps
// the agents may take. They are the Lab's own settings under fewer names: this
// module reads and writes `recovery_overrides.coordination` only through
// `coordination.ts`, so the page and the Lab's panel cannot store two shapes.

import {
  RESOLVED_SETTINGS, changedSettings, readCoordination, settingValue, withSetting,
  type CoordinationConfig, type ResolvedSetting,
} from "@/lib/sim/coordination";

export type BriefAct = "prepare" | "sense" | "respond" | "recover" | "rehearse";

export const BRIEF_ACTS: { id: BriefAct; label: string }[] = [
  { id: "prepare", label: "Prepare" },
  { id: "sense", label: "Sense" },
  { id: "respond", label: "Respond" },
  { id: "recover", label: "Recover" },
  { id: "rehearse", label: "Test first" },
];

/** The Lab settings each step stands for, with the value that means "on" and "off". */
const ACT_SETTINGS: Record<BriefAct, { key: string; on: unknown; off: unknown }[]> = {
  prepare: [{ key: "prep_ranking", on: "nexus", off: "none" }],
  sense: [
    { key: "risk_sensing", on: true, off: false },
    { key: "eta_calibration", on: true, off: false },
    { key: "early_confirmation", on: true, off: false },
  ],
  respond: [
    { key: "negotiation", on: true, off: false },
    { key: "expediting", on: true, off: false },
    { key: "overtime", on: true, off: false },
  ],
  recover: [
    { key: "pushout", on: true, off: false },
    { key: "pullin", on: true, off: false },
  ],
  rehearse: [{ key: "rehearsal", on: true, off: false }],
};

const setting = (key: string): ResolvedSetting => {
  const s = RESOLVED_SETTINGS.find((x) => x.key === key);
  if (!s) throw new Error(`coordination.ts has no setting ${key}`);
  return s;
};

export interface Brief {
  keyCustomers: string[];
  /** Money to spend before any trouble; 0 = none. */
  prepBudget: number;
  acts: Record<BriefAct, boolean>;
}

export type Situation = "supplier" | "customer" | "ready";

/** What is happening, in three words, and the steps that situation starts with. */
export const SITUATIONS: { id: Situation; label: string; acts: BriefAct[] }[] = [
  { id: "supplier", label: "Supplier disruption", acts: ["prepare", "sense", "respond", "recover", "rehearse"] },
  { id: "customer", label: "Customer wants more", acts: ["sense", "respond", "recover", "rehearse"] },
  { id: "ready", label: "Get ready early", acts: ["prepare", "sense", "rehearse"] },
];

export function actsFor(s: Situation): Record<BriefAct, boolean> {
  const on = SITUATIONS.find((x) => x.id === s)!.acts;
  return Object.fromEntries(BRIEF_ACTS.map((a) => [a.id, on.includes(a.id)])) as Record<BriefAct, boolean>;
}

/** The three decisions as a scenario stores them today. */
export function readBrief(overrides: Record<string, unknown> | null | undefined): Brief {
  const cfg = readCoordination((overrides ?? {}).coordination);
  const acts = Object.fromEntries(BRIEF_ACTS.map((a) => [
    a.id, cfg.enabled && ACT_SETTINGS[a.id].every((x) => settingValue(cfg, setting(x.key)) === x.on),
  ])) as Record<BriefAct, boolean>;
  const budget = Number(settingValue(cfg, setting("prep_budget")));
  return {
    keyCustomers: Array.isArray(cfg.key_customers) ? (cfg.key_customers as unknown[]).map(String) : [],
    prepBudget: Number.isFinite(budget) ? budget : 0,
    acts,
  };
}

/** The coordination entry with the three decisions applied; every other setting is kept. */
export function briefCoordination(current: unknown, brief: Brief): CoordinationConfig {
  let cfg: CoordinationConfig = { ...readCoordination(current) };
  const any = BRIEF_ACTS.some((a) => brief.acts[a.id]);
  cfg.enabled = any;
  for (const a of BRIEF_ACTS) {
    for (const x of ACT_SETTINGS[a.id]) cfg = withSetting(cfg, setting(x.key), brief.acts[a.id] ? x.on : x.off);
  }
  // Department managers speak for the steps; they are on whenever a step is.
  cfg = withSetting(cfg, setting("managers"), any);
  cfg = withSetting(cfg, setting("prep_budget"), brief.acts.prepare ? Math.max(0, brief.prepBudget) : 0);
  if (brief.keyCustomers.length) cfg.key_customers = [...brief.keyCustomers];
  else delete cfg.key_customers;
  return cfg;
}

/** A scenario's `recovery_overrides` with the three decisions applied. */
export function applyBrief(overrides: Record<string, unknown> | null | undefined, brief: Brief): Record<string, unknown> {
  const o = overrides ?? {};
  const coordination = briefCoordination(o.coordination, brief);
  return { ...o, ...(coordination.enabled ? { enabled: true } : {}), coordination };
}

/** How many settings the scenario changed beyond the three decisions: what "Fine-tune" holds. */
export function fineTuned(overrides: Record<string, unknown> | null | undefined): number {
  const mine = new Set<string>(["prep_budget", "managers", ...BRIEF_ACTS.flatMap((a) => ACT_SETTINGS[a.id].map((x) => x.key))]);
  return changedSettings(readCoordination((overrides ?? {}).coordination)).filter((k) => !mine.has(k)).length;
}

/** Customers, the one that orders most first (ties by name): the key customer's prefill. */
export function customersBySize(outbound: ReadonlyArray<Record<string, unknown>>): string[] {
  const total: Record<string, number> = {};
  for (const r of outbound) {
    const c = String(r.customer_id ?? "").trim();
    if (!c) continue;
    const v = Number(r.volume);
    total[c] = (total[c] ?? 0) + (Number.isFinite(v) ? v : 0);
  }
  return Object.keys(total).sort((a, b) => total[b] - total[a] || a.localeCompare(b));
}

export type CompanyState =
  | { kind: "signed-out" } | { kind: "no-project" } | { kind: "loading" }
  | { kind: "no-scenario" } | { kind: "no-customers" } | { kind: "ready" };

/** Which screen "Your company" shows, decided in one place so each has a test. */
export function companyState(x: {
  signedIn: boolean; projectId: string | null; loading: boolean; scenarios: number; customers: number;
}): CompanyState {
  if (!x.signedIn) return { kind: "signed-out" };
  if (!x.projectId) return { kind: "no-project" };
  if (x.loading) return { kind: "loading" };
  if (x.scenarios === 0) return { kind: "no-scenario" };
  if (x.customers === 0) return { kind: "no-customers" };
  return { kind: "ready" };
}
