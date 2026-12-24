// The planning agents as ONE arm of a comparison (ai-agents.md section 31):
// the same disruption, answered by the coordinating agents (P-X.2) instead of
// a recovery playbook.
//
// An arm is `recovery_overrides`, and the agents live in one entry of it:
// `coordination` (project_map.py `_map_coordination`; the Lab and the Control
// Tower write the same entry). This module builds that entry and nothing else:
// it reads no database and decides nothing.
//
// The entry starts from the project's own agent settings when a scenario holds
// them, else from the Control Tower preset below - a mirror of
// `CONTROL_TOWER_PRESET` in src/lib/sim/coordination.ts, held equal by
// src/lib/sim/__tests__/planningAgentsMirror.test.ts.

export const PLANNING_AGENTS_LABEL = "Planning agents";

export const PLANNING_AGENTS_PRESET: Readonly<Record<string, unknown>> = {
  managers: true,
  prep_ranking: "nexus",
  overtime: true,
  pushout: true,
  pullin: true,
  early_confirmation: true,
  rehearsal: true,
};

/** What a scenario's entry says about ITS OWN events: a warning about a named
 * stop, a demand step it expects. A comparison runs another event, so these
 * are never carried into it. */
const EVENT_KEYS = ["risk_signals", "demand_signals"] as const;

/** A question that asks for the agents as a response. Conservative: the word
 * "agent" with planning, AI or multi in front, or the Control Tower by name. */
export const AGENTS_WORDS =
  /\b(?:planning|coordinating|ai|multi)[-\s]?agents?\b|\bmulti[-\s]?agent\b|\bagentic\b|\bcontrol\s+tower\b|\bthe\s+agents\b/i;

const MONEY =
  /(?:€|eur\s*|euros?\s*)\s*(\d[\d.,]*|[.,]\d+)\s*(k|m|mil|mio|million|thousand)?\b|(?:^|[^\w.,])(\d[\d.,]*|[.,]\d+)\s*(k|m|mil|mio|million|thousand)?\s*(?:€|eur\b|euros?\b)/i;

/** An amount of money in the text, in whole currency units: "€5,000",
 * "5000 eur", "0.5 mil eur", "€20k". null when none is stated. A separator
 * followed by exactly three digits is a thousands separator; any other is the
 * decimal point. */
export function statedMoney(text: string): number | null {
  const m = MONEY.exec(text);
  if (!m) return null;
  const digits = (m[1] ?? m[3] ?? "").replace(/[.,]$/, "");
  const scale = (m[2] ?? m[4] ?? "").toLowerCase();
  const plain = digits.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const n = Number(plain);
  if (!Number.isFinite(n) || n < 0) return null;
  const k = scale === "k" || scale === "thousand" ? 1e3 : scale ? 1e6 : 1;
  return Math.round(n * k);
}

export interface AgentsEntry {
  /** `recovery_overrides` of the arm. */
  overrides: { coordination: Record<string, unknown> };
  /** The preparation budget the arm runs with; null when none is set. */
  budget: number | null;
  /** Where the settings came from, in words for the answer's assumptions. */
  basis: string;
}

/** The agents arm. `saved` is the project's own `coordination` entry (a
 * scenario's), or null; `budget` is the amount the question states, or null.
 * Applying it to its own result changes nothing, so a study and its resume
 * build the same arm. */
export function planningAgentsEntry(saved: Record<string, unknown> | null, budget: number | null): AgentsEntry {
  const from = saved && saved.enabled === true ? saved : null;
  const coordination: Record<string, unknown> = { ...(from ?? PLANNING_AGENTS_PRESET), enabled: true };
  for (const k of EVENT_KEYS) delete coordination[k];
  if (budget !== null) coordination.prep_budget = budget;
  const set = Number(coordination.prep_budget);
  const used = Number.isFinite(set) && set > 0 ? set : null;
  return {
    overrides: { coordination },
    budget: used,
    basis: (from ? "The planning agents run with this project's saved agent settings" : "The planning agents run with the Control Tower's standard settings (the project has saved none)") +
      (used !== null ? ` and a preparation budget of €${used.toLocaleString("en-US")}` : " and no preparation budget") +
      "; they get no advance warning of the event.",
  };
}

/** The newest scenario's enabled `coordination` entry, or null. */
export function savedAgentSettings(
  scenarios: ReadonlyArray<{ recovery_overrides?: Record<string, unknown>; created_at?: unknown }>,
): Record<string, unknown> | null {
  const rows = scenarios
    .map((s) => ({ c: (s.recovery_overrides ?? {}).coordination, at: String(s.created_at ?? "") }))
    .filter((r) => r.c && typeof r.c === "object" && (r.c as Record<string, unknown>).enabled === true)
    .sort((a, b) => b.at.localeCompare(a.at));
  return rows.length ? (rows[0].c as Record<string, unknown>) : null;
}
