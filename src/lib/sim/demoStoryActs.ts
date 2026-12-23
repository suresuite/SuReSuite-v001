// The story's acts, and which of the agents' own recorded messages each one
// shows (docs/demo/storyline.md §5; docs/demo/plan.md WP D2).
//
// A card never writes a message of its own: it names WHICH entries of the
// recorded run to show, and `conversationText.ts` says them. If the study is
// re-run and an entry is no longer there, `pickEntries` returns fewer and
// `demoStoryPage.test.tsx` fails, so a card cannot go quietly empty.

import {
  agentConversation, entryAct, type Act, type ConversationEntry, type DecisionTrace,
} from "@/lib/sim/decisionTrace";
import { about, arm, budget, pct, signedMoney, study, firm } from "@/lib/sim/demoStory";

export interface EntryPick {
  /** The first week to look in; the first match on or after it is shown. */
  fromWeek: number;
  kind: "message" | "outcome";
  /** A message's subject, or an outcome's code. */
  what: string;
  performative?: string;
  /** Every listed field must equal the entry's. */
  where?: Record<string, unknown>;
}

export interface StoryAct {
  act: Act;
  /** The step's number in the story; the rule has none. */
  number: number | null;
  title: string;
  when: string;
  /** The weeks during which the play control lights this card. */
  weeks: { from: number; to: number };
  sentence: string;
  bought: { value: string; label: string };
  picks: EntryPick[];
}

const e = study.events;
const prepared = arm("prepare");
const earlier = arm("agents_v1");
const tower = arm("tower");
const firstPlanningWeek = study.measured_weeks.from;

export const STORY_ACTS: StoryAct[] = [
  {
    act: "prepare", number: 1, title: "Prepare",
    when: `Week ${firstPlanningWeek}, before any warning`,
    weeks: { from: firstPlanningWeek, to: e.supply_warning.week - 1 },
    sentence: `The network analyst asks the simulator what the company cannot afford to lose. `
      + `The answer is the ${firm(study.nexus[0].target).toLowerCase()} from ${firm(study.nexus[1].target)}, so finance spends the `
      + `preparation budget there first.`,
    bought: {
      value: signedMoney(prepared.d_net_revenue!.mean),
      label: `net revenue; orders filled go from ${pct(earlier.fill.mean)} to ${pct(prepared.fill.mean)}`,
    },
    picks: [
      { fromWeek: firstPlanningWeek, kind: "message", what: "prep_ranking" },
      { fromWeek: firstPlanningWeek, kind: "message", what: "prep", performative: "accept", where: { action: "reserve" } },
      { fromWeek: firstPlanningWeek, kind: "message", what: "prep", performative: "accept", where: { action: "buffer" } },
    ],
  },
  {
    act: "sense", number: 2, title: "Sense",
    when: `Weeks ${e.supply_warning.week} and ${e.demand_forecast.week}`,
    weeks: { from: e.supply_warning.week, to: e.outage.from_week - 1 },
    sentence: `The risk manager links a warning about a firm further up the chain to ${firm(e.supply_warning.supplier)}. `
      + `Sales hears about the ${firm(e.surge.customer).toLowerCase()}\u2019s bigger orders ${e.demand_forecast.weeks_ahead} weeks early, `
      + `because it confirms its orders ahead.`,
    bought: {
      value: `${e.outage.from_week - e.supply_warning.week} weeks`,
      label: `of warning before ${firm(e.outage.supplier)} stops; the next two steps use them`,
    },
    picks: [
      { fromWeek: e.supply_warning.week, kind: "message", what: "exposure" },
      { fromWeek: e.supply_warning.week, kind: "message", what: "assessment", performative: "inform", where: { supplier: e.supply_warning.supplier } },
      { fromWeek: e.demand_forecast.week, kind: "message", what: "confirmation" },
    ],
  },
  {
    act: "respond", number: 3, title: "Respond",
    when: `Weeks ${e.supply_warning.week}\u2013${e.outage.to_week}`,
    weeks: { from: e.outage.from_week, to: e.surge.from_week + 2 },
    sentence: `Procurement books the spare capacity at ${firm(e.rival.supplier)} that a rival buyer leaves. `
      + `Production asks for overtime. Finance approves only what pays back.`,
    bought: {
      value: pct(arm("internal").fill.mean),
      label: "of orders filled once overtime joins the plan",
    },
    picks: [
      { fromWeek: e.outage.from_week, kind: "message", what: "spare_capacity", performative: "propose", where: { supplier: `supplier:${e.rival.supplier}` } },
      { fromWeek: e.outage.from_week, kind: "message", what: "spare_capacity", performative: "accept" },
      { fromWeek: e.outage.from_week, kind: "message", what: "approval", performative: "accept" },
    ],
  },
  {
    act: "recover", number: 4, title: "Recover",
    when: `Weeks ${e.outage.from_week}\u2013${e.outage.to_week}`,
    weeks: { from: e.surge.from_week + 3, to: e.outage.to_week },
    sentence: `Sales asks the smaller customers to take part of an order later, or earlier, `
      + `so that the ${firm(e.surge.customer).toLowerCase()}, the key customer, is served first.`,
    bought: {
      value: pct(arm("revenue").fill.mean),
      label: "of orders filled once customers agree to move dates",
    },
    picks: [
      { fromWeek: e.surge.from_week, kind: "message", what: "pushout", performative: "cfp", where: { product: e.surge.product } },
      { fromWeek: e.surge.from_week, kind: "message", what: "pushout", performative: "accept", where: { product: e.surge.product } },
      { fromWeek: e.outage.from_week, kind: "message", what: "pullin", performative: "accept", where: { product: e.surge.product } },
    ],
  },
  {
    act: "rehearse", number: null, title: "The rule: test before acting",
    when: "Every week",
    weeks: { from: e.outage.from_week, to: e.outage.to_week },
    sentence: `Before a plan is used, the planning lead tries it and two alternatives in a copy of the `
      + `simulator built only from what the company believes. It switched plans about `
      + `${about(tower.activity!.plans_switched)} times per run.`,
    bought: {
      value: signedMoney(tower.d_net_revenue!.mean),
      label: `net revenue; orders filled reach ${pct(tower.fill.mean)}`,
    },
    picks: [
      { fromWeek: e.outage.from_week, kind: "outcome", what: "plan_rehearsed" },
    ],
  },
];

