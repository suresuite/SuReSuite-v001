// get_agent_conversation - the read half of "why did the agents do X in week
// N?" (ai-agents.md section 5.5; blueprint G23, facet 11).
//
// WHAT IT READS. An inspection run (one replication, computed by a worker)
// keeps its decision trace: every policy decision of the run, week by week,
// read through ONE RPC, run_decision_trace(p_user_id, p_run_id). The
// coordinating agents (policy "coordinated_planning", P-X.2) record each
// message they exchange as a record whose rationale is msg_<performative>,
// whose node is the sender and whose inputs name the receiver, the subject
// and the round; their other records are the outcomes the conversation led
// to. This tool returns those records as rows a reply can cite.
//
// WHAT IT NEVER DOES. It writes nothing, and it invents nothing: every cell
// is a field the trace holds (the sender, the receiver, the performative, the
// subject, the rationale code, the inputs and the decision as recorded), or
// the act this module derives from them by the table below. No sentence is
// written about a record here - explaining is the reply's job, and the
// declaration tells the model to cite the row it relies on.
//
// THE PROJECT CHECK IS THIS HANDLER'S. The RPC authorizes its reader against
// the run's OWN project; it does not know which project the chat is attached
// to. So the handler reads the run row with project_id = ctx.projectId first
// and answers "No run ... in this project." before the RPC is ever called
// (eval/fixtures/tools/get_agent_conversation.json TC-5).
//
// EVERY EMPTY STATE IS SAID. A run that is not finished, a run whose series
// retention removed, a run with several replications (the engine keeps a
// trace for an inspection run only), a run with no trace at all, a trace
// with no coordinating-agent record, and a filter that matches nothing each
// answer with their own sentence - never with an empty table. The wording
// follows the Simulation Lab's own (src/lib/sim/decisionTrace.ts emptyReason).
//
// A MIRROR, HELD EQUAL. A Deno function cannot import from src/, so the
// act mapping and the agents' display names below restate the front end's
// tables. eval/agent_conversation_test.ts reads src/lib/sim/decisionTrace.ts
// as text and compares every entry, so the chat and the page cannot file one
// message under two acts.

import {
  registerToolHandler,
  type ToolContext,
  type ToolDeclaration,
  type ToolEnvelope,
} from "./tools.ts";
import { agentGate, offEverySurface, PERSONA_GATE, SKILL_GATE, type SurfaceGate } from "./surfaceGate.ts";
import { cutListNote } from "./draftTools.ts";
import type { Db } from "./skills/common.ts";

export const AGENT_CONVERSATION_TOOL = "get_agent_conversation";

/** The policy whose records are the coordinating agents' (P-X.2). */
export const COORDINATION_POLICY_ID = "coordinated_planning";
const MSG_PREFIX = "msg_";

// ── the mirrors (held equal to src/lib/sim/decisionTrace.ts) ────────────────

export type Act = "prepare" | "sense" | "respond" | "recover" | "rehearse";
export const ACT_ORDER: readonly Act[] = ["prepare", "sense", "respond", "recover", "rehearse"];

/** A message's subject -> its act. Anything not named is the weekly response. */
export const SUBJECT_ACT: Record<string, Act> = {
  prep: "prepare", prep_ranking: "prepare",
  eta: "sense", exposure: "sense", assessment: "sense", confirmation: "sense",
  pushout: "recover", pullin: "recover",
  rehearsal: "rehearse",
};

/** An outcome's rationale code -> its act. Anything not named is the response. */
export const OUTCOME_ACT: Record<string, Act> = {
  prep_funded: "prepare",
  orders_pushed_out: "recover", orders_pulled_in: "recover",
  plan_rehearsed: "rehearse",
};

/** The roster's display names: what a user calls an agent. Used ONLY to match
 * the `agent` argument; the rows carry the ids the trace recorded. */
