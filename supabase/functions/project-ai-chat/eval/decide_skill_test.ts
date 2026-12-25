// Suite DF - the decide skill, end to end on the stub project
// (ai-agents.md section 30.3 items 1-3, section 30.5 DF table, section 30.6).
//
// One risk question, one procedure: the impact against the baseline, the
// response strategies on the same model, one action recommended by the
// stated rule. Everything here runs the real handlers over harness/
// decision_fixture.ts - the validated cl-01 project, whose outage of S1
// (week 4, 6 weeks) already has a finished reference run - so a number in a
// reply can be traced to a stub row, and a card to the proposals table.
//
// What the suite holds, and what breaks it:
//   - WHO answers: decide claims the question that asks for the impact AND a
//     response; a plain what-if and a plain mitigation ask stay where they were.
//   - WHAT is spent: a full hit files no card, starts no run and calls no
//     provider; a miss files exactly ONE card, and only for the arms no
//     finished run answers.
//   - WHAT decides: the rule, on the KPI the question asked about - never the
//     persona, which only supplies a default when the question names none.

import { isShortAnswer } from "../../_shared/shortAnswer.ts";
import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import {
  ask,
  BACKUP,
  DECIDE_ASK,
  decisionHarness,
  DESIGNER,
  EXPEDITE,
  fills,
  type Harness,
  OUTAGE,
  PB_BAK,
  PB_EXP,
  PROJECT,
  REFERENCE_FILLS,
  runId,
  seedArm,
  type Tables,
  USER,
  withEnv,
} from "./harness/decision_fixture.ts";
import { MODEL, OUTAGE_RUN } from "./harness/model_fixture.ts";
import { applyExperimentSpec } from "../../agent-apply/experimentSpecApply.ts";
import { makeRequestBudget } from "../budgets.ts";
import { parseSkillNote, resumeInput, runSkillTurn } from "../skills/runner.ts";
import { matchSkill, SKILLS } from "../skills/index.ts";
import { mitigationSkill } from "../skills/mitigation.ts";
import { BASELINE_LABEL, decideSkill, REFERENCE_LABEL } from "../skills/decision.ts";
import { briefPart } from "../skills/brief.ts";
import { fmt, intervalText, mean, pairedDelta } from "../skills/common.ts";
import { personaLens, SERVER_AGENTS } from "../agents.ts";
import { kpiHeading, kpiLabel } from "../skills/vocabulary.ts";
import { answerDoIt, nextStepSkill } from "../skills/nextStep.ts"; // WP D.4
import { resolveRoutedUtterance } from "../router.ts"; // WP D.4
import { briefViolations, type DecisionBriefData, isDecisionBrief } from "../../_shared/decisionBrief.ts";

const ENV = { ...DESIGNER, CHAT_STORE_ENABLED: "true", PLAN_TOOL_ENABLED: "true" };

/** The owner's sentence as the skill publishes it (section 30.5 DF-01). */
const OWNER_SENTENCE = "what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do?";
/** Both strategies finished: Expedite helps more and costs more. */
const bothArms = (t: Tables) => {
  seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10));
  seedArm(t, "12", BACKUP, fills(0.045, 0.04, 0.045));
};
const WHAT_IF_HISTORY = [
  { role: "user", content: "what if S1 is down for 6 weeks from week 4?" },
  { role: "assistant", content: "A completed run already answers this." },
];

type Turn = Awaited<ReturnType<typeof ask>>["turn"];
function briefOf(turn: Turn): DecisionBriefData {
  const part = turn.parts.find((p) => p.kind === "brief");
  assert(part, `the turn carries no brief (parts: ${turn.parts.map((p) => p.kind).join(", ") || "none"})`);
  return part.data as DecisionBriefData;
}
// deno-lint-ignore no-explicit-any
const cardOf = (h: Harness, i = 0) => (h.tables.proposals[i] as any).payload as Record<string, any>;
const armOf = (b: DecisionBriefData, label: string) => {
  const a = b.arms.find((x) => x.label === label);
  assert(a, `the brief has no arm "${label}"`);
  return a;
};

/** Count every outbound request for the length of `fn`: a decision answer
 * over finished runs is arithmetic on stored rows, and a provider call in
 * it would be a model's opinion on a number (section 30.9). */
async function countingFetch<T>(fn: () => Promise<T>): Promise<{ value: T; calls: number }> {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (() => {
    calls++;
    return Promise.reject(new Error("no network in this test"));
  }) as typeof fetch;
  try {
    return { value: await fn(), calls };
  } finally {
    globalThis.fetch = real;
  }
}

// ── who answers ─────────────────────────────────────────────────────────────

Deno.test("DF recognise: the owner's sentence is claimed by decide, under every persona", () => withEnv(ENV, async () => {
  assertEquals(decideSkill.example, OWNER_SENTENCE, "the published example IS the owner's sentence");
  for (const personaId of [null, ...Object.keys(SERVER_AGENTS)]) {
    const h = await decisionHarness();
    const { skill, turn } = await ask(h, OWNER_SENTENCE, { personaId });
    assertEquals(skill, "decide", `persona ${personaId}`);
    // No run of a week-22 outage exists: every persona gets the same ONE card.
    assertEquals(turn.result.outcome, "proposed", `persona ${personaId}`);
    assertEquals(h.tables.proposals.length, 1, `persona ${personaId}`);
  }
}));

Deno.test("DF recognise: impact AND response is decide; a plain what-if and a plain mitigation ask stay where they were", () => {
  const cases: Array<[string, string | null, Array<{ role: string; content: string }>?]> = [
    [OWNER_SENTENCE, "decide"],
    [personaLens("risk-analyst").openers[0], "decide"],
    ["what happens if S1 is down for 4 weeks from week 22, and how do we mitigate it?", "decide"],
    // The impact alone.
    ["what if S1 is down in weeks 22-25?", "whatif"],
    ["what happens to fill rate if S1 is down 4 weeks from week 22?", "whatif"],
    // The response alone: the same procedure, reached through mitigation.
    ["how do I mitigate an S1 outage in weeks 22-25?", "mitigation"],
    ["what should we do about a 4 week S1 outage from week 22", "mitigation"],
    // A follow-up to the disruption the conversation is about.
    ["What should we do?", "decide", WHAT_IF_HISTORY],
    ["and what do you recommend?", "decide", WHAT_IF_HISTORY],
    ["What should we do about it?", "mitigation", WHAT_IF_HISTORY],
  ];
  for (const [utterance, want, history] of cases) {
    assertEquals(matchSkill({ utterance, history: history ?? [] })?.skill.id ?? null, want, utterance);
  }
});

Deno.test("DF recognise: a decision word alone never pulls an unrelated ask into a study", () => {
  // No disruption anywhere in the conversation.
  for (const u of ["What should we do?", "what do you recommend?", "what would you recommend for reorder points?"]) {
    const by = matchSkill({ utterance: u, history: [] })?.skill;
    assert(by?.id !== "decide" && by?.id !== "mitigation", `"${u}" is claimed by ${by?.id}`);
  }
  // A disruption earlier in the conversation, and a question about something else.
  for (const u of ["what do you recommend for safety stock?", "what should we do to reduce inventory holding cost?"]) {
    const by = matchSkill({ utterance: u, history: WHAT_IF_HISTORY })?.skill;
    assert(by?.id !== "decide", `"${u}" is claimed by decide`);
  }
});

Deno.test("DF recognise: decide stands before mitigation - a sentence both would claim is answered end to end", () => {
  const both = "what happens if S1 is down for 4 weeks from week 22, and how do we mitigate it?";
  const input = { utterance: both, history: [] };
  assert(decideSkill.recognize(input) !== null, "decide does not recognise it");
  assert(mitigationSkill.recognize(input) !== null, "mitigation does not recognise it - the sentence no longer tests precedence");
  assertEquals(matchSkill(input)?.skill.id, "decide");
  const order = SKILLS.map((s) => s.id);
  assert(order.indexOf("decide") < order.indexOf("mitigation"), "decide is listed after mitigation");
  assert(order.indexOf("decide") < order.indexOf("whatif"), "decide is listed after what-if");
});

