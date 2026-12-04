// The one argument check every tool call passes (ai-agents.md section 30.5
// TC-1): executeTool runs it before any handler, against the tool's own
// declaration - the very object the model is given (tools.ts keeps one per
// tool, registered with its handler).
//
// WHY ONE CHECK, BEFORE ANY HANDLER. Thirty-six handlers each read their
// arguments their own way, and suite TC measured what that did: top_n "ten"
// became the default 10, only_single_source "no" became TRUE through
// Boolean(), an enum value outside the enum became "all", and an argument the
// tool does not have was dropped without a word. The model then reported a
// narrowed or widened answer as the one it asked for. A handler cannot refuse
// what it never looks at, so the refusal is made once, here, from the
// declaration the model was shown - never a throw, never a handler call, no
// table touched.
//
// WHAT IT CHECKS - the tool's ARGUMENTS, at the top level of the call:
//   - every required argument is present;
//   - every argument sent is declared (an unknown one is refused: the model
//     believed it would change the answer, and it would not have);
//   - each one's JSON type is the declared type. Nothing is coerced: "5" is
//     not a number. The typed refusal lets the model retry with the right
//     value, which is cheaper than an answer to a question it did not ask;
//   - an enumerated argument is one of its values.
// An explicit null on an OPTIONAL argument is treated as omitted - models send
// null for "not given" more often than not - and is removed before the
// handler sees the call. A null on a REQUIRED argument is a missing argument.
//
// WHAT IT LEAVES TO THE HANDLER - the shape INSIDE an object or array
// argument (a draft tool's rows, a scenario's schedule, a policy diff). Each
// of those handlers validates it field by field with its own typed
// invalid_params messages, and suite TC found them strict already. The
// declarations cannot carry that shape truthfully in this subset: a row's
// `value` in draft_item_master_update is a number, a string or null by design.
//
// WHAT A DECLARATION MAY USE - exactly SUPPORTED_KEYWORDS and
// SUPPORTED_TYPES, the subset the 36 declarations use today. A declaration
// that reaches for another keyword (minimum, oneOf, additionalProperties ...)
// fails eval/tool_args_test.ts, so the subset cannot grow without this check
// growing with it.
//
// KILL SWITCH. TOOL_ARGS_STRICT, default ON (the section 9 convention for a
// kill switch whose "on" is its default, as DRAFT_MODEL_GUARD). Set to
// "false", executeTool hands the raw arguments to the handler exactly as it
// did before this check existed.

import type { ToolDeclaration } from "./tools.ts";

/** The JSON-Schema keywords a tool declaration may use, at any depth. */
export const SUPPORTED_KEYWORDS: ReadonlySet<string> = new Set([
  "type",
  "properties",
  "required",
  "enum",
  "items",
  "description",
]);

/** The JSON-Schema types a declaration may name. */
export const SUPPORTED_TYPES: ReadonlySet<string> = new Set(["object", "string", "number", "boolean", "array"]);

/** TOOL_ARGS_STRICT (default on): only the literal "false" turns the check off. */
export function toolArgsStrict(): boolean {
  return (Deno.env.get("TOOL_ARGS_STRICT") ?? "").trim().toLowerCase() !== "false";
}

interface PropSchema {
  type?: string;
  enum?: unknown[];
  description?: string;
}

export type ArgProblem =
  | { kind: "not_object"; got: string }
  | { kind: "missing"; arg: string }
  | { kind: "unknown"; arg: string }
  | { kind: "type"; arg: string; expected: string; got: string }
  | { kind: "enum"; arg: string; allowed: unknown[]; got: string };

export type ArgCheck =
  | { ok: true; args: Record<string, unknown> }
  | { ok: false; problems: ArgProblem[] };

/** The JSON type of a value as a model sent it. */
function jsonType(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

function isType(v: unknown, type: string): boolean {
  switch (type) {
    case "string":
      return typeof v === "string";
    case "number":
      return typeof v === "number" && Number.isFinite(v);
    case "boolean":
      return typeof v === "boolean";
    case "array":
      return Array.isArray(v);
    case "object":
      return v !== null && typeof v === "object" && !Array.isArray(v);
    default:
      // An unsupported type cannot be checked; the keyword guard in
      // eval/tool_args_test.ts keeps every declaration off this branch.
      return true;
  }
}

/** A value, as the refusal quotes it back: short, and never a whole object. */
function shown(v: unknown): string {
  const t = jsonType(v);
  if (t === "array") return "an array";
  if (t === "object") return "an object";
  if (t === "null") return "null";
  const text = JSON.stringify(v) ?? String(v);
  const cut = text.length > 60 ? `${text.slice(0, 57)}...` : text;
  return t === "string" ? `the string ${cut}` : `the ${t} ${cut}`;
}

function declaredProperties(decl: ToolDeclaration): Record<string, PropSchema> {
  const p = (decl.parameters ?? {}) as { properties?: Record<string, PropSchema> };
  return p.properties && typeof p.properties === "object" ? p.properties : {};
}

function declaredRequired(decl: ToolDeclaration): string[] {
  const r = (decl.parameters as { required?: unknown }).required;
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === "string") : [];
}

