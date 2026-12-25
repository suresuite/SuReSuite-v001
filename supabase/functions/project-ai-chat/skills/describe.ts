// "Describe my supply chain network" (ai-agents.md section 31, question 1).
//
// One read, one card: who is in the network and what the customers order.
// Every figure is a count or a sum of stored rows through get_network_structure;
// nothing is simulated and nothing is estimated. The 13-week figure is the
// weekly figure times 13 and is labelled so.

import { callTool, dbOf, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { ANSWER_CARD_VERSION, type AnswerCardData } from "../../_shared/answerCard.ts";
import type { BriefAction, BriefStep } from "../../_shared/decisionBrief.ts";
import type { StoredDemand } from "../networkTools.ts";
import { answerPart, answerPersona, listed, methodSummary, printedTable } from "./answer.ts";
import { eur, tableData } from "./stress.ts";
import { disruptionQuestion } from "./order.ts";

const NET = "(?:supply\\s+chain(?:\\s+network)?|network|project)";
const DESCRIBE_WORDS = new RegExp(
  `\\b(?:describe|summari[sz]e|outline|walk\\s+me\\s+through)\\b[^?.!]*\\b${NET}\\b` +
    `|\\b(?:overview|summary|picture)\\s+of\\s+(?:my|our|the|this)\\s+${NET}\\b` +
    `|\\bwhat\\s+does\\s+(?:my|our|the|this)\\s+${NET}\\s+look\\s+like\\b` +
    `|\\btell\\s+me\\s+about\\s+(?:my|our|the|this)\\s+${NET}\\b`,
  "i",
);
/** A describe ask that is really another skill's: a run, an analysis, a result. */
const NOT_DESCRIBE = /\b(what\s+if|simulat\w*|run\b|results?|stress|critical\w*|central\w*|policy|policies|model)\b/i;

export const QUARTER_WEEKS = 13;
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const units = (n: number): string => (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 1 }));

interface Summary {
  nodes: number;
  by_echelon: Record<string, number>;
  lanes: Record<string, number>;
  materials_with_supplier: number;
  suppliers_per_material: number | null;
  single_sourced_materials: number;
  bom_depth: number | null;
  demand?: StoredDemand;
}

