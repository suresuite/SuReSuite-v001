// The escalation and the run brief (docs/demo/storyline.md section 5b), on the
// run the demo shows: docs/research/control-tower-trace.json, served here by
// the trace RPC's stub.
//
// Both are Report Builder templates (../../_shared/reportTemplates.ts): a
// person approves the proposal, and every number and every recorded message
// is resolved at render time, never stored in the draft. What is tested:
//
//   1. THE ESCALATION IS ABOUT A REAL REFUSAL. In week 10 the finance agent's
//      rules refused the buffer and the reservation for mC ("over preparedness
//      budget"). A draft for that week is filed; a draft for a week in which
//      finance refused nothing is not.
//   2. TWO OR THREE OPTIONS, and the recommendation cites the refusal by its
//      ref. A ref the run does not hold is refused.
//   3. THE RUN BRIEF prints the run's results and its conversation, and for a
//      run with no recorded conversation prints the reason instead.
//   4. NO MODEL IS CALLED: the recommendation text below is this test's own
//      argument, labelled as such.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { reviewDump } from "./harness/review_dump.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import "../agentTurn.ts";
import { explainSkill } from "../skills/explain.ts";
import { EVERY_FLAG, withFlags } from "./harness/production_flags.ts";
import {
  REPORT_SOURCE_TOOLS,
  REPORT_TEMPLATES,
  resolveReportSections,
  type ReportSectionSpec,
} from "../../_shared/reportTemplates.ts";

const REPO = new URL("../../../../", import.meta.url);
const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const RUN = "dddddddd-0000-4000-8000-000000000001";
const PLAIN_RUN = "dddddddd-0000-4000-8000-000000000002";

const OPTIONS = [
  "Keep finance's decision [w10#7]: no buffer for mC, and accept that P3 is exposed if Supplier C stops.",
  "Raise the preparedness budget so the mC buffer is funded as well.",
  "Fund the mC buffer by taking it from the mD buffer, which protects less.",
];
// The test's own text, standing in for a model's draft. No model wrote it.
const RECOMMENDATION =
  "Test text, not a model's answer. Finance refused the buffer [w10#7] and the reservation [w10#8] for mC because the " +
  "preparedness budget was spent. The director should choose between the options below.";

async function world() {
  // A FROZEN recorded trace in which finance refuses in week 10 (the study's trace before it moved to the
  // demo project, whose budget covers every request). The study's current trace has no refusal to escalate.
  const trace = JSON.parse(await Deno.readTextFile(new URL("./fixtures/escalation/trace-with-refusal.json", import.meta.url)));
  const tables: Record<string, Row[]> = {
    simulation_runs: [
      {
        id: RUN, project_id: PROJECT, status: "done", rep_count_target: 1, rep_count_done: 1,
        aggregate_kpis: { fill_rate: { mean: 0.998 } }, created_at: 2,
        // The study's outage: Supplier A, weeks 30 to 45 (docs/research/control-tower.json, events.outage).
        disruption_schedule: [{ target: "node:A", target_type: "node", start_day: 210, duration_days: 112, magnitude_pct: 100 }],
        warmup_detected_at: 10,
      },
      { id: PLAIN_RUN, project_id: PROJECT, status: "done", rep_count_target: 12, rep_count_done: 12, aggregate_kpis: { fill_rate: { mean: 0.93 } }, created_at: 1 },
    ],
    proposals: [],
  };
  const db = makeStubDb(tables, {
    ...makeAgentRpcs(tables),
    run_decision_trace: (a) =>
      a.p_run_id === RUN ? trace : { run_id: a.p_run_id, weeks: [], record_count: 0, dropped: 0, expired: false },
  });
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: "33333333-3333-4333-8333-333333333333",
      modelCode: "test-no-model",
      providerCode: "none",
      canProposals: true,
      utterance: "Finance said no to protecting mC. What should the director decide?",
      mode: "review",
    },
  };
  return { ctx, db, tables };
}

function enabled<T>(fn: () => Promise<T>): Promise<T> {
  Deno.env.set("AGENT_ENABLED_IDS", "report-builder");
  Deno.env.set("FILE_WORKSPACE_ENABLED", "true");
  return fn().finally(() => {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("FILE_WORKSPACE_ENABLED");
  });
}

const draft = (ctx: ToolContext, args: Record<string, unknown>) =>
  enabled(() => executeTool("draft_decision_report", args, ctx));

const escalation = (over: Record<string, unknown> = {}) => ({
  template_id: "escalation",
  run_id: RUN,
  week: 10,
  options: OPTIONS,
  narrative_md: RECOMMENDATION,
  citations: [{ kind: "run", ref: RUN }],
  ...over,
});

