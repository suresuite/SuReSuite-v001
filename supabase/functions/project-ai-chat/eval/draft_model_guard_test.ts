// WP D.2 (ai-agents.md §30.3-4, F7): the Validated Model rule lives in the
// draft tool, not only in the skills that prepare a call. A
// `draft_experiment_spec` call that names neither a Validated Model nor
// `exploratory: true` is decided by the tool with the skills' own rule
// (resolveModelContext + decideRun):
//
//   - a model in force that the project still matches is FOLLOWED, and the
//     card is the card a skill-prepared call naming that model files;
//   - no model, a policy-drifted or a data-drifted one is REFUSED — typed,
//     with the rule's own reason and next step, and no card;
//   - `exploratory: true` is honoured and labelled;
//   - a NAMED model is checked as before (a revoked one is refused), and a
//     card whose model is revoked while it waits refuses at apply with the
//     reason and the re-validate step (DF-25, N5);
//   - `DRAFT_MODEL_GUARD=false` restores the pre-D.2 behaviour exactly.
//
// Deterministic: the real tool handler and apply module on the stub DB. The
// project is the ed-01 fixture (one saved policy version, one scenario, one
// active Validated Model), patched per case into the state each case names.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import { draftModelGuardEnabled } from "../experimentTools.ts";
import { applyExperimentSpec } from "../../agent-apply/experimentSpecApply.ts";
import { ApplyFailure } from "../../agent-apply/itemMasterApply.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const SCEN = "55555555-5555-4555-8555-555555555501";
const VER = "44444444-4444-4444-8444-444444444401";
const MODEL = "88888888-8888-4888-8888-888888888801";

/** The call a model-driven turn makes: it names neither a model nor
 * `exploratory`. The user stated no count, so the cap is the rule's to set. */
const NEITHER: Record<string, unknown> = {
  scenario_id: SCEN,
  policy_version_id: VER,
  replications: 30,
  title: "Baseline under the saved policy",
};

interface Harness {
  ctx: ToolContext;
  db: StubDb;
  upstashCalls: (string | number)[][];
  upstash: (args: (string | number)[]) => Promise<unknown>;
}

async function project(): Promise<Record<string, Row[]>> {
  const f = JSON.parse(
    await Deno.readTextFile(new URL("./fixtures/experiment-designer/ed-01-simple-run.json", import.meta.url)),
  );
  return structuredClone(f.project_snapshot) as Record<string, Row[]>;
}

/** The project in the named state. "matching": the model's hashes equal the
 * project's current ones (the stub's state-derived policy hash, its fixed
 * graph hash). "policy_drift": the fixture as recorded — the card's policy
 * hash is not the project's. "data_drift": the policy matches, the
 * simulation's inputs moved. "none": no model at all. */
async function harness(
  state: "matching" | "policy_drift" | "data_drift" | "none",
  utterance = "How does the network do under the saved policy?",
): Promise<Harness> {
  const tables = await project();
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const card = tables.model_validations[0];
  if (state === "none") {
    tables.model_validations = [];
  } else if (state !== "policy_drift") {
    const { data: policyHash } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
    card.policy_hash = String(policyHash);
    if (state === "data_drift") card.graph_hash = "graph-hash-0-before-the-upload";
  }
  const upstashCalls: (string | number)[][] = [];
  const upstash = (args: (string | number)[]) => {
    upstashCalls.push(args);
    return Promise.resolve("ok");
  };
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
  return { ctx, db, upstashCalls, upstash };
}

function withDesigner<T>(fn: () => Promise<T>, guard?: string): () => Promise<T> {
  return () => {
    Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
    Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
    if (guard === undefined) Deno.env.delete("DRAFT_MODEL_GUARD");
    else Deno.env.set("DRAFT_MODEL_GUARD", guard);
    return fn().finally(() => {
      Deno.env.delete("AGENT_ENABLED_IDS");
      Deno.env.delete("AGENT_EXPERIMENT_TYPES");
      Deno.env.delete("DRAFT_MODEL_GUARD");
    });
  };
}

/** The card's one-line summary, as the envelope hands it to the turn. */
function summaryOf(env: ToolEnvelope): string {
  return String((env.data as Record<string, unknown>).summary ?? "");
}

