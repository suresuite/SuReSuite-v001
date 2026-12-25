// Suite B - the golden Decision Briefs (ai-agents.md section 30.6).
//
// fixtures/decision/briefs/<name>.json is the payload the server ships for
// one outcome of the decision rule, produced by the REAL skill over the stub
// project (harness/decision_fixture.ts). They are what the chat UI has to
// render, so they are the fixtures for the other side of the contract
// (_shared/decisionBrief.ts): a server change that moves a brief turns this
// suite red until the golden is rewritten, and the rewrite shows up in review.
//
//   BRIEF_WRITE=1 deno test --allow-env --allow-read --allow-write --allow-run brief_golden_test.ts
//
// rewrites them. Without it a missing or stale golden fails.
//
// A golden is only worth pinning if it is TRUE, so each case is also checked
// against the stub rows it was built from: every value is the mean of a
// run's replications and every difference a paired difference, printed by
// the one formatter.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import {
  ask,
  type AskOptions,
  BACKUP,
  DECIDE_ASK,
  decisionHarness,
  DESIGNER,
  EXPEDITE,
  fills,
  OUTAGE,
  runId,
  seedArm,
  type Tables,
  withEnv,
} from "./harness/decision_fixture.ts";
import { fmt, intervalText, mean, pairedDelta } from "../skills/common.ts";
import { matchSkill } from "../skills/index.ts";
import { briefViolations, type DecisionBriefData, isDecisionBrief } from "../../_shared/decisionBrief.ts";

const ENV = { ...DESIGNER, CHAT_STORE_ENABLED: "true", PLAN_TOOL_ENABLED: "true" };
const DIR = new URL("./fixtures/decision/briefs/", import.meta.url);
const WRITE = Deno.env.get("BRIEF_WRITE") === "1";
// The Risk Analyst asks, with the Report Builder enabled: the fullest brief.
const ASKER: AskOptions = { personaId: "risk-analyst", enabledAgents: ["experiment-designer", "data-steward", "vv-analyst", "report-builder"] };

/** Both strategies on the fixture's outage, `d` away from the reference run. */
const arms = (expedite: number[], backup: number[], cost: { expedite?: number } = {}) => (t: Tables) => {
  const exp = { ...EXPEDITE, ...(cost.expedite !== undefined ? { cost_cap: cost.expedite } : {}) };
  t.recovery_playbooks[0].config = exp;
  seedArm(t, "11", exp, fills(...expedite));
  seedArm(t, "12", BACKUP, fills(...backup));
};
const HELPING = arms([0.08, 0.09, 0.10], [0.045, 0.04, 0.045]);

/** Five replications of every arm: two more than the model's protocol states. */
const fiveReplications = (t: Tables) => {
  seedArm(t, "11", EXPEDITE, [0.94, 0.96, 0.98, 0.95, 0.97]);
  seedArm(t, "12", BACKUP, [0.905, 0.91, 0.925, 0.905, 0.925]);
  const widen: Array<[string, number[]]> = [["00", [0.96, 0.97, 0.98, 0.965, 0.975]], ["01", [0.86, 0.87, 0.88, 0.865, 0.875]]];
  for (const [id, values] of widen) {
    Object.assign(t.simulation_runs.find((r) => String(r.id) === runId(id))!, { rep_count_done: 5, rep_count_target: 5 });
    t.run_replications = t.run_replications.filter((r) => String(r.run_id) !== runId(id));
    values.forEach((f, i) => t.run_replications.push({ run_id: runId(id), rep_index: i + 1, status: "done", kpis: { fill_rate: f } }));
  }
};

interface Case {
  /** The golden's file name, and the outcome's name where there is one of it. */
  name: string;
  outcome: DecisionBriefData["outcome"];
  skill: string;
  utterance: string;
  patch?: (t: Tables) => void;
}