const refusal = (env: ToolEnvelope): string => {
  assert(env.kind !== "proposal", "expected a refusal, got a proposal");
  return typeof env.data === "string" ? env.data : JSON.stringify(env.data);
};

Deno.test("escalation: week 10's refusal for mC is filed as a proposal a person approves, with the refused refs and the options as data", async () => {
  const w = await world();
  const env = await draft(w.ctx, escalation());
  assertEquals(env.kind, "proposal", JSON.stringify(env.data));
  const row = w.tables.proposals[0];
  assertEquals(row.status, "proposed");
  assertEquals(row.provenance, "llm_drafted");
  const payload = row.payload as { template_id: string; sections: ReportSectionSpec[]; escalation: Record<string, unknown> };
  assertEquals(payload.template_id, "escalation");
  assertEquals(payload.escalation, { week: 10, refused_refs: ["w10#7", "w10#8"], recommendation: RECOMMENDATION, options: OPTIONS });
  // The draft stores where to read, never what was read.
  assertEquals(payload.sections[0], {
    kind: "table",
    title: "What finance refused in week 10",
    source: { tool: "get_agent_conversation", args: { run_id: RUN, week: 10, agent: "finance", limit: 60 } },
  });
  const narrative = payload.sections[payload.sections.length - 1];
  assert(narrative.kind === "narrative");
  assertEquals(narrative.title, "AI-drafted recommendation");
  assertStringIncludes(narrative.narrative_md, "**Options for the director**");
  assertStringIncludes(narrative.narrative_md, `3. ${OPTIONS[2]}`);

  // Rendered: the refusal is the run's own record, word for word.
  const resolved = await enabled(() => resolveReportSections(w.db, { projectId: PROJECT, userId: USER }, payload.sections));
  const table = resolved[0];
  assertEquals(table.provenance, "deterministic");
  const ref = table.columns.indexOf("ref");
  const detail = table.columns.indexOf("detail");
  const seven = table.rows.find((r) => r[ref] === "w10#7");
  assert(seven, "w10#7 is not in the rendered table");
  assertStringIncludes(String(seven[detail]), '"material":"mC"');
  assertStringIncludes(String(seven[detail]), "over preparedness budget");

  const why = await enabled(() => executeTool("get_agent_conversation", { run_id: RUN, week: 10, agent: "finance" }, w.ctx));
  assertEquals(why.kind, "table");
  await reviewDump("escalation", { proposal: row, resolved, why });
});

Deno.test("escalation: a week in which finance refused nothing is not escalated", async () => {
  const w = await world();
  const env = await draft(w.ctx, escalation({ week: 31, narrative_md: RECOMMENDATION.replaceAll("w10", "w31") }));
  assertStringIncludes(refusal(env), "nothing to escalate");
  assertEquals(w.tables.proposals.length, 0);
});

Deno.test("escalation: a run with no recorded conversation is not escalated, and the reason is the trace's own", async () => {
  const w = await world();
  const env = await draft(w.ctx, escalation({ run_id: PLAIN_RUN }));
  assertStringIncludes(refusal(env), "nothing to escalate from week 10");
  assertStringIncludes(refusal(env), "12 replications");
  assertEquals(w.tables.proposals.length, 0);
});

Deno.test("escalation: two or three options, never one and never four", async () => {
  const w = await world();
  for (const options of [[OPTIONS[0]], [...OPTIONS, "A fourth option."]]) {
    assertStringIncludes(refusal(await draft(w.ctx, escalation({ options }))), "2 or 3 options");
  }
  assertEquals((await draft(w.ctx, escalation({ options: OPTIONS.slice(0, 2) }))).kind, "proposal");
  assertStringIncludes(refusal(await draft(w.ctx, escalation({ options: undefined }))), "requires options");
});

Deno.test("escalation: the recommendation must cite the refusal, and may not cite a message the run does not hold", async () => {
  const w = await world();
  const uncited = await draft(w.ctx, escalation({ narrative_md: "Finance said no to mC.", options: OPTIONS.map((o) => o.replace(" [w10#7]", "")) }));
  assertStringIncludes(refusal(uncited), "must cite the refusal");
  assertStringIncludes(refusal(uncited), "[w10#7], [w10#8]");
  const invented = await draft(w.ctx, escalation({ narrative_md: `${RECOMMENDATION} See also [w10#999].` }));
  assertStringIncludes(refusal(invented), "[w10#999], which is not a recorded message");
  // A real message of another week may be cited.
  assertEquals((await draft(w.ctx, escalation({ narrative_md: `${RECOMMENDATION} Later, in week 31 [w31#1].` }))).kind, "proposal");
  assertEquals(w.tables.proposals.length, 1);
});

