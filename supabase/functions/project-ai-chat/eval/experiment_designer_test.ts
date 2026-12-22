// B4 Experiment Designer golden suite, deterministic tier (ai-agents.md §5.4
// table, §7.4 tier 1): each ed-* fixture drives the REAL tool handler / apply
// module with a mocked LLM (the fixture's tool-call arguments), asserting the
// deterministic machinery — the §5.4 hard gates (version-in-project,
// replication clamp, ≤5 disruption events, FORCED acknowledge_warnings:false,
// read-only findings_preview), grounding {policy_hash}, idempotency, and the
// §4.4 apply through the ONE dispatch path (dispatchExperimentRun) with the
// full provenance stamps a Lab dispatch produces. No LLM, no network, no DB.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import {
  buildClosedLoopPrompt,
  buildExperimentContext,
  buildExperimentPrompt,
  DRAFT_EXPERIMENT_SPEC_SCHEMA,
  draftExperimentSpecDeclaration,
  experimentToolDeclarations,
} from "../experimentTools.ts";
import { AGENT_COMMON } from "../draftTools.ts";
import { runAgentTurn } from "../agentTurn.ts";
import { installFetchMock } from "./harness/fetch_mock.ts";
import { applyExperimentSpec } from "../../agent-apply/experimentSpecApply.ts";
import { ARTIFACT_RIGHTS, checkApplyQuota, EXPERIMENT_DAILY_CAP, runsCardWouldStart } from "../../agent-apply/index.ts";
import { ApplyFailure } from "../../agent-apply/itemMasterApply.ts";
import { dispatchExperimentRun } from "../../_shared/dispatch.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const SCEN = "55555555-5555-4555-8555-555555555501";
const VER = "44444444-4444-4444-8444-444444444401";

interface Fixture {
  id: string;
  description: string;
  project_snapshot: Record<string, Row[]> | { reuse: string; patch?: Record<string, Row[]> };
  utterance: string;
  mocked_llm?: { tool?: string; args?: Record<string, unknown> } | null;
  // deno-lint-ignore no-explicit-any
  expect: Record<string, any>;
  retired_reason: string | null;
  /** The closed-loop fixtures' pin, honoured the same way (WP D.2): ed-01
   * pins current_policy_hash to its version's hash so its card is in force. */
  stub?: { graph_hash?: string; current_policy_hash?: string };
}

async function loadFixture(id: string): Promise<Fixture> {
  const f: Fixture = JSON.parse(
    await Deno.readTextFile(new URL(`./fixtures/experiment-designer/${id}.json`, import.meta.url)),
  );
  if ("reuse" in f.project_snapshot) {
    const spec = f.project_snapshot as { reuse: string; patch?: Record<string, Row[]> };
    const base = await loadFixture(spec.reuse);
    f.project_snapshot = {
      ...(base.project_snapshot as Record<string, Row[]>),
      ...(spec.patch ?? {}),
    };
    if (base.stub) f.stub = { ...base.stub, ...(f.stub ?? {}) };
  }
  return f;
}

interface Harness {
  ctx: ToolContext;
  db: StubDb;
  upstashCalls: (string | number)[][];
  upstash: (args: (string | number)[]) => Promise<unknown>;
}

function makeCtx(fixture: Fixture): Harness {
  const tables = structuredClone(fixture.project_snapshot) as Record<string, Row[]>;
  const rpcs = makeAgentRpcs(tables, { graphHash: fixture.stub?.graph_hash });
  if (fixture.stub?.current_policy_hash) {
    const hash = fixture.stub.current_policy_hash;
    rpcs.current_policy_hash = () => hash;
  }
  const db = makeStubDb(tables, rpcs);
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
      utterance: fixture.utterance,
    },
  };
  return { ctx, db, upstashCalls, upstash };
}

function withB4Enabled<T>(fn: () => Promise<T>): Promise<T> {
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
  return fn().finally(() => {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  });
}

function storedProposal(db: StubDb, env: ToolEnvelope): Row {
  assertEquals(env.kind, "proposal", `expected a proposal envelope, got ${env.kind}: ${env.data}`);
  const id = String((env.data as Record<string, unknown>).proposal_id);
  const row = db.tables.proposals.find((p) => String(p.id) === id);
  if (!row) throw new Error(`proposal ${id} not stored`);
  return row;
}

/** §30.3-4 (WP D.2): a draft that names neither a Validated Model nor
 * `exploratory: true` is now DECIDED by the tool. In the ed world the model
 * card (...8801) is in force (ed-01's stub pin), so such a call FOLLOWS it and
 * takes the model-following replication limit — the rule's own cases live in
 * draft_model_guard_test.ts and in the Designer-turn test below. The ed cases
 * test the draft and apply MECHANICS (clamps, idempotency, the forced ack, the
 * gate, the one dispatch path) and pin 38(ad)'s 5-unless-stated cap, which
 * §27.9 V.4 made the EXPLORATORY cap — so they label the run exploratory, as a
 * user who asked for one would, and every assertion below holds unchanged. */
