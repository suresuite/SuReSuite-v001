// ai-agents.md section 31: the four-question walk.
//
//   1 "describe my supply chain network"            -> describe (one read)
//   2 "I have EUR X for resilience: where?"         -> invest (the stored stress test)
//   3 "what if supplier S stops in week W?"         -> whatif (unchanged; its own tests)
//   4 "how do I mitigate it with the planning agents?" -> mitigation, with the agents as an arm
//
// Deterministic: no model is called. Every number asserted is in the fixture.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";
import { validatedProject } from "./harness/model_fixture.ts";
import { networkProject, type NetworkOptions } from "./harness/network_fixture.ts";
import { answerViolations, type AnswerCardData } from "../../_shared/answerCard.ts";
import { investFollowUp } from "../skills/invest.ts";
import {
  AGENTS_WORDS, PLANNING_AGENTS_LABEL, PLANNING_AGENTS_PRESET, planningAgentsEntry, savedAgentSettings, statedMoney,
} from "../../_shared/planningAgents.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

async function ask(utterance: string, net: NetworkOptions = {}, more: (tables: Record<string, Row[]>) => void = () => {}) {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  tables.proposals ??= [];
  validatedProject(tables);
  const rpcs = makeAgentRpcs(tables, { graphHash: "graph-hash-1" });
  rpcs.current_policy_hash = () => "ph-run";
  networkProject(tables, rpcs, net);
  more(tables);
  const ctx: ToolContext = {
    projectId: PROJECT, userId: USER,
    supabase: makeStubDb(tables, rpcs) as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: null, modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance },
  };
  const input = { utterance, history: [] };
  const hit = matchSkill(input);
  assert(hit, `no skill claims "${utterance}"`);
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  Deno.env.set("CLOSED_LOOP_ENABLED", "true");
  try {
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input,
      opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    const card = turn.result.parts.find((p) => p.kind === "answer")?.data as AnswerCardData | undefined;
    return { skill: hit.skill.id as string, outcome: turn.result.outcome, reply: turn.reply, calls: turn.result.calls, proposal: turn.result.proposal, card, tables };
  } finally {
    for (const k of ["AGENT_ENABLED_IDS", "AGENT_EXPERIMENT_TYPES", "CLOSED_LOOP_ENABLED"]) Deno.env.delete(k);
  }
}

const demand = (t: Record<string, Row[]>) => {
  t.outbound_logistics = [
    { id: "o1", project_id: PROJECT, customer_id: "C-KEY", product_id: "P1", volume: 100, time_unit: "week", unit_price: 60 },
    { id: "o2", project_id: PROJECT, customer_id: "C-SERVICE", product_id: "P1", volume: 60, time_unit: "day", unit_price: 10 },
    { id: "o3", project_id: "another-project", customer_id: "C-X", product_id: "P9", volume: 999, time_unit: "week", unit_price: 1 },
  ];
};

// ── 1 · describe ────────────────────────────────────────────────────────────

Deno.test("Q1: 'describe my supply chain network' counts the network and sums the customers' demand per week", async () => {
  const r = await ask("Describe my supply chain network", {}, demand);
  assertEquals([r.skill, r.outcome], ["describe", "described"]);
  assertEquals(r.calls.map((c) => c.name), ["get_network_structure"]);
  // 100 a week at 60, and 60 a DAY (420 a week) at 10: 520 units, 6000 + 4200 = 10200 a week.
  assertStringIncludes(r.reply, "Customers order 520 units a week, worth €10,200 a week (€132,600 over 13 weeks).");
  assert(r.card, "the answer card is sent");
  assertEquals(answerViolations(r.card), []);
  assertEquals(r.card.figures.at(-1), { label: "Demand a week", text: "€10,200", sub: "520 units · €132,600 in 13 weeks" });
  assertEquals(r.card.chart?.form === "bars" ? r.card.chart.bars.map((b) => [b.label, b.text, b.note]) : null, [["C-KEY", "€6,000", "100 units"], ["C-SERVICE", "€4,200", "420 units"]]);
  // Another project's rows are never read.
  assert(!r.reply.includes("999"));
  assertEquals(r.card.next_steps[0].kind, "send");
});