const CASES: Case[] = [
  // Both help; the cheaper is recommended.
  { name: "recommend", outcome: "recommend", skill: "decide", utterance: DECIDE_ASK, patch: HELPING },
  // Equal stated cost, and no paired difference between them excludes zero.
  { name: "tie", outcome: "tie", skill: "decide", utterance: DECIDE_ASK, patch: arms([0.08, 0.09, 0.10], [0.10, 0.09, 0.08], { expedite: BACKUP.cost_cap }) },
  // Both intervals span zero.
  { name: "none_resolved", outcome: "none_resolved", skill: "decide", utterance: DECIDE_ASK, patch: arms([0.02, -0.02, 0.01], [-0.01, 0.02, -0.02]) },
  // Both measurably worsen.
  { name: "none_helps", outcome: "none_helps", skill: "decide", utterance: DECIDE_ASK, patch: arms([-0.03, -0.04, -0.05], [-0.02, -0.03, -0.02]) },
  // The target is met with no response at all.
  { name: "none_needed", outcome: "none_needed", skill: "decide", utterance: `what happens if ${OUTAGE}, and what should we do to keep fill rate above 85%?`, patch: HELPING },
  // Both help; neither reaches 99%.
  { name: "none_meets_target", outcome: "none_meets_target", skill: "decide", utterance: `what happens if ${OUTAGE}, and what should we do to keep fill rate above 99%?`, patch: HELPING },
  // One strategy's run failed.
  {
    name: "incomplete", outcome: "incomplete", skill: "decide", utterance: DECIDE_ASK,
    patch: (t) => {
      seedArm(t, "11", EXPEDITE, fills(0.08, 0.09, 0.10));
      seedArm(t, "12", BACKUP, [], { status: "failed", error: "worker out of memory" });
    },
  },
  // A plain what-if answered by a finished run: the impact, and no rule.
  { name: "impact_only", outcome: "impact_only", skill: "whatif", utterance: "what if S1 goes down at week 4 for 6 weeks?" },
  // The same study, asked for as exploratory.
  { name: "recommend_exploratory", outcome: "recommend", skill: "decide", utterance: `${DECIDE_ASK} run it as exploratory with 3 replications`, patch: HELPING },
  // Five replications where the protocol states three: a stated deviation.
  { name: "recommend_with_deviations", outcome: "recommend", skill: "decide", utterance: `${DECIDE_ASK} with 5 replications`, patch: fiveReplications },
];

/**
 * The fixture's run ids share their first eight characters ("99999999-..."),
 * so a golden built on them could not show that a step names ONE run. Each
 * golden's runs get a head of their own - "ab00cd00-...", "ab11cd11-..." -
 * swapped through every table, so the stub stays one consistent project
 * (WP D.4: the explain step names exactly its run).
 */
const FIXTURE_RUN = /99999999-9999-4999-8999-9999999999(\d\d)/g;
const goldenRunId = (nn: string) => `ab${nn}cd${nn}-9999-4999-8999-9999999999${nn}`;
function distinctRunIds(t: Tables): void {
  const swapped = JSON.parse(JSON.stringify(t).replace(FIXTURE_RUN, (_, nn: string) => goldenRunId(nn))) as Tables;
  for (const k of Object.keys(t)) t[k] = swapped[k];
}

async function produce(c: Case): Promise<{ brief: DecisionBriefData; tables: Tables; reply: string }> {
  const h = await decisionHarness({ patch: (t) => { c.patch?.(t); distinctRunIds(t); } });
  const { skill, turn } = await ask(h, c.utterance, ASKER);
  assertEquals(skill, c.skill, `${c.name}: answered by another skill`);
  assertEquals(h.tables.proposals.length, 0, `${c.name}: the answer filed a card`);
  assertEquals(turn.parts.map((p) => p.kind), ["brief", "short"], `${c.name}: the message is the brief and its short form, and nothing else`);
  return { brief: turn.parts[0].data as DecisionBriefData, tables: h.tables, reply: turn.reply };
}

const serialize = (b: DecisionBriefData) => JSON.stringify(b, null, 2) + "\n";

