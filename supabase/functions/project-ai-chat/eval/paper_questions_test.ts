// The two example questions of the demo paper (ai-agents.md section 35),
// asked word for word. "Started two weeks earlier" was read as a two-week
// disruption; "why did financial control refuse ..." matched no skill. The
// first runs over a project whose finished run carries planning agents, the
// second over the recorded run docs/research/control-tower-trace.json.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";
import { parseWhatIf } from "../whatIf.ts";
import { refusedMaterial, TOWER_NAMES } from "../skills/refusal.ts";
import { conversationRows, normalizeTrace } from "../traceTools.ts";
import { OUTAGE_RUN, OUTAGE_SCEN, PROJECT, validatedProject, VER } from "./harness/model_fixture.ts";

const REPO = new URL("../../../../", import.meta.url);
const EARLIER = "What if the disruption at Kestrel Microsystems started two weeks earlier?";
const REFUSED = "Why did financial control refuse the extra microcontrollers in week 24?";
const TRACE = JSON.parse(await Deno.readTextFile(new URL("docs/research/control-tower-trace.json", REPO)));

type Tables = Record<string, Row[]>;
const AGENTS = {
  enabled: true,
  detection_lag_days: 7,
  coordination: {
    enabled: true,
    mode: "mas",
    risk_signals: [{ target_id: "T2-X", sensed_week: 8, status: "verified" }, { target_id: "S9", sensed_week: 9 }],
    exposure_map: [{ upstream_id: "T2-X", supplier_id: "S1" }],
  },
};

/** One finished run: Kestrel (S1) stopped in weeks 10-15, agents on. */
async function project(patch: (t: Tables) => void = () => {}) {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const t = structuredClone(f.project_snapshot) as Tables;
  t.proposals ??= [];
  validatedProject(t);
  t.suppliers.find((s) => s.supplier_id === "S1")!.name = "Kestrel Microsystems";
  const sc = t.scenarios.find((s) => s.id === OUTAGE_SCEN)!;
  Object.assign(sc, { recovery_overrides: AGENTS, disruption_schedule: [
    { target: "supplier:S1", start_day: 70, duration_days: 42, magnitude_pct: 60 },
    { target: "node:plant", start_day: 210, duration_days: 14, magnitude_pct: 30 },
  ] });
  patch(t);
  return t;
}

async function ask(utterance: string, t: Tables, trace: unknown = { weeks: [], record_count: 0 }) {
  const rpcs = makeAgentRpcs(t, { graphHash: "graph-hash-1" });
  rpcs.current_policy_hash = () => "ph-run";
  rpcs.run_decision_trace = () => trace;
  const hit = matchSkill({ utterance, history: [] });
  assert(hit, `no skill claims "${utterance}"`);
  const ctx: ToolContext = {
    projectId: PROJECT, userId: "22222222-2222-4222-8222-222222222222", supabase: makeStubDb(t, rpcs) as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance },
  };
  Deno.env.set("AGENT_ENABLED_IDS", "experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  try {
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input: hit.input, opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    return { skill: hit.skill.id, outcome: turn.result.outcome, reply: turn.reply, parts: turn.result.parts };
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
  }
}

// ── "started two weeks earlier" ─────────────────────────────────────────────

Deno.test("a relative time is a move, never a duration", () => {
  const read = (u: string) => {
    const a = parseWhatIf(u);
    return a && [a.shift?.start ?? null, a.shift?.duration ?? null, a.startWeek, a.durationWeeks];
  };
  assertEquals(read(EARLIER), [-2, 0, null, null]);
  assertEquals(read("what if the outage at S1 begins 3 weeks later?"), [3, 0, null, null]);
  assertEquals(read("what if the disruption at S1 lasted two weeks longer?"), [0, 2, null, null]);
  assertEquals(read("what if the disruption at S1 ended a week sooner?"), [0, -1, null, null]);
  // A stated duration stays a duration, and a stated week a start.
  assertEquals(read("what if S1 is disrupted for 4 weeks from week 28?"), [null, null, 28, 4]);
  assertEquals(read("what if the outage at S1 started two weeks earlier and lasted 5 weeks?"), [-2, 0, null, 5]);
});

