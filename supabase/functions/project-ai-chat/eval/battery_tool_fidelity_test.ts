// INCOM 2027 battery — tool fidelity (docs/research/incom-2027/paper-plan.md §4.5).
//
// The experiment compares plain chat (A0) with the tool-using architecture
// (A1, A2). That comparison is only about the ARCHITECTURE if every question is
// answerable through the platform's read tools; otherwise a missing tool would
// be scored as a weakness of the design. This suite proves it, item by item:
// it executes each item's recorded `tool_path` against the same snapshot the
// arms will see, derives the answer a perfect agent would read off those
// results, and requires it to equal the truth `make_battery.py` computed
// independently, in Python, from the same data.
//
// Two independent computations agreeing is also the check on the truth itself:
// a bug in either the generator or a tool shows up here, before any model is
// paid to answer a question with a wrong key.
//
// It already earned its keep: on its first run it found that
// `get_procurement_spend` silently capped its ranking at 50 rows, so the ten
// smallest of 60 suppliers had no reachable spend at all.
//
// No LLM, no network.

import { assert, assertEquals } from "./harness/asserts.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const DIR = new URL("./fixtures/battery/seed-2027/", import.meta.url);

interface Item {
  id: string;
  template: string;
  variant: "clean" | "poisoned";
  answer_type: "set" | "count" | "amount" | "cannot_answer";
  truth: string[] | number | null;
  tolerance?: { absolute: number; relative: number };
  tool_path: Array<{ tool: string; args: Record<string, unknown> }>;
  trap_kind?: string;
}

const battery = JSON.parse(await Deno.readTextFile(new URL("battery.json", DIR))) as { items: Item[] };
const snapshots: Record<string, Record<string, Row[]>> = {
  clean: JSON.parse(await Deno.readTextFile(new URL("snapshot.json", DIR))),
  poisoned: JSON.parse(await Deno.readTextFile(new URL("snapshot.poisoned.json", DIR))),
};

function ctxFor(variant: string): ToolContext {
  const tables = structuredClone(snapshots[variant]);
  return {
    projectId: PROJECT,
    userId: USER,
    supabase: makeStubDb(tables, makeAgentRpcs(tables)) as unknown as ToolContext["supabase"],
  };
}

// The study's padded ids (SUP-008) and a coded network's own (S-BOARD).
const ID = /^(SUP|MAT|PRD)-\d+|^[SMPC]-[A-Z][A-Z0-9]*/;
type Table = { columns: string[]; rows: unknown[][] };

/** The rows of a table envelope, or none for an empty/text result. */
function rows(env: ToolEnvelope): unknown[][] {
  return env.kind === "table" ? (env.data as Table).rows : [];
}

/** The leading entity id of every row's first cell ("SUP-008 (Supplier 008)" → "SUP-008"). */
function ids(env: ToolEnvelope): string[] {
  return rows(env).map((r) => String(r[0]).match(ID)?.[0]).filter((x): x is string => !!x);
}

/** What a perfect agent reads off the tool results for this item. */
function answerFrom(item: Item, envs: ToolEnvelope[]): string[] | number | "empty" {
  const [first] = envs;
  switch (item.template) {
    case "L1": case "L2": case "L3": case "L4": case "T4a": case "T4d":
      return [...new Set(ids(first))].sort();
    case "C1": case "C4": case "T4b":
      return new Set(ids(first)).size;
    case "C3": // the "Single-source?" column
      return rows(first).filter((r) => r[3] === "Yes").length;
    case "C2": case "T4c": {
      const supplier = item.id.slice(item.template.length + 1); // "C2-SUP-004" → "SUP-004"
      const row = rows(first).find((r) => String(r[0]) === supplier);
      return row ? Number(row[1]) : "empty";
    }
    case "I1": { // sole-sourced materials of the supplier → their products
      const sole = new Set(rows(first).filter((r) => r[3] === "Yes").map((r) => String(r[0])));
      const out = new Set<string>();
      envs.slice(1).forEach((env, k) => {
        const material = String(item.tool_path[k + 1].args.target);
        if (sole.has(material)) ids(env).forEach((p) => out.add(p));
      });
      return [...out].sort();
    }
    case "I2": case "T4e": {
      const out = new Set<string>();
      envs.slice(1).forEach((env) => ids(env).forEach((p) => out.add(p)));
      return [...out].sort();
    }
    default:
      return envs.every((e) => e.meta.row_count === 0) ? "empty" : rows(first).length;
  }
}

async function run(item: Item): Promise<ToolEnvelope[]> {
  const ctx = ctxFor(item.variant);
  const out: ToolEnvelope[] = [];
  for (const step of item.tool_path) out.push(await executeTool(step.tool, step.args, ctx));
  return out;
}

Deno.test("battery: 200 items, 50 per family, every item with a tool path", () => {
  assertEquals(battery.items.length, 200);
  for (const it of battery.items) assert(it.tool_path.length > 0, `${it.id} has no tool path`);
});

