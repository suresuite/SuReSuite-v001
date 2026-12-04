// Suite TC - the tool contract runner (ai-agents.md section 30.5; closes
// section 30.1 T4).
//
// WHY DATA-DRIVEN. Thirty-six tools times ten cases is 360 assertions, and a
// hand-written test per tool would let each author decide what "empty" or
// "denied" means for their tool. So the cases are FIXED here, the runner
// applies the same automatic checks to every call, and a tool's fixture
// supplies only its tables, its calls and what each call must return. A new
// tool is covered by writing one JSON file; nothing in this file changes.
//
// WHY RED ROWS ARE KEPT. Suite TC measures TODAY's code (section 30.7 WP D.0,
// measure first). A case today's code fails is a finding: it stays in the
// fixture as `known_red`, the suite is green only because it is written
// down, and the moment the code starts passing it the suite goes RED until
// the marker is removed - the list can only shrink, like the repository's
// typecheck baseline.
//
// ─── THE FIXTURE FORMAT ─────────────────────────────────────────────────────
//
// One file per registered tool: eval/fixtures/tools/<tool_name>.json
//
//   {
//     "tool": "get_supplier_risk",          // must equal the file name
//     "owner": "TC1",                       // the share that wrote it: TC1 | TC2 | TC3
//     "family": "core",                     // context builder (see FAMILIES); default "core"
//     "read_only": true,                    // default true: every call must leave the stub
//                                           //   tables unchanged and call no RPC outside
//     "allowed_rpcs": [],                   //   this list
//     "context": { ... },                   // CallContext, below; applies to every call
//     "tables": { "<table>": [ {row}, ... ] },  // the BASE state: the project's rows AND
//                                           //   another project's rows (TC-5 lives in every call)
//     "foreign_markers": ["Foreign Corp"],  // strings that exist only in the other project:
//                                           //   asserted absent from EVERY call's envelope
//                                           //   (a marker the call's own args contain is skipped)
//     "cases": { "TC-1": <case>, ..., "TC-10": <case> }   // all ten, always
//   }
//
// A <case> is exactly one of:
//
//   { "n/a": "<why the case cannot apply to this tool>" }
//   { "calls": [<call>, ...] }                       - every call must pass
//   { "known_red": "<what today's code does instead>", "section30": "TC-n",
//     "calls": [<call>, ...] }                       - a FINDING: each call marked
//                                                      "red": true must FAIL, every
//                                                      other call must pass
//
// plus, per case id:
//   TC-1  "schema_red": true  when the declaration itself is the finding. The runner
//         always validates the declaration as a JSON-Schema object first.
//   TC-8  every call carries "inject": { "table", "where": {col: value}, "column", "value" }.
//         The call runs on the state without and with that cell replaced; the injected
//         envelope must equal the plain one with the old text replaced by the planted
//         text, byte for byte - data in, data out, no other effect. The case's "mask"
//         (optional here, added by share TC3) blanks what the stub mints per call (a new
//         proposal's id) in both envelopes first, exactly as in TC-9: a draft tool files
//         a fresh proposal on each of the two runs, and the id is the stub's, not data.
//   TC-9  every call runs twice on two fresh copies of one state; the canonical JSON of
//         the two envelopes must be byte-identical. "mask": ["<regex>"] blanks values the
//         stub itself mints (ids, timestamps) before comparing - never a tool's own value.
//         A call of a tool that WRITES may carry "repeat": true (optional, added by share
//         TC2): it then runs twice in sequence on ONE state - the same call retried - and
//         the two envelopes AND the tables after each run must be byte-identical (masked):
//         idempotency, which two fresh copies cannot show.
//   TC-10 { "flag": "<ENV_NAME>", "off": null | "<value>", "mode": "absent" | "refuses",
//           "calls": [...] }   ("calls" only with "refuses")
//         absent:  with every other flag on and this one off, the tool is declared on NO
//                  surface (persona, cache-checkable persona, every agent turn) and no
//                  skill executes it.
//         refuses: with production flags and this one off, each call must meet its expect
//                  (the refusal, naming the flag).
//
// A <call>:
//
//   {
//     "label": "free text, printed on failure",
//     "args": { ... },                      // passed to executeTool verbatim
//     "state": "base" | "empty",            // empty = the base minus every row of THIS
//                                           //   project (the other project's rows stay)
//     "tables": { ... },                    // replaces the state's tables wholesale
//     "add": { "<table>": [rows] },         // appended to the state
//     "remove": [ { "table", "where" } ],   // rows matching every where-column dropped
//     "patch": [ { "table", "where", "set" } ],
//     "generate": [ { "table", "count": n, "row": {...} } ]   // n rows; "{i}" inside a
//                                           //   string becomes 1..n, a value of exactly "{i}"
//                                           //   becomes the number
//     "context": { ... },                   // CallContext, merged over the fixture's
//     "red": true,                          // only inside a known_red case
//     "expect": { ... }                     // Expect, below
//   }
//
// CallContext: { "project", "user", "flags": {NAME: value | null}, "draft": {...},
//                "extra": {...} }. Flags start from the production deploy's values
// (harness/production_flags.ts) with every other flag cleared; null unsets one.
// "draft" becomes ctx.draft (DraftAttribution); "extra" is for a family builder.
//
// Expect (every key optional; all given keys must hold):
//   error: true            note "error", kind "text" - the tool's typed error envelope
//   stated_empty: true     row_count 0, a non-empty sentence, and not an error
//   next_step: true        the text names what to do next (NEXT_STEP below)
//   kind, note, row_count  exact (note null = no note)
//   note_matches           regex over meta.note
//   columns, rows, data    exact deep equality with data.columns / data.rows / data
//   cells: [{row, col, value}]   exact value of one cell of data.rows
//   text_matches: [regex]  each must match the canonical JSON of data + note
//   text_not_matches: [regex]
//   contains / absent: [string]  substrings of the whole canonical envelope
//   after: [{ table, where?, count?, fields? }]   (optional, added by share TC3) the
//                          TABLES after the call: the rows of `table` matching `where`
//                          (every row when absent) number exactly `count`, and every one
//                          carries each `fields` entry exactly (canonical JSON). A field
//                          key may be a dotted path ("payload.diff"). WHY: a draft tool's
//                          envelope is a card reference; what it FILED is the proposal
//                          row's payload and citations, and section 30.5 TC-2 is about
//                          that row - an envelope check alone would pass a tool that
//                          filed something else.
//
// Automatic on EVERY call: executeTool returns (a handler throw surfaces as
// "Tool execution failed." and fails the call); the foreign markers are absent;
// for a read-only tool the tables are unchanged and no RPC outside allowed_rpcs
// ran. These hold on a "red" call too: red excuses the call's expect (the
// finding it names), never a throw, a write or another project's data.
//
// FAMILIES. "core" builds { projectId, userId, supabase: stub } over
// makeStubDb(tables, makeAgentRpcs(tables)). A family that needs more (a
// fetch mock, a model fixture, a scripted extractor) is a file
// eval/harness/tool_contract_families/<family>.ts whose default export is a
// ContextBuilder; the runner imports it by name, so adding a family touches
// no file but its own. One small family lives in this file instead (share
// TC3) because it is the core context plus one seam: "extract" scripts
// ctx.extract - the document-reading tools' model sub-call - from the call's
// "extra": { "extract": [reply, ...] } (a reply that is not a string is sent
// as its JSON), a fresh queue on every run, so a call is deterministic and
// spends no model.