Deno.test("the paper's first question drafts the same run with only that disruption moved", async () => {
  const t = await project();
  const before = structuredClone(t.scenarios);
  const r = await ask(EARLIER, t);
  assertEquals([r.skill, r.outcome], ["whatif", "proposed"], r.reply);
  const spec = (t.proposals[0].payload as { new_scenario: { disruption_schedule: Row[]; recovery_overrides: typeof AGENTS }; policy_version_id: string });
  assertEquals(spec.new_scenario.disruption_schedule.map((e) => [e.target, e.start_day, e.duration_days, e.magnitude_pct]), [
    ["supplier:S1", 56, 42, 60],
    ["node:plant", 210, 14, 30],
  ]);
  assertEquals(spec.policy_version_id, VER);
  // The agents stay on; the warning of THIS disruption moves, another's does not.
  const c = spec.new_scenario.recovery_overrides.coordination;
  assertEquals([c.enabled, c.risk_signals.map((x) => x.sensed_week)], [true, [6, 9]]);
  assertStringIncludes(r.reply, `the same setup as run ${OUTAGE_RUN.slice(0, 8)}, where this disruption ran in weeks 10\u201315`);
  assertStringIncludes(r.reply, "their warning of it moves with it");
  assertEquals(t.scenarios, before, "an existing scenario was changed");
});

Deno.test("when the moved run is finished, it is measured against the run it was moved from", async () => {
  const t = await project((t) => {
    const sc = t.scenarios.find((s) => s.id === OUTAGE_SCEN)!;
    const run = t.simulation_runs.find((x) => x.id === OUTAGE_RUN)!;
    const moved = structuredClone(sc) as Row;
    const o = structuredClone(AGENTS);
    o.coordination.risk_signals[0].sensed_week = 6;
    Object.assign(moved, { id: "55555555-5555-4555-8555-5555555555aa", name: "moved", recovery_overrides: o, created_at: 200 });
    (moved.disruption_schedule as Row[])[0].start_day = 56;
    t.scenarios.push(moved);
    const id = "99999999-9999-4999-8999-9999999999aa";
    t.simulation_runs.push({ ...structuredClone(run), id, scenario_id: moved.id, scenario_hash: `scen-${moved.id}`, aggregate_kpis: { fill_rate: 0.8 }, created_at: 210 });
    t.run_replications = t.run_replications.filter((x) => x.run_id !== OUTAGE_RUN);
    for (const [i, [a, b]] of [[0.87, 0.80], [0.86, 0.79], [0.88, 0.82]].entries()) {
      t.run_replications.push({ run_id: OUTAGE_RUN, rep_index: i + 1, status: "done", kpis: { fill_rate: a } }, { run_id: id, rep_index: i + 1, status: "done", kpis: { fill_rate: b } });
    }
  });
  // The newest run is itself the moved copy; the original is still weeks 10-15.
  const r = await ask(EARLIER, t);
  assertEquals(r.outcome, "hit", r.reply);
  assertStringIncludes(r.reply, "fill_rate came out at 0.8 against 0.87 in the original run (weeks 10\u201315)");
  assertStringIncludes(r.reply, "the effect of the change alone");
  assert(!/no disruption/.test(r.reply), r.reply);
  assertEquals(t.proposals.length, 0);
});

Deno.test("a move with no run to move says so, and guesses nothing", async () => {
  const t = await project((t) => { t.simulation_runs = t.simulation_runs.filter((r) => r.id !== OUTAGE_RUN); });
  const r = await ask(EARLIER, t);
  assertEquals(r.outcome, "invalid");
  assertStringIncludes(r.reply, "no finished run of this project disrupts Kestrel Microsystems");
  assertEquals(t.proposals.length, 0);
});

// ── "why did financial control refuse ..." ──────────────────────────────────

const inspected = () => project((t) => {
  Object.assign(t.simulation_runs.find((r) => r.id === OUTAGE_RUN)!, { rep_count_target: 1, rep_count_done: 1 });
  t.materials = [{ project_id: PROJECT, material_id: "M-MCU", name: "Microcontroller" }];
});

