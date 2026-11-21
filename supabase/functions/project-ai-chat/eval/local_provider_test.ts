// Sovereign inference (ai-agents.md §25): the self-hosted rungs.
//
// euroFMX partners will not send supply chain data to a hosted AI provider, so
// the platform has to be able to drive a model on their own hardware. This is
// the deterministic tier for that path: no LLM, no network — `fetch` is stubbed,
// exactly as the rest of this suite runs offline.
//
// What it pins, in the order a deployment hits it:
//   1. an unconfigured rung is REFUSED, never silently served by another model
//      (§23.4 — no silent degradation; in a measurement it would be a lie)
//   2. a half-configured rung is refused too, BEFORE the turn starts, so a
//      missing variable is not reported later as a model failure
//   3. a configured rung reaches the local endpoint with the right model name
//   4. the resolved weights reach `ChatRunResult.model`, so a run can say what
//      produced it (T4 — a comparison that cannot name its weights is not a
//      measurement)
//   5. NO hosted provider is contacted on a local turn — the whole point

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { LOCAL_SLOT_ENV, MODEL_REGISTRY, resolveLocalSpec, runChat } from "../providers.ts";

const LOCAL_VARS = ["LOCAL_MODEL_BASE_URL", "LOCAL_MODEL_API_KEY", ...Object.values(LOCAL_SLOT_ENV)];

/** Hosts a sovereign deployment must never reach. */
const HOSTED_HOSTS = ["generativelanguage.googleapis.com", "api.openai.com", "api.deepseek.com"];

interface Seen { url: string; body: Record<string, unknown>; auth: string | null }

/** Run `fn` with `fetch` replaced by a stub that answers like an
 * OpenAI-compatible server and records what it was asked. */
async function withStubbedFetch(
  reply: string,
  fn: (seen: Seen[]) => Promise<void>,
): Promise<void> {
  const seen: Seen[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init?.headers ?? {});
    seen.push({
      url,
      body: JSON.parse(String(init?.body ?? "{}")),
      auth: headers.get("Authorization"),
    });
    return Promise.resolve(
      new Response(
        JSON.stringify({ choices: [{ message: { content: reply, tool_calls: [] } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  }) as typeof fetch;
  try {
    await fn(seen);
  } finally {
    globalThis.fetch = real;
  }
}

function clearLocalEnv(): void {
  for (const v of LOCAL_VARS) Deno.env.delete(v);
}

function configure(opts: { base?: string; small?: string; key?: string } = {}): void {
  clearLocalEnv();
  Deno.env.set("LOCAL_MODEL_BASE_URL", opts.base ?? "http://localhost:8000/v1");
  if (opts.small !== undefined) Deno.env.set("LOCAL_MODEL_SMALL", opts.small);
  if (opts.key !== undefined) Deno.env.set("LOCAL_MODEL_API_KEY", opts.key);
}

async function expectThrows(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
  throw new Error("expected the call to throw, but it resolved");
}

Deno.test("local rungs are registered and carry no hard-coded weights", () => {
  for (const slot of Object.keys(LOCAL_SLOT_ENV)) {
    const spec = MODEL_REGISTRY[slot];
    assert(spec, `${slot} missing from MODEL_REGISTRY`);
    assertEquals(spec.provider, "local");
    // The slot is stable; which model it serves is deployment config. A
    // hard-coded apiModel here would silently outlive the weights it names.
    assertEquals(spec.apiModel, "", `${slot} must not hard-code a model name`);
  }
});

Deno.test("an unconfigured endpoint is refused, not silently substituted", async () => {
  clearLocalEnv();
  const err = await expectThrows(() => runChat("local-small", "hello", [], null));
  assertStringIncludes(err.message, "LOCAL_MODEL_BASE_URL");
});

Deno.test("a rung with no model name is refused before the turn starts", async () => {
  configure({ small: undefined });
  const err = await expectThrows(() => runChat("local-small", "hello", [], null));
  // Names the variable the operator must set, and the slot it belongs to.
  assertStringIncludes(err.message, "LOCAL_MODEL_SMALL");
  assertStringIncludes(err.message, "local-small");
});

Deno.test("resolveLocalSpec folds the resolved weights into the label", () => {
  configure({ small: "qwen3-8b-instruct-q4_K_M" });
  const resolved = resolveLocalSpec(MODEL_REGISTRY["local-small"]);
  assertEquals(resolved.apiModel, "qwen3-8b-instruct-q4_K_M");
  // T4: a run must be able to say which weights produced it.
  assertStringIncludes(resolved.label, "qwen3-8b-instruct-q4_K_M");
});

Deno.test("a configured rung drives the local endpoint and nothing else", async () => {
  configure({ small: "qwen3-8b-instruct-q4_K_M" });
  await withStubbedFetch("the local model answered", async (seen) => {
    const res = await runChat("local-small", "hello", [], null);

    assertEquals(res.reply, "the local model answered");
    assert(seen.length > 0, "no request was made");

    for (const call of seen) {
      assertEquals(call.url, "http://localhost:8000/v1/chat/completions");
      // The weights the operator named — not the slot id.
      assertEquals(call.body.model, "qwen3-8b-instruct-q4_K_M");
      // Most local servers check nothing, but the header must be well-formed.
      assertEquals(call.auth, "Bearer local");
      for (const host of HOSTED_HOSTS) {
        assert(!call.url.includes(host), `a local turn reached ${host}`);
      }
    }

    // The reported model names the weights, so telemetry can bind the run.
    assertStringIncludes(String(res.model), "qwen3-8b-instruct-q4_K_M");
  });
});

Deno.test("a trailing slash on the base URL does not double up", async () => {
  configure({ base: "http://localhost:11434/v1/", small: "llama3.1:8b-instruct-q4_K_M" });
  await withStubbedFetch("ok", async (seen) => {
    await runChat("local-small", "hello", [], null);
    assertEquals(seen[0].url, "http://localhost:11434/v1/chat/completions");
  });
});

Deno.test("an explicit key is sent when the local server wants one", async () => {
  configure({ small: "mistral-small-3", key: "s3cret" });
  await withStubbedFetch("ok", async (seen) => {
    await runChat("local-small", "hello", [], null);
    assertEquals(seen[0].auth, "Bearer s3cret");
  });
  clearLocalEnv();
});
