// The owner's demo of 2026-12-04, on the LLM path (ai-agents.md §30.3-4,
// §27.8 decision 3).
//
// On the project "demo - control unit supply network", which has a Validated
// Model, the owner typed a what-if no skill read. The Experiment Designer's
// LLM tool loop drafted the run itself (5 replications: the chat's
// EXPLORATORY cap), the draft tool stopped it because the project had moved
// since the model was validated, and the user read the model's own prose:
// "with 5 replications ... Pick one and confirm the replication count (5
// ok?)". The stop is the Validated Model rule's, so the user must read the
// rule's own words, exactly as a skill shows them: the model named, what
// moved, the choices, and no replication question. And the answer "run as
// validated" must file a run with the MODEL's protocol, never the
// exploratory cap.
//
// Deterministic: the real draft handler, the real agent-turn loop with a
// scripted provider, the ed-01 stub project patched into each state.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { installFetchMock, type ScriptedResponse } from "./harness/fetch_mock.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import { AGENT_REPLICATIONS_DEFAULT_CAP } from "../experimentTools.ts";
import { decideRun, parseRunChoice, resolveModelContext } from "../modelContext.ts";
import { runAgentTurn } from "../agentTurn.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const VER = "44444444-4444-4444-8444-444444444401";
const MODEL = "88888888-8888-4888-8888-888888888801";

/** The sentence the owner typed (no "what if", no "?": no skill reads it). */
const DEMO = "if there are a disruption with supplier S1 at week 30, disruption last 2 weeks, what are impacts";

/** The model's protocol: a count that is neither the exploratory cap (5) nor
 * the chat's hard cap (30), so a card carrying it followed the protocol. */
const PROTOCOL = { replications: 12, horizon_weeks: 40, warmup_week: 12, root_seed: 42, crn: true };

/** What the LLM sent on the owner's turn: neither a model nor exploratory,
 * and the exploratory cap as its count. */
const DRAFT: Record<string, unknown> = {
  new_scenario: {
    name: "S1 outage wk30 (2w)",
    horizon_days: PROTOCOL.horizon_weeks * 7,
    disruption_schedule: [{ target: "supplier:S1", target_type: "node", start_day: 210, duration_days: 14, magnitude_pct: 100 }],
  },
  policy_version_id: VER,
  replications: AGENT_REPLICATIONS_DEFAULT_CAP,
  title: "S1 outage at week 30",
};

interface Harness {
  ctx: ToolContext;
  db: StubDb;
}

async function harness(state: "matching" | "policy_drift" | "none", utterance: string): Promise<Harness> {
  const f = JSON.parse(
    await Deno.readTextFile(new URL("./fixtures/experiment-designer/ed-01-simple-run.json", import.meta.url)),
  );
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const card = tables.model_validations[0];
  card.protocol = { ...PROTOCOL };
  card.name = "Q4 baseline";
  if (state === "none") tables.model_validations = [];
  if (state === "matching") {
    const { data } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
    card.policy_hash = String(data);
  }
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: "33333333-3333-4333-8333-333333333333",
      modelCode: "gemini-2.5-flash",
      providerCode: "gemini",
      canProposals: true,
      utterance,
    },
  };
  return { ctx, db };
}

function withDesigner(fn: () => Promise<void>): () => Promise<void> {
  return () => {
    Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
    Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
    Deno.env.delete("DRAFT_MODEL_GUARD");
    return fn().finally(() => {
      Deno.env.delete("AGENT_ENABLED_IDS");
      Deno.env.delete("AGENT_EXPERIMENT_TYPES");
    });
  };
}

/** The words the user is shown for a stop: the envelope's `meta.reply`. */
function replyOf(env: ToolEnvelope): unknown {
  return (env.meta as Record<string, unknown>).reply;
}

/** A stop's words for the user: present, and a string. */
function stopReply(env: ToolEnvelope): string {
  const r = replyOf(env);
  assert(typeof r === "string" && r.length > 0, `the stop carries no words for the user (meta.reply is ${JSON.stringify(r ?? null)}); data: ${String(env.data).slice(0, 300)}`);
  return r as string;
}

