// Round 2 of the 2026-12-04 demo, through the chat HANDLER (ai-agents.md
// §27.8 decision 3, §30.3-4, §30.5 suite H's seam).
//
// Round 1 made a Validated Model stop reach the user word for word on the LLM
// path. Three things it left were only reachable through the handler:
//
//   ANSWER  the user's answer to that stop reached the Experiment Designer
//           ALONE: "run as validated", with no scenario — the agent turn is
//           stateless (§3.4-5), and the router classified the two words
//           fresh. One thread here: an ask no skill reads, the verbatim stop,
//           then "run as validated"; the agent turn must receive the ask AND
//           the choice, and the card must follow the model with its protocol
//           (replications and horizon).
//   MIXED   a mixed route (an advisory part and an artifact part) whose
//           artifact half hit the stop: the stop is server text, joined after
//           the verifier (index.ts `agentProse` with `!agent.verbatim`). With
//           the guard removed it is verified with the persona's prose, and a
//           persona answer the verifier replaces takes the stop with it.
//   RESUME  a plan resume whose agent turn hit the stop: the verifier is
//           skipped (index.ts `verifierOn && agent.ok && !agent.verbatim`), so
//           the reply is the rule's own words with nothing attached to them.
//
// Each guard's case goes red when its guard is removed: run with
// SUITE_H_IMPORTS mapping index.ts to a mutant copy (handler_flow.ts).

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
import { type DfFixture, loadFixtures, MODEL, THREAD, USER, VER } from "./harness/decision_flow.ts";
import { BASE_RUN, PROJECT } from "./harness/model_fixture.ts";
import type { ScriptedResponse } from "./harness/fetch_mock.ts";
import type { Row } from "./harness/stub_db.ts";
import { decideRun, parseRunChoice, resolveModelContext } from "../modelContext.ts";
import { AGENT_REPLICATIONS_DEFAULT_CAP } from "../experimentTools.ts";
import { resumeInstruction } from "../planTools.ts";

/** A design ask no skill reads (asserted below, not assumed). */
const ASK = "draft a run with S1 down from week 30 for two weeks";
const ANSWER = "run as validated";
/** The model's protocol count: neither the chat's exploratory cap nor its hard cap. */
const PROTOCOL_REPS = 8;
/** The fixture model's protocol horizon (model_fixture.ts). */
const PROTOCOL_WEEKS = 52;

const ANSWER_CASE = (state: string) => `ask, verbatim stop, "run as validated" in ONE thread: the card follows the model with its protocol · ${state}`;
const MIXED_CASE = (state: string) => `mixed route: the stop survives a persona answer the verifier replaces · ${state}`;
const RESUME_CASE = (state: string) => `plan resume: a stop is shipped as the rule's words, unverified · ${state}`;
const CASES = STATES.flatMap((s) => [ANSWER_CASE(s.name), MIXED_CASE(s.name), RESUME_CASE(s.name)]);

const SCHEDULE = [{ target: "supplier:S1", target_type: "node", start_day: 210, duration_days: 14, magnitude_pct: 100 }];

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

const route = (r: Record<string, unknown>) =>
  providerSays(JSON.stringify({ agent_id: "experiment-designer", intent: "experiment.design", confidence: 0.95, ...r }));
const ROUTE = route({ route: "artifact" });

/** The drafts the scripted model makes. The ask: neither a model nor
 * exploratory, the exploratory cap, its own horizon. */
const ASK_DRAFT = {
  new_scenario: { name: "S1 down wk30 (2w)", horizon_days: 364, disruption_schedule: SCHEDULE },
  policy_version_id: VER,
  replications: AGENT_REPLICATIONS_DEFAULT_CAP,
  title: "S1 down at week 30",
};
/** The answer: what the tool's description asks for a run that follows the
 * model — no horizon (the model's is used), the in-force card's id. */
const ANSWER_DRAFT = {
  new_scenario: { name: "S1 down wk30 (2w)", disruption_schedule: SCHEDULE },
  policy_version_id: VER,
  replications: AGENT_REPLICATIONS_DEFAULT_CAP,
  validated_model_id: MODEL,
  title: "S1 down at week 30",
};

const ANSWER_SCRIPT: ScriptedResponse[] = [
  // turn 1: router, the draft (the stop ends the turn).
  ROUTE,
  providerCalls("draft_experiment_spec", ASK_DRAFT),
  // turn 2: router, the draft, its report, the wrap-up.
  ROUTE,
  providerCalls("draft_experiment_spec", ANSWER_DRAFT),
  providerSays("I drafted the run that follows the model."),
  providerSays("I drafted the run that follows the Validated Model — review the card below and approve it before it runs."),
];

