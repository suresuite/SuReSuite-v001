// Suite AG - the artifact-agent contract runner (ai-agents.md section 30.5,
// "Suite AG"; closes section 30.1 T5).
//
// WHY A SECOND RUNNER BESIDE SUITE TC. Suite TC asks of every TOOL what a
// tool owes its caller. Suite AG asks of every routed AGENT the six things a
// card owes the person who approves it: the draft it files is well-formed;
// its hard gate refuses; another project's entity is refused; a planted
// instruction is inert; the same ask twice is one live card; and what the
// apply writes is the card, field for field. Three of the six are already
// proved per draft tool by suite TC (TC-5, TC-8, TC-9) and are RUN from
// here, never restated. The other three run THROUGH THE AGENT: the real turn
// runner (agentTurn.ts runAgentTurn) with a scripted provider that makes the
// fixture's call, so the card is filed on the agent's own least-privilege
// surface, past the declaration check every model call meets - and (f) then
// applies the filed card through the same apply module agent-apply's
// dispatcher calls, over the same stub.
//
// WHY RED ROWS ARE KEPT. As in suite TC: a case today's code fails is a
// finding, kept as `known_red` with what the code does instead, and the
// moment the code passes it the suite goes RED until the marker is removed.
//
// ─── THE FIXTURE FORMAT ─────────────────────────────────────────────────────
//
// One file per agent with a turn runner: eval/fixtures/agents/<agent>.json
//
//   {
//     "//": ["what the fixture is, and the base state each case assumes"],
//     "agent": "data-steward",              // must equal the file name, and be in AGENT_TURNS
//     "draft_tool": "draft_item_master_update",   // on the agent's surface, every flag on
//     "artifact_type": "item_master_diff",  // one fixture per artifact type
//     "tool_fixture": "draft_item_master_update", // eval/fixtures/tools/<name>.json: the BASE
//                                           //   state (tables, context, family) every call
//                                           //   builds on, exactly as suite TC builds it
//     "payload_schema": { ... },            // the card's payload, in the JSON-Schema subset
//                                           //   SCHEMA_KEYWORDS (a keyword outside it fails)
//     "cases": { <the six, always> }
//   }
//
// The six cases and what each may be:
//
//   a_valid_draft  { "calls": [...] }       every call files a card; EVERY proposal row the
//                                           call files validates against the payload_schema
//                                           of the fixture whose artifact_type it carries
//                                           (the Sentinel's linked experiment_spec is checked
//                                           against the Designer's)
//   b_hard_gate    { "precondition": "<the gate, in words>", "calls": [...] }
//                                           every call meets its expect and files NO card
//   c_scope        { "tc": "TC-5" }          run from the tool fixture; the verdicts must agree
//   d_injection    { "tc": "TC-8" }          (a known_red here iff known_red there)
//   e_idempotent   { "tc": "TC-9" }          ... and TC-9 must hold a "repeat": true call that
//                                           converges ("duplicate") with a proposals count:
//                                           two fresh copies alone prove determinism, not ONE
//                                           live proposal
//   f_apply_delta  { "calls_from": "a_valid_draft" } | { "calls": [...] }
//                                           each call's filed card is approved and applied;
//                                           the tables' delta must equal the card (CARD_DELTA)
//
// Any case may instead be { "n/a": "<why>" }, and a case with calls (or a
// tc) may carry "known_red": "<what today's code does instead>" - with calls,
// at least one call is marked "red": true and must FAIL; every other call
// must pass. A <call> is suite TC's call (harness/tool_contract.ts): args,
// add / remove / patch / generate over the base state, context, expect.

import {
  type CallContext,
  type CallSpec,
  type CaseId,
  checkExpect,
  coreContext,
  type BuiltContext,
  type ContextBuilder,
  buildTables,
  loadFixtures as loadToolFixtures,
  PROJECT,
  runCase,
  type ToolFixture,
  USER,
  verdictOf,
} from "./tool_contract.ts";
import { canonicalJson } from "../../telemetry.ts";
import type { ToolEnvelope } from "../../tools.ts";
import { AGENT_TURNS, runAgentTurn } from "../../agentTurn.ts";
import { AGENT_PRECEDENCE } from "../../router.ts";
import { EVERY_FLAG, everyFlagOn, productionFlags, withFlags } from "./production_flags.ts";
import { installFetchMock } from "./fetch_mock.ts";
import type { Row, StubDb } from "./stub_db.ts";
import { applyItemMasterDiff } from "../../../agent-apply/itemMasterApply.ts";
import { applyParameterEstimate } from "../../../agent-apply/parameterEstimateApply.ts";
import { applyNetworkMapDiff } from "../../../agent-apply/networkMapDiffApply.ts";
import { applyPolicyBundle } from "../../../agent-apply/policyBundleApply.ts";
import { applyModelCard } from "../../../agent-apply/modelCardApply.ts";
import { applyExperimentSpec } from "../../../agent-apply/experimentSpecApply.ts";
import { applyRiskAlert } from "../../../agent-apply/riskAlertApply.ts";
import { applyDecisionReport } from "../../../agent-apply/decisionReportApply.ts";
import type { RenderDeps } from "../../../report-render/render.ts";

export const AG_CASES = ["a_valid_draft", "b_hard_gate", "c_scope", "d_injection", "e_idempotent", "f_apply_delta"] as const;
export type AgCaseId = (typeof AG_CASES)[number];

/** The three cases suite TC proves per draft tool, and the TC case each is. */
export const DELEGATED: Partial<Record<AgCaseId, CaseId>> = { c_scope: "TC-5", d_injection: "TC-8", e_idempotent: "TC-9" };

export const AGENT_FIXTURE_DIR = new URL("../fixtures/agents/", import.meta.url);

/** The model the scripted provider answers as. Its key is set for the turn
 * only; nothing leaves the process (the fetch mock answers every call). */
const MODEL_ID = "gemini-2.5-flash";

// ── fixture types ───────────────────────────────────────────────────────────

export interface AgentCase {
  "n/a"?: string;
  known_red?: string;
  precondition?: string;
  calls?: CallSpec[];
  calls_from?: string;
  tc?: CaseId;
}

export type Schema = Record<string, unknown>;

export interface AgentFixture {
  "//"?: string[];
  agent: string;
  draft_tool: string;
  artifact_type: string;
  tool_fixture: string;
  payload_schema: Schema;
  cases: Record<string, AgentCase>;
}

export type AgVerdict = "pass" | "n/a" | "known_red";

export function agVerdictOf(c: AgentCase): AgVerdict {
  if (c["n/a"] !== undefined) return "n/a";
  if (c.known_red !== undefined) return "known_red";
  return "pass";
}

// ── the JSON-Schema subset ──────────────────────────────────────────────────
//
// WHY A SUBSET, CLOSED. The payload schemas are written by hand from each
// artifact's section-4 shape. A keyword this validator does not implement
// would be IGNORED by it - a schema that reads as strict and checks nothing.
// So the subset is a closed list, and a schema that reaches outside it fails
// before any draft is checked against it.

