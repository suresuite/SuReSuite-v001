// Suite P — personas: P-1 the tool surface, P-2 the lens (ai-agents.md
// section 30.5; closes the persona half of section 30.1 T3).
//
// P-1. A persona is a preamble over ONE read surface. What that surface
// holds depends on deployment flags, and a suite that sets the flags it
// wants tests a deployment nobody runs - so the surface is pinned in three
// states: every flag off, the flags the deploy workflow sets (read from the
// workflow, harness/production_flags.ts), and every flag on. A tool that
// appears on, or leaves, a persona surface changes a pin here and is seen.
// No draft_* tool is ever on it: a persona reads, an agent proposes (section
// 19.3, least privilege).
//
// P-2. A persona is a LENS declared in data (section 30.3-3): a default
// headline KPI, a default goal, three opening questions and nothing else.
// The KPI is a real one; every opening question is one a skill claims or a
// tool on the surface answers, so the picker never offers a question the
// product cannot take.

import { assert, assertEquals } from "./harness/asserts.ts";
import { EVERY_FLAG, everyFlagOn, productionFlags, withFlags } from "./harness/production_flags.ts";
import { personaLens, resolveAgent, SERVER_AGENTS } from "../agents.ts";
import { personaToolDeclarations } from "../personaTools.ts";
import { AGENT_PRECEDENCE } from "../router.ts";
import { findCompletedRunDeclaration } from "../experimentTools.ts";
import { getRunResultsDeclaration, getValidationStatusDeclaration } from "../vvTools.ts";
import { matchSkill } from "../skills/index.ts";
import { KPI_ORDER } from "../skills/common.ts";
import { DECISION_WORDS, kpiByKey, kpiInRuns } from "../skills/vocabulary.ts";
import { PERSONA_LENS, personaLensOf } from "../../_shared/personaLens.ts";
import registry from "../../_shared/registry.generated.json" with { type: "json" };

const PERSONA_IDS = Object.keys(SERVER_AGENTS);
const ALL_ON = everyFlagOn(AGENT_PRECEDENCE);

type State = "all flags off" | "production flags" | "every flag on";
const FLAGS: Record<State, () => Record<string, string>> = {
  "all flags off": () => ({}),
  "production flags": () => productionFlags(),
  "every flag on": () => ALL_ON,
};

/** Runs `fn` in exactly this flag state: the given flags set and every other
 * flag the function reads cleared, whatever an earlier test file left. */
function inState<T>(flags: Record<string, string>, fn: () => T): T {
  return withFlags(flags, fn, EVERY_FLAG.filter((k) => !(k in flags)));
}

/** The tools a persona turn declares, by name and in order (index.ts): the
 * persona read surface, plus the three cache reads - de-duplicated by name -
 * when the router marked the ask cache_checkable (section 6.6 rule 1). */
function personaSurface(cacheCheckable: boolean): string[] {
  const names = personaToolDeclarations().map((d) => d.name);
  if (cacheCheckable) {
    for (const d of [findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration]) {
      if (!names.includes(d.name)) names.push(d.name);
    }
  }
  return names;
}

// ── P-1 · the pinned surface ────────────────────────────────────────────────

const BASE = [
  "list_project_entities",
  "get_supplier_risk",
  "get_procurement_spend",
  "get_material_risk",
  "recommend_disruption_strategy",
];

const COVERAGE = [
  ...BASE,
  "get_supplier_materials",
  "get_material_suppliers",
  "get_bom_relations",
  "get_entity_detail",
  "get_policy_config",
  "get_policy_catalog",
  "get_data_completeness",
  "get_validation_status",
  "get_run_results",
  "get_agent_conversation",
  "get_critical_nodes",
  "get_network_metrics",
  "get_analysis_status",
  "get_network_structure",
  "get_stress_results",
  "get_project_memory",
];

/** One surface for all five today. Pinned PER PERSONA on purpose: the day a
 * surface becomes persona-specific, the pin that moved says whose. */
const SHARED: Record<State, readonly string[]> = {
  "all flags off": BASE,
  "production flags": COVERAGE,
  "every flag on": COVERAGE,
};

const PINNED: Record<string, Record<State, readonly string[]>> = {
  "risk-analyst": SHARED,
  "simulation-modeler": SHARED,
  "inventory-strategist": SHARED,
  "logistics-planner": SHARED,
  general: SHARED,
};

/** A cache-checkable ask (reachable only with the router's v2 signals on). */
const CACHE_CHECKABLE: Record<State, readonly string[]> = {
  "all flags off": [...BASE, "find_completed_run", "get_run_results", "get_validation_status"],
  "production flags": [...COVERAGE, "find_completed_run"],
  "every flag on": [...COVERAGE, "find_completed_run"],
};

