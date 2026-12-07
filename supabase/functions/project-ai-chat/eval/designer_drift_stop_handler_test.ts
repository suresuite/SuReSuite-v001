// The owner's demo of 2026-12-04 through the chat HANDLER, on the LLM path
// (ai-agents.md §27.8 decision 3, §30.3-4, §30.5 suite H's seam).
//
// designer_drift_stop_test.ts holds the draft tool and the agent loop: a
// Validated Model stop carries the rule's own words, and the loop ends the
// turn with them. This file holds the last hop, which neither of those can
// see: index.ts hands an agent turn's report to a persona WRAP-UP that writes
// the user-facing reply in its own voice — the step that produced "with 5
// replications ... confirm the replication count (5 ok?)". So an ask no skill
// reads is posted to the real handler (harness/handler_flow.ts), the router
// sends it to the Experiment Designer, the scripted model drafts the run with
// the exploratory cap, and what the user receives must be the rule's stop,
// word for word, with no wrap-up call made. Then "run as validated" files the
// card that follows the model with its protocol's replications.
//
// Run normally, this file spawns its own inner run under the seam (as
// handler_flow_test.ts does) and reports each inner case as a step.

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  type Clauses,
  type HandlerFlow,
  INNER_ENV,
  inState,
  providerSays,
  recordCase,
  runInnerSuite,
  STATES,
} from "./harness/handler_flow.ts";
import { type DfFixture, loadFixtures, MODEL, VER } from "./harness/decision_flow.ts";
import type { ScriptedResponse } from "./harness/fetch_mock.ts";
import type { Row } from "./harness/stub_db.ts";
import { decideRun, parseRunChoice, resolveModelContext } from "../modelContext.ts";
import { AGENT_REPLICATIONS_DEFAULT_CAP } from "../experimentTools.ts";

/** A design ask no skill reads (asserted below, not assumed). */
const ASK = "draft a run with S1 down from week 30 for two weeks";
const ANSWER = "run as validated";
/** The model's protocol count: neither the chat's exploratory cap nor its hard cap. */
const PROTOCOL_REPS = 8;
const PARAPHRASE = "I've got the scenario teed up: S1 fully disrupted for 14 days starting week 30, with 5 replications. " +
  "Pick one and confirm the replication count (5 ok?).";

const STOP_CASE = (state: string) => `LLM-path drift stop reaches the user word for word · ${state}`;
const ANSWER_CASE = (state: string) => `"run as validated" on the LLM path files the model's protocol · ${state}`;
const CASES = STATES.flatMap((s) => [STOP_CASE(s.name), ANSWER_CASE(s.name)]);

/** The draft the scripted model makes: neither a model nor exploratory, the exploratory cap. */
function draftArgs(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    new_scenario: {
      name: "S1 down wk30 (2w)",
      horizon_days: 364,
      disruption_schedule: [{ target: "supplier:S1", target_type: "node", start_day: 210, duration_days: 14, magnitude_pct: 100 }],
    },
    policy_version_id: VER,
    replications: AGENT_REPLICATIONS_DEFAULT_CAP,
    title: "S1 down at week 30",
    ...extra,
  };
}