Deno.test("escalation and run brief: week and options belong to these templates only", async () => {
  const w = await world();
  assertStringIncludes(refusal(await draft(w.ctx, { template_id: "run-results", run_id: RUN, week: 10 })), "takes no week");
  assertStringIncludes(refusal(await draft(w.ctx, { template_id: "run-brief", run_id: RUN, options: OPTIONS })), "takes no options");
  assertStringIncludes(refusal(await draft(w.ctx, { template_id: "run-brief", run_id: RUN, week: 2.5 })), "whole week number");
});

Deno.test("run brief: the run's results, then what its agents said and did; a run without a conversation prints the reason", async () => {
  const w = await world();
  const env = await draft(w.ctx, { template_id: "run-brief", run_id: RUN, title: "The quarter, in one page" });
  assertEquals(env.kind, "proposal", JSON.stringify(env.data));
  const payload = w.tables.proposals[0].payload as { sections: ReportSectionSpec[] };
  assertEquals(payload.sections.map((s) => [s.kind, s.title]), [
    ["kpi_grid", "What the run achieved"],
    ["table", "What the agents said and did"],
  ]);
  const resolved = await enabled(() => resolveReportSections(w.db, { projectId: PROJECT, userId: USER }, payload.sections));
  assertEquals(resolved[1].columns, ["ref", "week", "act", "kind", "from", "to", "what", "detail"]);
  assertEquals(resolved[1].rows.length, 60);
  assertEquals(resolved.map((s) => s.provenance), ["deterministic", "deterministic"]);
  await reviewDump("run-brief", { proposal: w.tables.proposals[0], resolved });

  // One week only.
  const weekly = REPORT_TEMPLATES["run-brief"].build({ run_id: RUN, week: 10 });
  const ten = (await enabled(() => resolveReportSections(w.db, { projectId: PROJECT, userId: USER }, weekly)))[1];
  assert(ten.rows.length > 0 && ten.rows.every((r) => r[1] === 10));

  // No conversation recorded: the section says why, in one note row.
  const plain = REPORT_TEMPLATES["run-brief"].build({ run_id: PLAIN_RUN });
  const none = (await enabled(() => resolveReportSections(w.db, { projectId: PROJECT, userId: USER }, plain)))[1];
  assertEquals(none.columns, ["Note"]);
  assertStringIncludes(String(none.rows[0][0]), "12 replications");
});

Deno.test("the conversation is a registered report source", () => {
  assert(REPORT_SOURCE_TOOLS.includes("get_agent_conversation"));
  assertEquals(REPORT_TEMPLATES["escalation"].narrativeRequired, true);
  assertEquals(REPORT_TEMPLATES["escalation"].requiredArgs, ["run_id", "week", "options"]);
});

// "Why?" on the same recorded run. The explain skill is code, not a model: it
// lists the week's recorded messages with their refs through the tool.
Deno.test("why?: the recorded run's week 31, listed with citable refs by the explain skill - no model writes it", async () => {
  const w = await world();
  const input = { utterance: "Why did the cost rise in week 31?", history: [] };
  const match = explainSkill.recognize(input);
  assert(match, "the explain skill claims a why-question about a week");
  // A question about one agent's action is NOT claimed by the skill: it goes to
  // the model, which has the same tool. That path needs a model and is not run here.
  assertEquals(explainSkill.recognize({ utterance: "Why did procurement buy from Supplier B in week 31?", history: [] }), null);
  const r = await withFlags({}, () => explainSkill.run(w.ctx, match, input, { canDraft: false, enabledAgents: [] }), [...EVERY_FLAG]);
  assertEquals(r.calls.map((c) => c.name), ["get_run_results", "get_agent_conversation"]);
  assertStringIncludes(r.reply, "These agents follow fixed rules.");
  assertStringIncludes(r.reply, "Week 31 is inside the disruption: A outage, weeks 30\u201345.");
  const table = r.parts.find((p) => p.kind === "table")?.data as { columns: string[]; rows: unknown[][] };
  assert(table.rows.length > 0 && table.rows.every((row) => /^w31#\d+$/.test(String(row[0]))));
  assertStringIncludes(r.reply, `[${table.rows[0][0]}]`);
  await reviewDump("why", { utterance: input.utterance, reply: r.reply, table });
});
