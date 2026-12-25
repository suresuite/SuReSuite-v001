// "Why did procurement order from Orrin?" (ai-agents.md section 38). The
// answer is in the messages the planning agents recorded: this skill finds
// the run the conversation is about, reads the week of the order and gives
// the reason in at most four steps, each with its week and message refs.
// A step that is not in the records is left out, and no reason is inferred.

import { ANSWER_CARD_VERSION, type AnswerCardData } from "../../_shared/answerCard.ts";
import type { BriefAction, BriefStep } from "../../_shared/decisionBrief.ts";
import { engineTargetOf } from "../../_shared/disruptionRules.ts";
import type { ConversationRow } from "../traceTools.ts";
import type { ToolContext } from "../tools.ts";
import { loadSuppliers, parseWhatIf, resolveTarget, WHATIF_RULE } from "../whatIf.ts";
import { names, num, supplierOf, units } from "./agents.ts";
import { answerPart, answerPersona, methodSummary } from "./answer.ts";
import { callTool, dbOf, followedModelId, loadRecentRuns, runKindLabel, type Db, type RunRow, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { disruptionSubject } from "./disruptionSubject.ts";
import { list, nameOf, NAMES, NO_MESSAGES, runWithMessages, WHY } from "./refusal.ts";

// ── the question ────────────────────────────────────────────────────────────

const FROM = /\b(?:order(?:ed|ing)?|re-?order(?:ed)?|buy|bought|purchased?|sourced?|get|got)\b[^?.!]{0,60}?\bfrom\s+([^?!]+)/i;
const PICK = /\b(?:choose|chose|chosen|pick(?:ed)?|select(?:ed)?|ask(?:ed)?|contact(?:ed)?|use(?:d)?|(?:switch(?:ed)?|turn(?:ed)?|go|went)\s+to)\s+([^?!]+)/i;
const ANY_AGENT = /\b(?:the|our|planning|ai|supply\s+chain)\s+agents?\b/i;
/** "the other supplier": the one asked because the usual one could not deliver. */
const OTHER = /^(?:an?\s+|the\s+)?(?:other|another|alternative|second|new)\s+(?:supplier|source)\b/i;
/** Where the supplier's name ends in the question. */
const TAIL = /(?:\s+(?:in|at|during|for|instead|rather|over|and|when|while|after|before|on|by|with|as)\b|[,;:(]|['\u2019]s\b).*$/i;

/** "Why did it ask X in week 24" is about week 24's request; "why did it order
 * from X in week 24" may also mean the order that arrived in week 24. */
const ASKED = /\b(?:ask|contact)(?:ed)?\b/i;

interface Match { agents: string[]; supplier: string; week: number | null; ref: string | null; asked: boolean }

function readQuestion(u: string): Match | null {
  if (!WHY.test(u) || u.length > 300) return null;
  const from = FROM.exec(u), m = from ?? PICK.exec(u);
  if (!m) return null;
  const before = u.slice(0, m.index);
  const agents = NAMES.find((n) => n.re.test(before))?.ids ?? [];
  if (agents.length === 0 && !ANY_AGENT.test(before)) return null;
  const said = m[1].replace(/[.\s]+$/, "").replace(TAIL, "").trim();
  const supplier = OTHER.test(said) ? said : said.replace(/^(?:the\s+)?supplier\s+/i, "").replace(/^["'`]+|["'`]+$/g, "");
  if (!supplier || NAMES.some((n) => n.re.test(supplier))) return null;
  // "choose the cautious plan" is no supplier: after these verbs a name must look like one.
  if (!from && !OTHER.test(said) && !/^[A-Z0-9]/.test(supplier) && !/^(?:the\s+)?supplier\s/i.test(said)) return null;
  const wk = u.match(/\bweek\s*#?\s*(\d{1,3})\b/i);
  const ref = u.match(/\b([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{8})\b/i);
  return { agents, supplier, week: wk ? Number(wk[1]) : null, ref: ref ? ref[1].toLowerCase() : null, asked: !from && ASKED.test(m[0]) };
}

// ── the run ─────────────────────────────────────────────────────────────────

/** One disruption of a supplier, in the engine's weeks. */
interface Hit { supplier: string; start: number; weeks: number; pct: number }
type Hits = (r: RunRow) => Hit[];

/** Every supplier disruption of a schedule, as the engine reads it. */
export function supplierHits(schedule: unknown, supplierIds: ReadonlySet<string>): Hit[] {
  return (Array.isArray(schedule) ? schedule as Array<Record<string, unknown>> : []).flatMap((e) => {
    const t = engineTargetOf(String(e.target ?? e.target_id ?? ""), supplierIds, WHATIF_RULE);
    if (t.kind !== "supplier") return [];
    return [{
      supplier: String(t.id),
      start: e.start_day != null ? Math.round(Number(e.start_day) / 7) : Number(e.start_week ?? 0),
      weeks: e.duration_days != null ? Math.round(Number(e.duration_days) / 7) : Number(e.duration_weeks ?? 0),
      pct: Number(e.magnitude_pct ?? WHATIF_RULE.full_outage_pct),
    }];
  });
}

export const weeksOf = (h: { start: number; weeks: number }): string =>
  h.weeks <= 1 ? `week ${h.start}` : `weeks ${h.start}\u2013${h.start + h.weeks - 1}`;

/** "week 22", "weeks 22, 23 and 37\u201345": three or more in a row as a range. */
export function inWeeks(weeks: number[]): string {
  const runs: number[][] = [];
  for (const w of [...new Set(weeks)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && last.at(-1) === w - 1) last.push(w);
    else runs.push([w]);
  }
  const said = runs.flatMap((r) => (r.length > 2 ? [`${r[0]}\u2013${r.at(-1)}`] : r.map(String)));
  return `${said.length === 1 && !said[0].includes("\u2013") ? "week" : "weeks"} ${list(said)}`;
}

/** The disruptions of each recent run: its own record, else its scenario's. */
async function runHits(db: Db, projectId: string, supplierIds: ReadonlySet<string>): Promise<Hits> {
  const runs = await loadRecentRuns(db, projectId, 40);
  const ids = [...new Set(runs.filter((r) => !r.disruption_schedule && r.scenario_id).map((r) => String(r.scenario_id)))];
  const by = new Map<string, unknown>();
  if (ids.length) {
    try {
      const { data } = await db.from("scenarios").select("id,disruption_schedule").in("id", ids);
      for (const s of (data ?? []) as Array<Record<string, unknown>>) by.set(String(s.id), s.disruption_schedule);
    } catch { /* that run's disruption is then not known, and not claimed */ }
  }
  return (r) => supplierHits(r.disruption_schedule ?? by.get(String(r.scenario_id)), supplierIds);
}

interface Asked { supplier: string; start: number | null; weeks: number | null }
const same = (a: Asked, hits: Hit[]): boolean =>
  hits.length === 1 && hits[0].supplier === a.supplier &&
  (a.start === null || hits[0].start === a.start) && (a.weeks === null || hits[0].weeks === a.weeks);

// ── one request to a supplier, and what came of it ──────────────────────────

interface Request {
  week: number;
  round: number;
  material: string;
  asked: ConversationRow | null;
  offer: ConversationRow | null;
  accept: ConversationRow | null;
  approval: ConversationRow | null;
  refusal: ConversationRow | null;
  confirm: ConversationRow | null;
}
const isOrder = (q: Request): boolean => !!q.accept && !q.refusal && (!!q.approval || !!q.confirm);
const matOf = (r: ConversationRow) => String(r.decision.material);

/** Every request to one supplier, week by week; of a week's rounds the last,
 * which is the one the plan was made from. */
export function requestsTo(rows: ConversationRow[], supplier: string): Request[] {
  const node = `supplier:${supplier}`;
  const out = new Map<string, Request>();
  const mine = rows.filter((r) => (r.what === "cfp: spare_capacity" || r.what === "accept: spare_capacity") && r.to === node);
  const assessed = (r: ConversationRow) => r.what === "inform: assessment" && String(r.decision.supplier) === supplier;
  const answerTo = (r: ConversationRow, there: (x: ConversationRow) => boolean): ConversationRow | null => {
    const next = rows.slice(rows.indexOf(r) + 1).find((x) => there(x) &&
      ((x.what === "propose: spare_capacity" && x.from === node) || (x.what === "cfp: spare_capacity" && x.to === node)));
    return next?.what.startsWith("propose") ? next : null;
  };
  for (const r of mine) {
    const round = num(r.inputs.round), material = matOf(r), key = `${r.week}|${material}`;
    const there = (x: ConversationRow) => x.week === r.week && num(x.inputs.round) === round;
    const have = out.get(key);
    if (have && have.round === round) {
      if (r.what.startsWith("accept")) have.accept = r;
      continue;
    }
    out.set(key, {
      week: r.week, round, material,
      asked: r.what.startsWith("cfp") ? r : null,
      accept: r.what.startsWith("accept") ? r : null,
      // An offer names no material: it answers the request it follows.
      offer: r.what.startsWith("cfp") ? answerTo(r, there) : null,
      approval: null, refusal: null, confirm: null,
    });
  }
  for (const q of out.values()) {
    if (!q.accept) continue;
    const week = rows.filter((x) => x.week === q.week), round = week.filter((x) => num(x.inputs.round) === q.round);
    // Extra stock from a supplier with a signal of its own is a "buffer"; from
    // any other supplier it is an "alt". Financial control answers by that word.
    const kind = week.some(assessed) ? "buffer" : "alt";
    const rivals = round.filter((x) =>
      x.what === "accept: spare_capacity" &&
      (kind === "buffer") === week.some((a) => a.what === "inform: assessment" && `supplier:${a.decision.supplier}` === x.to)
    );
    const no = round.filter((x) => x.what === "reject: approval" && x.decision.action === kind);
    // A refusal names the material by the engine's row number, so it is this
    // request's only when every request of its kind was refused.
    if (no.length > 0 && no.length >= rivals.length) q.refusal = no[0];
    if (no.length === 0) q.approval = round.find((x) => x.what === "accept: approval" && num(x.decision.approved) > 0) ?? null;
    const plan = week.filter((x) => x.what === "inform: plan").pop();
    if (plan && !q.refusal) {
      q.confirm = rows.find((x) => x.what === "confirm: order" && x.from === node && matOf(x) === q.material &&
        x.decision.kind === kind && x.week === num(plan.decision.effective_from)) ?? null;
    }
  }
  return [...out.values()].sort((a, b) => a.week - b.week);
}

/** The request the question is about. */
function pick(all: Request[], week: number | null, asked: boolean): Request | null {
  const orders = all.filter(isOrder);
  if (week === null) return orders[0] ?? all[0] ?? null;
  if (asked) return all.find((q) => q.week === week) ?? null;
  return orders.find((q) => q.week === week) ?? orders.find((q) => q.confirm?.week === week) ?? all.find((q) => q.week === week) ?? null;
}

// ── the steps ───────────────────────────────────────────────────────────────

interface Step { week: number; did: string; refs: string[] }
interface Reason { steps: Step[]; headline: string }

/** Who supplies each material, from the project's own lanes. */
async function suppliersOf(db: Db, projectId: string, material: string): Promise<Set<string>> {
  try {
    const { data } = await db.from("inbound_logistics").select("supplier_id,material_id").eq("project_id", projectId).eq("material_id", material);
    return new Set(((data ?? []) as Array<Record<string, unknown>>).map((r) => String(r.supplier_id)));
  } catch {
    return new Set();
  }
}

/** The reason for one request, from the records of its week. */
export function reasonFor(q: Request, supplier: string, rows: ConversationRow[], sources: ReadonlySet<string>, name: (id: unknown) => string): Reason {
  const week = rows.filter((r) => r.week === q.week);
  const who = nameOf((q.asked ?? q.accept)!.from), other = name(supplier), part = name(q.material);
  const steps: Step[] = [];
  const to = (r: ConversationRow) => supplierOf(r.to);

  // 1 The signal or the disruption at the supplier of THIS material.
  const usedFor = (s: string) => sources.has(s) || rows.some((r) => r.what === "cfp: spare_capacity" && to(r) === s && matOf(r) === q.material);
  const cause = week.find((r) => r.what === "inform: assessment" && r.decision.supplier && usedFor(String(r.decision.supplier))) ?? null;
  const usual = cause ? String(cause.decision.supplier) : null;
  const signal = cause?.decision.status === "alerted";
  if (cause && usual) {
    steps.push({
      week: q.week, refs: [cause.ref],
      did: signal ? `${nameOf(cause.from)} passed on a disruption signal for ${name(usual)}` : `${nameOf(cause.from)} reported that ${name(usual)} is disrupted`,
    });
  }

  // 2 The request to that supplier, and its answer.
  const first = usual && usual !== supplier ? requestsTo(rows, usual).find((x) => x.week === q.week && x.material === q.material && x.round === q.round) : undefined;
  if (first?.asked && first.offer) {
    steps.push({
      week: q.week, refs: [first.asked.ref, first.offer.ref],
      did: `${who} asked ${name(usual)} for ${units(num(first.asked.decision.units))} of ${part}. ${name(usual)} offered ${units(num(first.offer.decision.spare_units))}`,
    });
  }

  // 3 The request to the supplier in the question, and its offer.
  if (q.asked) {
    steps.push({
      week: q.week, refs: [q.asked.ref, ...(q.offer ? [q.offer.ref] : [])],
      did: `${who} asked ${other} for ${units(num(q.asked.decision.units))} of ${part}` +
        (q.offer ? `. ${other} offered ${units(num(q.offer.decision.spare_units))}` : ""),
    });
  }

  // 4 The order, its approval and the supplier's confirmation.
  if (q.accept) {
    const money = q.approval ?? q.refusal;
    steps.push({
      week: q.week, refs: [q.accept.ref, ...(money ? [money.ref] : []), ...(q.confirm ? [q.confirm.ref] : [])],
      did: `${who} accepted ${units(num(q.accept.decision.units))}` +
        (q.approval ? `, and ${nameOf(q.approval.from)} approved the extra cost` : "") +
        (q.refusal ? `, but ${nameOf(q.refusal.from)} refused the extra cost${q.refusal.decision.reason ? ` ("${q.refusal.decision.reason}")` : ""}` : "") +
        (q.confirm ? `. ${other} confirmed ${units(num(q.confirm.decision.units))} in week ${q.confirm.week}` : ""),
    });
  }

  let because = " The records of that week name no disruption signal and no disruption, so I state no reason.";
  if (cause && usual === supplier) because = signal ? `, after a disruption signal for ${other} itself.` : `, while ${other} was disrupted.`;
  else if (cause && usual) {
    const share = first?.asked && first.offer
      ? ` and offered ${num(first.offer.decision.spare_units) === 0 ? "none" : `only ${units(num(first.offer.decision.spare_units))}`} of the ${units(num(first.asked.decision.units))} procurement asked for`
      : "";
    because = `, because ${name(usual)} ${signal ? "had a disruption signal" : "was disrupted"}${share}.`;
  }
  const stop = because.startsWith(",") ? "" : ".";
  if (isOrder(q)) return { steps, headline: `${who} ordered ${units(num(q.accept!.decision.units))} of ${part} from ${other} in week ${q.week}${stop}${because}` };
  const end = q.refusal
    ? `${nameOf(q.refusal.from)} refused the extra cost`
    : q.offer && num(q.offer.decision.spare_units) === 0
    ? `${other} offered none`
    : "the records show no order";
  return { steps, headline: `${who} asked ${other} for ${part} in week ${q.week}${stop}${because.replace(/\.$/, "")}. It did not order: ${end}.` };
}

// ── the next question ───────────────────────────────────────────────────────

/** Under a Decision Brief: "why did procurement order from <supplier>?", when
 * a run with the planning agents and the brief's own disruption holds such an
 * order. null when it does not: a button never leads to an empty answer. */
export async function orderQuestion(ctx: ToolContext, schedule: unknown): Promise<BriefAction | null> {
  try {
    return await findOrder(ctx, schedule);
  } catch {
    return null;
  }
}

async function findOrder(ctx: ToolContext, schedule: unknown): Promise<BriefAction | null> {
  const db = dbOf(ctx);
  const suppliers = await loadSuppliers(db, ctx.projectId);
  const ids = new Set(suppliers.map((s) => s.id));
  const want = supplierHits(schedule, ids);
  if (want.length !== 1) return null;
  const hits = await runHits(db, ctx.projectId, ids);
  const found = await runWithMessages(ctx, null, () => true, (r) => same(want[0], hits(r)));
  if (!found || found === "no_run") return null;
  const orders = suppliers.filter((s) => s.id !== want[0].supplier)
    .flatMap((s) => requestsTo(found.rows, s.id).filter(isOrder).slice(0, 1).map((q) => ({ s, q }))).sort((a, b) => a.q.week - b.q.week);
  if (orders.length === 0) return null;
  const { s, q } = orders[0];
  const text = `Why did ${nameOf(q.accept!.from).toLowerCase()} order from ${s.name || s.id}?`;
  return readQuestion(text) ? { id: "order", label: `Why order from ${s.name || s.id}?`, kind: "send", message: text } : null;
}

/** What the run's scenario adds to the disruption: the budget the agents had
 * to prepare with, and whether customers also change their demand. */
async function settingsOf(db: Db, run: RunRow): Promise<{ budget: number | null; demand: boolean }> {
  const none = { budget: null, demand: false };
  if (!run.scenario_id) return none;
  try {
    const { data } = await db.from("scenarios").select("id,recovery_overrides").eq("id", run.scenario_id).maybeSingle();
    const o = ((data as Record<string, unknown> | null)?.recovery_overrides ?? {}) as Record<string, unknown>;
    const n = Number((o.coordination as Record<string, unknown> | undefined)?.prep_budget);
    return { budget: Number.isFinite(n) && n > 0 ? n : null, demand: Array.isArray(o.demand_shocks) && o.demand_shocks.length > 0 };
  } catch {
    return none;
  }
}

/** Question 2 of the walk, about the newest scenario that disrupts one
 * supplier (its name, start and duration as stored); null when there is none. */
export async function disruptionQuestion(db: Db, projectId: string): Promise<BriefAction | null> {
  try {
    const suppliers = await loadSuppliers(db, projectId);
    const ids = new Set(suppliers.map((s) => s.id));
    const { data } = await db.from("scenarios").select("id,disruption_schedule,created_at").eq("project_id", projectId)
      .order("created_at", { ascending: false }).limit(50);
    for (const s of (data ?? []) as Array<Record<string, unknown>>) {
      const h = supplierHits(s.disruption_schedule, ids);
      if (h.length !== 1 || h[0].start < 1 || h[0].weeks < 1) continue;
      for (const name of [suppliers.find((x) => x.id === h[0].supplier)?.name, h[0].supplier]) {
        if (!name) continue;
        const text = `What if ${name} is disrupted for ${h[0].weeks} weeks from week ${h[0].start}, and what should we do?`;
        const ask = parseWhatIf(text), r = ask?.targets.length === 1 ? resolveTarget(ask.targets[0], suppliers) : null;
        if (r?.ok && r.target === `supplier:${h[0].supplier}`) return { id: "whatif", label: `What if ${name} is disrupted?`, kind: "send", primary: true, message: text };
      }
    }
  } catch { /* no button */ }
  return null;
}

// ── the skill ───────────────────────────────────────────────────────────────

export const orderSkill: Skill = {
  id: "order",
  drafts: false,
  describe: "says why a planning agent ordered from, chose or asked a supplier, step by step from the run's recorded messages",
  example: "why did procurement order from the other supplier?",
  recognize: (input: SkillInput): Match | null => readQuestion(input.utterance),
  async run(ctx, match, input, opts): Promise<SkillResult> {
    const m = match as Match;
    const calls: SkillResult["calls"] = [];
    const db = dbOf(ctx);
    const say = (reply: string, outcome: string): SkillResult => ({ reply, parts: [], calls, outcome });
    const suppliers = await loadSuppliers(db, ctx.projectId);
    const ids = new Set(suppliers.map((s) => s.id));
    const name = await names(db, ctx.projectId);

    let supplier: string | null = null;
    if (!OTHER.test(m.supplier)) {
      const r = resolveTarget(m.supplier, suppliers);
      if (r && !r.ok) return say(`"${m.supplier}" matches more than one supplier: ${list(r.candidates)}. Which one do you mean?`, "needs_supplier");
      if (!r || !r.target.startsWith("supplier:")) {
        return say(`I can't find a supplier called "${m.supplier}" in this project. Its suppliers are ${list(suppliers.slice(0, 12).map((s) => s.name || s.id))}${suppliers.length > 12 ? " and others" : ""}.`, "unknown_supplier");
      }
      supplier = r.target.slice("supplier:".length);
    }

    // The run: the named one, else one with the disruption this conversation
    // is about, else the newest with messages - and then the answer says so.
    const before = disruptionSubject({ utterance: "", history: input.history })?.ask ?? null;
    const target = before?.targets.length === 1 ? resolveTarget(before.targets[0], suppliers) : null;
    const asked: Asked | null = before && target?.ok && target.target.startsWith("supplier:")
      ? { supplier: target.target.slice(9), start: before.startWeek, weeks: before.durationWeeks }
      : null;
    const hits = await runHits(db, ctx.projectId, ids);
    const wanted = (r: ConversationRow) =>
      r.what === "accept: spare_capacity" && (supplier === null || r.to === `supplier:${supplier}`) && (m.week === null || r.week === m.week);
    let found = !m.ref && asked ? await runWithMessages(ctx, null, wanted, (r) => same(asked, hits(r))) : null;
    const own = !!found;
    found ??= await runWithMessages(ctx, m.ref, wanted);
    if (found === "no_run") return say(`Run ${m.ref} is not a finished run of this project, so there is nothing of it to read.`, "no_runs");
    if (!found) {
      return say(
        `${m.ref ? `Run ${m.ref.slice(0, 8)} has no` : "No recent finished run of this project has"} recorded messages of the planning agents, so I can't say why they ordered from a supplier. ${NO_MESSAGES} ` +
          "Next step: in the Simulation Lab, run the scenario with the planning agents on and one replication on the server, then ask again.",
        "no_messages",
      );
    }
    const { run, rows } = found;
    const id8 = run.id.slice(0, 8);
    const its = hits(run);
    const event = its.length ? list(its.map((h) => `${name(h.supplier)} disrupted in ${weeksOf(h)}`)) : null;
    const runWords = `run ${id8} (one replication${event ? `, ${event}` : ""})`;
    const differs = asked && !own && !same(asked, its)
      ? `This is ${m.ref ? "the run you named" : "another run"}, not the disruption you asked about before: no run ${m.ref ? "of that disruption was read" : "of that disruption has messages"}. It is ${runWords}.`
      : null;

    if (supplier === null) {
      // "the other supplier": the first one ordered from that had no signal itself.
      const troubled = new Set(rows.filter((r) => r.what === "inform: assessment").map((r) => String(r.decision.supplier)));
      const all = suppliers.filter((s) => !troubled.has(s.id)).map((s) => ({ s, q: pick(requestsTo(rows, s.id), m.week, m.asked) })).filter((x) => x.q)
        .sort((a, b) => Number(isOrder(b.q!)) - Number(isOrder(a.q!)) || a.q!.week - b.q!.week);
      if (!all.length) return say(`In ${runWords} procurement asked no other supplier${m.week !== null ? ` in week ${m.week}` : ""}.`, "never_asked");
      supplier = all[0].s.id;
    }

    const all = requestsTo(rows, supplier);
    const q = pick(all, m.week, m.asked);
    await callTool(calls, ctx, "get_agent_conversation", { run_id: run.id, ...(q ? { week: q.week } : m.week !== null ? { week: m.week } : {}) });
    const orders = all.filter(isOrder);
    if (!q) {
      const did = suppliers.filter((s) => requestsTo(rows, s.id).some(isOrder)).map((s) => s.name || s.id);
      return say(
        `In ${runWords} the planning agents sent no request to ${name(supplier)}${m.week !== null ? ` in week ${m.week}` : ""}, so there is no order to explain.` +
          (orders.length ? ` They ordered from it in ${inWeeks(orders.map((x) => x.week))}.` : did.length ? ` They placed extra orders with ${list(did)}.` : "") +
          (differs ? ` ${differs}` : ""),
        "never_asked",
      );
    }

    const { steps, headline } = reasonFor(q, supplier, rows, await suppliersOf(db, ctx.projectId, q.material), name);
    const sender = (q.asked ?? q.accept)!.from;
    const notes = [
      differs,
      m.week !== null && q.week !== m.week ? `The delivery you ask about in week ${m.week} was ordered in week ${q.week}.` : null,
      m.agents.length && !m.agents.includes(sender) ? `The request came from ${nameOf(sender)}, not from ${nameOf(m.agents[0])}.` : null,
    ].filter((x): x is string => !!x);
    const kind = await runKindLabel(db, run);
    const model = followedModelId(run) !== null;
    const source = `Source: the planning agents' recorded messages in ${runWords}${own ? ", the disruption you asked about" : ""}; ${kind}.`;
    const others = orders.map((x) => x.week).filter((w) => w !== q.week);
    const pct = own && its[0].pct !== (before!.magnitudePct ?? WHATIF_RULE.full_outage_pct) ? its[0].pct : null;

    const { budget, demand } = await settingsOf(db, run);
    const next: BriefAction[] = [
      {
        id: "invest", label: "Where should I invest?", kind: "send", primary: true,
        message: budget !== null ? `I have \u20ac${budget.toLocaleString("en-US")} for resilience. Where should I invest?` : "Where should I invest to make this supply chain more resilient?",
      },
      { id: "lab", label: "Open the run", kind: "link", href: `/simulation-lab?run=${run.id}` },
    ];
    const method: BriefStep[] = [
      { id: "run", label: own ? "Found the run with the disruption you asked about" : m.ref ? "Read the run you named" : "Read the newest run with messages", detail: `run ${id8}`, status: "done" },
      { id: "read", label: `Read the messages of week ${q.week}`, detail: `${rows.filter((r) => r.week === q.week && r.kind === "message").length} messages`, status: "done" },
    ];
    const card: AnswerCardData = {
      version: ANSWER_CARD_VERSION,
      skill: "order",
      label: "Why this order",
      context: `week ${q.week}, run ${id8}`,
      persona: answerPersona(opts.personaId),
      headline,
      reason: notes.join(" ") || null,
      interpretation: null,
      figures: [],
      chart: null,
      table: { title: "Step by step", columns: ["Week", "What happened", "Messages"], rows: steps.map((s) => [String(s.week), s.did, s.refs.join(", ")]) },
      trust: model ? { state: "model", text: source } : { state: "exploratory", text: source },
      next_steps: next,
      method,
      method_summary: methodSummary(method),
      assumptions: [
        "The agents follow fixed rules. Procurement asks for extra units only while the usual supplier of a material has a disruption signal or is disrupted.",
        "One replication is one possible course of events, not an average.",
        ...(others.length ? [`The steps are those of week ${q.week}. Procurement also ordered from ${name(supplier)} in ${inWeeks(others)}.`] : []),
        ...(own && demand ? ["The scenario of this run also changes the customers' demand, which your question did not name."] : []),
        ...(pct !== null ? [`In this run the supplier loses ${pct}% of its capacity; your question means a disruption of ${before!.magnitudePct ?? WHATIF_RULE.full_outage_pct}%.`] : []),
      ],
      runs: [{ id: run.id, label: "Run with the planning agents" }],
    };
    const part = answerPart(card, "order");
    return {
      reply: [headline, ...notes, "\n\n" + steps.map((s, i) => `${i + 1}. Week ${s.week}: ${s.did} [${s.refs.join("], [")}].`).join("\n") + "\n\n", source].join(" ").replace(/ ?\n\n ?/g, "\n\n"),
      parts: part ? [part] : [{ kind: "table", data: { columns: card.table!.columns, rows: card.table!.rows } }],
      calls,
      outcome: isOrder(q) ? "answered" : "asked_only",
    };
  },
};