function storedPayload(h: Harness, env: ToolEnvelope): Record<string, unknown> {
  assertEquals(env.kind, "proposal", `expected a proposal envelope, got ${env.kind}: ${String(env.data)}`);
  const id = String((env.data as Record<string, unknown>).proposal_id);
  const row = h.db.tables.proposals.find((p) => String(p.id) === id);
  if (!row) throw new Error(`proposal ${id} not stored`);
  return row.payload as Record<string, unknown>;
}

/** A refusal: typed (the §4.5 text envelope, note = the rule's code), no
 * card, and the text names the reason, the next step and who chooses. */
function assertRefused(h: Harness, env: ToolEnvelope, code: string): string {
  assertEquals(env.kind, "text", `expected a refusal, got ${env.kind}: ${String(env.data)}`);
  assertEquals(env.meta.note, code, "the refusal is typed with the rule's own code");
  assertEquals(env.meta.row_count, 0);
  assertEquals(h.db.tables.proposals.length, 0, "no card was filed");
  const text = String(env.data);
  assertStringIncludes(text, "No card was filed");
  assertStringIncludes(text, "do not choose for them", "the caller may not pick the run mode for the user");
  assertStringIncludes(text, "exploratory: true only if the user asks");
  return text;
}

// ─── the flag ───────────────────────────────────────────────────────────────

Deno.test("DRAFT_MODEL_GUARD: default ON — only \"false\" turns it off (the §9 kill-switch convention)", () => {
  const before = Deno.env.get("DRAFT_MODEL_GUARD");
  try {
    Deno.env.delete("DRAFT_MODEL_GUARD");
    assertEquals(draftModelGuardEnabled(), true, "unset is ON — the deploy step needs no line");
    for (const on of ["", "true", "1", "0", "off", "no", "yes"]) {
      Deno.env.set("DRAFT_MODEL_GUARD", on);
      assertEquals(draftModelGuardEnabled(), true, `"${on}" is not "false" — the guard stays on`);
    }
    for (const off of ["false", "FALSE", " False "]) {
      Deno.env.set("DRAFT_MODEL_GUARD", off);
      assertEquals(draftModelGuardEnabled(), false, `"${off}" turns it off`);
    }
  } finally {
    if (before === undefined) Deno.env.delete("DRAFT_MODEL_GUARD");
    else Deno.env.set("DRAFT_MODEL_GUARD", before);
  }
});

// ─── neither: decided by the rule ───────────────────────────────────────────

Deno.test(
  "neither, with a matching model in force: FOLLOWED — the card is the card a skill naming the model files",
  withDesigner(async () => {
    const h = await harness("matching");
    const env = await executeTool("draft_experiment_spec", NEITHER, h.ctx);
    const payload = storedPayload(h, env);
    assertEquals(payload.validated_model_id, MODEL, "the model in force is followed");
    assertEquals(payload.run_mode, undefined, "a followed run is not labelled exploratory");
    assertEquals(payload.policy_version_id, VER, "the run binds the MODEL's policy version");
    assert(typeof payload.model_name === "string" && String(payload.model_name).length > 0, "the card names the model");
    assert(payload.protocol && typeof payload.protocol === "object", "the card carries the model's protocol");
    assert(Array.isArray(payload.deviations), "the card carries its deviations from the protocol");
    assertEquals(payload.replications, 30, "a model-following run takes the model-run cap (30), not the exploratory 5");

    // The skill-prepared twin: the same ask naming the model explicitly
    // files a byte-identical card on a twin project.
    const twin = await harness("matching");
    const twinEnv = await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, twin.ctx);
    const named = storedPayload(twin, twinEnv);
    assertEquals(payload, named, "a rule-followed card is the card a skill-prepared call files");
    assertEquals(h.db.tables.proposals[0].grounding, twin.db.tables.proposals[0].grounding);
    assertEquals(h.db.tables.proposals[0].title, twin.db.tables.proposals[0].title);
    assertEquals(summaryOf(env), summaryOf(twinEnv));
    assertStringIncludes(summaryOf(env), `follows Validated Model "${String(payload.model_name)}"`,
      "the card says which model it follows");

    // And on the SAME project the named call converges on the one card (§4.5).
    const again = await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx);
    assertEquals(again.meta.note, "duplicate");
    assertEquals(h.db.tables.proposals.length, 1);
  }),
);