export const AGENT_LABELS: Record<string, string> = {
  orchestrator: "Orchestrator agent",
  risk: "Risk agent",
  mapping: "Mapping agent",
  supply: "Supply agent",
  fulfillment: "Fulfillment agent",
  finance: "Approval agent",
  central_planner: "Central planner",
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

// ── the trace, typed defensively ────────────────────────────────────────────

export interface TraceRecord {
  week: number;
  policy: string;
  node_kind: string;
  node: string;
  rationale: string;
  inputs: Record<string, unknown>;
  decision: Record<string, unknown>;
}

export interface DecisionTrace {
  weeks: Array<{ week: number; records: TraceRecord[] }>;
  record_count: number;
  dropped: number;
  expired: boolean;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The RPC's jsonb as a trace; a malformed week or record is dropped (the
 * front end's normalizeTrace rule). */
export function normalizeTrace(raw: unknown): DecisionTrace {
  const r = isRecord(raw) ? raw : {};
  const weeks: DecisionTrace["weeks"] = [];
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
    weeks,
    record_count: Number(r.record_count) || weeks.reduce((n, w) => n + w.records.length, 0),
    dropped: Number(r.dropped) || 0,
    expired: r.expired === true,
  };
}

// ── the conversation ────────────────────────────────────────────────────────

export interface ConversationRow {
  /** The citation key: the week and the record's place (from 1) among that
   * week's coordinating-agent records, in recorded order. Independent of any
   * filter, so the same record always has the same ref. */
  ref: string;
  week: number;
  act: Act;
  kind: "message" | "outcome";
  from: string;
  to: string;
  what: string;
  inputs: Record<string, unknown>;
  decision: Record<string, unknown>;
}

/** The act a record belongs to (the front end's entryAct): a message by its
 * subject, or Prepare when its content carries a preparedness action; an
 * outcome by its rationale code; anything else is the weekly response. */
export function recordAct(rec: TraceRecord): Act {
  if (rec.rationale.startsWith(MSG_PREFIX)) {
    const subject = String(rec.inputs.subject ?? "");
    if (SUBJECT_ACT[subject]) return SUBJECT_ACT[subject];
    return "prep" in rec.decision ? "prepare" : "respond";
  }
  return OUTCOME_ACT[rec.rationale] ?? "respond";
}

/** Every coordinating-agent record of the trace as a row, in recorded order. */
export function conversationRows(trace: DecisionTrace): ConversationRow[] {
  const out: ConversationRow[] = [];
  for (const w of trace.weeks) {
    let k = 0;
    for (const rec of w.records) {
      if (rec.policy !== COORDINATION_POLICY_ID) continue;
      k += 1;
      const message = rec.rationale.startsWith(MSG_PREFIX);
      out.push({
        ref: `w${w.week}#${k}`,
        week: w.week,
        act: recordAct(rec),
        kind: message ? "message" : "outcome",
        from: rec.node,
        to: message ? String(rec.inputs.receiver ?? "") : "",
        what: message
          ? `${rec.rationale.slice(MSG_PREFIX.length)}: ${String(rec.inputs.subject ?? "")}`
          : rec.rationale,
        inputs: rec.inputs,
        decision: rec.decision,
      });
    }
  }
  return out;
}

const fold = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, " ");

/** Does a row involve this agent - as sender, receiver or the node that
 * acted - named by its id or by its display name, case-insensitively? */
export function rowInvolves(row: ConversationRow, agent: string): boolean {
  const want = fold(agent);
  return [row.from, row.to].filter(Boolean).some((id) => fold(id) === want || fold(agentLabel(id)) === want);
}

