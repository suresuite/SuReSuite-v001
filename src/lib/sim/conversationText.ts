// The agents' conversation as sentences a planner would say.
//
// Every message and outcome P-X.2 writes to the decision trace has a fixed set
// of fields (scsim/agents/roster.py, managers.py and
// policies/coordination/p_x2_coordinated_planning.py); each is turned into one
// plain sentence here. A subject or code this file does not know falls back to
// "who → whom, about what" with its fields, so a new engine message is shown,
// only less nicely, until it gets its own sentence.

import {
  OUTCOME_LABELS,
  agentLabel,
  fieldsLine,
  type AgentMessage,
  type AgentOutcome,
} from "@/lib/sim/decisionTrace";
import { formatMoney } from "@/lib/sim/money";

type F = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Units as a person counts them: whole above ten, one decimal below. */
export function units(v: unknown): string {
  const n = num(v);
  if (n === null) return "some";
  const r = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return r.toLocaleString();
}

export function euros(v: unknown): string {
  const n = num(v);
  return n === null ? "" : formatMoney(n);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const weeks = (v: unknown) => {
  const n = num(v);
  return n === null ? "" : plural(Math.round(n * 10) / 10, "week");
};
const list = (v: unknown): string =>
  Array.isArray(v) && v.length ? v.slice(0, 5).join(", ") + (v.length > 5 ? ` and ${v.length - 5} more` : "") : "";
const words = (s: string) => s.replace(/_/g, " ");

/** "Sales manager asks Customer R1 to take 25 units of P2 3 weeks later." */
export function messageSentence(e: AgentMessage): string {
  const s = agentLabel(e.sender);
  const r = agentLabel(e.receiver);
  const c: F = e.content ?? {};
  const p = e.performative;
  switch (e.subject) {
    case "eta":
      return `${s} expects to be back in ${weeks(c.remaining_weeks) || "an unknown number of weeks"}.`;
    case "exposure":
      return `${c.signal ?? "A risk"} reaches ${plural(Number(c.exposed_suppliers ?? 0), "of our suppliers", "of our suppliers")}.`;
    case "assessment": {
      if (p === "request") return `${s} asks the risk agent for this week's risk picture.`;
      if (!c.supplier) return `${s} shares this week's risk picture.`;
      const prob = num(c.probability);
      const back = weeks(c.remaining_weeks);
      return `Supplier ${c.supplier ?? "?"} is ${words(String(c.status ?? "at risk"))}`
        + (back ? `, back in about ${back}` : "")
        + (prob !== null ? ` (${Math.round(prob * 100)} % sure)` : "") + ".";
    }
    case "priorities":
      return c.first ? `Serve ${c.first} first when supply is short.` : "No product needs priority this week.";
    case "spare_capacity":
      if (p === "cfp") return `${s} asks ${r} for ${units(c.units)} extra units of ${c.material}.`;
      if (p === "propose") {
        const spare = num(c.spare_units);
        const rival = num(c.contested_units) ?? 0;
        const prem = num(c.market_premium_pct) ?? 0;
        return `${s} can spare ${spare === null || spare < 0 ? "as much as needed" : `${units(spare)} units`}`
          + (rival > 0 ? `, but other buyers want ${units(rival)} of them` : "")
          + (prem > 0 ? ` (market price +${Math.round(prem)} %)` : "") + ".";
      }
      if (p === "accept") {
        const bid = num(c.bid_pct);
        return `${s} books ${units(c.units)} units of ${c.material} from ${r}`
          + (bid !== null && bid > 0 ? ` at +${Math.round(bid)} %` : "") + ".";
      }
      break;
    case "approval":
      if (p === "reject") return `Finance turns down a ${words(String(c.action ?? "request"))}: ${c.reason ?? "not worth it"}.`;
      if (c.prep) return `${s} asks finance to fund ${c.prep}${num(c.spend_eur) !== null ? ` (${euros(c.spend_eur)})` : ""}.`;
      return `Finance approves ${plural(Number(c.approved ?? 0), "action")}`
        + (num(c.rejected) ? ` and turns down ${plural(Number(c.rejected), "action")}` : "")
        + (num(c.spend) ? `, spending ${euros(c.spend)}` : "") + ".";
    case "proposal":
      if (p === "request") return `${s} asks the supply agent what to buy.`;
      return `${s} proposes ${plural(Number(c.actions ?? 0), "purchase")}.`;
    case "expedite":
      return `${s} proposes expediting ${plural(Number(c.actions ?? 0), "shipment")}.`;
    case "plan":
      return `${s} commits the plan for weeks ${c.effective_from}–${c.effective_to}: `
        + `${plural(Number(c.sourcing ?? 0), "purchase")}, ${plural(Number(c.expedite ?? 0), "expedite")}.`;
    case "kit_repair":
      return `${s} drops the rescue of ${c.material}: ${c.reason}.`;
    case "pushout":
      if (p === "cfp") return `${s} asks ${r} to take ${units(c.units)} units of ${c.product} ${weeks(c.weeks)} later.`;
      if (p === "refuse") return `${s} says no to waiting for ${units(c.units)} units of ${c.product}.`;
      if (p === "accept") return `${s} agrees to receive ${units(c.units)} units of ${c.product} in week ${c.to_week}.`;
      break;
    case "pullin":
      if (p === "cfp") return `${s} offers ${r} ${units(c.units)} units of ${c.product} now instead of in week ${c.from_week}.`;
      if (p === "refuse") return `${s} says no to taking ${units(c.units)} units of ${c.product} early.`;
      if (p === "accept") return `${s} takes ${units(c.units)} units of ${c.product} early (due in week ${c.from_week}).`;
      break;
    case "confirmation":
      return `Key accounts confirm their orders for the next ${weeks(c.weeks_ahead)}: ${units(c.units)} units.`;
    case "overtime":
      return `${s} asks finance for overtime to make ${units(c.extra_units)} more units.`;
    case "prep_ranking":
      return `${s} ranks what to protect first${c.basis === "volume" ? " (by spend)" : ""}: ${list(c.order) || "nothing"}.`;
    case "prep":
      if (p === "reject") {
        const what = c.action === "reserve" ? "backup capacity" : "safety stock";
        const why = c.reason === "over preparedness budget" ? "the preparation budget is used up" : String(c.reason ?? "no budget");
        return `Finance can't fund ${what} for ${c.material}: ${why}.`;
      }
      return c.action === "reserve"
        ? `Finance reserves ${units(c.units)} units a week of backup capacity for ${c.material} (${euros(c.cost)}).`
        : `Finance funds a safety stock of ${units(c.units)} units of ${c.material} (${euros(c.cost)}).`;
    case "rehearsal": {
      const n = c.scores && typeof c.scores === "object" ? Object.keys(c.scores).length : 0;
      return `${s} tries ${plural(n, "plan")} in the simulator and goes with "${words(String(c.committed ?? "?"))}".`;
    }
    case "order":
      if (p === "confirm") return `${s} confirms ${units(c.units)} units of ${c.material}.`;
      if (p === "refuse") return `${s} can't deliver ${units(c.units)} units of ${c.material}.`;
      break;
  }
  const detail = fieldsLine(c);
  return `${s} → ${r}: ${words(e.subject)}${detail ? ` (${detail})` : ""}.`;
}

/** The scores a rehearsal compared, best first: "aggressive 4,410 · as planned 4,120". */
export function rehearsalScores(c: F): string {
  const sc = c.scores && typeof c.scores === "object" ? (c.scores as Record<string, number>) : {};
  return Object.entries(sc).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${words(k)} ${Math.round(v).toLocaleString()}`).join(" · ");
}

/** "25 units of P2 moved to a later date." — what an outcome did. */
export function outcomeSentence(e: AgentOutcome): string {
  const f: F = { ...e.inputs, ...e.decision };
  const node = e.node;
  switch (e.rationale) {
    case "plan_formed":
      return `New plan for weeks ${f.effective_from}–${f.effective_to}: ${plural(Number(f.sourcing ?? 0), "purchase")}.`;
    case "alt_confirmed":
      return `${units(f.confirmed)} units of ${node} secured from supplier ${f.supplier}.`;
    case "alt_refused":
      return `Supplier ${f.supplier} could not supply ${units(f.refused)} units of ${node}.`;
    case "buffer_confirmed":
      return `Safety stock of ${node} ordered: ${units(f.confirmed)} units from supplier ${f.supplier}.`;
    case "buffer_refused":
      return `Supplier ${f.supplier} could not supply safety stock of ${node}.`;
    case "stuck_orders_withdrawn":
      return `${units(f.withdrawn)} units of ${node} cancelled at supplier ${f.primary}, which is down.`;
    case "expedited_shipment":
      return `${units(f.units)} units of ${node} expedited from supplier ${f.supplier}.`;
    case "expedited_in_transit":
      return `${units(f.units)} units of ${node} already on the way were sped up.`;
    case "kit_priority_applied":
      return "Scarce parts went to the products that earn the most.";
    case "orders_pushed_out":
      return `${units(f.units)} units of customer orders moved to a later date.`;
    case "orders_pulled_in":
      return `${units(f.units)} units delivered early to customers who agreed.`;
    case "overtime_granted":
      return `Overtime approved for ${plural(Number(f.products ?? 0), "product")}.`;
    case "prep_funded": {
      const b = list(f.buffers);
      const r = list(f.reservations);
      const parts = [b && `safety stock for ${b}`, r && `backup capacity for ${r}`].filter(Boolean).join("; ");
      return `Preparedness plan funded${parts ? `: ${parts}` : ""}${num(f.spend_estimate) ? ` (${euros(f.spend_estimate)})` : ""}.`;
    }
    case "reserved_capacity_used":
      return `${units(f.called)} units of ${node} drawn from the capacity reserved at supplier ${f.supplier}.`;
    case "plan_rehearsed":
      return `Plan "${words(String(f.committed ?? "?"))}" chosen after rehearsing it in the simulator.`;
  }
  const label = OUTCOME_LABELS[e.rationale] ?? words(e.rationale);
  const detail = fieldsLine(f);
  return `${label}${node ? ` (${node})` : ""}${detail ? `: ${detail}` : ""}.`;
}