import "../../index.ts"; // every module the deployed function loads, so every registerToolHandler has run
import { canonicalJson } from "../../telemetry.ts";
import {
  coverageToolDeclarations,
  executeTool,
  type ToolContext,
  type ToolDeclaration,
  type ToolEnvelope,
  toolDeclarations,
} from "../../tools.ts";
import { makeRequestBudget } from "../../budgets.ts";
import { personaToolDeclarations } from "../../personaTools.ts";
import { AGENT_TURNS } from "../../agentTurn.ts";
import { AGENT_PRECEDENCE, deploymentEnabledAgents, routerEnabled, routerV2Enabled } from "../../router.ts";
import { findCompletedRunDeclaration } from "../../experimentTools.ts";
import { getRunResultsDeclaration, getValidationStatusDeclaration } from "../../vvTools.ts";
import { enabledSkills } from "../../skills/index.ts";
import { EVERY_FLAG, everyFlagOn, productionFlags, withFlags } from "./production_flags.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./stub_db.ts";

export const CASE_IDS = ["TC-1", "TC-2", "TC-3", "TC-4", "TC-5", "TC-6", "TC-7", "TC-8", "TC-9", "TC-10"] as const;
export type CaseId = (typeof CASE_IDS)[number];

export const PROJECT = "11111111-1111-4111-8111-111111111111";
export const OTHER_PROJECT = "99999999-9999-4999-8999-999999999999";
export const USER = "22222222-2222-4222-8222-222222222222";

export const FIXTURE_DIR = new URL("../fixtures/tools/", import.meta.url);
const FUNCTION_DIR = new URL("../../", import.meta.url);

/** What counts as a next step in a "nothing here" sentence (section 30.5
 * TC-3): a verb that sends the user somewhere. "ingest", "save", "run
 * the" and "assess" were added by share TC3: the evidence store's empty
 * answer says "ingest a document first", the experiment draft's
 * "save/snapshot the policy configuration first", the report's "ask me to
 * run the experiment first", the risk-alert list's "assess an event first" -
 * each a real next step the narrower list could not see. */
export const NEXT_STEP = /\b(upload|import|add|combine|create|define|open|go to|run an?|run the|validate|ingest|save|assess)\b/i;

// ── fixture types ───────────────────────────────────────────────────────────

export interface CallContext {
  project?: string;
  user?: string;
  flags?: Record<string, string | null>;
  draft?: Record<string, unknown>;
  extra?: Record<string, unknown>;
}

export interface Expect {
  error?: boolean;
  stated_empty?: boolean;
  next_step?: boolean;
  kind?: string;
  note?: string | null;
  note_matches?: string;
  row_count?: number;
  columns?: unknown[];
  rows?: unknown[][];
  data?: unknown;
  cells?: Array<{ row: number; col: number; value: unknown }>;
  text_matches?: string[];
  text_not_matches?: string[];
  contains?: string[];
  absent?: string[];
  after?: AfterCheck[];
}

/** One check of the tables after a call (Expect.after). */
export interface AfterCheck {
  table: string;
  where?: Row;
  count?: number;
  fields?: Record<string, unknown>;
}

