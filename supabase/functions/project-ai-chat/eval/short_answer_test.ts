// The short form of an answer (ai-agents.md section 37): it says nothing the
// full answer does not, and never loses what kind of result it is.

import { assert, assertEquals } from "./harness/asserts.ts";
import type { BriefArm, DecisionBriefData } from "../../_shared/decisionBrief.ts";
import { isShortAnswer } from "../../_shared/shortAnswer.ts";
import { percents, shortOfBrief, shortOfCard, shortOfNoModel } from "../skills/short.ts";
import { parseRunChoice } from "../modelContext.ts";
import { matchSkill } from "../skills/index.ts";
import { AGENTS_WORDS } from "../../_shared/planningAgents.ts";

const arm = (role: BriefArm["role"], label: string, raw: number, recommended = false) =>
  ({ role, label, state: "done", recommended, value: { text: String(raw), raw, run_id: label } }) as BriefArm;
const brief = (over: Partial<DecisionBriefData> = {}) => ({
  outcome: "recommend", headline: "Recommend: Planning agents", reason: "It measurably improves fill rate.",
  trust: { mode: "exploratory", text: "EXPLORATORY", deviations: [] },
  question: { kpi: { key: "fill_rate", label: "fill rate", lower_is_better: false } },
  arms: [arm("baseline", "B", 0.9998), arm("reference", "No recovery", 0.8043), arm("strategy", "Planning agents", 1, true)],
  next_steps: [{ id: "lab", label: "Open", kind: "link", href: "/x" }, { id: "retry", label: "Run the missing arms again", kind: "send", message: "again" }],
  ...over,
}) as unknown as DecisionBriefData;
const of = (b: DecisionBriefData) => shortOfBrief(b)[0].data;

Deno.test("a recommendation is one sentence and two bars, from the brief's own figures", () => {
  const s = of(brief({ next_steps: [] }));
  assertEquals(s.text, "Let the planning agents respond.");
  assertEquals(s.bars?.rows, [{ label: "No response", text: "80%", fill: 0.8043 }, { label: "With the planning agents", text: "100%", fill: 1 }]);
  assertEquals(s.note, "Exploratory, not a validated result");
});

Deno.test("no recommendation: the headline with its reason, the disruption's bars, and the way on", () => {
  const s = of(brief({ outcome: "none_resolved", headline: "No strategy is resolved", reason: "The intervals include zero." }));
  assertEquals(s.text, "No strategy is resolved. The intervals include zero.");
  assertEquals(s.bars?.rows.map((r) => r.label), ["No disruption", "With the disruption"]);
  assertEquals(s.actions?.map((a) => a.id), ["retry"]);
});

Deno.test("a disruption moved in time is compared with the run it was moved from, not with no disruption", () => {
  const s = of(brief({ outcome: "impact_only", arms: [arm("baseline", "Original run (weeks 30\u201345)", 0.9), arm("reference", "With the disruption", 0.8)] }));
  assertEquals(s.bars?.rows.map((r) => r.label), ["Original run (weeks 30\u201345)", "With the change"]);
});

Deno.test("the trust line says the model and its deviations", () => {
  const s = of(brief({ trust: { mode: "model", text: 'follows Validated Model "Q4"', deviations: ["x"] } as never }));
  assertEquals(s.note, 'Follows Validated Model "Q4" \u00b7 1 protocol deviation');
});

Deno.test("a KPI that is no share keeps the brief's own text; a negative one gets no bars", () => {
  const cost = { kpi: { key: "total_cost", label: "total cost", lower_is_better: true } } as never;
  const s = of(brief({ question: cost, arms: [arm("reference", "No recovery", 4000), arm("strategy", "Buffer", 1000, true)] }));
  assertEquals(s.bars?.rows.map((r) => [r.text, r.fill]), [["4000", 1], ["1000", 0.25]]);
  assertEquals(of(brief({ question: cost, arms: [arm("reference", "No recovery", -1), arm("strategy", "Buffer", 1, true)] })).bars, undefined);
});

Deno.test("a percentage never hides a difference and never rounds up to 100%", () => {
  assertEquals(percents([0.8043, 1]), ["80%", "100%"]);
  assertEquals(percents([0.951, 0.954]), ["95.1%", "95.4%"]);
  assertEquals(percents([0.8, 0.9998]), ["80.00%", "99.98%"]);
});

Deno.test("the button of a project with no validated model is the user's explicit choice", () => {
  const a = shortOfNoModel()[0].data.actions![0];
  assertEquals(parseRunChoice(a.message!), { mode: "exploratory", extendHorizon: false, explicit: true });
});

Deno.test("the card's sentence says what was assumed for the user", () => {
  const s = shortOfCard(3, ["start week 14 (four weeks after the warm-up)", "a 4-week duration (the Lab's default)"])[0].data;
  assert(isShortAnswer(s));
  assertEquals([s.text, s.note], ["I will simulate 3 options.", "I assumed start week 14, a 4-week duration."]);
  assertEquals(shortOfCard(3, [], ["Kestrel"])[0].data.text, "I will simulate 3 options for the disruption of Kestrel.");
  assertEquals(shortOfCard(1, [])[0].data, { version: 1, text: "I will run one simulation." });
});

Deno.test("\"why did they refuse more?\" is about the agents only right after an answer about them", () => {
  const u = "Why did they refuse more?";
  const after = (content: string) => matchSkill({ utterance: u, history: [{ role: "assistant", content }] })?.skill.id;
  assertEquals(after("The planning agents exchanged 721 messages."), "refusal");
  assert(after("The upload was rejected.") !== "refusal");
  assert(!AGENTS_WORDS.test(u));
});