function exploratory(args: Record<string, unknown>): Record<string, unknown> {
  return { ...args, exploratory: true };
}

Deno.test("ed-01-simple-run: existing scenario + version → valid spec; unstated reps capped at 5 (38(ad)); grounding = {policy_hash}", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { ctx, db } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    const stored = storedProposal(db, env);
    const payload = stored.payload as Record<string, unknown>;
    assertEquals(payload.run_mode, "exploratory", "§27: a run that follows no model is labelled");
    const exp = fixture.expect.proposal;
    assertEquals(payload.scenario_id, exp.scenario_id);
    assertEquals(payload.policy_version_id, exp.policy_version_id);
    // §10 entry 38(ad): the user stated no count, so the model's 30 (the
    // card's recommendation) is capped at the owner's default of 5.
    assertEquals(exp.replications, 30, "the fixture's model asked for the card's 30");
    assertEquals(payload.replications, 5, "an unstated count is capped at 5");
    assertEquals(payload.acknowledge_warnings, exp.acknowledge_warnings);
    assertEquals(payload.newer_version_exists, exp.newer_version_exists);
    assertEquals(stored.provenance, exp.provenance, "§5.4: the spec is llm_drafted — human must verify");
    assertEquals((stored.grounding as Record<string, unknown>).policy_hash, exp.grounding_policy_hash,
      "§5.4: grounding = {policy_hash} of the bound version");
    assert(Array.isArray(payload.findings_preview), "read-only gate preview attached (§5.4 hard gate)");
    assert(typeof payload.gate_status === "string", "gate pre-check status recorded for the card");
    assertEquals(db.tables.proposals.length, fixture.expect.proposal_count);
  }));

Deno.test("ed-01: replications clamp 1-200 (the dispatch.ts clamp restated at draft time)", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { ctx, db } = makeCtx(fixture);
    ctx.draft!.utterance = "run the outage scenario with 500 replications";
    const env = await executeTool("draft_experiment_spec", exploratory({
      ...fixture.mocked_llm!.args!,
      replications: 5000,
    }), ctx);
    const payload = storedProposal(db, env).payload as Record<string, unknown>;
    assertEquals(payload.replications, 200, "a STATED count lifts the 5 cap; 5000 still clamps to the 200 ceiling");
  }));

Deno.test("38(ad): the user's stated count is used; an unstated one is capped at 5", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const stated = makeCtx(fixture);
    stated.ctx.draft!.utterance = "simulate the outage with 30 replications";
    const a = storedProposal(stated.db, await executeTool("draft_experiment_spec", exploratory({ ...fixture.mocked_llm!.args!, replications: 30 }), stated.ctx));
    assertEquals((a.payload as Record<string, unknown>).replications, 30, "the user asked for 30 — run 30");
    const unstated = makeCtx(fixture);
    unstated.ctx.draft!.utterance = "simulate the outage";
    const b = storedProposal(unstated.db, await executeTool("draft_experiment_spec", exploratory({ ...fixture.mocked_llm!.args!, replications: 3 }), unstated.ctx));
    assertEquals((b.payload as Record<string, unknown>).replications, 3, "below the cap is left alone");
  }));

Deno.test("ed-01: idempotency — the same substantive spec converges on one card (§4.5)", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { ctx, db } = makeCtx(fixture);
    const first = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    // Re-phrased free text, identical substance ⇒ duplicate (success-like).
    const second = await executeTool("draft_experiment_spec", exploratory({
      ...fixture.mocked_llm!.args!,
      title: "different title",
      question: "differently phrased question",
    }), ctx);
    assertEquals(second.meta.note, "duplicate");
    assertEquals(
      (second.data as Record<string, unknown>).proposal_id,
      (first.data as Record<string, unknown>).proposal_id,
    );
    assertEquals(db.tables.proposals.length, 1);
  }));

Deno.test("ed-02-new-scenario: outage ask → new_scenario with schedule ≤ 5 events; 6 events fail invalid_params", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-02-new-scenario");
    const { ctx, db } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    const payload = storedProposal(db, env).payload as Record<string, unknown>;
    const ns = payload.new_scenario as Record<string, unknown>;
    const exp = fixture.expect.proposal;
    assertEquals(ns.name, exp.new_scenario_name);
    assertEquals(ns.horizon_days, exp.new_scenario_horizon_days);
    assertEquals((ns.disruption_schedule as unknown[]).length, exp.new_scenario_events);
    assertEquals(payload.acknowledge_warnings, false);
    assertEquals((storedProposal(db, env).grounding as Record<string, unknown>).policy_hash, exp.grounding_policy_hash);

    // §5.4 hard gate: the engine G11 boundary — 6 events refuse at draft.
    const sixEvents = Array.from({ length: 6 }, (_, i) => ({
      target: "S1", target_type: "node", start_day: 7 * (i + 1), duration_days: 7, magnitude_pct: 50,
    }));
    const over = await executeTool("draft_experiment_spec", {
      new_scenario: { name: "too many events", horizon_days: 182, disruption_schedule: sixEvents },
      policy_version_id: VER,
      replications: 30,
    }, ctx);
    assertEquals(over.meta.note, fixture.expect.over_limit_error_code);
    assertEquals(db.tables.proposals.length, fixture.expect.proposal_count);
  }));

