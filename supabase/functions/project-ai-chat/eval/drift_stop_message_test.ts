// The drift stop, made exact (owner decision 2026-12-04, ai-agents.md §27.8
// decision 3, §30).
//
// The owner kept the rule: when the project moved since its Validated Model
// was validated, the chat STOPS AND ASKS. What the owner asked for is the question
// itself: one deterministic message that names the model and the DATE it was
// validated, says WHAT changed (the policies, the simulation's inputs, or
// both) and, for the policies, WHEN — the policy version saved after the
// validation, by its label and date, and whether that version is the
// project's current policies — says the data did NOT change when it did not,
// lists the same three choices, and asks nothing about replications.
//
// On the demo project (§15 run 47405156654) the drift is policy-only: one
// model validated 2026-11-12, one policy version saved 2026-11-16, inputs
// unchanged. The message the owner read said none of that.
//
// Deterministic: the real resolver (`resolveModelContext`) and decision
// (`decideRun`) over a stub project whose timestamps are what the database
// returns (ISO strings), with the RPCs counted — the policy versions are read
// at most once, and only when the policies drifted.

import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "./harness/stub_db.ts";
import { executeTool, type ToolContext } from "../tools.ts";
import "../agentTurn.ts";
import { decideRun, resolveModelContext } from "../modelContext.ts";
import { matchSkill } from "../skills/index.ts";
import { runSkillTurn } from "../skills/runner.ts";
import { makeRequestBudget } from "../budgets.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const MODEL = "88888888-8888-4888-8888-888888888801";

/** The model's own hashes. */
const PH_MODEL = "ph-model";
const SIM_MODEL = "sim-model";
/** The version saved after the validation. */
const PH_NEW = "ph-after-the-review";

interface Project {
  /** The live policy hash (`current_policy_hash`). */
  policy: string;
  /** The live simulation-scope hash (`current_level_hash(…, 'simulation')`). */
  simulation: string;
  /** The live composite (`current_graph_hash`); the model's own when absent. */
  graph?: string;
  versions?: Row[];
  /** `list_policy_versions` throws. */
  versionsFail?: boolean;
  card?: Partial<Row>;
}

const V_BASELINE: Row = {
  id: "44444444-4444-4444-8444-444444444401",
  label: "baseline",
  author_name: "Ana",
  policy_hash: PH_MODEL,
  created_at: "2026-11-01T09:00:00+00:00",
};
const V_AFTER: Row = {
  id: "44444444-4444-4444-8444-444444444402",
  label: "after the review",
  author_name: "Ben",
  policy_hash: PH_NEW,
  created_at: "2026-11-16T23:54:00+00:00",
  version_no: 2,
  version_code: "20261116",
};

function project(p: Project) {
  const calls: string[] = [];
  const card: Row = {
    id: MODEL,
    project_id: PROJECT,
    name: "Q4 baseline",
    status: "active",
    verdict: "validated",
    policy_version_id: V_BASELINE.id,
    policy_hash: PH_MODEL,
    graph_hash: "graph-model",
    hash_simulation: SIM_MODEL,
    dataset_version_id: "77777777-7777-4777-8777-777777777701",
    evidence_run_id: null,
    validated_at: "2026-11-12T15:16:00+00:00",
    ...(p.card ?? {}),
  };
  const tables: Record<string, Row[]> = { model_validations: [card], simulation_runs: [], scenarios: [] };
  const count = <T>(name: string, fn: (args: Record<string, unknown>) => T) => (args: Record<string, unknown>) => {
    calls.push(name);
    return fn(args);
  };
  const db = makeStubDb(tables, {
    list_model_validations: count("list_model_validations", () => [card]),
    current_policy_hash: count("current_policy_hash", () => p.policy),
    current_graph_hash: count("current_graph_hash", () => p.graph ?? "graph-model"),
    current_level_hash: count("current_level_hash", () => p.simulation),
    list_policy_versions: count("list_policy_versions", (args) => {
      if (p.versionsFail) throw new Error("permission denied for function list_policy_versions");
      assertEquals(args.p_project_id, PROJECT, "the project's own versions");
      // The RPC's own order: newest first.
      return [...(p.versions ?? [V_BASELINE, V_AFTER])].sort((a, b) =>
        String(b.created_at).localeCompare(String(a.created_at))
      );
    }),
  });
  const ctx = { projectId: PROJECT, userId: "u", supabase: db as unknown as ToolContext["supabase"] } as ToolContext;
  return { ctx, calls };
}