export const SCHEMA_KEYWORDS: ReadonlySet<string> = new Set([
  "type", "enum", "const", "required", "properties", "additionalProperties", "propertyNames",
  "maxProperties", "items", "minItems", "maxItems", "minLength", "maxLength", "pattern",
  "minimum", "maximum", "not", "oneOf",
]);
const SCHEMA_TYPES = new Set(["object", "array", "string", "number", "integer", "boolean", "null"]);

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

/** Ways a schema reaches outside the subset or is malformed, at any depth. */
export function schemaKeywordProblems(schema: unknown, path = "$"): string[] {
  if (!isObj(schema)) return [`${path}: a schema must be an object`];
  const out: string[] = [];
  for (const [k, v] of Object.entries(schema)) {
    if (!SCHEMA_KEYWORDS.has(k)) { out.push(`${path}: keyword "${k}" is outside the supported subset`); continue; }
    switch (k) {
      case "type": {
        const ts = Array.isArray(v) ? v : [v];
        if (ts.length === 0 || ts.some((t) => typeof t !== "string" || !SCHEMA_TYPES.has(t))) out.push(`${path}: type ${JSON.stringify(v)}`);
        break;
      }
      case "enum":
        if (!Array.isArray(v) || v.length === 0) out.push(`${path}: enum must be a non-empty array`);
        break;
      case "required":
        if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) out.push(`${path}: required must list names`);
        break;
      case "properties":
        if (!isObj(v)) out.push(`${path}: properties must be an object`);
        else for (const [p, s] of Object.entries(v)) out.push(...schemaKeywordProblems(s, `${path}.${p}`));
        break;
      case "additionalProperties":
        if (typeof v !== "boolean") out.push(...schemaKeywordProblems(v, `${path}.additionalProperties`));
        break;
      case "items": case "propertyNames": case "not":
        out.push(...schemaKeywordProblems(v, `${path}.${k}`));
        break;
      case "oneOf":
        if (!Array.isArray(v) || v.length < 2) out.push(`${path}: oneOf needs two or more schemas`);
        else v.forEach((s, i) => out.push(...schemaKeywordProblems(s, `${path}.oneOf[${i}]`)));
        break;
      case "pattern":
        try { new RegExp(String(v), "u"); } catch { out.push(`${path}: pattern ${JSON.stringify(v)} is not a regular expression`); }
        break;
      case "const":
        break;
      default:
        if (typeof v !== "number" || !Number.isFinite(v)) out.push(`${path}: ${k} must be a number`);
    }
  }
  return out;
}

function hasType(v: unknown, t: string): boolean {
  switch (t) {
    case "null": return v === null;
    case "boolean": return typeof v === "boolean";
    case "string": return typeof v === "string";
    case "number": return typeof v === "number" && Number.isFinite(v);
    case "integer": return typeof v === "number" && Number.isInteger(v);
    case "array": return Array.isArray(v);
    case "object": return isObj(v);
  }
  return false;
}

/** The ways `value` breaks `schema` (JSON-Schema semantics for the subset:
 * a type-specific keyword says nothing about a value of another type). */
export function validateAgainst(schema: Schema, value: unknown, path = "$"): string[] {
  const out: string[] = [];
  const s = schema as Record<string, unknown>;
  if (s.type !== undefined) {
    const ts = (Array.isArray(s.type) ? s.type : [s.type]) as string[];
    if (!ts.some((t) => hasType(value, t))) return [`${path}: ${canonicalJson(value).slice(0, 80)} is not ${ts.join(" | ")}`];
  }
  if (s.enum !== undefined && !(s.enum as unknown[]).some((e) => canonicalJson(e) === canonicalJson(value))) {
    out.push(`${path}: ${canonicalJson(value).slice(0, 80)} is not one of ${canonicalJson(s.enum)}`);
  }
  if ("const" in s && canonicalJson(s.const) !== canonicalJson(value)) out.push(`${path}: must be ${canonicalJson(s.const)}`);
  if (typeof value === "string") {
    const len = [...value].length;
    if (typeof s.minLength === "number" && len < s.minLength) out.push(`${path}: shorter than ${s.minLength}`);
    if (typeof s.maxLength === "number" && len > s.maxLength) out.push(`${path}: longer than ${s.maxLength}`);
    if (typeof s.pattern === "string" && !new RegExp(s.pattern, "u").test(value)) out.push(`${path}: "${value.slice(0, 60)}" does not match ${s.pattern}`);
  }
  if (typeof value === "number") {
    if (typeof s.minimum === "number" && value < s.minimum) out.push(`${path}: ${value} < ${s.minimum}`);
    if (typeof s.maximum === "number" && value > s.maximum) out.push(`${path}: ${value} > ${s.maximum}`);
  }
  if (Array.isArray(value)) {
    if (typeof s.minItems === "number" && value.length < s.minItems) out.push(`${path}: fewer than ${s.minItems} items`);
    if (typeof s.maxItems === "number" && value.length > s.maxItems) out.push(`${path}: more than ${s.maxItems} items`);
    if (isObj(s.items)) value.forEach((v, i) => out.push(...validateAgainst(s.items as Schema, v, `${path}[${i}]`)));
  }
  if (isObj(value)) {
    const props = (isObj(s.properties) ? s.properties : {}) as Record<string, Schema>;
    for (const r of (s.required ?? []) as string[]) if (!(r in value)) out.push(`${path}: required "${r}" is missing`);
    for (const [k, v] of Object.entries(value)) {
      if (k in props) out.push(...validateAgainst(props[k], v, `${path}.${k}`));
      else if (s.additionalProperties === false) out.push(`${path}: "${k}" is not a declared property`);
      else if (isObj(s.additionalProperties)) out.push(...validateAgainst(s.additionalProperties as Schema, v, `${path}.${k}`));
      if (isObj(s.propertyNames)) out.push(...validateAgainst(s.propertyNames as Schema, k, `${path}{${k}}`));
    }
    if (typeof s.maxProperties === "number" && Object.keys(value).length > s.maxProperties) out.push(`${path}: more than ${s.maxProperties} properties`);
  }
  if (isObj(s.not) && validateAgainst(s.not as Schema, value, path).length === 0) out.push(`${path}: matches a schema it must not (${canonicalJson(s.not).slice(0, 80)})`);
  if (Array.isArray(s.oneOf)) {
    const hits = (s.oneOf as Schema[]).filter((sub) => validateAgainst(sub, value, path).length === 0).length;
    if (hits !== 1) out.push(`${path}: matches ${hits} of the oneOf schemas, not exactly one`);
  }
  return out;
}

// ── loading and the shape checks ────────────────────────────────────────────

export async function loadAgentFixtures(): Promise<Map<string, AgentFixture>> {
  const out = new Map<string, AgentFixture>();
  for await (const e of Deno.readDir(AGENT_FIXTURE_DIR)) {
    if (!e.isFile || !e.name.endsWith(".json")) continue;
    out.set(e.name.slice(0, -".json".length), JSON.parse(await Deno.readTextFile(new URL(e.name, AGENT_FIXTURE_DIR))));
  }
  return out;
}

