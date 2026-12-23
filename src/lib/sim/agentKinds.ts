// Two kinds of agents: think slow, act fast (docs/demo/storyline.md §5b).
//
// An agent reasons with an LLM where the input is messy or the choice is a
// judgement, made rarely; it follows fixed rules where the work is arithmetic,
// repeated every week. This is the ONE place the screens and the video's badge
// read that split from; `agentKinds.test.ts` holds it to the storyline's table.
//
// A label describes the agent's design. It never turns a message into an LLM's:
// every message of a recorded run is rule-based unless it is a `Judgement`
// (demoJudgements.ts), which carries its own recording.

export type AgentKind = "judgement" | "rules";

/** The words shown beside an agent's name, on screen and in the video. */
export const KIND_WORDS: Record<AgentKind, string> = {
  judgement: "reasons with an LLM",
  rules: "follows fixed rules",
};

export interface AgentKindRow { agents: string; kind: AgentKind; when: string; why: string }

export const AGENT_KINDS: AgentKindRow[] = [
  { agents: "Risk agent", kind: "judgement", when: "when a warning arrives",
    why: "Reads an unclear warning and judges how serious, how likely and how long." },
  { agents: "Orchestrator agent", kind: "judgement", when: "at a few moments",
    why: "Sets the strategy when the situation changes, from a fixed menu of settings. Never a quantity." },
  { agents: "Escalation to the director", kind: "judgement", when: "when the rules conflict",
    why: "Writes a recommendation with options for a person to decide." },
  { agents: "Procurement, production, logistics, sales", kind: "rules", when: "every week",
    why: "Weekly quantities, bids, lead times and order moves: exact and repeatable." },
  { agents: "Finance", kind: "rules", when: "every week",
    why: "Budget arithmetic: approves only what pays back." },
  { agents: "Suppliers, customers, the rival buyer", kind: "rules", when: "every week",
    why: "They are the world. A fair comparison needs the same world in every run." },
];