// ── a full hit: nothing is spent ────────────────────────────────────────────

Deno.test("DF hit: every arm finished - the answer, with zero cards, zero new runs and zero provider calls", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const runsBefore = h.tables.simulation_runs.length;
  const { value: { skill, turn }, calls } = await countingFetch(() => ask(h, DECIDE_ASK));
  assertEquals([skill, turn.result.outcome], ["decide", "answered"]);
  assertEquals(h.tables.proposals.length, 0, "a card was filed although every arm has a finished run");
  assertEquals(h.tables.simulation_runs.length, runsBefore, "a run was started");
  assertEquals(calls, 0, "the answer made an outbound call");
  assertEquals(turn.result.interpretation ?? null, null, "the decision asks a model for prose");

  // The message is the brief, and only the brief (section 30.6).
  assertEquals(turn.parts.map((p) => p.kind), ["brief", "short"]);
  const b = briefOf(turn);
  assertEquals(briefViolations(b), []);
  assertEquals([b.skill, b.outcome, b.headline], ["decide", "recommend", "Recommend: Activate Backup Supplier"]);
  // Baseline, the disruption with no response, then the strategies - recommended first.
  assertEquals(b.arms.map((a) => [a.label, a.role, a.recommended]), [
    [BASELINE_LABEL, "baseline", false],
    [REFERENCE_LABEL, "reference", false],
    ["Activate Backup Supplier", "strategy", true],
    ["Expedite Shipments", "strategy", false],
  ]);
  // The cheaper strategy that measurably helps - not the more effective one.
  assert(armOf(b, "Expedite Shipments").delta!.mean > armOf(b, "Activate Backup Supplier").delta!.mean);
  assertEquals(armOf(b, "Expedite Shipments").verdict, "helps");
  assertEquals(b.trust, { mode: "model", text: 'follows Validated Model "Q4 baseline"', model_name: "Q4 baseline", replications: 3, deviations: [] });
  assertEquals(b.interpretation, null);
  // The reply says the same thing in words, rule included.
  assertStringIncludes(turn.reply, "Recommend: **Activate Backup Supplier**");
  assertStringIncludes(turn.reply, "Rule applied:");
  assertStringIncludes(turn.reply, b.rule);
  assertStringIncludes(turn.reply, 'Every arm follows Validated Model "Q4 baseline"');
  // The primary next step opens the recommended run; nothing is applied.
  assertEquals(b.next_steps.filter((s) => s.primary).map((s) => s.href), [`/simulation-lab?run=${runId("12")}`]);
  assert(!b.next_steps.some((s) => /apply|approve/i.test(s.label)), "a next step applies something");
}));

Deno.test("DF hit: every number in the reply and the brief is a stub row's, or arithmetic on stub rows", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const { turn } = await ask(h, DECIDE_ASK);
  const b = briefOf(turn);
  const repsOf = (id: string) =>
    new Map(h.tables.run_replications.filter((r) => String(r.run_id) === id)
      .map((r) => [Number(r.rep_index), Number((r.kpis as Record<string, number>).fill_rate)]));
  const costs: Record<string, number> = { "Expedite Shipments": EXPEDITE.cost_cap, "Activate Backup Supplier": BACKUP.cost_cap };
  const reference = repsOf(runId("01"));
  const baseline = repsOf(runId("00"));
  assertEquals([...reference.values()], REFERENCE_FILLS);

  const allowed = new Set<string>();
  for (const a of b.arms) {
    assert(a.value?.run_id, `${a.label}: the value names no run`);
    const own = repsOf(a.value!.run_id!);
    assert(own.size > 0, `${a.label}: run ${a.value!.run_id} has no replication rows`);
    // The arm's value IS the mean of its run's replications, printed by the one formatter.
    assertEquals(a.value!.raw, mean([...own.values()]), a.label);
    assertEquals(a.value!.text, fmt(a.value!.raw), a.label);
    allowed.add(a.value!.text);
    if (a.role === "baseline") continue;
    // The difference IS the paired difference: the disruption against the
    // baseline, each strategy against the disruption with no response.
    const d = pairedDelta(own, a.role === "reference" ? baseline : reference)!;
    assertEquals([a.delta!.mean, a.delta!.ci, a.delta!.n], [d.mean, d.ci, d.n], a.label);
    // The one interval rule (WP D.4): both halves at one precision.
    assertEquals(a.delta!.text, intervalText(d), a.label);
    const [dm, dci] = intervalText(d).split(" ± ");
    allowed.add(dm).add(dci);
    if (a.role === "strategy") {
      assertEquals(a.stated_cost!.raw, costs[a.label], a.label);
      assertEquals(a.stated_cost!.text, fmt(costs[a.label]), a.label);
      allowed.add(a.stated_cost!.text);
    }
  }
  for (const f of b.figures) assert(allowed.has(f.text), `figure "${f.label}" shows ${f.text}, which no arm carries`);

  // The reply: every number in it is one of those, or a count the question
  // and the protocol state (weeks 4-9, 6 weeks, 3 replications, 2 playbooks,
  // 95% intervals), or the head of a run id.
  const structural = new Set(["4", "9", "6", "3", "2", "95", runId("00").slice(0, 8)]);
  // (Names that carry a digit - "S1", "Q4 baseline" - are not figures.)
  const numbers = turn.reply.replace(/[–—]/g, " ").replace(/\b[A-Za-z]+\d+\b/g, " ").match(/[+-]?\d[\d,]*(?:\.\d+)?/g) ?? [];
  assert(numbers.length > 8, "the reply states no figures");
  for (const n of numbers) {
    assert(allowed.has(n) || allowed.has(n.replace(/^\+/, "")) || structural.has(n), `the reply prints ${n}, which is in no stub row`);
  }
}));

Deno.test("DF hit: Ask mode still answers from finished runs - reading needs no permission to draft", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const { turn } = await ask(h, DECIDE_ASK, { canDraft: false });
  assertEquals([turn.result.outcome, briefOf(turn).outcome, h.tables.proposals.length], ["answered", "recommend", 0]);
}));

Deno.test("DF hit: a follow-up 'What should we do?' answers about the disruption the conversation is on", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const { skill, turn } = await ask(h, "What should we do?", { history: WHAT_IF_HISTORY });
  assertEquals([skill, turn.result.outcome], ["decide", "answered"]);
  const b = briefOf(turn);
  assertStringIncludes(b.question.disruption, "weeks 4–9");
  assertEquals(b.headline, "Recommend: Activate Backup Supplier");
}));

// ── a miss: ONE card, and only for what no finished run answers ─────────────

Deno.test("DF miss: ONE study card - the reference and every strategy, all following the model; the finished baseline is reused", () => withEnv(ENV, async () => {
  const h = await decisionHarness();
  const runsBefore = h.tables.simulation_runs.length;
  const { skill, turn } = await ask(h, OWNER_SENTENCE, { personaId: "risk-analyst" });
  assertEquals([skill, turn.result.outcome], ["decide", "proposed"]);
  assertEquals(h.tables.proposals.length, 1, "the study is ONE card");
  assertEquals(h.tables.simulation_runs.length, runsBefore, "a run started without an approval");
  const card = cardOf(h);
  assertEquals(card.experiment_type, "comparison");
  // The model's baseline run exists, so the baseline is not run again.
  assertEquals(card.arms.map((a: { label: string }) => a.label), [REFERENCE_LABEL, "Expedite Shipments", "Activate Backup Supplier"]);
  // Every arm is the SAME disruption; only the response differs.
  const schedule = [{ target: "supplier:S1", target_type: "node", start_day: 154, duration_days: 28, magnitude_pct: 100 }];
  for (const a of card.arms) assertEquals(a.disruption_schedule, schedule, a.label);
  assertEquals(card.arms.map((a: { recovery_overrides: unknown }) => a.recovery_overrides), [{}, EXPEDITE, BACKUP]);
  assertEquals(card.arms.map((a: { recovery_playbook_id?: string }) => a.recovery_playbook_id ?? null), [null, PB_EXP, PB_BAK]);
  // Every arm follows the Validated Model: its id, its replications, not exploratory.
  assertEquals([card.validated_model_id, card.replications, card.run_mode ?? null], [MODEL, 3, null]);
  assertStringIncludes(turn.reply, "ONE study card");
  assertStringIncludes(turn.reply, "Nothing runs until you approve it");
  assertStringIncludes(turn.reply, `Already finished and reused, not run again: ${BASELINE_LABEL}`);
  assertStringIncludes(turn.reply, 'Every arm follows Validated Model "Q4 baseline"');
  // The plan names what was found, what waits for approval, and what follows.
  // deno-lint-ignore no-explicit-any
  const steps = (h.tables.chat_plans[0] as any).steps as Array<{ id: string; label: string; status: string; note?: string }>;
  assertEquals(steps.map((s) => [s.id, s.label, s.status]), [
    ["check", "Look for a finished run of each arm — 1 of 4 found", "done"],
    ["run", 'Run 3 arms on Validated Model "Q4 baseline" — once you approve', "awaiting_approval"],
    ["answer", "Compare the strategies and recommend", "pending"],
  ]);
  // The answer step resumes THIS skill on THIS question after the approval.
  assertStringIncludes(steps[2].note ?? "", `skill:decide|${OWNER_SENTENCE}`);
}));

