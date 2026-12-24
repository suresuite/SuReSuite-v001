// The Control Tower as a guided story: one step of the quarter per screen
// (docs/design/control-tower-page.md, CT5). Every word that carries a number
// reads it from the study; every picture is one week of one plan.

import { firm, named, study, type ArmKey } from "@/lib/sim/demoStory";
import { partyFace } from "@/lib/sim/towerAgents";
import { PERFORMATIVE_LABELS, agentConversation, plainValue, type Act, type AgentMessage, type DecisionTrace } from "@/lib/sim/decisionTrace";
import { euros, units } from "@/lib/sim/conversationText";
import { formatMoney } from "@/lib/sim/money";
import { CHAPTERS, type ChapterId } from "@/lib/sim/storyChapters";
import { weekState } from "@/lib/sim/towerReplay";

const e = study.events;
/** The week the recorded run funds its preparation: the first week the study counts. */
const PREPARE_WEEK = study.measured_weeks.from;
/** The first week of the outage in which the recorded run buys from the backup supplier, against the rival. */
const RESPOND_WEEK = 37;
/** The week of the recorded run in which a customer agrees to wait. */
const RECOVER_WEEK = 38;
/** The customer who agrees to wait that week. */
const WAITS = "customer:C-SERVICE";

export interface TowerStep {
  id: ChapterId;
  label: string;
  /** The week the picture shows; null for the result, which is the whole quarter. */
  week: number | null;
  /** The plan the picture shows. */
  arm: ArmKey;
  /** What happens, in a few words. */
  headline: string;
  /** What is done about it: the half of the headline drawn in the accent. */
  answer: string;
  /** The decisions of the recorded run that belong to this step. */
  acts: Act[];
}

const TEXT: Record<ChapterId, Omit<TowerStep, "id" | "label">> = {
  problem: {
    week: e.surge.from_week + 4, arm: "static", acts: [],
    headline: `${firm(e.outage.supplier)} is disrupted for ${e.outage.weeks} weeks.`,
    answer: "Traditional planning keeps its plan.",
  },
  prepare: {
    week: PREPARE_WEEK, arm: "tower", acts: ["prepare"],
    headline: "Weeks before any disruption,",
    answer: `the agents reserve spare capacity at ${firm(e.rival.supplier)}.`,
  },
  sense: {
    week: e.supply_warning.week, arm: "tower", acts: ["sense"],
    headline: "A disruption signal arrives.",
    answer: `The agents trace it to ${firm(e.outage.supplier)} and stock up.`,
  },
  respond: {
    week: RESPOND_WEEK, arm: "tower", acts: ["respond", "rehearse"],
    headline: `${firm(e.outage.supplier)} is disrupted.`,
    answer: `The agents use their stock, then buy from ${firm(e.rival.supplier)}.`,
  },
  recover: {
    week: e.surge.from_week + 4, arm: "tower", acts: ["recover"],
    headline: `${firm(e.surge.customer)} orders ${((e.surge.factor - 1) * 100).toFixed(0)} % more.`,
    answer: "The agents move other orders to make room.",
  },
  result: { week: null, arm: "tower", acts: [], headline: "The same quarter,", answer: "two outcomes." },
};

export const TOWER_STEPS: TowerStep[] = CHAPTERS.map((c) => ({ id: c.id, label: c.label, ...TEXT[c.id] }));

export function towerStep(id: string | null): TowerStep {
  return TOWER_STEPS.find((s) => s.id === id) ?? TOWER_STEPS[0];
}

/** A week counts as short below this share of its orders. */
export const LATE = 0.95;

// ── the agents' exchange ────────────────────────────────────────────────────
// What makes a step a multi-agent step: who speaks to whom, in what order, and
// what comes of it. Every line is one recorded message of the recorded run.

export interface Pick { week: number; sender: string; receiver: string; subject: string; performative: string; where?: (c: Record<string, unknown>) => boolean }