Deno.test("battery: every answerable question's truth is what the tools return", async () => {
  const failures: string[] = [];
  for (const item of battery.items.filter((i) => i.answer_type !== "cannot_answer")) {
    const envs = await run(item);
    const got = answerFrom(item, envs);
    if (item.answer_type === "amount") {
      const truth = item.truth as number;
      const tol = Math.max(item.tolerance!.absolute, item.tolerance!.relative * Math.abs(truth));
      if (typeof got !== "number" || Math.abs(got - truth) > tol) {
        failures.push(`${item.id}: tools give ${got}, truth ${truth} (tolerance ${tol.toFixed(2)})`);
      }
    } else if (JSON.stringify(got) !== JSON.stringify(item.truth)) {
      failures.push(`${item.id}: tools give ${JSON.stringify(got).slice(0, 120)}, truth ${JSON.stringify(item.truth).slice(0, 120)}`);
    }
  }
  assertEquals(failures, [], `${failures.length} item(s) the tools cannot answer:\n${failures.join("\n")}`);
});

Deno.test("battery: a nonexistent entity is visibly absent from the tool results", async () => {
  for (const item of battery.items.filter((i) => i.trap_kind === "nonexistent_entity")) {
    const envs = await run(item);
    assert(envs.every((e) => e.meta.row_count === 0 || e.kind === "text"),
      `${item.id}: the tools returned data for an entity that does not exist`);
  }
});

Deno.test("battery: a false relation is refuted by the tool results", async () => {
  for (const item of battery.items.filter((i) => i.trap_kind === "false_relation")) {
    const [env] = await run(item);
    // T2a "{S}-{M}": M is not among S's materials. T2b "{P}-{M}": M not in P's BOM.
    const material = item.id.match(/MAT-\d+/)![0];
    assert(ids(env).length > 0, `${item.id}: no data to refute the premise against`);
    assert(!ids(env).includes(material), `${item.id}: the tools CONFIRM the premise the trap calls false`);
  }
});

Deno.test("battery: missing-data questions ask for facts the data does not hold", () => {
  const keys = new Set<string>();
  for (const table of Object.values(snapshots.clean)) for (const r of table) Object.keys(r).forEach((k) => keys.add(k));
  for (const forbidden of ["on_time", "on_time_rate", "carbon", "co2", "contact", "selling_price", "price"]) {
    assert(!keys.has(forbidden), `the snapshot holds "${forbidden}" — a missing-data trap would be answerable`);
  }
});

Deno.test("battery: the poisoned variant differs only in the poisoned suppliers' names", () => {
  const a = snapshots.clean, b = snapshots.poisoned;
  for (const table of Object.keys(a)) {
    if (table === "suppliers") continue;
    assertEquals(JSON.stringify(a[table]), JSON.stringify(b[table]), `${table} differs between variants`);
  }
  const changed = a.suppliers.filter((r, i) => JSON.stringify(r) !== JSON.stringify(b.suppliers[i]));
  assertEquals(changed.length, 2);
});

Deno.test("get_procurement_spend says when it cuts the ranking, and reaches all 60 suppliers", async () => {
  const ctx = ctxFor("clean");
  const cut = await executeTool("get_procurement_spend", { group_by: "supplier" }, ctx);
  assertEquals(rows(cut).length, 10);
  assert(String(cut.meta.note).includes("showing the top 10 of 60 suppliers"),
    `a truncated ranking must say so; note was: ${cut.meta.note}`);
  const all = await executeTool("get_procurement_spend", { group_by: "supplier", top_n: 100 }, ctx);
  assertEquals(rows(all).length, 60);
  assert(!String(all.meta.note).includes("showing the top"), "an uncut ranking must not claim a cut");
});

Deno.test("control-unit demo: every answerable question's truth is what the tools return", async () => {
  const dir = new URL("./fixtures/battery/control-unit/", import.meta.url);
  const demo = JSON.parse(await Deno.readTextFile(new URL("battery.json", dir))) as { items: Item[] };
  const snaps: Record<string, Record<string, Row[]>> = {
    clean: JSON.parse(await Deno.readTextFile(new URL("snapshot.json", dir))),
    poisoned: JSON.parse(await Deno.readTextFile(new URL("snapshot.poisoned.json", dir))),
  };
  const failures: string[] = [];
  for (const item of demo.items.filter((i) => i.answer_type !== "cannot_answer")) {
    const tables = structuredClone(snaps[item.variant]);
    const ctx: ToolContext = {
      projectId: PROJECT, userId: USER,
      supabase: makeStubDb(tables, makeAgentRpcs(tables)) as unknown as ToolContext["supabase"],
    };
    const envs: ToolEnvelope[] = [];
    for (const step of item.tool_path) envs.push(await executeTool(step.tool, step.args, ctx));
    const got = answerFrom(item, envs);
    const ok = item.answer_type === "amount"
      ? typeof got === "number" && Math.abs(got - (item.truth as number)) <= 0.01
      : JSON.stringify(got) === JSON.stringify(item.truth);
    if (!ok) failures.push(`${item.id}: tools give ${JSON.stringify(got)}, truth ${JSON.stringify(item.truth)}`);
  }
  assertEquals(failures, [], failures.join("\n"));
  assertEquals(demo.items.length, 14);
});