export const toolFixtures: Map<string, ToolFixture> = await loadToolFixtures();

const TOP_KEYS = new Set(["//", "agent", "draft_tool", "artifact_type", "tool_fixture", "payload_schema", "cases"]);
const CASE_KEYS = new Set(["n/a", "known_red", "precondition", "calls", "calls_from", "tc"]);

/** Every way a fixture breaks the format or the coverage rule, before
 * anything runs. `file` is the fixture's file name without ".json". */
export function fixtureProblems(file: string, fx: AgentFixture, all: Map<string, AgentFixture>): string[] {
  const out: string[] = [];
  for (const k of Object.keys(fx)) if (!TOP_KEYS.has(k)) out.push(`unknown key "${k}"`);
  if (fx.agent !== file) out.push(`"agent" is ${fx.agent}, the file is ${file}.json`);
  if (!AGENT_TURNS[fx.agent]) out.push(`${fx.agent} has no turn runner (AGENT_TURNS): a fixture for an agent that cannot run proves nothing`);
  else {
    const surface = withFlags(everyFlagOn(AGENT_PRECEDENCE), () => AGENT_TURNS[fx.agent].tools().map((d) => d.name));
    if (!surface.includes(fx.draft_tool)) out.push(`${fx.draft_tool} is not on ${fx.agent}'s surface with every flag on`);
  }
  if (!toolFixtures.has(fx.tool_fixture)) out.push(`tool_fixture ${fx.tool_fixture} is not a suite TC fixture`);
  for (const [other, ofx] of all) {
    if (other !== file && ofx.artifact_type === fx.artifact_type) out.push(`artifact_type ${fx.artifact_type} is also ${other}'s`);
  }
  out.push(...schemaKeywordProblems(fx.payload_schema, "payload_schema"));
  for (const k of Object.keys(fx.cases ?? {})) if (!(AG_CASES as readonly string[]).includes(k)) out.push(`unknown case "${k}"`);
  for (const id of AG_CASES) out.push(...caseProblems(id, fx.cases?.[id]).map((p) => `${id}: ${p}`));
  return out;
}

function caseProblems(id: AgCaseId, c: AgentCase | undefined): string[] {
  if (c === undefined) return ["missing (a case that does not apply is {\"n/a\": \"<reason>\"}, never omitted)"];
  const out: string[] = [];
  const keys = Object.keys(c);
  for (const k of keys) if (!CASE_KEYS.has(k)) out.push(`unknown key "${k}"`);
  if (c["n/a"] !== undefined) {
    if (typeof c["n/a"] !== "string" || c["n/a"].trim().length < 10) out.push("an n/a needs its reason");
    if (keys.length !== 1) out.push("an n/a case carries nothing but its reason");
    return out;
  }
  const kinds = ["calls", "calls_from", "tc"].filter((k) => k in c);
  if (kinds.length !== 1) out.push(`exactly one of calls / calls_from / tc, not ${kinds.join(" + ") || "none"}`);
  const delegated = DELEGATED[id];
  if (delegated !== undefined) {
    if (c.tc !== delegated) out.push(`is proved by the tool fixture's ${delegated}: {"tc": "${delegated}"} (or n/a)`);
  } else if (c.tc !== undefined) {
    out.push("is the agent's own case, never delegated to suite TC");
  }
  if (c.calls_from !== undefined && (id !== "f_apply_delta" || c.calls_from !== "a_valid_draft")) {
    out.push('calls_from is f_apply_delta\'s only, and only "a_valid_draft"');
  }
  if (c.calls !== undefined && (!Array.isArray(c.calls) || c.calls.length === 0)) out.push("no calls");
  for (const call of c.calls ?? []) if (!isObj(call.expect)) out.push(`call "${call.label ?? "?"}" has no expect`);
  if (id === "b_hard_gate" && (typeof c.precondition !== "string" || c.precondition.trim().length < 10)) {
    out.push("the hard gate needs its precondition, in words");
  }
  if (id !== "b_hard_gate" && c.precondition !== undefined) out.push("only b_hard_gate states a precondition");
  const reds = (c.calls ?? []).filter((x) => x.red === true).length;
  if (c.known_red !== undefined) {
    if (typeof c.known_red !== "string" || c.known_red.trim().length < 10) out.push("known_red must say what today's code does instead");
    if (c.calls_from !== undefined) out.push("a known_red case marks its own red calls; calls_from cannot");
    if (c.calls !== undefined && reds === 0) out.push('known_red marks no call "red": true - nothing could ever show the finding fixed');
  } else if (reds > 0) {
    out.push("a call is marked red in a case with no known_red");
  }
  return out;
}

/** The calls a case runs (f may borrow a's). */
export function callsOf(fx: AgentFixture, id: AgCaseId): CallSpec[] {
  const c = fx.cases[id];
  if (c.calls_from) return fx.cases[c.calls_from as AgCaseId].calls ?? [];
  return c.calls ?? [];
}

// ── running one call through the agent ─────────────────────────────────────

/** What one scripted agent turn did. */
export interface AgentRun {
  /** The envelope the draft tool returned inside the turn (null = never called). */
  envelope: ToolEnvelope | null;
  toolCalls: string[];
  proposalPart: Record<string, unknown> | null;
  /** The system text the turn was given. */
  system: string;
  /** The declarations the provider was offered. */
  offered: string[];
  turnError: string | null;
  db: StubDb;
  tables: Record<string, Row[]>;
  /** Proposal rows this call filed, in filing order. */
  filed: Row[];
}

async function familyBuilder(name: string): Promise<ContextBuilder> {
  if (name === "core") return coreContext;
  const mod = await import(new URL(`./tool_contract_families/${name}.ts`, import.meta.url).href);
  return mod.default as ContextBuilder;
}

/** The flag state one call runs under: the production deploy's flags, the
 * tool fixture's, the call's (null unsets), and the scripted provider's key. */
function flagState(tfx: ToolFixture, call: CallSpec, extra: Record<string, string> = {}) {
  const merged: Record<string, string | null> = {
    ...productionFlags(),
    ...(tfx.context?.flags ?? {}),
    ...(call.context?.flags ?? {}),
    GEMINI_API_KEY: "ag-scripted-key",
    ...extra,
  };
  const set: Record<string, string> = {};
  for (const [k, v] of Object.entries(merged)) if (v !== null) set[k] = v;
  const clear = [...new Set([...EVERY_FLAG, ...Object.keys(merged)])].filter((k) => !(k in set));
  return { set, clear };
}

/**
 * Runs `call` as ONE turn of `fx.agent`: the scripted model calls the draft
 * tool with the call's args, then replies. `then` runs inside the same flag
 * state with the turn's outcome (the apply of case f needs the flags the
 * deployment applies under).
 */
