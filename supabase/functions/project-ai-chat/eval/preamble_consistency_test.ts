// Suite TC-P — preamble consistency (ai-agents.md section 30.5; closes
// section 30.1 F9).
//
// A prompt that tells a model to call a tool the turn does not declare is an
// instruction it cannot follow. F9 was exactly that: the Simulation Modeler
// preamble said "call find_completed_run FIRST" while the persona surface
// carried that tool only on a cache-checkable ask, which needs a router flag
// production does not set. It was invisible because every suite set the
// flags it wanted - so the flags here are READ from the deploy workflow
// (harness/production_flags.ts), never restated.
//
// THE RULE. For a persona turn and for every agent turn: every REGISTERED
// tool name the prompt text mentions is DECLARED on that turn's surface under
// the same flags. Text only - a red row is fixed by changing the sentence,
// never by widening a surface (section 30.3-3).
//
// What it cannot show is that a model OBEYS a preamble; that is the live
// slice (section 30.5, suite LV).

import { assert, assertEquals } from "./harness/asserts.ts";
import { EVERY_FLAG, everyFlagOn, parseProductionFlags, productionFlags, withFlags } from "./harness/production_flags.ts";
import { makeAgentRpcs, makeStubDb } from "./harness/stub_db.ts";
import { SERVER_AGENTS } from "../agents.ts";
import { buildSystemPrompt, CACHE_FIRST_INSTRUCTION } from "../providers.ts";
import { personaToolDeclarations } from "../personaTools.ts";
import { AGENT_TURNS } from "../agentTurn.ts";
import { AGENT_PRECEDENCE } from "../router.ts";
import { coverageToolDeclarations, type ToolContext, toolDeclarations } from "../tools.ts";
import { findCompletedRunDeclaration } from "../experimentTools.ts";
import { getRunResultsDeclaration, getValidationStatusDeclaration } from "../vvTools.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const WORKFLOW = new URL("../../../../.github/workflows/supabase-functions.yml", import.meta.url);

const ALL_ON = everyFlagOn(AGENT_PRECEDENCE);
const STATES: ReadonlyArray<{ label: string; flags: () => Record<string, string> }> = [
  { label: "all flags off", flags: () => ({}) },
  { label: "production flags", flags: () => productionFlags() },
  { label: "every flag on", flags: () => ALL_ON },
];

/** Runs `fn` in exactly this flag state: the given flags set and every other
 * flag the function reads cleared, whatever an earlier test file left. */
function inState<T>(flags: Record<string, string>, fn: () => T): T {
  return withFlags(flags, fn, EVERY_FLAG.filter((k) => !(k in flags)));
}

// ── the registered tools ────────────────────────────────────────────────────
//
// tools.ts keeps its handler registry private, so the registry is read two
// ways and joined: every declaration any surface can carry with every flag
// on, and every registerToolHandler("...") call in the function's source. A
// tool that is registered but declared nowhere is still a name a prompt
// could mention.

