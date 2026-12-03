// The stub project of the Phase D decision suites (ai-agents.md section 30.5).
//
// The cl-01 project made a VALIDATED one (model_fixture.ts): supplier S1
// "Acme"; the model "Q4 baseline" whose protocol states 3 replications; its
// baseline run (fill rate 0.96 / 0.97 / 0.98); and the scenario "6-week
// outage of S1" - S1 down from week 4 for 6 weeks - with a finished run that
// followed the model (0.86 / 0.87 / 0.88). That outage, with no recovery, is
// the REFERENCE arm of every study here; the strategy arms are seeded per
// test. Shared by decide_skill_test.ts and brief_golden_test.ts so the
// golden briefs the UI renders come from the same rows the skill is tested on.

import { makeAgentRpcs, makeStubDb, type Row } from "./stub_db.ts";
import type { ToolContext } from "../../tools.ts";
import "../../agentTurn.ts"; // registers the handlers, as index.ts does
import { matchSkill } from "../../skills/index.ts";
import { runSkillTurn } from "../../skills/runner.ts";
import { makeRequestBudget } from "../../budgets.ts";
import { validatedProject } from "./model_fixture.ts";

export const PROJECT = "11111111-1111-4111-8111-111111111111";
export const USER = "22222222-2222-4222-8222-222222222222";
export const THREAD = "33333333-3333-4333-8333-333333333333";
export const PB_EXP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
export const PB_BAK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";

export const EXPEDITE = { responses: ["expedite"], recovery_target_days: 10, cost_cap: 50000 };
export const BACKUP = { responses: ["backup_supplier"], recovery_target_days: 14, cost_cap: 20000 };

export const PLAYBOOKS: Row[] = [
  { id: PB_EXP, project_id: PROJECT, is_system: false, name: "Expedite Shipments", config: EXPEDITE },
  { id: PB_BAK, project_id: PROJECT, is_system: false, name: "Activate Backup Supplier", config: BACKUP },
  { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03", project_id: null, is_system: true, name: "Baseline (no recovery)", config: {} },
];

/** The outage every study here is about, as a user words it. */
export const OUTAGE = "S1 is down for 6 weeks from week 4";
/** The owner's sentence, on that outage (section 30.5 DF-01). */
export const DECIDE_ASK = `what happens to fill rate if ${OUTAGE}, and what should we do?`;

export const DESIGNER = { AGENT_ENABLED_IDS: "experiment-designer", AGENT_EXPERIMENT_TYPES: "single,comparison", CLOSED_LOOP_ENABLED: "true" };

export function withEnv<T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  for (const [k, v] of Object.entries(env)) Deno.env.set(k, v);
  return fn().finally(() => {
    for (const k of Object.keys(env)) Deno.env.delete(k);
  });
}

export type Tables = Record<string, Row[]>;

export async function decisionHarness(opts?: { patch?: (t: Tables) => void; graphHash?: string }) {
  const f = JSON.parse(await Deno.readTextFile(new URL("../fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
  const tables = structuredClone(f.project_snapshot) as Tables;
  tables.proposals ??= [];
  tables.recovery_playbooks = structuredClone(PLAYBOOKS);
  tables.chat_plans ??= [];
  validatedProject(tables);
  opts?.patch?.(tables);
  const rpcs = makeAgentRpcs(tables, { graphHash: opts?.graphHash ?? "graph-hash-1" });
  rpcs.current_policy_hash = () => "ph-run";
  const db = makeStubDb(tables, rpcs);
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: THREAD,
      modelCode: "gpt-5",
      providerCode: "openai",
      canProposals: true,
      utterance: "",
      agentId: "experiment-designer",
    },
  };
  return { ctx, tables, db };
}

export type Harness = Awaited<ReturnType<typeof decisionHarness>>;

export const scenarioId = (id: string) => `55555555-5555-4555-8555-5555555555${id}`;
export const runId = (id: string) => `99999999-9999-4999-8999-9999999999${id}`;

/**
 * Seed one arm of the study on the fixture's outage: a scenario with the
 * given recovery overrides and a run on it. `reps` is one KPI object per
 * replication (CRN replications 1..n); a bare number is a fill rate. The
 * run's aggregate is the plain mean of each KPI, as the worker writes it.
 */
export function seedArm(
  t: Tables,
  id: string,
  overrides: Record<string, unknown>,
  reps: Array<number | Record<string, number>>,
  o: { status?: "done" | "failed" | "running"; error?: string } = {},
): void {
  const rows = reps.map((r) => (typeof r === "number" ? { fill_rate: r } : r));
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const aggregate = Object.fromEntries(keys.map((k) => {
    const xs = rows.map((r) => r[k]).filter((v) => Number.isFinite(v));
    return [k, xs.reduce((a, b) => a + b, 0) / xs.length];
  }));
  const status = o.status ?? "done";
  t.scenarios.push({ ...structuredClone(t.scenarios[0]), id: scenarioId(id), name: `arm ${id}`, recovery_overrides: overrides, created_at: 21 });
  t.simulation_runs.push({
    ...structuredClone(t.simulation_runs[0]),
    id: runId(id),
    scenario_id: scenarioId(id),
    scenario_hash: `scen-${scenarioId(id)}`,
    status,
    rep_count_done: status === "done" ? rows.length : 0,
    rep_count_target: rows.length,
    aggregate_kpis: status === "done" ? aggregate : {},
    ...(o.error ? { error_message: o.error } : {}),
    created_at: 101,
  });
  if (status === "done") rows.forEach((kpis, i) => t.run_replications.push({ run_id: runId(id), rep_index: i + 1, status: "done", kpis }));
}

/** Per-replication values `d` away from the reference run's (0.86/0.87/0.88). */
export const REFERENCE_FILLS = [0.86, 0.87, 0.88];
export const fills = (...d: number[]): number[] => d.map((x, i) => Math.round((REFERENCE_FILLS[i] + x) * 1e6) / 1e6);

export interface AskOptions {
  history?: Array<{ role: string; content: string }>;
  canDraft?: boolean;
  personaId?: string | null;
  enabledAgents?: string[];
  resuming?: boolean;
}

/** One skill turn on the real handlers, exactly as index.ts runs it. */
export async function ask(h: Harness, utterance: string, o: AskOptions = {}) {
  const input = { utterance, history: o.history ?? [] };
  const hit = matchSkill(input);
  if (!hit) throw new Error(`no skill claimed: ${utterance}`);
  h.ctx.draft!.utterance = hit.input.utterance;
  const canDraft = o.canDraft ?? true;
  const turn = await runSkillTurn({
    skill: hit.skill,
    match: hit.match,
    input: hit.input,
    opts: {
      canDraft,
      draftBlockedReason: canDraft ? undefined : "this thread is in Ask mode",
      enabledAgents: o.enabledAgents ?? ["experiment-designer", "data-steward", "vv-analyst"],
      personaId: o.personaId ?? null,
    },
    ctx: h.ctx,
    modelId: "gpt-5",
    personaId: o.personaId ?? null,
    budget: makeRequestBudget(),
    verifierOn: false,
    projectId: PROJECT,
    resuming: o.resuming,
  });
  return { skill: hit.skill.id, turn };
}