Deno.test("P-1: every persona has a pinned surface, and no pin names a persona that does not exist", () => {
  assertEquals(Object.keys(PINNED).sort(), [...PERSONA_IDS].sort());
});

for (const id of PERSONA_IDS) {
  for (const state of Object.keys(FLAGS) as State[]) {
    Deno.test(`P-1 ${id} [${state}]: the tool list equals the pinned list, and holds no draft tool`, () => {
      inState(FLAGS[state](), () => {
        // The persona is resolved exactly as a turn resolves it.
        assertEquals(resolveAgent(id).id, id);
        const surface = personaSurface(false);
        assertEquals(surface, [...PINNED[id][state]]);
        assertEquals(surface.filter((name) => name.startsWith("draft_")), [], "a persona never drafts");
        assertEquals(new Set(surface).size, surface.length, "a tool is declared once");

        const cache = personaSurface(true);
        assertEquals(cache, [...CACHE_CHECKABLE[state]]);
        assertEquals(cache.filter((name) => name.startsWith("draft_")), [], "a cache-checkable turn never drafts either");
      });
    });
  }
}

Deno.test("P-1: the surface is the same function for every persona, and index.ts still builds a turn's tools the way this suite does", async () => {
  // No persona argument: five personas cannot have five surfaces.
  assertEquals(personaToolDeclarations.length, 0);
  // The cache-checkable widening lives inline in the orchestrator. This is
  // the pin that keeps personaSurface() above honest about it.
  const index = (await Deno.readTextFile(new URL("../index.ts", import.meta.url))).replace(/\s+/g, " ");
  const expected = "const personaTools = cacheCheckable ? dedupeByName([ ...personaToolDeclarations(), " +
    "findCompletedRunDeclaration, getRunResultsDeclaration, getValidationStatusDeclaration, ]) : personaToolDeclarations();";
  assert(index.includes(expected), "index.ts no longer builds personaTools as pinned here - update personaSurface() and the pins with it");
});

