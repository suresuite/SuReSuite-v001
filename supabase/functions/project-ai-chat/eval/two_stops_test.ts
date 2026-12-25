// The owner's thread of 2026-12-25: "what if ... S-CONN for 12 weeks" met two
// stops, how to run and how long, and each answer brought the other stop
// back. Here the thread is walked turn by turn through the real routing, the
// real skill and the real rule, over a project drifted from its model.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";
import { resolveRoutedUtterance } from "../router.ts";
import { joinAnswers, parseRunChoice } from "../modelContext.ts";
import { parseWhatIf } from "../whatIf.ts";
import { validatedProject } from "./harness/model_fixture.ts";
import { offeredChoices } from "../../_shared/nextSteps.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";

interface Card {
  run_mode?: string;
  new_scenario: { horizon_days: number; disruption_schedule: Array<{ start_day: number }> };
}

async function thread(graphHash = "graph-hash-2", patch: (t: Record<string, Row[]>) => void = () => {}) {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  tables.proposals ??= [];
  validatedProject(tables);
  patch(tables);
  const rpcs = makeAgentRpcs(tables, { graphHash });
  rpcs.current_policy_hash = () => "ph-run";
  const db = makeStubDb(tables, rpcs) as unknown as ToolContext["supabase"];
  const history: Array<{ role: string; content: string }> = [];
  const say = async (message: string) => {
    const utterance = resolveRoutedUtterance(message, history);
    const hit = matchSkill({ utterance, history });
    assert(hit, `no skill claims "${utterance}"`);
    const ctx: ToolContext = {
      projectId: PROJECT, userId: "22222222-2222-4222-8222-222222222222", supabase: db,
      draft: { userEmail: "a@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance: hit.input.utterance },
    };
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input: hit.input, opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    history.push({ role: "user", content: message }, { role: "assistant", content: turn.reply });
    return { outcome: turn.result.outcome, reply: turn.reply };
  };
  const card = () => (tables.proposals[0]?.payload ?? null) as Card | null;
  return { say, card };
}

function withDesigner(fn: () => Promise<void>): () => Promise<void> {
  return async () => {
    Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
    Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
    try { await fn(); } finally {
      Deno.env.delete("AGENT_ENABLED_IDS");
      Deno.env.delete("AGENT_EXPERIMENT_TYPES");
    }
  };
}

const LATE = "what if S1 has an outage at week 50 for 6 weeks";

Deno.test("two stops, two answers, one card: how to run, then how long", withDesigner(async () => {
  const t = await thread();
  const first = await t.say(LATE);
  assertEquals(first.outcome, "needs_choice", first.reply);
  assertEquals(offeredChoices(first.reply).map((c) => c.send), ["run as validated", "run as exploratory"]);
  const second = await t.say("run as validated");
  assertEquals(second.outcome, "needs_horizon", second.reply);
  assertEquals(offeredChoices(second.reply).map((c) => c.send), ["start at week 47", "extend the horizon"]);
  const third = await t.say("extend the horizon");
  assertEquals(third.outcome, "proposed", third.reply);
  assertEquals(t.card()!.new_scenario.horizon_days, (55 + 8) * 7);
}));

Deno.test("the earlier start the second stop offers is an answer too", withDesigner(async () => {
  const t = await thread();
  await t.say(LATE);
  await t.say("run as validated");
  const third = await t.say("start at week 47");
  assertEquals(third.outcome, "proposed", third.reply);
  assertEquals(t.card()!.new_scenario.disruption_schedule[0].start_day, 47 * 7);
}));

Deno.test("a changed mind at the second stop is the choice", withDesigner(async () => {
  const t = await thread();
  await t.say(LATE);
  await t.say("run as validated");
  const third = await t.say("run as exploratory");
  assertEquals(third.outcome, "proposed", third.reply);
  assertEquals(t.card()!.run_mode, "exploratory");
}));

Deno.test("no week named: the tool's default start is moved to fit the model, never past its end", withDesigner(async () => {
  const t = await thread("graph-hash-1");
  // Warm-up 2 weeks, 52 weeks: the default (week 6) fits up to 47 weeks.
  const r = await t.say("what if S1 has an outage for 12 weeks");
  assertEquals(r.outcome, "proposed", r.reply);
}));

Deno.test("a model whose measured weeks are too few offers no earlier start, and extending still files", withDesigner(async () => {
  const late = (tables: Record<string, Row[]>) => {
    for (const c of tables.model_validations) (c.protocol as Record<string, unknown>).warmup_week = 45;
  };
  const t = await thread("graph-hash-1", late);
  const stop = await t.say("what if S1 has an outage for 12 weeks");
  assertEquals(stop.outcome, "needs_horizon", stop.reply);
  assert(!/earlier start/.test(stop.reply), stop.reply);
  assertStringIncludes(stop.reply, "measures results from week 46");
  const done = await t.say("extend the horizon");
  assertEquals(done.outcome, "proposed", done.reply);
  // Where a start does fit, the default moves to it and says so.
  const fits = await thread("graph-hash-1", late);
  const moved = await fits.say("what if S1 has an outage for 5 weeks");
  assertEquals(moved.outcome, "proposed", moved.reply);
  assertEquals(fits.card()!.new_scenario.disruption_schedule[0].start_day, 48 * 7);
  assertStringIncludes(moved.reply, "the latest start that ends within the model's 52 weeks");
}));

Deno.test("the join: every answer once, the last mode wins, the answered week is the start", () => {
  const all = joinAnswers(LATE, ["run as validated", "extend the horizon", "run as validated"]);
  assertEquals(all, `${LATE} \u2014 extend the horizon \u2014 run as validated`);
  assertEquals(parseRunChoice(all), { mode: "model", extendHorizon: true, explicit: false });
  assertEquals(parseRunChoice("a run of the validated model \u2014 run as exploratory").mode, "exploratory");
  const ask = parseWhatIf(`what if S1 is down in weeks 50-55 \u2014 start at week 10`)!;
  assertEquals([ask.startWeek, ask.durationWeeks], [10, 6]);
});
