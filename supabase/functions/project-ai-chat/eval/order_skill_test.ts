// "Why did procurement order from Orrin?" (ai-agents.md section 37), over the
// recorded run docs/research/control-tower-trace.json, and the four questions
// of the demo as one thread. Deterministic: no model is called, and every
// number asserted is in the record.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { requestsTo } from "../skills/order.ts";
import { conversationRows, normalizeTrace } from "../traceTools.ts";
import { makeRequestBudget } from "../budgets.ts";
import { answerViolations, type AnswerCardData } from "../../_shared/answerCard.ts";
import type { BriefAction } from "../../_shared/decisionBrief.ts";
import { BASE_RUN, BASE_SCEN, OUTAGE_RUN, OUTAGE_SCEN, PROJECT, validatedProject } from "./harness/model_fixture.ts";
import { networkProject } from "./harness/network_fixture.ts";

type Tables = Record<string, Row[]>;
type History = Array<{ role: string; content: string }>;
const TRACE = JSON.parse(await Deno.readTextFile(new URL("../../../../docs/research/control-tower-trace.json", import.meta.url)));
const NO_TRACE = { weeks: [], record_count: 0 };
const AGENT_RUN = "a6e47000-0000-4000-8000-000000000001";
const OTHER_RUN = "0e47a000-0000-4000-8000-000000000002";
const AGENT_SCEN = "55555555-5555-4555-8555-5555555555a1";
const WEEKS_30_45 = [{ target: "supplier:S-MCU", start_day: 210, duration_days: 112, magnitude_pct: 100 }];
const Q1 = "Describe my supply chain network.";
const Q2 = "What if Kestrel is disrupted for 16 weeks from week 30, and what should we do?";
const Q3 = "Why did procurement order from Orrin?";
const Q4 = "I have \u20ac5,000 for resilience. Where should I invest?";

/** The demo's three suppliers, and one finished run with the agents. */
async function project(patch: (t: Tables) => void = () => {}): Promise<Tables> {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const t = structuredClone(f.project_snapshot) as Tables;
  t.proposals ??= [];
  validatedProject(t);
  const p = { project_id: PROJECT };
  t.suppliers = [
    { ...p, supplier_id: "S-MCU", name: "Kestrel Microsystems" }, { ...p, supplier_id: "S-MCU2", name: "Orrin Semiconductor" },
    { ...p, supplier_id: "S-STEEL", name: "Halden Steel" },
  ];
  t.materials = [{ ...p, material_id: "M-MCU", name: "Microcontroller" }, { ...p, material_id: "M-STEEL", name: "Steel sheet" }];
  t.inbound_logistics = [
    { ...p, supplier_id: "S-MCU", material_id: "M-MCU", unit_price: 6, lead_time: 8, volume: 91, time_unit: "week" },
    { ...p, supplier_id: "S-MCU2", material_id: "M-MCU", unit_price: 9, lead_time: 6, volume: 39, time_unit: "week" },
    { ...p, supplier_id: "S-STEEL", material_id: "M-STEEL", unit_price: 1, lead_time: 2, volume: 130, time_unit: "week" },
  ];
  // The study's own runs are not runs of the agents: no messages, three replications.
  t.scenarios.push({
    ...structuredClone(t.scenarios.find((s) => s.id === OUTAGE_SCEN)!), id: AGENT_SCEN, name: "Kestrel disrupted, planning agents", created_at: 300,
    disruption_schedule: WEEKS_30_45, recovery_overrides: { enabled: true, coordination: { enabled: true, mode: "mas", prep_budget: 5000 } },
  });
  const run = t.simulation_runs.find((r) => r.id === OUTAGE_RUN)!;
  t.simulation_runs.push({
    ...structuredClone(run), id: AGENT_RUN, scenario_id: AGENT_SCEN, scenario_hash: "scen-agents", rep_count_target: 1, rep_count_done: 1,
    model_validation_id: null, exploratory: true, disruption_schedule: WEEKS_30_45, created_at: 310,
  });
  patch(t);
  return t;
}

/** A newer run with messages, of another disruption. */
const newerRun = (t: Tables) => {
  t.simulation_runs.push({
    ...structuredClone(t.simulation_runs.find((r) => r.id === AGENT_RUN)!), id: OTHER_RUN, scenario_id: null, created_at: 400,
    disruption_schedule: [{ target: "supplier:S-MCU", start_day: 70, duration_days: 28, magnitude_pct: 100 }],
  });
};