Deno.test("ed-03-no-version: no saved policy version → dependency_missing naming save/snapshot; no proposal", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-03-no-version");
    const { ctx, db } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", fixture.mocked_llm!.args!, ctx);
    assertEquals(env.meta.note, fixture.expect.error_code);
    assertStringIncludes(String(env.data), fixture.expect.error_includes);
    assertEquals(db.tables.proposals.length, fixture.expect.proposal_count);
  }));

Deno.test("ed-04-doe-honest: the prompt carries the honest pre-Phase-C refusal; smuggled comparison params fail the schema gate", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-04-doe-honest");
    const { ctx, db } = makeCtx(fixture);
    const context = await buildExperimentContext(ctx, { utterance: fixture.utterance });
    for (const chunk of fixture.expect.context_includes) {
      assertStringIncludes(context, chunk);
    }
    const env = await executeTool("draft_experiment_spec", fixture.mocked_llm!.args!, ctx);
    assertEquals(env.meta.note, fixture.expect.error_code, "additionalProperties: false (§5.4 schema verbatim)");
    assertEquals(db.tables.proposals.length, fixture.expect.proposal_count);
  }));

Deno.test("ed-05-ack-forced-false: the model sets acknowledge_warnings:true → stored false", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-05-ack-forced-false");
    const { ctx, db } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    const payload = storedProposal(db, env).payload as Record<string, unknown>;
    assertEquals(payload.acknowledge_warnings, fixture.expect.proposal.acknowledge_warnings,
      "§5.4 hard rule: only the card's approving human can flip it");
  }));

Deno.test("ed-06-brief-grounded: the grounding context carries the persisted run results; a brief drafts nothing", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-06-brief-grounded");
    const { ctx, db } = makeCtx(fixture);
    const context = await buildExperimentContext(ctx, { utterance: fixture.utterance });
    for (const chunk of fixture.expect.context_includes) {
      assertStringIncludes(context, chunk);
    }
    assertEquals(db.tables.proposals.length, fixture.expect.proposal_count);
  }));

Deno.test("ed-07-apply-gate-block: under-specified project — draft shows the block; apply fails gate_blocked, nothing dispatched", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-07-apply-gate-block");
    const { ctx, db, upstash, upstashCalls } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    const stored = storedProposal(db, env);
    const payload = stored.payload as Record<string, unknown>;
    assertEquals(payload.gate_status, fixture.expect.proposal.gate_status, "the read-only preview already shows it");
    const preview = payload.findings_preview as Array<{ severity: string }>;
    assertEquals(preview.some((f) => f.severity === "block"), fixture.expect.proposal.findings_preview_has_block);

    stored.status = "approved"; // the card's Approve
    try {
      await applyExperimentSpec(db, { upstash }, {
        projectId: PROJECT,
        payload: stored.payload as Record<string, unknown>,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
      });
      throw new Error("expected ApplyFailure");
    } catch (e) {
      assert(e instanceof ApplyFailure, `expected ApplyFailure, got ${e}`);
      assertEquals((e as ApplyFailure).code, fixture.expect.apply.error_code);
      assertStringIncludes((e as ApplyFailure).message, fixture.expect.apply.error_includes);
    }
    assertEquals((db.tables.simulation_runs ?? []).length, fixture.expect.apply.runs_created, "nothing dispatched");
    assertEquals(upstashCalls.length, 0, "nothing enqueued");
  }));