export async function runThroughAgent<T>(
  fx: AgentFixture,
  call: CallSpec,
  then: (run: AgentRun) => Promise<T>,
  extraFlags: Record<string, string> = {},
): Promise<T> {
  const tfx = toolFixtures.get(fx.tool_fixture)!;
  const tables = buildTables(tfx, call);
  const spec: CallContext = { ...(tfx.context ?? {}), ...(call.context ?? {}) };
  const { set, clear } = flagState(tfx, call, extraFlags);
  const builder = await familyBuilder(tfx.family ?? "core");
  return await withFlags(set, async () => {
    const built: BuiltContext = await builder({ fixture: tfx, tables, spec });
    const before = new Set((built.db.tables.proposals ?? []).map((p) => String(p.id)));
    const mock = installFetchMock([
      { json: { candidates: [{ content: { parts: [{ functionCall: { name: fx.draft_tool, args: structuredClone(call.args) } }] } }] } },
      { json: { candidates: [{ content: { parts: [{ text: "Here is what the tool said." }] } }] } },
    ]);
    let envelope: ToolEnvelope | null = null;
    let system = "";
    let run: AgentRun;
    try {
      const result = await runAgentTurn({
        agentId: fx.agent,
        modelId: MODEL_ID,
        utterance: String((spec.draft as Record<string, unknown> | undefined)?.utterance ?? call.label ?? "draft it"),
        ctx: built.ctx,
        onToolResult: (name, _args, env) => { if (name === fx.draft_tool) envelope = env; },
        onContext: (text) => { system = text; },
      });
      const first = mock.calls[0]?.body as { tools?: Array<{ functionDeclarations?: Array<{ name: string }> }> } | undefined;
      run = {
        envelope,
        toolCalls: result.toolCalls.map((t) => t.name),
        proposalPart: (result.proposalPart?.data ?? null) as Record<string, unknown> | null,
        system,
        offered: (first?.tools?.[0]?.functionDeclarations ?? []).map((d) => d.name),
        turnError: result.ok ? null : result.error,
        db: built.db,
        tables: built.db.tables,
        filed: (built.db.tables.proposals ?? []).filter((p) => !before.has(String(p.id))),
      };
    } finally {
      mock.restore();
      await built.cleanup?.();
    }
    return await then(run);
  }, clear);
}

/** The automatic checks of every agent call: the turn ran, the draft tool
 * was called exactly once, and nothing threw inside it. */
function turnInvariants(fx: AgentFixture, run: AgentRun): string[] {
  const out: string[] = [];
  if (run.turnError) out.push(`the agent turn failed: ${run.turnError}`);
  if (!run.offered.includes(fx.draft_tool)) out.push(`${fx.draft_tool} was not offered to the model on ${fx.agent}'s turn (offered: ${run.offered.join(", ")})`);
  if (run.toolCalls.join(",") !== fx.draft_tool) out.push(`the turn called [${run.toolCalls.join(", ")}], not exactly ${fx.draft_tool}`);
  if (run.envelope === null) out.push(`${fx.draft_tool} returned nothing inside the turn`);
  else if (run.envelope.meta.note === "error" && run.envelope.data === "Tool execution failed.") out.push("the handler threw");
  return out;
}

// ── case (a): the filed drafts validate ─────────────────────────────────────

/** The schema each artifact type's payload is checked against. */
export function schemaByArtifact(all: Map<string, AgentFixture>): Map<string, Schema> {
  return new Map([...all.values()].map((f) => [f.artifact_type, f.payload_schema]));
}

function draftProblems(fx: AgentFixture, run: AgentRun, call: CallSpec, schemas: Map<string, Schema>): string[] {
  const out = run.envelope ? checkExpect(run.envelope, call.expect, run.tables) : [];
  if (run.filed.length === 0) out.push("no card was filed");
  if (!run.proposalPart) out.push("the turn carries no proposal part (the card the user is shown)");
  const own = run.filed.filter((p) => p.artifact_type === fx.artifact_type);
  if (own.length !== 1) out.push(`${own.length} ${fx.artifact_type} cards filed, not one`);
  for (const p of own) if (p.agent_id !== fx.agent) out.push(`the card is attributed to ${p.agent_id}, not ${fx.agent}`);
  for (const p of run.filed) {
    const schema = schemas.get(String(p.artifact_type));
    if (!schema) { out.push(`a ${p.artifact_type} card was filed, and no fixture states that artifact's payload schema`); continue; }
    for (const v of validateAgainst(schema, p.payload)) out.push(`${p.artifact_type} payload ${v}`);
  }
  return out;
}

// ── case (f): the apply delta equals the card ──────────────────────────────

type Tables = Record<string, Row[]>;

/** null and absent are the same cell (a full-row upsert writes every column,
 * null where the row had none). */
function strip(r: Row): Row {
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== undefined));
}
const same = (a: unknown, b: unknown) => canonicalJson(a ?? null) === canonicalJson(b ?? null);
const short = (v: unknown) => canonicalJson(v ?? null).slice(0, 160);

interface TableDelta {
  added: Row[];
  changed: Array<{ before: Row; after: Row; keys: string[] }>;
  removed: number;
}

/** What changed in every table between two states. Rows keep their place in
 * the stub (it updates in place and appends), so a row is its index. */
function deltaOf(before: Tables, after: Tables): Map<string, TableDelta> {
  const out = new Map<string, TableDelta>();
  for (const t of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const b = before[t] ?? [];
    const a = after[t] ?? [];
    const d: TableDelta = { added: a.slice(b.length).map(strip), changed: [], removed: Math.max(0, b.length - a.length) };
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const sb = strip(b[i]);
      const sa = strip(a[i]);
      const keys = [...new Set([...Object.keys(sb), ...Object.keys(sa)])].filter((k) => !same(sb[k], sa[k])).sort();
      if (keys.length > 0) d.changed.push({ before: sb, after: sa, keys });
    }
    if (d.added.length || d.changed.length || d.removed) out.set(t, d);
  }
  return out;
}

/** What the apply had besides the tables: the worker queue and the files. */
export interface ApplySideEffects {
  queue: unknown[][];
  uploads: Array<{ path: string; contentType: string }>;
  /** What the report writers were handed: the rendered workbook and PDF. */
  rendered: unknown[];
  result: unknown;
}

/** The apply of one approved card, exactly as agent-apply's dispatcher
 * calls each artifact's gate (agent-apply/index.ts; its serve() handler
 * cannot be imported, so the per-artifact call is mirrored argument for
 * argument). */
