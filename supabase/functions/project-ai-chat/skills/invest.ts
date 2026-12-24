// "I have a budget for resilience: where should I invest?" (ai-agents.md
// section 31, question 2).
//
// WHERE is read from the stored stress test: the suppliers and the purchased
// parts whose delay loses the most sales, by simulation. HOW is not guessed:
// the card names the responses the platform can test with that budget (the
// planning agents with it as their preparation budget, and the project's
// recovery playbooks) and its button asks for that comparison, which the
// mitigation skill runs as one approved study.
//
// Nothing is allocated here. No figure says what the budget would buy until a
// run has measured it.

import { callTool, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { ANSWER_CARD_VERSION, type AnswerCardData } from "../../_shared/answerCard.ts";
import type { BriefAction, BriefStep } from "../../_shared/decisionBrief.ts";
import { statedMoney } from "../../_shared/planningAgents.ts";
import { answerPart, answerPersona, methodSummary, printedTable } from "./answer.ts";
import { eur, NEXUS, tableData, who } from "./stress.ts";
import { parseWhatIf } from "../whatIf.ts";
import { MITIGATION_WORDS } from "./vocabulary.ts";

const INVEST_WORDS = /\b(?:invest\w*|spend\w*|allocat\w*|budget)\b/i;
const RESILIENCE_WORDS = /\b(?:resilien\w*|robust\w*|risk\w*|protect\w*|disruption\w*|supply\s+chain|prepar\w*)\b/i;
const ASK_WORDS = /\b(?:where|what|which|how)\b/i;

interface Node { node_id: string; name: string | null; rank: number | null; average_eur: number | null; at_duration_eur: number | null }
interface Stress {
  run_id: string; computed_at: string | null; engine_build: string | null; model: string | null; policy_version: string | null;
  data_version: string | null; replications: number | null; durations_weeks: number[]; data_is_current: boolean; model_is_active: boolean;
  tested: number; start_week?: number | null;
}

/** The comparison the card's button asks for. One sentence the mitigation
 * skill reads whole: the event, the agents, the budget. */
export function investFollowUp(supplierId: string, weeks: number, startWeek: number, budget: number | null): string {
  return `How do I mitigate a ${supplierId} outage for ${weeks} weeks from week ${startWeek} with the planning agents` +
    (budget !== null ? ` and a budget of €${budget}?` : "?");
}

export const investSkill: Skill = {
  id: "invest",
  drafts: false,
  describe: "says where a resilience budget does the most good, from the stored stress test, and which responses can be tested with it",
  example: "I have €5,000 to invest in resilience: where should I invest?",
  recognize(input: SkillInput) {
    const u = input.utterance;
    if (!INVEST_WORDS.test(u) || !RESILIENCE_WORDS.test(u) || !ASK_WORDS.test(u)) return null;
    // A named event, or an ask to mitigate one, is the decision skills' question.
    if (MITIGATION_WORDS.test(u) || parseWhatIf(u, { requireQuestion: false })) return null;
    return { budget: statedMoney(u) };
  },
  async run(ctx, match, _input, opts): Promise<SkillResult> {
    const budget = (match as { budget: number | null }).budget;
    const calls: SkillResult["calls"] = [];
    const senv = await callTool(calls, ctx, "get_stress_results", { kind: "supplier", top_n: 5 });
    const sdata = tableData(senv);
    if (!sdata) {
      const none = senv.meta.note === "no_analysis";
      return {
        reply: none
          ? "I can't say where a budget does the most good yet: no stress test has been run on this project, and I won't rank by a static score as if it were a simulated loss. " +
            "Run the stress test from the stress card in the Simulation Lab (it needs a Validated Model), then ask again. " +
            "Meanwhile \"which supplier is most critical?\" gives the static estimate, labelled as such."
          : String(senv.data ?? "I couldn't read the stress test."),
        parts: [], calls, outcome: none ? "no_battery" : (senv.meta.note || "error"),
      };
    }
    const menv = await callTool(calls, ctx, "get_stress_results", { kind: "material", top_n: 5 });
    const mdata = tableData(menv);
    const st = sdata.stress as Stress;
    const suppliers = sdata.nodes as Node[];
    const materials = (mdata?.nodes ?? []) as Node[];
    const top = suppliers[0];
    const part = materials[0] ?? null;
    const weeks = st.durations_weeks.length ? Math.max(...st.durations_weeks) : 4;
    const start = Number(st.start_week ?? NEXUS.start_week ?? 26);
    const span = st.durations_weeks.length ? `${Math.min(...st.durations_weeks)}–${Math.max(...st.durations_weeks)} week` : "";
    const stale = [
      !st.data_is_current ? "the project's data has changed since it ran" : "",
      !st.model_is_active ? "the model it ran on is no longer in force" : "",
    ].filter(Boolean);
    const source = `Source: stress test of ${st.computed_at ?? "unknown date"}, run ${st.run_id.slice(0, 8)}, on Validated Model ${st.model ? `"${st.model}"` : "(unnamed)"}` +
      `${st.replications != null ? `, ${st.replications} replications` : ""}${st.engine_build ? `, engine ${st.engine_build}` : ""}.`;
    const money = budget !== null ? eur(budget) : null;

    const headline = `${money ? `Put ${money}` : "Put the budget"} where a stop costs most: ${who(top)}` +
      (part ? ` and the part ${who(part)}` : "") + ".";
    const reason = `By simulation a delay of ${who(top)} loses ${eur(top.average_eur)} of sales on average` +
      (part ? `, a delay of ${who(part)} ${eur(part.average_eur)}` : "") + `${span ? ` (${span} delays)` : ""}. ` +
      `Which response to buy is a comparison I can run: the planning agents${money ? ` with ${money} as their preparation budget` : ""} ` +
      "(extra stock and backup capacity for the weakest parts) against this project's recovery playbooks.";

    const steps: BriefAction[] = [
      { id: "compare", label: `Test the responses on ${top.node_id}`, kind: "send", primary: true, message: investFollowUp(top.node_id, weeks, start, budget) },
      { id: "impact", label: `See the impact of losing ${top.node_id}`, kind: "send", message: `what if ${top.node_id} is down for ${weeks} weeks from week ${start}?` },
      { id: "tower", label: "Open the Control Tower", kind: "link", href: "/control-tower?case=prepare-react" },
    ];
    const method: BriefStep[] = [
      {
        id: "read", label: "Read the stored stress test",
        detail: [`run ${st.run_id.slice(0, 8)}`, st.computed_at, stale.length ? "out of date" : null].filter(Boolean).join(", "), status: "done",
      },
      { id: "rank", label: `Ranked ${st.tested} suppliers${materials.length ? " and the purchased parts" : ""} by average lost sales`, detail: null, status: "done" },
      { id: "plan", label: "Budget not allocated", detail: "what it buys is measured by a run, not estimated", status: "skipped" },
    ];
    const card: AnswerCardData = {
      version: ANSWER_CARD_VERSION,
      skill: "invest",
      label: "Where to invest",
      context: money ? `budget ${money}` : null,
      persona: answerPersona(opts.personaId),
      headline,
      // The figures carry the losses; the card says only what comes next.
      reason: `Next: compare the planning agents${money ? ` (with ${money} to prepare)` : ""} against this project's recovery playbooks on ${top.node_id}.`,
      interpretation: null,
      figures: [
        ...(money ? [{ label: "Budget", text: money, sub: "as you stated it" }] : []),
        { label: "Costliest supplier stop", text: eur(top.average_eur), sub: who(top) },
        ...(part ? [{ label: "Costliest part delay", text: eur(part.average_eur), sub: who(part) }] : []),
      ],
      chart: {
        form: "bars",
        title: "Average lost sales when the supplier is delayed",
        bars: suppliers.map((n, i) => ({ label: who(n), text: eur(n.average_eur), raw: n.average_eur, tone: i === 0 ? "pick" as const : "rest" as const, note: null })),
        marker: null,
        caption: `Simulated lost sales, averaged over the delay lengths tested${span ? ` (${span})` : ""}, against the run with no delay.`,
      },
      table: mdata ? printedTable("Purchased parts by simulated lost sales", mdata) : printedTable("Suppliers by simulated lost sales", sdata),
      trust: stale.length
        ? { state: "stale", text: `${source} OUT OF DATE: ${stale.join(" and ")}.` }
        : { state: "model", text: source },
      next_steps: steps,
      method,
      method_summary: methodSummary(method),
      assumptions: [
        "The ranking says where a delay hurts, not what a euro buys: no budget is allocated until a run compares the responses.",
        "Lost sales are simulated per delay with the project's own stock and policies; a longer or earlier stop can rank differently.",
      ],
      runs: [],
    };
    const p = answerPart(card, "invest");
    return {
      reply: `${headline} ${reason} ${source}${stale.length ? ` **OUT OF DATE: ${stale.join(" and ")}.**` : ""} ` +
        `Say "${investFollowUp(top.node_id, weeks, start, budget)}" and I'll draft that comparison as one card.`,
      parts: p ? [p] : [{ kind: "table", data: { columns: sdata.columns, rows: sdata.rows } }],
      calls,
      outcome: stale.length ? "answered_stale" : "answered",
    };
  },
};
