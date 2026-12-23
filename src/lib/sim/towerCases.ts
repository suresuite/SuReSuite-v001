// The Control Tower's use cases (docs/design/control-tower-use-cases.md).
// Every figure is the study's or the recorded run's; a test holds each to it.

import { arm, headline, study } from "@/lib/sim/demoStory";
import { agentConversation, type AgentMessage, type ConversationEntry, type DecisionTrace } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";

export type CaseId = "prepare-react" | "sense" | "plan";

export interface TowerCase {
  id: CaseId;
  n: number;
  name: string;
  /** At most eight words. */
  promise: string;
  built: boolean;
}

export const TOWER_CASES: TowerCase[] = [
  { id: "prepare-react", n: 1, name: "Prepare and react", promise: "Invest a small budget, respond the same week", built: true },
  { id: "sense", n: 2, name: "Sense, assess, monitor", promise: "See trouble two tiers away, weeks ahead", built: false },
  { id: "plan", n: 3, name: "Plan a normal week", promise: "A new plan every week, not every month", built: false },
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
