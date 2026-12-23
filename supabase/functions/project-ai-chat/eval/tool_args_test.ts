// Suite TA - the one argument check every tool call passes, and the read
// tools' handler-side kill switch (ai-agents.md section 30.5 TC-1, TC-10).
//
// WHY THIS FILE. Suite TC (tool_contract_test.ts) pins each tool's own rows:
// which call is refused and with exactly what text. This file pins the
// MECHANISM those rows rely on, generated from the live registry rather than
// written per tool, so a tool added tomorrow is covered the day it registers:
//
//   TA-1..4   one declaration per tool, the same object every surface gives
//             the model, and written in exactly the JSON-Schema subset the
//             check supports - a keyword outside it fails here, because a
//             declaration that promises "minimum: 1" to the model while
//             nothing enforces it is the bug TC-1 measured;
//   TA-5      the check over every registered declaration: a valid call
//             passes, and a missing, wrong-typed, out-of-enum or unknown
//             argument is refused, naming it;
//   TA-6..12  executeTool: a valid call reaches the handler with its own
//             arguments; a bad one is refused, typed, without a throw, a
//             handler call or a table touched; null on an optional argument
//             is omitted and on a required one is missing; nothing is
//             coerced; a refused call spends its budget unit;
//   TA-13..15 TOOL_ARGS_STRICT: default on, read like the other default-on
//             kill switches, and "false" hands the raw arguments over exactly
//             as before the check existed;
//   TA-16     every INTERNAL caller (skills, the plan runner, the what-if
//             loop, the sentinel's linked spec) passes only declared
//             arguments - enumerated by scanning the source, so a new call
//             site is checked without anyone listing it;
//   TA-17     TC-10: each gated read refuses exactly when no surface can call
//             it, over a grid of flag states, never more strictly.

import "../index.ts"; // every module the deployed function loads, so every registerToolHandler has run
import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb } from "./harness/stub_db.ts";
import {
  coverageToolDeclarations,
  executeTool,
  registeredToolDeclaration,
  registerToolHandler,
  type ToolContext,
  type ToolDeclaration,
  toolDeclarations,
  type ToolEnvelope,
} from "../tools.ts";
import {
  type ArgProblem,
  checkToolArgs,
  invalidArgsText,
  SUPPORTED_KEYWORDS,
  SUPPORTED_TYPES,
  toolArgsStrict,
  unsupportedKeywords,
} from "../toolArgs.ts";
import { makeRequestBudget } from "../budgets.ts";
import { canonicalJson } from "../telemetry.ts";
import { personaToolDeclarations } from "../personaTools.ts";
import { AGENT_TURNS } from "../agentTurn.ts";
import { AGENT_PRECEDENCE } from "../router.ts";
import { findCompletedRunDeclaration } from "../experimentTools.ts";
import { getRunResultsDeclaration, getValidationStatusDeclaration } from "../vvTools.ts";
import { currentSurfaces, inFlags, reachableTools, registeredToolNames } from "./harness/tool_contract.ts";
import { everyFlagOn, withFlags } from "./harness/production_flags.ts";

const FUNCTION_DIR = new URL("../", import.meta.url);
const REGISTERED = await registeredToolNames();

interface Prop {
  type?: string;
  enum?: unknown[];
}
const propsOf = (d: ToolDeclaration): Record<string, Prop> =>
  ((d.parameters as { properties?: Record<string, Prop> }).properties ?? {});
const requiredOf = (d: ToolDeclaration): string[] => ((d.parameters as { required?: string[] }).required ?? []);

/** A context whose database records every property anything reads from it -
 * the proof that no table was touched is an empty `touched`. */
function watchedCtx(budget?: ReturnType<typeof makeRequestBudget>): { ctx: ToolContext; touched: string[] } {
  const touched: string[] = [];
  const db = new Proxy({}, {
    get(_t, prop) {
      touched.push(String(prop));
      throw new Error(`the database was touched (${String(prop)})`);
    },
  });
  const ctx: ToolContext = {
    projectId: "11111111-1111-4111-8111-111111111111",
    userId: "22222222-2222-4222-8222-222222222222",
    supabase: db as unknown as ToolContext["supabase"],
    ...(budget ? { budget } : {}),
  };
  return { ctx, touched };
}

/** Runs `fn` with the console silenced: a handler that runs on the throwing
 * database above fails, and its own catch or executeTool's logs it. */
async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = () => {};
  try {
    return await fn();
  } finally {
    Object.assign(console, original);
  }
}

// ── TA-1..4 · the declarations ─────────────────────────────────────────────

