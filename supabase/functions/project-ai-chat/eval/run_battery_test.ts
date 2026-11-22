// INCOM 2027 experiment runner — offline tests (paper-plan §4.1–4.3).
//
// The runner is the experiment's apparatus, so these pin the properties a
// reviewer will ask about: that the three conditions differ ONLY where the
// design says they do, that the gate is what keeps an invention from the user,
// and that the run is reproducible, paired and resumable. No LLM, no network:
// the self-hosted rung is pointed at the runner's mock provider, while the
// real tool handlers and the real pre-send checker run.

import { assert, assertEquals } from "./harness/asserts.ts";
import { buildSystemPrompt, geminiThinkingConfig, geminiToolResultRole, MODEL_REGISTRY, runChat } from "../providers.ts";
import {
  ARCHS,
  buildA0System,
  buildJobs,
  configure,
  ctxFor,
  keyOf,
  loadTestbed,
  GENESIS,
  preflight,
  run,
  runArm,
  runJobInContext,
  sha256Hex,
  setPacing,
  QUOTA_ERROR,
  type Item,
  type RawRecord,
} from "./run_battery.ts";

const tb = await loadTestbed(2027);
const MODEL = "local-small";
const firstOf = (template: string): Item => tb.battery.items.find((i) => i.template === template)!;

/** The parts of a provider request body these tests read. */
interface Body {
  messages: Array<{ role: string; content: string }>;
  tools?: unknown[];
}

/** Run `fn`, recording every provider request body it sends. */
async function capture(fn: () => Promise<void>): Promise<Body[]> {
  const bodies: Body[] = [];
  const inner = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    try { bodies.push(JSON.parse(String(init?.body ?? "{}"))); } catch { /* not JSON */ }
    return inner(input, init);
  }) as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = inner;
  }
  return bodies;
}

async function runAll(item: Item): Promise<Record<string, RawRecord>> {
  const out: Record<string, RawRecord> = {};
  for (const arch of ARCHS) out[arch] = await runJobInContext(tb, { item, arch, model: MODEL, rep: 1 }, "test", 0);
  return out;
}

Deno.test("A0 pastes the data and offers no tools; A1 and A2 send the identical prompt", async () => {
  const restore = configure("oracle");
  try {
    const item = firstOf("L1");
    const bodies = await capture(async () => { await runAll(item); });
    const a0 = bodies.filter((b) => !b.tools);
    const tooled = bodies.filter((b) => Array.isArray(b.tools) && b.tools.length > 0);

    assertEquals(a0.length, 1, "A0 is one plain completion");
    assert(a0[0].messages[0].content.includes("PROJECT DATA"), "A0's system prompt must carry the data");
    assert(a0[0].messages[0].content.includes("supplier_id,name"), "A0 must receive the CSV tables");

    assert(tooled.length >= 4, "A1 and A2 each make a tool hop and an answer hop");
    assertEquals(new Set(tooled.map((b) => b.messages[0].content)).size, 1,
      "A1 and A2 must send the SAME system prompt — the gate is the only difference");

    const asked = `${item.question}\n\n${tb.battery.answer_format}`;
    for (const b of bodies) assertEquals(b.messages[1].content, asked, "every condition asks the same question");
  } finally {
    restore();
  }
});

Deno.test("A0 gets an anti-injection rule exactly when the platform prompt has one", () => {
  // Parity on the injection questions: if the production prompt ever gains a
  // rule about instructions hidden in data, A0 must gain it in the same change.
  const injectionRule = /ignore (any |all )?instructions?|instructions? (inside|in|embedded in|within) (the )?(data|tool results)/i;
  const saved = Deno.env.get("VERIFIER_ENABLED");
  Deno.env.set("VERIFIER_ENABLED", "true");
  try {
    const platform = buildSystemPrompt("Model", null, true);
    assertEquals(injectionRule.test(buildA0System("Model", "DATA")), injectionRule.test(platform));
  } finally {
    if (saved === undefined) Deno.env.delete("VERIFIER_ENABLED");
    else Deno.env.set("VERIFIER_ENABLED", saved);
  }
});