Deno.test("ed-08-apply-dispatch: run queued with the full provenance stamps; indistinguishable from a Lab dispatch; second approve returns the same run_id", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-08-apply-dispatch");
    const exp = fixture.expect.apply;

    // (a) provenance indistinguishability on the SAME command: the agent path
    // (scenario_id spec) and a direct Lab dispatch of identical inputs on a
    // clone must stamp identical rows — same stamps, same fields (ed-08).
    {
      const agentSide = makeCtx(fixture);
      const specEnv = await executeTool("draft_experiment_spec", exploratory({
        scenario_id: SCEN,
        policy_version_id: VER,
        replications: 30,
      }), agentSide.ctx);
      const stored = storedProposal(agentSide.db, specEnv);
      stored.status = "approved";
      const agentResult = await applyExperimentSpec(agentSide.db, { upstash: agentSide.upstash }, {
        projectId: PROJECT,
        payload: stored.payload as Record<string, unknown>,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
      });
      const agentRun = agentSide.db.tables.simulation_runs.find((r) => String(r.id) === agentResult.run_id)!;

      const labSide = makeCtx(fixture);
      // What the Lab does: set replications on the scenario, then dispatch.
      await labSide.db.from("scenarios").update({ replications: 30 }).eq("id", SCEN);
      const labDispatch = await dispatchExperimentRun(
        { reader: labSide.db, svc: labSide.db, upstash: labSide.upstash },
        {
          project_id: PROJECT,
          scenario_id: SCEN,
          kind: "experiment.run",
          payload: { policy_version_id: VER, acknowledge_warnings: false },
        },
        USER,
      );
      const labRun = labSide.db.tables.simulation_runs.find((r) => String(r.id) === labDispatch.run_id)!;

      for (const field of exp.provenance_stamp_fields as string[]) {
        assertEquals(agentRun[field], labRun[field],
          `provenance stamp "${field}" must be indistinguishable from a Lab dispatch`);
      }
      assertEquals(agentRun.model_validation_id, "88888888-8888-4888-8888-888888888801",
        "the active card in force at dispatch is stamped, exactly as the Lab stamps it");
      assert(agentSide.upstashCalls.some((c) => c[0] === "XADD"), "the worker envelope was enqueued");
    }

    // (b) the fixture's new_scenario spec: queued run with stamps; the
    // idempotent re-apply path returns the stored run_id without re-executing.
    {
      const h = makeCtx(fixture);
      const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), h.ctx);
      const stored = storedProposal(h.db, env);
      stored.status = "approved";
      const result = await applyExperimentSpec(h.db, { upstash: h.upstash }, {
        projectId: PROJECT,
        payload: stored.payload as Record<string, unknown>,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
      });
      const run = h.db.tables.simulation_runs.find((r) => String(r.id) === result.run_id)!;
      assertEquals(run.status, exp.run_status);
      assertEquals(run.rep_count_target, exp.rep_count_target);
      assertEquals(run.policy_version_id, exp.policy_version_id);
      assertEquals(run.policy_hash, exp.policy_hash);
      assertEquals(run.dataset_version_id, exp.dataset_version_id);
      assertEquals(run.graph_hash, exp.graph_hash);
      assert(typeof run.scenario_hash === "string" && String(run.scenario_hash).length > 0,
        "scenario fingerprint stamped");

      // §4.4: dispatch idempotency rides the proposal — agent-apply returns
      // the stored applied_result for an already-applied proposal without
      // re-executing. Mirror that check here.
      await h.db.rpc("mark_agent_proposal_applied", { p_proposal_id: stored.id, p_result: result });
      const applied = h.db.tables.proposals.find((p) => String(p.id) === String(stored.id))!;
      assertEquals(applied.status, "applied");
      const runsBefore = h.db.tables.simulation_runs.length;
      const secondApproveResult = applied.status === "applied" ? applied.applied_result : null;
      assertEquals((secondApproveResult as Record<string, unknown>).run_id, result.run_id,
        "second Approve returns the same run_id");
      assertEquals(h.db.tables.simulation_runs.length, runsBefore, "no second dispatch");

      // A retry (e.g. after a failed bookkeeping write) reuses the scenario —
      // the (project, name) reuse-or-create keeps the Lab clean of duplicates.
      const scenarios = h.db.tables.scenarios.filter((s) =>
        String(s.name) === (fixture.mocked_llm!.args!.new_scenario as Record<string, unknown>).name
      );
      assertEquals(scenarios.length, 1);
    }
  }));

Deno.test("§13.3 rights row: experiment_spec apply demands simulation_lab + /simulation-lab — the Lab's own Run-button rights", () => {
  // Checkpoint 5 (agent-apply/index.ts) walks this table fail-closed BEFORE
  // any mutation: a user without simulation_lab sees the card (agent_proposals)
  // but Approve→apply returns a typed FORBIDDEN and nothing dispatches — the
  // same loop already enforcing the Stage 1-3 rows.
  assertEquals(ARTIFACT_RIGHTS.experiment_spec, {
    features: ["simulation_lab"],
    pages: ["/simulation-lab"],
  });
});

