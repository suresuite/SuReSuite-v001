// The study's recorder (record_study_decision.ts) goes through providers.ts and
// refuses anything it should not send. No test here reaches a provider.
import { assert, assertEquals, assertRejects, assertStringIncludes } from "./harness/asserts.ts";

function assertThrows(fn: () => unknown, _kind: unknown, needle: string) {
  let message: string | null = null;
  try { fn(); } catch (e) { message = (e as Error).message; }
  assert(message !== null, `expected a throw containing "${needle}"`);
  assertStringIncludes(message!, needle);
}
import { parseRequest, recordDecision } from "./record_study_decision.ts";

Deno.test("study recorder: a request needs a system prompt and a user message", () => {
  assertThrows(() => parseRequest('{"system":"","user":"x"}'), Error, "no system prompt");
  assertThrows(() => parseRequest('{"system":"x","user":" "}'), Error, "no user message");
  assertEquals(parseRequest('{"system":"s","user":"u"}').model_id, undefined);
});

Deno.test("study recorder: only a model the platform knows", () => {
  assertThrows(() => parseRequest('{"model_id":"made-up-model","system":"s","user":"u"}'), Error, "not a model the platform knows");
  assertEquals(parseRequest('{"model_id":"gpt-5","system":"s","user":"u"}').model_id, "gpt-5");
});

Deno.test("study recorder: without a key it fails and invents no answer", async () => {
  const had = Deno.env.get("OPENAI_API_KEY");
  Deno.env.delete("OPENAI_API_KEY");
  try {
    const err = await assertRejects(() => recordDecision({ system: "s", user: "u" }));
    assertStringIncludes(err.message, "OPENAI_API_KEY is not configured");
  } finally {
    if (had !== undefined) Deno.env.set("OPENAI_API_KEY", had);
  }
});
