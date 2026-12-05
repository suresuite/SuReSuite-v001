// The Answer Card (ai-agents.md §30.6; _shared/answerCard.ts) — the `answer`
// part of the critical, centrality, stress, sensitivity and readiness skills.
// Deterministic tier over the network-heavy stub project. No LLM.
//
// What is pinned: a ranking is answered as a card and a single node's verdict
// stays prose; every card is sound by its own invariants; every figure,
// bar and row a card prints is printed exactly as the reply prints it (the
// card and the prose come from the same formatter, so they cannot disagree);
// a stale result says OUT OF DATE in the card's own trust line; the chart's
// table is the tool's table; and a card that breaks an invariant is dropped
// in favour of the table the skill always shipped.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import type { ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { answerPart } from "../skills/answer.ts";
import { sweepCard } from "../skills/sensitivity.ts";
import { makeRequestBudget } from "../budgets.ts";
import { validatedProject } from "./harness/model_fixture.ts";
import { networkProject, type NetworkOptions } from "./harness/network_fixture.ts";
import {
  ANSWER_CARD_VERSION,
  answerViolations,
  isAnswerCard,
  type AnswerCardData,
} from "../../_shared/answerCard.ts";

const DIR = new URL("./fixtures/answers/", import.meta.url);
// ANSWER_WRITE=1 deno test --allow-env --allow-read --allow-write --allow-run answer_card_test.ts
// rewrites the goldens; without it a missing or stale golden fails.
const WRITE = Deno.env.get("ANSWER_WRITE") === "1";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