for (const c of CASES) {
  Deno.test(`B golden ${c.name}: the brief the server ships is the golden the UI renders`, () => withEnv(ENV, async () => {
    const { brief } = await produce(c);
    assert(isDecisionBrief(brief), "the part is not a decision brief");
    assertEquals(briefViolations(brief), []);
    assertEquals(brief.outcome, c.outcome);
    const file = new URL(`${c.name}.json`, DIR);
    const text = serialize(brief);
    if (WRITE) {
      await Deno.writeTextFile(file, text);
      return;
    }
    let golden: string;
    try {
      golden = await Deno.readTextFile(file);
    } catch {
      throw new Error(`no golden for "${c.name}" - run this file with BRIEF_WRITE=1 and review the new file`);
    }
    assertEquals(JSON.parse(golden), JSON.parse(text), `the "${c.name}" brief changed - if that is intended, rewrite the goldens with BRIEF_WRITE=1 and review the diff`);
    assertEquals(golden, text, `the "${c.name}" golden is not in the written form (BRIEF_WRITE=1 rewrites it)`);
  }));

  Deno.test(`B truth ${c.name}: every figure is a stub row's, printed by the one formatter`, () => withEnv(ENV, async () => {
    const { brief: b, tables } = await produce(c);
    const repsOf = (id: string) =>
      new Map(tables.run_replications.filter((r) => String(r.run_id) === id)
        .map((r) => [Number(r.rep_index), Number((r.kpis as Record<string, number>)[b.question.kpi.key])]));
    const baseline = b.arms.find((a) => a.role === "baseline");
    const reference = b.arms.find((a) => a.role === "reference");
    assert(reference?.value?.run_id, "the brief has no reference arm with a run");
    const shown = new Set<string>();
    for (const a of b.arms) {
      if (a.state === "failed") {
        assertEquals([a.value, a.delta, a.verdict], [null, null, "failed"], `${a.label}: a failed arm shows a number`);
        continue;
      }
      const own = repsOf(a.value!.run_id!);
      assert(own.size > 0, `${a.label}: run ${a.value!.run_id} has no replication rows`);
      // The mean of the run's replication rows - or, where the answer reads
      // the run row itself (a what-if hit), the aggregate the worker stored.
      const row = tables.simulation_runs.find((r) => String(r.id) === a.value!.run_id)!;
      const stored = [mean([...own.values()]), Number((row.aggregate_kpis as Record<string, number>)[b.question.kpi.key])];
      assert(stored.includes(a.value!.raw as number), `${a.label}: ${a.value!.raw} is neither the replications' mean nor the run's aggregate (${stored.join(", ")})`);
      assertEquals(a.value!.text, fmt(a.value!.raw), a.label);
      shown.add(a.value!.text);
      if (a.role === "baseline") {
        assertEquals(a.delta, null);
        continue;
      }
      // The disruption against the baseline; each strategy against the disruption.
      const against = a.role === "reference" ? baseline : reference;
      const d = against ? pairedDelta(own, repsOf(against.value!.run_id!)) : null;
      assert(d, `${a.label}: no paired difference in the stub rows`);
      assertEquals([a.delta!.mean, a.delta!.ci, a.delta!.n, a.delta!.paired], [d.mean, d.ci, d.n, true], a.label);
      // The one interval rule: both halves at one precision (WP D.4).
      assertEquals(a.delta!.text, intervalText(d), a.label);
      if (a.role === "strategy") {
        const playbook = tables.recovery_playbooks.find((p) => p.name === a.label)!;
        const cost = (playbook.config as { cost_cap: number }).cost_cap;
        assertEquals([a.stated_cost!.raw, a.stated_cost!.text, a.stated_cost!.run_id], [cost, fmt(cost), null], a.label);
      }
    }
    assert(b.figures.length > 0, "the brief shows no headline figure");
    for (const f of b.figures) {
      assertEquals(f.text, fmt(f.raw), `figure "${f.label}"`);
      assert(shown.has(f.text), `figure "${f.label}" shows ${f.text}, which no arm carries`);
    }
    // Only a recommendation or a tie names an arm, and the headline names the same one(s).
    const named = b.arms.filter((a) => a.recommended).map((a) => a.label);
    assertEquals(named.length, b.outcome === "recommend" ? 1 : b.outcome === "tie" ? 2 : 0);
    for (const label of named) assert(b.headline.includes(label), `the headline does not name ${label}`);
    // Every run the brief cites exists, and the trust line states the study's replications.
    for (const r of b.runs) assert(tables.simulation_runs.some((x) => String(x.id) === r.id), `the brief cites run ${r.id}, which does not exist`);
    assertEquals(b.trust.replications, repsOf(reference.value.run_id).size);
  }));
}

