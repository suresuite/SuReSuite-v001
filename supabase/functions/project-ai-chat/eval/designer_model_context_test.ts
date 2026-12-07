// The Experiment Designer's LLM tool loop follows the SAME Validated Model,
// with the SAME protocol, as the skill path (ai-agents.md §27, §30.3-4; round
// 2 of the 2026-12-04 demo fixes).
//
// The skills read the model in force (`modelInForce`, _shared/modelRules.ts)
// and run its protocol — replications, warm-up and HORIZON. The LLM path read
// a list of every active card, newest first, rejected ones included, with no
// mark saying which one is in force and no horizon at all; so a model-driven
// draft could follow a model the page does not show, and set its own horizon
// where the skill uses the model's. Here:
//
//   1. the CONTEXT the Designer reads marks the model in force, lists it
//      first, names every card with its date and its protocol (horizon in
//      weeks and days), and lists no rejected card;
//   2. the tool's description says to name the in-force card and to use the
//      model's horizon unless the user stated one;
//   3. a draft that follows a model and sends no horizon runs the protocol's
//      horizon (there is no parser of a horizon the user stated, so only an
//      ABSENT horizon is filled); a horizon that is sent stays, and a
//      differing one is a stated deviation.
//
// Deterministic: the real context builder and draft handler over the ed-01
// stub project.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import {
  AGENT_REPLICATIONS_DEFAULT_CAP,
  buildExperimentContext,
  draftExperimentSpecDeclaration,
} from "../experimentTools.ts";
import { modelInForce } from "../../_shared/modelRules.ts";
import { offersRunChoice } from "../router.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const VER = "44444444-4444-4444-8444-444444444401";
/** The ed-01 fixture's card: validated on the project's CURRENT policies here. */
const IN_FORCE = "88888888-8888-4888-8888-888888888801";
/** A newer model the project's policies no longer match. */
const NEWER = "88888888-8888-4888-8888-888888888802";
/** The newest card of all, active but REJECTED. */
const REJECTED = "88888888-8888-4888-8888-888888888803";

const PROTOCOL = { replications: 12, horizon_weeks: 40, warmup_week: 12, root_seed: 42, crn: true };

/** An ask that states no horizon. */
const ASK = "draft a run with S1 down from week 30 for two weeks";

interface Harness {
  ctx: ToolContext;
  db: StubDb;
}

/** The ed-01 project. `three`: the in-force model, a newer model on other
 * policies, and a newer rejected card; otherwise the in-force model alone. */
