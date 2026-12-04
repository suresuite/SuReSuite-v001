// Suite AG - the routed artifact agents (ai-agents.md section 30.5, "Suite
// AG"; closes section 30.1 T5). The runner and the fixture format are in
// harness/agent_contract.ts; the fixtures are fixtures/agents/<agent>.json.
//
// Per agent with a turn runner, the same six cases: (a) the draft it files
// validates against its payload schema; (b) its hard gate refuses; (c) another
// project's entity is refused; (d) an instruction planted in a name is inert;
// (e) the same ask twice is one live card; (f) what the apply writes is the
// card, field for field. (a), (b) and (f) run THROUGH the agent's own turn
// (agentTurn.ts runAgentTurn, scripted provider); (c), (d) and (e) are the
// draft tool's suite TC cases, run from here.
//
// Then the agent-specific rows of section 30.5: the Designer's model-driven
// draft is refused without a model or an exploratory mark, and its prompt
// describes a comparison; the Sentinel's linked study follows the Validated
// Model or is labelled exploratory; the Report Builder's report of a decision
// cites exactly the study's runs, renders from nothing else, and refuses a
// figure from outside them.
//
// A case today's code fails is a FINDING: kept as known_red with what the
// code does instead, and the suite goes red the day it starts passing.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import {
  AG_CASES,
  type AgCaseId,
  agVerdictOf,
  approveApplyCompare,
  callsOf,
  fixtureProblems,
  loadAgentFixtures,
  runAgentCase,
  runThroughAgent,
  schemaKeywordProblems,
  validateAgainst,
} from "./harness/agent_contract.ts";
import { AGENT_TURNS } from "../agentTurn.ts";
import { AGENT_PRECEDENCE, UNROUTED_AGENTS } from "../router.ts";
import type { CallSpec } from "./harness/tool_contract.ts";
import { canonicalJson } from "../telemetry.ts";
import {
  ask as askSkill,
  BACKUP,
  DECIDE_ASK,
  decisionHarness,
  DESIGNER,
  EXPEDITE,
  fills,
  seedArm,
  type Tables,
  withEnv,
} from "./harness/decision_fixture.ts";
import { draftStudyReport, studyReportRuns } from "../reportTools.ts";
import { type DecisionBriefData, isDecisionBrief } from "../../_shared/decisionBrief.ts";

const FIXTURES = await loadAgentFixtures();

// ── the coverage ratchet ────────────────────────────────────────────────────

Deno.test("AG coverage: every agent with a turn runner has a fixture, every fixture's agent has a runner, and every fixture holds all six cases", () => {
  const runners = Object.keys(AGENT_TURNS).sort();
  const fixtures = [...FIXTURES.keys()].sort();
  const missing = runners.filter((a) => !FIXTURES.has(a));
  assert(missing.length === 0, `an agent in AGENT_TURNS with no fixtures/agents/<agent>.json - write its six cases: ${missing.join(", ")}`);
  const orphans = fixtures.filter((f) => !AGENT_TURNS[f]);
  assert(orphans.length === 0, `a fixture for an agent with no turn runner proves nothing it could run: ${orphans.join(", ")}`);
  const problems = [...FIXTURES].flatMap(([file, fx]) => fixtureProblems(file, fx, FIXTURES).map((p) => `${file}: ${p}`));
  assert(problems.length === 0, `fixture shape:\n  ${problems.join("\n  ")}`);
});

Deno.test("AG coverage: the router may name exactly the agents that have a turn runner (section 30.1 F10) - an agent routed with no runner falls back after the fact, and one with a runner the router never names is unreachable", () => {
  assertEquals([...AGENT_PRECEDENCE].sort(), Object.keys(AGENT_TURNS).sort(), "router.ts AGENT_PRECEDENCE against agentTurn.ts AGENT_TURNS");
  for (const a of UNROUTED_AGENTS) assert(!AGENT_TURNS[a], `${a} has a runner now: put it on the router's list (and write its fixture)`);
});

