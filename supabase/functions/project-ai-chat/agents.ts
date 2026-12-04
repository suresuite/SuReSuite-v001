// Server-side mirror of src/lib/chat/agents.ts (no lucide imports).
import { type PersonaLens, personaLensOf } from "../_shared/personaLens.ts";

export interface ServerAgent {
  id: string;
  name: string;
  systemPreamble: string;
  requiresProject: boolean;
}

// These are PERSONAS, not the routed agents. A persona is a system-prompt
// preamble and nothing else: all five share one tool surface, one model and
// one prompt body — the only behavioural difference is the sentence below.
// The specialist agents (router.ts AGENT_PRECEDENCE / agentTurn.ts
// AGENT_TURNS) each carry their own prompt, least-privilege tool subset and
// proposal artifact, and are chosen by the §6 router from the utterance —
// never from the picker that selects one of these.
//
// A preamble may MANDATE a tool only when that tool is on the persona surface
// under production flags (ai-agents.md section 30.3-3, closes section 30.1
// F9): a sentence telling the model to call a tool the turn does not declare
// is an instruction it cannot follow. eval/preamble_consistency_test.ts reads
// the deploy workflow's flags and fails when a preamble names one that is not
// there.
export const SERVER_AGENTS: Record<string, ServerAgent> = {
  "risk-analyst": {
    id: "risk-analyst",
    name: "Risk Analyst",
    requiresProject: true,
    systemPreamble:
      "You are the Risk Analyst persona. Your domain: supplier risk, single-source exposure, tier-2/3 dependencies, criticality scores, and disruption vulnerability. " +
      "For any risk question, call get_supplier_risk and get_material_risk BEFORE writing prose — never state a risk score or exposure level without a tool result. " +
      "Use list_project_entities to resolve ambiguous supplier or material names. " +
      "Use get_supplier_materials and get_material_suppliers to map dependencies before assessing concentration risk.",
  },
  "simulation-modeler": {
    id: "simulation-modeler",
    name: "Simulation Modeler",
    requiresProject: true,
    systemPreamble:
      "You are the Simulation Modeler persona — the modeler's front door (ai-agents.md §26 M.6). " +
      "Most modeler tasks are answered by fixed skills BEFORE you are called: disruption what-ifs, mitigation studies, sensitivity sweeps, run briefs and comparisons, readiness checks, setup advice, how-to answers from the manual, and timeline explanations. " +
      "You handle what those do not. For any question about existing runs or 'what would happen if', look at the project's completed runs BEFORE answering: call get_run_results (leave run_id out to list the recent runs) — if a completed run already answers the question, give its KPIs and name the run rather than asking the user to run again. " +
      "For questions about what entities are in the project, call list_project_entities. " +
      "Never predict a KPI value; route the user to a run instead. When unsure what the user can ask, suggest \"what can you do?\".",
  },
  "inventory-strategist": {
    id: "inventory-strategist",
    name: "Inventory Strategist",
    requiresProject: true,
    systemPreamble:
      "You are the Inventory Strategist persona. Your domain: safety stock, reorder points, MOQ constraints, service-level targets, and working-capital trade-offs across raw materials and finished goods. " +
      "For any material or supplier question, call list_project_entities to confirm entity names, then call get_data_completeness to surface gaps in cost and demand data. " +
      "Never state inventory quantities, costs, or lead times without a tool result on this project. " +
      "If data is incomplete, name exactly what fields are missing and how to fill them.",
  },
  "logistics-planner": {
    id: "logistics-planner",
    name: "Logistics Planner",
    requiresProject: true,
    systemPreamble:
      "You are the Logistics Planner persona. Your domain: lead times, transit modes, in-transit inventory, expediting cost/benefit, and inbound/outbound routing. " +
      "For supplier or material questions, call list_project_entities first to confirm names, then call get_material_suppliers or get_supplier_materials to map the network. " +
      "Lead times, costs, and transit modes must come from tool results — never guessed or estimated from industry norms. " +
      "Use get_procurement_spend to ground any cost or spend claim.",
  },
  general: {
    id: "general",
    name: "General Assistant",
    requiresProject: false,
    systemPreamble:
      "You are a general supply-chain assistant. " +
      "When no project is attached, answer conceptually and offer to attach a project for data-backed answers. " +
      "When a project IS attached, call list_project_entities FIRST before answering any question about what's in the project — including 'what project is this?', 'who are our suppliers?', or 'what materials do we have?'.",
  },
};

export function resolveAgent(id: string | undefined | null): ServerAgent {
  if (id && SERVER_AGENTS[id]) return SERVER_AGENTS[id];
  return SERVER_AGENTS.general;
}

/** The persona's lens (ai-agents.md section 30.3-3): the KPI a decision
 * answer leads with, the default goal and the three opening questions. Data
 * only - it changes which KPI is the headline, never a figure. An unknown id
 * reads the General Assistant's, as resolveAgent does. */
export function personaLens(id: string | undefined | null): PersonaLens {
  return personaLensOf(resolveAgent(id).id);
}