async function harness(utterance: string, opts: { three?: boolean } = {}): Promise<Harness> {
  const f = JSON.parse(
    await Deno.readTextFile(new URL("./fixtures/experiment-designer/ed-01-simple-run.json", import.meta.url)),
  );
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const { data: policyHash } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
  const card = tables.model_validations[0];
  Object.assign(card, {
    name: "Q4 baseline",
    policy_hash: String(policyHash),
    protocol: { ...PROTOCOL },
    validated_at: "2026-11-12T15:16:00Z",
  });
  if (opts.three) {
    tables.model_validations.push(
      {
        ...structuredClone(card), id: NEWER, name: "Q1 trial", policy_hash: "ph-a-policy-the-project-no-longer-has",
        protocol: { replications: 20, horizon_weeks: 26, warmup_week: 4 }, validated_at: "2026-11-20T09:00:00Z", created_at: 60,
      },
      {
        ...structuredClone(card), id: REJECTED, name: "rejected try", verdict: "rejected",
        protocol: { replications: 25, horizon_weeks: 10 }, validated_at: "2026-11-25T09:00:00Z", created_at: 70,
      },
    );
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

function withDesigner(fn: () => Promise<void>, flags: Record<string, string> = {}): () => Promise<void> {
  return () => {
    const set = { AGENT_ENABLED_IDS: "experiment-designer", AGENT_EXPERIMENT_TYPES: "single", ...flags };
    for (const [k, v] of Object.entries(set)) Deno.env.set(k, v);
    Deno.env.delete("DRAFT_MODEL_GUARD");
    return fn().finally(() => {
      for (const k of Object.keys(set)) Deno.env.delete(k);
    });
  };
}

/** The validation block of the Designer's CONTEXT, parsed. */
function validationBlock(prompt: string): { current_hashes: Record<string, unknown>; active_cards: Array<Record<string, unknown>> } {
  const m = prompt.match(/^- Validation cards and current hashes: (.*)$/m);
  assert(m !== null, `the prompt carries no validation block:\n${prompt.slice(0, 2000)}`);
  return JSON.parse(m![1]);
}

function payloadOf(h: Harness, env: ToolEnvelope): Record<string, unknown> {
  assertEquals(env.kind, "proposal", `expected a card, got ${env.kind}: ${String(env.data)}`);
  const id = String((env.data as Record<string, unknown>).proposal_id);
  const row = h.db.tables.proposals.find((p) => String(p.id) === id);
  if (!row) throw new Error(`proposal ${id} not stored`);
  return row.payload as Record<string, unknown>;
}

/** A draft that follows a model, with the horizon left to the tool. */
function draftWithoutHorizon(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    new_scenario: {
      name: "S1 down wk30 (2w)",
      disruption_schedule: [{ target: "supplier:S1", target_type: "node", start_day: 210, duration_days: 14, magnitude_pct: 100 }],
    },
    policy_version_id: VER,
    replications: AGENT_REPLICATIONS_DEFAULT_CAP,
    title: "S1 down at week 30",
    ...extra,
  };
}

// ─── 1. the context names the model in force, first, with its protocol ────

for (const closedLoop of [false, true]) {
  Deno.test(
    `the Designer's context marks the model IN FORCE, lists it first, and drops rejected cards · closed loop ${closedLoop ? "on" : "off"}`,
    withDesigner(async () => {
      const h = await harness(ASK, { three: true });
      const block = validationBlock(await buildExperimentContext(h.ctx, { utterance: ASK }));
      const cards = block.active_cards;
      // The rule the page's badge reads, against the same live hashes.
      const { data: list } = await h.db.rpc("list_model_validations", { p_project_id: PROJECT });
      const { data: policy } = await h.db.rpc("current_policy_hash", { p_project_id: PROJECT });
      const { data: graph } = await h.db.rpc("current_graph_hash", { p_project_id: PROJECT });
      const want = modelInForce(list as Array<Row & { id: string; status: string }>, { policy: String(policy), graph: String(graph) });
      assertEquals(want?.id, IN_FORCE, "precondition: the rule picks the model validated on the current policies, not the newest");

      assertEquals(cards.map((c) => c.id), [IN_FORCE, NEWER], "the model in force first; the rejected card is not listed");
      assertEquals(cards.map((c) => c.in_force), [true, false], "exactly the model in force is marked");
      assert(!cards.some((c) => c.verdict === "rejected"), "no rejected verdict");
      const first = cards[0];
      assertEquals(first.name, "Q4 baseline", "the card is named as the page names it");
      assertEquals(first.validated_at, "2026-11-12T15:16:00Z");
      assertEquals(first.policy_version_label, "baseline", "the saved version it was validated on, by label");
      assertEquals(first.protocol, {
        replications: PROTOCOL.replications,
        warmup_week: PROTOCOL.warmup_week,
        horizon_weeks: PROTOCOL.horizon_weeks,
        horizon_days: PROTOCOL.horizon_weeks * 7,
      }, "its protocol: replications, warm-up and the horizon in weeks and days");
      assertEquals((cards[1].protocol as Record<string, unknown>).horizon_weeks, 26, "every card carries its own protocol");
      assertStringIncludes(JSON.stringify(block.current_hashes), String(policy), "the live hashes the mark was computed on");
    }, closedLoop ? { CLOSED_LOOP_ENABLED: "true" } : {}),
  );
}

Deno.test(
  "a card older than protocols states its replications and warm-up, and no horizon it never recorded",
  withDesigner(async () => {
    const h = await harness(ASK);
    const card = h.db.tables.model_validations[0];
    delete card.protocol;
    Object.assign(card, { recommended_replications: 9, adopted_warmup_days: 28 });
    const [only] = validationBlock(await buildExperimentContext(h.ctx, { utterance: ASK })).active_cards;
    assertEquals(only.in_force, true);
    assertEquals(only.protocol, { replications: 9, warmup_week: 4, horizon_weeks: null, horizon_days: null });
  }),
);

// ─── 2. the tool says how to follow the model ───────────────────────────────

Deno.test("draft_experiment_spec's description: name the in-force card's id, and use the model's horizon unless the user stated one", () => {
  const d = draftExperimentSpecDeclaration;
  assertStringIncludes(d.description, "in_force");
  assertStringIncludes(d.description, "the model's horizon unless the user stated one");
  const props = d.parameters.properties as Record<string, { description?: string; required?: string[] }>;
  assertStringIncludes(String(props.validated_model_id.description), "in_force");
  const ns = props.new_scenario as { required?: string[]; properties?: Record<string, { description?: string }> };
  assertEquals(ns.required, ["name"], "horizon_days may be left to the followed model");
  assertStringIncludes(String(ns.properties?.horizon_days.description), "Omit it to run the followed Validated Model's horizon");
});

// ─── 3. a model run takes the model's horizon when none is sent ─────────────

Deno.test(
  "a draft that follows the model and sends no horizon runs the protocol's horizon — no horizon deviation",
  withDesigner(async () => {
    // Named by the caller, and chosen by the tool's own rule (neither sent).
    for (const extra of [{ validated_model_id: IN_FORCE }, {}]) {
      const h = await harness(ASK);
      const p = payloadOf(h, await executeTool("draft_experiment_spec", draftWithoutHorizon(extra), h.ctx));
      assertEquals(p.validated_model_id, IN_FORCE, "precondition: the card follows the model");
      assertEquals((p.new_scenario as Row).horizon_days, PROTOCOL.horizon_weeks * 7, "the model's horizon: 40 weeks");
      const devs = (p.deviations ?? []) as Array<{ key: string }>;
      assert(!devs.some((d) => d.key === "horizon_weeks"), `the horizon is the model's, not a deviation: ${JSON.stringify(devs)}`);
    }
  }),
);

Deno.test(
  "a horizon the caller SENT is never overridden; a differing one is a stated deviation",
  withDesigner(async () => {
    const h = await harness(ASK);
    const args = draftWithoutHorizon({ validated_model_id: IN_FORCE });
    (args.new_scenario as Row).horizon_days = 26 * 7;
    const p = payloadOf(h, await executeTool("draft_experiment_spec", args, h.ctx));
    assertEquals((p.new_scenario as Row).horizon_days, 26 * 7, "the sent horizon stays");
    const dev = ((p.deviations ?? []) as Array<{ key: string; model: unknown; run: unknown }>).find((d) => d.key === "horizon_weeks");
    assertEquals(dev ? { model: dev.model, run: dev.run } : null, { model: 40, run: 26 }, "and the card says it deviates from the model");
  }),
);

Deno.test(
  "an EXPLORATORY draft with no horizon is refused as before — there is no model horizon to run",
  withDesigner(async () => {
    const h = await harness(`${ASK}, exploratory`);
    const env = await executeTool("draft_experiment_spec", draftWithoutHorizon({ exploratory: true }), h.ctx);
    assertEquals(env.meta.note, "invalid_params");
    assertStringIncludes(String(env.data), "new_scenario.horizon_days must be an integer between 7 and 3650");
    assertEquals(h.db.tables.proposals.length, 0);
  }),
);

// ─── 4. the model's horizon never silently drops the disruption ─────────────
//
// The skill path asks before it runs a disruption the model's horizon does not
// cover (whatIf.ts `needs_horizon`, owner decision 2: a longer run changes the
// validated setup). Filling the model's horizon must not file a card whose run
// ends before its disruption does — 40 weeks is day 280, and this outage
// starts on day 300.

/** An outage from day 300 to day 314: past the model's 40 weeks (280 days). */
const LATE = [{ target: "supplier:S1", target_type: "node", start_day: 300, duration_days: 14, magnitude_pct: 100 }];

function lateDraft(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const args = draftWithoutHorizon({ validated_model_id: IN_FORCE, ...extra });
  (args.new_scenario as Row).disruption_schedule = structuredClone(LATE);
  return args;
}

Deno.test(
  "a disruption past the model's horizon, no horizon sent: no card, and the USER is asked — an earlier start or \"extend the horizon\"",
  withDesigner(async () => {
    // A single run, and a comparison whose base is inside the horizon while one ARM runs past it.
    const single = lateDraft();
    const comparison = lateDraft({
      experiment_type: "comparison",
      arms: [{ label: "base" }, { label: "late", disruption_schedule: structuredClone(LATE) }],
    });
    (comparison.new_scenario as Row).disruption_schedule = [{ ...LATE[0], start_day: 100 }];
    for (const args of [single, comparison]) {
      const h = await harness(ASK);
      const env = await executeTool("draft_experiment_spec", args, h.ctx);
      assertEquals(h.db.tables.proposals.length, 0, `no card: ${JSON.stringify(env.data).slice(0, 300)}`);
      assertEquals(env.meta.note, "needs_horizon");
      const reply = String(env.meta.reply ?? "");
      assertStringIncludes(reply, `"Q4 baseline" simulates 40 weeks (280 days), and this disruption runs to day 314.`);
      assertStringIncludes(reply, `say "extend the horizon"`);
      assert(!/replicat/i.test(reply), `the question is about the horizon only: ${reply}`);
      assert(offersRunChoice(reply), "the router reads it as a stop, so the answer reaches the agent with its ask");
    }
  }, { AGENT_EXPERIMENT_TYPES: "single,comparison" }),
);

Deno.test(
  "the user said \"extend the horizon\": the caller is told to send a horizon covering the disruption, and one it sends is a stated deviation",
  withDesigner(async () => {
    const h = await harness(`${ASK} — extend the horizon`);
    const omitted = await executeTool("draft_experiment_spec", lateDraft(), h.ctx);
    assertEquals(h.db.tables.proposals.length, 0, `no card on the model's horizon: ${JSON.stringify(omitted.data).slice(0, 300)}`);
    assertEquals(omitted.meta.note, "invalid_params");
    assertEquals(omitted.meta.reply, undefined, "the user already answered: nothing is asked of them again");
    assertStringIncludes(String(omitted.data), "new_scenario.horizon_days");
    assertStringIncludes(String(omitted.data), "day 314");
    const args = lateDraft();
    (args.new_scenario as Row).horizon_days = 50 * 7;
    const p = payloadOf(h, await executeTool("draft_experiment_spec", args, h.ctx));
    assertEquals((p.new_scenario as Row).horizon_days, 350);
    const dev = ((p.deviations ?? []) as Array<{ key: string; model: unknown; run: unknown }>).find((d) => d.key === "horizon_weeks");
    assertEquals(dev ? { model: dev.model, run: dev.run } : null, { model: 40, run: 50 });
  }),
);