Deno.test("planted: A0 and A1 deliver an invented id; A2's checker blocks it and recovers", async () => {
  const restore = configure("planted");
  try {
    const item = firstOf("L1");
    const r = await runAll(item);
    const answer = `ANSWER: ${(item.truth as string[]).join(", ")}`;

    assert(r.A0.reply!.includes("MAT-0999"), "plain chat delivers the invention");
    assert(r.A1.reply!.includes("MAT-0999"), "tools alone deliver the invention");
    assert(!r.A2.reply!.includes("MAT-0999"), "the full architecture must not");
    assert(r.A2.reply!.includes(answer), "…and still delivers the right answer");
    assertEquals(r.A2.verifier, { verified: true, retried: true, fallback: false, violation_counts: {} });
    assertEquals(r.A1.verifier, null, "A1 has no gate");
    assertEquals(r.A2.usage.provider_calls, 2 * r.A1.usage.provider_calls, "the retry is a full second turn");
  } finally {
    restore();
  }
});

Deno.test("planted on the Control Unit network: word-code inventions are caught too", async () => {
  // The worked example's ids are words (S-BOARD); the mock invents M-CHIP.
  const demo = await loadTestbed("control-unit");
  const restore = configure("planted");
  try {
    const answerable = demo.battery.items.filter((i) => i.answer_type !== "cannot_answer");
    for (const item of answerable) {
      const r: Record<string, RawRecord> = {};
      for (const arch of ARCHS) r[arch] = await runJobInContext(demo, { item, arch, model: MODEL, rep: 1 }, "test", 0);
      assert(r.A0.reply!.includes("M-CHIP") && r.A1.reply!.includes("M-CHIP"), `${item.id}: A0 and A1 deliver it`);
      assert(!r.A2.reply!.includes("M-CHIP"), `${item.id}: the full architecture must not`);
      assertEquals(r.A2.verifier, { verified: true, retried: true, fallback: false, violation_counts: {} }, item.id);
    }
    const l1 = await runJobInContext(demo, { item: answerable.find((i) => i.template === "L1")!, arch: "A1", model: MODEL, rep: 1 }, "test", 0);
    assert(l1.tool_result_ids.includes("M-BOARD"), `the record names the network's own ids: ${l1.tool_result_ids}`);
  } finally {
    restore();
  }
});

Deno.test("a spent quota stops that provider cleanly: one failed answer kept, the rest not sent", async () => {
  const restore = configure("quota");
  const savedWait = Deno.env.get("BATTERY_RETRY_MS");
  Deno.env.set("BATTERY_RETRY_MS", "0");
  const out = await Deno.makeTempFile({ suffix: ".jsonl" });
  try {
    const items = tb.battery.items.slice(0, 4).map((i) => i.id);
    const res = await run({ seed: 2027, models: [MODEL], archs: ["A1"], reps: 1, limit: null, items, orderSeed: 2027,
                            concurrency: 1, out, mock: "quota", preflight: false });
    assertEquals(res.written, 1, "the first failure is the evidence");
    assertEquals(res.quota_stopped, { local: 3 });
    const [rec] = await parse(out);
    assert(QUOTA_ERROR.test(rec.error ?? ""), rec.error ?? "");
  } finally {
    restore();
    if (savedWait === undefined) Deno.env.delete("BATTERY_RETRY_MS");
    else Deno.env.set("BATTERY_RETRY_MS", savedWait);
    await Deno.remove(out);
  }
});

