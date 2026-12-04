// The stub answers like PostgREST for the columns asked (review finding
// tests-T-2). It returned whole rows whatever select() named, so a reader
// that stopped SELECTING a column it reads - `exploratory` dropped from
// RUN_COLS brings R980-F1 back: an exploratory run labelled as following the
// model - stayed green over the stub and broke only in production.

import { assertEquals } from "./harness/asserts.ts";
import { makeStubDb } from "./harness/stub_db.ts";
import { loadRun } from "../skills/common.ts";

// A real table name: the data-contract introspector reads every `.from(...)`
// in the repository and reports a table no migration creates as an orphan.
const tables = () => ({ scenarios: [{ id: "1", a: 1, b: 2, c: 3 }] });

Deno.test("stub_db: a plain column list returns those columns only", async () => {
  const db = makeStubDb(tables());
  const { data } = await db.from("scenarios").select("id,a").eq("id", "1").maybeSingle();
  assertEquals(data, { id: "1", a: 1 });
  const all = await db.from("scenarios").select("id, b");
  assertEquals(all.data, [{ id: "1", b: 2 }]);
});

Deno.test("stub_db: '*', an embed or an alias is returned whole (the stub does not model them)", async () => {
  const db = makeStubDb(tables());
  assertEquals((await db.from("scenarios").select("*")).data, tables().scenarios);
  assertEquals((await db.from("scenarios").select("id,other(x)")).data, tables().scenarios);
  assertEquals((await db.from("scenarios").select("id,alias:a")).data, tables().scenarios);
  assertEquals((await db.from("scenarios").select()).data, tables().scenarios);
});

Deno.test("stub_db: the chat's run reader still receives the flag R980-F1 reads", async () => {
  const run = {
    id: "99999999-9999-4999-8999-999999999999", project_id: "p", status: "done", exploratory: true,
    model_validation_id: "88888888-8888-4888-8888-888888888802", unrelated_column: "x",
  };
  const db = makeStubDb({ simulation_runs: [run] });
  const row = await loadRun(db as unknown as Parameters<typeof loadRun>[0], "p", run.id);
  assertEquals(row?.exploratory, true);
  assertEquals((row as Record<string, unknown> | null)?.unrelated_column, undefined, "the stub returned a column nobody selected");
});