Deno.test("TA-1 every registered tool has the declaration executeTool checks, under its own name", () => {
  assert(REGISTERED.length >= 36, `the registry read found ${REGISTERED.length} tools - it is reading the wrong place`);
  const without = REGISTERED.filter((n) => registeredToolDeclaration(n) === undefined);
  assertEquals(without, [], "registered tools executeTool would run unchecked (pass the declaration to registerToolHandler)");
  for (const n of REGISTERED) assertEquals(registeredToolDeclaration(n)!.name, n);
});

Deno.test("TA-2 the declaration checked is the very one every surface gives the model", () => {
  let compared = 0;
  inFlags(everyFlagOn(AGENT_PRECEDENCE), () => {
    const surfaces: Array<[string, ReadonlyArray<ToolDeclaration>]> = [
      ["base reads", toolDeclarations as ReadonlyArray<ToolDeclaration>],
      ["coverage reads", coverageToolDeclarations],
      ["persona", personaToolDeclarations()],
      ["cache-checkable persona", [findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration]],
      ...Object.entries(AGENT_TURNS).map(([id, spec]) => [`agent ${id}`, spec.tools()] as [string, ReadonlyArray<ToolDeclaration>]),
    ];
    for (const [surface, decls] of surfaces) {
      for (const d of decls) {
        const checked = registeredToolDeclaration(d.name);
        assert(checked, `${surface} declares ${d.name}, which has no registered declaration`);
        assertEquals(canonicalJson(d.parameters), canonicalJson(checked.parameters), `${surface}: ${d.name} is checked against other parameters than the model is shown`);
        compared++;
      }
    }
  });
  assert(compared >= 50, `only ${compared} surface declarations compared`);
});

Deno.test("TA-3 every declaration is written in exactly the subset the check supports", () => {
  const used = new Set<string>();
  const types = new Set<string>();
  const walk = (s: Record<string, unknown>) => {
    for (const k of Object.keys(s)) used.add(k);
    if (typeof s.type === "string") types.add(s.type);
    for (const v of Object.values((s.properties ?? {}) as Record<string, Record<string, unknown>>)) walk(v);
    if (s.items) walk(s.items as Record<string, unknown>);
  };
  for (const n of REGISTERED) {
    const d = registeredToolDeclaration(n)!;
    assertEquals(unsupportedKeywords(d), [], `${n} uses a keyword or type the check does not support`);
    walk(d.parameters);
  }
  // Exactly: the supported subset is what the declarations use, no wider -
  // a keyword nobody uses is a promise this check would keep for nothing.
  assertEquals([...used].sort(), [...SUPPORTED_KEYWORDS].sort());
  assertEquals([...types].sort(), [...SUPPORTED_TYPES].sort());
});

Deno.test("TA-4 the guard fails a declaration that reaches outside the subset, at any depth", () => {
  const decl = (parameters: Record<string, unknown>): ToolDeclaration => ({ name: "t", description: "d", parameters });
  const cases: Array<[Record<string, unknown>, string]> = [
    [{ type: "object", properties: { n: { type: "number", minimum: 1 } } }, 't.n: keyword "minimum"'],
    [{ type: "object", properties: {}, additionalProperties: false }, 't: keyword "additionalProperties"'],
    [{ type: "object", oneOf: [{ required: ["a"] }] }, 't: keyword "oneOf"'],
    [{ type: "object", properties: { n: { type: "integer" } } }, 't.n: type "integer"'],
    [{ type: "object", properties: { ids: { type: "array", items: { type: "string", pattern: "^a" } } } }, 't.ids[]: keyword "pattern"'],
    [{ type: "object", properties: { o: { type: "object", properties: { a: { type: "string", format: "uuid" } } } } }, 't.o.a: keyword "format"'],
    [{ type: "object", properties: { v: { type: ["string", "null"] } } }, 't.v: type ["string","null"]'],
  ];
  for (const [parameters, want] of cases) {
    const got = unsupportedKeywords(decl(parameters));
    assert(got.includes(want), `expected ${want} in ${JSON.stringify(got)}`);
  }
  assertEquals(unsupportedKeywords(decl({ type: "object", properties: { a: { type: "string", enum: ["x"], description: "d" } }, required: ["a"] })), []);
});

// ── TA-5 · the check, over every registered declaration ────────────────────

function validValue(p: Prop): unknown {
  if (Array.isArray(p.enum) && p.enum.length > 0) return p.enum[0];
  switch (p.type) {
    case "number":
      return 1;
    case "boolean":
      return true;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return "x";
  }
}

/** A value of the wrong JSON type - and, for a number or a boolean, the
 * string a model might send for it, which is never coerced. */