Deno.test("Q1: an unpriced demand row is counted and never priced; no demand at all is said", async () => {
  const r = await ask("give me an overview of my supply chain", {}, (t) => {
    demand(t);
    t.outbound_logistics.push({ id: "o4", project_id: PROJECT, customer_id: "C-NEW", product_id: "P1", volume: 5, time_unit: "week", unit_price: null });
  });
  assertEquals(r.skill, "describe");
  assertStringIncludes(r.reply, "525 units a week, worth €10,200 a week");
  assertStringIncludes(r.reply, "1 demand row has no price and is not in the value");
  // A bar chart needs every customer priced: with one unpriced the table is the form.
  assertEquals(r.card?.chart, null);
  const none = await ask("describe my network", {}, (t) => { t.outbound_logistics = []; });
  assertStringIncludes(none.reply, "No customer demand is stored yet.");
  assertEquals(none.card?.figures.some((f) => /Demand/.test(f.label)), false);
});

Deno.test("Q1: the ways people ask for the picture", () => {
  for (const u of [
    "Describe my supply chain network", "What does my supply chain network look like?", "give me an overview of our supply chain",
    "tell me about this network", "summarise the project",
  ]) assertEquals(matchSkill({ utterance: u, history: [] })?.skill.id, "describe", u);
});

Deno.test("Q1: the narrower network questions keep their own skills", () => {
  for (const [u, id] of [
    ["how big is my network?", "network"],
    ["which supplier is most critical?", "critical"],
    ["describe the stress test results", "stress"],
  ] as const) assertEquals(matchSkill({ utterance: u, history: [] })?.skill.id, id, u);
});

// ── 2 · invest ──────────────────────────────────────────────────────────────

Deno.test("money as people write it", () => {
  for (const [text, n] of [
    ["if i have .5 mil eur to invest", 500000], ["I have €5,000 to spend", 5000], ["a budget of 20k eur", 20000],
    ["EUR 1.5 million", 1500000], ["€5.000", 5000], ["5000 euros", 5000], ["€0.5m", 500000], ["budget of €500000?", 500000],
    ["S001 is down for 5 weeks", null], ["week 26", null],
  ] as const) assertEquals(statedMoney(text), n, text);
});

Deno.test("Q2: the budget question is answered from the stored stress test, and nothing is allocated", async () => {
  const q = "if i have .5 mil eur to invest in supply chain resilience, where should i invest";
  const r = await ask(q, { stress: "current" });
  assertEquals([r.skill, r.outcome], ["invest", "answered"]);
  assertEquals(r.calls.map((c) => [c.name, c.args.kind]), [["get_stress_results", "supplier"], ["get_stress_results", "material"]]);
  assertStringIncludes(r.reply, "Put €500,000 where a stop costs most: S1 (Acme) and the part MAT-4 (Widget resin).");
  assertStringIncludes(r.reply, "a delay of S1 (Acme) loses €412,000 of sales on average, a delay of MAT-4 (Widget resin) €300,000");
  assertStringIncludes(r.reply, 'on Validated Model "VM-3 · Q4 baseline"');
  assert(r.card);
  assertEquals(answerViolations(r.card), []);
  assertEquals(r.card.trust.state, "model");
  assertEquals(r.card.figures[0], { label: "Budget", text: "€500,000", sub: "as you stated it" });
  // No figure claims what the budget buys.
  assert(r.card.method.some((s) => s.id === "plan" && s.status === "skipped"));
  assert(r.proposal == null);
});

Deno.test("Q2: a stale stress test says so; none refuses to rank by a static score", async () => {
  const stale = await ask("where should I invest €5,000 to protect the supply chain?", { stress: "stale" });
  assertEquals([stale.skill, stale.outcome], ["invest", "answered_stale"]);
  assertEquals(stale.card?.trust.state, "stale");
  const none = await ask("where should I invest €5,000 to protect the supply chain?");
  assertEquals([none.skill, none.outcome], ["invest", "no_battery"]);
  assertStringIncludes(none.reply, "no stress test has been run");
  assertEquals(none.card, undefined);
});