/** A persona answer the verifier cannot ground (a number no tool returned), twice. */
const UNGROUNDED = "The baseline fill rate is 93.7%, well inside the target band.";
const MIXED_SCRIPT: ScriptedResponse[] = [
  route({ route: "mixed", advisory_part: "how does the baseline look?", artifact_part: ASK }),
  providerCalls("draft_experiment_spec", ASK_DRAFT),
  providerSays(UNGROUNDED),
  providerSays(UNGROUNDED),
  providerSays(UNGROUNDED),
];

const RESUME_SCRIPT: ScriptedResponse[] = [
  providerCalls("draft_experiment_spec", ASK_DRAFT),
  providerSays("(a second hop the stop must never reach)"),
];

const PLAN = "cccccccc-cccc-4ccc-8ccc-cccccccccc01";

function fixtureFrom(base: DfFixture): DfFixture {
  return {
    ...structuredClone(base),
    id: "DESIGNER-STOP-ANSWER",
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

/** The rule's stop for `utterance` on this project — what a skill shows. */
async function ruleStop(h: HandlerFlow, utterance: string): Promise<string> {
  const decision = decideRun(await resolveModelContext(h.flow.ctx, utterance), parseRunChoice(utterance));
  return decision.kind === "stop" ? decision.message : `(the rule did not stop: ${decision.kind})`;
}

/** Records every provider request body from here on (the harness's mock answers). */
function recordBodies(): { bodies: unknown[]; restore: () => void } {
  const inner = globalThis.fetch;
  const bodies: unknown[] = [];
  globalThis.fetch = ((input: Request | URL | string, init?: RequestInit) => {
    const raw = init?.body;
    try {
      bodies.push(typeof raw === "string" ? JSON.parse(raw) : raw ?? null);
    } catch {
      bodies.push(raw);
    }
    return inner(input, init);
  }) as typeof fetch;
  return { bodies, restore: () => { globalThis.fetch = inner; } };
}

/** The provider call that ran the Experiment Designer's tool loop: the one
 * that declares draft_experiment_spec. */
function agentTurnBody(bodies: unknown[]): string | null {
  const hit = bodies.map((b) => JSON.stringify(b)).find((t) => t.includes('"name":"draft_experiment_spec"'));
  return hit ?? null;
}

async function driveAnswer(c: Clauses, h: HandlerFlow): Promise<void> {
  const t1 = await h.ask(ASK);
  c.check("precondition: no skill reads the ask, so the LLM tool loop drafts it", t1.ranSkill === null, `ran ${t1.ranSkill}`);
  const stop = await ruleStop(h, ASK);
  c.check("precondition: the ask meets the rule's stop, word for word", t1.reply === stop, `reply: ${JSON.stringify(t1.reply)}`);

  const rec = recordBodies();
  let t2;
  try {
    t2 = await h.ask(ANSWER);
  } finally {
    rec.restore();
  }
  c.check("precondition: no skill reads the answer either", t2.ranSkill === null, `ran ${t2.ranSkill}`);
  const agentBody = agentTurnBody(rec.bodies);
  c.check(
    "the Experiment Designer's turn receives the ask AND the choice, not the choice alone",
    agentBody !== null && agentBody.includes(ASK) && agentBody.includes(ANSWER),
    agentBody === null ? `no agent-turn request among ${rec.bodies.length}` : agentBody.slice(0, 600),
  );
  const cards = h.flow.cards;
  const p = (cards[0]?.payload ?? {}) as Row;
  const ns = (p.new_scenario ?? {}) as Row;
  const devs = (p.deviations ?? []) as Array<{ key: string }>;
  c.check(
    `ONE card that follows the model, with its protocol's ${PROTOCOL_REPS} replications and ${PROTOCOL_WEEKS}-week horizon`,
    cards.length === 1 && p.validated_model_id === MODEL && p.run_mode === undefined && p.policy_version_id === VER &&
      p.replications === PROTOCOL_REPS && ns.horizon_days === PROTOCOL_WEEKS * 7,
    `${cards.length} card(s); ${JSON.stringify({ model: p.validated_model_id, run_mode: p.run_mode, version: p.policy_version_id, reps: p.replications, horizon: ns.horizon_days })}`,
  );
  c.check(
    "no deviation from the protocol for replications or horizon",
    !devs.some((d) => d.key === "replications" || d.key === "horizon_weeks"),
    JSON.stringify(devs),
  );
  c.check("the card reaches the reply", t2.parts.some((x) => x.kind === "proposal"), JSON.stringify(t2.parts.map((x) => x.kind)));
  c.check("no run before the approval", h.flow.runs.length === 0, `${h.flow.runs.length} run(s)`);
}

async function driveMixed(c: Clauses, h: HandlerFlow): Promise<void> {
  // The verifier is what the guard keeps the stop away from.
  Deno.env.set("VERIFIER_ENABLED", "true");
  const t = await h.ask(ASK);
  const stop = await ruleStop(h, ASK);
  const router = t.events.find((e) => e.event_kind === "router.decision");
  c.check(
    "precondition: the turn took the mixed route to the Experiment Designer",
    (router?.payload as Row | undefined)?.route === "mixed" && t.ranSkill === null,
    JSON.stringify(router?.payload ?? null),
  );
  c.check(
    "precondition: the verifier replaced the persona's ungrounded answer",
    !t.reply.includes(UNGROUNDED),
    t.reply,
  );
  c.check(
    "the stop reaches the user word for word, after the persona's part",
    t.reply.endsWith(`\n\n${stop}`) && t.reply.split(stop).length === 2,
    `reply: ${JSON.stringify(t.reply)}\nstop:  ${JSON.stringify(stop)}`,
  );
  c.check("no card before the user chooses", h.flow.cards.length === 0, `${h.flow.cards.length} card(s)`);
}

async function driveResume(c: Clauses, h: HandlerFlow): Promise<void> {
  Deno.env.set("VERIFIER_ENABLED", "true");
  // A plan the Designer's own loop filed (no skill note), waiting on a run
  // that has finished.
  const t = h.flow.tables;
  t.chat_plans = [...(t.chat_plans ?? []), {
    id: PLAN, thread_id: THREAD, project_id: PROJECT, user_id: USER, agent_id: "experiment-designer",
    title: "S1 down at week 30", status: "active",
    steps: [
      { id: "run", label: "Run the S1 outage", status: "awaiting_run", ref: { run_id: BASE_RUN } },
      { id: "answer", label: "Answer from the run", status: "pending" },
    ],
    resume_count: 0, model_code: null, expires_at: new Date(Date.now() + 86_400_000).toISOString(), created_at: Date.now(),
  }];
  c.check(
    "precondition: the plan waits on a finished run",
    String(t.simulation_runs.find((r) => String(r.id) === BASE_RUN)?.status) === "done",
    "the bound run is not done",
  );
  const r = await h.resume(PLAN);
  const stop = await ruleStop(h, resumeInstruction({ stepId: "run", runId: BASE_RUN }));
  c.check("the resume's reply IS the rule's stop, word for word", r.reply === stop, `reply: ${JSON.stringify(r.reply)}\nwant:  ${JSON.stringify(stop)}`);
  c.check(
    "nothing the verifier attaches: the reply ships with the plan part alone",
    JSON.stringify(r.parts.map((x) => x.kind)) === JSON.stringify(["plan"]),
    JSON.stringify(r.parts.map((x) => x.kind)),
  );
  c.check("one provider call: the draft hop — no restatement, no verifier retry", r.providerCalls === 1, `${r.providerCalls} provider call(s)`);
  c.check("no card", h.flow.cards.length === 0, `${h.flow.cards.length} card(s)`);
}

if (Deno.env.get(INNER_ENV) === "1") {
  const base = (await loadFixtures()).find((f) => f.id === "DF-05");
  if (!base) throw new Error("no DF-05 fixture");
  const cases: Array<[(s: string) => string, ScriptedResponse[], (c: Clauses, h: HandlerFlow) => Promise<void>]> = [
    [ANSWER_CASE, ANSWER_SCRIPT, driveAnswer],
    [MIXED_CASE, MIXED_SCRIPT, driveMixed],
    [RESUME_CASE, RESUME_SCRIPT, driveResume],
  ];
  for (const state of STATES) {
    for (const [name, script, drive] of cases) {
      const n = name(state.name);
      Deno.test(n, async () => {
        await recordCase(n, {}, async (c) => {
          await inState(state, fixtureFrom(base), script, (h) => drive(c, h));
        });
      });
    }
  }
} else {
  Deno.test("round 2: a stop's answer, and the two verbatim guards, through the chat handler (one inner run)", async (t) => {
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