/**
 * Checks one call's arguments against the tool's declaration. On success the
 * returned args are the call's own, minus every optional argument sent as
 * null (or undefined): omitted, as the model meant it. Pure: no flag, no I/O.
 */
export function checkToolArgs(decl: ToolDeclaration, raw: unknown): ArgCheck {
  if (raw === undefined || raw === null) raw = {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, problems: [{ kind: "not_object", got: shown(raw) }] };
  }
  const props = declaredProperties(decl);
  const required = new Set(declaredRequired(decl));
  const problems: ArgProblem[] = [];
  const args: Record<string, unknown> = {};
  const given = raw as Record<string, unknown>;
  for (const [name, value] of Object.entries(given)) {
    if (!Object.prototype.hasOwnProperty.call(props, name)) {
      problems.push({ kind: "unknown", arg: name });
      continue;
    }
    if (value === null || value === undefined) {
      // Omitted when optional; a required one is reported below as missing.
      continue;
    }
    const schema = props[name] ?? {};
    if (schema.type !== undefined && !isType(value, schema.type)) {
      problems.push({ kind: "type", arg: name, expected: schema.type, got: shown(value) });
      continue;
    }
    if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
      problems.push({ kind: "enum", arg: name, allowed: schema.enum, got: shown(value) });
      continue;
    }
    args[name] = value;
  }
  for (const name of required) {
    if (given[name] === undefined || given[name] === null) problems.push({ kind: "missing", arg: name });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, args };
}

const article = (type: string) => (/^[aeiou]/.test(type) ? `an ${type}` : `a ${type}`);

/** One argument as the refusal lists it: name (type, required; one of ...). */
function describeArg(name: string, schema: PropSchema, required: boolean): string {
  const bits = [schema.type ?? "any type", ...(required ? ["required"] : [])].join(", ");
  const values = Array.isArray(schema.enum) ? `; one of ${schema.enum.map((v) => String(v)).join(", ")}` : "";
  return `${name} (${bits}${values})`;
}

function describeProblem(p: ArgProblem): string {
  switch (p.kind) {
    case "not_object":
      return `the arguments must be an object of named arguments, not ${p.got}`;
    case "missing":
      return `the required argument "${p.arg}" is missing`;
    case "unknown":
      return `"${p.arg}" is not an argument of this tool`;
    case "type":
      return `"${p.arg}" must be ${article(p.expected)}, not ${p.got}`;
    case "enum":
      return `"${p.arg}" must be one of ${p.allowed.map((v) => String(v)).join(", ")}, not ${p.got}`;
  }
}

/**
 * The refusal the model reads: what was wrong with which argument, every
 * argument the tool takes (with its type, whether it is required and its
 * allowed values), and the next step. Plain text, so it reads the same on
 * every provider.
 */
export function invalidArgsText(tool: string, decl: ToolDeclaration, problems: ArgProblem[]): string {
  const props = declaredProperties(decl);
  const required = new Set(declaredRequired(decl));
  const names = Object.keys(props);
  const takes = names.length === 0
    ? "It takes no arguments - call it with none."
    : `Its arguments are: ${names.map((n) => describeArg(n, props[n] ?? {}, required.has(n))).join("; ")}.`;
  return `${tool} was not run: ${problems.map(describeProblem).join("; ")}. ${takes} ` +
    `Call ${tool} again with the arguments corrected; nothing was read or changed.`;
}

/** Keywords a declaration uses that this check does not support, with their
 * path - empty for a declaration the check fully understands. Walks every
 * level (properties, items), because a nested keyword this file does not know
 * is a promise the declaration makes to the model that nothing keeps. */
export function unsupportedKeywords(decl: ToolDeclaration): string[] {
  const out: string[] = [];
  const walk = (schema: unknown, path: string) => {
    if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
      out.push(`${path}: not a schema object`);
      return;
    }
    const s = schema as Record<string, unknown>;
    for (const k of Object.keys(s)) if (!SUPPORTED_KEYWORDS.has(k)) out.push(`${path}: keyword "${k}"`);
    if (s.type !== undefined && !(typeof s.type === "string" && SUPPORTED_TYPES.has(s.type))) {
      out.push(`${path}: type ${JSON.stringify(s.type)}`);
    }
    if (s.properties !== undefined) {
      if (!s.properties || typeof s.properties !== "object" || Array.isArray(s.properties)) out.push(`${path}: properties is not an object`);
      else for (const [k, v] of Object.entries(s.properties as Record<string, unknown>)) walk(v, `${path}.${k}`);
    }
    if (s.items !== undefined) walk(s.items, `${path}[]`);
  };
  walk(decl.parameters, decl.name);
  return out;
}