Deno.test("Q2: a named event, or an ask to mitigate one, is not an investment question", () => {
  for (const u of [
    "how do I mitigate an S001 outage in weeks 22-25 with a budget of €5000?",
    "what if S001 is down for 4 weeks from week 26 and we spend €5000 on risk?",
  ]) assert(matchSkill({ utterance: u, history: [] })?.skill.id !== "invest", u);
});

// ── 4 · the planning agents as a response ──────────────────────────────────

Deno.test("the agents arm: the preset or the project's own settings, never a scenario's own event, and stable under itself", () => {
  const fresh = planningAgentsEntry(null, 5000);
  assertEquals(fresh.overrides.coordination, { ...PLANNING_AGENTS_PRESET, enabled: true, prep_budget: 5000 });
  assertEquals(fresh.budget, 5000);
  const saved = { enabled: true, managers: true, nexus_scores: { S1: 3 }, key_customers: ["C1"], prep_budget: 800, risk_signals: [{ target_id: "T2" }], demand_signals: [{ product_id: "P" }] };
  const own = planningAgentsEntry(saved, null);
  assertEquals(own.overrides.coordination, { enabled: true, managers: true, nexus_scores: { S1: 3 }, key_customers: ["C1"], prep_budget: 800 });
  assertStringIncludes(own.basis, "saved agent settings and a preparation budget of €800");
  // What the study wrote is what the resume reads back.
  assertEquals(planningAgentsEntry(own.overrides.coordination, null), own);
  assertEquals(planningAgentsEntry(fresh.overrides.coordination, 5000).overrides, fresh.overrides);
  // A switched-off entry is not the project's settings.
  assertEquals(planningAgentsEntry({ enabled: false, managers: false }, null).overrides.coordination, { ...PLANNING_AGENTS_PRESET, enabled: true });
  assertEquals(planningAgentsEntry(null, null).budget, null);
  assertEquals(savedAgentSettings([
    { recovery_overrides: { coordination: { enabled: true, a: 1 } }, created_at: "2026-01-01" },
    { recovery_overrides: { coordination: { enabled: true, a: 2 } }, created_at: "2026-03-01" },
    { recovery_overrides: { coordination: { enabled: false, a: 3 } }, created_at: "2026-05-01" },
    { recovery_overrides: {} },
  ]), { enabled: true, a: 2 });
  for (const u of ["with the planning agents", "use the multi-agent system", "what would the control tower do", "let the AI agents respond"]) assert(AGENTS_WORDS.test(u), u);
  for (const u of ["how do I mitigate an S001 outage?", "which playbook is best", "the Risk agent"]) assert(!AGENTS_WORDS.test(u), u);
});

Deno.test("Q2 to Q4: the card's own follow-up is a mitigation study with the planning agents as an arm, on the stated budget", async () => {
  const follow = investFollowUp("S1", 4, 22, 5000);
  const r = await ask(follow);
  assertEquals([r.skill, r.outcome], ["mitigation", "proposed"]);
  const payload = (r.tables.proposals.at(-1)?.payload ?? {}) as { arms?: Array<{ label: string; recovery_overrides?: Record<string, unknown> }> };
  const arms = payload.arms ?? [];
  const agents = arms.find((a) => a.label === PLANNING_AGENTS_LABEL);
  assert(agents, `no agents arm among ${arms.map((a) => a.label).join(", ")}`);
  assertEquals(agents.recovery_overrides, { coordination: { ...PLANNING_AGENTS_PRESET, enabled: true, prep_budget: 5000 } });
  assertStringIncludes(r.reply, PLANNING_AGENTS_LABEL);
  // Without the words, the study is the playbooks alone, as before.
  const plain = await ask("How do I mitigate a S1 outage for 4 weeks from week 22?");
  const plainArms = ((plain.tables.proposals.at(-1)?.payload ?? {}) as { arms?: Array<{ label: string }> }).arms ?? [];
  assertEquals(plainArms.some((a) => a.label === PLANNING_AGENTS_LABEL), false);
});