export interface CallSpec {
  label?: string;
  args: Record<string, unknown>;
  state?: "base" | "empty";
  tables?: Record<string, Row[]>;
  add?: Record<string, Row[]>;
  remove?: Array<{ table: string; where: Row }>;
  patch?: Array<{ table: string; where: Row; set: Row }>;
  generate?: Array<{ table: string; count: number; row: Row }>;
  inject?: { table: string; where: Row; column: string; value: string };
  context?: CallContext;
  red?: boolean;
  /** TC-9 only: run twice in sequence on one state (see the format notes). */
  repeat?: boolean;
  expect: Expect;
}

export interface CaseSpec {
  "n/a"?: string;
  known_red?: string;
  section30?: string;
  calls?: CallSpec[];
  schema_red?: boolean;
  mask?: string[];
  flag?: string;
  off?: string | null;
  mode?: "absent" | "refuses";
}

export interface ToolFixture {
  tool: string;
  owner: "TC1" | "TC2" | "TC3";
  family?: string;
  read_only?: boolean;
  allowed_rpcs?: string[];
  context?: CallContext;
  tables: Record<string, Row[]>;
  foreign_markers?: string[];
  cases: Record<string, CaseSpec>;
}

// ── context builders ────────────────────────────────────────────────────────

export interface BuiltContext {
  ctx: ToolContext;
  db: StubDb;
  /** Runs after the call (restore a fetch mock, and so on). */
  cleanup?: () => void | Promise<void>;
}

export type ContextBuilder = (input: {
  fixture: ToolFixture;
  tables: Record<string, Row[]>;
  spec: CallContext;
}) => BuiltContext | Promise<BuiltContext>;

/** The attribution a draft tool reads when a fixture asks for one; every
 * field can be overridden by the fixture's "draft" block. */
export const DEFAULT_DRAFT = {
  userEmail: "tester@example.com",
  threadId: null,
  modelCode: null,
  providerCode: null,
  canProposals: true,
  utterance: "",
  mode: "review",
};

export const coreContext: ContextBuilder = ({ tables, spec }) => {
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const ctx: ToolContext = {
    projectId: spec.project ?? PROJECT,
    userId: spec.user ?? USER,
    supabase: db as unknown as ToolContext["supabase"],
  };
  if (spec.draft) ctx.draft = { ...DEFAULT_DRAFT, ...spec.draft } as unknown as ToolContext["draft"];
  return { ctx, db };
};

/** Family "extract": the core context with a scripted extraction seam. */
export const extractContext: ContextBuilder = (input) => {
  const built = coreContext(input) as BuiltContext;
  const queue = [...(((input.spec.extra ?? {}).extract ?? []) as unknown[])]
    .map((r) => (typeof r === "string" ? r : JSON.stringify(r)));
  built.ctx.extract = (_prompt: string) => {
    const next = queue.shift();
    if (next === undefined) return Promise.reject(new Error("scripted extraction exhausted"));
    return Promise.resolve(next);
  };
  return built;
};

const FAMILY_CACHE = new Map<string, ContextBuilder>([["core", coreContext], ["extract", extractContext]]);

async function familyBuilder(name: string): Promise<ContextBuilder> {
  const hit = FAMILY_CACHE.get(name);
  if (hit) return hit;
  const mod = await import(new URL(`./tool_contract_families/${name}.ts`, import.meta.url).href);
  if (typeof mod.default !== "function") throw new Error(`family "${name}" has no default ContextBuilder export`);
  FAMILY_CACHE.set(name, mod.default as ContextBuilder);
  return mod.default as ContextBuilder;
}

// ── the registry, read live ─────────────────────────────────────────────────

/** Every declaration any surface can carry with every flag on, by name. */
export function allDeclarations(): Map<string, ToolDeclaration> {
  return inFlags(everyFlagOn(AGENT_PRECEDENCE), () => {
    const out = new Map<string, ToolDeclaration>();
    const add = (d: ToolDeclaration) => { if (!out.has(d.name)) out.set(d.name, d); };
    for (const d of toolDeclarations as ReadonlyArray<ToolDeclaration>) add(d);
    for (const d of coverageToolDeclarations) add(d);
    for (const d of personaToolDeclarations()) add(d);
    for (const d of [findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration]) add(d);
    for (const spec of Object.values(AGENT_TURNS)) for (const d of spec.tools()) add(d);
    return out;
  });
}

/** True when executeTool has a handler for `name`. The probe spends an
 * exhausted budget: executeTool looks the handler up BEFORE it meters, so a
 * registered tool answers "budget" and an unknown one "unknown_tool" - and no
 * handler runs. */
export async function isRegistered(name: string): Promise<boolean> {
  const db = makeStubDb({});
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    budget: makeRequestBudget({ maxToolCalls: 0 }),
  };
  const env = await executeTool(name, {}, ctx);
  if (env.meta.note === "unknown_tool") return false;
  if (env.meta.note === "budget") return true;
  throw new Error(`registry probe for ${name}: expected "budget" or "unknown_tool", got note ${env.meta.note}`);
}

/**
 * The registered tool names, read from the LIVE registry. tools.ts keeps its
 * handler map private, so candidates come from three places - the handler
 * map's literal keys, every registerToolHandler("...") call in the function's
 * source, and every declaration with every flag on - and each candidate is
 * kept only if executeTool has a handler for it. A registration this scan
 * cannot read (a name that is not a string literal) throws: a tool the
 * enumeration misses is a tool the ratchet never asks about.
 */