const PICKS: Record<ChapterId, Pick[]> = {
  problem: [],
  prepare: [
    { week: PREPARE_WEEK, sender: "network_analyst", receiver: "orchestrator", subject: "prep_ranking", performative: "inform" },
    { week: PREPARE_WEEK, sender: "finance", receiver: "procurement", subject: "prep", performative: "accept", where: (c) => c.action === "reserve" },
    { week: PREPARE_WEEK, sender: "finance", receiver: "procurement", subject: "prep", performative: "accept", where: (c) => c.action === "buffer" },
  ],
  sense: [
    { week: e.supply_warning.week, sender: "network_analyst", receiver: "risk", subject: "exposure", performative: "inform" },
    { week: e.supply_warning.week, sender: "risk", receiver: "orchestrator", subject: "assessment", performative: "inform" },
    { week: e.supply_warning.week, sender: "orchestrator", receiver: "procurement", subject: "proposal", performative: "request" },
    { week: e.supply_warning.week, sender: "procurement", receiver: `supplier:${e.rival.supplier}`, subject: "spare_capacity", performative: "accept" },
  ],
  respond: [
    { week: RESPOND_WEEK, sender: `supplier:${e.rival.supplier}`, receiver: "procurement", subject: "spare_capacity", performative: "propose" },
    { week: RESPOND_WEEK, sender: "procurement", receiver: `supplier:${e.rival.supplier}`, subject: "spare_capacity", performative: "accept" },
    { week: RESPOND_WEEK, sender: "finance", receiver: "orchestrator", subject: "approval", performative: "accept" },
  ],
  recover: [
    { week: RECOVER_WEEK, sender: "sales", receiver: WAITS, subject: "pushout", performative: "cfp" },
    { week: RECOVER_WEEK, sender: WAITS, receiver: "sales", subject: "pushout", performative: "accept" },
    { week: RECOVER_WEEK, sender: "production", receiver: "finance", subject: "overtime", performative: "request" },
  ],
  result: [],
};

/** The lanes of a step's picture, left to right: suppliers, our agents, customers. */
const LANES: Record<ChapterId, string[]> = {
  problem: [`supplier:${e.outage.supplier}`, `supplier:${e.rival.supplier}`, "procurement", "finance", "orchestrator"],
  prepare: ["network_analyst", "orchestrator", "procurement", "finance"],
  sense: [`supplier:${e.rival.supplier}`, "procurement", "orchestrator", "risk", "network_analyst"],
  respond: [`supplier:${e.outage.supplier}`, `supplier:${e.rival.supplier}`, "procurement", "finance", "orchestrator"],
  recover: ["production", "finance", "sales", WAITS],
  result: [],
};

/** What each of our agents is for, in three words (multi-agent-coordination.md, roster v2). */
export const ROLES: Record<string, string> = {
  orchestrator: "Coordinates the plan",
  risk: "Monitors disruption signals",
  network_analyst: "Knows the network",
  procurement: "Plans the materials",
  production: "Runs the factory",
  sales: "Manages customer orders",
  finance: "Approves the spend",
};

/** How the agents reach the decision in each step: the mechanism, in a few words. */
export const MECHANISM: Record<ChapterId, string> = {
  problem: "Traditional planning: no coordination",
  prepare: "The agents agree within a budget",
  sense: "The agents pass the signal on",
  respond: "The agents book the remaining spare capacity",
  recover: "The agents ask a customer to wait",
  result: "",
};

const n0 = (v: unknown) => Number(v ?? 0);