/** The rule's own stop for this project and these words — what a skill shows. */
async function ruleStop(h: Harness, utterance: string): Promise<string> {
  const model = await resolveModelContext(h.ctx, utterance);
  const decision = decideRun(model, parseRunChoice(utterance));
  assertEquals(decision.kind, "stop", "the rule stops this ask");
  return decision.kind === "stop" ? decision.message : "";
}

/** A stop the user reads: no replication question, and no replication count —
 * none of the counts in play (the exploratory cap the LLM carried, the
 * protocol's) as a bare number. A number inside a date, a time or a label
 * ("2026-11-12", "15:16", "v5", "Q4") is the model's own fact, not a count:
 * the stop names when the model was validated and what was saved since
 * (owner decision 2026-12-04), so "no digit outside the model's name" would
 * fail the message the owner asked for. */
function assertNoReplicationCount(text: string, counts: number[]): void {
  assert(!/replicat|\breps?\b/i.test(text), `the stop asks nothing about replications: ${text}`);
  const bare = new Set(counts.map(String));
  for (const token of text.split(/[^\w.:/-]+/)) {
    const n = token.replace(/[.:]+$/, "");
    assert(!bare.has(n), `the stop states a replication count (${n}): ${text}`);
  }
}

function assertNoInventedDetail(text: string): void {
  assertNoReplicationCount(text, [AGENT_REPLICATIONS_DEFAULT_CAP, PROTOCOL.replications]);
}

function payloadOf(h: Harness, env: ToolEnvelope): Record<string, unknown> {
  assertEquals(env.kind, "proposal", `expected a card, got ${env.kind}: ${String(env.data)}`);
  const id = String((env.data as Record<string, unknown>).proposal_id);
  const row = h.db.tables.proposals.find((p) => String(p.id) === id);
  if (!row) throw new Error(`proposal ${id} not stored`);
  return row.payload as Record<string, unknown>;
}

// ─── the stop: the rule's words, for the user, exactly ─────────────────────

Deno.test(
  "drift stop (the owner's turn): the tool hands the user decideRun's message exactly — model named, what moved, the choices, no replication question",
  withDesigner(async () => {
    const h = await harness("policy_drift", DEMO);
    const env = await executeTool("draft_experiment_spec", DRAFT, h.ctx);
    assertEquals(env.meta.note, "needs_choice");
    assertEquals(h.db.tables.proposals.length, 0, "no card");
    const text = stopReply(env);
    assertEquals(text, await ruleStop(h, DEMO), "the user reads the rule's own stop, word for word");
    assertStringIncludes(text, '"Q4 baseline"', "the model is named");
    assertStringIncludes(text, "run as validated");
    assertStringIncludes(text, "run as exploratory");
    assertStringIncludes(text, "re-validate");
    assertNoInventedDetail(text);
  }),
);

Deno.test(
  "drift stop for a model the LLM NAMED: the same words, exactly",
  withDesigner(async () => {
    const h = await harness("policy_drift", DEMO);
    const env = await executeTool("draft_experiment_spec", { ...DRAFT, validated_model_id: MODEL }, h.ctx);
    assertEquals(env.meta.note, "needs_choice");
    assertEquals(stopReply(env), await ruleStop(h, DEMO));
    assertNoInventedDetail(stopReply(env));
  }),
);

Deno.test(
  "no model: the user reads the rule's no-model stop exactly (the validate step)",
  withDesigner(async () => {
    const h = await harness("none", DEMO);
    const env = await executeTool("draft_experiment_spec", DRAFT, h.ctx);
    assertEquals(env.meta.note, "no_model");
    assertEquals(stopReply(env), await ruleStop(h, DEMO));
  }),
);

Deno.test(
  "a card that files carries no stop text (meta.reply is only for a stop)",
  withDesigner(async () => {
    const h = await harness("matching", DEMO);
    const env = await executeTool("draft_experiment_spec", DRAFT, h.ctx);
    payloadOf(h, env);
    assertEquals(replyOf(env), undefined);
  }),
);