async function scanRegisteredHandlers(): Promise<Set<string>> {
  const names = new Set<string>();
  const dir = new URL("../", import.meta.url);
  for await (const entry of Deno.readDir(dir)) {
    if (!entry.isFile || !entry.name.endsWith(".ts")) continue;
    const text = await Deno.readTextFile(new URL(entry.name, dir));
    for (const m of text.matchAll(/registerToolHandler\(\s*"([a-z_]+)"/g)) names.add(m[1]);
  }
  return names;
}

const SCANNED = await scanRegisteredHandlers();
const REGISTERED: ReadonlySet<string> = inState(ALL_ON, () => {
  const names = new Set<string>(SCANNED);
  for (const d of [...toolDeclarations, ...coverageToolDeclarations, ...personaToolDeclarations()]) names.add(d.name);
  for (const d of [findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration]) names.add(d.name);
  for (const spec of Object.values(AGENT_TURNS)) for (const d of spec.tools()) names.add(d.name);
  return names;
});

/** Every registered tool the text names, as a whole identifier. */
function toolsNamedIn(text: string): string[] {
  return [...REGISTERED]
    .filter((name) => new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`).test(text))
    .sort();
}

/** The tools a persona turn declares (index.ts): the persona read surface,
 * plus the three cache reads when the router marked the ask cache_checkable
 * (section 6.6 rule 1). persona_surface_test.ts pins that index.ts still
 * builds it this way. Without a project a turn declares no tool at all. */
function personaSurface(cacheCheckable: boolean): Set<string> {
  const names = new Set(personaToolDeclarations().map((d) => d.name));
  if (cacheCheckable) {
    for (const d of [findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration]) names.add(d.name);
  }
  return names;
}

function notDeclared(text: string, surface: ReadonlySet<string>): string[] {
  return toolsNamedIn(text).filter((name) => !surface.has(name));
}

function agentCtx(): ToolContext {
  return {
    projectId: PROJECT,
    userId: "22222222-2222-4222-8222-222222222222",
    supabase: makeStubDb({}, makeAgentRpcs({})) as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: "33333333-3333-4333-8333-333333333333",
      modelCode: "gemini-2.5-flash",
      providerCode: "gemini",
      canProposals: true,
      utterance: "hello",
    },
  };
}

// ── the harness is not vacuous ──────────────────────────────────────────────

Deno.test("TC-P registry: the tool names are read from the code, and the read found them", () => {
  assert(SCANNED.size >= 20, `the source scan found ${SCANNED.size} registerToolHandler calls - it is reading the wrong place`);
  assert(REGISTERED.has("find_completed_run") && REGISTERED.has("list_project_entities"));
  // A name is matched whole: a longer identifier does not count as a mention.
  assertEquals(toolsNamedIn("call get_run_results_v2 or xfind_completed_run"), []);
  assertEquals(toolsNamedIn("call find_completed_run, then get_run_results."), ["find_completed_run", "get_run_results"]);
});

Deno.test("TC-P flags: the production state comes from the deploy workflow, and a workflow without the flags is an error", async () => {
  const text = await Deno.readTextFile(WORKFLOW);
  const flags = parseProductionFlags(text);
  // The values this suite is conditional on are the workflow's own.
  assertEquals(flags, productionFlags());
  assert(text.includes(`COVERAGE_TOOLS_ENABLED=${flags.COVERAGE_TOOLS_ENABLED}`));
  // Renamed keys: nothing this function reads is set, so "production" would
  // silently mean "every flag off". That must throw, not return {}.
  const renamed = text.replace(/\b([A-Z][A-Z0-9_]*_(?:ENABLED|IDS|TYPES))=/g, "X_$1=");
  let threw = "";
  try {
    parseProductionFlags(renamed);
  } catch (e) {
    threw = (e as Error).message;
  }
  assert(/no known AI-agent flag/.test(threw), `a workflow with every flag key renamed parsed without an error (${threw || "no throw"})`);
  // One anchor flag gone: the surfaces conditional on it would be tested vacuously.
  const noRouter = text.replace(/\bAGENT_ROUTER_ENABLED=/g, "X_AGENT_ROUTER_ENABLED=");
  let threw2 = "";
  try {
    parseProductionFlags(noRouter);
  } catch (e) {
    threw2 = (e as Error).message;
  }
  assert(/AGENT_ROUTER_ENABLED/.test(threw2), `a workflow that no longer sets AGENT_ROUTER_ENABLED parsed without an error (${threw2 || "no throw"})`);
});

// ── personas ────────────────────────────────────────────────────────────────
//
// Section 30.3-3 states the rule for PRODUCTION flags. "Every flag on" is
// held to it too, so turning a flag on never makes a preamble dishonest.
// "All flags off" is not held to it: that state renders the v1 prompt, which
// the golden transcripts pin byte for byte, and it is no deployment.

for (const state of STATES.filter((s) => s.label !== "all flags off")) {
  for (const id of Object.keys(SERVER_AGENTS)) {
    Deno.test(`TC-P persona ${id} [${state.label}]: the preamble names only tools on the persona surface`, () => {
      inState(state.flags(), () => {
        assertEquals(notDeclared(SERVER_AGENTS[id].systemPreamble, personaSurface(false)), []);
      });
    });

    Deno.test(`TC-P persona ${id} [${state.label}]: the whole prompt of a project turn names only declared tools`, () => {
      inState(state.flags(), () => {
        const prompt = buildSystemPrompt("Model", id, true, null, false, PROJECT);
        assert(prompt.includes(SERVER_AGENTS[id].systemPreamble), "the prompt carries the persona preamble");
        assertEquals(notDeclared(prompt, personaSurface(false)), []);
      });
    });

    Deno.test(`TC-P persona ${id} [${state.label}]: a cache-checkable turn's prompt names only what that turn declares`, () => {
      inState(state.flags(), () => {
        const prompt = buildSystemPrompt("Model", id, true, null, true, PROJECT);
        assert(prompt.includes(CACHE_FIRST_INSTRUCTION), "the cache-first instruction is in the prompt");
        assertEquals(notDeclared(prompt, personaSurface(true)), []);
      });
    });
  }
}

