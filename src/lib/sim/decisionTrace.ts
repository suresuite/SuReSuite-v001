// An inspection run's decision trace, read back (G23 WP X2.3b).
//
// The engine records every policy decision of a single-replication inspection
// run (`scsim/scsim/core/decisions.py`); the worker keeps it in
// `run_decision_traces`, one row per week, and `run_decision_trace(p_user_id,
// p_run_id)` is the one read. This module shapes that read for the agents'
// conversation view: the coordinating agents (P-X.2) record each message as a
// `msg_<performative>` record whose node is the sender and whose inputs name the
// receiver, the subject and the round; their other records (a plan formed, units
// confirmed or refused, orders withdrawn, an expedite) are the outcomes the
// conversation led to.
//
// Nothing here invents a record or a field. A record this module does not
// recognise is kept and shown under its rationale code.

import { supabase } from "@/integrations/supabase/client";

export const COORDINATION_POLICY_ID = "coordinated_planning";

export interface TraceRecord {
  week: number;
  policy: string;
  catalog_ref?: string;
  node_kind: string;
  node: string;
  rationale: string;
  inputs: Record<string, unknown>;
  decision: Record<string, unknown>;
}

export interface TraceWeek {
  week: number;
  records: TraceRecord[];
}

export interface DecisionTrace {
  run_id: string;
  weeks: TraceWeek[];
  record_count: number;
  /** Records past the engine's per-run cap: the trace is partial when > 0. */
  dropped: number;
  /** The run's series were swept by retention, the trace with them. */
  expired: boolean;
}

type TraceRpc = {
  rpc: (fn: "run_decision_trace", args: { p_user_id: string; p_run_id: string }) =>
    Promise<{ data: unknown; error: { message: string } | null }>;
};