Deno.test(
  "neither, with NO model: refused (no_model) with the validate step — no card",
  withDesigner(async () => {
    const h = await harness("none");
    const env = await executeTool("draft_experiment_spec", NEITHER, h.ctx);
    const text = assertRefused(h, env, "no_model");
    assertStringIncludes(text, "no Validated Model");
    assertStringIncludes(text, "Policies → Run & Validate", "the next step: validate a baseline");
    assert(!text.includes("validated_model_id \""), "there is no model to offer");
  }),
);

Deno.test(
  "neither, POLICY drift: refused (needs_choice) naming the policy, offering both runs",
  withDesigner(async () => {
    const h = await harness("policy_drift");
    const text = assertRefused(h, await executeTool("draft_experiment_spec", NEITHER, h.ctx), "needs_choice");
    assertStringIncludes(text, "the project's policies no longer match the ones", "its own reason");
    assert(!text.includes("the simulation's inputs changed"), "not the data reason");
    assertStringIncludes(text, "run as exploratory");
    assertStringIncludes(text, "run as validated");
    assertStringIncludes(text, `validated_model_id "${MODEL}" only if they choose`, "the replay is offered, not taken");
  }),
);

Deno.test(
  "neither, DATA drift: refused (needs_choice) naming the data, not the policy",
  withDesigner(async () => {
    const h = await harness("data_drift");
    const text = assertRefused(h, await executeTool("draft_experiment_spec", NEITHER, h.ctx), "needs_choice");
    assertStringIncludes(text, "the simulation's inputs changed", "its own reason");
    assert(!text.includes("the project's policies no longer match the ones"), "not the policy reason");
    assertStringIncludes(text, "run as exploratory");

    // A model that names no data version cannot be replayed: the refusal
    // then offers no replay (the rule's own `replayable`).
    const noReplay = await harness("data_drift");
    noReplay.db.tables.model_validations[0].dataset_version_id = null;
    const t2 = assertRefused(noReplay, await executeTool("draft_experiment_spec", NEITHER, noReplay.ctx), "needs_choice");
    assert(!t2.includes("validated_model_id \""), "no replay is offered for a model that cannot be replayed");
    assert(!t2.includes("run as validated"));
  }),
);

Deno.test(
  "the refusal comes AFTER the earlier gates: an ask they answer is answered as before",
  withDesigner(async () => {
    const h = await harness("none");
    const env = await executeTool("draft_experiment_spec", { ...NEITHER, scenario_id: "55555555-5555-4555-8555-5555555555ff" }, h.ctx);
    assertEquals(env.meta.note, "project_scope_violation", "the scope gate still speaks first");
    h.db.tables.policy_versions = [];
    const env2 = await executeTool("draft_experiment_spec", NEITHER, h.ctx);
    assertEquals(env2.meta.note, "dependency_missing", "no saved version still names save/snapshot (ed-03)");
  }),
);

// ─── exploratory: honoured and labelled ─────────────────────────────────────

Deno.test(
  "exploratory: true is honoured and LABELLED — with no model and against a drifted one",
  withDesigner(async () => {
    for (const state of ["none", "policy_drift", "matching"] as const) {
      const h = await harness(state, "run it anyway as exploratory");
      const env = await executeTool("draft_experiment_spec", { ...NEITHER, exploratory: true }, h.ctx);
      const payload = storedPayload(h, env);
      assertEquals(payload.run_mode, "exploratory", `${state}: labelled`);
      assertEquals(payload.validated_model_id, undefined, `${state}: follows no model`);
      assertEquals(payload.replications, 5, `${state}: an unstated count takes the exploratory cap (38(ad))`);
      assertStringIncludes(summaryOf(env), "EXPLORATORY (follows no Validated Model)",
        `${state}: the card says so`);
    }
  }),
);