/** The stop the user reads for this project, with nothing chosen. */
async function stopFor(p: Project): Promise<{ message: string; calls: string[] }> {
  const { ctx, calls } = project(p);
  const model = await resolveModelContext(ctx, "what if S1 is down for two weeks?");
  const d = decideRun(model, { mode: null, extendHorizon: false });
  assertEquals(d.kind, "stop", `the rule stops this ask: ${JSON.stringify(d)}`);
  assertEquals(d.kind === "stop" && d.code, "needs_choice", "the chat asks; it never picks a mode");
  return { message: d.kind === "stop" ? d.message : "", calls };
}

const CHOICES =
  `- "run as validated" — the model's own data and policies (a validated result about the validated setup)\n` +
  `- "run as exploratory" — the project's current data and policies (labelled exploratory, not a validated result)\n` +
  `- or re-validate first: Policies → Run & Validate (or ask me "what does it take to validate my model?").`;

/** No replication question, and no number but the model's own (its name) or a date. */
function assertNoInventedNumber(text: string): void {
  assert(!/replicat|\breps?\b/i.test(text), `the stop asks nothing about replications: ${text}`);
  // A date with its UTC time, and a version as the page names it ("Policy 20261116", "Policy v2").
  const left = text
    .replace(/\b\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2} UTC)?/g, "")
    .replace(/\bPolicy (?:\d{8}(?:-\d+)?|v\d+)\b/g, "")
    .replaceAll(`"Q4 baseline"`, "");
  assert(!/\d/.test(left), `the stop states no number but a date or the model's name: ${left}`);
}

const policyVersionReads = (calls: string[]) => calls.filter((c) => c === "list_policy_versions").length;

// ─── policy-only drift: the demo project ────────────────────────────────────

Deno.test(
  "policy-only drift, the version saved since IS the current policies: the model, its date, the version's label and date, the data did not change — word for word",
  async () => {
    const { message, calls } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL });
    assertEquals(
      message,
      `Before I set this up: the project's policies no longer match the ones "Q4 baseline" was validated with. ` +
        `It was validated on 2026-11-12 15:16 UTC. ` +
        `Since then, Policy 20261116 "after the review" was saved on 2026-11-16 23:54 UTC by Ben, and that version is the project's current policies. ` +
        `The data did not change: the simulation's inputs are the ones it was validated on. ` +
        `How do you want to run it?\n` + CHOICES,
    );
    assertNoInventedNumber(message);
    assertEquals(policyVersionReads(calls), 1, "one extra read, for the policy versions");
  },
);

Deno.test(
  "policy-only drift, the live policies were edited after the version saved since: says so, and names the version",
  async () => {
    const { message } = await stopFor({ policy: "ph-edited-after-the-review", simulation: SIM_MODEL });
    assertStringIncludes(message, `"Q4 baseline"`);
    assertStringIncludes(message, "It was validated on 2026-11-12 15:16 UTC.");
    assertStringIncludes(
      message,
      `Since then, Policy 20261116 "after the review" was saved on 2026-11-16 23:54 UTC by Ben, and the live policies were edited after it, so they are not that version either.`,
    );
    assert(!message.includes("that version is the project's current policies"), message);
    assertStringIncludes(message, "The data did not change");
    assertNoInventedNumber(message);
  },
);

Deno.test(
  "policy-only drift with NO version saved since (the WP 13.4 re-hash case): the current policies differ from the validated ones, and no version is invented",
  async () => {
    const { message, calls } = await stopFor({ policy: "ph-rehashed", simulation: SIM_MODEL, versions: [V_BASELINE] });
    assertStringIncludes(message, `"Q4 baseline"`);
    assertStringIncludes(message, "It was validated on 2026-11-12 15:16 UTC.");
    assertStringIncludes(message, "No policy version was saved since, but the current policies differ from the validated ones.");
    assert(!message.includes("policy version \""), `no version is named: ${message}`);
    assert(!/newer polic/i.test(message), `no claim that a newer policy exists: ${message}`);
    assertStringIncludes(message, "The data did not change: the simulation's inputs are the ones it was validated on.");
    assertStringIncludes(message, CHOICES);
    assertNoInventedNumber(message);
    assertEquals(policyVersionReads(calls), 1);
  },
);

