// The persona lens (ai-agents.md section 30.3-3).
//
// A persona is a LENS over one procedure, declared in data: a default
// headline KPI, a default goal and three opening questions - and nothing
// else. It holds no number, no tool and no rule, so two personas asked the
// same question read the same runs and reach the same recommendation; only
// which KPI leads and how the first line is worded may differ (section 30.5,
// suite P).
//
// ONE definition, read by the server (project-ai-chat/agents.ts, the decision
// procedure) and by the chat surfaces (src/lib/chat/agents.ts, the starter
// text). Pure data: no Deno API, no React and no import, so both sides read
// this file.

/** The five entries of the persona picker. */
export type PersonaId =
  | "risk-analyst"
  | "simulation-modeler"
  | "inventory-strategist"
  | "logistics-planner"
  | "general";

export interface PersonaLens {
  /** The KPI a decision answer leads with when the question names none. A
   * key of the KPI vocabulary (project-ai-chat/skills/vocabulary.ts) - the
   * language suite fails if it is not one. */
  kpi: string;
  /** The goal applied when the question states none: the cheapest strategy
   * that measurably helps (the default of the decision rule, section 30.3-2).
   * One value today; a field so that a second one is a data change. */
  goal: "cheapest";
  /** Three questions offered on an empty thread. Each is one a skill claims
   * or a tool on the persona's surface answers (suite P-2) - never a promise
   * the product does not keep. */
  openers: readonly [string, string, string];
}

/** The decision question the owner asked for, in the owner's shape. It names
 * no supplier, so it works on any project that has a critical-node analysis,
 * and says what is missing on one that has not. */
const DECISION_OPENER = "What happens if my most critical supplier is down for 4 weeks, and what should we do?";

export const PERSONA_LENS: Record<PersonaId, PersonaLens> = {
  "risk-analyst": {
    kpi: "fill_rate",
    goal: "cheapest",
    // Section 31: the walk starts from the picture of the network. Its card
    // offers the budget question, which needs a stored stress test and so is
    // not an opener itself.
    openers: [
      DECISION_OPENER,
      "What does my supply chain network look like?",
      "What did the stress test show?",
    ],
  },
  "simulation-modeler": {
    kpi: "fill_rate",
    goal: "cheapest",
    openers: [
      "What can you do?",
      "Is the model ready to run?",
      "What if my most critical supplier is down for 4 weeks from week 22?",
    ],
  },
  "inventory-strategist": {
    // Service level leads (section 30.3-3). A run row that carries no
    // service-level figure is read through the vocabulary's named
    // substitution, and the answer says so.
    kpi: "service_level",
    goal: "cheapest",
    openers: [
      "What if my most critical supplier is down for 8 weeks, and what should we do?",
      "What data is missing?",
      "How do I set safety stock in the model?",
    ],
  },
  "logistics-planner": {
    kpi: "max_backlog",
    goal: "cheapest",
    openers: [
      "What if my most critical supplier is down for 2 weeks, and what should we do?",
      "Where does our procurement spend go?",
      "Which nodes are the most central in the network?",
    ],
  },
  general: {
    kpi: "fill_rate",
    goal: "cheapest",
    openers: [
      "What can you do?",
      "Who are our suppliers?",
      "Is the model ready to run?",
    ],
  },
};

/** The lens of a persona id; an unknown or missing id reads the General
 * Assistant's, exactly as the server resolves an unknown persona. */
export function personaLensOf(id: string | null | undefined): PersonaLens {
  return (id && Object.prototype.hasOwnProperty.call(PERSONA_LENS, id))
    ? PERSONA_LENS[id as PersonaId]
    : PERSONA_LENS.general;
}