function wrongValue(p: Prop): unknown {
  switch (p.type) {
    case "string":
      return 7;
    case "number":
      return "5";
    case "boolean":
      return "no";
    case "array":
      return "a,b";
    default:
      return "{}";
  }
}

const has = (problems: ArgProblem[], kind: ArgProblem["kind"], arg: string) =>
  problems.some((p) => p.kind === kind && "arg" in p && p.arg === arg);

Deno.test("TA-5 every registered declaration: a valid call passes, and each bad shape is refused naming the argument", () => {
  let shapes = 0;
  for (const name of REGISTERED) {
    const d = registeredToolDeclaration(name)!;
    const props = propsOf(d);
    const required = requiredOf(d);
    const minimal = Object.fromEntries(required.map((r) => [r, validValue(props[r])]));
    const full = Object.fromEntries(Object.entries(props).map(([k, p]) => [k, validValue(p)]));
    for (const ok of [minimal, full]) {
      const r = checkToolArgs(d, ok);
      assert(r.ok, `${name}: a valid call is refused: ${JSON.stringify(ok)}`);
      assertEquals(r.args, ok, `${name}: the handler would not receive the call's own arguments`);
      shapes++;
    }
    const refuse = (args: Record<string, unknown>, kind: ArgProblem["kind"], arg: string) => {
      const r = checkToolArgs(d, args);
      assert(!r.ok && has(r.problems, kind, arg), `${name}: ${JSON.stringify(args)} is not refused as ${kind} "${arg}"`);
      const text = invalidArgsText(name, d, r.problems);
      assert(text.startsWith(`${name} was not run: `), text);
      assertStringIncludes(text, `"${arg}"`);
      for (const p of Object.keys(props)) assertStringIncludes(text, `${p} (`, `${name}: the refusal does not list the allowed argument ${p}`);
      assert(text.endsWith("nothing was read or changed."), text);
      shapes++;
    };
    refuse({ ...minimal, not_an_argument: 1 }, "unknown", "not_an_argument");
    for (const r of required) {
      const { [r]: _omitted, ...rest } = minimal;
      refuse(rest, "missing", r);
      refuse({ ...minimal, [r]: null }, "missing", r);
    }
    for (const [k, p] of Object.entries(props)) {
      refuse({ ...minimal, [k]: wrongValue(p) }, "type", k);
      if (Array.isArray(p.enum) && p.type === "string") refuse({ ...minimal, [k]: "__outside_the_enum__" }, "enum", k);
      if (!required.includes(k)) {
        const r = checkToolArgs(d, { ...minimal, [k]: null });
        assert(r.ok && !(k in r.args), `${name}: null on the optional ${k} is not treated as omitted`);
        shapes++;
      }
    }
  }
  assert(shapes >= 300, `only ${shapes} shapes checked - the registry read is too small`);
});

// ── TA-6..12 · executeTool ──────────────────────────────────────────────────

const PROBE = "_tool_args_probe";
const PROBE_DECL: ToolDeclaration = {
  name: PROBE,
  description: "A probe for suite TA: records what reaches its handler.",
  parameters: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["supplier", "material"] },
      top_n: { type: "number" },
      only: { type: "boolean" },
      ids: { type: "array", items: { type: "string" } },
      filter: { type: "object" },
      note: { type: "string" },
    },
    required: ["kind"],
  },
};
const received: Array<Record<string, unknown>> = [];
registerToolHandler(PROBE, (args) => {
  received.push(args);
  return Promise.resolve({ kind: "text", data: "ran", meta: { tool: PROBE, row_count: 1 } });
}, PROBE_DECL);

const PROBE_TAKES =
  "Its arguments are: kind (string, required; one of supplier, material); top_n (number); only (boolean); ids (array); filter (object); note (string).";

const BAD_SHAPES: Array<[string, Record<string, unknown>, string]> = [
  ["a missing required argument", { top_n: 5 }, 'the required argument "kind" is missing'],
  ["a wrong type", { kind: "supplier", top_n: "ten" }, '"top_n" must be a number, not the string "ten"'],
  ["a value outside the enum", { kind: "warehouse" }, '"kind" must be one of supplier, material, not the string "warehouse"'],
  ["an unknown argument", { kind: "supplier", depth: 3 }, '"depth" is not an argument of this tool'],
];

async function probe(args: unknown, budget?: ReturnType<typeof makeRequestBudget>) {
  received.length = 0;
  const { ctx, touched } = watchedCtx(budget);
  const env = await executeTool(PROBE, args as Record<string, unknown>, ctx);
  return { env, touched, calls: [...received] };
}