async function ask(utterance: string, t: Tables, traces: Record<string, unknown> = { [AGENT_RUN]: TRACE, [OTHER_RUN]: TRACE }, history: History = [], stress = false) {
  const rpcs = makeAgentRpcs(t, { graphHash: "graph-hash-1" });
  rpcs.current_policy_hash = () => "ph-run";
  if (stress) networkProject(t, rpcs, { stress: "current" });
  rpcs.run_decision_trace = (a) => traces[String(a._run_id ?? a.p_run_id ?? a.run_id)] ?? NO_TRACE;
  const hit = matchSkill({ utterance, history });
  assert(hit, `no skill claims "${utterance}"`);
  const ctx: ToolContext = {
    projectId: PROJECT, userId: "22222222-2222-4222-8222-222222222222", supabase: makeStubDb(t, rpcs) as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance },
  };
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  try {
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input: hit.input, opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    const card = turn.result.parts.find((p) => p.kind === "answer")?.data as AnswerCardData | undefined;
    const brief = turn.result.parts.find((p) => p.kind === "decision_brief")?.data as { next_steps: BriefAction[]; runs: Array<{ id: string }> } | undefined;
    return { skill: hit.skill.id as string, outcome: turn.result.outcome, reply: turn.reply, parts: turn.result.parts, proposal: turn.result.proposal, card, brief };
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  }
}

const WEEK_22 = [
  ["22", "Risk sensor passed on a disruption signal for Kestrel Microsystems", "w22#6"],
  ["22", "Procurement asked Kestrel Microsystems for 1,899 units of Microcontroller. Kestrel Microsystems offered 0 units", "w22#9, w22#10"],
  ["22", "Procurement asked Orrin Semiconductor for 1,899 units of Microcontroller. Orrin Semiconductor offered 300 units", "w22#11, w22#12"],
  ["22", "Procurement accepted 300 units, and Financial control approved the extra cost. Orrin Semiconductor confirmed 300 units in week 23", "w22#13, w22#15, w23#21"],
];

Deno.test("question 3: the reason in four steps, each with its week and its messages", async () => {
  const r = await ask(Q3, await project());
  assertEquals([r.skill, r.outcome], ["order", "answered"], r.reply);
  assert(r.card);
  assertEquals(answerViolations(r.card), []);
  assertEquals(
    r.card.headline,
    "Procurement ordered 300 units of Microcontroller from Orrin Semiconductor in week 22, because Kestrel Microsystems had a disruption signal and offered none of the 1,899 units procurement asked for.",
  );
  assertEquals(r.card.table?.rows, WEEK_22);
  assertEquals(r.card.runs.map((x) => x.id), [AGENT_RUN]);
  assertEquals(r.card.trust.state, "exploratory");
  assertStringIncludes(r.card.trust.text, `run ${AGENT_RUN.slice(0, 8)} (one replication, Kestrel Microsystems disrupted in weeks 30\u201345)`);
  // The text holds the whole answer: the sentence, the steps, the source.
  for (const [, did, refs] of WEEK_22) assertStringIncludes(r.reply, `${did} [${refs.split(", ").join("], [")}]`);
});

Deno.test("every message the answer cites is in the record, and holds what the step says", async () => {
  const rows = conversationRows(normalizeTrace(TRACE));
  const r = await ask(Q3, await project());
  for (const ref of r.card!.table!.rows.flatMap((x) => String(x[2]).split(", "))) assert(rows.some((x) => x.ref === ref), ref);
  const at = (ref: string) => rows.find((x) => x.ref === ref)!;
  assertEquals([at("w22#10").from, Number(at("w22#10").decision.spare_units)], ["supplier:S-MCU", 0]);
  assertEquals([at("w22#12").from, Number(at("w22#12").decision.spare_units)], ["supplier:S-MCU2", 300]);
  assertEquals([at("w23#21").from, Number(at("w23#21").decision.units)], ["supplier:S-MCU2", 300]);
});

Deno.test("the short name, the full name, the id and 'the other supplier' are one supplier", async () => {
  const short = await ask(Q3, await project());
  for (const u of [
    "Why did procurement order from Orrin Semiconductor?", "why did procurement order from orrin semiconductor", "Why did procurement order from S-MCU2?",
    "Why did procurement choose Orrin?", "Why did procurement ask Orrin Semiconductor for microcontrollers?", "why did procurement order from the other supplier?",
    "Why did the agents buy from Orrin instead of Kestrel?",
  ]) {
    const r = await ask(u, await project());
    assertEquals([r.skill, r.card?.headline], ["order", short.card!.headline], u);
  }
});

