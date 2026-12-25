// ai-agents.md section 32: the form of an answer follows the job of its data.
//
// The chooser is a table and is tested as one. The two forms added with it -
// the weekly line and the pair - are tested through the skill that produces
// them (results), over the modeler fixture: every value asserted is a stored
// value of a run.

import { assert, assertEquals } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";
import { validatedProject } from "./harness/model_fixture.ts";
import { answerViolations, isAnswerCard, type AnswerCardData } from "../../_shared/answerCard.ts";
import { chooseForm, RANKING_BARS_MAX } from "../../_shared/answerForm.ts";

// The cards the server ships for the two forms are goldens the client's
// tests render (fixtures/answers/, as answer_card_test.ts keeps the others).
const DIR = new URL("./fixtures/answers/", import.meta.url);
const WRITE = Deno.env.get("ANSWER_WRITE") === "1";
async function golden(name: string, card: AnswerCardData): Promise<void> {
  const file = new URL(`${name}.json`, DIR);
  const text = JSON.stringify(card, null, 2) + "\n";
  if (WRITE) return await Deno.writeTextFile(file, text);
  assertEquals(text, await Deno.readTextFile(file), `fixtures/answers/${name}.json is stale: run with ANSWER_WRITE=1 and review the change`);
}

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

async function ask(utterance: string, patch: (t: Record<string, Row[]>) => void = () => {}) {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  tables.proposals ??= [];
  validatedProject(tables);
  patch(tables);
  const rpcs = makeAgentRpcs(tables, { graphHash: "graph-hash-1" });
  const ctx: ToolContext = {
    projectId: PROJECT, userId: USER,
    supabase: makeStubDb(tables, rpcs) as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: null, modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance },
  };
  const input = { utterance, history: [] };
  const hit = matchSkill(input);
  assert(hit, `no skill claims "${utterance}"`);
  const turn = await runSkillTurn({
    skill: hit.skill, match: hit.match, input, opts: { canDraft: false, enabledAgents: [] },
    ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
  });
  const card = turn.result.parts.find((p) => p.kind === "answer")?.data as AnswerCardData | undefined;
  return { skill: hit.skill.id as string, outcome: turn.result.outcome, reply: turn.reply, parts: turn.result.parts, card, tables };
}

Deno.test("the chooser: one form per shape of answer", () => {
  const rows: Array<[Parameters<typeof chooseForm>[0], string]> = [
    [{ kind: "single" }, "figures"],
    [{ kind: "ranking", items: 5 }, "bars"],
    [{ kind: "ranking", items: 1 }, "figures"],
    [{ kind: "ranking", items: RANKING_BARS_MAX + 1 }, "table"],
    [{ kind: "comparison", levels: 4, intervals: true }, "intervals"],
    [{ kind: "comparison", levels: 4, intervals: false }, "bars"],
    [{ kind: "comparison", levels: 1, intervals: true }, "figures"],
    [{ kind: "series", points: 80 }, "line"],
    [{ kind: "series", points: 1 }, "figures"],
    [{ kind: "series", points: 0 }, "figures"],
    [{ kind: "pair" }, "pair"],
    [{ kind: "attributes" }, "table"],
  ];
  for (const [shape, form] of rows) assertEquals(chooseForm(shape), form, JSON.stringify(shape));
});