export const describeSkill: Skill = {
  id: "describe",
  drafts: false,
  describe: "describes the supply chain network: suppliers, parts, products, customers and the demand they place",
  example: "describe my supply chain network",
  recognize(input: SkillInput) {
    const u = input.utterance;
    return DESCRIBE_WORDS.test(u) && !NOT_DESCRIBE.test(u) ? {} : null;
  },
  async run(ctx, _match, _input, opts): Promise<SkillResult> {
    const calls: SkillResult["calls"] = [];
    const env = await callTool(calls, ctx, "get_network_structure", {});
    const data = tableData(env);
    if (!data) return { reply: String(env.data ?? "I couldn't read the network."), parts: [], calls, outcome: env.meta.note === "empty" ? "empty" : "error" };
    const s = data.summary as Summary;
    const n = (e: string) => s.by_echelon[e] ?? 0;
    const made = n("product"), parts = n("material"), sup = n("supplier"), cust = n("customer"), plants = n("plant"), sub = n("subassembly");

    const who = [
      plants ? plural(plants, "plant") : "",
      made ? `${plants ? "makes" : ""} ${plural(made, "product")}`.trim() : "",
      parts ? `from ${plural(parts, "purchased part")}` : "",
      sub ? `and ${plural(sub, "subassembly", "subassemblies")}` : "",
      sup ? `bought from ${plural(sup, "supplier")}` : "",
      cust ? `for ${plural(cust, "customer")}` : "",
    ].filter(Boolean).join(" ");
    const headline = `Your network: ${who || plural(s.nodes, "node")}.`;

    const d = s.demand ?? null;
    const demandLine = d
      ? `Customers order ${units(d.weekly_units)} units a week` +
        (d.weekly_value !== null
          ? `, worth ${eur(d.weekly_value)} a week (${eur(d.weekly_value * QUARTER_WEEKS)} over ${QUARTER_WEEKS} weeks)` +
            (d.unpriced_rows ? `; ${plural(d.unpriced_rows, "demand row")} ${d.unpriced_rows === 1 ? "has" : "have"} no price and ${d.unpriced_rows === 1 ? "is" : "are"} not in the value` : "")
          : "; no demand row holds a price, so I state no value") + "."
      : "No customer demand is stored yet.";
    const sourcing = s.materials_with_supplier
      ? `${s.single_sourced_materials} of ${plural(s.materials_with_supplier, "purchased part")} ${s.single_sourced_materials === 1 ? "has" : "have"} exactly one supplier.`
      : "";

    // Section 37: the disruption the project has a scenario for leads; without
    // one the investment question does, as before.
    const whatIf = await disruptionQuestion(dbOf(ctx), ctx.projectId);
    const steps: BriefAction[] = [
      ...(whatIf ? [whatIf] : []),
      { id: "invest", label: "Where should I invest?", kind: "send", primary: !whatIf, message: "Where should I invest to make this supply chain more resilient?" },
      { id: "map", label: "Open the network", kind: "link", href: "/network/product-level" },
    ];
    const method: BriefStep[] = [
      { id: "count", label: "Counted the node list and the lanes", detail: `${plural(s.nodes, "node")}`, status: "done" },
      d
        ? { id: "demand", label: "Summed the customers' demand rows per week", detail: plural(d.rows, "row"), status: "done" }
        : { id: "demand", label: "Looked for customer demand rows", detail: "none stored", status: "skipped" },
    ];
    const several = d && d.by_customer.length > 1 && d.by_customer.every((c) => c.weekly_value !== null);
    const card: AnswerCardData = {
      version: ANSWER_CARD_VERSION,
      skill: "describe",
      label: "Network",
      context: "as stored now",
      persona: answerPersona(opts.personaId),
      headline,
      reason: [demandLine, sourcing].filter(Boolean).join(" "),
      interpretation: null,
      figures: [
        { label: "Suppliers", text: String(sup), sub: parts ? `for ${plural(parts, "purchased part")}` : null },
        ...(s.materials_with_supplier
          ? [{ label: "Single-sourced parts", text: String(s.single_sourced_materials), sub: `of ${s.materials_with_supplier}` }]
          : []),
        ...(d
          ? [{
            label: d.weekly_value !== null ? "Demand a week" : "Demand a week, units",
            text: d.weekly_value !== null ? eur(d.weekly_value) : units(d.weekly_units),
            sub: d.weekly_value !== null ? `${units(d.weekly_units)} units · ${eur(d.weekly_value * QUARTER_WEEKS)} in ${QUARTER_WEEKS} weeks` : null,
          }]
          : []),
      ],
      chart: several
        ? {
          form: "bars",
          title: "Demand a week, by customer",
          bars: d!.by_customer.slice(0, 8).map((c, i) => ({
            label: c.customer_id, text: eur(c.weekly_value), raw: c.weekly_value, tone: i === 0 ? "pick" as const : "rest" as const,
            note: `${units(c.weekly_units)} units`,
          })),
          marker: null,
          caption: "Stored demand rate times the stored price, per week.",
        }
        : null,
      table: printedTable("Network", data),
      trust: { state: "analysis", text: "Source: the project's node list, lane graph and customer demand rows, as stored now. Nothing here is simulated." },
      next_steps: steps,
      method,
      method_summary: methodSummary(method),
      assumptions: [
        ...(d && d.weekly_value !== null ? [`The ${QUARTER_WEEKS}-week figure is the weekly figure times ${QUARTER_WEEKS}; it is demand placed, not revenue earned.`] : []),
        "Counts are of stored rows. Density, diameter and clustering are not computed on this platform.",
      ],
      runs: [],
    };
    const part = answerPart(card, "describe");
    const roles = listed(Object.entries(s.by_echelon).sort((a, b) => b[1] - a[1]).map(([e, k]) => `${k} ${e}${k === 1 ? "" : "s"}`));
    return {
      reply: `${headline} ${demandLine}${sourcing ? ` ${sourcing}` : ""} In all: ${plural(s.nodes, "node")} (${roles})` +
        `${s.bom_depth != null ? `, deepest BOM level ${s.bom_depth}` : ""}. Source: the project's node list, lane graph and customer demand rows.`,
      parts: part ? [part] : [{ kind: "table", data: { columns: data.columns, rows: data.rows } }],
      calls,
      outcome: "described",
    };
  },
};