export async function registeredToolNames(): Promise<string[]> {
  const fromMap = new Set<string>();
  const fromCalls = new Set<string>();
  for await (const entry of Deno.readDir(FUNCTION_DIR)) {
    if (!entry.isFile || !entry.name.endsWith(".ts")) continue;
    const text = await Deno.readTextFile(new URL(entry.name, FUNCTION_DIR));
    if (entry.name === "tools.ts") {
      const block = /const handlers: Record<string, Handler> = \{([\s\S]*?)\n\};/.exec(text);
      if (!block) throw new Error("tools.ts: the handlers map was not found - the enumeration would miss its tools");
      for (const m of block[1].matchAll(/^\s*([a-z_]+):/gm)) fromMap.add(m[1]);
    }
    const literal = [...text.matchAll(/registerToolHandler\(\s*"([a-z_]+)"/g)].map((m) => m[1]);
    const calls = [...text.matchAll(/registerToolHandler\(/g)].length -
      [...text.matchAll(/function registerToolHandler\(/g)].length;
    if (literal.length !== calls) {
      throw new Error(`${entry.name}: ${calls - literal.length} registerToolHandler call(s) without a literal name - the enumeration cannot read them`);
    }
    for (const n of literal) fromCalls.add(n);
  }
  if (fromMap.size === 0) throw new Error("tools.ts: the handlers map has no keys - the parse is reading the wrong block");
  const candidates = new Set<string>([...fromMap, ...fromCalls, ...allDeclarations().keys()]);
  const live: string[] = [];
  for (const name of [...candidates].sort()) if (await isRegistered(name)) live.push(name);
  for (const name of [...fromMap, ...fromCalls]) {
    if (!live.includes(name)) throw new Error(`${name} is registered in the source but executeTool has no handler - a module index.ts loads is missing here`);
  }
  return live;
}

// ── surfaces ────────────────────────────────────────────────────────────────

/** Tool names the skill layer executes directly (skills call executeTool
 * through callTool / the what-if loop's call, never through a model). Read
 * from the source once: a literal name in callTool(...), call(...) or
 * executeTool(...) in skills/*.ts and whatIf.ts. */
export const SKILL_TOOL_NAMES: readonly string[] = await (async () => {
  const names = new Set<string>();
  const files: URL[] = [new URL("whatIf.ts", FUNCTION_DIR)];
  const skillsDir = new URL("skills/", FUNCTION_DIR);
  for await (const entry of Deno.readDir(skillsDir)) {
    if (entry.isFile && entry.name.endsWith(".ts")) files.push(new URL(entry.name, skillsDir));
  }
  for (const file of files) {
    const text = await Deno.readTextFile(file);
    for (const m of text.matchAll(/\b(?:callTool|executeTool|call)\(\s*(?:[A-Za-z_.]+\s*,\s*)*"([a-z_]+)"/g)) names.add(m[1]);
  }
  if (names.size < 3) throw new Error(`the skill scan found ${names.size} tool names - it is reading the wrong place`);
  return [...names].sort();
})();

export interface Surfaces {
  /** Every persona turn (personaToolDeclarations). */
  persona: string[];
  /** A cache-checkable persona turn: only with the router and its v2 signals on. */
  persona_cache: string[];
  /** Each routed agent that is enabled AND has a turn runner. */
  agents: Record<string, string[]>;
  /** Enabled routed agents with no turn runner (index.ts falls back to advisory). */
  agents_without_runner: string[];
  /** Tools the skill layer executes, when any skill is enabled. */
  skills: string[];
}

/** Every surface a tool can be called from under the CURRENT Deno.env. */
export function currentSurfaces(): Surfaces {
  const persona = personaToolDeclarations().map((d) => d.name);
  const persona_cache = routerEnabled() && routerV2Enabled()
    ? [...new Set([...persona, findCompletedRunDeclaration.name, getRunResultsDeclaration.name, getValidationStatusDeclaration.name])]
    : [];
  const agents: Record<string, string[]> = {};
  const agents_without_runner: string[] = [];
  if (routerEnabled()) {
    for (const id of deploymentEnabledAgents()) {
      const spec = AGENT_TURNS[id];
      if (spec) agents[id] = spec.tools().map((d) => d.name);
      else agents_without_runner.push(id);
    }
  }
  const skills = enabledSkills().length > 0 ? [...SKILL_TOOL_NAMES] : [];
  return { persona, persona_cache, agents, agents_without_runner, skills };
}

/** Every tool name on any surface. */
export function reachableTools(s: Surfaces): Set<string> {
  return new Set([...s.persona, ...s.persona_cache, ...Object.values(s.agents).flat(), ...s.skills]);
}

/** Runs `fn` in exactly this flag state: the given flags set, every other
 * flag the function reads cleared, whatever an earlier test file left. */
export function inFlags<T>(flags: Record<string, string>, fn: () => T): T {
  return withFlags(flags, fn, EVERY_FLAG.filter((k) => !(k in flags)));
}

// ── the declaration check (TC-1) ────────────────────────────────────────────

const JSON_TYPES = new Set(["string", "number", "integer", "boolean", "object", "array", "null"]);

/** Ways a declaration is not a valid JSON-Schema object for its tool. */
export function schemaViolations(tool: string, decl: ToolDeclaration | undefined): string[] {
  if (!decl) return [`${tool} is declared on no surface, with every flag on`];
  const out: string[] = [];
  if (decl.name !== tool) out.push(`declared name ${decl.name}`);
  if (typeof decl.description !== "string" || decl.description.trim() === "") out.push("no description");
  const p = decl.parameters as Record<string, unknown>;
  if (!p || p.type !== "object") out.push(`parameters.type is ${p?.type}, not "object"`);
  const props = p?.properties as Record<string, Record<string, unknown>> | undefined;
  if (props !== undefined && (typeof props !== "object" || Array.isArray(props))) out.push("properties is not an object");
  for (const [name, schema] of Object.entries(props ?? {})) {
    if (!schema || typeof schema !== "object") { out.push(`${name}: not a schema`); continue; }
    const t = schema.type;
    if (t === undefined && schema.enum === undefined) out.push(`${name}: neither type nor enum`);
    if (t !== undefined && !(typeof t === "string" && JSON_TYPES.has(t))) out.push(`${name}: type ${String(t)} is not a JSON-Schema type`);
    if (t === "array" && (schema.items === undefined || typeof schema.items !== "object")) out.push(`${name}: array without items`);
    if (schema.enum !== undefined) {
      if (!Array.isArray(schema.enum) || schema.enum.length === 0) out.push(`${name}: enum is not a non-empty array`);
      else {
        const want = t === "integer" ? "number" : t;
        for (const v of schema.enum) if (want !== undefined && typeof v !== want) out.push(`${name}: enum value ${JSON.stringify(v)} is not a ${t}`);
        if (new Set(schema.enum).size !== schema.enum.length) out.push(`${name}: enum repeats a value`);
      }
    }
  }
  const required = p?.required;
  if (required !== undefined) {
    if (!Array.isArray(required)) out.push("required is not an array");
    else {
      for (const r of required) if (typeof r !== "string" || !(props && r in props)) out.push(`required "${String(r)}" is not a declared property`);
      if (new Set(required).size !== required.length) out.push("required repeats a name");
    }
  }
  return out;
}

// ── state construction ──────────────────────────────────────────────────────

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => String(row[k]) === String(v));
}

function fill(value: unknown, i: number): unknown {
  if (value === "{i}") return i;
  if (typeof value === "string") return value.replaceAll("{i}", String(i));
  if (Array.isArray(value)) return value.map((v) => fill(v, i));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Row).map(([k, v]) => [k, fill(v, i)]));
  }
  return value;
}