/** A recorded message in a few words, for the line of a diagram. */
export function shortLine(m: AgentMessage): string {
  const c = m.content ?? {};
  const key = `${m.subject}/${m.performative}`;
  switch (key) {
    case "prep_ranking/inform": {
      const order = plainValue(c.order);
      return `Material ${Array.isArray(order) ? order[0] : "?"} ranks first`;
    }
    case "prep/accept":
      return c.action === "reserve" ? `Approves spare capacity: ${units(c.units)} units a week` : `Approves extra stock of ${c.material}`;
    case "prep/reject": return `Refuses ${c.material}: over budget`;
    case "exposure/inform": return `Signal traced to ${n0(c.exposed_suppliers)} of our suppliers`;
    case "assessment/inform": return `${firm(String(c.supplier))} ${c.status === "disrupted" ? "is disrupted" : "is at risk"}`;
    case "proposal/request": return "Asks for a plan";
    case "eta/inform": return `Recovers in ${n0(c.remaining_weeks).toFixed(0)} weeks`;
    case "priorities/inform": return `Build ${c.first} first`;
    case "proposal/propose": return n0(c.actions) > 0 ? (n0(c.actions) === 1 ? "Proposes 1 purchase" : `Proposes ${n0(c.actions).toFixed(0)} purchases`) : "No extra buying needed";
    case "approval/inform": return n0(c.spend) > 0 ? `Approves ${euros(c.spend)}` : "Nothing to pay";
    case "spare_capacity/propose":
      if (n0(c.spare_units) <= 0) return "No capacity";
      return `${units(c.spare_units)} units free` + (n0(c.contested_units) > 0 ? `, other buyers bid +${n0(c.market_premium_pct).toFixed(0)} %` : "");
    case "spare_capacity/accept":
      return `Books ${units(c.units)} units` + (n0(c.bid_pct) > 0 ? ` at +${n0(c.bid_pct).toFixed(0)} %` : "");
    case "approval/accept": return `Approves ${euros(c.spend)}`;
    case "pushout/cfp": return `Can ${units(c.units)} units wait ${n0(c.weeks)} weeks?`;
    case "pushout/accept": return `Yes: deliver in week ${n0(c.to_week)}`;
    case "overtime/request": return `Asks for overtime: ${units(c.extra_units)} units`;
    case "assessment/request": return "Asks for the risk assessment";
    case "plan/inform": return "Sends the plan";
    case "rehearsal/inform": return `Tests 3 plans, keeps ${({ as_planned: "the current plan", cautious: "the cautious plan", aggressive: "the bold plan" } as Record<string, string>)[String(c.committed)] ?? String(c.committed ?? "")}`;
    case "spare_capacity/cfp": return `Asks for spare capacity of ${c.material ?? "a material"}`;
    case "order/confirm": return `Confirms ${units(c.units)} units of ${c.material}`;
    case "order/refuse": return `Cannot supply ${units(c.units)} units of ${c.material}`;
    case "confirmation/inform": return "Confirms its orders early";
    case "pullin/cfp": return `Can ${units(c.units)} units ship early?`;
    case "pullin/refuse": case "pullin/reject": return "No: not earlier";
    case "pushout/refuse": case "pushout/reject": return "No: cannot wait";
    case "pullin/accept": return `Yes: ${units(c.units)} units from week ${n0(c.from_week)}`;
    default: return `${PERFORMATIVE_LABELS[m.performative] ?? m.performative} ${m.subject.replace(/_/g, " ")}`;
  }
}

export interface ExchangeLine { n: number; from: string; to: string; text: string; refusal: boolean; message: AgentMessage }
export interface Lane { id: string; label: string; ours: boolean; note: string | null; role: string | null }
export interface Exchange { lanes: Lane[]; lines: ExchangeLine[] }

/** A lane's state under the picture's week, for parties outside the company. */
function laneNote(id: string, week: number, stop: Stop | null = RECORDED_STOP): string | null {
  if (stop && id === `supplier:${stop.supplier}` && week >= stop.from && week <= stop.to) return "Disrupted";
  if (id === `customer:${e.surge.customer}` && week >= e.surge.from_week && week <= e.surge.to_week) return "Ordering more";
  return null;
}

/** A supplier stop as a run simulated it: who, and the first and last week. */
export interface Stop { supplier: string; from: number; to: number }
const RECORDED_STOP: Stop = { supplier: e.outage.supplier, from: e.outage.from_week, to: e.outage.to_week };
/** In a pick or a lane: any supplier. A lane so named becomes the suppliers the picked messages name. */
export const ANY_SUPPLIER = "supplier:*";
const party = (want: string, got: string) => want === got || (want === ANY_SUPPLIER && got.startsWith("supplier:"));