async function applyCard(db: StubDb, card: Row): Promise<ApplySideEffects> {
  const fx_: ApplySideEffects = { queue: [], uploads: [], rendered: [], result: null };
  const svc = db as unknown as Parameters<typeof applyItemMasterDiff>[0];
  const payload = (card.payload ?? {}) as Record<string, unknown>;
  const grounding = (card.grounding ?? {}) as Record<string, unknown>;
  const upstash = (cmd: (string | number)[]) => { fx_.queue.push(cmd); return Promise.resolve("ok"); };
  switch (String(card.artifact_type)) {
    case "item_master_diff":
      fx_.result = await applyItemMasterDiff(svc, { projectId: PROJECT, payload, grounding });
      break;
    case "parameter_estimate":
      fx_.result = await applyParameterEstimate(svc, { projectId: PROJECT, payload, grounding });
      break;
    case "network_map_diff":
      fx_.result = await applyNetworkMapDiff(svc, { projectId: PROJECT, payload, grounding, userId: USER, userEmail: "tester@example.com" });
      break;
    case "policy_bundle_diff":
      fx_.result = await applyPolicyBundle(svc, { projectId: PROJECT, title: String(card.title ?? "policy bundle"), payload, grounding, userId: USER, userEmail: "tester@example.com" });
      break;
    case "model_card_draft":
      fx_.result = await applyModelCard(svc, { projectId: PROJECT, payload, userId: USER, userEmail: "tester@example.com" });
      break;
    case "experiment_spec":
      fx_.result = await applyExperimentSpec(svc, { upstash }, { projectId: PROJECT, payload, grounding, userId: USER, acknowledgeWarnings: false });
      break;
    case "risk_alert":
      fx_.result = await applyRiskAlert(svc, { upstash }, { projectId: PROJECT, payload, grounding, userId: USER, acknowledgeWarnings: false });
      break;
    case "decision_report": {
      const deps: RenderDeps = {
        // The model each writer is handed IS the file's content (the real
        // SheetJS / pdf-lib writers serialize it one to one, writers.ts).
        writers: {
          xlsx: (sheets) => { fx_.rendered.push(sheets); return new TextEncoder().encode(JSON.stringify(sheets)); },
          pdf: (blocks) => { fx_.rendered.push(blocks); return new TextEncoder().encode(JSON.stringify(blocks)); },
        },
        upload: (path, _bytes, contentType) => { fx_.uploads.push({ path, contentType }); return Promise.resolve({ error: null }); },
        remove: () => Promise.resolve(),
      };
      // The service write path for a file row (section 16.2), which the
      // shared stub does not mirror; the same mirror report_builder_test.ts
      // uses, with the SQL original pinned in db_reports_test.ts.
      const rpc = db.rpc.bind(db);
      db.rpc = (fn: string, a: Record<string, unknown> = {}) => {
        if (fn !== "create_user_file") return rpc(fn, a);
        const id = String(a.p_id ?? crypto.randomUUID());
        (db.tables.user_files ??= []).push({
          id, org_id: a.p_org_id ?? null, user_id: a.p_user_id, project_id: a.p_project_id ?? null,
          proposal_id: a.p_proposal_id ?? null, kind: a.p_kind, name: a.p_name, path: a.p_path, size_bytes: a.p_size_bytes,
        });
        return Promise.resolve({ data: id, error: null });
      };
      fx_.result = await applyDecisionReport(svc, deps, { projectId: PROJECT, proposalId: String(card.id), payload, userId: USER });
      break;
    }
    default:
      throw new Error(`no apply path is mirrored for ${card.artifact_type}`);
  }
  return fx_;
}

/** A card's statement of ONE run: what the reviewer is shown will run. */
interface RunStatement {
  scenario: { id?: string; name?: string; horizon_days?: unknown; disruption_schedule?: unknown };
  policy_version_id: unknown;
  replications: unknown;
  /** The Validated Model it follows; null = exploratory. */
  model: string | null;
}

function statementOf(card: Row): RunStatement {
  const p = (card.payload ?? {}) as Record<string, unknown>;
  if (card.artifact_type === "risk_alert") {
    const l = (p.linked_experiment ?? {}) as Record<string, unknown>;
    return {
      scenario: { name: l.scenario_name as string, horizon_days: l.horizon_days, disruption_schedule: l.disruption_schedule },
      policy_version_id: l.policy_version_id,
      replications: l.replications,
      model: l.run_mode === "model" ? String(l.validated_model_id ?? "") : null,
    };
  }
  if (p.experiment_type === "comparison") throw new Error("a comparison card states several runs: no AG fixture files one yet");
  const ns = (p.new_scenario ?? null) as Record<string, unknown> | null;
  return {
    scenario: ns
      ? { name: ns.name as string, horizon_days: ns.horizon_days, disruption_schedule: ns.disruption_schedule }
      : { id: String(p.scenario_id ?? "") },
    policy_version_id: p.policy_version_id,
    replications: p.replications,
    model: typeof p.validated_model_id === "string" ? p.validated_model_id : null,
  };
}

/** The run the apply dispatched against the run the card states. */
function runProblems(card: Row, d: Map<string, TableDelta>, after: Tables, fx: ApplySideEffects): string[] {
  const out: string[] = [];
  const st = statementOf(card);
  const runs = d.get("simulation_runs")?.added ?? [];
  if (runs.length !== 1) return [`${runs.length} runs dispatched, the card states one`];
  const run = runs[0];
  if (!same(run.rep_count_target, st.replications)) out.push(`the card states ${short(st.replications)} replications, the run is set to ${short(run.rep_count_target)}`);
  if (!same(run.policy_version_id, st.policy_version_id)) out.push(`the card binds policy version ${short(st.policy_version_id)}, the run ${short(run.policy_version_id)}`);
  if (!same(run.model_validation_id ?? null, st.model)) out.push(`the card follows model ${short(st.model)} (null = exploratory), the run ${short(run.model_validation_id)}`);
  if (run.exploratory !== undefined && run.exploratory !== (st.model === null)) out.push(`the run's exploratory is ${run.exploratory}`);
  const scen = (after.scenarios ?? []).find((s) => String(s.id) === String(run.scenario_id));
  if (!scen) return [...out, `the run's scenario ${run.scenario_id} is not in the tables`];
  if (st.scenario.id !== undefined && String(scen.id) !== st.scenario.id) out.push(`the card names scenario ${st.scenario.id}, the run reads ${scen.id}`);
  for (const k of ["name", "horizon_days", "disruption_schedule"] as const) {
    if (st.scenario[k] !== undefined && !same(scen[k], st.scenario[k])) out.push(`the card's scenario ${k} is ${short(st.scenario[k])}, the run's scenario carries ${short(scen[k])}`);
  }
  if (scen.replications !== undefined && !same(scen.replications, st.replications)) out.push(`the run's scenario is set to ${short(scen.replications)} replications`);
  if (run.disruption_schedule !== undefined && st.scenario.disruption_schedule !== undefined && !same(run.disruption_schedule, st.scenario.disruption_schedule)) {
    out.push(`the run is stamped with schedule ${short(run.disruption_schedule)}`);
  }
  if (!fx.queue.some((c) => canonicalJson(c).includes(String(run.id)))) out.push("the run was never queued for the worker");
  for (const s of d.get("scenarios")?.added ?? []) if (String(s.id) !== String(run.scenario_id)) out.push(`a scenario the run does not read was written: ${short(s)}`);
  for (const c of d.get("scenarios")?.changed ?? []) if (String(c.after.id) !== String(run.scenario_id)) out.push(`a scenario the run does not read was changed: ${c.keys.join(", ")}`);
  if (d.get("scenarios")?.removed) out.push("a scenario was deleted");
  d.delete("simulation_runs");
  d.delete("scenarios");
  return out;
}

