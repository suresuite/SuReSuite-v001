// list_project_entities must SAY when it cuts the list (ai-agents.md §2.3).
//
// The tool returns at most 100 rows. Until this test it returned the first
// `limit` rows and reported only how many it returned, so on a project with
// more than 100 materials the list looked complete and was not. Its own
// description told models to use it to resolve ids, so a model checking
// whether MAT-xxxx exists read "not in the list" as "does not exist" — the
// INCOM 2027 pilot declined valid change requests that way (560-material
// network). Same class as get_procurement_spend's silent 50-row cut.
//
// No LLM, no network.

import { assert, assertEquals } from "./harness/asserts.ts";
import { executeTool, toolDeclarations, type ToolContext, type ToolEnvelope } from "../tools.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

function ctxOf(tables: Record<string, Row[]>): ToolContext {
  return {
    projectId: PROJECT,
    userId: USER,
    supabase: makeStubDb(tables, makeAgentRpcs(tables)) as unknown as ToolContext["supabase"],
  };
}

const ids = (env: ToolEnvelope): string[] =>
  (((env.data as { rows?: unknown[][] })?.rows ?? []) as unknown[][]).map((r) => String(r[1]));

const mat = (i: number) => `MAT-${String(i).padStart(4, "0")}`;

/** 150 materials from 3 suppliers, no node_list — the logistics fallback path
 * (the pilot's snapshot has no node_list either). */
function logisticsProject(): Record<string, Row[]> {
  const inbound: Row[] = [];
  for (let i = 1; i <= 150; i++) {
    inbound.push({
      project_id: PROJECT, supplier_id: `SUP-00${(i % 3) + 1}`, material_id: mat(i),
      volume: 10, unit_price: 1, lead_time: 2, time_unit: "week",
    });
  }
  return { inbound_logistics: inbound };
}

Deno.test("list_project_entities: a truncated material list says so, with the true total and that absence is not evidence", async () => {
  const ctx = ctxOf(logisticsProject());
  const env = await executeTool("list_project_entities", { entity_type: "material", limit: 100 }, ctx);
  assertEquals(env.meta.row_count, 100);
  const beyond = mat(150);
  assert(!ids(env).includes(beyond), "precondition: MAT-0150 lies beyond the 100-row cut");

  const note = String(env.meta.note ?? "");
  assert(note.includes("showing 100 of 150"), `the note must carry shown and TRUE totals; note was: ${note}`);
  assert(note.includes("material: 150"), `the note must carry the per-type total; note was: ${note}`);
  assert(/may still exist/.test(note), `the note must say a missing id may still exist; note was: ${note}`);
});

Deno.test("list_project_entities: 'all' gives a total per entity type, and the default limit is cut and said", async () => {
  const ctx = ctxOf(logisticsProject());
  const env = await executeTool("list_project_entities", { entity_type: "all" }, ctx);
  assertEquals(env.meta.row_count, 25);
  const note = String(env.meta.note ?? "");
  assert(note.includes("showing 25 of 153"), note);
  assert(note.includes("supplier: 3") && note.includes("material: 150"), note);
});

Deno.test("list_project_entities: the node_list path reports its cut the same way", async () => {
  const nodes: Row[] = [];
  for (let i = 1; i <= 120; i++) nodes.push({ project_id: PROJECT, node_id: mat(i), node_type: "material", node_group: null });
  for (let i = 1; i <= 5; i++) nodes.push({ project_id: PROJECT, node_id: `SUP-${i}`, node_type: "supplier", node_group: null });
  const env = await executeTool("list_project_entities", { entity_type: "material", limit: 50 }, ctxOf({ node_list: nodes }));
  const note = String(env.meta.note ?? "");
  assertEquals(env.meta.row_count, 50);
  assert(note.includes("showing 50 of 120") && note.includes("material: 120"), note);
});

Deno.test("list_project_entities: an uncut list claims no cut", async () => {
  const env = await executeTool("list_project_entities", { entity_type: "supplier" }, ctxOf(logisticsProject()));
  assertEquals(env.meta.row_count, 3);
  assert(!String(env.meta.note ?? "").includes("showing"), `an uncut list must not claim a cut; note was: ${env.meta.note}`);
});

Deno.test("list_project_entities: the pilot's 560-material snapshot — a material beyond the cut is flagged as possibly existing", async () => {
  const dir = new URL("./fixtures/battery/seed-2027/", import.meta.url);
  const tables = JSON.parse(await Deno.readTextFile(new URL("snapshot.json", dir))) as Record<string, Row[]>;
  const env = await executeTool("list_project_entities", { entity_type: "material", limit: 100 }, ctxOf(tables));
  const shown = new Set(ids(env));
  const hidden = (tables.materials ?? []).map((r) => String(r.material_id)).find((id) => !shown.has(id));
  assert(hidden, "precondition: some material of the snapshot lies beyond the cut");
  const note = String(env.meta.note ?? "");
  assert(/showing 100 of \d+/.test(note) && /may still exist/.test(note), `note was: ${note}`);
});

Deno.test("list_project_entities: the description warns that the list can be cut and absence is not evidence", () => {
  const decl = toolDeclarations.find((d) => d.name === "list_project_entities")!;
  assert(/truncat/i.test(decl.description), decl.description);
  assert(/not evidence/i.test(decl.description), decl.description);
});