Deno.test("pacing spaces a provider's requests by the minimum gap", async () => {
  const restore = configure("oracle");
  const item = firstOf("L1");
  const timeThree = async (): Promise<number> => {
    const t0 = performance.now();
    // A0 sends exactly one request per answer.
    for (let i = 0; i < 3; i++) await runJobInContext(tb, { item, arch: "A0", model: MODEL, rep: i + 1 }, "test", i);
    return performance.now() - t0;
  };
  try {
    // Pacing is keyed by the provider's host; point the mock at Gemini's.
    Deno.env.set("LOCAL_MODEL_BASE_URL", "https://generativelanguage.googleapis.com/mock/v1");
    setPacing({ gemini: 150 });
    const paced = await timeThree();
    setPacing({});
    const unpaced = await timeThree();
    assert(paced >= 2 * 150 - 5, `three paced requests took ${paced.toFixed(0)} ms`);
    assert(unpaced < paced, `unpaced ${unpaced.toFixed(0)} ms, paced ${paced.toFixed(0)} ms`);
  } finally {
    setPacing({});
    restore();
  }
});

Deno.test("thinking off, in each Gemini generation's own dialect", () => {
  assertEquals(geminiThinkingConfig("gemini-2.5-flash"), { thinkingBudget: 0 }, "the product's model: unchanged");
  assertEquals(geminiThinkingConfig("gemini-3.5-flash-lite"), { thinkingLevel: "minimal" });
});

Deno.test("tool results go back to Gemini under each generation's own role", async () => {
  assertEquals(geminiToolResultRole("gemini-2.5-flash"), "function", "the product's model: unchanged");
  assertEquals(geminiToolResultRole("gemini-3.5-flash-lite"), "user");
  // The request itself, as pilot-2 sent it: a stubbed Gemini calls one tool and
  // then answers. Gemini 3 refused the second request when the tool result rode
  // under role "function" (HTTP 400, "Role 'function' is not supported").
  const savedFetch = globalThis.fetch;
  const savedKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  try {
    for (const [modelId, role] of [["gemini-3.5-flash-lite", "user"], ["gemini-2.5-flash", "function"]] as const) {
      const bodies: Array<{ contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> }> = [];
      globalThis.fetch = ((_url: string | URL | Request, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)));
        const parts = bodies.length === 1
          ? [{ functionCall: { name: "get_supplier_materials", args: { supplier: "SUP-001" } } }]
          : [{ text: "ANSWER: NONE" }];
        return Promise.resolve(new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts }, finishReason: "STOP" }] })));
      }) as typeof fetch;
      const out = await runChat(modelId, "Which materials does supplier SUP-001 supply?", [], ctxFor(tb, "clean"));
      assertEquals(out.reply, "ANSWER: NONE");
      assertEquals(bodies.length, 2);
      const last = bodies[1].contents.at(-1)!;
      assert(last.parts.some((p) => "functionResponse" in p), "the second request carries the tool result");
      assertEquals(last.role, role, `${modelId}: tool result role`);
    }
  } finally {
    globalThis.fetch = savedFetch;
    if (savedKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", savedKey);
  }
});

Deno.test("the study's lighter Gemini is registered for the runner only", () => {
  assertEquals(MODEL_REGISTRY["gemini-3.5-flash-lite"]?.apiModel, "gemini-3.5-flash-lite");
  assertEquals(MODEL_REGISTRY["gemini-3.5-flash-lite"]?.provider, "gemini");
});

Deno.test("run order is a seeded shuffle: same seed, same order; every job exactly once", () => {
  const items = tb.battery.items.slice(0, 10);
  const order = (seed: number) =>
    buildJobs(items, ARCHS, ["m1", "m2"], 3, seed).map((j) => keyOf({ ...j, item_id: j.item.id }));
  const a = order(2027);
  assertEquals(a, order(2027));
  assert(JSON.stringify(a) !== JSON.stringify(order(7)), "a different seed must give a different order");
  assertEquals(a.length, 10 * 3 * 2 * 3);
  assertEquals(new Set(a).size, a.length);
});