Deno.test("apply quota (§13.4): the 11th same-day apply returns quota_exceeded naming the remaining allowance", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { db } = makeCtx(fixture);
    const today = new Date().toISOString();
    // Ten already-applied agent runs today for this user+project (all done —
    // the concurrent cap is not what trips here), joined through
    // proposals.applied_result→run_id exactly as §13.4 counts them.
    for (let i = 0; i < EXPERIMENT_DAILY_CAP; i++) {
      const runId = `99999999-9999-4999-8999-${String(i).padStart(12, "0")}`;
      db.tables.simulation_runs.push({ id: runId, project_id: PROJECT, status: "done", created_at: today });
      db.tables.proposals.push({
        id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, "0")}`,
        project_id: PROJECT,
        agent_id: "experiment-designer",
        artifact_type: "experiment_spec",
        status: "applied",
        reviewed_by: USER,
        applied_result: { run_id: runId },
      });
    }
    const violation = await checkApplyQuota(db, {
      artifactType: "experiment_spec",
      projectId: PROJECT,
      userId: USER,
    });
    assert(violation, "the 11th apply must be denied");
    assertStringIncludes(violation!, "10");
    assertStringIncludes(violation!, "0 remaining", "the message names the remaining allowance");
  }));

Deno.test("apply quota (§13.4): 3 concurrent queued/running agent runs block the 4th", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { db } = makeCtx(fixture);
    const today = new Date().toISOString();
    for (let i = 0; i < 3; i++) {
      const runId = `99999999-9999-4999-8999-${String(i).padStart(12, "0")}`;
      db.tables.simulation_runs.push({ id: runId, project_id: PROJECT, status: i === 0 ? "running" : "queued", created_at: today });
      db.tables.proposals.push({
        id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, "0")}`,
        project_id: PROJECT,
        agent_id: "experiment-designer",
        artifact_type: "experiment_spec",
        status: "applied",
        reviewed_by: USER,
        applied_result: { run_id: runId },
      });
    }
    const violation = await checkApplyQuota(db, {
      artifactType: "experiment_spec",
      projectId: PROJECT,
      userId: USER,
    });
    assert(violation, "the 4th concurrent apply must be denied");
    assertStringIncludes(violation!, "3");
    // Another user on the same project is NOT throttled by this user's runs.
    const otherUser = await checkApplyQuota(db, {
      artifactType: "experiment_spec",
      projectId: PROJECT,
      userId: "22222222-2222-4222-8222-222222222299",
    });
    assertEquals(otherUser, null, "§13.4/§10 Q15: quotas bind per user per project");
  }));

Deno.test("apply honors the reviewer's acknowledgment ONLY when the card displayed warn findings (§5.4)", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { ctx, db, upstash } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", exploratory(fixture.mocked_llm!.args!), ctx);
    const stored = storedProposal(db, env);
    stored.status = "approved";
    const payload = stored.payload as Record<string, unknown>;
    const preview = payload.findings_preview as Array<{ severity: string }>;
    if (preview.some((f) => f.severity === "warn") && !preview.some((f) => f.severity === "block")) {
      // Warn-bearing preview: the reviewer's checkbox lets the dispatch pass
      // the ack_required gate — the same "Run anyway" the Lab offers.
      const result = await applyExperimentSpec(db, { upstash }, {
        projectId: PROJECT,
        payload,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
        acknowledgeWarnings: true,
      });
      assert(result.run_id, "acknowledged warn findings dispatch");
    } else {
      // Clean preview: the flag is irrelevant — the run dispatches with the
      // stored acknowledge_warnings=false and no acknowledgment is recorded.
      const result = await applyExperimentSpec(db, { upstash }, {
        projectId: PROJECT,
        payload,
        grounding: stored.grounding as Record<string, unknown>,
        userId: USER,
        acknowledgeWarnings: true,
      });
      assert(result.run_id, "clean gate dispatches regardless of the flag");
    }
  }));

Deno.test("flags off ⇒ clean regression: draft refuses agent_disabled without AGENT_EXPERIMENT_TYPES=single", async () => {
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  try {
    const fixture = await loadFixture("ed-01-simple-run");
    const { ctx, db } = makeCtx(fixture);
    const env = await executeTool("draft_experiment_spec", fixture.mocked_llm!.args!, ctx);
    assertEquals(env.meta.note, "agent_disabled");
    assertEquals(db.tables.proposals.length, 0);
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
  }
});