// ─── the loop: the stop ends the turn, nothing is restated ──────────────────

/** Gemini: hop 1 calls the draft tool; hop 2 would be the model's own prose. */
function scriptedTurn(args: Record<string, unknown>): ScriptedResponse[] {
  return [
    { json: { candidates: [{ content: { parts: [{ functionCall: { name: "draft_experiment_spec", args } }] } }] } },
    {
      json: {
        candidates: [{
          content: {
            parts: [{
              text: "I've got the scenario teed up: S1 fully disrupted for 14 days starting week 30, with 5 replications. " +
                "Pick one and confirm the replication count (5 ok?).",
            }],
          },
        }],
      },
    },
  ];
}

Deno.test(
  "the Designer's LLM turn: a drift stop ENDS the turn with the rule's words — no second model call, no paraphrase",
  withDesigner(async () => {
    const h = await harness("policy_drift", DEMO);
    Deno.env.set("GEMINI_API_KEY", "test-gemini-key");
    const mock = installFetchMock(scriptedTurn(DRAFT));
    try {
      const turn = await runAgentTurn({ agentId: "experiment-designer", modelId: "gemini-2.5-flash", utterance: DEMO, ctx: h.ctx });
      assert(turn.ok, `turn failed: ${turn.error}`);
      assertEquals(mock.calls.length, 1, "the stop is not handed back to the model to restate");
      assertEquals(turn.reply, await ruleStop(h, DEMO), "the turn's reply is the rule's stop, word for word");
      assertEquals((turn as unknown as Record<string, unknown>).verbatim, true, "and says it is the tool's own words, so no wrap-up restates it");
      assertEquals(turn.proposalPart, null, "no card");
      assertNoInventedDetail(turn.reply);
    } finally {
      mock.restore();
      Deno.env.delete("GEMINI_API_KEY");
    }
  }),
);

// ─── the answer: "run as validated" files the model's protocol ──────────────

const ANSWERED = `${DEMO} — run as validated`;

Deno.test(
  "\"run as validated\" with the model NAMED: the card follows the model with its protocol's replications, not the exploratory cap",
  withDesigner(async () => {
    const h = await harness("policy_drift", ANSWERED);
    const env = await executeTool("draft_experiment_spec", { ...DRAFT, validated_model_id: MODEL }, h.ctx);
    const p = payloadOf(h, env);
    assertEquals(p.validated_model_id, MODEL);
    assertEquals(p.run_mode, undefined, "not exploratory");
    assertEquals(p.policy_version_id, VER, "the model's own policy version");
    assertEquals(p.replications, PROTOCOL.replications, `the protocol's ${PROTOCOL.replications}, not ${AGENT_REPLICATIONS_DEFAULT_CAP}`);
    const devs = (p.deviations ?? []) as Array<{ key: string }>;
    assertEquals(devs.map((d) => d.key), [], "no deviation from the protocol: replications, horizon and warm-up are the model's");
    assertEquals(replyOf(env), undefined);
  }),
);

Deno.test(
  "\"run as validated\" with NEITHER sent: the user's own answer decides — the card follows the model, never a second stop",
  withDesigner(async () => {
    const h = await harness("policy_drift", ANSWERED);
    const env = await executeTool("draft_experiment_spec", DRAFT, h.ctx);
    const p = payloadOf(h, env);
    assertEquals(p.validated_model_id, MODEL);
    assertEquals(p.replications, PROTOCOL.replications);
    assertEquals(p.run_mode, undefined);
  }),
);