function assertRefused(env: ToolEnvelope, tool: string) {
  assertEquals(env.kind, "text");
  assertEquals(env.meta.note, "invalid_args");
  assertEquals(env.meta.row_count, 0);
  assertEquals(env.meta.tool, tool);
}

Deno.test("TA-6 a valid call reaches the handler with exactly its own arguments", async () => {
  const args = { kind: "material", top_n: 5, only: false, ids: ["M1"], filter: { a: 1 }, note: "n" };
  const { env, calls } = await probe(args);
  assertEquals(env.data, "ran");
  assertEquals(calls, [args]);
});

Deno.test("TA-7 the four bad shapes are refused, typed and named - no throw, no handler call, no table touched", async () => {
  for (const [label, args, problem] of BAD_SHAPES) {
    const { env, touched, calls } = await probe(args);
    assertRefused(env, PROBE);
    assertEquals(env.data, `${PROBE} was not run: ${problem}. ${PROBE_TAKES} Call ${PROBE} again with the arguments corrected; nothing was read or changed.`, label);
    assertEquals(calls, [], `${label}: the handler ran`);
    assertEquals(touched, [], `${label}: the database was touched`);
  }
  // Every problem of one call is reported at once, not the first only.
  const { env } = await probe({ top_n: "5", depth: 3 });
  assertStringIncludes(
    String(env.data),
    `${PROBE} was not run: "top_n" must be a number, not the string "5"; "depth" is not an argument of this tool; the required argument "kind" is missing. `,
  );
});

Deno.test("TA-8 every registered tool refuses an unknown argument before its handler touches anything", async () => {
  for (const name of REGISTERED) {
    const d = registeredToolDeclaration(name)!;
    const minimal = Object.fromEntries(requiredOf(d).map((r) => [r, validValue(propsOf(d)[r])]));
    for (const args of [{ ...minimal, not_an_argument: true }, ...requiredOf(d).map((r) => ({ ...minimal, [r]: undefined }))]) {
      const { ctx, touched } = watchedCtx();
      const env = await executeTool(name, args, ctx);
      assertRefused(env, name);
      assertEquals(touched, [], `${name}: a refused call touched the database`);
    }
  }
});

Deno.test("TA-9 null on an optional argument is omitted; null on a required one is missing", async () => {
  const { env, calls } = await probe({ kind: "supplier", top_n: null, note: null, ids: null });
  assertEquals(env.data, "ran");
  assertEquals(calls, [{ kind: "supplier" }], "the handler saw the nulls");
  const missing = await probe({ kind: null, top_n: 3 });
  assertRefused(missing.env, PROBE);
  assertStringIncludes(String(missing.env.data), 'the required argument "kind" is missing');
  assertEquals(missing.calls, []);
});

Deno.test("TA-10 nothing is coerced: a string is not a number or a boolean, a number is not a string", async () => {
  const shapes: Array<[Record<string, unknown>, string]> = [
    [{ kind: "supplier", top_n: "5" }, '"top_n" must be a number, not the string "5"'],
    [{ kind: "supplier", only: "no" }, '"only" must be a boolean, not the string "no"'],
    [{ kind: "supplier", only: "true" }, '"only" must be a boolean, not the string "true"'],
    [{ kind: "supplier", only: 1 }, '"only" must be a boolean, not the number 1'],
    [{ kind: 7 }, '"kind" must be a string, not the number 7'],
    [{ kind: "supplier", ids: "M1,M2" }, '"ids" must be an array, not the string "M1,M2"'],
    [{ kind: "supplier", filter: [] }, '"filter" must be an object, not an array'],
    [{ kind: "supplier", note: { text: "n" } }, '"note" must be a string, not an object'],
  ];
  for (const [args, problem] of shapes) {
    const { env, calls } = await probe(args);
    assertRefused(env, PROBE);
    assertStringIncludes(String(env.data), problem);
    assertEquals(calls, []);
  }
});

Deno.test("TA-11 arguments that are not an object are refused; no arguments at all is an empty object", async () => {
  const arr = await probe(["supplier"]);
  assertRefused(arr.env, PROBE);
  assertStringIncludes(String(arr.env.data), "the arguments must be an object of named arguments, not an array");
  const none = await probe(undefined);
  assertRefused(none.env, PROBE);
  assertStringIncludes(String(none.env.data), 'the required argument "kind" is missing');
  assertEquals(none.calls, []);
});