Deno.test(
  "a version saved since with the MODEL's own content is not what changed: not named",
  async () => {
    const same: Row = { ...V_AFTER, id: "v-same", label: "saved again", policy_hash: PH_MODEL, created_at: "2026-11-20T08:00:00+00:00" };
    // The live policies are none of the saved versions, so the newest version
    // that DIFFERS from the model is the one named — never the newest of all.
    const { message } = await stopFor({ policy: "ph-edited", simulation: SIM_MODEL, versions: [V_BASELINE, V_AFTER, same] });
    assert(!message.includes("saved again"), message);
    assertStringIncludes(
      message,
      `Policy 20261116 "after the review" was saved on 2026-11-16 23:54 UTC by Ben, and the live policies were edited after it, so they are not that version either.`,
    );
  },
);

Deno.test(
  "two versions saved since, the OLDER one is the current policies (restored): that one is named as the current policies",
  async () => {
    const later: Row = { ...V_AFTER, id: "v-later", label: "tried and dropped", policy_hash: "ph-dropped", created_at: "2026-11-20T08:00:00+00:00", version_no: 3, version_code: "20261120" };
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, versions: [V_BASELINE, V_AFTER, later] });
    assertStringIncludes(message, `Policy 20261116 "after the review" was saved on 2026-11-16 23:54 UTC by Ben, and that version is the project's current policies.`);
  },
);

Deno.test(
  "an unlabelled version, no author: named by its code as the Policies page names it, nothing invented",
  async () => {
    const unnamed: Row = { ...V_AFTER, label: null, author_name: null };
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, versions: [V_BASELINE, unnamed] });
    assertStringIncludes(message, "Since then, Policy 20261116 was saved on 2026-11-16 23:54 UTC, and that version is the project's current policies.");
    assert(!message.includes(" by "), message);
  },
);

Deno.test(
  "a version read before it carried a code is named by its number, as the page does (\"Policy v2\")",
  async () => {
    const uncoded: Row = { ...V_AFTER, version_code: null };
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, versions: [V_BASELINE, uncoded] });
    assertStringIncludes(message, `Since then, Policy v2 "after the review" was saved on 2026-11-16 23:54 UTC by Ben,`);
  },
);

Deno.test(
  "a version with no code, no number and no label: an unnamed policy version, nothing invented",
  async () => {
    const bare: Row = { ...V_AFTER, label: null, author_name: null, version_code: null, version_no: null };
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, versions: [V_BASELINE, bare] });
    assertStringIncludes(message, "Since then, an unnamed policy version was saved on 2026-11-16 23:54 UTC, and that version is the project's current policies.");
  },
);

Deno.test(
  "the third choice says where to re-validate once, not twice",
  async () => {
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL });
    assertEquals(message.match(/re-validate|Validate your baseline/gi)?.length, 1, message);
  },
);

Deno.test(
  "the versions cannot be read: the stop still stands, says what moved and when the model was validated, and claims nothing about versions",
  async () => {
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, versionsFail: true });
    assertStringIncludes(message, `the project's policies no longer match the ones "Q4 baseline" was validated with.`);
    assertStringIncludes(message, "It was validated on 2026-11-12 15:16 UTC.");
    assert(!message.includes("policy version"), message);
    assert(!message.includes("No policy version was saved"), message);
    assertStringIncludes(message, CHOICES);
  },
);

Deno.test(
  "the simulation's inputs could not be read: the stop does not claim the data did not change",
  async () => {
    const { message } = await stopFor({ policy: PH_NEW, simulation: "unknown" });
    assert(!/data did not change/i.test(message), message);
    assertStringIncludes(message, `Policy 20261116 "after the review"`);
  },
);

Deno.test(
  "a version saved BEFORE the validation (the same day) is never 'saved since', even when it is the current policies",
  async () => {
    // The live policies were put back to a version older than the model: no
    // version was saved after it, so none is named as saved since.
    const before: Row = { ...V_AFTER, id: "v-before", label: "morning draft", policy_hash: "ph-morning", created_at: "2026-11-12T09:00:00+00:00" };
    const { message } = await stopFor({ policy: "ph-morning", simulation: SIM_MODEL, versions: [V_BASELINE, before] });
    assert(!message.includes("morning draft"), `a version older than the model is not what was saved since: ${message}`);
    assertStringIncludes(message, "No policy version was saved since, but the current policies differ from the validated ones.");
  },
);