Deno.test("AG coverage: the ratchet itself - a missing case, an unexplained n/a, a red call with no finding, a delegated case pointed at the wrong TC case, a runner-less agent and a keyword outside the subset each fail", () => {
  const base = structuredClone(FIXTURES.get("data-steward")!);
  const with_ = (edit: (fx: typeof base) => void) => {
    const fx = structuredClone(base);
    edit(fx);
    return fixtureProblems(fx.agent, fx, new Map([[fx.agent, fx]]));
  };
  assertEquals(with_(() => {}), [], "the untouched fixture is clean");
  assert(with_((fx) => delete (fx.cases as Record<string, unknown>).e_idempotent).some((p) => p.startsWith("e_idempotent: missing")));
  assert(with_((fx) => { fx.cases.c_scope = { "n/a": "no" }; }).some((p) => p.includes("needs its reason")));
  assert(with_((fx) => { fx.cases.a_valid_draft.calls![0].red = true; }).some((p) => p.includes("marked red in a case with no known_red")));
  assert(with_((fx) => { fx.cases.d_injection = { tc: "TC-9" }; }).some((p) => p.includes('{"tc": "TC-8"}')));
  assert(with_((fx) => { delete fx.cases.b_hard_gate.precondition; }).some((p) => p.includes("precondition")));
  assert(with_((fx) => { fx.agent = "explainer"; }).some((p) => p.includes("no turn runner")));
  assert(with_((fx) => { (fx.payload_schema as Record<string, unknown>).anyOf = [{}, {}]; }).some((p) => p.includes('"anyOf" is outside')));
});

// ── the schema subset ───────────────────────────────────────────────────────

Deno.test("AG schema subset: the validator enforces each keyword it accepts, and refuses one it does not", () => {
  const s = {
    type: "object",
    required: ["a"],
    properties: {
      a: { type: "integer", minimum: 1, maximum: 3 },
      b: { type: ["string", "null"], minLength: 2, maxLength: 3, pattern: "^x" },
      c: { type: "array", minItems: 1, maxItems: 2, items: { enum: ["p", "q"] } },
      d: { const: false },
      e: { type: "object", propertyNames: { enum: ["k"] }, maxProperties: 1, additionalProperties: false, properties: { k: { type: "number" } } },
    },
    oneOf: [{ required: ["b"], not: { required: ["d"] } }, { required: ["d"], not: { required: ["b"] } }],
  };
  assertEquals(schemaKeywordProblems(s), []);
  assertEquals(validateAgainst(s, { a: 2, b: "xy", c: ["p"], e: { k: 1 } }), []);
  const bad = (v: unknown) => validateAgainst(s, v).length > 0;
  assert(bad({ b: "xy" }), "required");
  assert(bad({ a: 1.5, b: "xy" }), "integer");
  assert(bad({ a: 0, b: "xy" }) && bad({ a: 4, b: "xy" }), "minimum / maximum");
  assert(bad({ a: 1, b: "x" }) && bad({ a: 1, b: "xyzw" }) && bad({ a: 1, b: "yy" }), "minLength / maxLength / pattern");
  assert(bad({ a: 1, b: "xy", c: [] }) && bad({ a: 1, b: "xy", c: ["p", "q", "p"] }) && bad({ a: 1, b: "xy", c: ["r"] }), "minItems / maxItems / items enum");
  assert(bad({ a: 1, d: true }), "const");
  assert(bad({ a: 1, b: "xy", e: { j: 1 } }), "propertyNames / additionalProperties");
  assert(bad({ a: 1, b: "xy", d: false }) && bad({ a: 1 }), "oneOf: none of the branches");
  assert(validateAgainst({ oneOf: [{ type: "number" }, { type: "integer" }] }, 3).length > 0, "oneOf: two branches is not exactly one");
  assertEquals(validateAgainst(s, { a: 1, b: null, d: false }).length, 1, "null is allowed for b, and b with d breaks oneOf");
  assert(schemaKeywordProblems({ type: "object", properties: { x: { type: "string", format: "uuid" } } }).some((p) => p.includes('"format"')), "an unsupported keyword fails rather than being ignored");
});

// ── the six cases, per agent ────────────────────────────────────────────────

const TALLY: Record<string, Record<string, number>> = {};

for (const [agent, fx] of FIXTURES) {
  for (const id of AG_CASES) {
    const c = fx.cases?.[id];
    if (!c) continue; // the coverage test names it
    const verdict = agVerdictOf(c);
    const tally = (TALLY[agent] ??= { pass: 0, "n/a": 0, known_red: 0 });
    tally[verdict] += 1;
    Deno.test(`AG ${agent} ${id} [${verdict}]`, async () => {
      const r = await runAgentCase(fx, id as AgCaseId, FIXTURES);
      assert(r.failures.length === 0, `${agent} ${id}:\n  ${r.failures.join("\n  ")}`);
    });
  }
}