// ─── a named model: checked as before ───────────────────────────────────────

Deno.test(
  "a NAMED model that was revoked is refused at draft; one revoked while the card waits is refused at apply (N5)",
  withDesigner(async () => {
    // (a) draft: the named model is not in force — refused, no card.
    const h = await harness("matching");
    Object.assign(h.db.tables.model_validations[0], { status: "revoked", revoke_reason: "demand data was wrong" });
    const env = await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx);
    assertEquals(env.meta.note, "invalid_params");
    assertStringIncludes(String(env.data), "not a Validated Model in force");
    assertEquals(h.db.tables.proposals.length, 0);
    // ...and with neither, a revoked model is no model: refused as such.
    assertRefused(h, await executeTool("draft_experiment_spec", NEITHER, h.ctx), "no_model");

    // (b) apply: a card that followed the model, revoked while it waited.
    const w = await harness("matching");
    const payload = storedPayload(w, await executeTool("draft_experiment_spec", NEITHER, w.ctx));
    const stored = w.db.tables.proposals[0];
    stored.status = "approved";
    Object.assign(w.db.tables.model_validations[0], { status: "revoked", revoke_reason: "demand data was wrong." });
    const scenariosBefore = w.db.tables.scenarios.length;
    try {
      await applyExperimentSpec(w.db, { upstash: w.upstash }, {
        projectId: PROJECT,
        payload,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
      });
      throw new Error("expected ApplyFailure");
    } catch (e) {
      assert(e instanceof ApplyFailure, `expected ApplyFailure, got ${e}`);
      const msg = (e as ApplyFailure).message;
      assertEquals((e as ApplyFailure).code, "stale_values");
      assertStringIncludes(msg, "revoked");
      assertStringIncludes(msg, "demand data was wrong", "the revocation's own reason");
      assert(!msg.includes("wrong.."), "the reason's own full stop is not doubled");
      assertStringIncludes(msg, "Nothing was run");
      assertStringIncludes(msg, "Policies → Run & Validate", "the re-validate step");
    }
    assertEquals((w.db.tables.simulation_runs ?? []).length, 0, "nothing dispatched");
    assertEquals(w.upstashCalls.length, 0, "nothing enqueued");
    assertEquals(w.db.tables.scenarios.length, scenariosBefore, "no scenario written");
  }),
);

// ─── a named model the project has moved from: the MODEL row ────────────────
//
// §30.3-4 and the decision table's MODEL row ("drift -> stop and ask") hold
// for a model the CALLER names too: a model-driven turn that names a drifted
// model would otherwise file a card that says it follows the model while the
// run either cannot be one of it (data moved, no data version to replay) or
// replays it without the user having chosen to.

/** A named-model refusal: typed, no card, the model named, the reason, and
 * the choice left to the user. */
function assertNamedRefused(h: Harness, env: ToolEnvelope): string {
  assertEquals(env.kind, "text", `expected a refusal, got ${env.kind}: ${String(env.data)}`);
  assertEquals(env.meta.note, "needs_choice", "the rule's own code (stop and ask)");
  assertEquals(env.meta.row_count, 0);
  assertEquals(h.db.tables.proposals.length, 0, "no card was filed");
  const text = String(env.data);
  assertStringIncludes(text, "No card was filed: the run names Validated Model");
  assertStringIncludes(text, "do not choose for them", "the caller may not pick the run mode for the user");
  assertStringIncludes(text, "exploratory: true only if the user asks");
  return text;
}

Deno.test(
  "a NAMED model with DATA drift and no data version: refused (needs_choice) naming what moved — the card could not be a run of the model",
  withDesigner(async () => {
    const h = await harness("data_drift");
    h.db.tables.model_validations[0].dataset_version_id = null;
    const text = assertNamedRefused(h, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx));
    assertStringIncludes(text, "the simulation's inputs changed", "what moved is named");
    assert(!text.includes("the project's policies no longer match the ones"), "not the policy reason");
    assert(!text.includes(`validated_model_id "${MODEL}"`), "no replay is offered for a model that cannot be replayed");

    // Even the user's own "run as validated" cannot make it one: the rule's
    // own reason (no data version) is the answer, and still no card.
    const asked = await harness("data_drift", "run the model as validated");
    asked.db.tables.model_validations[0].dataset_version_id = null;
    const t2 = assertNamedRefused(asked, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, asked.ctx));
    assertStringIncludes(t2, "can't be run as validated");
    assertStringIncludes(t2, "doesn't record the data version");
  }),
);

