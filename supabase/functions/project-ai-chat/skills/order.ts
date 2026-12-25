// "Why did procurement order from Orrin?" (ai-agents.md section 37). Read from
// one run's recorded messages, in the order they were sent: what was wrong at
// the usual supplier, what each supplier offered, what procurement took, and
// whether financial control paid. A step the records do not hold is left out.

import type { ConversationRow } from "../traceTools.ts";
import { dbOf, callTool, type Db, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { names, num, supplierOf, uniq, units, weekList } from "./agents.ts";
import { AGENT_NAMES, list, nameOf, NO_MESSAGES, runWithMessages } from "./refusal.ts";

const BUYER = String.raw`(?:(?:the|our|my)\s+)?(?:(?:planning\s+|ai\s+)?agents?|procurement(?:\s+(?:agent|manager|team))?|supply\s+agent|they)`;
/** "order 300 units from X" needs its "from"; "choose X" does not. */
const ORDER = String.raw`(?:(?:re-?)?order|buy|purchase|source|get|book)(?:\s+(?!from\b|at\b|with\b)[\w,.-]+){0,5}?\s+(?:from|at|with)|(?:choose|pick|select|ask|contact|use|prefer|turn\s+to|switch\s+to|go\s+to|go\s+with)`;
const ASK = new RegExp(String.raw`\bwhy\s+(?:did|has|have|does|do)\s+${BUYER}\s+(?:${ORDER})\s+([^?!]+)`, "i");
/** Words after the supplier's name that are not part of it. */
const TAIL = /\s*(?:,|;|\.\s|\.$|\b(?:in|during|at|around|for|from)\s+(?:the\s+)?(?:week|run|last|latest|this|that)\b|\b(?:instead|rather|and|but|when|while|if|because|although|to)\b).*$/i;
/** "another supplier": a supplier nobody named. */
const OTHER = /^(?:(?:an|the|some)\s*)?(?:other|another|second|alternative|backup|different|new)\s+(?:suppliers?|sources?|vendors?)$/i;
/** Not a supplier's name: "this plan", "more units", "it". */
const NOT_A_NAME = /^(?:this|that|these|those|it|them|him|her|more|less|extra|a|an|the|any|so|for|not|no|which|what)\b/i;

interface Match { supplier: string | null; week: number | null; ref: string | null }
interface Step { week: number; who: string; did: string; refs: string[] }
interface Decision {
  accept: ConversationRow; supplier: string; material: string;
  /** Financial control's answer in the same round; null when none is recorded
   * or when it answered several requests differently. */
  paid: { yes: boolean; row: ConversationRow } | null;
}

const isAccept = (r: ConversationRow) => r.what === "accept: spare_capacity" && num(r.decision.units) > 0;

/** Each week's last word on an order from this supplier. The agents may ask
 * in up to three rounds, and only the last round counts. */
export function decisions(rows: ConversationRow[], supplier: string | null, hit: (week: number) => Set<string>): Decision[] {
  const out = new Map<string, Decision>();
  for (const r of rows.filter(isAccept)) {
    const s = supplierOf(r.to);
    if (!s || (supplier ? s !== supplier : hit(r.week).has(s))) continue;
    const answers = rows.filter((x) => x.from === "finance" && x.week === r.week && x.inputs.round === r.inputs.round);
    const no = answers.filter((x) => x.what === "reject: approval");
    const yes = answers.find((x) => x.what === "accept: approval" && num(x.decision.approved) > 0);
    out.set(`${r.week}|${s}|${r.decision.material}`, {
      accept: r, supplier: s, material: String(r.decision.material),
      paid: yes && !no.length ? { yes: true, row: yes } : no.length && !yes ? { yes: false, row: no[0] } : null,
    });
  }
  return [...out.values()];
}

/** The suppliers of this project that a user's words name: the id, or the
 * start of any word of the name ("Orrin", "Orrin Semiconductor"). */
export function suppliersNamed(words: string, all: ReadonlyMap<string, string>): string[] {
  const w = words.toLowerCase();
  const exact = [...all].filter(([id, name]) => id.toLowerCase() === w || name.toLowerCase() === w);
  return (exact.length ? exact : [...all].filter(([, name]) => ` ${name.toLowerCase()}`.includes(` ${w}`))).map(([id]) => id);
}

async function rowsOf(db: Db, table: string, cols: string, projectId: string): Promise<Array<Record<string, unknown>>> {
  try {
    const { data } = await db.from(table).select(cols).eq("project_id", projectId);
    return (data ?? []) as Array<Record<string, unknown>>;
  } catch {
    return [];
  }
}

export const orderSkill: Skill = {
  id: "order",
  drafts: false,
  describe: "says why the planning agents ordered from a supplier, from the run's recorded messages",
  example: "why did procurement order from another supplier?",
  recognize(input: SkillInput): Match | null {
    const m = ASK.exec(input.utterance);
    if (!m) return null;
    const words = m[1].replace(/\b(?:the\s+)?supplier\s+(?=\S)/i, "").replace(TAIL, "").replace(/["'“”]/g, "").trim();
    const other = OTHER.test(words);
    if (!words || (!other && (NOT_A_NAME.test(words) || words.split(/\s+/).length > 5 || AGENT_NAMES.some((n) => n.re.test(words))))) return null;
    const wk = input.utterance.match(/\bweek\s*#?\s*(\d{1,3})\b/i);
    const ref = input.utterance.match(/\brun\s+#?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{8})\b/i);
    return { supplier: other ? null : words, week: wk ? Number(wk[1]) : null, ref: ref ? ref[1].toLowerCase() : null };
  },
  async run(ctx, match): Promise<SkillResult> {
    const m = match as Match;
    const calls: SkillResult["calls"] = [];
    const db = dbOf(ctx);
    const say = (reply: string, outcome: string): SkillResult => ({ reply, parts: [], calls, outcome });
    const name = await names(db, ctx.projectId);
    const all = new Map((await rowsOf(db, "suppliers", "supplier_id,name", ctx.projectId))
      .map((r) => [String(r.supplier_id), String(r.name ?? r.supplier_id)]));

    let supplier: string | null = null;
    if (m.supplier) {
      const found = suppliersNamed(m.supplier, all);
      if (found.length !== 1) {
        const known = (found.length ? found : [...all.keys()]).map(name);
        return say(
          found.length
            ? `"${m.supplier}" fits ${found.length} suppliers of this project: ${list(known.slice(0, 8))}. Which one do you mean?`
            : `This project has no supplier called "${m.supplier}".${known.length ? ` Its suppliers are ${list(known.slice(0, 12))}${known.length > 12 ? " and others" : ""}.` : ""}`,
          found.length ? "ambiguous" : "unknown_supplier",
        );
      }
      supplier = found[0];
    }

    const toThis = (r: ConversationRow) => isAccept(r) && (supplier === null || supplierOf(r.to) === supplier);
    const got = await runWithMessages(ctx, m.ref, toThis);
    if (got === "no_run") return say(`Run ${m.ref} is not a finished run of this project, so there is nothing of it to read.`, "no_runs");
    if (!got) {
      return say(
        `${m.ref ? `Run ${m.ref.slice(0, 8)} has no` : "No recent finished run of this project has"} recorded messages of the planning agents, so I can't say why they ordered. ${NO_MESSAGES} ` +
          `In the Simulation Lab, open a finished run with the planning agents, press "Run one replication with the full trace", and ask again.`,
        "no_messages",
      );
    }
    const { run, rows } = got;
    const source = `This is run ${run.id.slice(0, 8)}, one replication; the agents follow fixed rules.`;
    // A supplier the agents were told about: a disruption, or a signal of one.
    const reports = rows.filter((r) => r.what === "inform: assessment" && r.decision.supplier);
    const hit = (week: number) => new Set(reports.filter((r) => r.week === week).map((r) => String(r.decision.supplier)));

    const made = decisions(rows, supplier, hit);
    const label = supplier ? name(supplier) : "another supplier";
    if (!made.length) {
      const asked = rows.filter((r) => r.what === "cfp: spare_capacity" && supplier && supplierOf(r.to) === supplier);
      return say(
        (asked.length
          ? `Procurement asked ${label} for extra units in ${weekList(asked.map((r) => r.week))}, and did not order any.`
          : `The planning agents did not ask ${label} for extra units in this run, so there is no such order to explain.`) + ` ${source}`,
        asked.length ? "not_ordered" : "not_in_run",
      );
    }
    // An order is confirmed in the week after it was decided: "week 31" may mean either.
    const paidFor = made.filter((d) => d.paid?.yes);
    const confirmed = (d: Decision) => rows.find((r) => r.what === "confirm: order" && r.week === d.accept.week + 1 &&
      supplierOf(r.from) === d.supplier && r.decision.material === d.material);
    const pick = m.week === null
      ? paidFor[0] ?? made[0]
      : paidFor.find((d) => d.accept.week === m.week) ?? paidFor.find((d) => d.accept.week + 1 === m.week && confirmed(d)) ??
        made.find((d) => d.accept.week === m.week);
    if (!pick) {
      const weeks = (paidFor.length ? paidFor : made).map((d) => d.accept.week);
      return say(`In week ${m.week} procurement did not order from ${label}. It decided to in ${weekList(weeks)}. ${source}`, "none_that_week");
    }

    const { accept, material } = pick;
    const week = accept.week, who = name(pick.supplier), part = name(material);
    const here = rows.filter((r) => r.week === week);
    const inRound = here.filter((r) => r.inputs.round === accept.inputs.round);
    const askOf = (s: string) => {
      const cfp = inRound.find((r) => r.what === "cfp: spare_capacity" && supplierOf(r.to) === s && r.decision.material === material);
      const offer = cfp && inRound.find((r) => r.what === "propose: spare_capacity" && supplierOf(r.from) === s);
      return cfp && offer ? { cfp, offer, wanted: num(cfp.decision.units), spare: num(offer.decision.spare_units) } : null;
    };
    // The usual supplier: the ONE supplier of this material reported this week.
    // The rule looks for units elsewhere only when the usual supplier is not
    // well, so a single one is that supplier; with several it is not named.
    const lanes = await rowsOf(db, "inbound_logistics", "supplier_id,material_id", ctx.projectId);
    const suspects = [...hit(week)].filter((s) => askOf(s) || lanes.some((l) => l.supplier_id === s && l.material_id === material));
    const usual = suspects.length === 1 ? suspects[0] : null;
    const report = usual ? here.find((r) => r.what === "inform: assessment" && r.decision.supplier === usual)! : null;
    const signal = report?.decision.status === "alerted";
    const self = usual === pick.supplier;
    const first = usual && !self ? askOf(usual) : null;
    const mine = askOf(pick.supplier);
    const offered = (spare: number, wanted: number) =>
      spare < 0 ? "stated no limit" : spare < 0.5 ? "had none to offer" : spare < wanted ? `offered only ${units(spare)}` : `offered ${units(spare)}`;

    const taken = num(accept.decision.units);
    const steps: Step[] = [];
    if (report) {
      steps.push({ week, who: nameOf(report.from), did: signal ? `Passed on a disruption signal for ${name(usual)}, the usual supplier` : `Reported that ${name(usual)}, the usual supplier, is disrupted`, refs: [report.ref] });
    }
    if (first) steps.push({ week, who: nameOf(first.cfp.from), did: `Asked ${name(usual)} for ${units(first.wanted)}. It ${offered(first.spare, first.wanted)}`, refs: [first.cfp.ref, first.offer.ref] });
    if (mine) steps.push({ week, who: nameOf(mine.cfp.from), did: `Asked ${who} for ${units(mine.wanted)}. It ${offered(mine.spare, mine.wanted)}`, refs: [mine.cfp.ref, mine.offer.ref] });
    const reason = pick.paid && !pick.paid.yes ? String(pick.paid.row.decision.reason ?? "") : "";
    steps.push({
      week, who: list([nameOf(accept.from), ...(pick.paid ? [nameOf(pick.paid.row.from)] : [])]),
      did: `Accepted ${units(taken)} from ${who}` +
        (pick.paid ? pick.paid.yes ? ", and the cost was approved" : `, but the cost was refused${reason ? `: ${reason}` : ""}` : ""),
      refs: [accept.ref, ...(pick.paid ? [pick.paid.row.ref] : [])],
    });
    await callTool(calls, ctx, "get_agent_conversation", { run_id: run.id, week, agent: accept.from });

    const trouble = !report ? "" : signal
      ? `there was a disruption signal for ${name(usual)}${self ? "" : ", the usual supplier"}`
      : `${name(usual)}, the usual supplier, was disrupted`;
    const because = [
      trouble && first ? `${trouble}, which ${offered(first.spare, first.wanted)},` : trouble,
      mine ? `${who} ${mine.spare < 0 || mine.spare >= taken ? "could deliver them" : offered(mine.spare, taken)}` : "",
    ].filter(Boolean);
    const refused = pick.paid?.yes === false;
    const done = confirmed(pick);
    const more = paidFor.filter((d) => d !== pick && d.supplier === pick.supplier && d.material === material).map((d) => d.accept.week);
    return {
      reply: [
        `In week ${week} procurement ${refused ? "wanted to order" : "ordered"} ${units(taken)} of ${part} from ${who}` +
          `${because.length ? ` because ${because.join(" and ")}` : ". The records give no reason"}.`,
        refused ? `Financial control refused the cost${reason ? ` (${reason})` : ""}, so nothing was ordered on that decision.` : "",
        done && !refused ? `The supplier confirmed ${Math.abs(num(done.decision.units) - taken) < 0.5 ? "the order" : units(num(done.decision.units))} in week ${done.week} [${done.ref}].` : "",
        more.length && !refused && m.week === null ? `Procurement ordered there again in ${weekList(more)}.` : "",
        source,
      ].filter(Boolean).join(" "),
      parts: [{
        kind: "table",
        data: { columns: ["Week", "Agent", "What it did", "Message"], rows: steps.map((s) => [s.week, s.who, s.did, uniq(s.refs).join(", ")]) },
      }],
      calls,
      outcome: refused ? "refused" : "answered",
    };
  },
};