Deno.test("DF guardrails (guardrails-F2): 'current policies' or 'latest data' in a FRESH question follows the model in force", () => withEnv(ENV, async () => {
  // Those words answer the drift question ("run with the current data"); a
  // model the project still matches has no drift to answer, so a question
  // that mentions them is not an explicit request for an exploratory run.
  for (const u of [`given our current policies, ${OWNER_SENTENCE}`, `using the latest data, ${OWNER_SENTENCE}`]) {
    const h = await decisionHarness();
    const { skill, turn } = await ask(h, u, { personaId: "risk-analyst" });
    assertEquals([skill, turn.result.outcome], ["decide", "proposed"], u);
    const card = cardOf(h);
    assertEquals([card.validated_model_id, card.run_mode ?? null], [MODEL, null], u);
    assert(!/you asked for an exploratory run/.test(turn.reply), turn.reply);
  }
  // An explicit request still makes it exploratory.
  const h = await decisionHarness();
  await ask(h, `${OWNER_SENTENCE} Run it anyway as exploratory.`, { personaId: "risk-analyst" });
  assertEquals(cardOf(h).run_mode, "exploratory");
}));

Deno.test("DF playbooks (guardrails-F3): a project playbook named like a system playbook is one strategy, not a refused card", () => withEnv(ENV, async () => {
  const sameName = (t: Tables) => {
    t.recovery_playbooks.push({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa77", project_id: null, is_system: true, name: "Expedite Shipments", config: { responses: ["mode_shift"], cost_cap: 50000, recovery_target_days: 10 } });
  };
  const h = await decisionHarness({ patch: sameName });
  const { turn } = await ask(h, OWNER_SENTENCE, { personaId: "risk-analyst" });
  assertEquals(turn.result.outcome, "proposed", turn.reply);
  const card = cardOf(h);
  assertEquals(card.arms.map((a: { label: string }) => a.label), [REFERENCE_LABEL, "Expedite Shipments", "Activate Backup Supplier"]);
  // The project's own row wins over the system row it shadows.
  assertEquals(card.arms[1].recovery_playbook_id, PB_EXP);

  // Two project rows saved under the same default name ("... (copy)").
  const copies = (t: Tables) => {
    for (const [i, days] of [[1, 9], [2, 8]] as const) {
      t.recovery_playbooks.push({ id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa8${i}`, project_id: t.recovery_playbooks[0].project_id, is_system: false, name: "Expedite Shipments (copy)", config: { ...EXPEDITE, recovery_target_days: days } });
    }
  };
  const h2 = await decisionHarness({ patch: copies });
  const t2 = (await ask(h2, OWNER_SENTENCE, { personaId: "risk-analyst" })).turn;
  assertEquals(t2.result.outcome, "proposed", t2.reply);
  const labels = cardOf(h2).arms.map((a: { label: string }) => a.label.toLowerCase());
  assertEquals(new Set(labels).size, labels.length, `duplicate labels: ${labels.join(", ")}`);
}));

Deno.test("DF miss (guardrails-F5): asked again before the approval, the SAME card is said to be waiting - never 'drafted' twice, never posted twice", () => withEnv(ENV, async () => {
  const h = await decisionHarness();
  await ask(h, OWNER_SENTENCE, { personaId: "risk-analyst" });
  // "go ahead" typed instead of pressing Approve re-routes to the question.
  const { turn } = await ask(h, OWNER_SENTENCE, { personaId: "risk-analyst" });
  assertEquals(h.tables.proposals.length, 1, "the card converged");
  assert(!/drafted ONE/.test(turn.reply), turn.reply);
  assertStringIncludes(turn.reply, "already waiting for your approval");
  assertStringIncludes(turn.reply, "press Approve on the card");
  assertEquals(turn.parts.filter((p) => p.kind === "proposal").length, 0, "the card was posted again");
}));

Deno.test("DF cache (tests-T-1): a finished run dispatched as EXPLORATORY is no model arm, whatever model id dispatch stamped on it", () => withEnv(ENV, async () => {
  // Rehearsal 980 (R980-F1): dispatch can stamp the model in force on an
  // exploratory run. The study reuses only runs that FOLLOWED the model, so
  // both strategy arms still need runs - a card, never a brief from them.
  const stamped = (t: Tables) => {
    bothArms(t);
    for (const r of t.simulation_runs.slice(-2)) Object.assign(r, { model_validation_id: MODEL, exploratory: true });
  };
  const h = await decisionHarness({ patch: stamped });
  const { turn } = await ask(h, DECIDE_ASK, { personaId: "risk-analyst" });
  assertEquals(turn.result.outcome, "proposed", turn.reply);
  assertEquals(cardOf(h).arms.map((a: { label: string }) => a.label), ["Expedite Shipments", "Activate Backup Supplier"]);
  assertEquals(turn.parts.filter((p) => p.kind === "brief").length, 0);
}));

Deno.test("DF cache (tests-T-1): the what-if path does not answer from a stamped exploratory run as the model's result either", () => withEnv(ENV, async () => {
  const plain = await ask(await decisionHarness(), `what if ${OUTAGE}?`, { personaId: "risk-analyst" });
  assertEquals(plain.turn.result.outcome, "hit", "the control: the model's own outage run answers");
  const stamped = (t: Tables) => {
    Object.assign(t.simulation_runs.find((r) => String(r.id) === OUTAGE_RUN)!, { exploratory: true });
  };
  const { turn } = await ask(await decisionHarness({ patch: stamped }), `what if ${OUTAGE}?`, { personaId: "risk-analyst" });
  assert(turn.result.outcome !== "hit", `answered from an exploratory run: ${turn.reply}`);
}));

Deno.test("DF miss: the baseline arm is on the card when no finished baseline answers - and only then", () => withEnv(ENV, async () => {
  // An exploratory study reads the project's current data: no exploratory
  // baseline run exists, so the impact needs one.
  const h = await decisionHarness();
  const { turn } = await ask(h, `${DECIDE_ASK} run it as exploratory`);
  assertEquals(turn.result.outcome, "proposed");
  assertEquals(h.tables.proposals.length, 1);
  const card = cardOf(h);
  assertEquals(card.arms.map((a: { label: string }) => a.label), [BASELINE_LABEL, REFERENCE_LABEL, "Expedite Shipments", "Activate Backup Supplier"]);
  // The baseline is the model with NO disruption and no response.
  assertEquals([card.arms[0].disruption_schedule, card.arms[0].recovery_overrides], [[], {}]);
  assertEquals([card.run_mode, card.validated_model_id ?? null], ["exploratory", null]);
  assertStringIncludes(turn.reply, "EXPLORATORY");

  // A plain mitigation ask compares responses; it does not buy a baseline.
  const m = await decisionHarness();
  const mit = await ask(m, `how do I mitigate it if ${OUTAGE}? run it as exploratory`);
  assertEquals([mit.skill, mit.turn.result.outcome], ["mitigation", "proposed"]);
  assertEquals(cardOf(m).arms.map((a: { label: string }) => a.label), [REFERENCE_LABEL, "Expedite Shipments", "Activate Backup Supplier"]);
}));

Deno.test("DF miss: Ask mode files nothing and says where the study can be run", () => withEnv(ENV, async () => {
  const h = await decisionHarness();
  const { turn } = await ask(h, DECIDE_ASK, { canDraft: false });
  assertEquals([turn.result.outcome, h.tables.proposals.length], ["not_proposed", 0]);
  assertStringIncludes(turn.reply, "this thread is in Ask mode");
  assertStringIncludes(turn.reply, "Simulation Lab");
}));

Deno.test("DF partial: only the missing arms are on the card, and the reply names the arms it reuses", () => withEnv(ENV, async () => {
  // Two strategies missing: a comparison card of those two, no reference, no baseline.
  const two = await decisionHarness();
  const a = await ask(two, DECIDE_ASK);
  assertEquals([a.turn.result.outcome, two.tables.proposals.length], ["proposed", 1]);
  assertEquals(cardOf(two).arms.map((x: { label: string }) => x.label), ["Expedite Shipments", "Activate Backup Supplier"]);
  assertStringIncludes(a.turn.reply, `Already finished and reused, not run again: ${BASELINE_LABEL}, ${REFERENCE_LABEL}.`);

  // One strategy missing: a card can carry one run, and that is all it carries.
  const one = await decisionHarness({ patch: (t) => seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10)) });
  const b = await ask(one, DECIDE_ASK);
  assertEquals([b.turn.result.outcome, one.tables.proposals.length], ["proposed", 1]);
  const card = cardOf(one);
  assert(card.experiment_type !== "comparison" && card.arms === undefined, "one missing arm was filed as a comparison");
  assertStringIncludes(card.new_scenario.name, "· Activate Backup Supplier");
  assertEquals(card.new_scenario.recovery_overrides, BACKUP);
  assertEquals(card.new_scenario.disruption_schedule, [{ target: "supplier:S1", target_type: "node", start_day: 28, duration_days: 42, magnitude_pct: 100 }]);
  assertEquals([card.validated_model_id, card.replications], [MODEL, 3]);
  assertStringIncludes(b.turn.reply, "ONE run card");
  assertStringIncludes(b.turn.reply, `Already finished and reused, not run again: ${BASELINE_LABEL}, ${REFERENCE_LABEL}, Expedite Shipments.`);
}));

// ── the whole loop: ask, approve, answer ────────────────────────────────────

Deno.test("DF loop: the approved card's runs ARE the arms - the resumed answer recommends, and files nothing more", () => withEnv(ENV, async () => {
  const h = await decisionHarness();
  const first = await ask(h, OWNER_SENTENCE, { personaId: "risk-analyst" });
  assertEquals(first.turn.result.outcome, "proposed");
  // deno-lint-ignore no-explicit-any
  const plan = h.tables.chat_plans[0] as any;
  const ref = parseSkillNote(String(plan.steps[2].note))!;
  assertEquals([ref.skillId, ref.utterance], ["decide", OWNER_SENTENCE]);

  // The user approves: agent-apply creates one scenario and one run per arm.
  const proposal = h.tables.proposals[0];
  const before = new Set(h.tables.simulation_runs.map((r) => String(r.id)));
  const applied = await applyExperimentSpec(h.db, { upstash: () => Promise.resolve("ok") }, {
    projectId: PROJECT, payload: proposal.payload as Record<string, unknown>,
    grounding: proposal.grounding as Record<string, unknown>, userId: USER,
  });
  assertEquals(applied.arms!.length, 3);
  proposal.status = "applied";
  // The worker finishes them: the disruption costs 0.10 of fill rate, Expedite
  // wins back 0.09 of it and Backup 0.04.
  const byArm: Record<string, number[]> = {
    [REFERENCE_LABEL]: fills(0, 0, 0),
    "Expedite Shipments": fills(0.08, 0.09, 0.10),
    "Activate Backup Supplier": fills(0.045, 0.04, 0.045),
  };
  const created = h.tables.simulation_runs.filter((r) => !before.has(String(r.id)));
  assertEquals(created.length, 3);
  for (const run of created) {
    const scenario = h.tables.scenarios.find((x) => String(x.id) === String(run.scenario_id))!;
    const label = Object.keys(byArm).find((l) => String(scenario.name).endsWith(`\u00b7 ${l}`));
    assert(label, `the run's scenario "${scenario.name}" is no arm of the card`);
    Object.assign(run, { status: "done", rep_count_done: 3, rep_count_target: 3, aggregate_kpis: { fill_rate: mean(byArm[label]) } });
    byArm[label].forEach((f, i) => h.tables.run_replications.push({ run_id: run.id, rep_index: i + 1, status: "done", kpis: { fill_rate: f } }));
  }

  // The resume has no conversation - only what the plan stored - and may not draft.
  const input = resumeInput(ref);
  const match = decideSkill.recognize(input);
  assert(match, "the decide skill does not recognise its own stored question");
  const { value: resumed, calls } = await countingFetch(() => runSkillTurn({
    skill: decideSkill, match, input,
    opts: { canDraft: false, enabledAgents: ["experiment-designer"], personaId: "risk-analyst" },
    ctx: h.ctx, modelId: "gpt-5", personaId: "risk-analyst", budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT, resuming: true,
  }));
  assertEquals(resumed.result.outcome, "answered", resumed.reply);
  assertEquals([h.tables.proposals.length, calls], [1, 0], "the answer filed another card or called a provider");
  const b = briefOf(resumed);
  assertEquals(briefViolations(b), []);
  assertEquals([b.outcome, b.headline, b.persona?.id], ["recommend", "Recommend: Activate Backup Supplier", "risk-analyst"]);
  assertStringIncludes(b.question.disruption, "weeks 22\u201325");
  // Every arm of the answer is one of the runs the approval started, beside
  // the model's own baseline run.
  const mine = new Set(created.map((r) => String(r.id)));
  for (const a of b.arms) {
    if (a.role === "baseline") assertEquals(a.value!.run_id, runId("00"));
    else assert(mine.has(String(a.value!.run_id)), `${a.label} reads run ${a.value!.run_id}, which the approval did not start`);
  }
  // WP D.4: a zero half-width prints at its neighbours' precision.
  assertEquals(armOf(b, REFERENCE_LABEL).delta!.text, "-0.1000 \u00b1 0.0000");
}));

Deno.test("DF loop: the one-arm card, approved, completes the study - the same question is then answered", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: (t) => seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10)) });
  assertEquals((await ask(h, DECIDE_ASK)).turn.result.outcome, "proposed");
  const proposal = h.tables.proposals[0];
  const before = new Set(h.tables.simulation_runs.map((r) => String(r.id)));
  await applyExperimentSpec(h.db, { upstash: () => Promise.resolve("ok") }, {
    projectId: PROJECT, payload: proposal.payload as Record<string, unknown>,
    grounding: proposal.grounding as Record<string, unknown>, userId: USER,
  });
  proposal.status = "applied";
  const created = h.tables.simulation_runs.filter((r) => !before.has(String(r.id)));
  assertEquals(created.length, 1, "one missing arm is one run");
  // The scenario the approval created carries the playbook's response.
  const scenario = h.tables.scenarios.find((x) => String(x.id) === String(created[0].scenario_id))!;
  assertEquals(scenario.recovery_overrides, BACKUP);
  const values = fills(0.045, 0.04, 0.045);
  Object.assign(created[0], { status: "done", rep_count_done: 3, rep_count_target: 3, aggregate_kpis: { fill_rate: mean(values) } });
  values.forEach((f, i) => h.tables.run_replications.push({ run_id: created[0].id, rep_index: i + 1, status: "done", kpis: { fill_rate: f } }));

  const { turn } = await ask(h, DECIDE_ASK);
  assertEquals([turn.result.outcome, h.tables.proposals.length], ["answered", 1]);
  const b = briefOf(turn);
  assertEquals(b.headline, "Recommend: Activate Backup Supplier");
  assertEquals(armOf(b, "Activate Backup Supplier").value!.run_id, String(created[0].id));
}));

