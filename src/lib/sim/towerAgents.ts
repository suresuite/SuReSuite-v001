// The agent team as the Control Tower shows it: one icon, one job, the rules in
// plain words and the settings that govern them
// (docs/design/control-tower-use-cases.md §6). The settings are the engine's own
// (`coordination.ts`); nothing here invents a parameter.

import { RESOLVED_SETTINGS, settingMeaning, type ResolvedSetting } from "@/lib/sim/coordination";
import { agentLabel } from "@/lib/sim/decisionTrace";

export type AgentIcon = "compass" | "shield" | "network" | "cart" | "factory" | "handshake" | "coins" | "truck" | "building";

export interface TowerAgent {
  id: string;
  icon: AgentIcon;
  /** What the agent is for, in three words. */
  job: string;
  /** What it does, each sentence one rule. */
  rules: string[];
  /** Keys of the coordination settings this agent owns. */
  settings: string[];
  /** True where the product lets this agent reason with an LLM (agentKinds.ts). */
  judgement: boolean;
}

export const TOWER_AGENTS: TowerAgent[] = [
  { id: "orchestrator", icon: "compass", job: "Forms the plan", judgement: true,
    rules: ["Asks every agent for its view each planning week.", "Tests candidate plans in the simulator and keeps the best.", "Sends the plan for approval, then puts it in force."],
    settings: ["cycle_weeks", "plan_latency_weeks", "rehearsal", "rehearsal_horizon_weeks"] },
  { id: "risk", icon: "shield", job: "Watches for trouble", judgement: true,
    rules: ["Judges each warning: how likely, how long.", "Raises an alert only above a set chance.", "Re-estimates every week from the supplier\u2019s reports."],
    settings: ["risk_sensing", "alert_threshold", "eta_calibration", "eta_prior_inflation"] },
  { id: "network_analyst", icon: "network", job: "Knows the network", judgement: false,
    rules: ["Ranks parts and suppliers by what their failure would cost.", "Traces a warning from an upstream firm to our own suppliers."],
    settings: ["prep_ranking"] },
  { id: "procurement", icon: "cart", job: "Buys the parts", judgement: false,
    rules: ["Asks for safety stock and backup capacity for the weakest parts.", "Bids for spare capacity when a supplier stops, up to a price limit.", "Gives a request up after a set number of rounds."],
    settings: ["prep_buffer_weeks", "prep_reserve_share", "negotiation", "max_bid_pct", "max_rounds", "safety_weeks"] },
  { id: "production", icon: "factory", job: "Runs the factory", judgement: false,
    rules: ["Sets which product is built first when parts are short.", "Asks for overtime when the extra sales pay for it."],
    settings: ["overtime", "overtime_factor", "overtime_premium_pct", "kit_allocation"] },
  { id: "sales", icon: "handshake", job: "Talks to customers", judgement: false,
    rules: ["Asks customers to take part of an order later when supply is short.", "Asks key customers last, and to confirm their orders early."],
    settings: ["pushout", "pushout_weeks", "pushout_discount_pct", "early_confirmation", "confirmation_horizon_weeks"] },
  { id: "finance", icon: "coins", job: "Guards the budget", judgement: false,
    rules: ["Funds preparation in ranked order until the budget is spent.", "Approves a spend only where the margin it protects is higher.", "Refuses anything beyond the weekly limit."],
    settings: ["prep_budget", "weekly_budget", "reserve_fee_pct"] },
];

export function towerAgent(id: string): TowerAgent | null {
  return TOWER_AGENTS.find((a) => a.id === id) ?? null;
}

/** Icon and job of any party of a picture: one of ours, a supplier or a customer. */
export function partyFace(id: string): { label: string; icon: AgentIcon; job: string; ours: boolean } {
  const a = towerAgent(id);
  if (a) return { label: agentLabel(id).replace(/ (manager|agent)$/, ""), icon: a.icon, job: a.job, ours: true };
  const customer = id.startsWith("customer:");
  return { label: agentLabel(id), icon: customer ? "building" : "truck", job: customer ? "Customer" : "Supplier", ours: false };
}

export interface AgentSetting { def: ResolvedSetting; value: unknown; words: string }

/** An agent's settings with the value a run uses: the one given, else the engine's default. */
export function agentSettings(agent: TowerAgent, given: Record<string, unknown> = {}): AgentSetting[] {
  return agent.settings.flatMap((key) => {
    const def = RESOLVED_SETTINGS.find((s) => s.key === key);
    if (!def) return [];
    const value = Object.prototype.hasOwnProperty.call(given, key) ? given[key] : def.default;
    const words = settingMeaning(key, value)
      ?? (typeof value === "boolean" ? (value ? "On" : "Off") : value === null || value === undefined ? "No limit" : String(value));
    return [{ def, value, words }];
  });
}

/**
 * One colour per agent, from the app's layer palette (Project Intelligence's
 * `LAYER` in piUi.tsx), used as a 12 % tint behind the icon and nowhere else.
 */
export const AGENT_TONE: Record<string, string> = {
  orchestrator: "#111111", risk: "#BF2330", network_analyst: "#14b8c4", procurement: "#e0930b",
  production: "#7c3aed", sales: "#0f8a94", finance: "#9a6206",
};
export const agentTone = (id: string): string => AGENT_TONE[id] ?? "#111111";