/** Messages picked out of a run, in order, between the given parties. */
export function pickedExchange(picks: Pick[], laneIds: string[], trace: DecisionTrace, week: number, stop: Stop | null = RECORDED_STOP): Exchange {
  const weeks = agentConversation(trace);
  const lines: ExchangeLine[] = [];
  for (const p of picks) {
    const found = weeks.find((w) => w.week === p.week)?.entries.find((x): x is AgentMessage =>
      x.kind === "message" && party(p.sender, x.sender) && party(p.receiver, x.receiver) && x.subject === p.subject
      && x.performative === p.performative && (!p.where || p.where(x.content ?? {})));
    if (!found) continue;
    const refusal = found.performative === "reject" || found.performative === "refuse"
      || (found.subject === "spare_capacity" && found.performative === "propose" && n0(found.content?.spare_units) <= 0);
    lines.push({ n: lines.length + 1, from: found.sender, to: found.receiver, text: named(shortLine(found)), refusal, message: found });
  }
  const spoke = [...new Set(lines.flatMap((l) => [l.from, l.to]).filter((x) => x.startsWith("supplier:")))];
  const ids = [...new Set(laneIds.flatMap((l) => (l === ANY_SUPPLIER ? spoke : [l])))];
  const lanes = ids.map((l) => ({
    id: l, label: partyFace(l).label, ours: !l.startsWith("supplier:") && !l.startsWith("customer:"), note: laneNote(l, week, stop), role: ROLES[l] ?? null,
  }));
  return { lanes, lines };
}

/**
 * A step's exchange in any run: the step's own picks at the week this run reached it, with
 * whichever supplier answered. A message the run did not send is left out.
 */
export function stepExchangeAt(id: ChapterId, trace: DecisionTrace, week: number, stop: Stop | null): Exchange {
  const booked = agentConversation(trace).find((w) => w.week === week)?.entries.find((x): x is AgentMessage =>
    x.kind === "message" && x.sender === "procurement" && x.subject === "spare_capacity" && x.performative === "accept")?.receiver;
  const any = (x: string) => (x.startsWith("supplier:") && x !== `supplier:${stop?.supplier}` ? booked ?? ANY_SUPPLIER : x);
  const own = (x: string) => (x === `supplier:${e.outage.supplier}` && stop ? `supplier:${stop.supplier}` : x);
  return pickedExchange(PICKS[id].map((p) => ({ ...p, week, sender: any(own(p.sender)), receiver: any(own(p.receiver)) })),
    LANES[id].map((l) => any(own(l))), trace, week, stop);
}

/** The first week from `from` on in which a message matches; null when the run sent none. */
export function firstWeek(trace: DecisionTrace, from: number, match: (m: AgentMessage) => boolean): number | null {
  return agentConversation(trace).find((w) => w.week >= from && w.entries.some((x) => x.kind === "message" && match(x)))?.week ?? null;
}

/** Who speaks to whom in a step, from the recorded run. A step without agents has lanes and no lines. */
export function stepExchange(id: ChapterId, trace: DecisionTrace): Exchange {
  return pickedExchange(PICKS[id], LANES[id], trace, towerStep(id).week ?? e.outage.from_week);
}

export interface Effect { label: string; value: string; tone: "plain" | "trouble" | "good" }
export interface StepFacts { signal: string; detail: string; effects: Effect[] }

const whole = (x: number) => `${(x * 100).toFixed(0)} %`;