// ── the KPI and the target are the question's ───────────────────────────────

/** Both strategies finished, with peak backlog beside fill rate. On fill
 * rate both help; on peak backlog (lower is better) only Expedite does. */
const withBacklog = (t: Tables) => {
  seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10).map((f, i) => ({ fill_rate: f, max_backlog: 200 + 10 * i })));
  seedArm(t, "12", BACKUP, fills(0.045, 0.04, 0.045).map((f, i) => ({ fill_rate: f, max_backlog: 500 + 10 * i })));
  for (const r of t.run_replications) {
    const k = r.kpis as Record<string, number>;
    if (String(r.run_id) === runId("01")) k.max_backlog = 400 + 6 * Number(r.rep_index);
    if (String(r.run_id) === runId("00")) k.max_backlog = 98 + Number(r.rep_index);
  }
};

Deno.test("DF kpi: the KPI the question asks about is the KPI the rule runs on", () => withEnv(ENV, async () => {
  const onFill = briefOf((await ask(await decisionHarness({ patch: withBacklog }), DECIDE_ASK)).turn);
  assertEquals([onFill.question.kpi.key, onFill.headline], ["fill_rate", "Recommend: Activate Backup Supplier"]);

  const h = await decisionHarness({ patch: withBacklog });
  const { turn } = await ask(h, `what happens to peak backlog if ${OUTAGE}, and what should we do?`);
  const b = briefOf(turn);
  assertEquals(b.question.kpi, { key: "max_backlog", label: "peak backlog", lower_is_better: true });
  // Lower is better: Backup RAISES peak backlog, so the cheaper arm is out.
  assertEquals(armOf(b, "Activate Backup Supplier").verdict, "worsens");
  assertEquals([b.outcome, b.headline], ["recommend", "Recommend: Expedite Shipments"]);
  assertStringIncludes(turn.reply, "peak backlog");
  assertStringIncludes(turn.reply, "Activate Backup Supplier measurably worsens peak backlog");
  // The impact is stated on that KPI too.
  assertEquals(armOf(b, REFERENCE_LABEL).value!.raw, mean([406, 412, 418]));
}));