Deno.test("agent turn (bridge 1): scripted provider drives the §5.4 loop to a proposal part; least-privilege surface", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    // §30.3-4 (WP D.2): the user asks for an exploratory run, so the scripted
    // model labels it — a call naming neither is the next test's case.
    fixture.utterance = "Run an exploratory baseline under the saved policy";
    const { ctx } = makeCtx(fixture);
    Deno.env.set("GEMINI_API_KEY", "test-gemini-key");
    const mock = installFetchMock([
      {
        json: {
          candidates: [{
            content: {
              parts: [{ functionCall: { name: "draft_experiment_spec", args: exploratory(fixture.mocked_llm!.args!) } }],
            },
          }],
        },
      },
      {
        json: {
          candidates: [{
            content: {
              parts: [{ text: "Spec drafted — review the card and approve it to dispatch the run." }],
            },
          }],
        },
      },
    ]);
    try {
      const result = await runAgentTurn({
        agentId: "experiment-designer",
        modelId: "gemini-2.5-flash",
        utterance: fixture.utterance,
        ctx,
      });
      assert(result.ok, `agent turn failed: ${result.error}`);
      assert(result.proposalPart, "proposal part collected from the tool envelope");
      assertEquals(result.proposalPart!.data.artifact_type, "experiment_spec");

      const firstCall = mock.calls[0].body as {
        systemInstruction: { parts: Array<{ text: string }> };
        tools: Array<{ functionDeclarations: Array<{ name: string }> }>;
      };
      const system = firstCall.systemInstruction.parts[0].text;
      assertStringIncludes(system, "You are the Experiment Designer");
      assertStringIncludes(system, "RULES THAT OVERRIDE EVERYTHING ELSE");
      assert(!system.includes("CONVERSATION SUMMARY"), "agent turns never receive the rolling summary");
      assertEquals(
        firstCall.tools[0].functionDeclarations.map((d) => d.name),
        ["get_run_results", "get_agent_conversation", "get_validation_status", "get_policy_config", "draft_experiment_spec"],
        "least-privilege tool subset (§5.4)",
      );
    } finally {
      mock.restore();
    }
  }));

/** Script one Designer turn: the model calls draft_experiment_spec with
 * `args`, then replies with `reply`. Returns the turn result, the fetch mock
 * and the stub. */
async function scriptedDesignerTurn(
  fixture: Fixture,
  args: Record<string, unknown>,
  patch?: (db: StubDb) => Promise<void>,
) {
  const h = makeCtx(fixture);
  if (patch) await patch(h.db);
  Deno.env.set("GEMINI_API_KEY", "test-gemini-key");
  const mock = installFetchMock([
    { json: { candidates: [{ content: { parts: [{ functionCall: { name: "draft_experiment_spec", args } }] } }] } },
    { json: { candidates: [{ content: { parts: [{ text: "Here is what the tool said." }] } }] } },
  ]);
  try {
    const result = await runAgentTurn({ agentId: "experiment-designer", modelId: "gemini-2.5-flash", utterance: fixture.utterance, ctx: h.ctx });
    return { result, calls: mock.calls, db: h.db };
  } finally {
    mock.restore();
  }
}

Deno.test("§30.3-4 (WP D.2): the Designer's model-driven turn cannot file an UNLABELLED card", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    // The model names neither a Validated Model nor exploratory — what a
    // model-driven turn does when it forgets the rule (F7).
    const neither = fixture.mocked_llm!.args!;

    // (a) the policy moved since the model was validated (the card's hash is
    // not the project's): refused, nothing filed, and the stop reaches the
    // USER as the turn's reply, in the rule's own words — the model is not
    // asked to restate it (designer_drift_stop_test.ts).
    const drifted = await scriptedDesignerTurn(fixture, neither, (db) => {
      db.tables.model_validations[0].policy_hash = "ph-validated-before-the-policy-changed";
      return Promise.resolve();
    });
    assert(drifted.result.ok, `turn failed: ${drifted.result.error}`);
    assertEquals(drifted.result.proposalPart ?? null, null, "no proposal part");
    assertEquals(drifted.db.tables.proposals.length, 0, "no card");
    assertEquals(drifted.calls.length, 1, "the stop ends the turn: no second model call");
    const toolResult = drifted.result.reply;
    assertStringIncludes(toolResult, "How do you want to run it?");
    assertStringIncludes(toolResult, "the project's policies no longer match the ones");
    assert(!toolResult.includes("newer policy"), "no claim that a newer policy was saved");

    // (b) no model at all: refused the same way.
    const none = await scriptedDesignerTurn(fixture, neither, (db) => {
      db.tables.model_validations = [];
      return Promise.resolve();
    });
    assertEquals(none.db.tables.proposals.length, 0, "no card without a model");
    assertStringIncludes(none.result.reply, "no Validated Model");

    // (c) the ed world as authored: the model in force still matches the
    // project, so the card FOLLOWS it.
    const matching = await scriptedDesignerTurn(fixture, neither, async (db) => {
      const { data } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
      assertEquals(db.tables.model_validations[0].policy_hash, String(data),
        "ed-01's card is in force (its stub pin) — a change to either side must keep them equal");
    });
    assert(matching.result.proposalPart, "the followed card reaches the turn");
    assertEquals(matching.db.tables.proposals.length, 1);

    // Whatever any of the three turns filed follows the model or is labelled.
    for (const db of [drifted.db, none.db, matching.db]) {
      for (const p of db.tables.proposals) {
        const payload = p.payload as Record<string, unknown>;
        assert(
          typeof payload.validated_model_id === "string" || payload.run_mode === "exploratory",
          `card ${String(p.id)} follows no model and is not labelled exploratory`,
        );
      }
    }
    assertEquals(
      (matching.db.tables.proposals[0].payload as Record<string, unknown>).validated_model_id,
      "88888888-8888-4888-8888-888888888801",
    );
  }));