/** One record's inputs and decision as compact JSON, cut at this length. */
export const DETAIL_MAX = 400;
function detailOf(row: ConversationRow): string {
  const text = JSON.stringify({ inputs: row.inputs, decision: row.decision });
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX)}... (cut at ${DETAIL_MAX} of ${text.length} characters)` : text;
}

// ── the declaration ─────────────────────────────────────────────────────────

export const ROWS_DEFAULT = 30;
export const ROWS_MAX = 60;

export const getAgentConversationDeclaration: ToolDeclaration = {
  name: "get_agent_conversation",
  description:
    "Read what the coordinating agents of ONE simulation run said and did, from the run's recorded decision trace: one row per " +
    "message (who told whom what) or outcome (what was then done), in recorded order, with the week, the story act " +
    "(prepare, sense, respond, recover, rehearse) and the record's own inputs and decision. Use it for 'why did the agents do X " +
    "in week N?'. A trace exists only for a finished inspection run (one replication, computed on the server); when there is " +
    "none the answer says why - repeat that reason, do not guess. Rules for your reply: cite the ref of every row you rely on, " +
    "in square brackets, e.g. [w26#3]; say that these agents follow fixed rules (they are not AI and do not learn); never state " +
    "a number, a name or a reason that is not in a row; if the rows do not answer the question, say so.",
  parameters: {
    type: "object",
    properties: {
      run_id: { type: "string", description: "The simulation_runs id (a uuid) of the run to read." },
      week: { type: "number", description: "Only this week of the run." },
      from_week: { type: "number", description: "Only this week and later." },
      to_week: { type: "number", description: "Only this week and earlier." },
      agent: {
        type: "string",
        description:
          "Only rows this agent sent, received or acted in: its id as the rows show it (procurement, finance, supplier:B) or its " +
          "plain name (Supply agent). Case-insensitive.",
      },
      act: {
        type: "string",
        enum: ["prepare", "sense", "respond", "recover", "rehearse"],
        description: "Only rows of this act of the story.",
      },
      limit: { type: "number", description: "Max rows (1-60). Default 30." },
    },
    required: ["run_id"],
  },
};

// ── the handler ─────────────────────────────────────────────────────────────

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every gate that puts the tool on a surface (surfaceGate.ts): the persona's
 * coverage reads, the two routed agents that declare it, the Report Builder
 * (which reads the rows to cite them in an escalation, and whose run brief and
 * escalation print them at render time), and the explain skill, which runs it in code. */
const AGENT_CONVERSATION_GATES: ReadonlyArray<SurfaceGate> = [
  PERSONA_GATE, agentGate("vv-analyst"), agentGate("experiment-designer"), agentGate("report-builder"), SKILL_GATE,
];

const text = (data: string, note: "error" | "empty"): ToolEnvelope => ({
  kind: "text",
  data,
  meta: { tool: AGENT_CONVERSATION_TOOL, row_count: 0, note },
});

/** A week argument: a whole number from 0, or the refusal naming it. */
function weekArg(args: Record<string, unknown>, name: string): number | null | string {
  const v = args[name];
  if (v === undefined || v === null) return null;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) return `${name} must be a whole week number, 0 or more.`;
  return v;
}

/** Why a finished run has nothing to show, or null when it has a trace. The
 * meaning is the Simulation Lab's (src/lib/sim/decisionTrace.ts emptyReason). */
export function emptyTraceReason(runId: string, trace: DecisionTrace, repCountTarget: number): string | null {
  if (trace.expired) {
    return `Run ${runId} no longer has a decision trace: its weekly series were removed by retention, and the trace with them. ` +
      `Run the same scenario again with one replication to reproduce it.`;
  }
  if (trace.weeks.length > 0) return null;
  if (repCountTarget > 1) {
    return `Run ${runId} has no decision trace: the engine keeps one only for an inspection run - one replication, full trace - ` +
      `and this run had ${repCountTarget} replications. Run the same scenario with one replication to record the agents' conversation.`;
  }
  return `Run ${runId} has no decision trace. One is kept for an inspection run computed on the server; a run computed in the ` +
    `browser, or before traces were kept, has none. Run the scenario again on the server with one replication to record it.`;
}

