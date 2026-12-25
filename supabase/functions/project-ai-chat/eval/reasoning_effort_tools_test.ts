// The live failure of 2026-12-24: gpt-5.5 answered 400, "function tools
// conflict with the requested 'reasoning_effort' in Chat Completions", so
// every question no skill claimed failed. With tools, that model is sent
// reasoning "none"; any other model that refuses its effort with tools is
// asked once more with "none". No provider is called: fetch is stubbed.

import { assert, assertEquals } from "./harness/asserts.ts";
import { openaiEffort, refusesReasoningEffort, runChat } from "../providers.ts";
import type { ToolContext } from "../tools.ts";
import { matchSkill } from "../skills/index.ts";

const CTX = { projectId: "p", userId: "u", supabase: {} } as unknown as ToolContext;
const OK = () => new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "OK" } }] }), { status: 200 });
const REFUSAL = JSON.stringify({ error: { message: "On this model, function tools conflict with the requested 'reasoning_effort' in Chat Completions.", type: "invalid_request_error", param: "reasoning_effort" } });

async function withFetch(reply: (n: number) => Response, body: () => Promise<unknown>): Promise<Array<Record<string, unknown>>> {
  const saved = { fetch: globalThis.fetch, key: Deno.env.get("OPENAI_API_KEY") };
  const sent: Array<Record<string, unknown>> = [];
  Deno.env.set("OPENAI_API_KEY", "test-key-not-real");
  globalThis.fetch = ((_i: string | URL | Request, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body ?? "{}")));
    return Promise.resolve(reply(sent.length));
  }) as typeof fetch;
  try {
    await body();
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.key === undefined) Deno.env.delete("OPENAI_API_KEY");
    else Deno.env.set("OPENAI_API_KEY", saved.key);
  }
  return sent;
}

Deno.test("the effort rule: gpt-5.5 with tools is 'none'; without tools, and every other model, keeps what was asked", () => {
  assertEquals(openaiEffort("gpt-5.5-2026-04-23", true, "low"), "none");
  assertEquals(openaiEffort("gpt-5.5-2026-04-23", false, "low"), "low");
  assertEquals(openaiEffort("gpt-5-mini", true, "low"), "low");
  assertEquals(openaiEffort("gpt-5", true, "minimal"), "minimal");
  assert(refusesReasoningEffort(400, REFUSAL));
  assert(!refusesReasoningEffort(500, REFUSAL));
  assert(!refusesReasoningEffort(400, "{\"error\":{\"message\":\"bad tool schema\"}}"));
});

Deno.test("gpt-5.5 with tools sends reasoning 'none' on the first request", async () => {
  const sent = await withFetch(OK, () => runChat("gpt-5.5", "hi", [], CTX, null, { system: "s" }));
  assertEquals(sent.length, 1);
  assert(Array.isArray(sent[0].tools) && (sent[0].tools as unknown[]).length > 0, "the request carries tools");
  assertEquals(sent[0].reasoning_effort, "none");
});

Deno.test("a model that refuses its effort with tools is asked once more with 'none', and answers", async () => {
  let reply = "";
  const sent = await withFetch((n) => (n === 1 ? new Response(REFUSAL, { status: 400 }) : OK()), async () => {
    reply = (await runChat("gpt-5-mini", "hi", [], CTX, null, { system: "s" })).reply;
  });
  assertEquals(sent.map((b) => b.reasoning_effort), ["low", "none"]);
  assertEquals(reply, "OK");
});

Deno.test("a refusal that persists is reported with the provider's words, after exactly one retry", async () => {
  let message = "";
  const sent = await withFetch(() => new Response(REFUSAL, { status: 400 }), async () => {
    try {
      await runChat("gpt-5-mini", "hi", [], CTX, null, { system: "s" });
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
  });
  assertEquals(sent.length, 2);
  assert(/request failed \(400\).*reasoning_effort/.test(message), message);
});

Deno.test("'the 3 most vulnerable suppliers' is the critical-node question, with its count", () => {
  for (const q of ["tell me the list of 3 most vulnerable suppliers", "which supplier is the riskiest?", "which suppliers are most exposed?"]) {
    const hit = matchSkill({ utterance: q, history: [] });
    assertEquals(hit?.skill.id, "critical", q);
  }
  const hit = matchSkill({ utterance: "tell me the list of 3 most vulnerable suppliers", history: [] });
  assertEquals((hit!.match as { topN: number | null; echelon: string | null }).topN, 3);
});