Deno.test("the paper's second question is answered from the recorded messages", async () => {
  const t = await inspected();
  const r = await ask(REFUSED, t, TRACE);
  assertEquals([r.skill, r.outcome], ["refusal", "answered"], r.reply);
  assertStringIncludes(r.reply, "In week 24 Financial control refused");
  assertStringIncludes(r.reply, "for Microcontroller (M-MCU) [w24#18] to [w24#41]");
  assertStringIncludes(r.reply, `The recorded reason is "over budget"`);
  assertStringIncludes(r.reply, "in 3 rounds");
  const table = r.parts.find((p) => p.kind === "table")!.data as { rows: unknown[][] };
  const recorded = conversationRows(normalizeTrace(TRACE)).filter((x) => x.week === 24 && x.what === "reject: approval").map((x) => x.ref);
  assertEquals(table.rows.map((x) => x[0]), recorded);

  const quiet = await ask("why did financial control refuse anything in week 30?", t, TRACE);
  assertEquals(quiet.outcome, "none_that_week");
  assertStringIncludes(quiet.reply, "did not refuse anything in week 30. It refused requests in weeks 24 and 25.");
  assertEquals((await ask(REFUSED, t)).outcome, "no_messages");
});

Deno.test("a material is named only when the records leave one answer", () => {
  const rows = conversationRows(normalizeTrace(TRACE)).filter((r) => r.week === 24);
  const no = rows.filter((r) => r.what === "reject: approval");
  assertEquals(refusedMaterial(rows, no), "M-MCU");
  const other = { ...rows.find((r) => r.what === "cfp: spare_capacity")!, decision: { material: "M-PCB" } };
  assertEquals(refusedMaterial([...rows, other], no), null);
  assertEquals(refusedMaterial(rows, no.map((r) => ({ ...r, decision: { ...r.decision, action: "expedite_ship" } }))), null);
});

Deno.test("who claims what: refusals of agents only", () => {
  const skill = (u: string) => matchSkill({ utterance: u, history: [] })?.skill.id ?? null;
  assertEquals(skill("why did finance turn down the extra order?"), "refusal");
  assertEquals(skill("Why were the extra microcontrollers rejected in week 24?"), "refusal");
  assertEquals(skill("why did fill rate drop at week 24 in the last run?"), "explain");
  for (const u of ["why was my run rejected?", "why was the card refused in week 24?", "why did my upload get rejected?"]) {
    assert(skill(u) !== "refusal", u);
  }
});

// ── "what did the planning agents do?" (section 36) ─────────────────────────

Deno.test("what the agents did is told as steps, each with the message that says so", async () => {
  const t = await inspected();
  const r = await ask("What did the planning agents do?", t, TRACE);
  assertEquals([r.skill, r.outcome], ["agents", "answered"], r.reply);
  const all = conversationRows(normalizeTrace(TRACE));
  assertStringIncludes(r.reply, `exchanged ${all.filter((x) => x.kind === "message").length} messages`);
  const rows = (r.parts.find((p) => p.kind === "table")!.data as { rows: unknown[][] }).rows;
  for (const [week, , did, ref] of rows) {
    const src = all.find((x) => x.ref === ref);
    assert(src && src.week === week, `${did}: ${ref}`);
  }
  const refused = [...new Set(all.filter((x) => x.what === "reject: approval").map((x) => String(x.week)))];
  const no = rows.find((x) => String(x[2]).startsWith("Refused"));
  assert(no && refused.every((w) => String(no[2]).includes(w)) && String(no[2]).includes("over budget"), JSON.stringify(rows));

  const one = await ask("what did the agents do in week 24?", t, TRACE);
  assertStringIncludes(one.reply, "in week 24");
  for (const x of (one.parts[0].data as { rows: unknown[][] }).rows) assertEquals(x[0], 24);
  assertEquals((await ask("What did the planning agents do?", t)).outcome, "no_messages");
});

Deno.test("who claims what: a past act of the agents only", () => {
  const skill = (u: string) => matchSkill({ utterance: u, history: [] })?.skill.id ?? null;
  for (const u of ["How did the agents respond?", "what did our agents decide in week 30?", "How did the planning agents solve it?"]) assertEquals(skill(u), "agents", u);
  for (const u of ["what do the planning agents do?", "what if the agents had more budget?", "why did financial control refuse it?"]) assert(skill(u) !== "agents", u);
});

// ── "why did procurement order from Orrin?" (section 37) ────────────────────