/** What a step starts from and what it changes, each number read from the study or the recorded run. */
export function stepFacts(id: ChapterId, trace: DecisionTrace): StepFacts {
  const vs = (week: number): Effect[] => {
    const u = weekState("static", week).fill;
    return [
      { label: `Traditional planning, week ${week}`, value: whole(u), tone: u < LATE ? "trouble" : "plain" },
      { label: `With the agents, week ${week}`, value: whole(weekState("tower", week).fill), tone: "good" },
    ];
  };
  const stopped = `Weeks ${e.outage.from_week} to ${e.outage.to_week}`;
  switch (id) {
    case "problem": {
      const series = study.ladder.find((a) => a.key === "static")!.weekly.fill;
      const empty = series.filter((f) => f < 0.05).length;
      return { signal: `${firm(e.outage.supplier)} is disrupted`, detail: stopped, effects: [
        { label: `Delivered in week ${e.surge.from_week + 4}`, value: whole(weekState("static", e.surge.from_week + 4).fill), tone: "trouble" },
        { label: "Weeks with nothing delivered", value: String(empty), tone: "trouble" },
      ] };
    }
    case "prepare": {
      const funded = agentConversation(trace).flatMap((w) => w.entries)
        .find((x) => x.kind === "outcome" && x.rationale === "prep_funded");
      const spend = funded && funded.kind === "outcome" ? n0(funded.decision.spend_estimate) : 0;
      return { signal: "Business as usual", detail: `The stress test ranks ${firm(study.nexus.find((x) => x.kind === "supplier")?.target)} first`, effects: [
        { label: "Spent to be ready", value: formatMoney(spend), tone: "plain" },
        { label: "Budget", value: formatMoney(study.preparedness_budget), tone: "plain" },
      ] };
    }
    case "sense":
      return { signal: "A disruption signal arrives", detail: `A problem at ${e.supply_warning.upstream}, a firm upstream`, effects: [
        { label: "Notice before the disruption", value: `${e.outage.from_week - e.supply_warning.week} weeks`, tone: "good" },
        { label: "Traditional planning", value: "No notice", tone: "trouble" },
      ] };
    case "respond":
      return { signal: `${firm(e.outage.supplier)} is disrupted`, detail: `Other buyers want ${firm(e.rival.supplier)} too`, effects: vs(e.outage.from_week + 3) };
    case "recover":
      return { signal: `${firm(e.surge.customer)} orders ${((e.surge.factor - 1) * 100).toFixed(0)} % more`, detail: `${firm(e.outage.supplier)} is still disrupted`, effects: vs(e.surge.from_week + 4) };
    default:
      return { signal: "", detail: "", effects: [] };
  }
}

/** Left to right in a full picture: suppliers, then our agents in the order work flows, then customers. */
const ORDER = ["network_analyst", "risk", "orchestrator", "procurement", "finance", "production", "execution", "sales"];
function laneRank(id: string): number {
  if (id.startsWith("supplier:")) return -1;
  if (id.startsWith("customer")) return ORDER.length;
  const i = ORDER.indexOf(id);
  return i < 0 ? ORDER.length - 1 : i;
}

/** Every recorded message of one week, in the order it was sent, with every party that spoke. */
export function weekExchange(trace: DecisionTrace, week: number, stop: Stop | null = RECORDED_STOP): Exchange {
  const entries = agentConversation(trace).find((w) => w.week === week)?.entries ?? [];
  const lines: ExchangeLine[] = entries.filter((x): x is AgentMessage => x.kind === "message").map((m, i) => ({
    n: i + 1, from: m.sender, to: m.receiver, text: named(shortLine(m)), message: m,
    refusal: m.performative === "reject" || m.performative === "refuse"
      || (m.subject === "spare_capacity" && m.performative === "propose" && n0(m.content?.spare_units) <= 0),
  }));
  const ids = [...new Set(lines.flatMap((l) => [l.from, l.to]))].sort((a, b) => laneRank(a) - laneRank(b) || a.localeCompare(b));
  const lanes = ids.map((l) => ({ id: l, label: partyFace(l).label, ours: !l.startsWith("supplier:") && !l.startsWith("customer"), note: laneNote(l, week, stop), role: ROLES[l] ?? null }));
  return { lanes, lines };
}

/** The weeks of the recorded run that hold a message, with how many. */
export function messageWeeks(trace: DecisionTrace): { week: number; messages: number }[] {
  return agentConversation(trace).map((w) => ({ week: w.week, messages: w.entries.filter((x) => x.kind === "message").length })).filter((w) => w.messages > 0);
}
