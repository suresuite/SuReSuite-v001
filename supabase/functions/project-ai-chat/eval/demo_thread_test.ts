// The four questions of the demo in ONE thread (ai-agents.md section 38), over
// the runs the real engine made of a local copy of the demo project.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { demoThread, FOUR, QUESTIONS, RUN } from "./harness/demo_thread.ts";
import { matchSkill } from "../skills/index.ts";
import type { BriefAction } from "../../_shared/decisionBrief.ts";

type Data = { runs: Array<{ id: string }>; next_steps: BriefAction[]; headline?: string; trust: { state?: string; text: string } };
const { messages, answers } = await demoThread();
const answer = (n: number) => messages[2 * n - 1];
const data = (n: number) => (answer(n).parts as Array<{ data: Data }>)[0].data;

Deno.test("each question gets its skill and an answer, and no run is started", () => {
  assertEquals(answers.map((a) => [a.skill, a.outcome, a.proposed]), [
    ["describe", "described", false], ["decide", "answered", false], ["order", "answered", false], ["invest", "answered", false],
  ]);
});

Deno.test("each answer names its run, and question 3 reads the run of question 2's disruption", () => {
  assertEquals(data(1).runs, []);
  assertEquals(new Set(data(2).runs.map((r) => r.id)), new Set(Object.entries(RUN).filter(([k]) => k !== "agents").map(([, v]) => v)));
  assertEquals(data(3).runs.map((r) => r.id), [RUN.agents]);
  assertStringIncludes(data(3).trust.text, `run ${RUN.agents.slice(0, 8)} (one replication, Kestrel Microsystems disrupted in weeks 30\u201345), the disruption you asked about`);
  assertEquals(data(3).trust.state, "exploratory");
  assertStringIncludes(answer(4).content, "Source: stress test of 2026-12-25");
});

Deno.test("under each answer the next question is a button, and its skill claims it", () => {
  const sent = (n: number) => data(n).next_steps.filter((s) => s.kind === "send").map((s) => String(s.message));
  const face = (answer(2).parts as Array<{ kind: string; data: Data & { actions?: BriefAction[] } }>).find((p) => p.kind === "short")?.data.actions ?? [];
  assert(face.some((a) => a.message === "Why did procurement order from Orrin Semiconductor?"), "the short answer 2 hides the next question");
  const next: Array<[number, string, string]> = [
    [1, "What if Kestrel Microsystems is disrupted for 16 weeks from week 30, and what should we do?", "decide"],
    [2, "Why did procurement order from Orrin Semiconductor?", "order"],
    [3, "I have \u20ac5,000 for resilience. Where should I invest?", "invest"],
  ];
  for (const [n, text, skill] of next) {
    assert(sent(n).includes(text), `${n}: ${sent(n).join(" | ")}`);
    assertEquals(matchSkill({ utterance: text, history: [] })?.skill.id, skill, text);
  }
});

Deno.test("the thread the Replay page plays is what the skills say, word for word", async () => {
  const saved = JSON.parse(await Deno.readTextFile(new URL("thread.json", FOUR)));
  assertEquals(saved, JSON.parse(JSON.stringify(messages)), "run: deno run -A harness/demo_thread.ts");
  assertEquals(saved.filter((m: { role: string }) => m.role === "user").map((m: { content: string }) => m.content), QUESTIONS);
});