Deno.test("DF kpi: a KPI the runs do not carry is not invented - the substitution is said", () => withEnv(ENV, async () => {
  const { turn } = await ask(await decisionHarness({ patch: bothArms }), `what happens to lost sales if ${OUTAGE}, and what should we do?`);
  const b = briefOf(turn);
  assertEquals(b.question.kpi.key, "fill_rate");
  assertStringIncludes(turn.reply, "These runs do not report lost sales, so fill rate is used instead");
  assert(b.assumptions.some((a) => a.includes("do not report lost sales")), "the brief does not carry the substitution");
}));

Deno.test("DF target: a stated target changes the rule - the cheapest that helps AND meets it", () => withEnv(ENV, async () => {
  const none = briefOf((await ask(await decisionHarness({ patch: bothArms }), DECIDE_ASK)).turn);
  assertEquals([none.headline, none.question.target], ["Recommend: Activate Backup Supplier", null]);

  // Backup helps (0.9133) and misses 95%; Expedite (0.96) meets it.
  const { turn } = await ask(await decisionHarness({ patch: bothArms }), `what happens if ${OUTAGE}, and what should we do to keep fill rate above 95%?`);
  const b = briefOf(turn);
  assertEquals(b.question.target, { text: "fill rate ≥ 0.95", raw: 0.95, op: ">=" });
  assertEquals([b.outcome, b.headline], ["recommend", "Recommend: Expedite Shipments"]);
  assertEquals(b.arms.map((a) => a.meets_target), [null, false, true, false]);
  assertStringIncludes(b.rule, "meets the target (fill rate ≥ 0.95)");
  assertStringIncludes(turn.reply, "meets the target (fill rate ≥ 0.95) at 0.96");

  // The target is already met with no response: nothing is recommended.
  const met = briefOf((await ask(await decisionHarness({ patch: bothArms }), `what happens if ${OUTAGE}, and what should we do to keep fill rate above 85%?`)).turn);
  assertEquals([met.outcome, met.arms.filter((a) => a.recommended).length], ["none_needed", 0]);
  // No strategy that helps reaches it.
  const far = briefOf((await ask(await decisionHarness({ patch: bothArms }), `what happens if ${OUTAGE}, and what should we do to keep fill rate above 99%?`)).turn);
  assertEquals([far.outcome, far.arms.filter((a) => a.recommended).length], ["none_meets_target", 0]);
}));

Deno.test("DF target (decision-DEC-1): a floor stated as a negation is a floor - 'can't let it drop below 90%' recommends what meets it", () => withEnv(ENV, async () => {
  // With no response fill rate is 0.87, BELOW the stated 90% floor; Backup
  // (0.9133) helps, meets it and is the cheapest. Reading the floor as a
  // ceiling ("fill rate <= 0.9") said no response was needed.
  for (const tail of [
    "We can't let fill rate drop below 90%.",
    "Fill rate shouldn't drop below 90%.",
    "Don't let fill rate fall below 90%.",
    "Fill rate must not drop below 90%.",
  ]) {
    const b = briefOf((await ask(await decisionHarness({ patch: bothArms }), `${DECIDE_ASK} ${tail}`)).turn);
    assertEquals([b.outcome, b.headline, b.question.target?.op], ["recommend", "Recommend: Activate Backup Supplier", ">="], tail);
  }
  // A limit on how far it may MOVE is not a level: unread and said, never an
  // absolute target of 0.05 that no response trivially meets.
  const { turn } = await ask(await decisionHarness({ patch: bothArms }), `${DECIDE_ASK} Our fill rate should not drop more than 5 points.`);
  const rel = briefOf(turn);
  assertEquals([rel.question.target, rel.headline], [null, "Recommend: Activate Backup Supplier"]);
  assertStringIncludes(turn.reply, "I could not use the limit");
}));

Deno.test("DF replications (decision-DEC-4): the trust line, the method and the reply state the replications the comparison USED", () => withEnv(ENV, async () => {
  // The reference arm's model-following run was an earlier 5-replication
  // run; both strategies ran at the protocol's 3. Every strategy interval is
  // over the 3 replications each pair shares - so the study deviated from
  // nothing, and "5 replications" described one arm, not the comparison.
  const fiveRefReps = (t: Tables) => {
    bothArms(t);
    const ref = t.simulation_runs.find((r) => String(r.id) === OUTAGE_RUN)!;
    t.run_replications.push(
      { run_id: OUTAGE_RUN, rep_index: 4, status: "done", kpis: { fill_rate: 0.86 } },
      { run_id: OUTAGE_RUN, rep_index: 5, status: "done", kpis: { fill_rate: 0.87 } },
    );
    Object.assign(ref, { rep_count_done: 5, rep_count_target: 5 });
  };
  const { turn } = await ask(await decisionHarness({ patch: fiveRefReps }), DECIDE_ASK);
  const b = briefOf(turn);
  assertEquals(b.outcome, "recommend");
  assertEquals(b.trust.replications, 3);
  assertEquals(b.trust.deviations, []);
  assertStringIncludes(b.method.find((m) => m.id === "compare")!.detail ?? "", "over 3 replications");
  assertStringIncludes(turn.reply, "each simulated on the same 3 replications");
  assert(!/Deviation from the protocol/.test(turn.reply), turn.reply);
  // The arms' own figures are over different counts: said, never left for
  // the reader to subtract and miss.
  assert(b.assumptions.some((a) => /No recovery/.test(a) && /5 replications/.test(a)), b.assumptions.join(" | "));
  // Same seed, same policy version: the impact is paired over the replications
  // the baseline and the reference share, not demoted to descriptive.
  assert(!b.assumptions.some((a) => /descriptive difference/.test(a)), b.assumptions.join(" | "));
}));