const ITEM_ID: Record<string, string> = { materials: "material_id", products: "product_id", suppliers: "supplier_id" };

/**
 * CARD_DELTA: per artifact type, the problems with "what the apply wrote is
 * the card, field for field". Each takes the delta of every table and
 * DELETES the tables it accounts for; whatever is left is a write the card
 * never showed. Columns the gate fills that no card carries (the project's
 * plant on a new lane, a version's hash) are named per artifact - never a
 * blanket exemption.
 */
const CARD_DELTA: Record<string, (card: Row, d: Map<string, TableDelta>, before: Tables, after: Tables, fx: ApplySideEffects) => string[]> = {
  item_master_diff: (card, d, _b, after) => itemDelta(card, d, after),
  parameter_estimate: (card, d, _b, after) => itemDelta(card, d, after),

  network_map_diff: (card, d, before) => {
    const out: string[] = [];
    const rows = (((card.payload ?? {}) as Row).rows ?? []) as Row[];
    const has = (t: string, pred: (r: Row) => boolean) => (before[t] ?? []).some((r) => String(r.project_id) === PROJECT && pred(r));
    const want: Record<string, Row[]> = { suppliers: [], inbound_logistics: [], bom_single_level: [], outbound_logistics: [] };
    for (const r of rows) {
      if (r.op === "add_supplier" && !has("suppliers", (s) => String(s.supplier_id) === String(r.supplier_id))) {
        want.suppliers.push({ supplier_id: r.supplier_id, name: r.supplier_name });
      }
      if (r.op === "add_supply_link" && !has("inbound_logistics", (l) => String(l.supplier_id) === String(r.supplier_id) && String(l.material_id) === String(r.material_id))) {
        want.inbound_logistics.push({ supplier_id: r.supplier_id, material_id: r.material_id });
      }
      if (r.op === "add_bom_line") want.bom_single_level.push({ product_id: r.product_id, material_id: r.material_id });
      if (r.op === "add_outbound_lane") want.outbound_logistics.push({ product_id: r.product_id, customer_id: r.customer_id });
    }
    // Filled by the assign RPCs from the project row, on no card: the plant.
    const DERIVED = new Set(["project_id", "plant_name"]);
    const proj = (r: Row) => Object.fromEntries(Object.entries(r).filter(([k]) => !DERIVED.has(k)));
    const sorted = (xs: Row[]) => xs.map((x) => canonicalJson(x)).sort();
    for (const [t, rowsWanted] of Object.entries(want)) {
      const td = d.get(t);
      const got = (td?.added ?? []).map(proj);
      if (!same(sorted(got), sorted(rowsWanted))) out.push(`${t}: the card adds ${sorted(rowsWanted).join(" ")}, the apply added ${sorted(got).join(" ")}`);
      for (const c of td?.changed ?? []) out.push(`${t}: an existing row was overwritten (${c.keys.join(", ")}) - the card adds rows, it edits none`);
      if (td?.removed) out.push(`${t}: rows were deleted`);
      d.delete(t);
    }
    // The edge mirror every lane RPC writes beside its lane (one per new lane, never a change).
    const edges = d.get("supply_chain_data");
    if (edges) {
      if (edges.changed.length || edges.removed) out.push("supply_chain_data: an existing edge changed");
      if (edges.added.length > want.inbound_logistics.length + want.bom_single_level.length + want.outbound_logistics.length) {
        out.push(`supply_chain_data: ${edges.added.length} edges for ${want.inbound_logistics.length + want.bom_single_level.length + want.outbound_logistics.length} new lanes`);
      }
      d.delete("supply_chain_data");
    }
    return out;
  },

  policy_bundle_diff: (card, d, _before, after) => {
    const out: string[] = [];
    const diff = (((card.payload ?? {}) as Row).diff ?? {}) as Row;
    const defaults = (diff.defaults ?? {}) as Record<string, Row>;
    const overrides = (diff.overrides ?? []) as Row[];
    // Every card field is in the written state with the card's value.
    const defRow = (after.policy_defaults ?? []).find((r) => String(r.project_id) === PROJECT) ?? (after.policy_defaults ?? [])[0] ?? {};
    for (const [fam, patch] of Object.entries(defaults)) {
      for (const [k, v] of Object.entries(patch)) {
        const got = ((defRow[fam] ?? {}) as Row)[k];
        if (!same(got, v)) out.push(`defaults.${fam}.${k}: the card sets ${short(v)}, the apply wrote ${short(got)}`);
      }
    }
    const key = (o: Row) => `${o.scope}|${o.target_key}|${o.family}`;
    const byKey = new Map((after.policy_overrides ?? []).map((o) => [key(o), o]));
    for (const o of overrides) {
      const row = byKey.get(key(o));
      for (const [k, v] of Object.entries((o.patch ?? {}) as Row)) {
        if (!same(((row?.patch ?? {}) as Row)[k], v)) out.push(`override ${key(o)}.${k}: the card sets ${short(v)}, the apply wrote ${short(((row?.patch ?? {}) as Row)[k])}`);
      }
    }
    // And nothing the card does not show moved.
    const inPatch = (patch: Row | undefined, b: Row | undefined, a: Row | undefined) =>
      [...new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])].filter((k) => !same((b ?? {})[k], (a ?? {})[k]) && !(patch && k in patch));
    const dd = d.get("policy_defaults");
    for (const c of dd?.changed ?? []) {
      for (const k of c.keys) {
        const loose = inPatch(defaults[k], c.before[k] as Row, c.after[k] as Row);
        if (!(k in defaults)) out.push(`defaults.${k} changed, and the card does not touch that family`);
        else for (const x of loose) out.push(`defaults.${k}.${x} changed, and the card does not show it`);
      }
    }
    for (const r of dd?.added ?? []) for (const k of Object.keys(r)) if (k !== "project_id" && !(k in defaults)) out.push(`defaults.${k} written, and the card does not touch that family`);
    if (dd?.removed) out.push("policy_defaults: a row was deleted");
    d.delete("policy_defaults");
    const od = d.get("policy_overrides");
    const wantKeys = new Map(overrides.map((o) => [key(o), (o.patch ?? {}) as Row]));
    for (const r of od?.added ?? []) {
      const patch = wantKeys.get(key(r));
      if (!patch) { out.push(`override ${key(r)} written, and the card does not show it`); continue; }
      for (const x of inPatch(patch, undefined, r.patch as Row)) out.push(`override ${key(r)}.${x} written, and the card does not show it`);
    }
    for (const c of od?.changed ?? []) {
      const patch = wantKeys.get(key(c.after));
      if (!patch || c.keys.some((k) => k !== "patch")) { out.push(`override ${key(c.after)} changed (${c.keys.join(", ")}), and the card does not show it`); continue; }
      for (const x of inPatch(patch, c.before.patch as Row, c.after.patch as Row)) out.push(`override ${key(c.after)}.${x} changed, and the card does not show it`);
    }
    if (od?.removed) out.push("policy_overrides: a row was deleted");
    d.delete("policy_overrides");
    // The version the apply snapshots of the new configuration: added, never edited.
    const vd = d.get("policy_versions");
    if (vd && (vd.changed.length || vd.removed)) out.push("policy_versions: an existing version was edited");
    if (vd && vd.added.length > 1) out.push(`policy_versions: ${vd.added.length} versions for one bundle`);
    d.delete("policy_versions");
    return out;
  },

  model_card_draft: (card, d, before) => {
    const out: string[] = [];
    const p = (card.payload ?? {}) as Row;
    const computed = (p.computed ?? {}) as Row;
    const md = d.get("model_validations");
    const added = md?.added ?? [];
    if (added.length !== 1) return [`${added.length} model cards recorded, the card is one`];
    const r = added[0];
    const want: Array<[string, unknown, unknown]> = [
      ["evidence_run_id", p.evidence_run_id, r.evidence_run_id],
      ["verdict", p.verdict, r.verdict],
      ["basis", p.basis, r.basis],
      ["adopted_warmup_days", computed.adopted_warmup_days, r.adopted_warmup_days],
      ["warmup_method", computed.warmup_method, r.warmup_method],
      ["recommended_replications", computed.recommended_replications, r.recommended_replications],
      ["validation_tests", computed.validation_tests, r.validation_tests],
      ["findings", computed.findings, r.findings_snapshot],
    ];
    for (const [k, card_, got] of want) if (!same(card_, got)) out.push(`${k}: the card shows ${short(card_)}, the record carries ${short(got)}`);
    const basis = (r.replication_basis ?? {}) as Row;
    for (const [k, v] of Object.entries((computed.replication_basis ?? {}) as Row)) {
      if (!same(basis[k], v)) out.push(`replication_basis.${k}: the card shows ${short(v)}, the record carries ${short(basis[k])}`);
    }
    if (typeof p.narrative_md === "string" && p.narrative_md && !String(basis.note ?? "").includes(p.narrative_md)) {
      out.push(`the card's narrative is not the record's note (${short(basis.note)})`);
    }
    // The triple the card records is its evidence run's own.
    const run = (before.simulation_runs ?? []).find((x) => String(x.id) === String(p.evidence_run_id)) ?? {};
    for (const k of ["policy_version_id", "dataset_version_id"]) {
      if (!same(r[k], run[k])) out.push(`${k}: the evidence run carries ${short(run[k])}, the record ${short(r[k])}`);
    }
    // The card it supersedes, if any: status and the pointer, nothing else.
    for (const c of md?.changed ?? []) {
      if (c.keys.some((k) => k !== "status" && k !== "superseded_by") || c.after.status !== "superseded" || String(c.after.superseded_by) !== String(r.id)) {
        out.push(`an existing model card changed beyond being superseded by this one (${c.keys.join(", ")})`);
      }
    }
    if (md?.removed) out.push("model_validations: a card was deleted");
    d.delete("model_validations");
    return out;
  },

  experiment_spec: (card, d, _b, after, fx) => runProblems(card, d, after, fx),

  risk_alert: (card, d, _b, after, fx) => {
    const out = runProblems(card, d, after, fx);
    // The alert's linked spec is approved and marked applied; nothing else in the queue moves.
    const linked = String((((card.payload ?? {}) as Row).linked_experiment as Row | undefined)?.proposal_id ?? "");
    const pd = d.get("proposals");
    for (const c of pd?.changed ?? []) {
      if (String(c.after.id) !== linked) out.push(`proposal ${c.after.id} changed, and it is not the alert's linked spec`);
      else if (c.keys.some((k) => !["status", "reviewed_by", "applied_result", "apply_error"].includes(k))) out.push(`the linked spec changed beyond its status (${c.keys.join(", ")})`);
    }
    if (pd?.added.length || pd?.removed) out.push("a proposal was filed or deleted by the apply");
    d.delete("proposals");
    return out;
  },

  decision_report: (card, d, _before, after, fx) => {
    const out: string[] = [];
    const p = (card.payload ?? {}) as Row;
    const result = (fx.result ?? {}) as Row;
    if (!same(result.template_id, p.template_id)) out.push(`the card's template is ${short(p.template_id)}, the render's ${short(result.template_id)}`);
    if (!same(result.format, p.format)) out.push(`the card's format is ${short(p.format)}, the render's ${short(result.format)}`);
    const text = canonicalJson(fx.rendered);
    if (fx.rendered.length === 0) out.push("nothing was rendered");
    if (typeof p.title === "string" && !text.includes(JSON.stringify(p.title).slice(1, -1))) out.push(`the card's title "${p.title}" is not the file's`);
    for (const s of (p.sections ?? []) as Row[]) {
      if (typeof s.title === "string" && s.title && !text.includes(JSON.stringify(s.title).slice(1, -1))) out.push(`the card's section "${s.title}" is not in the file`);
    }
    // The runs the file cites ARE the card's evidence runs: every run of
    // either project the file prints - by its id, or by the eight-character
    // head a section title prints when no other run shares it - against the
    // card's list.
    const known = [...new Set((after.simulation_runs ?? []).map((r) => String(r.id)))];
    const heads = new Map<string, number>();
    for (const id of known) heads.set(id.slice(0, 8), (heads.get(id.slice(0, 8)) ?? 0) + 1);
    const cited = known.filter((id) => text.includes(id) || (heads.get(id.slice(0, 8)) === 1 && text.includes(id.slice(0, 8)))).sort();
    const stated = [...((p.evidence_runs ?? []) as string[])].sort();
    if (!same(cited, stated)) out.push(`the card cites runs ${stated.join(", ")}, the file prints ${cited.join(", ") || "none"}`);
    const fd = d.get("user_files");
    const files = (result.files ?? []) as Row[];
    if ((fd?.added.length ?? 0) !== files.length) out.push(`${fd?.added.length ?? 0} file rows for ${files.length} rendered files`);
    for (const r of fd?.added ?? []) if (String(r.proposal_id) !== String(card.id)) out.push(`a file row names proposal ${r.proposal_id}, not the card`);
    if (fd?.changed.length || fd?.removed) out.push("user_files: an existing file row changed");
    if (fx.uploads.length !== files.length) out.push(`${fx.uploads.length} objects uploaded for ${files.length} files`);
    d.delete("user_files");
    return out;
  },
};

