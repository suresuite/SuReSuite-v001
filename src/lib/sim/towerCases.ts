// The Control Tower's use cases (docs/design/control-tower-use-cases.md).
// Every figure is the study's or the recorded run's; a test holds each to it.

import { plainValue } from "@/lib/sim/decisionTrace";
import { arm, firm, headline, named, study, world } from "@/lib/sim/demoStory";
import { CONTROL_TOWER_PRESET, RESOLVED_SETTINGS } from "@/lib/sim/coordination";
import { agentConversation, type AgentMessage, type ConversationEntry, type DecisionTrace } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { demo } from "@/lib/sim/planningSystems";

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
    question: "A supplier is disrupted. Where to invest, and what to do?",
    stages: [
      { name: "Prepare", when: "Before, in business as usual", agents: ["network_analyst", "procurement", "finance"],
        does: "Invest a limited budget in nexus materials." },
      { name: "React", when: "The week a supplier is disrupted", agents: ["procurement", "finance", "orchestrator"],
        does: "Use the extra stock, then order from the alternative supplier." },
    ] },
  { id: "sense", n: 2, name: "Sense, assess, monitor", built: true,
    question: "A problem at a tier-2 supplier. Does it reach us?",
    stages: [
      { name: "Sense", when: "A disruption signal arrives", agents: ["network_analyst"],
        does: "Trace a signal to our suppliers." },
      { name: "Assess", when: "The same week", agents: ["risk"],
        does: "Estimate how likely and how soon." },
      { name: "Monitor", when: "Every week after", agents: ["risk", "orchestrator"],
        does: "Re-estimate every week." },
    ] },
  { id: "plan", n: 3, name: "Business as usual", built: true,
    question: "No supplier is disrupted. A key customer orders more.",
    stages: [
      { name: "Collect", when: "Every week", agents: ["production", "procurement"],
        does: "Each agent reports this week\u2019s data." },
      { name: "Test", when: "The same day", agents: ["orchestrator"],
        does: "Try plans in the digital shadow." },
      { name: "Approve", when: "Before it takes effect", agents: ["finance"],
        does: "Financial control checks cost against margin." },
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

export const prepWords = (i: PrepItem) => (i.action === "reserve" ? `${firm(i.part)} capacity` : `${firm(i.part)} stock`);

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

/** The shared sentences, with this page's names for the agents and the authors' terms. */
const TOWER_WORDS: [RegExp, string][] = [
  [/\bOrchestrator agent\b/g, "The planning lead"], [/\bthe orchestrator agent\b/g, "the planning lead"],
  [/\bSupply agent\b/g, "Procurement"], [/\bthe supply agent\b/g, "procurement"],
  [/\bRisk agent\b/g, "The risk sensor"], [/\bthe risk agent\b/g, "the risk sensor"],
  [/\bNetwork agent\b/g, "The network analyst"], [/\bthe network agent\b/g, "the network analyst"],
  [/\b(Production|Fulfillment) agent\b/g, "$1"], [/\bFinance\b/g, "Financial control"], [/\basks finance\b/g, "asks financial control"],
  [/\bthe warning about\b/g, "the disruption signal from"], [/\bis down\b/g, "is disrupted"], [/, back to normal in about\b/g, ", expected to recover in about"],
  [/\brisk picture\b/g, "risk assessment"], [/chosen after rehearsing it in the simulator/g, "chosen after a test in the digital shadow"],
  [/\btries (.+) in the simulator and goes with\b/g, "tests $1 in the digital shadow and keeps"],
];
export const towerWords = (text: string): string => TOWER_WORDS.reduce((t, [from, to]) => t.replace(from, to), text);

/** The recorded run as a log: every message and outcome of the given weeks, in order. */
export function runLog(trace: DecisionTrace, weeks: (week: number) => boolean): LogLine[] {
  return agentConversation(trace).filter((w) => weeks(w.week)).flatMap((w) => w.entries.map((x: ConversationEntry): LogLine => (
    x.kind === "message"
      ? { week: w.week, from: x.sender, to: x.receiver, text: towerWords(named(messageSentence(x))), kind: "message" }
      : { week: w.week, from: x.node, to: null, text: towerWords(named(outcomeSentence(x))), kind: "outcome" })));
}

// ── use case 2: sense, assess, monitor ───────────────────────────────────────

const ev = study.events;

/** The path of the warning through the network, from the study's own tables. */
export function warningPath() {
  const supplier = ev.supply_warning.supplier;
  const parts = study.network.supply.filter((x) => x.supplier === supplier).map((x) => x.material);
  const products = [...new Set(study.network.bom.filter((b) => parts.includes(b.material)).map((b) => b.product))];
  return { upstream: ev.supply_warning.upstream, supplier, parts, products, allProducts: study.network.products.map((x) => x.id) };
}

export interface ReturnEstimate { week: number; status: string; back: number; source: string }

/** Risk's weekly estimate of the week the supplier is back: the week it spoke plus the weeks it gave. */
export function returnEstimates(trace: DecisionTrace): ReturnEstimate[] {
  return agentConversation(trace).flatMap((w) => w.entries.flatMap((x: ConversationEntry): ReturnEstimate[] =>
    x.kind === "message" && x.sender === "risk" && x.subject === "assessment" && x.performative === "inform"
      ? [{ week: w.week, status: String(x.content.status), back: w.week + Number(x.content.remaining_weeks), source: String(x.content.source) }] : []));
}

/** What the warning is worth on the demo project: lost sales of the same outage at the warned supplier, without notice and with it. */
const noticeCase = demo.sensing.cases.find((c) => c.id === ev.supply_warning.supplier)!;
const withNotice = (weeks: number) => noticeCase.notices.find((n) => n.notice_weeks === weeks)!;

export const SENSE = {
  /** Lost sales and orders delivered for the outage at the warned supplier: no warning, and the study's notice. */
  unwarned: withNotice(0),
  warned: withNotice(ev.outage.from_week - ev.supply_warning.week),
  warningWeek: ev.supply_warning.week,
  stopWeek: ev.outage.from_week,
  notice: ev.outage.from_week - ev.supply_warning.week,
  /** The first week the supplier delivers again. */
  backWeek: ev.outage.to_week + 1,
  /** The study's world in which the warnings come and nothing happens. */
  falseAlarm: world("false alarm").fill,
  calm: world("calm").fill,
};

// ── use case 3: plan a normal week ──────────────────────────────────────────

export interface PlanTest { week: number; scores: Record<string, number>; kept: string; gain: number }

/** Every weekly plan test of the run: the candidates' scores and the one kept. `gain` is kept minus the standing plan. */
export function planTests(trace: DecisionTrace): PlanTest[] {
  return agentConversation(trace).flatMap((w) => w.entries.flatMap((x: ConversationEntry): PlanTest[] => {
    if (x.kind !== "outcome" || x.rationale !== "plan_rehearsed") return [];
    const scores = plainValue(x.inputs.scores) as Record<string, number>;
    const kept = String(x.decision.committed);
    return [{ week: w.week, scores, kept, gain: scores[kept] - scores.as_planned }];
  }));
}

export const PLAN_WORDS: Record<string, string> = { as_planned: "Current plan", cautious: "Cautious plan", aggressive: "Bold plan" };

export const PLAN = {
  /** The calm weeks of the recorded run: before any warning. */
  calmUntil: ev.supply_warning.week - 1,
  calm: world("calm").fill,
  /** Net revenue of the calm quarter with the agents, against the v1 agents: what the advance stock costs. */
  calmNet: world("calm").d_net_revenue.mean,
  /** No supplier stops and the key account orders more: net revenue with the tower against the v1 agents. */
  demandNet: world("demand only").d_net_revenue.mean,
  demandOnly: world("demand only").fill,
};

/** A setting of the recorded run as a number: the preset's value, else the engine's default. */
export function recordedNumber(key: string): number {
  const v = Object.prototype.hasOwnProperty.call(RECORDED_SETTINGS, key) ? RECORDED_SETTINGS[key] : RESOLVED_SETTINGS.find((x) => x.key === key)?.default;
  if (typeof v !== "number") throw new Error(`towerCases: the recorded run has no number for "${key}"`);
  return v;
}