Deno.test(
  "two versions saved since, neither is the current policies: the NEWEST is named",
  async () => {
    const later: Row = { ...V_AFTER, id: "v-later", label: "tried and dropped", author_name: "Cy", policy_hash: "ph-dropped", created_at: "2026-11-20T08:00:00+00:00", version_no: 3, version_code: "20261120" };
    const { message } = await stopFor({ policy: "ph-edited", simulation: SIM_MODEL, versions: [V_BASELINE, V_AFTER, later] });
    assertStringIncludes(
      message,
      `Since then, Policy 20261120 "tried and dropped" was saved on 2026-11-20 08:00 UTC by Cy, and the live policies were edited after it, so they are not that version either.`,
    );
    assert(!message.includes("after the review"), message);
  },
);

Deno.test(
  "the simulation's inputs match but the composite moved (a deep-tier change the simulation does not read): never 'the data did not change'",
  async () => {
    // The page reads this as "the deep tier changed — not read by the
    // simulation" (useModelValidation.deriveCredibility's note), so the chat
    // may say the INPUTS did not change, and not that the data did not.
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, graph: "graph-deep-tier-moved" });
    assert(!/data did not change/i.test(message), message);
    assertStringIncludes(message, "The simulation's inputs did not change: they are the ones it was validated on.");
    assertStringIncludes(message, `Policy 20261116 "after the review"`);
    assertNoInventedNumber(message);
  },
);

Deno.test(
  "the composite could not be read: the inputs did not change, and nothing is claimed about the rest of the data",
  async () => {
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, graph: "unknown" });
    assert(!/data did not change/i.test(message), message);
    assertStringIncludes(message, "The simulation's inputs did not change: they are the ones it was validated on.");
  },
);

// ─── data-only drift ────────────────────────────────────────────────────────

Deno.test(
  "data-only drift with the live policies unknown: never 'the policies did not change', and no version read",
  async () => {
    const { message, calls } = await stopFor({ policy: "unknown", simulation: "sim-moved" });
    assertStringIncludes(message, `the simulation's inputs changed since "Q4 baseline" was validated.`);
    assert(!/polic\w* did not change/i.test(message), message);
    assertEquals(policyVersionReads(calls), 0);
  },
);

Deno.test(
  "data-only drift: the inputs changed, the policies did not, no version is read or named",
  async () => {
    const { message, calls } = await stopFor({ policy: PH_MODEL, simulation: "sim-moved" });
    assertEquals(
      message,
      `Before I set this up: the simulation's inputs changed since "Q4 baseline" was validated. ` +
        `It was validated on 2026-11-12 15:16 UTC. ` +
        `The policies did not change: they are the ones it was validated with. ` +
        `How do you want to run it?\n` + CHOICES,
    );
    assert(!/data did not change/i.test(message), message);
    assertEquals(policyVersionReads(calls), 0, "no policy drift, no extra read");
    assertNoInventedNumber(message);
  },
);

// ─── both ───────────────────────────────────────────────────────────────────

Deno.test(
  "policies AND inputs moved: both said, the version named, never 'the data did not change'",
  async () => {
    const { message, calls } = await stopFor({ policy: PH_NEW, simulation: "sim-moved" });
    assertEquals(
      message,
      `Before I set this up: the simulation's inputs changed since "Q4 baseline" was validated, and the project's policies no longer match the ones it was validated with. ` +
        `It was validated on 2026-11-12 15:16 UTC. ` +
        `Since then, Policy 20261116 "after the review" was saved on 2026-11-16 23:54 UTC by Ben, and that version is the project's current policies. ` +
        `How do you want to run it?\n` + CHOICES,
    );
    assert(!/did not change/i.test(message), message);
    assertEquals(policyVersionReads(calls), 1);
    assertNoInventedNumber(message);
  },
);

// ─── no drift: nothing to ask, nothing extra read ───────────────────────────

Deno.test(
  "no drift: the model is followed and the policy versions are never read",
  async () => {
    const { ctx, calls } = project({ policy: PH_MODEL, simulation: SIM_MODEL });
    const model = await resolveModelContext(ctx, "what if S1 is down for two weeks?");
    assertEquals(decideRun(model, { mode: null, extendHorizon: false }), { kind: "follow", note: null });
    assertEquals(policyVersionReads(calls), 0);
  },
);