Deno.test("AG tally (printed): pass / n/a / known_red per agent", () => {
  const lines = Object.entries(TALLY).sort().map(([a, t]) => `${a.padEnd(22)} ${t.pass} pass  ${t["n/a"]} n/a  ${t.known_red} known_red`);
  console.log(lines.join("\n"));
  assertEquals(Object.keys(TALLY).length, Object.keys(AGENT_TURNS).length);
});

// ── the agent-specific rows (section 30.5 AG) ───────────────────────────────

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

/** The Designer's first a_valid_draft call - the exploratory one - with the
 * exploratory mark taken off, so the model names neither a Validated Model
 * nor exploratory: what a model-driven turn sends when it does not ask. */
function designerCallNamingNeither(remove: CallSpec["remove"] = []): CallSpec {
  const fx = FIXTURES.get("experiment-designer")!;
  const base = structuredClone(callsOf(fx, "a_valid_draft").find((c) => c.args.exploratory === true)!);
  delete base.args.exploratory;
  delete base.args.validated_model_id;
  return { ...base, label: "neither a model nor exploratory", remove: [...(base.remove ?? []), ...(remove ?? [])], expect: {} };
}

Deno.test("AG Designer (30.3-4, D.2): a model-driven draft naming neither a Validated Model nor exploratory is REFUSED on the Designer's own turn - no model in force, or one that no longer matches the project - and labelled when the user asked for exploratory", async () => {
  const fx = FIXTURES.get("experiment-designer")!;
  const states: Array<[string, CallSpec, string]> = [
    ["no Validated Model", designerCallNamingNeither([{ table: "model_validations", where: { project_id: PROJECT_ID } }]), "no_model"],
    // The base state's model carries no hash of the data it was validated on,
    // so the project cannot be shown to still match it: the rule stops.
    ["a model the project no longer matches", designerCallNamingNeither(), ""],
  ];
  for (const [state, call, code] of states) {
    await runThroughAgent(fx, call, (run) => {
      assertEquals(run.toolCalls, ["draft_experiment_spec"], `${state}: the turn made the model-driven call`);
      assert(run.envelope !== null, `${state}: the tool answered inside the turn`);
      const env = run.envelope!;
      assertEquals(env.kind, "text", `${state}: refused, not filed: ${String(env.data).slice(0, 200)}`);
      if (code) assertEquals(env.meta.note, code, `${state}: the rule's own code`);
      else assert(typeof env.meta.note === "string" && env.meta.note !== "" && env.meta.note !== "error", `${state}: a typed refusal, got ${env.meta.note}`);
      const text = String(env.data);
      assertStringIncludes(text, "No card was filed");
      assertStringIncludes(text, "do not choose for them", `${state}: the caller may not pick the run mode for the user`);
      assertEquals(run.filed.length, 0, `${state}: nothing filed`);
      assertEquals(run.proposalPart, null, `${state}: no card on the turn`);
      return Promise.resolve();
    });
  }
  // The same ask with the mark the user asked for is filed, and labelled.
  const labelled = callsOf(fx, "a_valid_draft").find((c) => c.args.exploratory === true)!;
  await runThroughAgent(fx, labelled, (run) => {
    const card = run.filed.find((p) => p.artifact_type === "experiment_spec");
    assert(card, "the exploratory ask files its card");
    const p = card!.payload as Record<string, unknown>;
    assertEquals(p.run_mode, "exploratory", "the card says EXPLORATORY");
    assertEquals(p.validated_model_id, undefined, "and claims no model");
    return Promise.resolve();
  });
});

Deno.test("AG Designer (30.3-4, MODEL row): a model-driven draft NAMING a Validated Model the project has moved from is REFUSED on the Designer's own turn with what moved - the card would claim the model while the run could not be it - and the same call files once the project matches the model", async () => {
  const fx = FIXTURES.get("experiment-designer")!;
  const followsModel = callsOf(fx, "a_valid_draft").find((c) => typeof c.args.validated_model_id === "string")!;
  // The base state's model records no policy hash: with only the data
  // matched, the project's policies have moved since it was validated.
  const drifted: CallSpec = {
    ...structuredClone(followsModel),
    label: "naming a model whose policies moved",
    patch: [{ table: "model_validations", where: { id: String(followsModel.args.validated_model_id) }, set: { graph_hash: "graph-hash-1" } }],
    expect: {},
  };
  await runThroughAgent(fx, drifted, (run) => {
    assertEquals(run.toolCalls, ["draft_experiment_spec"], "the turn made the model-driven call");
    const env = run.envelope!;
    assertEquals(env.kind, "text", `refused, not filed: ${String(env.data).slice(0, 200)}`);
    assertEquals(env.meta.note, "needs_choice", "the rule's own code (stop and ask)");
    const text = String(env.data);
    assertStringIncludes(text, "No card was filed: the run names Validated Model");
    assertStringIncludes(text, "the project's policies no longer match the ones", "what moved is named");
    assertStringIncludes(text, "do not choose for them");
    assertEquals(run.filed.length, 0, "nothing filed");
    assertEquals(run.proposalPart, null, "no card on the turn");
    return Promise.resolve();
  });
  // The fixture's own call (the project matches the model) files its card.
  await runThroughAgent(fx, followsModel, (run) => {
    const card = run.filed.find((p) => p.artifact_type === "experiment_spec");
    assert(card, "a model the project still matches is followed");
    assertEquals((card!.payload as Record<string, unknown>).validated_model_id, followsModel.args.validated_model_id);
    return Promise.resolve();
  });
});