Deno.test("TA-12 a refused call spends its budget unit (stated decision), and the budget is checked first", async () => {
  // Decision: a refusal is a call. A model that keeps sending bad arguments
  // meets the section 21.5 tool-call cap instead of looping for free.
  const budget = makeRequestBudget({ maxToolCalls: 1 });
  const first = await probe({ kind: "warehouse" }, budget);
  assertRefused(first.env, PROBE);
  const second = await probe({ kind: "supplier" }, budget);
  assertEquals(second.env.meta.note, "budget", "the refused call did not spend its unit");
  assertEquals(second.calls, []);
  // The budget check precedes the argument check (suite TC's registry probe
  // relies on it: an exhausted budget answers "budget" for any arguments).
  const spent = await probe({ not_an_argument: 1 }, makeRequestBudget({ maxToolCalls: 0 }));
  assertEquals(spent.env.meta.note, "budget");
});

// ── TA-13..15 · TOOL_ARGS_STRICT ───────────────────────────────────────────

Deno.test("TA-13 TOOL_ARGS_STRICT is on by default and only \"false\" turns it off, as DRAFT_MODEL_GUARD", () => {
  const states: Array<[string | null, boolean]> = [[null, true], ["true", true], ["", true], ["0", true], ["false", false], [" FALSE ", false]];
  for (const [value, on] of states) {
    const got = withFlags(value === null ? {} : { TOOL_ARGS_STRICT: value }, () => toolArgsStrict(), value === null ? ["TOOL_ARGS_STRICT"] : []);
    assertEquals(got, on, `TOOL_ARGS_STRICT=${JSON.stringify(value)}`);
  }
});

Deno.test("TA-14 TOOL_ARGS_STRICT=false hands the raw arguments to the handler exactly as before; it is read per call", async () => {
  await withFlags({ TOOL_ARGS_STRICT: "false" }, async () => {
    for (const [label, args] of [...BAD_SHAPES.map(([l, a]) => [l, a] as const), ["nulls", { kind: null, top_n: null }] as const]) {
      const { env, calls } = await probe(args);
      assertEquals(env.data, "ran", `${label}: refused with the check off`);
      assertEquals(calls.length, 1);
      assert(calls[0] === args, `${label}: the handler did not receive the very object the caller sent`);
    }
    const none = await probe(undefined);
    assertEquals(none.calls, [{}]);
  });
  // The flag is read on every call, not once at import.
  const back = await probe(BAD_SHAPES[0][1]);
  assertRefused(back.env, PROBE);
});

Deno.test("TA-15 with the check off a real tool answers a bad call as it did before the check existed", async () => {
  const run = async (args: Record<string, unknown>) => {
    const db = makeStubDb({}, makeAgentRpcs({}));
    const ctx: ToolContext = { projectId: "p", userId: "u", supabase: db as unknown as ToolContext["supabase"] };
    return await executeTool("get_policy_catalog", args, ctx);
  };
  await withFlags({ COVERAGE_TOOLS_ENABLED: "true" }, async () => {
    const plain = await run({});
    assert((plain.meta.row_count ?? 0) > 0, "the catalog is empty - nothing to compare");
    // Before the check, stage 7 and an unknown argument were read as "no filter".
    for (const bad of [{ stage: 7 }, { policy_id: "mode_shift" }]) {
      await withFlags({ TOOL_ARGS_STRICT: "false" }, async () => {
        assertEquals(canonicalJson(await run(bad)), canonicalJson(plain), JSON.stringify(bad));
      });
      assertRefused(await run(bad), "get_policy_catalog");
    }
  });
});

// ── TA-16 · the internal callers ───────────────────────────────────────────
//
// Skills, the plan runner, the what-if loop and the sentinel's linked spec
// call executeTool in code. Each must pass only arguments the tool declares:
// an internal-only field travels through ToolContext or a named allowance,
// never by widening a declaration the model is shown. The scan below reads
// every call with a literal tool name and resolves its argument object
// statically - literal keys, shorthand keys, spreads of a literal or of a
// variable (through every assignment and Object.assign of it in the file).

interface Site {
  file: string;
  line: number;
  tool: string;
  keys: Set<string>;
  literals: Map<string, string>;
  unresolved: string[];
}

const IDENT = /^[A-Za-z_$][\w$]*$/;

/** The index just past a string, template or regex literal opening at i. */
function skipQuoted(src: string, i: number): number {
  const q = src[i];
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === "\\") { j += 2; continue; }
    if (q === "`" && c === "$" && src[j + 1] === "{") { j = scanTo(src, j + 2, "}") + 1; continue; }
    if (q === "/" && c === "[") { while (j < src.length && src[j] !== "]") j += src[j] === "\\" ? 2 : 1; j++; continue; }
    if (c === q) return j + 1;
    j++;
  }
  return j;
}

/** A "/" that starts a regex literal rather than a division. */
function regexStarts(src: string, i: number): boolean {
  let k = i - 1;
  while (k >= 0 && /\s/.test(src[k])) k--;
  return k < 0 || "(,=:[!&|?{};".includes(src[k]);
}

