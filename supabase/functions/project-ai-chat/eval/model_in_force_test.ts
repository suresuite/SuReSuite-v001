// Which Validated Model is IN FORCE — the chat follows the model the page shows
// (ai-agents.md §27, the 2026-12-04 demo report).
//
// The page's badge (`deriveCredibility`) found the model in force by CONTENT: a
// model validated on the project's current policies first, then the one whose
// simulation inputs match, then the newest. The chat (`resolveModelContext`)
// took the NEWEST model, whatever it was validated on. On a project with two
// models — a newer one validated on an older policy, an older one on the
// current policy — the page said "validated" while the chat said the project
// had moved and stopped to ask which way to run. The pick is now ONE rule,
// `modelInForce` in `_shared/modelRules.ts`, and both surfaces read it.
//
// What did NOT change: when the model in force really is behind the project
// (one model, whose policy hash moved — WP 13.4's re-hash of every policy
// snapshot is the case the demo project is in), the chat still STOPS AND ASKS
// (owner decision 2026-11-09, §27.3/§27.8). Only the words changed: "a newer
// policy exists" was untrue when the user saved nothing.
//
// Deterministic: the real resolver, decision, skill and tool handler over the
// stub project (ed-01: one saved policy version, one scenario, one model).

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { executeTool, type ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { decideRun, resolveModelContext } from "../modelContext.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";
import { buildVvContext } from "../vvTools.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const SCEN = "55555555-5555-4555-8555-555555555501";
const VER = "44444444-4444-4444-8444-444444444401";
/** The fixture's model: validated EARLIER, on the project's current policies. */
const OLDER = "88888888-8888-4888-8888-888888888801";
/** Validated LATER, on a policy the project no longer has. */
const NEWER = "88888888-8888-4888-8888-888888888809";

interface Harness { ctx: ToolContext; db: StubDb; tables: Record<string, Row[]> }

/** "two_models": OLDER matches the project's current policy hash, NEWER (validated
 * after it) was validated on a policy the project no longer has. "one_moved": the
 * fixture's one model, whose policy hash is not the project's — what every model
 * validated before WP 13.4 reads until it is re-validated. */
async function harness(state: "two_models" | "one_moved", utterance: string): Promise<Harness> {
  const f = JSON.parse(
    await Deno.readTextFile(new URL("./fixtures/experiment-designer/ed-01-simple-run.json", import.meta.url)),
  );
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const older = tables.model_validations[0];
  Object.assign(older, { name: "Q3 baseline", model_code: "2026Q3" });
  if (state === "two_models") {
    const { data: live } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
    older.policy_hash = String(live);
    tables.model_validations.push({
      ...structuredClone(older),
      id: NEWER,
      name: "Q4 rerun",
      model_code: "2026Q4",
      policy_hash: "ph-a-policy-the-project-no-longer-has",
      validated_at: 60,
      created_at: 60,
    });
  }
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: "33333333-3333-4333-8333-333333333333",
      modelCode: "gemini-2.5-flash",
      providerCode: "gemini",
      canProposals: true,
      utterance,
    },
  };
  return { ctx, db, tables };
}

/** The Designer on (it is on in production), the guard at its default; the
 * flags the run started with are put back, so the file runs under production
 * flags and all-on alike. */