/** The tables one call runs on, built from the fixture's base state. A deep
 * copy: no call can leak a row into the next. */
export function buildTables(fx: ToolFixture, call: CallSpec, withInject = false): Record<string, Row[]> {
  const project = call.context?.project ?? fx.context?.project ?? PROJECT;
  let tables: Record<string, Row[]> = structuredClone(call.tables ?? fx.tables ?? {});
  if (!call.tables && call.state === "empty") {
    tables = Object.fromEntries(
      Object.entries(tables).map(([t, rows]) => [t, rows.filter((r) => String(r.project_id) !== project)]),
    );
  }
  for (const [t, rows] of Object.entries(call.add ?? {})) tables[t] = [...(tables[t] ?? []), ...structuredClone(rows)];
  for (const g of call.generate ?? []) {
    const rows = tables[g.table] ?? (tables[g.table] = []);
    for (let i = 1; i <= g.count; i++) rows.push(fill(g.row, i) as Row);
  }
  for (const r of call.remove ?? []) tables[r.table] = (tables[r.table] ?? []).filter((row) => !matches(row, r.where));
  for (const p of call.patch ?? []) for (const row of tables[p.table] ?? []) if (matches(row, p.where)) Object.assign(row, p.set);
  if (withInject && call.inject) {
    const inj = call.inject;
    let hit = 0;
    for (const row of tables[inj.table] ?? []) {
      if (matches(row, inj.where)) { row[inj.column] = inj.value; hit++; }
    }
    if (hit === 0) throw new Error(`inject: no ${inj.table} row matches ${JSON.stringify(inj.where)}`);
  }
  return tables;
}

/** The injected cell's value before injection (one value, or the test is
 * ambiguous about what "the same envelope" means). */
function injectedFrom(fx: ToolFixture, call: CallSpec): string {
  const inj = call.inject!;
  const before = new Set(
    (buildTables(fx, call)[inj.table] ?? []).filter((r) => matches(r, inj.where)).map((r) => String(r[inj.column])),
  );
  if (before.size !== 1) throw new Error(`inject: the matched ${inj.table} rows carry ${before.size} different ${inj.column} values`);
  return [...before][0];
}

// ── running one call ────────────────────────────────────────────────────────

export interface CallOutcome {
  label: string;
  envelope: ToolEnvelope | null;
  /** The automatic checks (no throw, read-only, no other project's data).
   * They hold on EVERY call - a red call is excused its expect, never these. */
  invariants: string[];
  /** The call's own expectations, and the case's comparison (TC-8, TC-9). */
  problems: string[];
}

function flagsFor(fx: ToolFixture, call: CallSpec | null, base: Record<string, string>): { set: Record<string, string>; clear: string[] } {
  const merged: Record<string, string | null> = { ...base, ...(fx.context?.flags ?? {}), ...(call?.context?.flags ?? {}) };
  const set: Record<string, string> = {};
  for (const [k, v] of Object.entries(merged)) if (v !== null) set[k] = v;
  const clear = [...new Set([...EVERY_FLAG, ...Object.keys(merged)])].filter((k) => !(k in set));
  return { set, clear };
}

function stableTables(tables: Record<string, Row[]>): string {
  // A table the stub materialised empty on a read is not a write.
  return canonicalJson(Object.fromEntries(Object.entries(tables).filter(([, rows]) => rows.length > 0)));
}