Deno.test("a given week is that week's order, and the week of delivery finds its order", async () => {
  const w23 = await ask("Why did procurement order from Orrin in week 23?", await project());
  assertStringIncludes(w23.card!.headline, "from Orrin Semiconductor in week 23");
  assert(w23.card!.table!.rows.every((x) => x[0] === "23" && /^w2[34]#/.test(String(x[2]))), JSON.stringify(w23.card!.table!.rows));
  // Week 24: asked, offered, and refused by financial control - so no order.
  const w24 = await ask("Why did procurement ask Orrin in week 24?", await project());
  assertEquals(w24.outcome, "asked_only", w24.reply);
  assertStringIncludes(w24.card!.headline, "It did not order: Financial control refused the extra cost.");
  assertStringIncludes(w24.reply, "over budget");
  const late = await ask("Why did procurement order from Orrin in week 24?", await project());
  assertStringIncludes(late.card!.reason!, "The delivery you ask about in week 24 was ordered in week 23.");
  const none = await ask("Why did procurement order from Orrin in week 5?", await project());
  assertEquals(none.outcome, "never_asked");
  assertStringIncludes(none.reply, "sent no request to Orrin Semiconductor in week 5");
  assertStringIncludes(none.reply, "They ordered from it in weeks 22, 23 and 37\u201345.");
});

Deno.test("the usual supplier: extra units were ordered from it too, for its own signal", async () => {
  const r = await ask("Why did procurement order from Kestrel?", await project());
  assertStringIncludes(r.card!.headline, "from Kestrel Microsystems in week 23, after a disruption signal for Kestrel Microsystems itself.");
});

Deno.test("a step the record does not hold is left out, and no reason is made up", async () => {
  const cut = structuredClone(TRACE);
  for (const w of cut.weeks) w.records = w.records.filter((m: Row) => (m.inputs as Row | undefined)?.subject !== "assessment");
  const r = await ask(Q3, await project(), { [AGENT_RUN]: cut });
  assertEquals(r.card!.table!.rows.map((x) => String(x[1]).split(" ").slice(0, 3).join(" ")), ["Procurement asked Orrin", "Procurement accepted 300"]);
  assertStringIncludes(r.card!.headline, "so I state no reason");
});

Deno.test("no run with messages: said, with the next step", async () => {
  const r = await ask(Q3, await project(), {});
  assertEquals([r.skill, r.outcome, r.parts.length], ["order", "no_messages", 0]);
  assertStringIncludes(r.reply, "No recent finished run of this project has recorded messages");
  assertStringIncludes(r.reply, "with the planning agents on and one replication on the server");
});

Deno.test("a supplier that never appears: no order is invented for it", async () => {
  const known = await ask("Why did procurement order from Halden Steel?", await project());
  assertEquals([known.skill, known.outcome, known.parts.length], ["order", "never_asked", 0]);
  assertStringIncludes(known.reply, "sent no request to Halden Steel, so there is no order to explain");
  assertStringIncludes(known.reply, "They placed extra orders with Kestrel Microsystems and Orrin Semiconductor");
  const unknown = await ask("Why did procurement order from Acme Corp?", await project());
  assertEquals(unknown.outcome, "unknown_supplier");
  assertStringIncludes(unknown.reply, 'can\'t find a supplier called "Acme Corp"');
  assert(!/week \d/.test(unknown.reply), unknown.reply);
});

Deno.test("the run is the one of the disruption asked about before; another run is said to be another", async () => {
  const history = [{ role: "user", content: Q2 }, { role: "assistant", content: "..." }];
  // Both runs hold messages; the newer one is of weeks 10-13.
  const own = await ask(Q3, await project(newerRun), undefined, history);
  assertEquals(own.card!.runs[0].id, AGENT_RUN);
  assertEquals(own.card!.reason, null);
  assertStringIncludes(own.card!.trust.text, "the disruption you asked about");
  // Only the other disruption has messages.
  const other = await ask(Q3, await project(newerRun), { [OTHER_RUN]: TRACE }, history);
  assertEquals(other.card!.runs[0].id, OTHER_RUN);
  assertStringIncludes(other.card!.reason!, `This is another run, not the disruption you asked about before`);
  assertStringIncludes(other.card!.reason!, `run ${OTHER_RUN.slice(0, 8)} (one replication, Kestrel Microsystems disrupted in weeks 10\u201313)`);
  // With no disruption in the thread the newest run answers, and is named.
  const alone = await ask(Q3, await project(newerRun));
  assertEquals([alone.card!.runs[0].id, alone.card!.reason], [OTHER_RUN, null]);
});

Deno.test("only this question is claimed; its neighbours keep their skills", () => {
  const id = (utterance: string) => matchSkill({ utterance, history: [] })?.skill.id;
  for (const [u, want] of [
    [Q1, "describe"], [Q2, "decide"], [Q3, "order"], [Q4, "invest"],
    ["Why did financial control refuse the extra microcontrollers in week 24?", "refusal"],
    ["what did the planning agents do?", "agents"],
  ] as const) assertEquals(id(u), want, u);
  for (const u of [
    "Why did procurement choose the cautious plan?", "Why did the agents ask for more money?", "Why did we order from Orrin?",
    "Did procurement order from Orrin?", "Why did procurement ask financial control for approval?",
  ]) assert(id(u) !== "order", u);
});

Deno.test("two requests in one week for two materials stay apart", () => {
  const row = (ref: string, from: string, to: string, what: string, decision: Row): Row => ({ ref, week: 5, act: "", kind: "message" as const, from, to, what, inputs: { round: 1 }, decision });
  const rows = [
    row("a", "procurement", "supplier:X", "cfp: spare_capacity", { material: "M1", units: 10 }),
    row("b", "supplier:X", "procurement", "propose: spare_capacity", { spare_units: 4 }),
    row("c", "procurement", "supplier:X", "cfp: spare_capacity", { material: "M2", units: 7 }),
    row("d", "supplier:X", "procurement", "propose: spare_capacity", { spare_units: 7 }),
  ];
  assertEquals(requestsTo(rows as unknown as Parameters<typeof requestsTo>[0], "X").map((q) => [q.material, q.asked?.ref, q.offer?.ref]), [["M1", "a", "b"], ["M2", "c", "d"]]);
});