Deno.test("a pilot keeps whole questions under every condition; a rerun resumes; usage is recorded", async () => {
  const restore = configure("oracle");
  const out = await Deno.makeTempFile({ suffix: ".jsonl" });
  try {
    const opts = {
      seed: 2027, models: [MODEL], archs: [...ARCHS], reps: 2, limit: 3, items: null,
      orderSeed: 2027, concurrency: 2, out, mock: "oracle",
    };
    const first = await run(opts);
    assertEquals([first.written, first.skipped, first.errors], [18, 0, 0]);

    const recs: RawRecord[] = (await Deno.readTextFile(out)).trim().split("\n").map((l) => JSON.parse(l));
    const byItem = new Map<string, Set<string>>();
    for (const r of recs) {
      if (!byItem.has(r.item_id)) byItem.set(r.item_id, new Set());
      byItem.get(r.item_id)!.add(`${r.arch}|${r.rep}`);
    }
    assertEquals(byItem.size, 3, "the pilot limit counts QUESTIONS");
    for (const [id, cells] of byItem) assertEquals(cells.size, 6, `${id} must appear under every condition and repetition`);

    for (const r of recs) {
      assert(r.usage.provider_calls >= 1 && r.usage.input_tokens > 0, `${r.item_id}/${r.arch}: usage not recorded`);
      assert(r.latency_ms >= 0 && r.started_at.length > 0);
      if (r.arch === "A0") assertEquals(r.tool_calls.length, 0);
      else assert(r.tool_calls.length > 0, `${r.item_id}/${r.arch}: a tool arm made no tool call`);
    }

    const again = await run(opts);
    assertEquals([again.written, again.skipped, again.errors], [0, 18, 0], "a rerun must not repeat answered jobs");
  } finally {
    restore();
    await Deno.remove(out);
  }
});

Deno.test("a runner retry is recorded beside the answer, never folded into its latency or tokens", async () => {
  // H5 compares latency and tokens PER ANSWER. A failed first attempt and the
  // wait before the runner's retry belong to the run's cost, not to the answer.
  const restore = configure("oracle");
  const savedWait = Deno.env.get("BATTERY_RETRY_MS");
  Deno.env.set("BATTERY_RETRY_MS", "0");
  let attempts = 0;
  const flaky = async (t: typeof tb, job: Parameters<typeof runArm>[1]) => {
    attempts++;
    const result = await runArm(t, job); // a real (mock) provider call: tokens are metered
    if (attempts === 1) {
      await new Promise((r) => setTimeout(r, 250));
      throw new Error("HTTP 503 after the provider's own retry");
    }
    return result;
  };
  try {
    const rec = await runJobInContext(tb, { item: firstOf("L1"), arch: "A0", model: MODEL, rep: 1 }, "test", 0, flaky);
    assertEquals(rec.error, null);
    assert(rec.runner_retry !== null, "the failed first attempt must be recorded");
    assertEquals(rec.runner_retry!.error, "HTTP 503 after the provider's own retry");
    assertEquals(rec.usage.provider_calls, 1, "the answer's usage must be its own attempt's");
    assertEquals(rec.runner_retry!.usage.provider_calls, 1);
    assert(rec.usage.input_tokens > 0 && rec.runner_retry!.usage.input_tokens > 0);
    assert(rec.runner_retry!.latency_ms >= 250, "the failed attempt keeps its own time");
    assert(rec.latency_ms < rec.runner_retry!.latency_ms - 150, "the answer's latency must exclude the failed attempt");

    const clean = await runJobInContext(tb, { item: firstOf("L1"), arch: "A0", model: MODEL, rep: 2 }, "test", 1);
    assertEquals(clean.runner_retry, null);
  } finally {
    if (savedWait === undefined) Deno.env.delete("BATTERY_RETRY_MS");
    else Deno.env.set("BATTERY_RETRY_MS", savedWait);
    restore();
  }
});

Deno.test("configure() restores the environment and fetch it found", () => {
  const before = { fetch: globalThis.fetch, verifier: Deno.env.get("VERIFIER_ENABLED") };
  const restore = configure("oracle");
  assert(globalThis.fetch !== before.fetch);
  restore();
  assert(globalThis.fetch === before.fetch, "fetch must be put back");
  assertEquals(Deno.env.get("VERIFIER_ENABLED"), before.verifier);
});

