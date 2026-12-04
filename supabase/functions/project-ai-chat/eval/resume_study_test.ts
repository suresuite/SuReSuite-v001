// The resume answers the study the user APPROVED (ai-agents.md section 30.5,
// review findings guardrails-F1, decision-DEC-2, decision-DEC-3 /
// lifecycle-F1 / docs-SELF-3, lifecycle-F4).
//
// A resume re-runs the decide skill on what the plan stored. Three ways that
// re-run answered a DIFFERENT study than the card the user approved:
//
//   - the plan note keeps 200 characters (section 21.1), so a long question
//     lost its tail: the stated target (the brief recommended an arm the
//     target rules out) or even the decision words (no answer at all);
//   - the number of strategy slots depended on whether the baseline still
//     needed a run - true when the card was filed, false once it ran - so the
//     resume picked one more playbook than the card held, found it "missing"
//     and refused to answer six finished runs;
//   - a Retry left the replaced run step "failed" beside a done retry step, so
//     the plan closed "failed" under a recommendation.
//
// Driven through the real Flow harness (harness/decision_flow.ts), which
// restates index.ts's resume branch and is held to it by mirrorParity.

import { assert, assertEquals } from "./harness/asserts.ts";
import { type DfFixture, Flow, FLOW_ENV, loadFixtures, withEnv } from "./harness/decision_flow.ts";
import { recomputePlanStatus } from "../planTools.ts";
import type { DecisionBriefData } from "../../_shared/decisionBrief.ts";

const FIXTURES = await loadFixtures();
const fixture = (id: string): DfFixture => structuredClone(FIXTURES.find((f) => f.id === id)!);
const briefOf = (flow: Flow): DecisionBriefData | null => {
  for (let i = flow.turns.length - 1; i >= 0; i--) {
    const b = flow.turns[i].parts.find((p) => p.kind === "brief");
    if (b) return b.data as DecisionBriefData;
  }
  return null;
};

async function drive(fx: DfFixture, utterance: string, then?: string): Promise<Flow> {
  const flow = await Flow.start(fx);
  try {
    await flow.ask(utterance);
    if (then) await flow.ask(then);
    await flow.finish();
    return flow;
  } finally {
    flow.close();
  }
}

// A preface a planner might type before the question: it pushes the target
// (and, at 226 characters, the decision words) past the note's 187.
const PREFACE = "Our biggest customer phoned us this morning, so please look at this one carefully today: ";

Deno.test("guardrails-F1: a question longer than the plan note is answered WHOLE on resume - its target is kept", () => withEnv(FLOW_ENV, async () => {
  const fx = fixture("DF-15");
  const long = `${PREFACE}${fx.utterance}`;
  assert(long.length > 200, `the probe question is ${long.length} characters`);
  const flow = await drive(fx, long);
  const b = briefOf(flow);
  assert(b, "the resume produced no brief");
  assertEquals(b.question.target?.text, "service level ≥ 0.95");
  // DF-15: Backup helps but misses 95%; Expedite meets it.
  assertEquals(b.headline, "Recommend: Expedite Shipments");
  assertEquals(flow.planStatuses().answer, "done");
}));

Deno.test("guardrails-F1: a cut that falls inside the decision words still answers the approved runs", () => withEnv(FLOW_ENV, async () => {
  const fx = fixture("DF-15");
  const long = `${PREFACE}Quick context from the planning meeting too. ${fx.utterance}`;
  const flow = await drive(fx, long);
  assertEquals(flow.planStatuses(), { check: "done", run: "done", answer: "done" });
  assert(briefOf(flow), `no brief: ${flow.last.reply}`);
}));

Deno.test("decision-DEC-2: the resume and the same question asked again recommend the same strategy", () => withEnv(FLOW_ENV, async () => {
  const fx = fixture("DF-01");
  const q = "what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do about it for our two largest " +
    "customer accounts this quarter? We have committed to them, so keep fill rate at or above 92%.";
  assert(q.length > 200);
  const flow = await drive(fx, q);
  const b = briefOf(flow)!;
  assertEquals(b.question.target?.text, "fill rate ≥ 0.92");
  // Backup (0.9133) misses 0.92; Expedite (0.96) is the only one that meets it.
  assertEquals(b.headline, "Recommend: Expedite Shipments");
}));

Deno.test("decision-DEC-3 / lifecycle-F1 / docs-SELF-3: five playbooks and a baseline on the card - the resume answers the six runs it approved", () => withEnv(FLOW_ENV, async () => {
  const fx = fixture("DF-04");
  const names = ["Alpha Plan", "Bravo Plan", "Charlie Plan", "Delta Plan", "Echo Plan"];
  fx.project.playbooks = names.map((name, i) => ({ name, cost_cap: 10000 * (i + 1), recovery_target_days: 7 + i, responses: ["expedite"] }));
  // An exploratory study runs 5 replications; a run with fewer is not a hit.
  const reps = (base: number) => ({ reps: [base, base + 0.01, base + 0.02, base + 0.01, base] });
  fx.arms = [
    { label: "Baseline (no disruption)", worker_result: reps(0.96) },
    { label: "No recovery", worker_result: reps(0.86) },
    ...names.map((label, i) => ({ label, worker_result: reps(0.88 + 0.01 * i) })),
  ] as DfFixture["arms"];
  const flow = await drive(fx, fx.utterance, "run it anyway as exploratory");
  assertEquals(flow.cards.length, 1, "one card");
  assertEquals(flow.planStatuses(), { check: "done", run: "done", answer: "done" }, flow.last.reply);
  const b = briefOf(flow);
  assert(b, `no brief: ${flow.last.reply}`);
  // Exactly the arms the card ran: the fifth playbook was named as left out.
  assertEquals(b.arms.map((a) => a.label), ["Baseline (no disruption)", "No recovery", ...names.slice(0, 4)]);
  assert(b.assumptions.some((a) => a.includes("Echo Plan")) || flow.last.reply.includes("Echo Plan"), "the left-out playbook is named");
}));

Deno.test("lifecycle-F4: a run step a Retry replaced does not fail the plan once the retry and the answer are done", () => {
  const st = (id: string, status: string) => ({ id, label: id, status }) as Parameters<typeof recomputePlanStatus>[0][number];
  assertEquals(recomputePlanStatus([st("check", "done"), st("run", "failed"), st("run-retry", "done"), st("answer", "done")]), "done");
  // Without a done retry, a failed step still fails the plan.
  assertEquals(recomputePlanStatus([st("check", "done"), st("run", "failed"), st("answer", "done")]), "failed");
  assertEquals(recomputePlanStatus([st("check", "done"), st("run", "failed"), st("run-retry", "failed"), st("answer", "failed")]), "failed");
});
