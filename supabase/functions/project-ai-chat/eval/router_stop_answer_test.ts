// An answer to a Validated Model stop carries its question (round 2 of the
// 2026-12-04 demo, ai-agents.md §27.8 decision 3, §30.3-4).
//
// A stop asks the user to choose how a run is made: "run as validated", "run
// as exploratory", or re-validate. On the skill path the answer reaches the
// skill joined to the question it answers (skills/index.ts matchSkill). On the
// LLM path it reached the Experiment Designer ALONE — "run as validated", with
// no scenario — because the agent turn is stateless (§3.4-5) and the router
// classified the two words fresh. resolveRoutedUtterance now joins the user's
// earlier ask to a short run choice that answers the assistant's stop, so the
// agent turn receives the scenario and the choice together.
//
// The stops here are decideRun's own messages, built by the rule itself, so a
// change to their wording that stops offering the choices in the words the
// answer parser reads turns these red.

import { assertEquals } from "./harness/asserts.ts";
import { resolveRoutedUtterance } from "../router.ts";
import { decideRun, type ModelContext, parseRunChoice } from "../modelContext.ts";

const ASK = "draft a run with S1 down from week 30 for two weeks";

/** A model in force the project's policies no longer match. */
function drifted(offer: ModelContext["offer"]): ModelContext {
  return {
    card: { id: "88888888-8888-4888-8888-888888888801", status: "active", verdict: "validated", name: "Q4 baseline" },
    name: "Q4 baseline",
    protocol: { replications: 8, horizon_weeks: 52 },
    drift: offer?.kind === "moved" ? ["data"] : ["policy"],
    offer,
    evidenceScenario: null,
    evidenceRunId: null,
    horizonDays: 364,
  };
}

function stopOf(model: ModelContext, choice: Parameters<typeof decideRun>[1]): string {
  const d = decideRun(model, choice);
  if (d.kind !== "stop") throw new Error(`precondition: the rule stops (${JSON.stringify(d)})`);
  return d.message;
}

const NONE = { mode: null, extendHorizon: false } as const;
/** "Before I set this up: ... How do you want to run it?" */
const DRIFT_STOP = stopOf(drifted({ kind: "faithful" }), NONE);
/** A model whose data moved and that records no data version: "run as validated" is not possible. */
const NOT_REPLAYABLE = drifted({ kind: "moved", replayable: false, note: "" });
const CANNOT_REPLAY = stopOf(NOT_REPLAYABLE, { mode: "model", extendHorizon: false });
/** No model at all. */
const NO_MODEL = stopOf({ ...drifted(null), card: null, drift: [] }, NONE);

Deno.test("an answer to a model stop is routed WITH the ask it answers", () => {
  const history = [{ role: "user", content: ASK }, { role: "assistant", content: DRIFT_STOP }];
  for (const answer of ["run as validated", "Run as exploratory", "run it as exploratory please", "use the validated model"]) {
    assertEquals(resolveRoutedUtterance(answer, history), `${ASK} — ${answer}`, `"${answer}"`);
  }
});

Deno.test("the other stops join their answer too: no model, and a model that cannot be replayed", () => {
  for (const stop of [NO_MODEL, CANNOT_REPLAY]) {
    const history = [{ role: "user", content: ASK }, { role: "assistant", content: stop }];
    assertEquals(resolveRoutedUtterance("run it anyway as exploratory", history), `${ASK} — run it anyway as exploratory`, stop.slice(0, 60));
  }
});

Deno.test("a second answer joins the ASK, not the first answer: ask, stop, answer, stop, answer", () => {
  const history = [
    { role: "user", content: ASK },
    { role: "assistant", content: DRIFT_STOP },
    { role: "user", content: "run as validated" },
    { role: "assistant", content: CANNOT_REPLAY },
  ];
  assertEquals(resolveRoutedUtterance("run it as exploratory", history), `${ASK} — run it as exploratory`);
});

Deno.test("an ask that itself carries run words is the ask the answer joins, not a message before it", () => {
  // No model: "with the current data" answers a drift question and asks for
  // nothing here (guardrails-F2), so this ask meets the no-model stop.
  const dataAsk = "simulate S1 down from week 30 for two weeks with the current data";
  const noModel = { ...drifted(null), card: null, drift: [] };
  assertEquals(decideRun(noModel, parseRunChoice(dataAsk)).kind, "stop", "precondition: the ask itself stops");
  const h1 = [
    { role: "user", content: "what is the fill rate of the baseline?" },
    { role: "assistant", content: "Fill rate in the baseline is 0.97." },
    { role: "user", content: dataAsk },
    { role: "assistant", content: NO_MODEL },
  ];
  assertEquals(resolveRoutedUtterance("run it anyway as exploratory", h1), `${dataAsk} — run it anyway as exploratory`);
  // A model that cannot be replayed: the ask named the validated model, and the stop says it can't be run so.
  const modelAsk = "draft a run of the validated model with S1 down from week 30 for two weeks";
  assertEquals(decideRun(NOT_REPLAYABLE, parseRunChoice(modelAsk)).kind, "stop", "precondition: the ask itself stops");
  const h2 = [{ role: "user", content: modelAsk }, { role: "assistant", content: CANNOT_REPLAY }];
  assertEquals(resolveRoutedUtterance("run it as exploratory", h2), `${modelAsk} — run it as exploratory`);
});

Deno.test("nothing is joined unless the message is only a run choice answering a stop", () => {
  const stopped = [{ role: "user", content: ASK }, { role: "assistant", content: DRIFT_STOP }];
  // Not a run choice: a fresh ask.
  assertEquals(resolveRoutedUtterance("what is the fill rate of the baseline?", stopped), "what is the fill rate of the baseline?");
  // A run choice inside a long, new ask: classified as itself.
  const long = `what happens if supplier S2 is down from week 12 for three weeks and the backup supplier is late, ${"x".repeat(80)} run as exploratory`;
  assertEquals(resolveRoutedUtterance(long, stopped), long);
  // A run choice after an answer that asked nothing.
  const answered = [{ role: "user", content: ASK }, { role: "assistant", content: "Fill rate in the baseline is 0.97." }];
  assertEquals(resolveRoutedUtterance("run as validated", answered), "run as validated");
  // The stop is not the latest assistant message.
  const moved = [...stopped, { role: "user", content: "what is the fill rate?" }, { role: "assistant", content: "0.97." }];
  assertEquals(resolveRoutedUtterance("run as validated", moved), "run as validated");
  // No ask before the stop.
  assertEquals(resolveRoutedUtterance("run as validated", [{ role: "assistant", content: DRIFT_STOP }]), "run as validated");
  // "do it" keeps its own rule (§6.2 step 3).
  assertEquals(resolveRoutedUtterance("do it", stopped), ASK);
});