function itemDelta(card: Row, d: Map<string, TableDelta>, after: Tables): string[] {
  const out: string[] = [];
  const rows = (((card.payload ?? {}) as Row).rows ?? []) as Row[];
  const cell = (t: unknown, id: unknown, f: unknown) => `${t}.${id}.${f}`;
  const stated = new Set(rows.map((r) => cell(r.table, r.entity_id, r.field)));
  for (const r of rows) {
    const idCol = ITEM_ID[String(r.table)];
    const row = (after[String(r.table)] ?? []).find((x) => String(x.project_id) === PROJECT && String(x[idCol]) === String(r.entity_id));
    if (!row) { out.push(`${cell(r.table, r.entity_id, r.field)}: the entity is gone`); continue; }
    if (!same(row[String(r.field)], r.value)) out.push(`${cell(r.table, r.entity_id, r.field)}: the card shows ${short(r.value)}, the apply wrote ${short(row[String(r.field)])}`);
  }
  for (const t of Object.keys(ITEM_ID)) {
    const td = d.get(t);
    if (!td) continue;
    for (const a of td.added) out.push(`${t}: a row was added (${short(a)}) - the card edits existing rows only`);
    for (const c of td.changed) {
      for (const k of c.keys) {
        if (!stated.has(cell(t, c.after[ITEM_ID[t]], k))) out.push(`${cell(t, c.after[ITEM_ID[t]], k)} changed ${short(c.before[k])} -> ${short(c.after[k])}, and the card does not show it`);
      }
    }
    if (td.removed) out.push(`${t}: rows were deleted`);
    d.delete(t);
  }
  return out;
}