const orrin = (patch: (t: Tables) => void = () => {}) => project((t) => {
  Object.assign(t.simulation_runs.find((r) => r.id === OUTAGE_RUN)!, { rep_count_target: 1, rep_count_done: 1 });
  const s = (supplier_id: string, name: string) => ({ project_id: PROJECT, supplier_id, name });
  t.materials = [{ project_id: PROJECT, material_id: "M-MCU", name: "Microcontroller" }];
  t.suppliers = [s("S-MCU", "Kestrel Microsystems"), s("S-MCU2", "Orrin Semiconductor"), s("S-PCB", "Lumora Circuit Works"), s("S-X", "Lumora Labs")];
  t.inbound_logistics = [["S-MCU", "M-MCU"], ["S-MCU2", "M-MCU"]].map(([supplier_id, material_id]) => ({ project_id: PROJECT, supplier_id, material_id }));
  patch(t);
});
const stepsOf = (r: { parts: Array<{ kind: string; data: unknown }> }) => (r.parts.find((p) => p.kind === "table")!.data as { rows: [number, string, string, string][] }).rows;
const WHY = "Why did procurement order from Orrin?";

Deno.test("why another supplier: at most four steps, each in the recorded messages", async () => {
  const t = await orrin();
  const r = await ask(WHY, t, TRACE);
  assertEquals([r.skill, r.outcome], ["order", "answered"], r.reply);
  assertStringIncludes(r.reply,
    "In week 22 procurement ordered 300 units of Microcontroller from Orrin Semiconductor because there was a disruption signal for " +
      "Kestrel Microsystems, the usual supplier, which had none to offer, and Orrin Semiconductor could deliver them.");
  assertStringIncludes(r.reply, "The supplier confirmed the order in week 23 [w23#");
  assertStringIncludes(r.reply, `This is run ${OUTAGE_RUN.slice(0, 8)}, one replication`);
  const steps = stepsOf(r), all = conversationRows(normalizeTrace(TRACE));
  assertEquals(steps.length, 4);
  for (const [week, , did, refs] of steps) for (const ref of refs.split(", ")) {
    const src = all.find((x) => x.ref === ref);
    assert(src && src.week === week, `${did}: ${ref}`);
  }
  assert(!/S-MCU/.test(r.reply + JSON.stringify(steps)), "an id is shown where a name is known");
  // The short name, the full name, the id and "another supplier" are one question.
  for (const u of ["Why did procurement order from Orrin Semiconductor?", "why did the planning agents choose S-MCU2?", "Why did procurement order from another supplier?"]) {
    assertEquals((await ask(u, t, TRACE)).reply, r.reply, u);
  }
});

Deno.test("why another supplier, in a week: less than needed, a refused cost, a week without an order", async () => {
  const t = await orrin();
  const some = await ask("Why did procurement order more microcontrollers from Orrin in week 23?", t, TRACE);
  assertStringIncludes(some.reply, "In week 23 procurement ordered 300 units");
  assertStringIncludes(some.reply, "which offered only 377 units, and Orrin");
  const no = await ask("why did procurement choose Orrin in week 24?", t, TRACE);
  // Week 24's own request was refused; the units confirmed that week were decided in week 23.
  assertStringIncludes(no.reply, "In week 23 procurement ordered");
  const none = await ask("why did procurement order from Orrin in week 15?", t, TRACE);
  assertEquals(none.outcome, "none_that_week");
  assertStringIncludes(none.reply, "In week 15 procurement did not order from Orrin Semiconductor.");
});

/** Week 30 of a run in which the usual supplier has already stopped. */
const stopped = (approval: Row) => {
  const rec = (node: string, act: string, receiver: string, subject: string, decision: Row, round = 1) =>
    ({ week: 30, policy: "coordinated_planning", catalog_ref: "P-X.2", node_kind: "agent", node, rationale: `msg_${act}`, inputs: { receiver, subject, round }, decision });
  const records = [
    rec("risk", "inform", "orchestrator", "assessment", { supplier: "S-MCU", status: "disrupted", remaining_weeks: 11 }, 0),
    rec("procurement", "cfp", "supplier:S-MCU2", "spare_capacity", { material: "M-MCU", units: 674.648 }),
    rec("supplier:S-MCU2", "propose", "procurement", "spare_capacity", { spare_units: 300 }),
    rec("procurement", "accept", "supplier:S-MCU2", "spare_capacity", { material: "M-MCU", units: 300 }),
    rec("finance", approval.reason ? "reject" : "accept", "orchestrator", "approval", approval),
  ];
  return { weeks: [{ week: 30, records }], record_count: records.length };
};

