// INCOM 2027 experiment runner — offline tests (paper-plan §4.1–4.3).
//
// The runner is the experiment's apparatus, so these pin the properties a
// reviewer will ask about: that the three conditions differ ONLY where the
// design says they do, that the gate is what keeps an invention from the user,
// and that the run is reproducible, paired and resumable. No LLM, no network:
// the self-hosted rung is pointed at the runner's mock provider, while the
// real tool handlers and the real pre-send checker run.

import { assert, assertEquals } from "./harness/asserts.ts";
import { buildSystemPrompt } from "../providers.ts";
import {
  ARCHS,
  buildA0System,
  buildJobs,
  configure,
  keyOf,
  loadTestbed,
  run,
  runArm,
  runJobInContext,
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
    assertEquals(first, { written: 18, skipped: 0, errors: 0 });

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

    assertEquals(await run(opts), { written: 0, skipped: 18, errors: 0 }, "a rerun must not repeat answered jobs");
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
