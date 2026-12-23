// The Control Tower's use cases (docs/design/control-tower-use-cases.md).
// Every figure is the study's or the recorded run's; a test holds each to it.

import { arm, headline, study } from "@/lib/sim/demoStory";
import { CONTROL_TOWER_PRESET } from "@/lib/sim/coordination";
import { agentConversation, type AgentMessage, type ConversationEntry, type DecisionTrace } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";

export type CaseId = "prepare-react" | "sense" | "plan";

export interface CaseStage {
  name: string;
  /** When it happens, in a few words. */
  when: string;
  /** What the agents do, one short sentence. */
  does: string;
  agents: string[];
}

export interface TowerCase {
  id: CaseId;
  n: number;
  name: string;
  /** The decision, as the planner would ask it. */
  question: string;
  stages: CaseStage[];
  built: boolean;
}

export const TOWER_CASES: TowerCase[] = [
  { id: "prepare-react", n: 1, name: "Prepare and react", built: true,
    question: "A supplier may stop. Where to invest, and what to do?",
    stages: [
      { name: "Prepare", when: "Before, in a calm week", agents: ["network_analyst", "procurement", "finance"],
        does: "Invest a limited budget in the weakest parts." },
      { name: "React", when: "The week a supplier stops", agents: ["procurement", "finance", "orchestrator"],
        does: "Switch to the backup the same week." },
    ] },
  { id: "sense", n: 2, name: "Sense, assess, monitor", built: false,
    question: "Trouble two tiers away. Does it reach us?",
    stages: [
      { name: "Sense", when: "A warning arrives", agents: ["network_analyst"],
        does: "Trace a warning to our suppliers." },
      { name: "Assess", when: "The same week", agents: ["risk"],
        does: "Estimate how likely and how soon." },
      { name: "Monitor", when: "Every week after", agents: ["risk", "orchestrator"],
        does: "Re-estimate every week." },
    ] },
  { id: "plan", n: 3, name: "Plan a normal week", built: false,
    question: "No disruption. Can the plan follow demand weekly?",
    stages: [
      { name: "Collect", when: "Every week", agents: ["sales", "production", "procurement"],
        does: "Each agent reports this week\u2019s data." },
      { name: "Test", when: "The same day", agents: ["orchestrator"],
        does: "Try plans in the simulator." },
      { name: "Approve", when: "Before it takes effect", agents: ["finance"],
        does: "Finance checks cost against margin." },
    ] },
];

export function towerCase(id: string | null): TowerCase | null {
  return TOWER_CASES.find((c) => c.id === id) ?? null;
}

const e = study.events;

/** The scenario the recorded study ran: what a visitor sees before any run of their own. */
export const RECORDED_SCENARIO = {
  supplier: e.outage.supplier,
  week: e.outage.from_week,
  weeks: e.outage.weeks,
  budget: study.preparedness_budget,
  rivalUnits: e.rival.units_per_week,
};
export type Scenario = typeof RECORDED_SCENARIO;

export const sameScenario = (a: Scenario, b: Scenario = RECORDED_SCENARIO) =>
  a.supplier === b.supplier && a.week === b.week && a.weeks === b.weeks && a.budget === b.budget && a.rivalUnits === b.rivalUnits;

/** What the recorded run set, beyond the engine's defaults: the agent cards start from it. */
export const RECORDED_SETTINGS: Record<string, unknown> = { ...CONTROL_TOWER_PRESET, prep_budget: study.preparedness_budget };

// ── use case 1: prepare ─────────────────────────────────────────────────────

export interface WeakPoint { rank: number; part: string; supplier: string | null; loss: number }

/**
 * The parts in the order the agents rank them (the recorded ranking message),
 * each with what its failure would cost where the stress test measured it.
 */
export function weakPoints(trace: DecisionTrace): WeakPoint[] {
  const said = agentConversation(trace).flatMap((w) => w.entries)
    .find((x): x is AgentMessage => x.kind === "message" && x.subject === "prep_ranking");
  const order = said ? String(said.content.order).replace(/[[\]' ]/g, "").split(",").filter(Boolean) : [];
  const parts = order.length ? order : study.nexus.filter((x) => x.kind === "material").map((x) => x.target);
  return parts.map((part, i) => {
    const loss = study.nexus.find((x) => x.kind === "material" && x.target === part)?.average_loss ?? 0;
    return { rank: i + 1, part, loss, supplier: study.nexus.find((y) => y.kind === "supplier" && y.average_loss === loss)?.target ?? null };
  });
}

export interface PrepItem { part: string; action: "buffer" | "reserve"; funded: boolean; cost: number; units: number; reason: string | null }

/** What finance funded and refused in the preparation week, in the order it decided. */
export function prepItems(trace: DecisionTrace): PrepItem[] {
  return agentConversation(trace).flatMap((w) => w.entries)
    .filter((x): x is AgentMessage => x.kind === "message" && x.subject === "prep" && x.sender === "finance")
    .map((m) => ({
      part: String(m.content.material), action: m.content.action === "reserve" ? "reserve" as const : "buffer" as const,
      funded: m.performative === "accept", cost: Number(m.content.cost ?? 0), units: Number(m.content.units ?? 0),
      reason: m.performative === "accept" ? null : String(m.content.reason ?? ""),
    }));
}

export const prepSpend = (items: PrepItem[]) => items.filter((i) => i.funded).reduce((a, i) => a + i.cost, 0);

export const prepWords = (i: PrepItem) => (i.action === "reserve" ? `${i.part} backup` : `${i.part} stock`);

// ── use case 1: what each phase adds ────────────────────────────────────────

export const PREPARE_REACT = {
  usual: headline.usual.fill,
  agents: headline.tower.fill,
  /** Agents that only react: the study's earlier roster, with no preparation. */
  reactOnly: arm("agents_v1").fill.mean,
  /** The same agents with preparation added. */
  prepared: arm("prepare").fill.mean,
  gain: headline.gain.mean,
};

// ── the log ────────────────────────────────────────────────────────────────

export interface LogLine { week: number; from: string; to: string | null; text: string; kind: "message" | "outcome" }

/** The recorded run as a log: every message and outcome of the given weeks, in order. */
export function runLog(trace: DecisionTrace, weeks: (week: number) => boolean): LogLine[] {
  return agentConversation(trace).filter((w) => weeks(w.week)).flatMap((w) => w.entries.map((x: ConversationEntry): LogLine => (
    x.kind === "message"
      ? { week: w.week, from: x.sender, to: x.receiver, text: messageSentence(x), kind: "message" }
      : { week: w.week, from: x.node, to: null, text: outcomeSentence(x), kind: "outcome" })));
}
