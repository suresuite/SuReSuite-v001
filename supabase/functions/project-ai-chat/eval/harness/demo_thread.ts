// The four questions of the demo as one thread (ai-agents.md section 38).
//
// The project is a LOCAL COPY of the demo project: its data
// (scripts/control_tower_project/dataset.json) and the runs the real engine
// made of it (video/pi/four/runs.json, written by runs.py beside it). The
// answers come from the chat's own skills over the stub database; this file
// words nothing. `deno run -A eval/harness/demo_thread.ts` from eval/ writes
// the thread the Replay page shows; demo_thread_test.ts fails when they differ.
//
// Two rows here are the local copy's own and are not a platform record: the
// saved policy version, and the model row ("Demo project, local copy"), whose
// evidence is the real baseline run below. Nobody signed it off, and the
// README beside the thread says so.

import "../../agentTurn.ts";
import { makeRequestBudget } from "../../budgets.ts";
import { matchSkill } from "../../skills/index.ts";
import { runSkillTurn } from "../../skills/runner.ts";
import type { ToolContext } from "../../tools.ts";
import { makeAgentRpcs, makeStubDb, type Row, type RpcHandler } from "./stub_db.ts";

const REPO = new URL("../../../../../", import.meta.url);
export const FOUR = new URL("docs/research/aamas-2027-demo/video/pi/four/", REPO);
const P = "11111111-1111-4111-8111-111111111111";
const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MODEL = id("30de1000", 1), VERSION = id("90110000", 1), DATA = id("da7a0000", 1), STRESS = id("57e55000", 1);
const DAY = Date.UTC(2026, 11, 25);

export const QUESTIONS = [
  "Describe my supply chain network.",
  "What if Kestrel is disrupted for 16 weeks from week 30, and what should we do?",
  "Why did procurement order from Orrin?",
  "I have \u20ac5,000 for resilience. Where should I invest?",
];

export interface ThreadMessage { id: string; role: "user" | "assistant"; content: string; createdAt: number; parts?: unknown[] }
export interface ThreadAnswer { skill: string; outcome: string; proposed: boolean }

/** runs.json, as runs.py writes it. */
interface Made {
  code_version: string;
  runs: Array<{
    label: string; rep_count_done: number; aggregate_kpis: Row; replications: Array<{ rep_index: number; kpis: Row }>; decision_trace: Row | null;
    scenario: Row & { recovery_overrides: Row; warmup_days: number; horizon_days: number };
  }>;
  stress: { scenario: Row; summary: Row; results: Array<{ entity_type: string; entity_id: string; metrics: Row }> };
}
const read = async (url: URL) => JSON.parse(await Deno.readTextFile(url));

/** The run ids of the thread, by the label runs.py gave the run. */
export const RUN: Record<string, string> = Object.fromEntries(
  ["baseline", "no_recovery", "Full Resilience Response", "Expedite Shipments", "Activate Backup Supplier", "Capacity Surge", "agents"]
    .map((label, i) => [label, id(["ba5e0000", "d15a0000", "f0110000", "e8bed000", "bac40000", "ca9a0000", "a6e47000"][i], 1)]),
);