/** The preparation budget's two targets compared, for the sceptic's first question. */
export const SAME_MONEY = budget(study.preparedness_budget);

function matches(entry: ConversationEntry, pick: EntryPick): boolean {
  if (entry.kind !== pick.kind) return false;
  if (entry.kind === "message") {
    if (entry.subject !== pick.what) return false;
    if (pick.performative && entry.performative !== pick.performative) return false;
    const fields: Record<string, unknown> = { ...entry.content, supplier: entry.content.supplier ?? entry.sender };
    return Object.entries(pick.where ?? {}).every(([k, v]) => fields[k] === v);
  }
  if (entry.rationale !== pick.what) return false;
  const fields: Record<string, unknown> = { ...entry.inputs, ...entry.decision };
  return Object.entries(pick.where ?? {}).every(([k, v]) => fields[k] === v);
}

export interface PickedEntry { week: number; entry: ConversationEntry }

/** The recorded entries an act's card shows, in the card's order. */
export function pickEntries(trace: DecisionTrace, act: StoryAct): PickedEntry[] {
  const weeks = agentConversation(trace);
  const out: PickedEntry[] = [];
  for (const pick of act.picks) {
    search: for (const w of weeks) {
      if (w.week < pick.fromWeek) continue;
      for (const entry of w.entries) {
        if (entryAct(entry) === act.act && matches(entry, pick)) {
          out.push({ week: w.week, entry });
          break search;
        }
      }
    }
  }
  return out;
}

/** The act the play control lights at a week: the last numbered act that has begun. */
export function actAtWeek(week: number): Act | null {
  let current: Act | null = null;
  for (const a of STORY_ACTS) {
    if (a.number !== null && week >= a.weeks.from) current = a.act;
  }
  return current;
}