Deno.test("why another supplier when the usual one has stopped, and when the money was refused", async () => {
  const t = await orrin();
  const yes = await ask(WHY, t, stopped({ approved: 1, rejected: 0, spend: 202.39 }));
  assertStringIncludes(yes.reply, "because Kestrel Microsystems, the usual supplier, was disrupted and Orrin Semiconductor could deliver them.");
  assertEquals(stepsOf(yes).length, 3);
  const no = await ask(WHY, t, stopped({ action: "alt", material: 1, reason: "over budget" }));
  assertEquals(no.outcome, "refused");
  assertStringIncludes(no.reply, "procurement wanted to order 300 units");
  assertStringIncludes(no.reply, "Financial control refused the cost (over budget)");
  // Without the lane that says Kestrel sells this part, Kestrel is not named as the usual supplier.
  const blind = await ask(WHY, await orrin((x) => { x.inbound_logistics = []; }), stopped({ approved: 1 }));
  assert(!blind.reply.includes("Kestrel"), blind.reply);
});

Deno.test("why another supplier: nothing recorded, never asked, no such supplier, two that fit", async () => {
  const t = await orrin();
  const empty = await ask(WHY, t);
  assertEquals(empty.outcome, "no_messages");
  assertStringIncludes(empty.reply, "Run one replication with the full trace");
  const never = await ask("why did procurement order from Lumora Labs?", t, TRACE);
  assertEquals(never.outcome, "not_in_run");
  assertStringIncludes(never.reply, "did not ask Lumora Labs for extra units in this run");
  const unknown = await ask("why did procurement order from Acme?", t, TRACE);
  assertEquals(unknown.outcome, "unknown_supplier");
  assertStringIncludes(unknown.reply, `no supplier called "Acme"`);
  assertStringIncludes(unknown.reply, "Orrin Semiconductor");
  assertEquals((await ask("why did procurement order from Lumora?", t, TRACE)).outcome, "ambiguous");
});

Deno.test("who claims what: an order of the agents from a supplier only", () => {
  const skill = (u: string) => matchSkill({ utterance: u, history: [] })?.skill.id ?? null;
  for (const u of [WHY, "why did they switch to Orrin Semiconductor in week 22?", "Why did procurement ask Orrin instead of Kestrel?", "why did the agents buy 300 microcontrollers from Orrin during the last run?"]) assertEquals(skill(u), "order", u);
  for (const u of [
    "why did the agents choose this plan?", "why did procurement ask for more units?", "why did procurement ask financial control for money?",
    "why did financial control refuse the order from Orrin?", "why did fill rate drop?", "why did I order from Orrin?", "what if Orrin is disrupted for 4 weeks?",
  ]) assert(skill(u) !== "order", u);
});

Deno.test("the four questions of the demo, in one thread, each reach a fixed skill", () => {
  const history: Array<{ role: string; content: string }> = [];
  for (const [u, id] of [
    ["Describe my supply chain network.", "describe"],
    ["What if Kestrel is disrupted for 16 weeks from week 30, and what should we do? Include the planning agents.", "decide"],
    [WHY, "order"],
    ["I have €5,000 for resilience. Where should I invest?", "invest"],
  ]) {
    assertEquals(matchSkill({ utterance: u, history })?.skill.id, id, u);
    history.push({ role: "user", content: u }, { role: "assistant", content: "An answer." });
  }
});

Deno.test("mirror: the agents' names are the Control Tower's", async () => {
  const src = await Deno.readTextFile(new URL("src/lib/sim/towerAgents.ts", REPO));
  const body = /TOWER_NAMES: Record<string, string> = \{([\s\S]*?)\n\};/.exec(src);
  assert(body, "TOWER_NAMES is no longer a literal");
  assertEquals(Object.fromEntries([...body[1].matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]])), TOWER_NAMES);
});