export async function demoProject(): Promise<{ tables: Record<string, Row[]>; rpcs: Record<string, RpcHandler> }> {
  const data: Record<string, Row[]> = await read(new URL("scripts/control_tower_project/dataset.json", REPO));
  const made: Made = await read(new URL("runs.json", FOUR));
  const own = (rows: Row[]) => rows.map((r) => ({ project_id: P, ...r }));
  const t: Record<string, Row[]> = {
    projects: [{ id: P, name: "Demo project, local copy" }],
    suppliers: own(data.suppliers), materials: own(data.materials), products: own(data.products), customers: own(data.customers),
    inbound_logistics: own(data.inbound), outbound_logistics: own(data.outbound), bom_single_level: own(data.bom), bom_multi_level: [],
    policy_defaults: [], policy_overrides: [], proposals: [], analysis_runs: [], analysis_results: [],
  };
  const node = (rows: Row[], key: string, echelon: string, bom_depth: number | null) =>
    rows.map((r) => ({ project_id: P, node_id: r[key], echelon, node_type: echelon, bom_depth }));
  t.node_list = [
    ...node(t.suppliers, "supplier_id", "supplier", null), ...node(t.materials, "material_id", "material", 1),
    ...node(t.products, "product_id", "product", 0), ...node(t.customers, "customer_id", "customer", null),
  ];
  const lane = (data_source: string, rows: Row[], from: string, to: string) =>
    rows.map((r) => ({ project_id: P, data_source, from_location: r[from], to_location: r[to] }));
  t.supply_chain_data = [
    ...lane("inbound", t.inbound_logistics, "supplier_id", "material_id"), ...lane("bom", t.bom_single_level, "material_id", "product_id"),
    ...lane("outbound", t.outbound_logistics, "product_id", "customer_id"),
  ].map((r, i) => ({ id: i + 1, ...r }));

  const stamp = { policy_version_id: VERSION, policy_hash: "policy", dataset_version_id: DATA, graph_hash: "data" };
  t.policy_versions = [{ id: VERSION, project_id: P, label: "Demo policy", policy_hash: "policy", snapshot: {}, created_at: DAY }];
  t.dataset_versions = [{ id: DATA, project_id: P, graph_hash: "data", created_at: DAY }];
  for (const table of ["scenarios", "simulation_runs", "run_replications", "recovery_playbooks"]) t[table] = [];
  const traces: Record<string, unknown> = {};
  for (const [i, r] of made.runs.entries()) {
    const run = RUN[r.label], scenario = id("5ce00000", i + 1), agents = r.label === "agents";
    const { inspection: _i, ...row } = r.scenario;
    if (row.recovery_overrides.recovery_target_days) {
      t.recovery_playbooks.push({ id: id("91a7b000", i), project_id: null, is_system: true, name: r.label, config: row.recovery_overrides });
    }
    t.scenarios.push({ ...row, id: scenario, project_id: P, name: agents ? "Kestrel disrupted, planning agents" : r.label, created_at: DAY + i });
    t.simulation_runs.push({
      ...stamp, id: run, project_id: P, scenario_id: scenario, scenario_hash: `scenario-${i}`, status: "done", seed: row.seed,
      disruption_schedule: row.disruption_schedule, rep_count_target: row.replications, rep_count_done: r.rep_count_done, code_version: made.code_version,
      // The study follows the local model; the one-replication run follows none.
      model_validation_id: agents ? null : MODEL, exploratory: agents, aggregate_kpis: r.aggregate_kpis, created_at: DAY + 100 + i, ended_at: "2026-12-25T00:00:00Z",
    });
    for (const x of r.replications) t.run_replications.push({ run_id: run, rep_index: x.rep_index, status: "done", kpis: x.kpis });
    if (r.decision_trace) traces[run] = { run_id: run, expired: false, ...r.decision_trace };
  }
  const base = made.runs[0].scenario;
  t.model_validations = [{
    ...stamp, id: MODEL, project_id: P, name: "Demo project, local copy", scenario_hash: "scenario-0", adopted_warmup_days: base.warmup_days,
    recommended_replications: base.replications, verdict: "validated", basis: "statistical", evidence_run_id: RUN.baseline, status: "active",
    superseded_by: null, validated_at: DAY, created_at: DAY, validation_tests: [], findings_snapshot: [],
    protocol: { replications: base.replications, root_seed: base.seed, crn: true, warmup_week: base.warmup_days / 7, horizon_weeks: base.horizon_days / 7, stopping_rule: "fixed_horizon" },
  }];

  const rpcs = makeAgentRpcs(t, { graphHash: "data" });
  rpcs.current_policy_hash = () => "policy";
  rpcs.run_decision_trace = (a) => traces[String(a.p_run_id)] ?? { weeks: [], record_count: 0 };
  // get_nexus_stress_results (migration 20261021000001), over the battery of runs.json.
  const kind = (k: string) => made.stress.results.filter((r) => r.entity_type === k).map((r) => ({ id: r.entity_id, ...r.metrics } as Row)).sort((a, b) => Number(a.rank) - Number(b.rank));
  rpcs.get_nexus_stress_results = () => ({
    run_id: STRESS, finished_at: "2026-12-25T00:00:00Z", code_version: made.code_version, scenario: made.stress.scenario, summary: made.stress.summary,
    baseline: { model_validation_id: MODEL, model_name: "Demo project, local copy", model_code: null },
    data_is_current: true, model_is_active: true, materials: kind("material"), suppliers: kind("supplier"),
  });
  return { tables: t, rpcs };
}

/** Ask the four questions, each with the thread before it as its history. */
export async function demoThread(): Promise<{ messages: ThreadMessage[]; answers: ThreadAnswer[] }> {
  const { tables, rpcs } = await demoProject();
  const messages: ThreadMessage[] = [], answers: ThreadAnswer[] = [];
  const say = (role: ThreadMessage["role"], content: string, parts?: unknown[]) =>
    messages.push({ id: `m${messages.length}`, role, content, createdAt: DAY + messages.length * 1000, ...(parts?.length ? { parts } : {}) });
  for (const utterance of QUESTIONS) {
    const history = messages.map(({ role, content }) => ({ role, content }));
    const hit = matchSkill({ utterance, history });
    if (!hit) throw new Error(`no skill claims "${utterance}"`);
    const ctx: ToolContext = {
      projectId: P, userId: "22222222-2222-4222-8222-222222222222", supabase: makeStubDb(tables, rpcs) as unknown as ToolContext["supabase"],
      draft: { userEmail: "user@example.com", threadId: null, modelCode: "none", providerCode: "none", canProposals: true, utterance },
    };
    const turn = await runSkillTurn({
      skill: hit.skill, match: hit.match, input: hit.input, opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
      ctx, modelId: "none", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: P,
    });
    say("user", utterance);
    say("assistant", turn.reply, turn.result.parts);
    answers.push({ skill: hit.skill.id, outcome: turn.result.outcome, proposed: turn.result.proposal != null });
  }
  return { messages, answers };
}

if (import.meta.main) {
  const { messages, answers } = await demoThread();
  await Deno.writeTextFile(new URL("thread.json", FOUR), JSON.stringify(messages, null, 1) + "\n");
  for (const [i, a] of answers.entries()) console.log(`${i + 1} ${a.skill} ${a.outcome}\n${messages[2 * i + 1].content}\n`);
}
