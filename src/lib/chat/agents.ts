import { ShieldAlert, FlaskConical, Package, Truck, MessageSquare, type LucideIcon } from "lucide-react";
import { PERSONA_LENS, type PersonaId } from "../../../supabase/functions/_shared/personaLens";

/**
 * Chat PERSONAS — the five entries in the picker.
 *
 * These are not the routed agents. A persona is a system-prompt preamble and
 * nothing else: all five share one tool surface, one model and one prompt
 * body, and the only behavioural difference is a sentence like "Prefer the
 * risk and criticality tools first" (see the server mirror,
 * supabase/functions/project-ai-chat/agents.ts).
 *
 * The specialist agents — data-steward, policy-configurator, vv-analyst,
 * experiment-designer, report-builder, cost-estimator, network-cartographer,
 * disruption-sentinel — each have their own prompt, least-privilege tool
 * subset and proposal artifact, and are selected by the §6 router from what
 * the user asks, never from this picker. Nothing here maps onto them.
 *
 * The opening questions are NOT written here. A persona is a lens over one
 * procedure (ai-agents.md §30.3-3): its three openers live in the one table
 * the server also reads (supabase/functions/_shared/personaLens.ts), where a
 * test holds each to "a skill claims it or a tool on the surface answers
 * it". `starter` is the first of them.
 */
export interface AgentSpec {
  id: string;
  name: string;
  blurb: string;
  icon: LucideIcon;
  color: string; // tailwind text color
  starter?: string;
  /** The persona's opening questions, from its lens. */
  openers?: readonly string[];
  requiresProject?: boolean;
}

/** What this file authors for a persona. The id is typed against the lens
 * table, so a persona with no lens does not compile. */
type PersonaEntry = Omit<AgentSpec, "starter" | "openers"> & { id: PersonaId };

const PERSONAS: PersonaEntry[] = [
  {
    id: "risk-analyst",
    name: "Risk Analyst",
    blurb: "Supplier & network risk, single-source exposure, criticality.",
    icon: ShieldAlert,
    color: "text-rose-500",
    requiresProject: true,
  },
  {
    id: "simulation-modeler",
    name: "Simulation Modeler",
    blurb: "What-ifs, mitigation studies, sensitivity sweeps, results, readiness and setup — ask \"what can you do?\"",
    icon: FlaskConical,
    color: "text-violet-500",
    requiresProject: true,
  },
  {
    id: "inventory-strategist",
    name: "Inventory Strategist",
    blurb: "Safety stock, MOQ, service level, and working capital trade-offs.",
    icon: Package,
    color: "text-amber-500",
    requiresProject: true,
  },
  {
    id: "logistics-planner",
    name: "Logistics Planner",
    blurb: "Lead times, routing, in-transit inventory, expediting.",
    icon: Truck,
    color: "text-sky-500",
    requiresProject: true,
  },
  {
    id: "general",
    name: "General Assistant",
    blurb: "Open-ended supply-chain conversation. No project required.",
    icon: MessageSquare,
    color: "text-emerald-500",
    requiresProject: false,
  },
];

export const AGENTS: AgentSpec[] = PERSONAS.map((persona) => ({
  ...persona,
  starter: PERSONA_LENS[persona.id].openers[0],
  openers: PERSONA_LENS[persona.id].openers,
}));

export const DEFAULT_AGENT_ID = "general";

export function getAgent(id: string | null | undefined): AgentSpec {
  return AGENTS.find((a) => a.id === id) ?? AGENTS[AGENTS.length - 1];
}