Deno.test(
  "the protocol is a floor for a model run, the cap a ceiling: fewer is raised to it; more stays (at most 30) and shows as a deviation",
  withDesigner(async () => {
    // Fewer than the protocol (the exploratory cap the LLM carried over): raised.
    const low = await harness("matching", DEMO);
    const pl = payloadOf(low, await executeTool("draft_experiment_spec", DRAFT, low.ctx));
    assertEquals(pl.validated_model_id, MODEL, "the model in force is followed");
    assertEquals(pl.replications, PROTOCOL.replications, "never fewer than the protocol");

    // More than the protocol, within the cap: kept, and the card says it deviates.
    const high = await harness("matching", DEMO);
    const env = await executeTool("draft_experiment_spec", { ...DRAFT, replications: 20 }, high.ctx);
    const ph = payloadOf(high, env);
    assertEquals(ph.replications, 20);
    assert(((ph.deviations ?? []) as Array<{ key: string }>).some((d) => d.key === "replications"), "the card shows the deviation");
    const summary = String((env.data as Record<string, unknown>).summary);
    assert(!summary.includes("replications asked"), `nothing was cut, so no cut is claimed: ${summary}`);
  }),
);

Deno.test(
  "\"run as exploratory\": the exploratory cap applies and the card says exploratory",
  withDesigner(async () => {
    const said = `${DEMO} — run as exploratory`;
    const h = await harness("policy_drift", said);
    const env = await executeTool("draft_experiment_spec", { ...DRAFT, exploratory: true }, h.ctx);
    const p = payloadOf(h, env);
    assertEquals(p.run_mode, "exploratory");
    assertEquals(p.validated_model_id, undefined);
    assertEquals(p.replications, AGENT_REPLICATIONS_DEFAULT_CAP);
    assertStringIncludes(String((env.data as Record<string, unknown>).summary), "EXPLORATORY (follows no Validated Model)");

    // The LLM forgot the flag: the user's answer is not asked again; the
    // turn is told to send it, and nothing is filed unlabelled.
    const forgot = await harness("policy_drift", said);
    const env2 = await executeTool("draft_experiment_spec", DRAFT, forgot.ctx);
    assertEquals(forgot.db.tables.proposals.length, 0, "nothing filed unlabelled");
    assertEquals(replyOf(env2), undefined, "the user already chose: no stop is shown to them again");
    assertStringIncludes(String(env2.data), "exploratory: true");
  }),
);

/** What the calling model reads when the user's OWN words already chose an
 * exploratory run and it sent no flag: send the flag, and never relay the
 * stop — the Designer's prompt says to relay a refusal's reason, so a stop
 * here comes back to the user as the model's prose, the 2026-12-04 demo's
 * failure, asking a question the user has already answered. */
function assertSendTheFlag(data: unknown, why: string): void {
  const text = String(data);
  assertStringIncludes(text, "exploratory: true", `${why}: the caller is told to send the flag`);
  assert(!text.includes("Relay this to the user"), `${why}: the caller is not told to relay a stop the user answered: ${text}`);
  assert(!text.includes("How do you want to run it?"), `${why}: the stop's question is not handed to the caller to restate: ${text}`);
}

Deno.test(
  "the user's words already chose exploratory and the LLM sent no flag: the caller is told to send it, never to relay the stop",
  withDesigner(async () => {
    for (const said of [`${DEMO} — run as exploratory`, `${DEMO} with the current policies`, `${DEMO} with the new policy`]) {
      const h = await harness("policy_drift", said);
      const model = await resolveModelContext(h.ctx, said);
      assertEquals(decideRun(model, parseRunChoice(said)).kind, "explore", `precondition: the rule reads "${said}" as exploratory`);

      const neither = await executeTool("draft_experiment_spec", DRAFT, h.ctx);
      assertEquals(h.db.tables.proposals.length, 0, "nothing filed unlabelled");
      assertEquals(replyOf(neither), undefined, "no stop is shown to the user");
      assertSendTheFlag(neither.data, `neither sent · "${said}"`);

      const named = await executeTool("draft_experiment_spec", { ...DRAFT, validated_model_id: MODEL }, h.ctx);
      assertEquals(h.db.tables.proposals.length, 0, "nothing filed under a model the user did not choose");
      assertEquals(replyOf(named), undefined, "no stop is shown to the user");
      assertSendTheFlag(named.data, `model named · "${said}"`);
      assertStringIncludes(String(named.data), "without validated_model_id", "the caller is told to drop the model it named");
    }
  }),
);