Deno.test(
  "a NAMED model with POLICY drift: refused until the user's OWN words choose \"run as validated\" — then the card follows it",
  withDesigner(async () => {
    const h = await harness("policy_drift");
    const text = assertNamedRefused(h, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx));
    assertStringIncludes(text, "the project's policies no longer match the ones", "what moved is named");
    assertStringIncludes(text, `validated_model_id "${MODEL}" files the card only once the user's own message says`,
      "the replay is offered, not taken");

    const chose = await harness("policy_drift", "run the model as validated");
    const payload = storedPayload(chose, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, chose.ctx));
    assertEquals(payload.validated_model_id, MODEL, "the user chose the replay: the card follows the model");
    assertEquals(payload.policy_version_id, VER, "and binds the model's own policy version");
    assertEquals(payload.run_mode, undefined, "a followed run is not labelled exploratory");
  }),
);

Deno.test(
  "a NAMED model the project still matches files exactly as before; exploratory with a drifted project is unaffected",
  withDesigner(async () => {
    const h = await harness("matching");
    const payload = storedPayload(h, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx));
    assertEquals(payload.validated_model_id, MODEL);
    const x = await harness("data_drift", "run it anyway as exploratory");
    const xp = storedPayload(x, await executeTool("draft_experiment_spec", { ...NEITHER, exploratory: true }, x.ctx));
    assertEquals(xp.run_mode, "exploratory");
  }),
);

Deno.test(
  "DRAFT_MODEL_GUARD=false: a NAMED drifted model files as before (the switch covers the named check too)",
  withDesigner(async () => {
    for (const state of ["policy_drift", "data_drift"] as const) {
      const h = await harness(state);
      if (state === "data_drift") h.db.tables.model_validations[0].dataset_version_id = null;
      const payload = storedPayload(h, await executeTool("draft_experiment_spec", { ...NEITHER, validated_model_id: MODEL }, h.ctx));
      assertEquals(payload.validated_model_id, MODEL, `${state}: the named model is followed, unchecked for drift`);
    }
  }, "false"),
);

// ─── the kill switch ────────────────────────────────────────────────────────

Deno.test(
  "DRAFT_MODEL_GUARD=false: today's behaviour — neither files an UNLABELLED card that follows no model",
  withDesigner(async () => {
    for (const state of ["none", "policy_drift", "data_drift", "matching"] as const) {
      const h = await harness(state);
      const env = await executeTool("draft_experiment_spec", NEITHER, h.ctx);
      const payload = storedPayload(h, env);
      assertEquals(payload.validated_model_id, undefined, `${state}: no model is chosen by the tool`);
      assertEquals(payload.run_mode, undefined, `${state}: and no label (the pre-D.2 card, §27.9 deviation 3)`);
      assertEquals(payload.model_name, undefined);
      assertEquals(payload.replications, 5, `${state}: the unstated cap of a run that follows no model`);
      assert(summaryOf(env).includes("replications"), "the summary is the card's");
      assert(!summaryOf(env).includes("EXPLORATORY"));
      assert(!summaryOf(env).includes("follows Validated Model"));
    }
  }, "false"),
);

Deno.test(
  "guard ON vs OFF on the same named and exploratory calls: identical cards (the switch moves only the neither-call)",
  async () => {
    const run = async (guard: string | undefined, args: Record<string, unknown>) => {
      let out: Record<string, unknown> = {};
      await withDesigner(async () => {
        const h = await harness("matching");
        out = storedPayload(h, await executeTool("draft_experiment_spec", args, h.ctx));
      }, guard)();
      return out;
    };
    for (const args of [{ ...NEITHER, validated_model_id: MODEL }, { ...NEITHER, exploratory: true }]) {
      assertEquals(await run(undefined, args), await run("false", args));
    }
  },
);