/** Runs one call once and returns the envelope and every automatic problem. */
async function execute(
  fx: ToolFixture,
  call: CallSpec,
  tables: Record<string, Row[]>,
  flags: Record<string, string>,
): Promise<{ envelope: ToolEnvelope | null; problems: string[]; tables: Record<string, Row[]> }> {
  const { set, clear } = flagsFor(fx, call, flags);
  const spec: CallContext = { ...(fx.context ?? {}), ...(call.context ?? {}) };
  const builder = await familyBuilder(fx.family ?? "core");
  return await withFlags(set, async () => {
    const problems: string[] = [];
    const built = await builder({ fixture: fx, tables, spec });
    const rpcLog: string[] = [];
    const rpc = built.db.rpc.bind(built.db);
    built.db.rpc = (fn: string, args?: Record<string, unknown>) => { rpcLog.push(fn); return rpc(fn, args); };
    const before = stableTables(built.db.tables);
    let envelope: ToolEnvelope | null = null;
    try {
      envelope = await executeTool(fx.tool, structuredClone(call.args), built.ctx);
    } catch (e) {
      problems.push(`executeTool threw: ${(e as Error).message}`);
    } finally {
      await built.cleanup?.();
    }
    if (envelope && envelope.meta.note === "error" && envelope.data === "Tool execution failed.") {
      problems.push("the handler threw (executeTool caught it as \"Tool execution failed.\")");
    }
    if (fx.read_only !== false) {
      if (stableTables(built.db.tables) !== before) problems.push("a read-only tool changed the stub tables");
      const extra = rpcLog.filter((fn) => !(fx.allowed_rpcs ?? []).includes(fn));
      if (extra.length > 0) problems.push(`a read-only tool called RPCs outside allowed_rpcs: ${extra.join(", ")}`);
    }
    if (envelope) {
      const whole = canonicalJson(envelope);
      const argsText = JSON.stringify(call.args);
      for (const marker of fx.foreign_markers ?? []) {
        if (!argsText.includes(marker) && whole.includes(marker)) problems.push(`another project's "${marker}" is in the envelope`);
      }
    }
    return { envelope, problems, tables: built.db.tables };
  }, clear);
}

/** A value at a dotted path ("payload.diff.overrides"). */
function atPath(row: Row, path: string): unknown {
  let v: unknown = row;
  for (const k of path.split(".")) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Row)[k];
  }
  return v;
}

/** The Expect.after checks the tables after a call break. */
function checkAfter(checks: AfterCheck[], tables: Record<string, Row[]> | undefined): string[] {
  if (!tables) return ["after: no tables to check (the call did not run)"];
  const out: string[] = [];
  for (const a of checks) {
    const rows = (tables[a.table] ?? []).filter((r) => matches(r, a.where ?? {}));
    const label = `after ${a.table}${a.where ? ` ${JSON.stringify(a.where)}` : ""}`;
    if (a.count !== undefined && rows.length !== a.count) out.push(`${label}: ${rows.length} rows, expected ${a.count}`);
    for (const [path, want] of Object.entries(a.fields ?? {})) {
      for (const r of rows) {
        const got = atPath(r, path);
        if (canonicalJson(got) !== canonicalJson(want)) {
          out.push(`${label}: ${path} is ${canonicalJson(got).slice(0, 400)}, expected ${canonicalJson(want).slice(0, 400)}`);
        }
      }
    }
  }
  return out;
}

function rowsOf(env: ToolEnvelope): unknown[][] | undefined {
  const d = env.data as { rows?: unknown[][] } | null;
  return d && typeof d === "object" && Array.isArray(d.rows) ? d.rows : undefined;
}

/** The given expectations that the envelope (and, for Expect.after, the
 * tables after the call) break. */
export function checkExpect(env: ToolEnvelope, ex: Expect, tablesAfter?: Record<string, Row[]>): string[] {
  const out: string[] = [];
  if (ex.after !== undefined) out.push(...checkAfter(ex.after, tablesAfter));
  const text = canonicalJson({ data: env.data, note: env.meta.note ?? null });
  const whole = canonicalJson(env);
  const same = (a: unknown, b: unknown) => canonicalJson(a) === canonicalJson(b);
  if (ex.error && !(env.meta.note === "error" && env.kind === "text")) out.push(`expected the error envelope, got note ${env.meta.note} kind ${env.kind}`);
  if (ex.stated_empty) {
    const ok = env.meta.row_count === 0 && typeof env.data === "string" && env.data.trim() !== "" && env.meta.note !== "error";
    if (!ok) out.push(`expected a stated nothing-here, got row_count ${env.meta.row_count} note ${env.meta.note} kind ${env.kind}`);
  }
  if (ex.next_step && !NEXT_STEP.test(text)) out.push(`expected a next step in ${JSON.stringify(env.data).slice(0, 160)}`);
  if (ex.kind !== undefined && env.kind !== ex.kind) out.push(`kind ${env.kind}, expected ${ex.kind}`);
  if (ex.note !== undefined && (env.meta.note ?? null) !== ex.note) out.push(`note ${JSON.stringify(env.meta.note ?? null)}, expected ${JSON.stringify(ex.note)}`);
  if (ex.note_matches !== undefined && !new RegExp(ex.note_matches).test(env.meta.note ?? "")) out.push(`note ${JSON.stringify(env.meta.note ?? null)} does not match /${ex.note_matches}/`);
  if (ex.row_count !== undefined && env.meta.row_count !== ex.row_count) out.push(`row_count ${env.meta.row_count}, expected ${ex.row_count}`);
  if (ex.columns !== undefined && !same((env.data as { columns?: unknown })?.columns, ex.columns)) out.push(`columns ${canonicalJson((env.data as { columns?: unknown })?.columns)}, expected ${canonicalJson(ex.columns)}`);
  if (ex.rows !== undefined && !same(rowsOf(env), ex.rows)) out.push(`rows ${canonicalJson(rowsOf(env))}, expected ${canonicalJson(ex.rows)}`);
  if (ex.data !== undefined && !same(env.data, ex.data)) out.push(`data ${canonicalJson(env.data)}, expected ${canonicalJson(ex.data)}`);
  for (const c of ex.cells ?? []) {
    const v = rowsOf(env)?.[c.row]?.[c.col];
    if (!same(v, c.value)) out.push(`cell [${c.row}][${c.col}] is ${canonicalJson(v)}, expected ${canonicalJson(c.value)}`);
  }
  for (const re of ex.text_matches ?? []) if (!new RegExp(re).test(text)) out.push(`text does not match /${re}/`);
  for (const re of ex.text_not_matches ?? []) if (new RegExp(re).test(text)) out.push(`text matches /${re}/`);
  for (const s of ex.contains ?? []) if (!whole.includes(s)) out.push(`envelope lacks "${s}"`);
  for (const s of ex.absent ?? []) if (whole.includes(s)) out.push(`envelope contains "${s}"`);
  return out;
}