async function getAgentConversation(args: Record<string, unknown>, ctx: ToolContext): Promise<ToolEnvelope> {
  const tool = AGENT_CONVERSATION_TOOL;
  const off = offEverySurface(tool, AGENT_CONVERSATION_GATES);
  if (off) return off;
  const db = ctx.supabase as unknown as Db;
  try {
    const runId = typeof args.run_id === "string" ? args.run_id.trim() : "";
    if (!runId) return text("run_id is required: the uuid of the run to read.", "error");
    if (!uuidRe.test(runId)) return text("run_id must be a uuid.", "error");

    const week = weekArg(args, "week");
    const fromArg = weekArg(args, "from_week");
    const toArg = weekArg(args, "to_week");
    for (const v of [week, fromArg, toArg]) if (typeof v === "string") return text(v, "error");
    if (week !== null && (fromArg !== null || toArg !== null)) {
      return text("Pass week for one week, or from_week / to_week for a range - not both.", "error");
    }
    const from = (week ?? fromArg) as number | null;
    const to = (week ?? toArg) as number | null;
    if (from !== null && to !== null && from > to) return text("from_week must not be after to_week.", "error");

    const act = typeof args.act === "string" && args.act ? args.act : null;
    if (act !== null && !(ACT_ORDER as readonly string[]).includes(act)) {
      return text(`act must be one of: ${ACT_ORDER.join(", ")}.`, "error");
    }
    const agent = typeof args.agent === "string" && args.agent.trim() ? args.agent.trim() : null;
    const rawLimit = typeof args.limit === "number" ? args.limit : Number(args.limit);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(ROWS_MAX, Math.floor(rawLimit))) : ROWS_DEFAULT;

    // The run must be THIS project's - checked here, before the RPC (header).
    const { data: runRow, error: runError } = await db
      .from("simulation_runs")
      .select("id,project_id,status,rep_count_target")
      .eq("id", runId)
      .eq("project_id", ctx.projectId)
      .maybeSingle();
    if (runError) throw new Error(runError.message);
    const run = runRow as { id: string; status?: unknown; rep_count_target?: unknown } | null;
    if (!run) return text(`No run ${runId} in this project.`, "empty");

    const status = String(run.status ?? "");
    if (status !== "done") {
      return text(
        `Run ${runId} is not finished (its status is "${status || "unknown"}"), so there is no decision trace of it to read. ` +
          `A trace is recorded when an inspection run completes; ask again once the run is done, or run the scenario again if it failed.`,
        "empty",
      );
    }

    const { data: raw, error } = await db.rpc("run_decision_trace", { p_user_id: ctx.userId, p_run_id: runId });
    if (error) throw new Error(error.message);
    const trace = normalizeTrace(raw);

    const why = emptyTraceReason(runId, trace, Number(run.rep_count_target ?? 0));
    if (why) return text(why, "empty");

    const all = conversationRows(trace);
    if (all.length === 0) {
      return text(
        `Run ${runId} has a decision trace (${trace.record_count} records), and none of them is a coordinating agent's: the run's ` +
          `policies did not include coordinated planning, so no agents exchanged messages in it. Run a scenario whose policy ` +
          `configuration uses coordinated planning to record a conversation.`,
        "empty",
      );
    }

    const matched = all.filter((r) =>
      (from === null || r.week >= from) && (to === null || r.week <= to) &&
      (act === null || r.act === act) && (agent === null || rowInvolves(r, agent))
    );
    if (matched.length === 0) {
      const asked = [
        week !== null ? `week ${week}` : "",
        week === null && from !== null ? `from week ${from}` : "",
        week === null && to !== null ? `to week ${to}` : "",
        agent !== null ? `agent ${JSON.stringify(agent)}` : "",
        act !== null ? `act ${act}` : "",
      ].filter(Boolean).join(", ");
      const agents = [...new Set(all.flatMap((r) => [r.from, r.to]).filter(Boolean))].sort();
      const AGENTS_SHOWN = 20;
      return text(
        `No message or outcome of run ${runId} matches ${asked}. The run's coordinating agents recorded ${all.length} ` +
          `messages and outcomes in weeks ${all[0].week}-${all[all.length - 1].week}; the names in them are: ` +
          `${agents.slice(0, AGENTS_SHOWN).join(", ")}${agents.length > AGENTS_SHOWN ? `, and ${agents.length - AGENTS_SHOWN} more` : ""}. ` +
          `Nothing matching was recorded - do not infer what was said.`,
        "empty",
      );
    }

    const shown = matched.slice(0, limit);
    const cut = cutListNote(
      shown.length,
      matched.length,
      "messages and outcomes (in recorded order)",
      limit < ROWS_MAX
        ? `narrow by week, agent or act, or pass a larger limit (up to ${ROWS_MAX})`
        : "narrow by week, agent or act",
    );
    const partial = trace.dropped > 0
      ? `partial trace: the engine stopped recording at its per-run cap, and ${trace.dropped} later records of this run were not kept.`
      : "";
    const note = [partial, cut].filter(Boolean).join(" ");
    return {
      kind: "table",
      data: {
        columns: ["ref", "week", "act", "kind", "from", "to", "what", "detail"],
        rows: shown.map((r) => [r.ref, r.week, r.act, r.kind, r.from, r.to || "-", r.what, detailOf(r)]),
      },
      meta: { tool, row_count: shown.length, ...(note ? { note } : {}) },
    };
  } catch (e) {
    console.warn("get_agent_conversation failed:", (e as Error).message);
    return text("Agent-conversation read failed.", "error");
  }
}