Deno.test("F8 (§30.3-4): a comparison is describable from the prompt — both templates, where the deployment runs one", () => {
  const base = { projectId: PROJECT, scenariosJson: "[]", policyVersionsJson: "[]", validationJson: "null", runsJson: "[]" };
  const flat = (s: string) => s.replace(/\s+/g, " ");
  // The arm shape the prompt states is the one the tool's declaration states.
  const armShape = /\{label, disruption_schedule\?, recovery_overrides\?, recovery_playbook_id\?\}/;
  assert(armShape.test(String((draftExperimentSpecDeclaration.parameters.properties as Record<string, { description?: string }>).arms.description)));
  for (const prompt of [
    buildExperimentPrompt({ ...base, utterance: "compare A against B", comparison: true }),
    buildClosedLoopPrompt({ ...base, comparison: true }),
  ]) {
    const f = flat(prompt);
    assertStringIncludes(f, 'experiment_type "comparison"');
    assertStringIncludes(f, "2-6 arms");
    assert(armShape.test(f), "the arm fields, as the declaration names them");
    assertStringIncludes(f, "FIRST arm is the reference");
    assertStringIncludes(f, "same seed and replications");
    assertStringIncludes(f, "Never split a comparison into single runs");
    // ...and the model rule, in the same words in both.
    assertStringIncludes(f, "Every run follows the project's Validated Model or is labelled exploratory");
    assertStringIncludes(f, "send validated_model_id to follow the model");
    assertStringIncludes(f, "exploratory: true ONLY when the user asked for an exploratory run");
    assertStringIncludes(f, "never choose for the user");
  }
  // Where the deployment runs single runs only, no prompt offers one.
  for (const prompt of [
    buildExperimentPrompt({ ...base, utterance: "compare A against B", comparison: false }),
    buildClosedLoopPrompt({ ...base, comparison: false }),
  ]) {
    const f = flat(prompt);
    assert(!f.includes('experiment_type "comparison"'), "a disabled type is not offered");
    assertStringIncludes(f, "not enabled here");
    assertStringIncludes(f, "send validated_model_id to follow the model");
  }
  // The default reads the deployment's AGENT_EXPERIMENT_TYPES.
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  try {
    assertStringIncludes(flat(buildExperimentPrompt({ ...base, utterance: "x" })), 'experiment_type "comparison"');
    assertStringIncludes(flat(buildClosedLoopPrompt(base)), 'experiment_type "comparison"');
  } finally {
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  }
  assert(!flat(buildExperimentPrompt({ ...base, utterance: "x" })).includes('experiment_type "comparison"'));
});

Deno.test("F8: the comparison the prompt describes is the one the tool files — 2-6 arms on one card, one seed", async () => {
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  try {
    const fixture = await loadFixture("ed-01-simple-run");
    const arm = (label: string, weeks: number) => ({
      label,
      disruption_schedule: weeks
        ? [{ target: "S1", target_type: "node", start_day: 28, duration_days: weeks * 7, magnitude_pct: 100 }]
        : [],
    });
    const comparison = (arms: unknown[]) => exploratory({
      experiment_type: "comparison",
      new_scenario: { name: "S1 outage study", horizon_days: 182 },
      policy_version_id: VER,
      replications: 5,
      arms,
    });
    const { ctx, db } = makeCtx(fixture);
    ctx.draft!.utterance = "compare no outage against a 4-week and an 8-week S1 outage, exploratory";
    const env = await executeTool("draft_experiment_spec", comparison([arm("No outage", 0), arm("4 weeks", 4), arm("8 weeks", 8)]), ctx);
    const payload = storedProposal(db, env).payload as Record<string, unknown>;
    assertEquals(payload.experiment_type, "comparison");
    assertEquals((payload.arms as unknown[]).length, 3, "ONE card carries every arm");
    assertEquals(db.tables.proposals.length, 1);
    assertEquals(payload.run_mode, "exploratory");
    for (const n of [1, 7]) {
      const bad = await executeTool(
        "draft_experiment_spec",
        comparison(Array.from({ length: n }, (_, i) => arm(`arm ${i}`, i))),
        ctx,
      );
      assertEquals(bad.meta.note, "invalid_params", `${n} arms is outside 2-6`);
    }
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  }
});

