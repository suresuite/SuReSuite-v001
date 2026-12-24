// The agent team as the Control Tower shows it: one icon, one job, the rules in
// plain words and the settings that govern them
// (docs/design/control-tower-use-cases.md §6). The settings are the engine's own
// (`coordination.ts`); nothing here invents a parameter.

import { RESOLVED_SETTINGS, settingMeaning, type ResolvedSetting } from "@/lib/sim/coordination";
import { agentLabel } from "@/lib/sim/decisionTrace";
import { firm } from "@/lib/sim/demoStory";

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
  { id: "orchestrator", icon: "compass", job: "Coordinates the plan", judgement: true,
    rules: ["Asks every agent for its view each planning week.", "Tests alternative plans in the digital shadow and keeps the best.", "Sends the plan for approval, then puts it in force."],
    settings: ["cycle_weeks", "plan_latency_weeks", "rehearsal", "rehearsal_horizon_weeks"] },
  { id: "risk", icon: "shield", job: "Monitors disruption signals", judgement: true,
    rules: ["Assesses each signal: how likely, how long.", "Raises an alert only above a set chance.", "Re-estimates every week from the supplier\u2019s reports."],
    settings: ["risk_sensing", "alert_threshold", "eta_calibration", "eta_prior_inflation"] },
  { id: "network_analyst", icon: "network", job: "Knows the network", judgement: false,
    rules: ["Identifies nexus materials and suppliers by what their disruption would cost.", "Traces a signal from an upstream firm to our own suppliers."],
    settings: ["prep_ranking"] },
  { id: "procurement", icon: "cart", job: "Plans the materials", judgement: false,
    rules: ["Asks for safety stock and spare capacity for the nexus materials.", "Bids for spare capacity when a supplier is disrupted, up to a price limit.", "Gives a request up after a set number of rounds."],
    settings: ["prep_buffer_weeks", "prep_reserve_share", "negotiation", "max_bid_pct", "max_rounds", "safety_weeks"] },
  { id: "production", icon: "factory", job: "Runs the factory", judgement: false,
    rules: ["Sets which product is built first when materials are short.", "Asks for overtime when the extra sales pay for it."],
    settings: ["overtime", "overtime_factor", "overtime_premium_pct", "kit_allocation"] },
  { id: "sales", icon: "handshake", job: "Manages customer orders", judgement: false,
    rules: ["Asks customers to take part of an order later when supply is short.", "Asks key customers last, and to confirm their orders early."],
    settings: ["pushout", "pushout_weeks", "pushout_discount_pct", "early_confirmation", "confirmation_horizon_weeks"] },
  { id: "finance", icon: "coins", job: "Approves the spend", judgement: false,
    rules: ["Funds preparation in ranked order until the budget is spent.", "Approves a spend only where the margin it protects is higher.", "Refuses anything beyond the weekly limit."],
    settings: ["prep_budget", "weekly_budget", "reserve_fee_pct"] },
];

/** The agents' names on the Control Tower, as the AAMAS 2027 paper names them. */
export const TOWER_NAMES: Record<string, string> = {
  orchestrator: "Planning lead", risk: "Risk sensor", network_analyst: "Network analyst", procurement: "Procurement",
  production: "Production", sales: "Fulfillment", finance: "Financial control",
};

export function towerAgent(id: string): TowerAgent | null {
  return TOWER_AGENTS.find((a) => a.id === id) ?? null;
}

/** Icon and job of any party of a picture: one of ours, a supplier or a customer. */
export function partyFace(id: string): { label: string; icon: AgentIcon; job: string; ours: boolean } {
  const a = towerAgent(id);
  if (a) return { label: TOWER_NAMES[id] ?? agentLabel(id), icon: a.icon, job: a.job, ours: true };
  // Two parties of the recorded run that are not one agent: the firm's own order desk, and the key customers as a group.
  if (id === "execution") return { label: "Weekly execution", icon: "cart", job: "Runs the plan (MRP)", ours: false };
  if (id === "customers:key") return { label: "Key customers", icon: "building", job: "Customer", ours: false };
  const customer = id.startsWith("customer:");
  // A firm of the study's project goes by its own name (Kestrel), any other by its id.
  const own = id.includes(":") ? id.slice(id.indexOf(":") + 1) : id;
  return { label: firm(own) !== own ? firm(own) : agentLabel(id), icon: customer ? "building" : "truck", job: customer ? "Customer" : "Supplier", ours: false };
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
