// "What did the planning agents do?" (ai-agents.md section 36). One run holds
// hundreds of messages between the agents. This skill tells them as a few
// steps in plain words: who did what in which week, each step with the ref of
// a message that says so. It counts and names; it infers no reason.

import type { ConversationRow } from "../traceTools.ts";
import { dbOf, callTool, type Db, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { list, nameOf, runWithMessages, NO_MESSAGES } from "./refusal.ts";
import { shortPart } from "./short.ts";

/** What they DID. "What did they say to each other?" wants the messages
 * themselves and stays with get_agent_conversation. */
const ASK = /\b(?:what|how)\s+(?:did|have|has)\s+(?:(?:the|our|my|these|those)\s+)?(?:planning\s+|ai\s+|supply\s+chain\s+)?agents?\b[^?.!]{0,40}\b(?:do|done|respond\w*|react\w*|act|decide\w*|agree\w*|coordinate\w*|interact\w*|work|solve\w*|handle\w*|help\w*|manage\w*)\b/i;
const MAX_WEEKS = 8;

interface Match { week: number | null; ref: string | null }
interface Step {
  week: number;
  who: string;
  did: string;
  ref: string;
  /** The step in a few words, when it belongs in the short answer. */
  short?: { kind: "saw" | "asked" | "approved"; text: string; supplier?: string };
}

export const num = (v: unknown) => Number.isFinite(Number(v)) ? Number(v) : 0;
const uniq = <T>(xs: T[]) => [...new Set(xs)];
export const units = (n: number) => `${Math.round(n).toLocaleString("en-US")} units`;
const weekList = (ws: number[]) => {
  const w = uniq(ws).sort((a, b) => a - b).map(String);
  return w.length === 1 ? `week ${w[0]}` : w.length <= MAX_WEEKS ? `weeks ${list(w)}` : `${w.length} weeks`;
};
export const supplierOf = (node: string) => node.startsWith("supplier:") ? node.slice(9) : null;

/** Supplier and material ids as names; the id where there is none. */
export async function names(db: Db, projectId: string): Promise<(id: unknown) => string> {
  const by = new Map<string, string>();
  for (const [table, key] of [["suppliers", "supplier_id"], ["materials", "material_id"]]) {
    try {
      const { data } = await db.from(table).select(`${key},name`).eq("project_id", projectId);
      for (const r of (data ?? []) as Array<Record<string, unknown>>) if (r.name) by.set(String(r[key]), String(r.name));
    } catch { /* the id is shown instead */ }
  }
  return (id) => by.get(String(id)) ?? String(id);
}

/** The run's messages as steps, in the order they first happened. */
export function agentSteps(rows: ConversationRow[], name: (id: unknown) => string): Step[] {
  const steps: Step[] = [];
  const add = (r: ConversationRow, who: string, did: string, short?: Step["short"]) => steps.push({ week: r.week, who, did, ref: r.ref, short });
  const of = (what: string) => rows.filter((r) => r.what === what);

  const prep = of("accept: prep");
  if (prep.length) {
    const stock = uniq(prep.filter((r) => r.decision.action === "buffer").map((r) => String(r.decision.material)));
    const other = uniq(prep.filter((r) => r.decision.action === "reserve").map((r) => String(r.decision.material)));
    const what = [
      stock.length ? `extra stock of ${stock.length <= 2 ? list(stock.map(name)) : `${stock.length} materials`}` : "",
      other.length ? `reserved capacity for ${list(other.slice(0, 3).map(name))}` : "",
    ].filter(Boolean);
    if (what.length) add(prep[0], nameOf(prep[0].from), `Approved ${list(what)}`);
  }

  // The engine reports an assessment only when it is "alerted" or "disrupted".
  const reports = of("inform: assessment").filter((r) => r.decision.supplier);
  const seen = new Set<string>();
  for (const r of reports) {
    const s = String(r.decision.supplier), alert = r.decision.status === "alerted";
    if (seen.has(`${s}|${alert}`) || (alert && seen.has(`${s}|false`))) continue;
    seen.add(`${s}|${alert}`);
    add(r, nameOf(r.from), alert ? `Passed on a disruption signal for ${name(s)}` : `Reported that ${name(s)} is disrupted`,
      alert ? undefined : { kind: "saw", text: `Saw that ${name(s)} is disrupted` });
  }
  const hit = new Set(reports.map((r) => String(r.decision.supplier)));

  // The first request to each other supplier, with what that supplier offered.
  const asked = new Set<string>();
  for (const r of of("cfp: spare_capacity")) {
    const key = `${r.to}|${r.decision.material}`, s = supplierOf(r.to);
    if (!s || hit.has(s) || asked.has(key)) continue;
    asked.add(key);
    const offer = rows.find((o) => o.what === "propose: spare_capacity" && o.from === r.to && o.week === r.week);
    add(r, nameOf(r.from), `Asked ${name(s)} for ${name(r.decision.material)}: ${units(num(r.decision.units))}` +
      (offer ? `. ${name(s)} offered ${units(num(offer.decision.spare_units))}` : ""),
      { kind: "asked", text: `Asked ${name(s)} to help`, supplier: r.to });
  }

  // Money counts from the first report: before it, approvals are routine.
  const from = Math.min(...reports.map((r) => r.week), Infinity);
  const later = (r: ConversationRow) => from === Infinity || r.week >= from;
  const yes = of("accept: approval").filter((r) => later(r) && num(r.decision.approved) > 0);
  if (yes.length) add(yes[0], nameOf(yes[0].from), `Approved the extra cost in ${weekList(yes.map((r) => r.week))}`, { kind: "approved", text: "Approved the extra cost" });

  const no = of("reject: approval").filter(later);
  if (no.length) {
    const why = uniq(no.map((r) => String(r.decision.reason ?? ""))).filter(Boolean);
    add(no[0], nameOf(no[0].from), `Refused more in ${weekList(no.map((r) => r.week))}${why.length ? `: ${list(why)}` : ""}`);
  }

  const got = of("confirm: order").filter((r) => r.decision.kind === "alt" && supplierOf(r.from));
  for (const s of uniq(got.map((r) => r.from))) {
    const mine = got.filter((r) => r.from === s);
    for (const m of uniq(mine.map((r) => String(r.decision.material)))) {
      const g = mine.filter((r) => String(r.decision.material) === m);
      add(g[0], name(supplierOf(s)), `Confirmed ${units(g.reduce((n, r) => n + num(r.decision.units), 0))} of ${name(m)} in ${weekList(g.map((r) => r.week))}`);
    }
  }
  return steps.sort((a, b) => a.week - b.week);
}

/** The answer in at most three short steps: what they saw, whom they asked (a
 * supplier that then delivered, when one did) and what was approved. */
export function shortSteps(steps: Step[], rows: ConversationRow[]): string[] {
  const helped = new Set(rows.filter((r) => r.what === "confirm: order" && r.decision.kind === "alt").map((r) => r.from));
  const of = (kind: string) => steps.filter((s) => s.short?.kind === kind);
  const asked = of("asked");
  return [of("saw")[0], asked.find((s) => helped.has(s.short!.supplier!)) ?? asked[0], of("approved")[0]]
    .filter((s) => s !== undefined).map((s) => s.short!.text);
}

export const agentsSkill: Skill = {
  id: "agents",
  drafts: false,
  describe: "tells in a few steps what the planning agents did in a run, from their recorded messages",
  example: "what did the planning agents do?",
  recognize(input: SkillInput): Match | null {
    const u = input.utterance;
    if (!ASK.test(u)) return null;
    const wk = u.match(/\bweek\s*#?\s*(\d{1,3})\b/i);
    const ref = u.match(/\b([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{8})\b/i);
    return { week: wk ? Number(wk[1]) : null, ref: ref ? ref[1].toLowerCase() : null };
  },
  async run(ctx, match): Promise<SkillResult> {
    const m = match as Match;
    const calls: SkillResult["calls"] = [];
    const db = dbOf(ctx);
    const say = (reply: string, outcome: string): SkillResult => ({ reply, parts: [], calls, outcome });
    const found = await runWithMessages(ctx, m.ref);
    if (found === "no_run") return say(`Run ${m.ref} is not a finished run of this project, so there is nothing of it to read.`, "no_runs");
    if (!found) return say(`${m.ref ? `Run ${m.ref.slice(0, 8)} has` : "No recent finished run of this project has"} recorded messages of the planning agents. ${NO_MESSAGES}`, "no_messages");
    const { run, rows } = found;
    const here = m.week === null ? rows : rows.filter((r) => r.week === m.week);
    const steps = agentSteps(here, await names(db, ctx.projectId));
    const messages = here.filter((r) => r.kind === "message").length;
    const when = m.week === null ? "" : ` in week ${m.week}`;
    const source = `This is run ${run.id.slice(0, 8)}, one replication; the agents follow fixed rules.`;
    if (!steps.length) return say(`The planning agents exchanged ${messages} messages${when}, and none of them prepared for or responded to a disruption. ${source}`, "nothing_to_tell");
    const brief = shortSteps(steps, here);
    await callTool(calls, ctx, "get_agent_conversation", { run_id: run.id, ...(m.week !== null ? { week: m.week } : {}) });
    return {
      reply: `The planning agents exchanged ${messages} messages${when}. ${steps.length === 1 ? "This is the step that matters" : `These are the ${steps.length} steps that matter`}. ${source}`,
      parts: [{
        kind: "table",
        data: { columns: ["Week", "Agent", "What it did", "Message"], rows: steps.map((s) => [s.week, s.who, s.did, s.ref]) },
      }, ...(brief.length ? shortPart({ text: "In short:", steps: brief, note: `One simulated run${when}, ${messages} messages` }) : [])],
      calls,
      outcome: "answered",
    };
  },
};