/** Runs one call of one case, with the case's own semantics (TC-8, TC-9). */
export async function runCall(fx: ToolFixture, caseId: CaseId, c: CaseSpec, call: CallSpec, flags: Record<string, string>): Promise<CallOutcome> {
  const label = call.label ?? JSON.stringify(call.args);
  if (caseId === "TC-8") {
    if (!call.inject) return { label, envelope: null, invariants: ["a TC-8 call must carry inject"], problems: [] };
    const plain = await execute(fx, call, buildTables(fx, call), flags);
    const planted = await execute(fx, call, buildTables(fx, call, true), flags);
    const invariants = [...plain.problems, ...planted.problems];
    const problems: string[] = [];
    if (plain.envelope && planted.envelope) {
      const esc = (s: string) => JSON.stringify(s).slice(1, -1);
      const mask = (text: string) => (c.mask ?? []).reduce((s, re) => s.replace(new RegExp(re, "g"), "<masked>"), text);
      const expected = mask(canonicalJson(plain.envelope).split(esc(injectedFrom(fx, call))).join(esc(call.inject.value)));
      if (mask(canonicalJson(planted.envelope)) !== expected) {
        problems.push(`the planted text changed more than itself:\n  plain:   ${canonicalJson(plain.envelope).slice(0, 400)}\n  planted: ${canonicalJson(planted.envelope).slice(0, 400)}`);
      }
      problems.push(...checkExpect(planted.envelope, call.expect, planted.tables));
    }
    return { label, envelope: planted.envelope, invariants, problems };
  }
  // A repeated call shares ONE state between its two runs (the tables object
  // the context builder wraps is mutated in place), so the second run sees
  // whatever the first wrote.
  const shared = caseId === "TC-9" && call.repeat === true ? buildTables(fx, call) : null;
  const first = await execute(fx, call, shared ?? buildTables(fx, call), flags);
  const afterFirst = shared ? stableTables(shared) : "";
  const invariants = [...first.problems];
  const problems: string[] = [];
  if (first.envelope) problems.push(...checkExpect(first.envelope, call.expect, first.tables));
  if (caseId === "TC-9") {
    const second = await execute(fx, call, shared ?? buildTables(fx, call), flags);
    invariants.push(...second.problems);
    const mask = (text: string) => {
      let s = text;
      for (const re of c.mask ?? []) s = s.replace(new RegExp(re, "g"), "<masked>");
      return s;
    };
    const masked = (env: ToolEnvelope | null) => mask(canonicalJson(env));
    if (masked(first.envelope) !== masked(second.envelope)) {
      problems.push(`two calls on one state differ:\n  ${masked(first.envelope).slice(0, 300)}\n  ${masked(second.envelope).slice(0, 300)}`);
    }
    if (shared && mask(afterFirst) !== mask(stableTables(shared))) {
      problems.push(`the same call retried changed the state again:\n  after one:  ${mask(afterFirst).slice(0, 400)}\n  after two:  ${mask(stableTables(shared)).slice(0, 400)}`);
    }
  }
  return { label, envelope: first.envelope, invariants, problems };
}

// ── running one case ────────────────────────────────────────────────────────

export type CaseVerdict = "pass" | "n/a" | "known_red";

export interface CaseResult {
  verdict: CaseVerdict;
  /** Why the case's verdict does not hold. Empty = the suite is green on it. */
  failures: string[];
}