async function ask(utterance: string, net: NetworkOptions = {}, personaId: string | null = null) {
  const f = JSON.parse(await Deno.readTextFile(new URL("./fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  tables.proposals ??= [];
  validatedProject(tables);
  const rpcs = makeAgentRpcs(tables, { graphHash: "graph-hash-1" });
  rpcs.current_policy_hash = () => "ph-run";
  networkProject(tables, rpcs, net);
  const ctx: ToolContext = {
    projectId: PROJECT, userId: USER,
    supabase: makeStubDb(tables, rpcs) as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: null, modelCode: "gpt-5", providerCode: "openai", canProposals: true, utterance },
  };
  const input = { utterance, history: [] };
  const hit = matchSkill(input);
  assert(hit, `no skill claims "${utterance}"`);
  const turn = await runSkillTurn({
    skill: hit.skill, match: hit.match, input,
    opts: { canDraft: true, enabledAgents: ["experiment-designer", "data-steward", "vv-analyst"], personaId },
    ctx, modelId: "gpt-5", personaId, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
  });
  const card = turn.parts.find((p) => p.kind === "answer")?.data as AnswerCardData | undefined;
  return { skill: hit.skill.id as string, outcome: turn.result.outcome, reply: turn.reply, parts: turn.parts, card };
}

/** Every string a card prints that is a FIGURE: the tiles, the bars, the rows. */
function printedFigures(c: AnswerCardData): string[] {
  const out = c.figures.map((f) => f.text);
  if (c.chart?.form === "bars") out.push(...c.chart.bars.map((b) => b.text));
  if (c.chart?.form === "intervals") out.push(...c.chart.rows.map((r) => r.text));
  return out;
}

function sound(c: AnswerCardData | undefined): AnswerCardData {
  assert(c, "the turn carries an answer card");
  assert(isAnswerCard(c), "the card is one this build can read");
  assertEquals(answerViolations(c), []);
  return c;
}

Deno.test("card · critical: a ranking is a card — the answer, three figures, the ranking as bars, its table", async () => {
  const r = await ask("which supplier is most critical?");
  assertEquals([r.skill, r.outcome], ["critical", "answered"]);
  const c = sound(r.card);
  assertEquals(r.parts.map((p) => p.kind), ["answer"], "the card replaces the table part: the table is inside it");
  assertEquals(c.skill, "critical");
  assertEquals(c.headline, "Your most critical supplier is S2 (Borealis): 100.0% of finished-goods demand is at risk if it alone is lost.");
  // The headline is the reply's lead without its markdown.
  assertStringIncludes(r.reply.replaceAll("**", ""), c.headline.replace(/\.$/, ""));
  assertEquals(c.figures.map((f) => f.label), ["Most critical", "Nexus nodes", "Next"]);
  assertEquals(c.figures[1].text, "2 of 6");
  assert(c.chart?.form === "bars");
  assertEquals(c.chart.bars[0].label, "S2 (Borealis)");
  assertEquals(c.chart.bars.map((b) => b.tone), ["pick", ...c.chart.bars.slice(1).map(() => "rest")]);
  assertEquals(c.chart.bars[0].note, "only source of 2 materials");
  assertEquals(c.chart.marker?.text, "nexus at 50%");
  // The Table view is the tool's own table, printed as the table part prints it.
  assertEquals(c.table?.columns[4], "Demand at risk");
  assertEquals(c.table?.rows.length, c.chart.bars.length);
  // T4: the trust line is the reply's provenance line.
  assertEquals(c.trust.state, "analysis");
  assertStringIncludes(r.reply, c.trust.text);
  // The next step is the what-if the reply suggests.
  assertEquals(c.next_steps[0].message, "what if S2 is down for 4 weeks from week 22?");
  assertStringIncludes(r.reply, c.next_steps[0].message!);
});

Deno.test("card · critical: every percentage the card prints is one the reply prints", async () => {
  const r = await ask("what are my critical nodes?");
  const c = sound(r.card);
  for (const t of printedFigures(c).filter((x) => x.endsWith("%"))) {
    assertStringIncludes(r.reply + c.table!.rows.flat().join(" "), t);
  }
});

Deno.test("card · critical: one node's verdict and a definition question stay prose and table", async () => {
  const one = await ask("is S1 critical?");
  assertEquals(one.card, undefined);
  assertEquals(one.parts.map((p) => p.kind), ["table"]);
  const meaning = await ask("what does critical mean here?");
  assertEquals(meaning.card, undefined);
});

Deno.test("card · critical: a stale analysis says OUT OF DATE in the card's own trust line", async () => {
  const r = await ask("which supplier is most critical?", { stale: true });
  const c = sound(r.card);
  assertEquals(c.trust.state, "stale");
  assertStringIncludes(c.trust.text, "OUT OF DATE");
});

Deno.test("card · centrality: one measure is its ranking; 'most central' is three readings as the figures", async () => {
  const hub = await ask("who's the biggest hub in my network?");
  const c = sound(hub.card);
  assertEquals(c.headline, "By degree on the product-level graph, the most central node is MAT-5 (Housing) (" + c.figures[0].text + ").");
  assert(c.chart?.form === "bars");
  assertEquals(c.chart.title, "Degree on the product-level graph");
  for (const b of c.chart.bars) assertStringIncludes(hub.reply + c.table!.rows.flat().join(" "), b.label.split(" ")[0]);

  const three = await ask("which node is most central?");
  const t = sound(three.card);
  assertEquals(t.figures.map((f) => f.label), ["Betweenness", "Degree", "Eigenvector"]);
  assertStringIncludes(t.reason ?? "", "can mean three things");

  const one = await ask("betweenness of S2");
  assertEquals(one.card, undefined, "one node's value is a sentence, not a ranking");
});

Deno.test("card · stress: the simulated ranking is a card on the Validated Model it ran on", async () => {
  const r = await ask("rank suppliers by simulated impact", { stress: "current" });
  const c = sound(r.card);
  assertEquals(c.headline, "By simulation, the most damaging supplier delay is S1 (Acme): €412,000 average lost sales over 2–9 week delays.");
  assertEquals(c.trust.state, "model");
  assertStringIncludes(c.trust.text, 'Validated Model "VM-3 · Q4 baseline"');
  assert(c.chart?.form === "bars");
  assertEquals(c.chart.bars[0].text, "€412,000");
  assertStringIncludes(r.reply, "€150,500");
  assert(c.chart.bars.some((b) => b.text === "€150,500"));

  const stale = await ask("what did the stress test show?", { stress: "stale" });
  const s = sound(stale.card);
  assertEquals(s.trust.state, "stale");
  assertStringIncludes(s.trust.text, "OUT OF DATE: the project's data has changed since it ran");

  // An ask to START a battery is answered with the refusal first: no card.
  const launch = await ask("stress test all my suppliers", { stress: "current" });
  assertEquals(launch.card, undefined);
});

Deno.test("card · readiness: the pre-run check is a card with no chart — a finding is not a measure", async () => {
  const r = await ask("can I run my model?");
  assertEquals(r.skill, "readiness");
  const c = sound(r.card);
  assertEquals(c.chart, null);
  assertEquals(c.headline, r.reply.split(/(?<=\.) /)[0]);
  assertEquals(c.figures.map((f) => f.label), ["Blocking", "Warnings", "Validation badge"]);
  assertEquals(c.trust.state, "analysis");
});

Deno.test("card · persona: the lens it was asked under is the card's kicker", async () => {
  const r = await ask("which supplier is most critical?", {}, "risk-analyst");
  const c = sound(r.card);
  assert(c.persona && c.persona.name.length > 0, "the persona is named");
});

/** The sweep the goldens and the sweep test share: three levels, one
 * unresolved and one measurably worse. */
const SWEEP = () =>
  sweepCard({
    kpi: "fill_rate",
    cmp: [
      { label: "2 wk", value: 0.93, delta: null, verdict: "reference" },
      { label: "4 wk", value: 0.92, delta: { mean: -0.004, ci: 0.006, n: 30 }, verdict: "unresolved" },
      { label: "8 wk", value: 0.88, delta: { mean: -0.05, ci: 0.01, n: 30 }, verdict: "worsens" },
    ],
    factorWords: "duration",
    what: "S1 down, weeks 22–25 (4 wk)",
    reps: 30,
    table: { columns: ["Arm", "Fill rate"], rows: [["2 wk", "0.93"], ["4 wk", "0.92"], ["8 wk", "0.88"]] },
    runs: [{ id: "r2", label: "2 wk" }, { id: "r4", label: "4 wk" }, { id: "r8", label: "8 wk" }],
    model: "Q4 baseline",
    modeNote: null,
    defaults: [],
  });

Deno.test("card · sweep: each level's paired difference against the first, read against zero", () => {
  const card = SWEEP();
  assertEquals(answerViolations(card), []);
  assertEquals(card.headline, "Fill rate is measurably worse at 8 wk than at 2 wk.");
  assertEquals(card.reason, "4 wk is not resolved at 30 replications.");
  assert(card.chart?.form === "intervals");
  assertEquals(card.chart.rows.map((r) => [r.text, r.tone, r.note]), [
    ["0.93", "rest", "reference"],
    ["-0.0040 ± 0.0060", "rest", "not resolved"],
    ["-0.0500 ± 0.0100", "loss", "worse"],
  ]);
  assertEquals(card.chart.rows[0].interval, null, "the reference row has no difference to place");
  assertEquals(card.trust, { state: "model", text: 'follows Validated Model "Q4 baseline"' });
  assertEquals(card.runs.length, 3);

  const exploratory = sweepCard({
    kpi: "fill_rate", cmp: [
      { label: "2 wk", value: 0.93, delta: null, verdict: "reference" },
      { label: "4 wk", value: 0.93, delta: { mean: 0, ci: 0.001, n: 30 }, verdict: "unresolved" },
    ],
    factorWords: "duration", what: "S1 down", reps: 30, table: { columns: ["Arm"], rows: [["2 wk"], ["4 wk"]] },
    runs: [], model: null, modeNote: "Exploratory run (no Validated Model) — not a validated result.", defaults: ["a full outage"],
  });
  assertEquals(answerViolations(exploratory), []);
  assertEquals(exploratory.trust.state, "exploratory");
  assertEquals(exploratory.headline, "No duration tested moves fill rate measurably from 2 wk.");
  assertEquals(exploratory.assumptions[1], "Assumed a full outage.");
});

Deno.test("card · the gate: a card that breaks an invariant is dropped, and the skill's table ships", () => {
  const base: AnswerCardData = {
    version: ANSWER_CARD_VERSION, skill: "critical", label: "Critical nodes", context: null, persona: null,
    headline: "S2 is the most critical.", reason: null, interpretation: null,
    figures: [{ label: "A", text: "1", sub: null }],
    chart: { form: "bars", title: "t", bars: [{ label: "S2", text: "1", raw: 1, tone: "pick", note: null }], marker: null, caption: "c" },
    table: { title: "t", columns: ["Node"], rows: [["S2"]] },
    trust: { state: "analysis", text: "Source: …" },
    next_steps: [], method: [], method_summary: "0 steps", assumptions: [], runs: [],
  };
  assertEquals(answerViolations(base), []);
  const broken = (patch: Partial<AnswerCardData>) => answerViolations({ ...base, ...patch });
  assert(broken({ figures: [1, 2, 3, 4].map((i) => ({ label: `f${i}`, text: "1", sub: null })) }).length > 0, "four figures");
  assert(broken({ trust: { state: "stale", text: "Source: …" } }).length > 0, "stale without the words");
  assert(broken({ trust: { state: "exploratory", text: "Source: …" } }).length > 0, "exploratory without the word");
  assert(broken({ table: null }).length > 0, "a chart without its table");
  assert(broken({ table: { title: "t", columns: ["A", "B"], rows: [["only one"]] } }).length > 0, "a ragged table");
  assert(broken({ next_steps: [{ id: "x", label: "x", kind: "link", href: "//evil.example" }] }).length > 0, "a protocol-relative link");
  assert(broken({ next_steps: [{ id: "x", label: "x", kind: "send" }] }).length > 0, "a send with no message");
  assert(
    broken({ chart: { form: "bars", title: "t", bars: [{ label: "S2", text: "1", raw: Number.NaN, tone: "pick", note: null }], marker: null, caption: "c" } }).length > 0,
    "a bar placed on NaN",
  );
  assertEquals(answerPart({ ...base, table: null }, "test"), null);
  assertEquals(answerPart(base, "test")?.kind, "answer");
  // A payload of another version, or with no headline, is not one this build reads.
  assert(!isAnswerCard({ ...base, version: 2 }));
  assert(!isAnswerCard({ ...base, headline: "" }));
  assert(!isAnswerCard({ ...base, chart: { form: "pie" } }));
});

// ── the goldens: what the chat UI has to render ─────────────────────────────
//
// fixtures/answers/<name>.json is the card the server ships for one answer,
// produced by the REAL skill over the stub project. The client's tests and
// the review gallery render these files (src/components/chat/parts/
// __tests__/serverAnswers.test.tsx), so a server change that moves a card
// turns this suite red until the golden is rewritten, and the rewrite shows
// up in review.

const GOLDENS: Array<{ name: string; make: () => Promise<AnswerCardData | undefined> | AnswerCardData }> = [
  { name: "critical", make: async () => (await ask("which supplier is most critical?", {}, "risk-analyst")).card },
  { name: "critical-stale", make: async () => (await ask("which supplier is most critical?", { stale: true })).card },
  { name: "central-three", make: async () => (await ask("which node is most central?")).card },
  { name: "stress", make: async () => (await ask("rank suppliers by simulated impact", { stress: "current" }, "risk-analyst")).card },
  { name: "readiness", make: async () => (await ask("can I run my model?")).card },
  { name: "sweep", make: () => SWEEP() },
];

for (const g of GOLDENS) {
  Deno.test(`card · golden ${g.name}: the card the server ships is the one the UI is tested against`, async () => {
    const card = sound(await g.make());
    const file = new URL(`${g.name}.json`, DIR);
    const text = JSON.stringify(card, null, 2) + "\n";
    if (WRITE) {
      await Deno.mkdir(DIR, { recursive: true });
      await Deno.writeTextFile(file, text);
      return;
    }
    let golden: string;
    try {
      golden = await Deno.readTextFile(file);
    } catch {
      throw new Error(`fixtures/answers/${g.name}.json is missing — run with ANSWER_WRITE=1 to write it`);
    }
    assertEquals(text, golden, `fixtures/answers/${g.name}.json is stale — run with ANSWER_WRITE=1 and review the change`);
  });
}