Deno.test("results: a run that stored a weekly series is a line - the mean of its replications, week by week, with the disruption marked", async () => {
  const r = await ask("what did the last run show?", (t) => {
    t.run_replications = [];
    for (const run of t.simulation_runs) {
      run.disruption_schedule = [{ target: "node:S1", start_day: 21, duration_days: 21, magnitude_pct: 100 }];
      t.run_replications.push(
        { run_id: run.id, rep_index: 0, status: "done", kpis: { fill_rate: 0.8 }, time_series: { fill_rate: [1, 1, 1, 0.9, 0.5, 0.4, 0.6, 0.9, 1, 1] } },
        { run_id: run.id, rep_index: 1, status: "done", kpis: { fill_rate: 0.9 }, time_series: { fill_rate: [1, 1, 1, 1, 0.7, 0.6, 0.8, 0.9, 1, 1] } },
        // A replication that did not finish is not in the mean.
        { run_id: run.id, rep_index: 2, status: "failed", kpis: {}, time_series: { fill_rate: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
      );
    }
  });
  assertEquals([r.skill, r.outcome], ["results", "brief"]);
  assert(r.card && isAnswerCard(r.card), "the answer card is sent");
  assertEquals(answerViolations(r.card), []);
  const c = r.card.chart;
  assert(c?.form === "line", `the chart is ${c?.form}`);
  assertEquals(c.points.map((p) => [p.week, Number(p.raw.toFixed(6))]), [[1, 1], [2, 1], [3, 1], [4, 0.95], [5, 0.6], [6, 0.5], [7, 0.7], [8, 0.9], [9, 1], [10, 1]]);
  assertEquals(c.band, { from: 3, to: 5, text: "S1 disrupted" });
  assert(r.card.figures.length >= 1 && r.card.figures.length <= 3);
  assert(r.card.table && r.card.table.rows.length >= r.card.figures.length, "every KPI stays one switch away");
  assertEquals(r.card.runs.length, 1);
  await golden("results-line", r.card);
});

Deno.test("results: a run with no stored series is figures and its table, with no chart", async () => {
  const r = await ask("what did the last run show?", (t) => {
    for (const x of t.run_replications ?? []) delete x.time_series;
  });
  assert(r.card);
  assertEquals(r.card.chart, null);
  assert(r.card.method.some((s) => s.id === "series" && s.status === "skipped"));
  assertEquals(answerViolations(r.card), []);
});

Deno.test("results: two runs are a pair - both values on one scale, the difference stated with its kind", async () => {
  const A = "aaaaaaaa-0000-4000-8000-0000000000a1", B = "bbbbbbbb-0000-4000-8000-0000000000b2";
  const r = await ask(`compare runs ${A} and ${B}`, (t) => {
    const like = t.simulation_runs.find((x) => x.status === "done")!;
    t.simulation_runs.push(
      { ...like, id: A, seed: 42, rep_count_done: 2, rep_count_target: 2, aggregate_kpis: { fill_rate: 0.9 }, created_at: "2026-01-01" },
      { ...like, id: B, seed: 42, rep_count_done: 2, rep_count_target: 2, aggregate_kpis: { fill_rate: 0.8 }, created_at: "2026-01-02" },
    );
    t.run_replications = [...(t.run_replications ?? []),
      { run_id: A, rep_index: 0, status: "done", kpis: { fill_rate: 0.88 } }, { run_id: A, rep_index: 1, status: "done", kpis: { fill_rate: 0.92 } },
      { run_id: B, rep_index: 0, status: "done", kpis: { fill_rate: 0.79 } }, { run_id: B, rep_index: 1, status: "done", kpis: { fill_rate: 0.81 } }];
  });
  assertEquals([r.skill, r.outcome], ["results", "compared_paired"], r.reply);
  assert(r.card, "the answer card is sent");
  assertEquals(answerViolations(r.card), []);
  const c = r.card.chart;
  assert(c?.form === "pair");
  assertEquals(c.bars.map((b) => [b.raw, b.tone]), [[0.9, "rest"], [0.8, "loss"]]);
  assertEquals(c.change.label, "Difference (paired, 95%)");
  assertEquals(c.change.tone, "loss");
  // The difference printed is the table's own cell.
  assertEquals(c.change.text, r.card.table!.rows[0][3]);
  await golden("results-pair", r.card);
});

Deno.test("a card with a broken line or pair is refused where it is made", () => {
  const base = {
    version: 1 as const, skill: "results", label: "x", context: null, persona: null, headline: "h.", reason: null, interpretation: null,
    figures: [], table: { title: "t", columns: ["a"], rows: [["1"]] }, trust: { state: "model" as const, text: "t" },
    next_steps: [], method: [], method_summary: "", assumptions: [], runs: [],
  };
  const line = (points: Array<{ week: number; raw: number; text: string }>, band: { from: number; to: number; text: string } | null = null): AnswerCardData =>
    ({ ...base, chart: { form: "line", title: "t", series: "s", points, band, caption: "" } });
  assertEquals(answerViolations(line([{ week: 1, raw: 1, text: "1" }, { week: 2, raw: 0.5, text: "0.5" }])), []);
  assert(answerViolations(line([{ week: 1, raw: 1, text: "1" }])).length > 0, "one point is not a line");
  assert(answerViolations(line([{ week: 2, raw: 1, text: "1" }, { week: 1, raw: 1, text: "1" }])).length > 0, "weeks out of order");
  assert(answerViolations(line([{ week: 1, raw: NaN, text: "" }, { week: 2, raw: 1, text: "1" }])).length > 0, "a point on no number");
  assert(answerViolations(line([{ week: 1, raw: 1, text: "1" }, { week: 2, raw: 1, text: "1" }], { from: 5, to: 2, text: "x" })).length > 0, "a band backwards");
  const bar = (raw: number) => ({ label: "a", text: String(raw), raw, tone: "rest" as const, note: null });
  const pair: AnswerCardData = { ...base, chart: { form: "pair", title: "t", bars: [bar(1), bar(2)], change: { label: "Difference", text: "+1", tone: "pick" }, caption: "" } };
  assertEquals(answerViolations(pair), []);
  assert(answerViolations({ ...pair, chart: { ...pair.chart!, change: { label: "", text: "", tone: "pick" } } as never }).length > 0, "a pair with no difference");
});