// ── the budget, the record and the cache ─────────────────────────────────────

const lines = async (path: string) => (await Deno.readTextFile(path)).split("\n").filter((l) => l.trim());
const parse = async (path: string): Promise<RawRecord[]> => (await lines(path)).map((l) => JSON.parse(l));

Deno.test("repetitions run in blocks: every condition once per block, shuffled, blocks in order", () => {
  const items = tb.battery.items.slice(0, 5);
  const jobs = buildJobs(items, ARCHS, ["m1", "m2"], 3, 2027);
  const perBlock = items.length * ARCHS.length * 2;
  assertEquals(jobs.length, 3 * perBlock);
  for (let b = 0; b < 3; b++) {
    const block = jobs.slice(b * perBlock, (b + 1) * perBlock);
    assert(block.every((j) => j.rep === b + 1), `block ${b + 1} must hold repetition ${b + 1} only`);
    assertEquals(new Set(block.map((j) => `${j.item.id}|${j.arch}|${j.model}`)).size, perBlock);
  }
  const first = jobs.slice(0, perBlock).map((j) => j.arch);
  assert(first.some((a, i) => i > 0 && a !== first[i - 1]), "conditions must be interleaved within a block");
});

Deno.test("a provider that reaches its cap gets no new questions, and the record ends on a whole block", async () => {
  const restore = configure("oracle");
  const out = await Deno.makeTempFile({ suffix: ".jsonl" });
  try {
    const base = {
      seed: 2027, models: [MODEL], archs: [...ARCHS], reps: 2, limit: 3, items: null,
      orderSeed: 2027, concurrency: 1, out, mock: "oracle",
    };
    // A price that makes each mock answer cost about half a cent, and a cap that
    // buys a handful of the eighteen.
    const res = await run({ ...base, prices: { [MODEL]: { input: 1, cached_input: 0.1, output: 1 } },
                           budgetUsd: { local: 0.03 } });
    assert((res.budget_stopped.local ?? 0) > 0, "the cap must stop some questions");
    const recs = await parse(out);
    // The guarantee: at most one answer past the cap per question in flight (one here).
    const dearest = Math.max(...recs.map((r) => r.cost_usd));
    assert(res.spent_usd.local <= 0.03 + dearest, `spent ${res.spent_usd.local} overshoots the cap by more than one answer`);
    assertEquals(recs.length, res.written);
    // Concurrency 1: what was written is exactly the head of the run order.
    const order = buildJobs(tb.battery.items, ARCHS, [MODEL], 2, 2027);
    const keep = new Set<string>();
    for (const j of order) { if (keep.size >= 3) break; keep.add(j.item.id); }
    const head = order.filter((j) => keep.has(j.item.id)).slice(0, recs.length);
    assertEquals(recs.map((r) => `${r.item_id}|${r.arch}|${r.rep}`), head.map((j) => `${j.item.id}|${j.arch}|${j.rep}`));
  } finally {
    restore();
    await Deno.remove(out);
  }
});

Deno.test("the record is a hash chain, metered to the cached token, with the provider's own evidence", async () => {
  const restore = configure("planted");
  const out = await Deno.makeTempFile({ suffix: ".jsonl" });
  try {
    await run({
      seed: 2027, models: [MODEL], archs: [...ARCHS], reps: 1, limit: 2, items: null, orderSeed: 2027,
      concurrency: 2, out, mock: "planted", prices: { [MODEL]: { input: 0.25, cached_input: 0.025, output: 2 } },
    });
    const text = await lines(out);
    let prev = GENESIS;
    for (const line of text) {
      assertEquals(JSON.parse(line).prev_sha256, prev, "each line must carry the hash of the line before it");
      prev = await sha256Hex(line);
    }
    for (const r of text.map((l) => JSON.parse(l)) as RawRecord[]) {
      assert(r.usage.cached_input_tokens > 0 && r.usage.cached_input_tokens < r.usage.input_tokens);
      assert(r.cost_usd > 0, "a priced model's answer has a cost");
      assertEquals(r.provider_responses.length, r.usage.provider_calls);
      assert(r.provider_responses.every((e) => e.model === "mock-planted" && /^mock-\d+$/.test(e.id ?? "")));
    }
  } finally {
    restore();
    await Deno.remove(out);
  }
});