Deno.test("B goldens: one per case, each outcome of the contract covered, and no orphan file", async () => {
  const outcomes: Array<DecisionBriefData["outcome"]> = ["recommend", "tie", "none_resolved", "none_helps", "none_needed", "none_meets_target", "incomplete", "impact_only"];
  for (const o of outcomes) assert(CASES.some((c) => c.outcome === o), `no golden covers the outcome "${o}"`);
  assertEquals(new Set(CASES.map((c) => c.name)).size, CASES.length);
  const files: string[] = [];
  for await (const f of Deno.readDir(DIR)) files.push(f.name);
  assertEquals(files.sort(), CASES.map((c) => `${c.name}.json`).sort());
});

Deno.test("B goldens: what distinguishes each case is in its payload", () => withEnv(ENV, async () => {
  const by = new Map<string, DecisionBriefData>();
  for (const c of CASES) by.set(c.name, (await produce(c)).brief);
  const get = (name: string) => by.get(name)!;
  assertEquals(get("recommend").trust, { mode: "model", text: 'follows Validated Model "Q4 baseline"', model_name: "Q4 baseline", replications: 3, deviations: [] });
  assertEquals(get("recommend").persona, { id: "risk-analyst", name: "Risk Analyst" });
  assertEquals([get("recommend_exploratory").trust.mode, get("recommend_exploratory").trust.model_name], ["exploratory", null]);
  assertEquals(get("recommend_with_deviations").trust.deviations, ["Replications: 5 (the model's protocol states 3)"]);
  assertEquals(get("recommend_with_deviations").trust.replications, 5);
  assertEquals(get("tie").headline, "Tie: Activate Backup Supplier and Expedite Shipments");
  // K5: the target is printed in the unit the figures use; the user's "85%"
  // is kept in the assumptions.
  assertEquals(get("none_needed").question.target, { text: "fill rate ≥ 0.85", raw: 0.85, op: ">=" });
  assert(get("none_needed").assumptions.some((a) => a.includes("fill rate ≥ 85%")), "the user's own wording of the target is not kept");
  assertEquals(get("incomplete").arms.filter((a) => a.state === "failed").map((a) => a.label), ["Activate Backup Supplier"]);
  assertEquals([get("impact_only").rule, get("impact_only").arms.map((a) => a.role)], ["", ["baseline", "reference"]]);
  // The steps each brief offers: one primary link into the Simulation Lab,
  // and messages only - nothing here applies anything.
  const steps = (name: string) => get(name).next_steps.map((s) => s.id);
  assertEquals(steps("recommend"), ["lab", "report", "explain"]);
  // K6: this golden's closest difference needs more replications than a chat
  // card may run, so no re-run is offered (DF-07 pins the offer within the cap).
  assertEquals(steps("none_resolved"), ["lab", "report", "explain"]);
  assertEquals(steps("incomplete"), ["lab", "retry", "explain"]);
  assertEquals(steps("impact_only"), ["lab", "decide", "report", "explain"]);
  for (const c of CASES) {
    assertEquals(get(c.name).next_steps.filter((s) => s.primary).map((s) => [s.id, s.kind]), [["lab", "link"]], c.name);
  }
  // The impact-only brief hands over to the decision: its message, after the
  // what-if it answers, is claimed by the decide skill.
  const decide = get("impact_only").next_steps.find((s) => s.id === "decide")!;
  const history = [{ role: "user", content: CASES.find((c) => c.name === "impact_only")!.utterance }, { role: "assistant", content: "A completed run already answers this." }];
  assertEquals(matchSkill({ utterance: decide.message!, history })?.skill.id, "decide");
  // Beyond the cap the brief says the cap would not resolve it, and where to go.
  assertStringIncludes(get("none_resolved").reason, "runs at most 200 replications, so a re-run here would not resolve it");
  assertStringIncludes(get("none_resolved").reason, "Simulation Lab");
}));