/** The index of the first stop character at depth 0, from i. */
function scanTo(src: string, i: number, stops: string): number {
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === "/" && src[j + 1] === "/") { j = src.indexOf("\n", j); if (j < 0) return src.length; continue; }
    if (c === "/" && src[j + 1] === "*") { j = src.indexOf("*/", j) + 1; continue; }
    if (c === '"' || c === "'" || c === "`" || (c === "/" && regexStarts(src, j))) { j = skipQuoted(src, j) - 1; continue; }
    if (depth === 0 && stops.includes(c)) return j;
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
  }
  return src.length;
}

function resolveIdent(name: string, file: string, site: Site, seen: Set<string>) {
  if (seen.has(name)) return;
  seen.add(name);
  let found = 0;
  const assign = new RegExp(`(?:\\b(?:const|let|var)\\s+)?(?<![\\w$.])${name}\\s*(?::[^=;\\n]+)?=(?![=>])`, "g");
  for (const m of file.matchAll(assign)) {
    const start = m.index! + m[0].length;
    keysOfExpr(file.slice(start, scanTo(file, start, ";")), file, site, seen);
    found++;
  }
  for (const m of file.matchAll(new RegExp(`Object\\.assign\\(\\s*${name}\\s*,`, "g"))) {
    const start = m.index! + m[0].length;
    keysOfExpr(file.slice(start, scanTo(file, start, ")")), file, site, seen);
    found++;
  }
  if (found === 0) site.unresolved.push(`${name} (no assignment found)`);
}

/** The keys of every object literal at the top level of an expression
 * (through grouping parentheses and the arms of a ternary - not inside a
 * call, an array or another literal's value). */
function keysOfExpr(expr: string, file: string, site: Site, seen: Set<string>) {
  const t = expr.trim();
  if (IDENT.test(t)) return resolveIdent(t, file, site, seen);
  const stack: boolean[] = []; // true = transparent (grouping parenthesis)
  let literals = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '"' || c === "'" || c === "`" || (c === "/" && regexStarts(t, i))) { i = skipQuoted(t, i) - 1; continue; }
    if (c === "{" && stack.every((x) => x)) {
      const end = scanTo(t, i + 1, "}");
      keysOfLiteral(t.slice(i + 1, end), file, site, seen);
      literals++;
      i = end;
      continue;
    }
    if (c === "(") {
      let k = i - 1;
      while (k >= 0 && /\s/.test(t[k])) k--;
      stack.push(!(k >= 0 && /[\w$)\]]/.test(t[k])));
    } else if (c === "[" || c === "{") stack.push(false);
    else if (c === ")" || c === "]" || c === "}") stack.pop();
  }
  if (literals === 0) site.unresolved.push(t.slice(0, 80));
}

function keysOfLiteral(body: string, file: string, site: Site, seen: Set<string>) {
  let i = 0;
  while (i < body.length) {
    const end = scanTo(body, i, ",");
    const entry = body.slice(i, end).replace(/^\s*(\/\/[^\n]*\n\s*)*/, "").trim();
    i = end + 1;
    if (entry === "") continue;
    if (entry.startsWith("...")) { keysOfExpr(entry.slice(3), file, site, seen); continue; }
    const keyed = /^(?:"([^"]+)"|'([^']+)'|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]*)$/.exec(entry);
    if (keyed) {
      const key = keyed[1] ?? keyed[2] ?? keyed[3];
      site.keys.add(key);
      const value = /^"([^"\\]*)"$/.exec(keyed[4].trim());
      if (value) site.literals.set(key, value[1]);
      continue;
    }
    if (IDENT.test(entry)) { site.keys.add(entry); continue; }
    site.unresolved.push(entry.slice(0, 80));
  }
}

async function sourceFiles(): Promise<Array<[string, string]>> {
  const out: Array<[string, string]> = [];
  for (const rel of ["", "skills/"]) {
    for await (const e of Deno.readDir(new URL(rel, FUNCTION_DIR))) {
      if (e.isFile && e.name.endsWith(".ts")) out.push([`${rel}${e.name}`, await Deno.readTextFile(new URL(`${rel}${e.name}`, FUNCTION_DIR))]);
    }
  }
  return out.sort(([a], [b]) => a.localeCompare(b));
}

/** The calls that forward a tool name they were handed (the model's, or a
 * skill's through its recorder) - every other executeTool call names its tool
 * literally, and is a site above. */
const FORWARDERS = new Set(["providers.ts", "skills/common.ts", "whatIf.ts"]);

