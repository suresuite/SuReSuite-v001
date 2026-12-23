// The flag values production actually runs under (ai-agents.md section 30.5,
// suites TC-R, TC-P and P-1).
//
// WHY THIS PARSES A WORKFLOW FILE. The deploy workflow's "Set AI-agent GA
// flags" step is the single source of truth for the deployment's flag values
// (its own comment says so). A test that hand-copies those values tests the
// copy: section 30.1 F9 and F10 are both "true in the repository, false in
// production" findings, and each was invisible because every suite set the
// flags it wanted. So the values are READ from the workflow, never restated.
//
// WHY IT THROWS. A parse that finds nothing returns an empty record, and a
// suite run "under production flags" would then run with every flag off and
// stay green. A moved or renamed block must turn the suite red instead, so
// finding none of the flags the function is known to read is an error, and so
// is losing any of the anchor flags a surface test is conditional on.

const WORKFLOW = new URL("../../../../../.github/workflows/supabase-functions.yml", import.meta.url);

/** Flags the chat function reads and the deploy step is known to set. Used
 * only to decide that the parse found the right block - the VALUES always
 * come from the workflow. */
export const KNOWN_FLAGS: readonly string[] = [
  "AGENT_TELEMETRY_ENABLED",
  "AGENT_ROUTER_ENABLED",
  "AGENT_ENABLED_IDS",
  "AGENT_EXPERIMENT_TYPES",
  "CHAT_STORE_ENABLED",
  "CHAT_SUMMARY_ENABLED",
  "PROJECT_MEMORY_ENABLED",
  "CHAT_MODES_ENABLED",
  "SUGGESTED_ACTIONS_ENABLED",
  "FILE_WORKSPACE_ENABLED",
  "COVERAGE_TOOLS_ENABLED",
  "VERIFIER_ENABLED",
  "PLAN_TOOL_ENABLED",
  "CLOSED_LOOP_ENABLED",
];

/** The flags whose absence would silently change which tools and agents a
 * surface carries. Each must be present in the parsed block. */
export const ANCHOR_FLAGS: readonly string[] = [
  "AGENT_ROUTER_ENABLED",
  "AGENT_ENABLED_IDS",
  "CLOSED_LOOP_ENABLED",
];

/** Every deployment flag the chat function reads, set by the deploy step or
 * not. "All flags off" clears exactly these and "every flag on" sets exactly
 * these, so a surface test's three states mean what their names say. A flag
 * the function reads that is missing here fails persona_surface_test.ts (it
 * scans the function's source), so the list cannot fall behind the code.
 * DRAFT_MODEL_GUARD is section 30.3-4's kill switch (default on);
 * TOOL_ARGS_STRICT is section 30.5 TC-1's (default on: every tool call is
 * checked against the declaration the model is given). */
export const EVERY_FLAG: readonly string[] = [
  ...KNOWN_FLAGS,
  "ROUTER_V2_SIGNALS",
  "MODEL_MATRIX_ENABLED",
  "CARTOGRAPHER_PRODUCT_LEVEL",
  "CARTOGRAPHER_LIVE_FETCH",
  "CARTOGRAPHER_GLEIF_LIVE",
  "SENTINEL_LIVE_FETCH",
  "DEMO_SOURCES_ENABLED",
  "MODELER_SKILLS",
  "WHATIF_LOOP_ENABLED",
  "DRAFT_MODEL_GUARD",
  "TOOL_ARGS_STRICT",
];

/** Flags that are not on/off switches: a list, or a kill switch whose "on"
 * is its default (unset). */
const LIST_FLAGS: readonly string[] = ["AGENT_ENABLED_IDS", "AGENT_EXPERIMENT_TYPES", "MODELER_SKILLS"];

/**
 * The most permissive deployment: every switch "true", every agent enabled,
 * every experiment type allowed, every skill on. `agentIds` is the router's
 * roster (router.ts AGENT_PRECEDENCE) - passed in so this harness restates no
 * list of agents. MODELER_SKILLS is left unset because unset IS "every skill";
 * pass EVERY_FLAG as withFlags' `clear` so a value another test left behind
 * does not narrow it.
 */
export function everyFlagOn(agentIds: readonly string[]): Record<string, string> {
  const flags: Record<string, string> = {};
  for (const k of EVERY_FLAG) if (!LIST_FLAGS.includes(k)) flags[k] = "true";
  flags.AGENT_ENABLED_IDS = agentIds.join(",");
  flags.AGENT_EXPERIMENT_TYPES = "single,comparison,doe,battery";
  return flags;
}

const ASSIGNMENT = /^([A-Z][A-Z0-9_]*)=(.*)$/;

function unquote(v: string): string {
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    return v.slice(1, -1);
  }
  return v;
}

/**
 * Every literal NAME=value argument of a `supabase secrets set` command in
 * the workflow text. A command spans the lines joined by a trailing
 * backslash. An argument that is a shell or workflow expansion (it contains
 * `$`) is a secret passed through, not a flag value, and is skipped - which
 * is what keeps the API-key step out of the result.
 */
export function parseProductionFlags(workflowText: string): Record<string, string> {
  const lines = workflowText.split(/\r?\n/);
  const flags: Record<string, string> = {};
  for (let i = 0; i < lines.length; i++) {
    const at = lines[i].indexOf("supabase secrets set");
    if (at < 0 || lines[i].trimStart().startsWith("#")) continue;
    let command = lines[i].slice(at);
    while (command.trimEnd().endsWith("\\") && i + 1 < lines.length) {
      command = command.trimEnd().slice(0, -1) + " " + lines[++i].trim();
    }
    for (const token of command.split(/\s+/)) {
      const m = ASSIGNMENT.exec(token);
      if (!m || m[2].includes("$")) continue;
      flags[m[1]] = unquote(m[2]);
    }
  }
  const found = KNOWN_FLAGS.filter((k) => k in flags);
  if (found.length === 0) {
    throw new Error(
      "production_flags: no known AI-agent flag found in supabase-functions.yml - the flag block moved or was renamed, " +
        "and a suite run under production flags would be vacuous",
    );
  }
  const missing = ANCHOR_FLAGS.filter((k) => !(k in flags));
  if (missing.length > 0) {
    throw new Error(
      `production_flags: the deploy step no longer sets ${missing.join(", ")} - a surface test conditional on it would be vacuous`,
    );
  }
  return flags;
}

/** The flag values the production deploy sets, parsed from the workflow. */
export function productionFlags(): Record<string, string> {
  return parseProductionFlags(Deno.readTextFileSync(WORKFLOW));
}

/**
 * Runs `fn` with exactly `flags` set in Deno.env, then restores every value
 * it touched (a flag that was unset before is unset again). `clear` names
 * flags that must be ABSENT for the duration - a test of "production" has to
 * remove a flag another test left behind, not only add its own. Works for a
 * synchronous or an asynchronous `fn`.
 */
export function withFlags<T>(flags: Record<string, string>, fn: () => T, clear: readonly string[] = []): T {
  const touched = [...new Set([...Object.keys(flags), ...clear])];
  const before = new Map<string, string | undefined>(touched.map((k) => [k, Deno.env.get(k)]));
  const restore = () => {
    for (const [k, v] of before) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  };
  for (const k of clear) Deno.env.delete(k);
  for (const [k, v] of Object.entries(flags)) Deno.env.set(k, v);
  let result: T;
  try {
    result = fn();
  } catch (e) {
    restore();
    throw e;
  }
  if (result instanceof Promise) {
    return result.finally(restore) as T;
  }
  restore();
  return result;
}