/** The one read. Throws the database's refusal rather than returning empty. */
export async function fetchDecisionTrace(userId: string, runId: string): Promise<DecisionTrace> {
  const { data, error } = await (supabase as unknown as TraceRpc).rpc("run_decision_trace", {
    p_user_id: userId,
    p_run_id: runId,
  });
  if (error) throw new Error(error.message);
  return normalizeTrace(data, runId);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** The RPC's jsonb, typed defensively: a malformed week or record is dropped. */
export function normalizeTrace(raw: unknown, runId: string): DecisionTrace {
  const r = isRecord(raw) ? raw : {};
  const weeks: TraceWeek[] = [];
  for (const w of Array.isArray(r.weeks) ? r.weeks : []) {
    if (!isRecord(w) || !Array.isArray(w.records)) continue;
    const week = Number(w.week);
    if (!Number.isFinite(week)) continue;
    const records: TraceRecord[] = [];
    for (const rec of w.records) {
      if (!isRecord(rec)) continue;
      records.push({
        week: Number.isFinite(Number(rec.week)) ? Number(rec.week) : week,
        policy: String(rec.policy ?? ""),
        catalog_ref: typeof rec.catalog_ref === "string" ? rec.catalog_ref : undefined,
        node_kind: String(rec.node_kind ?? ""),
        node: String(rec.node ?? ""),
        rationale: String(rec.rationale ?? ""),
        inputs: isRecord(rec.inputs) ? rec.inputs : {},
        decision: isRecord(rec.decision) ? rec.decision : {},
      });
    }
    weeks.push({ week, records });
  }
  weeks.sort((a, b) => a.week - b.week);
  return {
    run_id: typeof r.run_id === "string" ? r.run_id : runId,
    weeks,
    record_count: Number(r.record_count) || weeks.reduce((n, w) => n + w.records.length, 0),
    dropped: Number(r.dropped) || 0,
    expired: r.expired === true,
  };
}

// ── the agents' conversation ────────────────────────────────────────────────

export interface AgentMessage {
  kind: "message";
  week: number;
  round: number | null;
  sender: string;
  receiver: string;
  performative: string;
  subject: string;
  content: Record<string, unknown>;
}

export interface AgentOutcome {
  kind: "outcome";
  week: number;
  rationale: string;
  nodeKind: string;
  node: string;
  inputs: Record<string, unknown>;
  decision: Record<string, unknown>;
}

export type ConversationEntry = AgentMessage | AgentOutcome;

const MSG_PREFIX = "msg_";

/** One P-X.2 record as a message or an outcome; null for another policy's record. */
export function conversationEntry(rec: TraceRecord): ConversationEntry | null {
  if (rec.policy !== COORDINATION_POLICY_ID) return null;
  if (rec.rationale.startsWith(MSG_PREFIX)) {
    const round = Number(rec.inputs.round);
    return {
      kind: "message",
      week: rec.week,
      round: Number.isFinite(round) ? round : null,
      sender: rec.node,
      receiver: String(rec.inputs.receiver ?? ""),
      performative: rec.rationale.slice(MSG_PREFIX.length),
      subject: String(rec.inputs.subject ?? ""),
      content: rec.decision,
    };
  }
  return {
    kind: "outcome",
    week: rec.week,
    rationale: rec.rationale,
    nodeKind: rec.node_kind,
    node: rec.node,
    inputs: rec.inputs,
    decision: rec.decision,
  };
}

export interface ConversationWeek {
  week: number;
  entries: ConversationEntry[];
  messages: number;
}

/** The weeks in which the agents said or did anything, in order; emission
 *  order is kept inside a week (it IS the conversation's order). */
export function agentConversation(trace: DecisionTrace): ConversationWeek[] {
  const out: ConversationWeek[] = [];
  for (const w of trace.weeks) {
    const entries = w.records.map(conversationEntry).filter((e): e is ConversationEntry => e !== null);
    if (entries.length === 0) continue;
    out.push({ week: w.week, entries, messages: entries.filter((e) => e.kind === "message").length });
  }
  return out;
}

/** Records of OTHER policies — the trace holds them too, and the view says how many. */
export function otherPolicyRecords(trace: DecisionTrace): number {
  return trace.weeks.reduce(
    (n, w) => n + w.records.filter((r) => r.policy !== COORDINATION_POLICY_ID).length, 0);
}

export interface ConversationSummary {
  weeks: number;
  messages: number;
  outcomes: number;
  byPerformative: Record<string, number>;
  agents: string[];
}

export function summarizeConversation(weeks: ConversationWeek[]): ConversationSummary {
  const byPerformative: Record<string, number> = {};
  const agents = new Set<string>();
  let messages = 0;
  let outcomes = 0;
  for (const w of weeks) {
    for (const e of w.entries) {
      if (e.kind === "message") {
        messages += 1;
        byPerformative[e.performative] = (byPerformative[e.performative] ?? 0) + 1;
        agents.add(e.sender);
        if (e.receiver) agents.add(e.receiver);
      } else {
        outcomes += 1;
      }
    }
  }
  return { weeks: weeks.length, messages, outcomes, byPerformative, agents: [...agents].sort() };
}

/** Keep only entries one agent sent, received or acted as. */
export function filterByAgent(weeks: ConversationWeek[], agent: string | null): ConversationWeek[] {
  if (!agent) return weeks;
  const out: ConversationWeek[] = [];
  for (const w of weeks) {
    const entries = w.entries.filter((e) =>
      e.kind === "message" ? e.sender === agent || e.receiver === agent : e.node === agent);
    if (entries.length) {
      out.push({ week: w.week, entries, messages: entries.filter((e) => e.kind === "message").length });
    }
  }
  return out;
}

// ── display ─────────────────────────────────────────────────────────────────

/** Display names for the roster's own agents (`scsim/agents/roster.py`).
 *  A supplier agent is `supplier:<id>`; anything else shows as it is. */
// Names follow the paper (Nguyen & Ivanov, INCOM 2027): an orchestrator agent, a supply agent, a fulfillment
// agent and an approval step. The agents the paper does not have keep the same "… agent" form.
const AGENT_LABELS: Record<string, string> = {
  orchestrator: "Orchestrator agent",
  risk: "Risk agent",
  mapping: "Mapping agent",
  supply: "Supply agent",
  fulfillment: "Fulfillment agent",
  finance: "Approval agent",
  central_planner: "Central planner",
  // Roster v2 — the control tower (multi-agent-coordination.md §11.2).
  procurement: "Supply agent",
  production: "Production agent",
  logistics: "Logistics agent",
  sales: "Fulfillment agent",
  network_analyst: "Network agent",
};

export function agentLabel(name: string): string {
  if (AGENT_LABELS[name]) return AGENT_LABELS[name];
  if (name.startsWith("supplier:")) return `Supplier ${name.slice("supplier:".length)}`;
  if (name === "customer:market") return "Market";
  if (name.startsWith("customer:")) return `Customer ${name.slice("customer:".length)}`;
  return name;
}

/** The speech acts (`scsim/agents/messages.py::Performative`), in words. */
export const PERFORMATIVE_LABELS: Record<string, string> = {
  inform: "informs",
  request: "asks",
  cfp: "calls for proposals",
  propose: "proposes",
  accept: "accepts",
  reject: "rejects",
  confirm: "confirms",
  refuse: "refuses",
};

/** P-X.2's outcome codes in words; the registry's `rationale_codes` carries
 *  the full meaning, and an unknown code shows as itself. */
export const OUTCOME_LABELS: Record<string, string> = {
  plan_formed: "Plan formed",
  alt_confirmed: "Alternative supply confirmed",
  alt_refused: "Alternative supply refused",
  buffer_confirmed: "Buffer order confirmed",
  buffer_refused: "Buffer order refused",
  stuck_orders_withdrawn: "Stuck orders withdrawn",
  expedited_shipment: "Shipment expedited",
  expedited_in_transit: "In-transit units pulled forward",
  kit_priority_applied: "Kit priority applied",
  orders_pushed_out: "Orders pushed out with a customer",
  orders_pulled_in: "Orders pulled in with a customer",
  overtime_granted: "Overtime granted",
  prep_funded: "Preparedness funded",
  reserved_capacity_used: "Reserved capacity drawn",
  plan_rehearsed: "Plan rehearsed in the twin",
};

/**
 * The engine keeps every trace field JSON-plain, so a list or a mapping arrives
 * as Python's own text for it: `"['mA', 'mB']"`, `"{'as_planned': 116492.12}"`
 * (`scsim/core/decisions.py::_plain`). This reads that text back; anything else,
 * and anything it cannot read, is returned as it came.
 */
export function plainValue(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const t = v.trim();
  if (!(t.startsWith("[") && t.endsWith("]")) && !(t.startsWith("{") && t.endsWith("}"))) return v;
  try {
    return JSON.parse(t.replace(/'/g, '"').replace(/\bNone\b/g, "null")
      .replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false").replace(/\bnan\b/g, "null"));
  } catch {
    return v;
  }
}

const fmt = (v: unknown): string => {
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString() : v.toFixed(2);
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (Array.isArray(v)) return `[${v.slice(0, 4).map(fmt).join(", ")}${v.length > 4 ? ", …" : ""}]`;
  if (typeof v === "object") return "{…}";
  return String(v);
};

/** "units 40 · bid 12.5" — a record's fields as one short line. */
export function fieldsLine(fields: Record<string, unknown>, limit = 6): string {
  const entries = Object.entries(fields);
  const shown = entries.slice(0, limit).map(([k, v]) => `${k.replace(/_/g, " ")} ${fmt(v)}`);
  if (entries.length > limit) shown.push(`+${entries.length - limit} more`);
  return shown.join(" · ");
}

/** Why there is nothing to show, said rather than rendered empty. */
export function emptyReason(
  trace: DecisionTrace | null,
  run: { rep_count_target?: number | null },
): string | null {
  if (!trace) return null;
  if (trace.expired) {
    return "This run's series were removed by retention, and its decision trace with them. Re-running reproduces it.";
  }
  if (trace.weeks.length === 0) {
    return (run.rep_count_target ?? 0) > 1
      ? "The engine keeps a decision trace only for an inspection run — one replication, full trace. This run had several."
      : "This run has no decision trace. One is kept for an inspection run computed on the server; a run computed in the browser, or before traces were kept, has none.";
  }
  return null;
}

// ── the story by act (multi-agent-coordination.md §11.1) ─────────────────────

/** The control tower's acts, in story order. */
export type Act = "prepare" | "sense" | "respond" | "recover" | "rehearse";
export const ACT_ORDER: readonly Act[] = ["prepare", "sense", "respond", "recover", "rehearse"];
export const ACT_LABELS: Record<Act, { title: string; hint: string }> = {
  prepare: { title: "Prepare", hint: "Before any trouble: decide what matters most and pay to protect it" },
  sense: { title: "Sense", hint: "Warnings about suppliers and risks, and orders customers have confirmed" },
  respond: { title: "Respond", hint: "The weekly plan: buying, production, overtime, expediting and the budget" },
  recover: { title: "Recover", hint: "Moving customer orders to fit what can be made, later or earlier" },
  rehearse: { title: "Rehearse", hint: "Trying each plan in the simulator before using it" },
};

const SUBJECT_ACT: Record<string, Act> = {
  prep: "prepare", prep_ranking: "prepare",
  eta: "sense", exposure: "sense", assessment: "sense", confirmation: "sense",
  pushout: "recover", pullin: "recover",
  rehearsal: "rehearse",
};
const OUTCOME_ACT: Record<string, Act> = {
  prep_funded: "prepare",
  orders_pushed_out: "recover", orders_pulled_in: "recover",
  plan_rehearsed: "rehearse",
};

/** The act an entry belongs to; anything not named above is the weekly response.
 *  A message carrying a preparedness action is Prepare whatever its subject, so
 *  a budget approval for a buffer files with the plan it funds. */
export function entryAct(e: ConversationEntry): Act {
  if (e.kind === "message") {
    if (SUBJECT_ACT[e.subject]) return SUBJECT_ACT[e.subject];
    return e.content && typeof e.content === "object" && "prep" in e.content ? "prepare" : "respond";
  }
  return OUTCOME_ACT[e.rationale] ?? "respond";
}


export interface ActSummary {
  act: Act;
  entries: number;
  outcomes: number;
  firstWeek: number | null;
}

export function actSummary(weeks: ConversationWeek[]): ActSummary[] {
  const acc = new Map<Act, ActSummary>(ACT_ORDER.map((a) => [a, { act: a, entries: 0, outcomes: 0, firstWeek: null }]));
  for (const w of weeks) {
    for (const e of w.entries) {
      const s = acc.get(entryAct(e))!;
      s.entries += 1;
      if (e.kind === "outcome") s.outcomes += 1;
      if (s.firstWeek === null || w.week < s.firstWeek) s.firstWeek = w.week;
    }
  }
  return ACT_ORDER.map((a) => acc.get(a)!);
}

/** Keep only one act's entries. */
export function filterByAct(weeks: ConversationWeek[], act: Act | null): ConversationWeek[] {
  if (!act) return weeks;
  const out: ConversationWeek[] = [];
  for (const w of weeks) {
    const entries = w.entries.filter((e) => entryAct(e) === act);
    if (entries.length) {
      out.push({ week: w.week, entries, messages: entries.filter((e) => e.kind === "message").length });
    }
  }
  return out;
}