// ── the guardrails are the Simulation Lab's, unchanged ──────────────────────

Deno.test("DF guardrails: no model, drift, horizon and warm-up answer exactly as a what-if does - no card, no brief", () => withEnv(ENV, async () => {
  const states: Array<{ name: string; outcome: string; timing: string; patch?: (t: Tables) => void; graphHash?: string }> = [
    { name: "no validated model", outcome: "no_model", timing: "for 6 weeks from week 4", patch: (t) => { t.model_validations = []; } },
    { name: "inputs drifted since validation", outcome: "needs_choice", timing: "for 6 weeks from week 4", graphHash: "graph-hash-2" },
    { name: "the disruption runs past the horizon", outcome: "needs_horizon", timing: "for 6 weeks from week 50" },
    { name: "the disruption starts inside the warm-up", outcome: "invalid", timing: "for 6 weeks from week 1" },
  ];
  for (const s of states) {
    const patch = (t: Tables) => { bothArms(t); s.patch?.(t); };
    const h = await decisionHarness({ patch, graphHash: s.graphHash });
    const d = await ask(h, `what happens to fill rate if S1 is down ${s.timing}, and what should we do?`);
    assertEquals([d.skill, d.turn.result.outcome], ["decide", s.outcome], s.name);
    assertEquals(h.tables.proposals.length, 0, s.name);
    // Section 37: only the missing model has a short form, with its one button.
    assertEquals(d.turn.parts.map((p) => p.kind), s.outcome === "no_model" ? ["short"] : [], s.name);
    // The same disruption asked as a plain what-if, in the same project state.
    const w = await decisionHarness({ patch, graphHash: s.graphHash });
    const plain = await ask(w, `what if S1 is down ${s.timing}?`);
    assertEquals([plain.skill, plain.turn.result.outcome], ["whatif", s.outcome], s.name);
    assertEquals(d.turn.reply, plain.turn.reply, `${s.name}: decide words the guardrail differently from what-if`);
  }
}));

Deno.test("DF guardrails: an exploratory study says so in the reply, the trust line and the assumptions", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const { turn } = await ask(h, `${DECIDE_ASK} run it as exploratory with 3 replications`);
  assertEquals([turn.result.outcome, h.tables.proposals.length], ["answered", 0]);
  const b = briefOf(turn);
  assertEquals([b.trust.mode, b.trust.model_name, b.trust.text], ["exploratory", null, "EXPLORATORY — not a validated result"]);
  assertStringIncludes(turn.reply, "EXPLORATORY — not a validated result");
  assert(b.assumptions.some((a) => /exploratory/i.test(a)), "the assumptions do not say the study is exploratory");
  assert(!/follows Validated Model/.test(turn.reply), "an exploratory answer claims to follow the model");
}));

// ── a failed arm ────────────────────────────────────────────────────────────

Deno.test("DF failed arm: the study is incomplete - nothing is recommended, and a retry re-runs only what failed", () => withEnv(ENV, async () => {
  const h = await decisionHarness({
    patch: (t) => {
      seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10));
      seedArm(t, "12", BACKUP, [], { status: "failed", error: "worker out of memory" });
    },
  });
  const { turn } = await ask(h, DECIDE_ASK);
  assertEquals(turn.result.outcome, "incomplete");
  // A failure is reported, not silently bought again.
  assertEquals(h.tables.proposals.length, 0, "the failed arm was re-drafted without being asked");
  const b = briefOf(turn);
  assertEquals(briefViolations(b), []);
  assertEquals([b.outcome, b.headline], ["incomplete", "The study is incomplete: Activate Backup Supplier did not finish"]);
  assertEquals(b.arms.filter((a) => a.recommended), [], "a partial study names a strategy");
  const failed = armOf(b, "Activate Backup Supplier");
  assertEquals([failed.state, failed.verdict, failed.value, failed.delta], ["failed", "failed", null, null]);
  // The finished arm is still shown as measured.
  assertEquals([armOf(b, "Expedite Shipments").state, armOf(b, "Expedite Shipments").verdict], ["done", "helps"]);
  assertStringIncludes(turn.reply, "No recommendation is made over a partial study");
  assert(!/Recommend: \*\*/.test(turn.reply), "the reply recommends over a partial study");

  // The brief's retry step is a message this skill claims, and it files ONE
  // card that carries the failed arm alone.
  const retry = b.next_steps.find((s) => s.id === "retry");
  assert(retry?.kind === "send" && retry.message, "the incomplete brief offers no retry");
  const again = await ask(h, retry.message!);
  assertEquals([again.skill, again.turn.result.outcome, h.tables.proposals.length], ["decide", "proposed", 1]);
  const card = cardOf(h);
  assert(card.arms === undefined, "the retry re-runs more than the failed arm");
  assertStringIncludes(card.new_scenario.name, "· Activate Backup Supplier");
  assertEquals(card.new_scenario.recovery_overrides, BACKUP);
}));

// ── no strategy to compare ──────────────────────────────────────────────────

Deno.test("DF no playbooks: the impact alone, with the reason nothing is compared - never an invented strategy", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: (t) => { t.recovery_playbooks = t.recovery_playbooks.filter((p) => p.is_system === true); } });
  const { skill, turn } = await ask(h, DECIDE_ASK);
  assertEquals([skill, turn.result.outcome, h.tables.proposals.length], ["decide", "hit", 0]);
  const b = briefOf(turn);
  assertEquals(briefViolations(b), []);
  assertEquals([b.outcome, b.rule], ["impact_only", ""]);
  assertEquals(b.arms.map((a) => a.role), ["baseline", "reference"]);
  assertStringIncludes(turn.reply, "This project defines no recovery strategy, so there is nothing to compare");
  assert(!b.next_steps.some((s) => s.id === "decide"), "the brief offers a decision the project cannot support");
}));

Deno.test("DF what-if after a study: the impact is read from the no-response run, never from a strategy arm's", () => withEnv(ENV, async () => {
  // Every approved study leaves strategy scenarios of the SAME schedule behind,
  // newer than the no-response one. A plain what-if that matched on the
  // schedule alone would answer with Expedite's 0.96 as "the disruption".
  const h = await decisionHarness({ patch: bothArms });
  const { skill, turn } = await ask(h, "what if S1 goes down at week 4 for 6 weeks?");
  assertEquals([skill, turn.result.outcome, h.tables.proposals.length], ["whatif", "hit", 0]);
  const b = briefOf(turn);
  assertEquals(briefViolations(b), []);
  assertEquals(b.outcome, "impact_only");
  const reference = b.arms.find((a) => a.role === "reference");
  assertEquals(reference?.value?.text, fmt(mean(REFERENCE_FILLS)), "the disruption's figure is not the no-response run's");
  const strategyRuns = [runId("11"), runId("12")];
  assert(!b.runs.some((r) => strategyRuns.includes(r.id)), "a strategy arm's run is read as the disruption");
  for (const f of b.figures) assert(!strategyRuns.includes(f.run_id ?? ""), `figure "${f.label}" is a strategy arm's`);
}));

// ── the persona is a lens, never a number ───────────────────────────────────

Deno.test("DF persona: the lens picks the DEFAULT KPI, and says so", () => withEnv(ENV, async () => {
  const noKpi = `what happens if ${OUTAGE}, and what should we do?`;
  const risk = await ask(await decisionHarness({ patch: withBacklog }), noKpi, { personaId: "risk-analyst" });
  assertEquals(briefOf(risk.turn).question.kpi.key, "fill_rate");
  assertStringIncludes(risk.turn.reply, "The question names no KPI, so fill rate is used (the Risk Analyst default).");
  assertEquals(briefOf(risk.turn).persona, { id: "risk-analyst", name: "Risk Analyst" });

  assertEquals(personaLens("logistics-planner").kpi, "max_backlog");
  const logistics = await ask(await decisionHarness({ patch: withBacklog }), noKpi, { personaId: "logistics-planner" });
  assertEquals(briefOf(logistics.turn).question.kpi.key, "max_backlog");
  assertStringIncludes(logistics.turn.reply, "The question names no KPI, so peak backlog is used (the Logistics Planner default).");
}));