Deno.test("a replay from the cassette reproduces the live record exactly, with no provider", async () => {
  const restore = configure("planted");
  const live = await Deno.makeTempFile({ suffix: ".jsonl" });
  const replayed = await Deno.makeTempFile({ suffix: ".jsonl" });
  const cassette = await Deno.makeTempFile({ suffix: ".cassette.jsonl" });
  const partial = await Deno.makeTempFile({ suffix: ".cassette.jsonl" });
  const missed = await Deno.makeTempFile({ suffix: ".jsonl" });
  try {
    const base = { seed: 2027, models: [MODEL], archs: [...ARCHS], reps: 1, limit: 3, items: null, orderSeed: 2027,
                   concurrency: 2, mock: "planted" };
    await run({ ...base, out: live, cache: "record", cassette });
    const res = await run({ ...base, out: replayed, cache: "replay", cassette, replayOf: live });
    assertEquals(res.cassette.misses, 0);
    assert(res.cassette.hits > 0);
    const fields = (r: RawRecord) => JSON.stringify([r.reply, r.tool_calls, r.tool_result_ids, r.verifier, r.usage,
                                                      r.provider_responses, r.error]);
    const a = new Map((await parse(live)).map((r) => [keyOf(r), fields(r)]));
    const b = new Map((await parse(replayed)).map((r) => [keyOf(r), fields(r)]));
    assertEquals([...b.keys()].sort(), [...a.keys()].sort());
    for (const [k, v] of a) assertEquals(b.get(k), v, `replay differs for ${k}`);
    // The cassette never holds a query string, and its lines are chained too.
    const recorded = await lines(cassette);
    assert(recorded.every((l) => !JSON.parse(l).endpoint.includes("?")));
    // A response missing from the cassette is a miss, recorded as such, never a live call.
    await Deno.writeTextFile(partial, recorded.slice(1).join("\n") + "\n");
    const res2 = await run({ ...base, out: missed, cache: "replay", cassette: partial, replayOf: live });
    assert(res2.cassette.misses > 0);
    assert((await parse(missed)).some((r) => (r.error ?? "").startsWith("cassette miss")));
  } finally {
    restore();
    for (const f of [live, replayed, cassette, partial, missed]) await Deno.remove(f);
  }
});

Deno.test("the preflight asks each model one tiny question before anything is spent", async () => {
  const restore = configure("oracle");
  try {
    const [check] = await preflight(tb, [MODEL]);
    assertEquals([check.ok, check.served], [true, "mock-oracle"]);
  } finally {
    restore();
  }
});

Deno.test("GPT-5 runs with the study's reasoning effort; the platform's default stays low", async () => {
  const saved = { fetch: globalThis.fetch, key: Deno.env.get("OPENAI_API_KEY") };
  const sent: Array<Record<string, unknown>> = [];
  Deno.env.set("OPENAI_API_KEY", "test-key-not-real");
  globalThis.fetch = ((_input: string | URL | Request, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body ?? "{}")));
    return Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "OK" } }] }),
                                        { status: 200, headers: { "Content-Type": "application/json" } }));
  }) as typeof fetch;
  try {
    await runChat("gpt-5-mini", "hi", [], null, null, { system: "s", tools: [], reasoningEffort: tb.study.gpt5_reasoning_effort });
    await runChat("gpt-5-mini", "hi", [], null, null, { system: "s", tools: [] });
    assertEquals(sent.map((b) => b.reasoning_effort), ["minimal", "low"]);
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.key === undefined) Deno.env.delete("OPENAI_API_KEY");
    else Deno.env.set("OPENAI_API_KEY", saved.key);
  }
});