/** A run's coordinating-agent records, in recorded order; [] when it has none
 * or they cannot be read. The caller has checked that the run is this
 * project's; the RPC checks the reader. */
export async function readConversation(ctx: ToolContext, runId: string): Promise<ConversationRow[]> {
  try {
    const { data, error } = await (ctx.supabase as unknown as Db).rpc("run_decision_trace", { p_user_id: ctx.userId, p_run_id: runId });
    return error ? [] : conversationRows(normalizeTrace(data));
  } catch {
    return [];
  }
}

/** Has this finished run a trace with a coordinating-agent record in the
 * asked week (any week when null)? The explain skill asks before it calls the
 * tool, so it can say the true reason when there is nothing to read. Never
 * throws: a failed read is "unknown", said as such by the caller. */
export async function agentConversationState(
  ctx: ToolContext,
  run: { id: string; rep_count_target: number },
  week: number | null,
): Promise<{ rows: number; inWeek: number; reason: string | null }> {
  try {
    const db = ctx.supabase as unknown as Db;
    const { data, error } = await db.rpc("run_decision_trace", { p_user_id: ctx.userId, p_run_id: run.id });
    if (error) return { rows: 0, inWeek: 0, reason: "its decision trace could not be read just now" };
    const trace = normalizeTrace(data);
    if (trace.expired) return { rows: 0, inWeek: 0, reason: "its decision trace was removed by retention with the run's weekly series (re-running reproduces it)" };
    if (trace.weeks.length === 0) {
      return {
        rows: 0,
        inWeek: 0,
        reason: run.rep_count_target > 1
          ? `it had ${run.rep_count_target} replications, and the engine keeps a decision trace only for an inspection run (one replication)`
          : "it has no decision trace (one is kept for a one-replication run computed on the server)",
      };
    }
    const all = conversationRows(trace);
    if (all.length === 0) {
      return { rows: 0, inWeek: 0, reason: "its decision trace holds no coordinating-agent records (the run did not use coordinated planning)" };
    }
    return { rows: all.length, inWeek: week === null ? all.length : all.filter((r) => r.week === week).length, reason: null };
  } catch {
    return { rows: 0, inWeek: 0, reason: "its decision trace could not be read just now" };
  }
}

registerToolHandler("get_agent_conversation", getAgentConversation, getAgentConversationDeclaration);