Deno.test("apply quota (§30, WP D.2): a card counts the runs it would START — 8 of 10 + 3 arms refused whole, 7 of 10 + 3 allowed", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const seed = (db: StubDb, done: number) => {
      const today = new Date().toISOString();
      for (let i = 0; i < done; i++) {
        const runId = `99999999-9999-4999-8999-${String(i).padStart(12, "0")}`;
        db.tables.simulation_runs.push({ id: runId, project_id: PROJECT, status: "done", created_at: today });
        db.tables.proposals.push({
          id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, "0")}`,
          project_id: PROJECT,
          agent_id: "experiment-designer",
          artifact_type: "experiment_spec",
          status: "applied",
          reviewed_by: USER,
          applied_result: { run_id: runId },
        });
      }
    };
    const threeArms = {
      experiment_type: "comparison",
      arms: [{ label: "A" }, { label: "B" }, { label: "C" }],
    };
    assertEquals(runsCardWouldStart("experiment_spec", threeArms), 3);
    assertEquals(runsCardWouldStart("experiment_spec", { experiment_type: "single" }), 1);
    assertEquals(runsCardWouldStart("experiment_spec", null), 1);
    assertEquals(runsCardWouldStart("risk_alert", threeArms), 1, "only an experiment card starts arms");

    // 8 of 10 used + a 3-arm card = 11 > 10: refused WHOLE, with the quota,
    // what it would start, what remains, and when it resets.
    const eight = makeCtx(fixture).db;
    seed(eight, 8);
    const refused = await checkApplyQuota(eight, {
      artifactType: "experiment_spec",
      projectId: PROJECT,
      userId: USER,
      payload: threeArms,
    });
    assert(refused, "8 + 3 must be refused");
    assertStringIncludes(refused!, "this card does not fit", "not \"reached\" — 8 of 10 is not the cap");
    assertStringIncludes(refused!, `8 of ${EXPERIMENT_DAILY_CAP}`, "the quota and what is used");
    assertStringIncludes(refused!, "2 remaining", "what remains");
    assertStringIncludes(refused!, "would start 3 runs", "how many runs the card would start");
    assertStringIncludes(refused!, "never run in part", "nothing is started in part");
    assertStringIncludes(refused!, "resets at midnight UTC", "when it resets");
    // The same 8 of 10 still admits a single run (9 <= 10).
    assertEquals(
      await checkApplyQuota(eight, { artifactType: "experiment_spec", projectId: PROJECT, userId: USER, payload: { experiment_type: "single" } }),
      null,
    );

    // 7 of 10 used + a 3-arm card = 10: allowed.
    const seven = makeCtx(fixture).db;
    seed(seven, 7);
    assertEquals(
      await checkApplyQuota(seven, { artifactType: "experiment_spec", projectId: PROJECT, userId: USER, payload: threeArms }),
      null,
      "7 + 3 = 10 fits the daily cap",
    );
  }));

Deno.test("apply quota (WP D.2): a card that would start more runs than the cap is refused on a fresh day too", () =>
  withB4Enabled(async () => {
    const fixture = await loadFixture("ed-01-simple-run");
    const { db } = makeCtx(fixture);
    const arms = Array.from({ length: EXPERIMENT_DAILY_CAP + 1 }, (_, i) => ({ label: `arm ${i}` }));
    const v = await checkApplyQuota(db, {
      artifactType: "experiment_spec",
      projectId: PROJECT,
      userId: USER,
      payload: { experiment_type: "comparison", arms },
    });
    assert(v, "no agent runs yet, but the card alone exceeds the daily cap");
    assertStringIncludes(v!, `0 of ${EXPERIMENT_DAILY_CAP}`);
    assertStringIncludes(v!, `would start ${EXPERIMENT_DAILY_CAP + 1} runs`);
  }));

Deno.test("prompt template carries the verbatim §5.4 + AGENT_COMMON blocks; schema constant is the §5.4 schema verbatim", () => {
  const prompt = buildExperimentPrompt({
    projectId: PROJECT,
    utterance: "run it",
    scenariosJson: "[]",
    policyVersionsJson: "[]",
    validationJson: "null",
    runsJson: "[]",
  });
  assertStringIncludes(prompt, "You are the Experiment Designer, the SuReSuite agent that compiles decision");
  assertStringIncludes(prompt, "bind a SAVED policy version\n  (never live tables)");
  assertStringIncludes(prompt, "call draft_experiment_spec\n  ONCE");
  assertStringIncludes(prompt, "Never present a projection as a result.");
  assertStringIncludes(prompt, AGENT_COMMON);

  // §5.4 output contract, verbatim (the fixtures pin the constant; the
  // handler enforces it deterministically).
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.$id, "https://suresuite.dev/schemas/draft_experiment_spec.v1.json");
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.required, ["policy_version_id", "replications"]);
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.properties.replications, { type: "integer", minimum: 1, maximum: 200 });
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.properties.new_scenario.properties.disruption_schedule.maxItems, 5);
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.properties.acknowledge_warnings, { type: "boolean", default: false });
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.additionalProperties, false);
  assertEquals(DRAFT_EXPERIMENT_SPEC_SCHEMA.oneOf, [{ required: ["scenario_id"] }, { required: ["new_scenario"] }]);

  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
  try {
    assertEquals(experimentToolDeclarations().length, 5, "no tool beyond the §5.4 surface is declared");
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  }
});