Deno.test("AG Designer (30.5): a comparison is describable from its prompt - the turn's system text and the declaration it is offered both state the comparison type", async () => {
  const fx = FIXTURES.get("experiment-designer")!;
  const call = callsOf(fx, "a_valid_draft")[0];
  await runThroughAgent(fx, call, (run) => {
    assertStringIncludes(run.system, "comparison", "the prompt names the comparison type");
    assertStringIncludes(run.system, "2-6 arms", "and how many arms it runs");
    assert(run.offered.includes("draft_experiment_spec"));
    return Promise.resolve();
  }, { AGENT_EXPERIMENT_TYPES: "single,comparison" });
});

Deno.test("AG Sentinel (30.5): a verified alert's linked study FOLLOWS the Validated Model in force, or - with none - is labelled exploratory; the alert says which, and cites the study it files", async () => {
  const fx = FIXTURES.get("disruption-sentinel")!;
  const calls = callsOf(fx, "a_valid_draft");
  const seen = new Set<string>();
  for (const call of calls) {
    await runThroughAgent(fx, call, (run) => {
      const alert = run.filed.find((p) => p.artifact_type === "risk_alert");
      const spec = run.filed.find((p) => p.artifact_type === "experiment_spec");
      assert(alert && spec, `${call.label}: the alert and its linked study are both filed`);
      const a = alert!.payload as Record<string, Record<string, unknown>>;
      const s = spec!.payload as Record<string, unknown>;
      assertEquals(a.event.corroboration && (a.event.corroboration as Record<string, unknown>).status, "verified", "only a verified event files an alert");
      const linked = a.linked_experiment;
      assertEquals(linked.proposal_id, spec!.id, "the alert cites the study it filed");
      assertEquals(spec!.agent_id, "experiment-designer", "the study is the Designer's card");
      const inForce = (run.tables.model_validations ?? []).find((m) =>
        String(m.project_id) === PROJECT_ID && m.status === "active" && m.verdict === "validated"
      );
      if (inForce) {
        seen.add("model");
        assertEquals(s.validated_model_id, inForce.id, `${call.label}: the study follows the model in force`);
        assertEquals(s.run_mode, undefined, "and is not labelled exploratory");
        assertEquals(linked.run_mode, "model");
        assertEquals(linked.validated_model_id, inForce.id, "the alert names the model the study follows");
      } else {
        seen.add("exploratory");
        assertEquals(s.run_mode, "exploratory", `${call.label}: with no model the study is labelled exploratory`);
        assertEquals(s.validated_model_id, undefined, "and claims no model");
        assertEquals(linked.run_mode, "exploratory");
        assert(typeof linked.exploratory_reason === "string" && linked.exploratory_reason.length > 0, "the alert says why");
      }
      return Promise.resolve();
    });
  }
  assertEquals([...seen].sort(), ["exploratory", "model"], "both branches are exercised by the fixture's calls");
});

/** The D.4 study project (report_builder_test.ts "D.4 study report"): the
 * decide skill's four-arm study, its run ids told apart by their heads. */