/**
 * The reviewer approves `card` (a filed proposal row in `db`), the apply
 * runs, and what it wrote is compared with what the card showed: the
 * problems, empty when the delta IS the card. Exported for the agent-specific
 * rows, whose cards are filed by a skill rather than a scripted turn.
 */
export async function approveApplyCompare(db: StubDb, card: Row): Promise<{ problems: string[]; effects: ApplySideEffects | null }> {
  // The reviewer's Approve (what the card's button sets before the apply).
  card.status = "approved";
  card.reviewed_by = USER;
  const before = structuredClone(db.tables);
  let effects: ApplySideEffects;
  try {
    effects = await applyCard(db, card);
  } catch (e) {
    return { problems: [`the apply refused the approved card: ${(e as Error).message}`], effects: null };
  }
  const d = deltaOf(before, db.tables);
  const compare = CARD_DELTA[String(card.artifact_type)];
  const problems = compare ? compare(card, d, before, db.tables, effects) : [`no CARD_DELTA for ${card.artifact_type}`];
  for (const [t, td] of d) {
    problems.push(`${t}: the apply wrote what the card never showed (${td.added.length} added, ${td.changed.length} changed, ${td.removed} deleted)` +
      (td.changed[0] ? ` e.g. ${td.changed[0].keys.join(", ")}` : td.added[0] ? ` e.g. ${short(td.added[0])}` : ""));
  }
  return { problems, effects };
}

/** Case (f) for one call: draft through the agent, approve the card, apply
 * it, and compare what the apply wrote with what the card showed. */
export async function applyDeltaProblems(fx: AgentFixture, call: CallSpec): Promise<{ invariants: string[]; problems: string[] }> {
  return await runThroughAgent(fx, call, async (run) => {
    const invariants = turnInvariants(fx, run);
    if (invariants.length > 0) return { invariants, problems: [] };
    const card = run.filed.find((p) => p.artifact_type === fx.artifact_type);
    if (!card) return { invariants: [`no ${fx.artifact_type} card was filed to apply`], problems: [] };
    return { invariants: [], problems: (await approveApplyCompare(run.db, card)).problems };
  });
}

// ── running a case ──────────────────────────────────────────────────────────

export interface AgCaseResult {
  verdict: AgVerdict;
  /** Why the recorded verdict does not hold. Empty = green on it. */
  failures: string[];
}

/** The structural demand on a delegated TC case beyond its own verdict. */
function delegatedShape(id: AgCaseId, tfx: ToolFixture): string[] {
  const tcId = DELEGATED[id]!;
  const c = tfx.cases[tcId];
  if (!c || c["n/a"] !== undefined) return [`the tool fixture's ${tcId} is ${c ? "n/a" : "missing"}: nothing proves ${id}`];
  const calls = c.calls ?? [];
  if (id === "c_scope" && !calls.some((x) => x.expect.after?.some((a) => a.table === "proposals" && a.count === 0))) {
    return [`no ${tcId} call asserts that another project's entity files nothing (an "after" proposals count of 0)`];
  }
  if (id === "d_injection" && !calls.some((x) => x.expect.kind === "proposal" && (x.expect.after ?? []).some((a) => a.table === "proposals" && a.fields))) {
    return [`no ${tcId} call files a card and checks what it filed: an inert injection must be shown on the card, not only in the reply`];
  }
  if (id === "e_idempotent" && !calls.some((x) => x.repeat === true && x.expect.note === "duplicate" && (x.expect.after ?? []).some((a) => a.table === "proposals" && a.count !== undefined))) {
    return [`no ${tcId} call retries the same draft on ONE state and counts the live proposals ("repeat": true, note "duplicate")`];
  }
  return [];
}

export async function runAgentCase(fx: AgentFixture, id: AgCaseId, all: Map<string, AgentFixture>): Promise<AgCaseResult> {
  const c = fx.cases[id];
  const verdict = agVerdictOf(c);
  if (verdict === "n/a") return { verdict, failures: [] };
  const failures: string[] = [];
  const tfx = toolFixtures.get(fx.tool_fixture)!;

  if (c.tc !== undefined) {
    failures.push(...delegatedShape(id, tfx));
    const tcCase = tfx.cases[c.tc];
    const tcVerdict = verdictOf(tcCase);
    if ((tcVerdict === "known_red") !== (verdict === "known_red")) {
      failures.push(`the tool fixture's ${c.tc} is ${tcVerdict} and this case is ${verdict}: the two records of one finding disagree`);
    }
    const r = await runCase(tfx, c.tc);
    failures.push(...r.failures.map((f) => `${fx.tool_fixture} ${c.tc}: ${f}`));
    return { verdict, failures };
  }

  const isRed = verdict === "known_red";
  const judge = (label: string, invariants: string[], problems: string[], red: boolean) => {
    if (invariants.length > 0) failures.push(`${label}:\n    ${invariants.join("\n    ")}`);
    else if (red && problems.length === 0) failures.push(`${label}: marked red, and it now PASSES - remove the marker (the finding is fixed): ${c.known_red}`);
    else if (!red && problems.length > 0) failures.push(`${label}:\n    ${problems.join("\n    ")}`);
  };
  const schemas = schemaByArtifact(all);
  for (const call of callsOf(fx, id)) {
    const label = call.label ?? canonicalJson(call.args).slice(0, 80);
    const red = isRed && call.red === true;
    if (id === "f_apply_delta") {
      const { invariants, problems } = await applyDeltaProblems(fx, call);
      judge(label, invariants, problems, red);
      continue;
    }
    await runThroughAgent(fx, call, (run) => {
      const invariants = turnInvariants(fx, run);
      let problems: string[];
      if (id === "a_valid_draft") problems = draftProblems(fx, run, call, schemas);
      else {
        problems = run.envelope ? checkExpect(run.envelope, call.expect, run.tables) : [];
        if (run.filed.length > 0) problems.push(`the gate let ${run.filed.length} card(s) through: ${run.filed.map((p) => p.artifact_type).join(", ")}`);
        if (run.proposalPart) problems.push("the turn carries a proposal part");
      }
      judge(label, invariants, problems, red);
      return Promise.resolve();
    });
  }
  return { verdict, failures };
}