function withDesigner<T>(fn: () => Promise<T>): () => Promise<T> {
  return () => {
    const keys = ["AGENT_ENABLED_IDS", "AGENT_EXPERIMENT_TYPES", "DRAFT_MODEL_GUARD"];
    const before = keys.map((k) => Deno.env.get(k));
    const ids = (before[0] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    Deno.env.set("AGENT_ENABLED_IDS", [...new Set([...ids, "experiment-designer"])].join(","));
    if (!before[1]) Deno.env.set("AGENT_EXPERIMENT_TYPES", "single");
    Deno.env.delete("DRAFT_MODEL_GUARD");
    return fn().finally(() => {
      keys.forEach((k, i) => (before[i] === undefined ? Deno.env.delete(k) : Deno.env.set(k, before[i]!)));
    });
  };
}

async function skillTurn(h: Harness, utterance: string) {
  const input = { utterance, history: [] };
  const hit = matchSkill(input);
  assert(hit, `no skill claims "${utterance}"`);
  const turn = await runSkillTurn({
    skill: hit.skill, match: hit.match, input,
    opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
    ctx: h.ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
  });
  return { skill: hit.skill.id as string, outcome: turn.result.outcome, reply: turn.reply };
}

/** The call a model-driven turn makes: it names neither a model nor `exploratory`. */
const NEITHER: Record<string, unknown> = {
  scenario_id: SCEN,
  policy_version_id: VER,
  replications: 30,
  title: "S1 down for two weeks",
};

// ─── two models: the chat follows the one the page shows ────────────────────

Deno.test("two models, the NEWER on an older policy: the chat follows the OLDER one validated on the current policy — no drift", async () => {
  const h = await harness("two_models", "what if S1 is down for two weeks?");
  const model = await resolveModelContext(h.ctx, h.ctx.draft!.utterance);
  assertEquals(String(model.card?.id), OLDER, "the model in force is the one validated on the project's current policies");
  assertEquals(model.drift, [], "the project has not moved from the model in force");
  assertEquals(decideRun(model, { mode: null, extendHorizon: false }), { kind: "follow", note: null },
    "followed silently: there is no question to ask");
});

Deno.test("two models: a user who NAMES the newer one still gets it — and its drift, and the question", async () => {
  const h = await harness("two_models", "use model Q4 rerun for this");
  const model = await resolveModelContext(h.ctx, h.ctx.draft!.utterance);
  assertEquals(String(model.card?.id), NEWER, "a model the user names wins");
  assertEquals(model.drift, ["policy"]);
  assertEquals(decideRun(model, { mode: null, extendHorizon: false }).kind, "stop");
});

Deno.test("two models saved without a name: 'validated model' in a sentence names NEITHER — the one in force stands", async () => {
  // Save Validated Model names a model "Validated model" when the user leaves the
  // name blank (RunValidateStage, record_validated_model), so two such models share
  // a name — and "validated model" is in what users type. A name more than one model
  // carries identifies none of them; the code, which is unique, still does.
  for (const [utterance, expected] of [
    ["which validated model am I using?", OLDER],
    ["what if S1 is down for two weeks on the validated model?", OLDER],
    ["use validated model 2026Q4 for this", NEWER],
    ["use model 2026Q3", OLDER],
  ] as const) {
    const h = await harness("two_models", utterance);
    for (const c of h.tables.model_validations) c.name = "Validated model";
    h.tables.model_validations.find((c) => c.id === NEWER)!.model_code = "2026Q4";
    const model = await resolveModelContext(h.ctx, utterance);
    assertEquals(String(model.card?.id), expected, `"${utterance}"`);
  }
});

Deno.test("two models whose names overlap: the longest name the user wrote is the model they named", async () => {
  const utterance = "use Q3 baseline long run for this";
  const h = await harness("two_models", utterance);
  // The NEWER one is listed first; its name is a prefix of the older one's.
  h.tables.model_validations.find((c) => c.id === NEWER)!.name = "Q3 baseline";
  h.tables.model_validations.find((c) => c.id === OLDER)!.name = "Q3 baseline long run";
  h.tables.model_validations.find((c) => c.id === OLDER)!.policy_hash = "ph-another-old-policy";
  const model = await resolveModelContext(h.ctx, utterance);
  assertEquals(String(model.card?.id), OLDER, "the model the whole name belongs to");
});

Deno.test("two models: 'which model am I using?' names the one in force, and says it is in force", async () => {
  const h = await harness("two_models", "which validated model am I using?");
  const r = await skillTurn(h, "which validated model am I using?");
  assertEquals([r.skill, r.outcome], ["model", "in_force"]);
  assertStringIncludes(r.reply, "2026Q3 · Q3 baseline");
  assert(!r.reply.includes("Q4 rerun"), "not the newer model the project no longer matches");
});

Deno.test(
  "two models: a draft that names no model FOLLOWS the one in force — the card, not the drift question",
  withDesigner(async () => {
    const h = await harness("two_models", "if there is a disruption with supplier S1 at week 30 for 2 weeks, what are the impacts");
    const env = await executeTool("draft_experiment_spec", NEITHER, h.ctx);
    assertEquals(env.kind, "proposal", `expected a card, got ${env.kind}: ${String(env.data)}`);
    const id = String((env.data as Record<string, unknown>).proposal_id);
    const payload = h.db.tables.proposals.find((p) => String(p.id) === id)!.payload as Record<string, unknown>;
    assertEquals(payload.validated_model_id, OLDER, "the model in force is followed");
    assertEquals(payload.run_mode, undefined, "a followed run is not exploratory");
  }),
);

Deno.test("two models: the V&V Analyst's context names the model in force as its active card — not the newest", async () => {
  // The vv-analyst is on in production; its context hands the model ONE card and
  // the current hashes, and it reads drift off that pair. The newest card here is
  // the one the project no longer matches, so handing it that card is the demo's
  // disagreement through another door.
  const h = await harness("two_models", "is my validated model still good?");
  const context = await buildVvContext(h.ctx, { utterance: "is my validated model still good?" });
  const line = context.split("\n").find((l) => l.startsWith("- Active card:")) ?? "";
  assertStringIncludes(line, OLDER);
  assert(!line.includes(NEWER), `the active card is the model in force: ${line.slice(0, 200)}`);
});

// ─── one model, its policy hash moved: still the question, in true words ────

Deno.test("one model whose policy hash moved (WP 13.4 re-hash): still drift and still the question — never 'a newer policy exists'", async () => {
  const h = await harness("one_moved", "what if S1 is down for two weeks?");
  const model = await resolveModelContext(h.ctx, h.ctx.draft!.utterance);
  assertEquals(String(model.card?.id), OLDER);
  assertEquals(model.drift, ["policy"], "the owner decision stands: a model the project moved from is drift");
  const d = decideRun(model, { mode: null, extendHorizon: false });
  assertEquals(d.kind, "stop");
  const message = d.kind === "stop" ? d.message : "";
  assertEquals(d.kind === "stop" && d.code, "needs_choice", "the chat asks; it never picks a mode");
  assertStringIncludes(message, `the project's policies no longer match the ones "2026Q3 · Q3 baseline" was validated with`);
  assert(!message.includes("newer policy"), `no claim that anybody saved a newer policy: ${message}`);
  assertStringIncludes(message, "run as validated");
  assertStringIncludes(message, "run as exploratory");

  const explore = decideRun(model, { mode: "exploratory", extendHorizon: false, explicit: true });
  assertEquals(explore, {
    kind: "explore",
    why: `the project's policies no longer match the ones "2026Q3 · Q3 baseline" was validated with`,
  });
});

Deno.test("one model whose policy hash moved: the model skill says STALE in the same true words", async () => {
  const h = await harness("one_moved", "why does my model say stale?");
  const r = await skillTurn(h, "why does my model say stale?");
  assertEquals([r.skill, r.outcome], ["model", "stale"]);
  assertStringIncludes(r.reply, "It is **stale**: the project's policies no longer match the ones it was validated with.");
  assert(!r.reply.includes("newer policy"), r.reply);
});