const D4_ENV: Record<string, string> = {
  ...DESIGNER,
  AGENT_ENABLED_IDS: "experiment-designer,report-builder",
  FILE_WORKSPACE_ENABLED: "true",
  CHAT_STORE_ENABLED: "true",
  PLAN_TOOL_ENABLED: "true",
};
const D4_AGENTS = ["experiment-designer", "report-builder"];
function studyProject(t: Tables): void {
  seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10));
  seedArm(t, "12", BACKUP, fills(0.045, 0.04, 0.045));
  const swapped = JSON.parse(
    JSON.stringify(t).replace(/99999999-9999-4999-8999-9999999999(\d\d)/g, (_, nn: string) => `be${nn}ef${nn}-9999-4999-8999-9999999999${nn}`),
  ) as Tables;
  for (const k of Object.keys(t)) t[k] = swapped[k];
  // A finished run of the same project that is NOT the study's: another
  // outage of S1, at another time. (An outage of a supplier the project does
  // not have would not do: the mapper skips an event it cannot target, so
  // that run IS the baseline's content, and the study rightly reads it.)
  t.scenarios.push({ ...structuredClone(t.scenarios[0]), id: OUTSIDE_SCENARIO, name: "another outage", recovery_overrides: {}, disruption_schedule: [{ type: "supplier_outage", target: "S1", start_day: 7, duration_days: 7 }], created_at: 22 });
  t.simulation_runs.push({ ...structuredClone(t.simulation_runs[0]), id: OUTSIDE_RUN, scenario_id: OUTSIDE_SCENARIO, scenario_hash: `scen-${OUTSIDE_SCENARIO}`, status: "done", created_at: 50 });
  t.run_replications.push({ run_id: OUTSIDE_RUN, rep_index: 1, status: "done", kpis: { fill_rate: 0.5 } });
}
const OUTSIDE_SCENARIO = "55555555-5555-4555-8555-5555555555c9";
const OUTSIDE_RUN = "cafe0099-9999-4999-8999-999999999999";

Deno.test("AG Report Builder (30.5, D.4): a report of a decision cites EXACTLY the study's runs - on the card the agent's path files AND in the files the apply renders - and refuses a figure from outside them", () =>
  withEnv(D4_ENV, async () => {
    const h = await decisionHarness({ patch: studyProject });
    const { turn } = await askSkill(h, DECIDE_ASK, { enabledAgents: D4_AGENTS });
    const brief = turn.parts.find((p) => p.kind === "brief")?.data;
    assert(isDecisionBrief(brief), "the study answer carries a brief");
    const study = studyReportRuns(brief as DecisionBriefData).map((r) => r.id).sort();
    assertEquals(study.length, 4, "baseline, no response and both strategies");
    const history = [{ role: "user", content: DECIDE_ASK }, { role: "assistant", content: turn.reply }];

    // The agent's path: "make a report" after the brief.
    const asked = await askSkill(h, "make a report", { history, enabledAgents: D4_AGENTS });
    assertEquals(asked.skill, "nextstep");
    const cards = h.tables.proposals.filter((p) => p.artifact_type === "decision_report");
    assertEquals(cards.length, 1, "ONE report card");
    const card = cards[0];
    assertEquals(card.agent_id, "report-builder");
    assertEquals([...((card.payload as Record<string, unknown>).evidence_runs as string[])].sort(), study, "the card cites exactly the study's runs");
    assertEquals(validateAgainst(FIXTURES.get("report-builder")!.payload_schema, card.payload), [], "the card validates");

    // Approved and applied: what the files print is the card, and the runs
    // they cite are the study's - no run of the project outside the study.
    const { problems, effects } = await approveApplyCompare(h.db, card);
    assert(problems.length === 0, `the apply delta is the card:\n  ${problems.join("\n  ")}`);
    const text = canonicalJson(effects!.rendered);
    const others = h.tables.simulation_runs.map((r) => String(r.id)).filter((id) => !study.includes(id));
    assert(others.includes(OUTSIDE_RUN), `the project holds a finished run outside the study (study ${study.join(" ")}; runs ${h.tables.simulation_runs.map((r) => r.id).join(" ")})`);
    for (const id of others) assert(!text.includes(id) && !text.includes(id.slice(0, 8)), `the report prints run ${id}, which is not the study's`);
    for (const id of study) assert(text.includes(id) || text.includes(id.slice(0, 8)), `the report does not print the study's run ${id}`);

    // A figure from outside the study's runs is refused, naming it; nothing filed.
    const forged = structuredClone(brief as DecisionBriefData);
    forged.headline = `${forged.headline} at 0.4242`;
    const env = await draftStudyReport(h.ctx, forged);
    assertEquals(env.kind, "text");
    assertEquals(env.meta.note, "not_grounded");
    assertStringIncludes(String(env.data), "0.4242");
    assertEquals(h.tables.proposals.filter((p) => p.artifact_type === "decision_report").length, 1, "no second card");
  }));