Deno.test("TC-P persona: the cache-first instruction is the ONLY place a persona prompt names find_completed_run", () => {
  // find_completed_run joins a persona turn exactly when the instruction
  // does (index.ts, section 6.6 rule 1) - so the tool is named when it is
  // there and never when it is not.
  assert(toolsNamedIn(CACHE_FIRST_INSTRUCTION).includes("find_completed_run"));
  inState(productionFlags(), () => {
    assert(!personaSurface(false).has("find_completed_run"), "production now carries find_completed_run on every persona turn - this test's premise changed");
    for (const id of Object.keys(SERVER_AGENTS)) {
      const without = buildSystemPrompt("Model", id, true, null, false, PROJECT);
      const withCache = buildSystemPrompt("Model", id, true, null, true, PROJECT);
      assert(!toolsNamedIn(without).includes("find_completed_run"), `${id}: named without the tool`);
      assert(toolsNamedIn(withCache).includes("find_completed_run"), `${id}: not named with the tool`);
    }
  });
});

/** KNOWN GAP, not in this package's reach without rewriting the prompt body:
 * a persona turn with NO project attached declares no tool at all, and the
 * production prompt still carries the tool rules and the persona preamble.
 * The prompt does say "No project is attached. Answer conceptually" first.
 * A ratchet, not an exemption: the row fails when the list changes in either
 * direction, so it cannot grow and whoever closes it deletes the pin. */
const NO_PROJECT_STILL_NAMED: readonly string[] = [
  "get_bom_relations",
  "get_data_completeness",
  "get_entity_detail",
  "get_material_risk",
  "get_material_suppliers",
  "get_procurement_spend",
  "get_run_results",
  "get_supplier_materials",
  "get_supplier_risk",
  "list_project_entities",
];

Deno.test("TC-P persona [production flags]: with no project the prompt names exactly the known tool list, and never more", () => {
  inState(productionFlags(), () => {
    const prompt = buildSystemPrompt("Model", "general", false, null, false, null);
    assert(/No project is attached/.test(prompt), "the no-project prompt says so before any tool rule");
    assertEquals(toolsNamedIn(prompt), [...NO_PROJECT_STILL_NAMED]);
  });
});

// ── agents ──────────────────────────────────────────────────────────────────
//
// The prompt is built by the agent's own context builder under the flags, so
// a flag that swaps the prompt (the closed loop) or adds a block (the
// product-level decomposition) is tested with the prompt that flag selects.

for (const state of STATES) {
  for (const id of Object.keys(AGENT_TURNS)) {
    Deno.test(`TC-P agent ${id} [${state.label}]: the prompt names only tools on the agent's surface`, async () => {
      await inState(state.flags(), async () => {
        const prompt = await AGENT_TURNS[id].buildContext(agentCtx(), { utterance: "hello", userEmail: "a@example.com" });
        const surface = new Set(AGENT_TURNS[id].tools().map((d) => d.name));
        const named = toolsNamedIn(prompt);
        assert(named.length > 0, "the prompt names no registered tool - the extractor or the builder is reading nothing");
        assertEquals(named.filter((name) => !surface.has(name)), []);
      });
    });
  }
}