Deno.test(
  "a model with no validation date: no date is invented, and no version is claimed to be saved after it",
  async () => {
    const { message } = await stopFor({ policy: PH_NEW, simulation: SIM_MODEL, card: { validated_at: null } });
    assert(!message.includes("It was validated on"), message);
    assert(!message.includes("after the review"), `with no validation date nothing is known to be saved after it: ${message}`);
    assertStringIncludes(message, `the project's policies no longer match the ones "Q4 baseline" was validated with.`);
  },
);

// ─── one message, both paths: the what-if skill and the LLM's draft tool ───

/** The ed-01 stub project in the demo's shape: the model validated 2026-11-12
 * on its policy version, one version saved 2026-11-16 that IS the current
 * policies, the inputs unchanged. */
async function demoShape(utterance: string) {
  const f = JSON.parse(
    await Deno.readTextFile(new URL("./fixtures/experiment-designer/ed-01-simple-run.json", import.meta.url)),
  );
  const tables = structuredClone(f.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const card = tables.model_validations[0];
  Object.assign(card, { name: "Q4 baseline", validated_at: "2026-11-12T15:16:00+00:00" });
  tables.policy_versions[0].created_at = "2026-11-01T09:00:00+00:00";
  const { data: live } = await db.rpc("current_policy_hash", { p_project_id: PROJECT });
  tables.policy_versions.push({
    ...structuredClone(tables.policy_versions[0]),
    id: "44444444-4444-4444-8444-444444444402",
    label: "after the review",
    policy_hash: String(live),
    created_at: "2026-11-16T23:54:00+00:00",
  });
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: "22222222-2222-4222-8222-222222222222",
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
  return { ctx, db };
}

/** What the demo's stop must say, whichever path shows it. */
function assertDemoStop(text: string): void {
  assertStringIncludes(text, `"Q4 baseline"`, "the model is named");
  assertStringIncludes(text, "It was validated on 2026-11-12 15:16 UTC.", "and the date it was validated");
  assertStringIncludes(
    text,
    `Since then, policy version "after the review" was saved on 2026-11-16 23:54 UTC, and that version is the project's current policies.`,
    "what changed, and when",
  );
  assertStringIncludes(text, "The data did not change", "the data did not change");
  assertStringIncludes(text, CHOICES, "the three choices, as before");
  assertNoInventedNumber(text);
}

function withDesigner(fn: () => Promise<void>): () => Promise<void> {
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

const WHAT_IF = "what if S1 is down for two weeks?";

Deno.test(
  "the what-if skill shows the exact stop: the rule's message, word for word, with the model's date and the version saved since",
  withDesigner(async () => {
    const { ctx } = await demoShape(WHAT_IF);
    const model = await resolveModelContext(ctx, WHAT_IF);
    const rule = decideRun(model, { mode: null, extendHorizon: false });
    assertEquals(rule.kind, "stop");
    const input = { utterance: WHAT_IF, history: [] };
    const hit = matchSkill(input);
    assert(hit, `no skill claims "${WHAT_IF}"`);
    assertEquals(hit.skill.id, "whatif");
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input,
      opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "gpt-5", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
    });
    assertEquals(turn.result.outcome, "needs_choice");
    assertEquals(turn.reply, rule.kind === "stop" ? rule.message : "", "the skill shows the rule's stop, word for word");
    assertDemoStop(turn.reply);
  }),
);

Deno.test(
  "the LLM's draft tool hands the user the same stop: meta.reply is the rule's message, word for word",
  withDesigner(async () => {
    const { ctx, db } = await demoShape(WHAT_IF);
    const model = await resolveModelContext(ctx, WHAT_IF);
    const rule = decideRun(model, { mode: null, extendHorizon: false });
    const env = await executeTool("draft_experiment_spec", {
      scenario_id: "55555555-5555-4555-8555-555555555501",
      policy_version_id: "44444444-4444-4444-8444-444444444401",
      replications: 5,
      title: "S1 down for two weeks",
    }, ctx);
    assertEquals(env.meta.note, "needs_choice");
    assertEquals(db.tables.proposals.length, 0, "no card");
    const reply = (env.meta as Record<string, unknown>).reply;
    assertEquals(reply, rule.kind === "stop" ? rule.message : "", "the user reads the rule's stop, word for word");
    assertDemoStop(String(reply));
  }),
);
