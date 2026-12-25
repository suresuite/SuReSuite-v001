// "Why did financial control refuse the extra microcontrollers in week 24?"
// (ai-agents.md section 35). The answer is in the run's own records: a
// refusal is a message with its reason in it. This skill finds the run, reads
// that week's refusals and says the reason, each with its citable ref. The
// agents follow fixed rules, so the reason IS the rule that fired; nothing is
// inferred, and what the records do not name is said to be not named.

import { AGENT_LABELS, readConversation, type ConversationRow } from "../traceTools.ts";
import type { ToolContext } from "../tools.ts";
import { callTool, dbOf, loadRecentRuns, loadRun, type Db, type RunRow, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { shortPart } from "./short.ts";

/** The names on the Control Tower. A mirror of TOWER_NAMES in
 * src/lib/sim/towerAgents.ts, held equal by eval/refusal_test.ts. */
export const TOWER_NAMES: Record<string, string> = {
  orchestrator: "Planning lead", risk: "Risk sensor", network_analyst: "Network analyst", procurement: "Procurement",
  production: "Production", sales: "Fulfillment", finance: "Financial control",
};

const REFUSED = /\b(?:refus\w*|reject\w*|declin\w*|den(?:y|ied|ies)|turn(?:s|ed)?\b[^?.!]{0,60}\bdown|say(?:s)?\s+no|said\s+no|block(?:s|ed)?|not\s+(?:approve|fund|allow|accept)\w*|didn'?t\s+(?:approve|fund|allow|accept))\b/i;
export const WHY = /\bwhy\b|\bfor\s+what\s+reason\b|\bwhat\s+(?:was|is)\s+the\s+reason\b/i;
/** "Why did they refuse more?" right after an answer about the agents. */
const THEY = /\bwhy\s+(?:did|have|do)\s+they\b/i;
/** Things a person or the platform refuses: not an agent's decision. */
const OTHER_THINGS = /\b(?:runs?|cards?|uploads?|files?|drafts?|models?|scenarios?|policy|policies|csv)\b/i;

/** Every name an agent goes by -> its ids in the trace, longest first. */
export const NAMES: ReadonlyArray<{ re: RegExp; ids: string[] }> = (() => {
  const ids = new Map<string, Set<string>>();
  const add = (name: string, id: string) => {
    const k = name.toLowerCase();
    if (!ids.has(k)) ids.set(k, new Set());
    ids.get(k)!.add(id);
  };
  for (const table of [TOWER_NAMES, AGENT_LABELS]) for (const [id, name] of Object.entries(table)) add(name, id);
  for (const n of ["finance", "finance agent", "financial controller", "finance control"]) add(n, "finance");
  return [...ids].sort((a, b) => b[0].length - a[0].length)
    .map(([k, v]) => ({ re: new RegExp(`\\b${k.replace(/\s+/g, "\\s+")}\\b`, "i"), ids: [...v] }));
})();

interface Match { agents: string[]; week: number | null; ref: string | null }

/** What a refused request asked for, as the engine's supply agent makes it. */
const ACTION: Record<string, string> = {
  alt: "extra from another supplier",
  buffer: "extra stock from the usual supplier",
  expedite_ship: "a faster shipment",
  expedite_transit: "faster transport",
  overtime: "overtime",
};
/** The rule behind each reason the engine records. */
const RULE: Record<string, string> = {
  "over budget": "approving it would have taken the spend above the weekly limit",
  "cost exceeds protected margin": "it would have cost more than the margin it protects",
};
/** The same rules as a sentence of their own, for the short answer. */
const SHORT_WHY: Record<string, string> = {
  "over budget": "It was over budget.",
  "cost exceeds protected margin": "It would have cost more than the margin it protects.",
};
export const nameOf = (id: string) => TOWER_NAMES[id] ?? AGENT_LABELS[id] ?? id;
const isRefusal = (r: ConversationRow) => r.what.startsWith("reject:");
export const list = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** The material of a week's refused orders. The refusal holds the engine's
 * own row number, not an id; the supply agent's messages of the same week
 * name ids. With one of each they are the same material. Otherwise null. */
export function refusedMaterial(week: ConversationRow[], refusals: ConversationRow[]): string | null {
  const own = new Set(refusals.map((r) => r.decision.material));
  if (own.size !== 1) return null;
  const v = [...own][0];
  if (typeof v === "string" && v) return v;
  if (typeof v !== "number" || !refusals.every((r) => r.decision.action === "alt" || r.decision.action === "buffer")) return null;
  const named = new Set(week.filter((r) => /^(?:cfp|accept): spare_capacity$/.test(r.what))
    .map((r) => r.decision.material).filter((m): m is string => typeof m === "string"));
  return named.size === 1 ? [...named][0] : null;
}

async function materialName(db: Db, projectId: string, id: string): Promise<string> {
  try {
    const { data } = await db.from("materials").select("material_id,name").eq("project_id", projectId).eq("material_id", id).maybeSingle();
    const name = (data as { name?: unknown } | null)?.name;
    return typeof name === "string" && name && name !== id ? `${name} (${id})` : id;
  } catch {
    return id;
  }
}

export const NO_MESSAGES = "They are kept for a one-replication server run with the planning agents on.";

/** The run whose recorded messages answer the question: the named one, else
 * the newest that holds a wanted message, else the newest with messages.
 * `among` limits the search (the order skill: runs of the thread's disruption). */
export async function runWithMessages(
  ctx: ToolContext, ref: string | null, wanted: (r: ConversationRow) => boolean = () => true,
  among: (r: RunRow) => boolean = () => true,
): Promise<{ run: RunRow; rows: ConversationRow[] } | "no_run" | null> {
  const db = dbOf(ctx);
  const recent = (await loadRecentRuns(db, ctx.projectId, 40)).filter((r) => r.status === "done");
  let tries: RunRow[];
  if (ref) {
    const one = recent.find((r) => r.id.startsWith(ref)) ?? (ref.length === 36 ? await loadRun(db, ctx.projectId, ref) : null);
    if (!one || one.status !== "done") return "no_run";
    tries = [one];
  } else {
    // Only a one-replication run keeps the agents' messages.
    tries = recent.filter((r) => r.rep_count_target <= 1 && among(r)).slice(0, 8);
  }
  let found: { run: RunRow; rows: ConversationRow[] } | null = null;
  for (const run of tries) {
    const rows = await readConversation(ctx, run.id);
    if (rows.length === 0) continue;
    if (rows.some(wanted)) return { run, rows };
    found ??= { run, rows };
  }
  return found;
}

export const refusalSkill: Skill = {
  id: "refusal",
  drafts: false,
  describe: "says why a planning agent refused something, from the run's recorded messages",
  example: "why did financial control refuse the extra order in week 24?",
  recognize(input: SkillInput): Match | null {
    const u = input.utterance;
    if (!WHY.test(u) || !REFUSED.test(u)) return null;
    const agents = NAMES.find((n) => n.re.test(u))?.ids ?? [];
    const wk = u.match(/\bweek\s*#?\s*(\d{1,3})\b/i);
    const last = input.history.filter((h) => h.role === "assistant").at(-1)?.content ?? "";
    const they = THEY.test(u) && !OTHER_THINGS.test(u) && /\bplanning agents\b/i.test(last);
    if (agents.length === 0 && !they && (!wk || OTHER_THINGS.test(u) || !/\b(?:was|were|agents?)\b/i.test(u))) return null;
    const ref = u.match(/\b([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{8})\b/i);
    return { agents, week: wk ? Number(wk[1]) : null, ref: ref ? ref[1].toLowerCase() : null };
  },
  async run(ctx, match): Promise<SkillResult> {
    const m = match as Match;
    const calls: SkillResult["calls"] = [];
    const db = dbOf(ctx);
    const say = (reply: string, outcome: string): SkillResult => ({ reply, parts: [], calls, outcome });
    const byAgent = (r: ConversationRow) => m.agents.length === 0 || m.agents.includes(r.from);
    const inWeek = (r: ConversationRow) => m.week === null || r.week === m.week;
    const found = await runWithMessages(ctx, m.ref, (r) => isRefusal(r) && byAgent(r) && inWeek(r));
    if (found === "no_run") return say(`Run ${m.ref} is not a finished run of this project, so there is nothing of it to read.`, "no_runs");
    if (!found) {
      return say(
        `${m.ref ? `Run ${m.ref.slice(0, 8)} has` : "No recent finished run of this project has"} recorded messages of the planning agents, so I can't say why one refused. ${NO_MESSAGES}`,
        "no_messages",
      );
    }
    const { run, rows } = found;
    const who = m.agents.length ? nameOf(m.agents[0]) : "a planning agent";
    const refusals = rows.filter((r) => isRefusal(r) && byAgent(r));
    const week = m.week ?? refusals[refusals.length - 1]?.week ?? null;
    const here = refusals.filter((r) => r.week === week);
    if (here.length === 0) {
      const weeks = [...new Set(refusals.map((r) => String(r.week)))];
      return say(
        `In run ${run.id.slice(0, 8)}, ${who === "a planning agent" ? "no planning agent" : `${who} did not`} ${who === "a planning agent" ? "refused" : "refuse"} anything` +
          `${m.week !== null ? ` in week ${m.week}` : ""}.` +
          (weeks.length ? ` It refused requests in ${weeks.length === 1 ? "week" : "weeks"} ${list(weeks.slice(0, 8))}${weeks.length > 8 ? " and later" : ""}.` : ""),
        "none_that_week",
      );
    }
    await callTool(calls, ctx, "get_agent_conversation", { run_id: run.id, week, ...(m.agents.length ? { agent: here[0].from } : {}) });

    const sender = nameOf(here[0].from);
    const reasons = [...new Set(here.map((r) => String(r.decision.reason ?? "")))].filter(Boolean);
    const id = refusedMaterial(rows.filter((r) => r.week === week), here);
    const material = id ? await materialName(db, ctx.projectId, id) : null;
    const asks = [...new Set(here.map((r) => String(r.decision.action ?? "")))].filter(Boolean).map((a) => ACTION[a] ?? a);
    const rounds = [...new Set(here.map((r) => Number(r.inputs.round)))].filter(Number.isFinite);
    const why = reasons.length === 0
      ? "The record gives no reason."
      : `The recorded reason is ${list(reasons.map((x) => `"${x}"${RULE[x] ? `: ${RULE[x]}` : ""}`))}.`;
    const said = here.length === 1 ? `[${here[0].ref}]` : `[${here[0].ref}] to [${here[here.length - 1].ref}]`;
    const reply = [
      `In week ${week} ${sender} refused ${asks.length ? list(asks) : "a request"}${material ? `, for ${material}` : ""} ${said}. ${why}`,
      rounds.length > 1 ? `The agents asked in ${rounds.length} rounds and got the same answer.` : "",
      material ? "" : "The records do not name the material.",
      `This is run ${run.id.slice(0, 8)}; the agents follow fixed rules, and the run records the reason, not the amount.`,
    ].filter(Boolean).join(" ");
    return {
      reply,
      parts: [{
        kind: "table",
        data: {
          columns: ["Message", "Round", "Asked for", "Answer"],
          rows: here.slice(0, 12).map((r) => [
            r.ref, r.inputs.round ?? "\u2014", ACTION[String(r.decision.action)] ?? String(r.decision.action ?? "\u2014"), String(r.decision.reason ?? "\u2014"),
          ]),
        },
      }, ...shortPart({
        text: reasons.length ? reasons.map((x) => SHORT_WHY[x] ?? `The recorded reason: ${x}.`).join(" ") : "The record gives no reason.",
        note: `${sender}, week ${week}, one simulated run`,
      })],
      calls,
      outcome: "answered",
    };
  },
};