Deno.test("TA-16 every internal call site passes only declared arguments (enumerated by scanning the source)", async () => {
  const sites: Site[] = [];
  const problems: string[] = [];
  for (const [path, text] of await sourceFiles()) {
    const literal = /\b(callTool|executeTool|call)\(\s*((?:[A-Za-z_$][\w$.]*\s*,\s*)*)"([a-z_]+)"\s*,/g;
    for (const m of text.matchAll(literal)) {
      if (m[1] === "call" && !/^run\s*,/.test(m[2])) continue; // only the what-if loop's recorder is named "call"
      const start = m.index! + m[0].length;
      const site: Site = { file: path, line: text.slice(0, m.index).split("\n").length, tool: m[3], keys: new Set(), literals: new Map(), unresolved: [] };
      keysOfExpr(text.slice(start, scanTo(text, start, ",)")), text, site, new Set());
      sites.push(site);
    }
    // A call that names its tool through a variable is a forwarder; any new
    // one is a call site this scan could not read.
    // (callTool's name is its third argument, executeTool's its first.)
    const dynamic = [
      ...text.matchAll(/\bcallTool\(\s*[\w$.]+\s*,\s*[\w$.]+\s*,\s*[A-Za-z_$][\w$.]*\s*,/g),
      ...text.matchAll(/\bexecuteTool\(\s*[A-Za-z_$][\w$.]*\s*,/g),
    ].filter((m) => !/function\s+$/.test(text.slice(Math.max(0, m.index! - 9), m.index)));
    if (dynamic.length > 0 && !FORWARDERS.has(path)) problems.push(`${path}: a tool call whose name is not a literal - the scan cannot check it`);
  }
  for (const s of sites) {
    const where = `${s.file}:${s.line} ${s.tool}`;
    const d = registeredToolDeclaration(s.tool);
    if (!d) { problems.push(`${where}: no registered declaration`); continue; }
    const props = propsOf(d);
    for (const k of s.keys) if (!(k in props)) problems.push(`${where}: "${k}" is not declared`);
    for (const [k, v] of s.literals) {
      const p = props[k];
      if (p && p.type !== undefined && p.type !== "string") problems.push(`${where}: "${k}" is sent a string, declared ${p.type}`);
      if (p && Array.isArray(p.enum) && !p.enum.includes(v)) problems.push(`${where}: "${k}" = "${v}" is outside its enum`);
    }
    if (s.unresolved.length > 0) problems.push(`${where}: arguments the scan could not resolve: ${s.unresolved.join(" | ")}`);
    else for (const r of requiredOf(d)) if (!s.keys.has(r)) problems.push(`${where}: the required "${r}" is never sent`);
  }
  assertEquals(problems, [], `\n  ${problems.join("\n  ")}\n`);
  // Not vacuous: the scan reached every kind of internal caller.
  assert(sites.length >= 30, `the scan found ${sites.length} call sites`);
  const files = new Set(sites.map((s) => s.file));
  for (const f of ["sentinelTools.ts", "whatIf.ts", "skills/runner.ts", "skills/study.ts", "skills/stress.ts", "skills/network.ts"]) {
    assert(files.has(f), `no call site found in ${f}`);
  }
  // The sentinel's spread and the what-if loop's variable were resolved.
  const sentinel = sites.find((s) => s.file === "sentinelTools.ts" && s.tool === "draft_experiment_spec")!;
  for (const k of ["validated_model_id", "exploratory"]) assert(sentinel.keys.has(k), `the sentinel's ...linkedRunMode was not resolved (${k})`);
  const whatIf = sites.filter((s) => s.file === "whatIf.ts" && s.tool === "draft_experiment_spec");
  assert(whatIf.length >= 2 && whatIf.every((s) => s.keys.has("policy_version_id") && s.keys.has("exploratory")), "the what-if loop's args were not resolved");
});

// ── TA-17 · TC-10: the read tools refuse exactly when no surface can call them

/** The reads that carry a handler-side kill switch (surfaceGate.ts). */
const GATED = [
  "find_completed_run",
  "get_analysis_status",
  "get_critical_nodes",
  "get_data_completeness",
  "get_network_metrics",
  "get_network_structure",
  "get_policy_catalog",
  "get_policy_config",
  "get_run_results",
  "get_agent_conversation",
  "get_stress_results",
  "get_validation_status",
  "get_parameter_estimates",
  "get_network_evidence",
  "get_risk_alerts",
];

/** What a gated read is called with here. Every one but these takes no
 * required argument, so {} reaches its handler; a read with a required
 * argument is sent a well-formed one, or the argument check (which runs
 * before any handler) would answer in the gate's place and hide it. */
const GATED_ARGS: Record<string, Record<string, unknown>> = {
  get_agent_conversation: { run_id: "dddddddd-0000-4000-8000-000000000001" },
};

function* flagGrid(): Generator<Record<string, string>> {
  const ids = [null, ...AGENT_PRECEDENCE, AGENT_PRECEDENCE.join(",")];
  for (const coverage of [null, "true"]) {
    for (const router of [null, "true"]) {
      for (const v2 of [null, "true"]) {
        for (const loop of [null, "true"]) {
          for (const skills of [null, "none", "explain"]) {
            for (const agents of ids) {
              const s: Record<string, string> = {};
              if (coverage) s.COVERAGE_TOOLS_ENABLED = coverage;
              if (router) s.AGENT_ROUTER_ENABLED = router;
              if (v2) s.ROUTER_V2_SIGNALS = v2;
              if (loop) s.CLOSED_LOOP_ENABLED = loop;
              if (skills) s.MODELER_SKILLS = skills;
              if (agents) s.AGENT_ENABLED_IDS = agents;
              yield s;
            }
          }
        }
      }
    }
  }
}

Deno.test("TA-17 each gated read refuses exactly when no surface can call it - never more strictly - and names the flags", async () => {
  for (const t of GATED) assert(REGISTERED.includes(t), `${t} is not registered`);
  const refusedSomewhere = new Set<string>();
  const answeredSomewhere = new Set<string>();
  const problems: string[] = [];
  let states = 0;
  await quietly(async () => {
    for (const state of flagGrid()) {
      states++;
      const reachable = reachableTools(inFlags(state, () => currentSurfaces()));
      const routerOn = state.AGENT_ROUTER_ENABLED === "true";
      for (const tool of GATED) {
        const { ctx, touched } = watchedCtx();
        const env = await inFlags(state, () => executeTool(tool, GATED_ARGS[tool] ?? {}, ctx));
        const refused = env.meta.note === "tool_disabled";
        const where = `${tool} under ${JSON.stringify(state)}`;
        if (refused) {
          refusedSomewhere.add(tool);
          if (reachable.has(tool)) problems.push(`${where}: refused while a surface can call it`);
          if (touched.length > 0) problems.push(`${where}: the refusal touched the database`);
          if (env.kind !== "text" || env.meta.row_count !== 0 || env.meta.tool !== tool) problems.push(`${where}: the refusal is not the typed text envelope`);
          if (!String(env.data).startsWith(`${tool} is switched off in this deployment`)) problems.push(`${where}: the refusal does not say what is off`);
        } else {
          answeredSomewhere.add(tool);
          // An agent gate reads AGENT_ENABLED_IDS alone, as every agent's
          // draft tool does; the router must ALSO be on for the agent to be
          // routed to, so with the router off the gate is deliberately looser.
          if (routerOn && !reachable.has(tool)) problems.push(`${where}: on no surface, and the handler still answers`);
        }
      }
    }
  });
  assertEquals(problems, []);
  assert(states >= 400, `only ${states} flag states`);
  assertEquals(GATED.filter((t) => !refusedSomewhere.has(t)), [], "never refused - the gate is not there");
  assertEquals(GATED.filter((t) => !answeredSomewhere.has(t)), [], "never answered - the gate is always shut");
});

Deno.test("TA-17b with no surface on, each gated read's refusal names a flag of every surface that declares it", async () => {
  // With every flag off, every gated read is on no surface and refuses; the
  // text names, for each, at least one flag of each surface it is declared on
  // with every flag on.
  const on = inFlags(everyFlagOn(AGENT_PRECEDENCE), () => currentSurfaces());
  await quietly(async () => {
    for (const tool of GATED) {
      const { ctx } = watchedCtx();
      const env = await inFlags({ MODELER_SKILLS: "none" }, () => executeTool(tool, GATED_ARGS[tool] ?? {}, ctx));
      assertEquals(env.meta.note, "tool_disabled", tool);
      const text = String(env.data);
      if (on.persona.includes(tool)) assertStringIncludes(text, "COVERAGE_TOOLS_ENABLED=true", tool);
      if (on.persona_cache.includes(tool) && !on.persona.includes(tool)) assertStringIncludes(text, "ROUTER_V2_SIGNALS=true", tool);
      for (const [id, tools] of Object.entries(on.agents)) {
        if (tools.includes(tool)) assert(text.includes(`AGENT_ENABLED_IDS naming ${id}`) || text.includes(`naming ${id}`), `${tool}: agent ${id} is not named`);
      }
      if (on.skills.includes(tool)) assertStringIncludes(text, "MODELER_SKILLS", tool);
    }
  });
});