Deno.test("DF persona: with the KPI asked, every persona gets the same figures, the same verdicts and the same recommendation", () => withEnv(ENV, async () => {
  const answers: Array<{ id: string | null; reply: string; brief: DecisionBriefData }> = [];
  for (const personaId of [null, "risk-analyst", "logistics-planner", "inventory-strategist", "simulation-modeler"]) {
    const { turn } = await ask(await decisionHarness({ patch: withBacklog }), DECIDE_ASK, { personaId });
    answers.push({ id: personaId, reply: turn.reply, brief: briefOf(turn) });
  }
  const strip = (b: DecisionBriefData) => ({ ...b, persona: null });
  for (const a of answers.slice(1)) {
    assertEquals(a.brief.question.kpi.key, "fill_rate", `${a.id}: the persona replaced the KPI the question asked about`);
    assertEquals(strip(a.brief), strip(answers[0].brief), `${a.id}: the brief differs beyond the persona's name`);
    assertEquals(a.reply, answers[0].reply, `${a.id}: the reply differs`);
  }
  assertEquals(answers[2].brief.persona?.id, "logistics-planner");
}));

// ── the gate, and the wire ──────────────────────────────────────────────────

Deno.test("DF gate: a brief that breaks its own invariants is dropped, never shipped", () => withEnv(ENV, async () => {
  const { turn } = await ask(await decisionHarness({ patch: bothArms }), DECIDE_ASK);
  const good = briefOf(turn);
  assertEquals(briefPart(good, "test")?.data, good);
  assertEquals(briefPart(null, "test"), null);

  const warned: string[] = [];
  const realWarn = console.warn;
  console.warn = (...a: unknown[]) => { warned.push(a.join(" ")); };
  try {
    // A recommendation that names two arms.
    const two = structuredClone(good);
    two.arms.forEach((a) => { if (a.role === "strategy") a.recommended = true; });
    assert(briefViolations(two).length > 0);
    assertEquals(briefPart(two, "test"), null);
    // An exploratory brief whose trust line does not say so.
    const quiet = structuredClone(good);
    quiet.trust = { ...quiet.trust, mode: "exploratory", text: "a study" };
    assertEquals(briefPart(quiet, "test"), null);
    // A next step that leaves the app.
    const out = structuredClone(good);
    out.next_steps[0] = { ...out.next_steps[0], href: "https://example.com/" };
    assertEquals(briefPart(out, "test"), null);
  } finally {
    console.warn = realWarn;
  }
  assertEquals(warned.length, 3, "a dropped brief is logged, once each");
  assert(warned.every((w) => w.startsWith("[brief:test] dropped")), warned.join("\n"));
}));

Deno.test("DF wire: the brief part survives the message store's JSON round trip unchanged", () => withEnv(ENV, async () => {
  const { turn } = await ask(await decisionHarness({ patch: bothArms }), DECIDE_ASK);
  // append_chat_message stores parts as opaque jsonb: what comes back is
  // JSON.parse of what went in.
  const stored = JSON.parse(JSON.stringify(turn.parts));
  assertEquals(stored, turn.parts);
  assertEquals(stored.length, 2);
  assert(stored[1].kind === "short" && isShortAnswer(stored[1].data), "the stored part is not a short answer");
  assert(stored[0].kind === "brief" && isDecisionBrief(stored[0].data), "the stored part is not a decision brief");
  assertEquals(briefViolations(stored[0].data), []);
}));

// ── WP D.4: the printed forms ───────────────────────────────────────────────
// Each case below was red before its fix (section 30.5, WP D.4 items 4-7).

/** Every "mean ± half-width" a text prints, with each half's decimals. */
const intervalsIn = (text: string) =>
  [...text.matchAll(/([+-]?\d[\d,]*(?:\.(\d+))?) ± (\d[\d,]*(?:\.(\d+))?)/g)].map((m) => ({ text: m[0], places: [(m[2] ?? "").length, (m[4] ?? "").length] }));

Deno.test("D.4 interval: ONE rule - both halves at one precision, so a zero half-width prints as its neighbours do", () => withEnv(ENV, async () => {
  assertEquals(intervalText({ mean: -0.1, ci: 0 }), "-0.1000 ± 0.0000");
  assertEquals(intervalText({ mean: 0.0433, ci: 0.0072 }), "+0.0433 ± 0.0072");
  assertEquals(intervalText({ mean: 312, ci: 0 }), "+312.0 ± 0.0");
  assertEquals(intervalText({ mean: -1500, ci: 20.4 }), "-1,500 ± 20");
  // The value is fmt's: the rule pads, it never rounds differently.
  for (const v of [-0.1, 0.0433, 0.04333333, 0.0248438, 12.34, 0.00004]) {
    assertEquals(Number(intervalText({ mean: v, ci: 0 }).split(" ± ")[0].replace(/,/g, "")), Number(fmt(v)), String(v));
  }
  // Every interval the study prints - the reply, the brief, its evidence
  // tables - has its halves at one precision. The disruption's own impact
  // here has a zero half-width (0.86/0.87/0.88 against 0.96/0.97/0.98).
  const { turn } = await ask(await decisionHarness({ patch: withBacklog }), DECIDE_ASK);
  const printed = intervalsIn([turn.reply, JSON.stringify(turn.parts)].join("\n"));
  assert(printed.length >= 6, `only ${printed.length} intervals printed`);
  for (const p of printed) assertEquals(p.places[0], p.places[1], `"${p.text}" prints its two halves at two precisions`);
  assert(printed.some((p) => p.text === "-0.1000 ± 0.0000"), "the zero-width impact is not printed at its neighbours' precision");
}));

Deno.test("D.4 KPI names: the evidence tables print each KPI by its vocabulary label, never its raw key", () => withEnv(ENV, async () => {
  assertEquals([kpiLabel("fill_rate"), kpiLabel("max_backlog"), kpiLabel("otif")], ["fill rate", "peak backlog", "OTIF"]);
  // An engine spelling the table lists under `also` is printed under ITS label.
  assertEquals(kpiLabel("lost_sales_value"), "lost sales value");
  // A key the table does not know is printed in words, never as the key.
  assertEquals([kpiLabel("backlog_peak"), kpiHeading("backlog_peak")], ["backlog peak", "Backlog peak"]);

  const b = briefOf((await ask(await decisionHarness({ patch: withBacklog }), DECIDE_ASK)).turn);
  // (The fixture's base runs also carry a "backlog_peak" the table does not know.)
  assertEquals(b.details[0].columns, [
    "Arm", "Fill rate", "Δ fill rate (95% CI)", "Peak backlog", "Δ peak backlog (95% CI)",
    "Backlog peak", "Δ backlog peak (95% CI)", "Stated cost",
  ]);
  assertEquals(b.details[1].rows.map((r) => r[0]), ["Fill rate", "Peak backlog", "Backlog peak"]);
  const w = briefOf((await ask(await decisionHarness({ patch: withBacklog }), "what if S1 goes down at week 4 for 6 weeks?")).turn);
  for (const t of [...b.details, ...w.details]) {
    for (const cell of [...t.columns, ...t.rows.map((r) => r[0])]) {
      assert(!/[a-z]_[a-z]/i.test(cell), `"${t.title}" prints a raw KPI key: "${cell}"`);
    }
  }
}));

Deno.test("D.4 exploratory: the label is stated ONCE in the reply and ONCE in the brief - on decide and on a what-if", () => withEnv(ENV, async () => {
  const said = (s: string) => (s.match(/not a validated result/gi) ?? []).length;
  const cases = [
    { name: "decide", utterance: `${DECIDE_ASK} run it as exploratory with 3 replications` },
    { name: "what-if", utterance: "what if S1 goes down at week 4 for 6 weeks? run it as exploratory" },
  ];
  for (const c of cases) {
    const { turn } = await ask(await decisionHarness({ patch: bothArms }), c.utterance);
    const b = briefOf(turn);
    assertEquals(b.trust.mode, "exploratory", c.name);
    assertEquals(said(turn.reply), 1, `${c.name}: the reply states the label ${said(turn.reply)} times: ${turn.reply}`);
    assertEquals(said(JSON.stringify(b)), 1, `${c.name}: the brief states the label ${said(JSON.stringify(b))} times`);
    // The trust line carries it; the reason is still said, in other words.
    assertStringIncludes(b.trust.text, "not a validated result");
    assert(b.assumptions.some((a) => /exploratory/i.test(a) && /asked for an exploratory run/.test(a)), `${c.name}: the reason is not stated: ${b.assumptions.join(" | ")}`);
    assertStringIncludes(turn.reply, "you asked for an exploratory run");
  }
}));