Deno.test("P-1 flags: 'all flags off' and 'every flag on' cover every flag the function reads and the deploy step sets", async () => {
  // A flag the harness does not know is neither cleared nor set, and the
  // three states would stop meaning what their names say.
  const NOT_FLAGS = new Set(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY"]);
  const read = new Set<string>();
  for (const rel of ["../", "../skills/"]) {
    const dir = new URL(rel, import.meta.url);
    for await (const entry of Deno.readDir(dir)) {
      if (!entry.isFile || !entry.name.endsWith(".ts")) continue;
      const text = await Deno.readTextFile(new URL(entry.name, dir));
      for (const m of text.matchAll(/Deno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g)) read.add(m[1]);
      for (const m of text.matchAll(/\bon\(\s*"([A-Z][A-Z0-9_]*)"\s*\)/g)) read.add(m[1]);
    }
  }
  assert(read.size >= 15, `the source scan found ${read.size} flags - it is reading the wrong place`);
  assertEquals([...read].filter((k) => !NOT_FLAGS.has(k) && !EVERY_FLAG.includes(k)).sort(), [], "flags the function reads that EVERY_FLAG lacks");
  assertEquals(Object.keys(productionFlags()).filter((k) => !EVERY_FLAG.includes(k)).sort(), [], "flags the deploy step sets that EVERY_FLAG lacks");
  // "Every flag on" really turns the gated surfaces on.
  inState(ALL_ON, () => assert(personaSurface(false).length > BASE.length));
  inState({}, () => assertEquals(personaSurface(false), BASE));
});

// ── P-2 · the lens ──────────────────────────────────────────────────────────

/** The owner's question, in the owner's shape (section 30.5 DF-01). */
const OWNER_OPENER = "What happens if my most critical supplier is down for 4 weeks, and what should we do?";

/** Openers no skill claims: the tool on the persona surface that answers
 * each. An entry whose opener is gone, or whose tool has left the production
 * surface, fails below. */
const ANSWERED_BY_TOOL: Record<string, string> = {
  "Where does our procurement spend go?": "get_procurement_spend",
  "Who are our suppliers?": "list_project_entities",
};

Deno.test("P-2 lens: one lens per persona, the same ids the server resolves, and nothing in it but KPI, goal and openers", () => {
  assertEquals(Object.keys(PERSONA_LENS).sort(), [...PERSONA_IDS].sort());
  for (const id of PERSONA_IDS) {
    const lens = personaLens(id);
    assert(lens === PERSONA_LENS[id as keyof typeof PERSONA_LENS], `${id}: personaLens() reads another table`);
    // "And nothing else" (section 30.3-3): a lens that could carry a number
    // or a rule could make two personas disagree about a figure.
    assertEquals(Object.keys(lens).sort(), ["goal", "kpi", "openers"]);
    assertEquals(lens.goal, "cheapest");
    assertEquals(typeof lens.kpi, "string");
    assertEquals(lens.openers.length, 3);
    assertEquals(new Set(lens.openers).size, 3, `${id}: an opener is repeated`);
    for (const opener of lens.openers) assert(/\S.*\?$/.test(opener), `${id}: "${opener}" is not a question`);
  }
  // An unknown persona reads the General Assistant's lens, as resolveAgent does.
  assert(personaLens("no-such-persona") === PERSONA_LENS.general);
  assert(personaLens(null) === PERSONA_LENS.general);
  assert(personaLensOf("constructor") === PERSONA_LENS.general, "an inherited property name is not a persona");
});

Deno.test("P-2 lens: the default KPI is a real one - in the vocabulary, ordered by the skills, and readable from a run the engine writes", () => {
  const engine = (registry as unknown as { kpis: Array<{ name: string }> }).kpis.map((k) => k.name);
  for (const id of PERSONA_IDS) {
    const { kpi } = personaLens(id);
    const hit = kpiByKey(kpi);
    assert(hit !== null, `${id}: "${kpi}" is not a key of the KPI vocabulary`);
    assert((KPI_ORDER as readonly string[]).includes(kpi), `${id}: "${kpi}" is not a KPI the skills order by`);
    // Directly, or through the vocabulary's NAMED substitution (which the
    // answer must state) - never a KPI no run can carry.
    assert(kpiInRuns(hit, engine) !== null, `${id}: no run the engine writes carries "${kpi}" or its stated substitute`);
  }
  assertEquals(personaLens("risk-analyst").kpi, "fill_rate");
  assertEquals(personaLens("inventory-strategist").kpi, "service_level");
  // Service level on an engine run is read on fill rate, and SAID to be.
  assertEquals(kpiInRuns(kpiByKey("service_level")!, engine), {
    key: "fill_rate", label: "fill rate", lowerIsBetter: false, substituted: true,
  });
  assertEquals(kpiByKey("no_such_kpi"), null);
});

Deno.test("P-2 lens: the Risk Analyst opens with the owner's question, and it is a decision ask", () => {
  assertEquals(personaLens("risk-analyst").openers[0], OWNER_OPENER);
  assert(DECISION_WORDS.test(OWNER_OPENER));
});

for (const id of PERSONA_IDS) {
  Deno.test(`P-2 lens ${id} [production flags]: every opening question is claimed by a skill or answered by a tool on the surface`, () => {
    inState(productionFlags(), () => {
      const surface = personaSurface(false);
      for (const opener of personaLens(id).openers) {
        const hit = matchSkill({ utterance: opener, history: [] });
        if (hit) continue;
        const tool = ANSWERED_BY_TOOL[opener];
        assert(tool !== undefined, `"${opener}" is claimed by no skill and names no tool that answers it`);
        assert(surface.includes(tool), `"${opener}" is answered by ${tool}, which is not on the production persona surface`);
      }
    });
  });
}

Deno.test("P-2 lens: every tool-answered entry is still an opener, and a decision opener reaches a skill that can draft", () => {
  const openers = PERSONA_IDS.flatMap((id) => [...personaLens(id).openers]);
  for (const opener of Object.keys(ANSWERED_BY_TOOL)) {
    assert(openers.includes(opener), `ANSWERED_BY_TOOL names "${opener}", which no persona opens with`);
  }
  inState(productionFlags(), () => {
    for (const opener of openers.filter((o) => DECISION_WORDS.test(o))) {
      const hit = matchSkill({ utterance: opener, history: [] });
      // A read-only skill would answer "what should we do?" with a list.
      assert(hit?.skill.drafts === true, `"${opener}" asks for a decision and is claimed by ${hit?.skill.id ?? "no skill"}`);
    }
  });
});

Deno.test("P-2 lens: the picker takes its opening questions from the lens and writes none of its own", async () => {
  const picker = await Deno.readTextFile(new URL("../../../../src/lib/chat/agents.ts", import.meta.url));
  assert(/from "[^"]*supabase\/functions\/_shared\/personaLens"/.test(picker), "src/lib/chat/agents.ts does not import the lens");
  assert(/starter:\s*PERSONA_LENS\[/.test(picker), "the starter is not read from the lens");
  assert(/openers:\s*PERSONA_LENS\[/.test(picker), "the openers are not read from the lens");
  assert(!/\b(?:starter|openers):\s*["'`[]/.test(picker), "an opening question is written in the picker");
  const ids = [...picker.matchAll(/^\s*id:\s*"([a-z-]+)"/gm)].map((m) => m[1]);
  assertEquals(ids.sort(), [...PERSONA_IDS].sort(), "the picker and the server list different personas");
});