/** An OpenAI chat-completions answer that calls one tool. */
function providerCalls(name: string, args: Record<string, unknown>): ScriptedResponse {
  return {
    json: {
      choices: [{
        message: {
          role: "assistant",
          content: null,
          tool_calls: [{ id: `call_${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } }],
        },
      }],
    },
  };
}

const ROUTE = providerSays(JSON.stringify({ route: "artifact", agent_id: "experiment-designer", intent: "experiment.design", confidence: 0.95 }));

/** The ask: router, the draft, then what a model would say next and what a
 * wrap-up would say — both PARAPHRASES, so a reply built from either fails. */
const STOP_SCRIPT: ScriptedResponse[] = [
  ROUTE,
  providerCalls("draft_experiment_spec", draftArgs()),
  providerSays(PARAPHRASE),
  providerSays(PARAPHRASE),
];

/** The answer (its own thread: the agent turn is stateless, §3.4-5, so the
 * earlier turn changes nothing it reads): router, the model names the model
 * and still sends the cap, its report, the wrap-up. */
const ANSWER_SCRIPT: ScriptedResponse[] = [
  ROUTE,
  providerCalls("draft_experiment_spec", draftArgs({ validated_model_id: MODEL })),
  providerSays("I drafted the run that follows the model."),
  providerSays("I drafted the run that follows the Validated Model — review the card below and approve it before it runs."),
];

function fixtureFrom(base: DfFixture): DfFixture {
  return {
    ...structuredClone(base),
    id: "DESIGNER-STOP",
    title: "An LLM-drafted run on a project that moved since its Validated Model",
    description: "A design ask no skill reads, on a policy-drifted project with a Validated Model.",
    project: { variant: "policy_drift", protocol_replications: PROTOCOL_REPS },
    utterance: ASK,
    disruption: undefined,
    arms: [],
    steps: undefined,
    expect: { outcome: "needs_choice", cards: 1, runs: 0, model_calls: 0, plan_statuses: null },
    known_red: undefined,
    pending_package: undefined,
    extra: undefined,
  } as DfFixture;
}

async function driveStop(c: Clauses, h: HandlerFlow): Promise<void> {
  const t1 = await h.ask(ASK);
  c.check("precondition: no skill reads the ask, so the LLM tool loop drafts it", t1.ranSkill === null, `ran ${t1.ranSkill}`);
  const model = await resolveModelContext(h.flow.ctx, ASK);
  const decision = decideRun(model, parseRunChoice(ASK));
  const want = decision.kind === "stop" ? decision.message : `(the rule did not stop: ${decision.kind})`;
  c.check("the rule stops this ask (the project moved since the model was validated)", decision.kind === "stop" && decision.code === "needs_choice", JSON.stringify(decision));
  c.check(
    "the reply IS the rule's stop, word for word — the model named, what moved, the choices",
    t1.reply === want,
    `reply: ${JSON.stringify(t1.reply)}\nwant:  ${JSON.stringify(want)}`,
  );
  c.check(
    "the stop asks nothing about replications and states no count",
    // A count is a BARE number: a date, time or label the stop names ("2026-11-16",
    // "15:16", "v5" — owner decision 2026-12-04) is the model's own fact.
    !/replicat|\breps?\b/i.test(t1.reply) &&
      !t1.reply.split(/[^\w.:/-]+/).some((t) => [AGENT_REPLICATIONS_DEFAULT_CAP, PROTOCOL_REPS].map(String).includes(t.replace(/[.:]+$/, ""))),
    t1.reply,
  );
  c.check(
    "two provider calls: the router and the one draft hop — no restatement, no wrap-up",
    t1.providerCalls === 2,
    `${t1.providerCalls} provider call(s)`,
  );
  c.check("no card before the user chooses", h.flow.cards.length === 0, `${h.flow.cards.length} card(s)`);
  const stored = t1.stored.find((r) => r.role === "assistant");
  c.check("the stored message is the same words", String(stored?.content ?? "") === want, String(stored?.content ?? "(none stored)"));
}

async function driveAnswer(c: Clauses, h: HandlerFlow): Promise<void> {
  const t2 = await h.ask(ANSWER);
  c.check("precondition: no skill reads the answer either", t2.ranSkill === null, `ran ${t2.ranSkill}`);
  const card = h.flow.cards[0];
  const p = (card?.payload ?? {}) as Row;
  c.check(
    `"run as validated" files ONE card that follows the model with its protocol's ${PROTOCOL_REPS} replications (not the cap of ${AGENT_REPLICATIONS_DEFAULT_CAP})`,
    h.flow.cards.length === 1 && p.validated_model_id === MODEL && p.run_mode === undefined && p.policy_version_id === VER &&
      p.replications === PROTOCOL_REPS,
    `${h.flow.cards.length} card(s); ${JSON.stringify({ model: p.validated_model_id, run_mode: p.run_mode, version: p.policy_version_id, reps: p.replications })}`,
  );
  c.check("the card reaches the reply", t2.parts.some((x) => x.kind === "proposal"), JSON.stringify(t2.parts.map((x) => x.kind)));
  c.check("no run before the approval", h.flow.runs.length === 0, `${h.flow.runs.length} run(s)`);
}

if (Deno.env.get(INNER_ENV) === "1") {
  const base = (await loadFixtures()).find((f) => f.id === "DF-05");
  if (!base) throw new Error("no DF-05 fixture");
  for (const state of STATES) {
    const stop = STOP_CASE(state.name);
    Deno.test(stop, async () => {
      await recordCase(stop, {}, async (c) => {
        await inState(state, fixtureFrom(base), STOP_SCRIPT, (h) => driveStop(c, h));
      });
    });
    const answer = ANSWER_CASE(state.name);
    Deno.test(answer, async () => {
      await recordCase(answer, {}, async (c) => {
        await inState(state, fixtureFrom(base), ANSWER_SCRIPT, (h) => driveAnswer(c, h));
      });
    });
  }
} else {
  Deno.test("the LLM-path drift stop, through the chat handler (one inner run)", async (t) => {
    const run = await runInnerSuite(new URL(import.meta.url));
    const tail = `\n--- inner run (exit ${run.code}) ---\n${run.stdout.slice(-6000)}\n${run.stderr.slice(-3000)}`;
    for (const name of CASES) {
      await t.step(name, () => {
        const rec = run.report.find((r) => r.name === name);
        assert(rec !== undefined, `the inner run never reported "${name}"${tail}`);
        assert(rec.ok, `${rec.error}\n--- clauses ---\n${rec.clauses.map((x) => `${x.ok ? "ok  " : "FAIL"} ${x.name}${x.ok ? "" : `: ${x.detail}`}`).join("\n")}`);
      });
    }
    await t.step("the inner run ran exactly these cases and exited 0", () => {
      assertEquals(run.report.map((r) => r.name).sort(), [...CASES].sort(), tail);
      assert(run.code === 0, `inner run exit ${run.code}${tail}`);
    });
  });
}