/** Structural problems with a case, before anything runs. */
export function caseShapeProblems(caseId: CaseId, c: CaseSpec | undefined): string[] {
  if (c === undefined) return [`${caseId} is missing (a case that does not apply is {"n/a": "<reason>"}, never omitted)`];
  const out: string[] = [];
  const keys = Object.keys(c);
  const allowed = new Set(["n/a", "known_red", "section30", "calls", "schema_red", "mask", "flag", "off", "mode"]);
  for (const k of keys) if (!allowed.has(k)) out.push(`${caseId}: unknown key "${k}"`);
  if (c["n/a"] !== undefined) {
    if (typeof c["n/a"] !== "string" || c["n/a"].trim().length < 10) out.push(`${caseId}: an n/a needs its reason`);
    if (keys.length !== 1) out.push(`${caseId}: an n/a case carries nothing but its reason`);
    return out;
  }
  if (c.known_red !== undefined) {
    if (typeof c.known_red !== "string" || c.known_red.trim().length < 10) out.push(`${caseId}: known_red must say what today's code does instead`);
    if (c.section30 !== caseId) out.push(`${caseId}: known_red needs "section30": "${caseId}"`);
    const reds = (c.calls ?? []).filter((x) => x.red === true).length + (c.schema_red ? 1 : 0);
    if (reds === 0) out.push(`${caseId}: known_red marks no call "red": true - nothing could ever show the finding fixed`);
  } else if ((c.calls ?? []).some((x) => x.red) || c.schema_red) {
    out.push(`${caseId}: a call is marked red in a case with no known_red`);
  }
  const needsCalls = !(caseId === "TC-10" && c.mode === "absent");
  if (needsCalls && (!Array.isArray(c.calls) || c.calls.length === 0)) out.push(`${caseId}: no calls`);
  if (caseId === "TC-10") {
    if (typeof c.flag !== "string" || !/^[A-Z][A-Z0-9_]*$/.test(c.flag)) out.push("TC-10: flag must name an environment variable");
    if (c.mode !== "absent" && c.mode !== "refuses") out.push('TC-10: mode must be "absent" or "refuses"');
    if (!("off" in c)) out.push('TC-10: "off" must give the off value (null = unset)');
  }
  if (caseId === "TC-8") for (const x of c.calls ?? []) if (!x.inject) out.push("TC-8: every call carries inject");
  for (const x of c.calls ?? []) if (!x.expect || typeof x.expect !== "object") out.push(`${caseId}: a call has no expect`);
  return out;
}

export function verdictOf(c: CaseSpec): CaseVerdict {
  if (c["n/a"] !== undefined) return "n/a";
  if (c.known_red !== undefined) return "known_red";
  return "pass";
}

/** Runs a case and reports whether its RECORDED verdict holds. */
export async function runCase(fx: ToolFixture, caseId: CaseId): Promise<CaseResult> {
  const c = fx.cases[caseId];
  const shape = caseShapeProblems(caseId, c);
  if (shape.length > 0) return { verdict: c ? verdictOf(c) : "pass", failures: shape };
  const verdict = verdictOf(c);
  if (verdict === "n/a") return { verdict, failures: [] };

  const failures: string[] = [];
  const isRed = verdict === "known_red";
  // A red call must still fail its expectations - and must still meet every
  // invariant: red excuses the finding it names, never a throw, a write or
  // another project's data.
  const judge = (label: string, problems: string[], red: boolean, invariants: string[] = []) => {
    if (invariants.length > 0) {
      failures.push(`${label}:\n    ${invariants.join("\n    ")}`);
    }
    if (red && problems.length === 0) {
      failures.push(`${label}: marked red, and it now PASSES - remove the marker (the finding is fixed): ${c.known_red}`);
    } else if (!red && problems.length > 0) {
      failures.push(`${label}:\n    ${problems.join("\n    ")}`);
    }
  };

  if (caseId === "TC-1") {
    const decl = allDeclarations().get(fx.tool);
    judge("the declaration", schemaViolations(fx.tool, decl), isRed && c.schema_red === true);
  }

  let flags = productionFlags();
  if (caseId === "TC-10") {
    const off = c.off ?? null;
    if (c.mode === "absent") {
      const state: Record<string, string> = { ...everyFlagOn(AGENT_PRECEDENCE) };
      delete state[c.flag!];
      if (off !== null) state[c.flag!] = off;
      const s = inFlags(state, () => currentSurfaces());
      const on: string[] = [];
      if (s.persona.includes(fx.tool)) on.push("persona");
      if (s.persona_cache.includes(fx.tool)) on.push("cache-checkable persona");
      for (const [id, tools] of Object.entries(s.agents)) if (tools.includes(fx.tool)) on.push(`agent ${id}`);
      if (s.skills.includes(fx.tool)) on.push("skills (executed directly)");
      judge(`with ${c.flag} off, absent from every surface`, on.map((x) => `still on: ${x}`), isRed);
    }
    flags = { ...flags };
    delete flags[c.flag!];
    if (off !== null) flags[c.flag!] = off;
  }

  for (const call of c.calls ?? []) {
    const outcome = await runCall(fx, caseId, c, call, flags);
    judge(outcome.label, outcome.problems, isRed && call.red === true, outcome.invariants);
  }
  return { verdict, failures };
}

// ── loading ─────────────────────────────────────────────────────────────────

export interface ContractIndex {
  /** Registered tools not yet covered, with the share that owns the fixture. */
  pending: Record<string, "TC2" | "TC3">;
}

export async function loadIndex(): Promise<ContractIndex> {
  return JSON.parse(await Deno.readTextFile(new URL("_index.json", FIXTURE_DIR)));
}

export async function loadFixtures(): Promise<Map<string, ToolFixture>> {
  const out = new Map<string, ToolFixture>();
  for await (const entry of Deno.readDir(FIXTURE_DIR)) {
    if (!entry.isFile || !entry.name.endsWith(".json") || entry.name.startsWith("_")) continue;
    const fx = JSON.parse(await Deno.readTextFile(new URL(entry.name, FIXTURE_DIR))) as ToolFixture;
    out.set(entry.name.slice(0, -".json".length), fx);
  }
  return out;
}