Deno.test("D.4 explain step: it names the no-response run WHOLE, asks the label's own question, and reads exactly that run", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const b = briefOf((await ask(h, DECIDE_ASK)).turn);
  const ex = b.next_steps.find((s) => s.id === "explain");
  const ref = b.arms.find((a) => a.role === "reference")?.value?.run_id;
  assertEquals(ref, runId("01"));
  assertEquals([ex?.label, ex?.message], ["Why did fill rate drop?", `Why did fill rate drop in run ${runId("01")}?`]);
  // Every finished run of this stub shares the head "99999999": only the
  // whole id names one of them.
  const sharing = h.tables.simulation_runs.filter((r) => String(r.id).startsWith(runId("01").slice(0, 8)) && r.status === "done");
  assert(sharing.length >= 4, `only ${sharing.length} runs share the head`);
  const { skill, turn } = await ask(h, ex!.message!);
  assertEquals(skill, "explain");
  assertEquals(turn.result.calls.map((c) => c.args.run_id), [runId("01")], "explain read another run than the one the step names");
  assertStringIncludes(turn.reply, `Run ${runId("01").slice(0, 8)}`);
  // A whole id that is no finished run of the project is said to be so.
  const none = await ask(h, `Why did fill rate drop in run ${runId("77")}?`);
  assertEquals([none.skill, none.turn.result.outcome, none.turn.result.calls.length], ["explain", "no_runs", 0]);
  assertStringIncludes(none.turn.reply, runId("77"));
}));

// ── WP D.4: "do it" after a brief ───────────────────────────────────────────
// The brief's PRIMARY next step: a link is named exactly, a send step is
// taken as if pressed. After a recommendation the reply says adopting it is
// the user's decision, made outside the simulator - what the playbook changes
// and where a planner records it. It never says an action happened.

/** A reply that says something HAPPENED: a run started, a strategy adopted. */
const CLAIMS_ACTION =
  /\b(?:I(?:'ve| have)?\s+(?:started|launched|run|adopted|applied|changed|switched|set|filed|submitted)|(?:has|have) been\s+(?:started|adopted|applied|changed|filed|submitted)|is now\s+(?:adopted|running|applied|active|in effect))\b/i;

Deno.test("D.4 do it: after a recommendation it names the page, the user's decision, the playbook's overrides and where it is recorded - and changes nothing", () => withEnv(ENV, async () => {
  const h = await decisionHarness({ patch: bothArms });
  const { turn } = await ask(h, DECIDE_ASK);
  const b = briefOf(turn);
  assertEquals(b.outcome, "recommend");
  const history = [{ role: "user", content: DECIDE_ASK }, { role: "assistant", content: turn.reply }];
  // The chat function keeps the words after a study answer, and only there.
  assertEquals(resolveRoutedUtterance("do it", history), "do it");
  assertEquals(resolveRoutedUtterance("do it", WHAT_IF_HISTORY), WHAT_IF_HISTORY[0].content);
  const before = JSON.stringify([h.tables.proposals, h.tables.simulation_runs, h.tables.chat_plans, h.tables.recovery_playbooks, h.tables.scenarios]);
  const { skill, turn: d } = await ask(h, "do it", { history });
  assertEquals(skill, "nextstep");
  const lab = b.next_steps.find((s) => s.primary)!;
  assertEquals(lab.kind, "link");
  assertStringIncludes(d.reply, `"${lab.label}" — ${lab.href}`);
  assertStringIncludes(d.reply, "Nothing was started or changed.");
  const rec = b.arms.find((a) => a.recommended)!.label;
  assertEquals(rec, "Activate Backup Supplier");
  assertStringIncludes(d.reply, `Adopting ${rec} is your decision, made outside the simulator`);
  assertStringIncludes(d.reply, "responses: backup supplier; recovery target: 14 days; stated cost cap: 20,000");
  assertStringIncludes(d.reply, 'the Simulation Lab (/simulation-lab), stage 2 "Recovery playbook"');
  assert(!CLAIMS_ACTION.test(d.reply), `"do it" says an action happened: ${d.reply}`);
  assertEquals(d.parts, []);
  assertEquals(JSON.stringify([h.tables.proposals, h.tables.simulation_runs, h.tables.chat_plans, h.tables.recovery_playbooks, h.tables.scenarios]), before, "\"do it\" wrote something");
  // A "do it" with no study answer above is not the brief's.
  assertEquals(nextStepSkill.recognize({ utterance: "do it", history: WHAT_IF_HISTORY }), null);
}));

Deno.test("D.4 do it: a SEND primary is taken as if pressed - its own skill answers, and a card it files resumes THAT skill", () =>
  withEnv({ ...ENV, AGENT_ROUTER_ENABLED: "true" }, async () => {
    const h = await decisionHarness({ patch: bothArms });
    const { turn } = await ask(h, DECIDE_ASK);
    const b = briefOf(turn);
    const history = [{ role: "user", content: DECIDE_ASK }, { role: "assistant", content: turn.reply }];
    const opts = { canDraft: false, enabledAgents: ["experiment-designer"], personaId: null };
    // A read: the explain step as the primary.
    const ex = b.next_steps.find((s) => s.id === "explain")!;
    const reads = structuredClone(b);
    reads.next_steps = [{ ...ex, primary: true }, ...b.next_steps.filter((s) => s.id !== "explain").map((s) => ({ ...s, primary: false }))];
    h.ctx.draft!.mode = "review";
    const r = await answerDoIt(h.ctx, reads, history, opts);
    assert(r.reply.startsWith(`The next step of the study answered above is "${ex.label}", taken as if you pressed it ("${ex.message}")`), r.reply);
    assertEquals(r.calls.map((c) => c.args.run_id), [b.arms.find((a) => a.role === "reference")!.value!.run_id], "the step's own skill read its own run");
    assertEquals(r.proposal ?? null, null);
    // A drafting step: its skill files ONE card through the chat's drafting
    // gate, and the plan that card binds resumes that skill on that message.
    const ask8 = "what if S1 is down for 8 weeks from week 4?";
    const drafts = structuredClone(b);
    drafts.next_steps = [{ id: "decide", label: "What if it is down longer?", kind: "send", message: ask8, primary: true }];
    const step = { skill: { ...nextStepSkill, run: () => answerDoIt(h.ctx, drafts, history, opts) }, match: { kind: "doit" }, input: { utterance: "do it", history } };
    const t = await runSkillTurn({
      ...step, opts, ctx: h.ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    assert(t.result.proposal, `no card: ${t.reply}`);
    assertEquals(t.result.planAs?.skill.id, "whatif");
    assertEquals(h.tables.proposals.filter((p) => p.artifact_type === "experiment_spec").length, 1);
    const note = parseSkillNote(((h.tables.chat_plans[0]?.steps ?? []) as Array<{ id: string; note?: string }>).find((s) => s.id === "answer")?.note);
    assertEquals([note?.skillId, note?.utterance], ["whatif", ask8], "the plan resumes the step's skill on the step's message");
    assertEquals(h.tables.simulation_runs.filter((r) => r.status !== "done").length, 0, "nothing runs before the card is approved");
    // Ask mode: the same step files nothing.
    h.ctx.draft!.mode = "ask";
    const asked = await answerDoIt(h.ctx, drafts, history, opts);
    assertEquals(asked.proposal ?? null, null);
    assertEquals(h.tables.proposals.filter((p) => p.artifact_type === "experiment_spec").length, 1);
  }));
