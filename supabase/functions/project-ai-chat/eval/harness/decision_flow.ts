// Suite DF driver (ai-agents.md section 30.5): ONE decision question taken
// through the whole chain on the real handlers.
//
//   the skill turn   matchSkill, then runSkillTurn with the drafting right
//                    derived the way the chat function derives it (router
//                    flag, the Designer grant, the thread's mode)
//   the filed card   the proposals row draft_experiment_spec wrote
//   the approval     the quota check, then agent-apply's own apply path over
//                    the stub: one scenario and one run row per arm
//   the worker       each arm's per-replication KPI rows from the fixture
//                    written on its run row, or a failed status
//   the resume       runResumePreStep, then the plan's skill re-run on its
//                    stored question, and the plan closed
//
// WHY A DRIVER AND NOT THE HANDLER. The chat function's entry file starts a
// server when it is imported, so no test can execute it (section 30.1 T2;
// suite H owns that). Three pieces of its wiring are therefore RESTATED here,
// each marked "mirror": how a skill turn gets its drafting right, how a
// resume turn runs a skill-filed plan, and what the browser does around an
// approval (src/hooks/useProposals.tsx). `mirrorParity` reads the two source
// files and fails when a restated line is no longer in them, so a change to
// the wiring is seen here instead of leaving this driver testing a product
// nobody runs.
//
// The suite is written from the specification by a tester who did not write
// the skill. A fixture names what section 30.5 says must hold; what the build
// does instead is reported, never adjusted to.

import { makeAgentRpcs, makeStubDb, type Row, type RpcHandler } from "./stub_db.ts";
import { installFetchMock, type FetchMock } from "./fetch_mock.ts";
import { BASE_RUN, BASE_SCEN, MODEL, validatedProject, VER } from "./model_fixture.ts";
import { networkProject } from "./network_fixture.ts";
import type { ToolContext } from "../../tools.ts";
import "../../agentTurn.ts"; // registers the handlers, as the chat function does
import { matchSkill, REJECTED_FALLBACK, rejectedPlanLabSteps, skillAnswersFailedRun, skillById } from "../../skills/index.ts";
import { approvedQuestion, closeSkillPlan, parseSkillNote, resumeSkillInput, runSkillTurn, waitSkillPlanOn } from "../../skills/runner.ts";
import { planPart, runResumePreStep, type PlanStep } from "../../planTools.ts";
import { makeRequestBudget } from "../../budgets.ts";
import { deploymentEnabledAgents, routerEnabled } from "../../router.ts";
import { applyModeToRoute, type ChatMode } from "../../modes.ts";
import { whatIfRouteDecision } from "../../whatIf.ts";
import { fmt, signed } from "../../skills/common.ts";
import { parseGoal } from "../../skills/vocabulary.ts";
import { applyExperimentSpec, type ExperimentSpecApplyResult } from "../../../agent-apply/experimentSpecApply.ts";
import { checkApplyQuota } from "../../../agent-apply/index.ts";
import { briefViolations, type DecisionBriefData, isDecisionBrief } from "../../../_shared/decisionBrief.ts";
import { meanOf, pairedInterval } from "./decision_oracle.ts";

export const PROJECT = "11111111-1111-4111-8111-111111111111";
export const USER = "22222222-2222-4222-8222-222222222222";
export const THREAD = "33333333-3333-4333-8333-333333333333";
export const NEW_VER = "44444444-4444-4444-8444-444444444402";
export const NEW_DATASET = "77777777-7777-4777-8777-777777777702";
const DRIFTED_GRAPH = "graph-hash-2";
export { BASE_RUN, BASE_SCEN, MODEL, VER };

/** The labels a study's fixed arms carry on the card and in the brief. */
export const BASELINE = "Baseline (no disruption)";
export const REFERENCE = "No recovery";

/** The deployment the scenarios run in: the Designer routable, comparison
 * cards on, the plan harness and the chat store on. A scenario narrows it. */
export const FLOW_ENV: Record<string, string> = {
  AGENT_ROUTER_ENABLED: "true",
  AGENT_ENABLED_IDS: "experiment-designer",
  AGENT_EXPERIMENT_TYPES: "single,comparison",
  CLOSED_LOOP_ENABLED: "true",
  CHAT_STORE_ENABLED: "true",
  PLAN_TOOL_ENABLED: "true",
  // A key, so that a provider call reaches fetch and is COUNTED instead of
  // stopping at "not configured" before the mock can see it.
  OPENAI_API_KEY: "test-key",
};

// ── the fixture ─────────────────────────────────────────────────────────────

export type RepRow = number | Record<string, number>;

export type WorkerResult =
  /** The worker finishes the arm: one KPI row per replication (1..n). */
  | { reps: RepRow[] }
  /** The worker fails the arm. */
  | { failed: true; error?: string }
  /** A finished run of this arm exists BEFORE the question is asked. */
  | { already_done: true; reps: RepRow[] };

export interface DfArm {
  label: string;
  worker_result: WorkerResult;
}

export interface DfPlaybook {
  name: string;
  /** The stated cost cap; null or absent = the playbook states none. */
  cost_cap?: number | null;
  recovery_target_days?: number;
  responses?: string[];
}

export interface DfProject {
  /** validated   the cl-01 project with a Validated Model in force
   *  no_model    no Validated Model
   *  policy_drift a newer policy version than the one the model validated
   *  data_drift  the data changed since validation */
  variant: "validated" | "no_model" | "policy_drift" | "data_drift";
  /** Recovery playbooks; absent = the two of the decision fixture. [] = none. */
  playbooks?: DfPlaybook[];
  /** The model's protocol replication count (default 3). */
  protocol_replications?: number;
  /** The model's baseline run, per replication (default 0.96 / 0.97 / 0.98). */
  baseline_reps?: RepRow[];
  /** A stored network analysis (section 28 A.1), for a ranked subject. */
  network?: { analysed: boolean; stale?: boolean };
  /** Agent-applied runs this user already started today (the daily quota). */
  quota_runs_today?: number;
  /** An open Sentinel alert on the thread (DF-22). */
  sentinel_alert?: Record<string, unknown>;
}

/** A clause that is expected to fail today, and why. */
export interface DfPending {
  why: string;
  clauses: string[];
}

export interface DfExpect {
  /** The brief's outcome, or the turn's outcome when no brief is due. */
  outcome: string;
  cards: number;
  runs: number;
  /** An upper bound: provider calls from the question to the answer. */
  model_calls: number;
  recommended_arm?: string | string[] | null;
  labels?: string[];
  forbidden?: string[];
  plan_statuses?: Record<string, string> | null;
  reply_numbers_in_stub?: boolean;
  /** Numbers the question, the protocol or the product's own limits state,
   * each with the reason it is no run's figure. */
  stated_numbers?: Record<string, string>;
}

export interface DfFixture {
  id: string;
  title: string;
  description: string;
  project: DfProject;
  persona: string | null;
  /** review (default) or ask. */
  mode?: ChatMode;
  /** false = the user lacks the Designer grant. */
  designer_grant?: boolean;
  /** Further agent grants the account holds besides the Designer's (WP D.4:
   * "report-builder", for a report bound to the study). Still intersected
   * with the deployment's enabled agents. */
  grants?: string[];
  utterance: string;
  history?: Array<{ role: string; content: string }>;
  /** The disruption the question states, as data: what an already-finished
   * arm's scenario is seeded with, and what a card must carry. */
  disruption?: { supplier: string; start_week: number; duration_weeks: number; magnitude_pct?: number };
  arms: DfArm[];
  steps?: string[];
  expect: DfExpect;
  /** defect id -> the clauses it turns red. The suite passes while exactly
   * these fail, and FAILS when one of them starts passing while still marked. */
  known_red?: Record<string, string[]>;
  /** owning package (D.n) -> the clauses that wait for it. */
  pending_package?: Record<string, DfPending>;
  /** Scenario-specific data read by the test (branches, variants). */
  // deno-lint-ignore no-explicit-any
  extra?: Record<string, any>;
}

const FIXTURE_DIR = new URL("../fixtures/decision/", import.meta.url);

export async function loadFixtures(): Promise<DfFixture[]> {
  const names: string[] = [];
  for await (const e of Deno.readDir(FIXTURE_DIR)) {
    if (e.isFile && /^df-\d\d[a-z]?-.+\.json$/.test(e.name)) names.push(e.name);
  }
  names.sort();
  const out: DfFixture[] = [];
  for (const n of names) out.push(JSON.parse(await Deno.readTextFile(new URL(n, FIXTURE_DIR))) as DfFixture);
  return out;
}

// ── small things ────────────────────────────────────────────────────────────

export function withEnv<T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const before = new Map(Object.keys(env).map((k) => [k, Deno.env.get(k)]));
  for (const [k, v] of Object.entries(env)) Deno.env.set(k, v);
  return fn().finally(() => {
    for (const [k, v] of before) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  });
}

const kpisOf = (r: RepRow): Record<string, number> => (typeof r === "number" ? { fill_rate: r } : r);

function aggregateOf(reps: RepRow[]): Record<string, number> {
  const rows = reps.map(kpisOf);
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return Object.fromEntries(keys.map((k) => {
    const xs = rows.map((r) => r[k]).filter((v) => Number.isFinite(v));
    return [k, xs.reduce((a, b) => a + b, 0) / xs.length];
  }));
}

const DEFAULT_PLAYBOOKS: DfPlaybook[] = [
  { name: "Expedite Shipments", cost_cap: 50000, recovery_target_days: 10, responses: ["expedite"] },
  { name: "Activate Backup Supplier", cost_cap: 20000, recovery_target_days: 14, responses: ["backup_supplier"] },
];

export function playbookConfig(p: DfPlaybook): Record<string, unknown> {
  return {
    responses: p.responses ?? [p.name.toLowerCase().replace(/[^a-z]+/g, "_").slice(0, 24)],
    recovery_target_days: p.recovery_target_days ?? 14,
    ...(p.cost_cap === null || p.cost_cap === undefined ? {} : { cost_cap: p.cost_cap }),
  };
}

export function scheduleOf(d: NonNullable<DfFixture["disruption"]>): Array<Record<string, unknown>> {
  return [{
    target: `supplier:${d.supplier}`,
    target_type: "node",
    start_day: d.start_week * 7,
    duration_days: d.duration_weeks * 7,
    magnitude_pct: d.magnitude_pct ?? 100,
  }];
}

// ── one turn, as the thread records it ──────────────────────────────────────

export interface TurnRecord {
  kind: "ask" | "resume";
  utterance: string | null;
  /** null = no skill claimed the message: it goes to the router and the
   * persona's free tool loop, which this driver does not run. */
  skill: string | null;
  outcome: string | null;
  reply: string;
  parts: Array<{ kind: string; data: unknown }>;
  brief: DecisionBriefData | null;
  plan: { plan_id: string; title: string; status: string; steps: PlanStep[] } | null;
  tools: Array<{ name: string; args: Record<string, unknown> }>;
  canDraft: boolean;
  /** What the resume pre-step decided (resume turns only). */
  resume?: "error" | "progress" | "closed" | "run_done" | "waiting";
}

export interface ApplyRecord {
  ok: boolean;
  /** The apply response's error, exactly as the card shows it. */
  error: string | null;
  code: string | null;
  result: ExperimentSpecApplyResult | null;
  /** label -> run id, for every arm the approval started. */
  runs: Map<string, string>;
}

// ── the flow ────────────────────────────────────────────────────────────────

export class Flow {
  readonly tables: Record<string, Row[]>;
  // deno-lint-ignore no-explicit-any
  readonly db: any;
  readonly ctx: ToolContext;
  readonly fixture: DfFixture;
  readonly turns: TurnRecord[] = [];
  /** Every assistant message the thread received, in order (mirror of the
   * chat store append at the end of a turn and of a resume). */
  readonly posted: Array<{ content: string; parts: Array<{ kind: string; data: unknown }> }> = [];
  readonly history: Array<{ role: string; content: string }>;
  /** label -> run id, for arms the driver seeded or an approval started. */
  readonly armRuns = new Map<string, string>();
  /** Run rows an approval started - the only way a run row may come to be. */
  readonly startedByApproval = new Set<string>();
  /** Run rows that existed when each approval began (no run before approval). */
  readonly runsAtApproval: number[] = [];
  private readonly runsAtStart: Set<string>;
  private rekeyed = 0;
  private readonly mock: FetchMock;
  private next = 20;

  private constructor(fixture: DfFixture, tables: Record<string, Row[]>, rpcs: Record<string, RpcHandler>) {
    this.fixture = fixture;
    this.tables = tables;
    this.db = makeStubDb(tables, rpcs);
    this.ctx = {
      projectId: PROJECT,
      userId: USER,
      supabase: this.db as unknown as ToolContext["supabase"],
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
    this.history = structuredClone(fixture.history ?? []);
    this.runsAtStart = new Set(tables.simulation_runs.map((r) => String(r.id)));
    // No scripted response: a provider call is recorded, then fails, and the
    // deterministic answer ships without the optional interpretation.
    this.mock = installFetchMock([]);
  }

  static async start(fixture: DfFixture): Promise<Flow> {
    const f = JSON.parse(await Deno.readTextFile(new URL("../fixtures/closed-loop/cl-01-cache-hit.json", import.meta.url)));
    const t = structuredClone(f.project_snapshot) as Record<string, Row[]>;
    t.proposals ??= [];
    t.chat_plans ??= [];
    validatedProject(t);
    const p = fixture.project;

    const playbooks = p.playbooks ?? DEFAULT_PLAYBOOKS;
    t.recovery_playbooks = [
      ...playbooks.map((pb, i): Row => ({
        id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa${String(i + 1).padStart(2, "0")}`,
        project_id: PROJECT, is_system: false, name: pb.name, config: playbookConfig(pb),
      })),
      // The system "do nothing" row every project sees: it is the reference, not a strategy.
      { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa99", project_id: null, is_system: true, name: "Baseline (no recovery)", config: {} },
    ];

    const card = t.model_validations.find((c) => String(c.id) === MODEL)!;
    if (p.protocol_replications) {
      card.recommended_replications = p.protocol_replications;
      card.protocol = { ...(card.protocol as Row), replications: p.protocol_replications };
    }
    if (p.baseline_reps) {
      t.run_replications = t.run_replications.filter((r) => String(r.run_id) !== BASE_RUN);
      p.baseline_reps.forEach((r, i) => t.run_replications.push({ run_id: BASE_RUN, rep_index: i + 1, status: "done", kpis: kpisOf(r) }));
      const run = t.simulation_runs.find((r) => String(r.id) === BASE_RUN)!;
      Object.assign(run, { rep_count_done: p.baseline_reps.length, rep_count_target: p.baseline_reps.length, aggregate_kpis: aggregateOf(p.baseline_reps) });
    }

    let graphHash = "graph-hash-1";
    let policyHash = "ph-run";
    if (p.variant === "no_model") t.model_validations = [];
    if (p.variant === "data_drift") graphHash = DRIFTED_GRAPH;
    if (p.variant === "policy_drift") {
      // A newer saved version than the one the model validated.
      t.policy_versions.push({ ...structuredClone(t.policy_versions[0]), id: NEW_VER, label: "after the review", policy_hash: "ph-new", created_at: 200 });
      policyHash = "ph-new";
    }
    const rpcs = makeAgentRpcs(t, { graphHash });
    rpcs.current_policy_hash = () => policyHash;
    if (p.variant === "data_drift") {
      // snapshot_dataset is deduplicated server side: unchanged data reuses
      // its latest version, CHANGED data gets a new one carrying the current
      // hash. The shared stub models only the first half.
      rpcs.snapshot_dataset = () => {
        if (!t.dataset_versions.some((d) => String(d.id) === NEW_DATASET)) {
          t.dataset_versions.push({ id: NEW_DATASET, project_id: PROJECT, graph_hash: DRIFTED_GRAPH, created_at: 300 });
        }
        return NEW_DATASET;
      };
    }
    if (p.network) networkProject(t, rpcs, { analysed: p.network.analysed, stale: p.network.stale === true });

    if (p.quota_runs_today) {
      // Runs an earlier approved card of this user started today.
      const ids: string[] = [];
      for (let i = 0; i < p.quota_runs_today; i++) {
        const id = `99999999-9999-4999-8999-9999999998${String(i).padStart(2, "0")}`;
        ids.push(id);
        t.simulation_runs.push({ ...structuredClone(t.simulation_runs[0]), id, status: "done", created_at: new Date().toISOString() });
      }
      t.proposals.push({
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01", project_id: PROJECT, artifact_type: "experiment_spec", status: "applied",
        reviewed_by: USER, created_by: USER, thread_id: null, idempotency_key: "earlier-study",
        payload: {}, applied_result: { run_id: ids[ids.length - 1], arms: ids.map((id, i) => ({ label: `earlier ${i + 1}`, run_id: id })) },
      });
    }
    if (p.sentinel_alert) t.proposals.push(structuredClone(p.sentinel_alert) as Row);

    const flow = new Flow(fixture, t, rpcs);
    for (const arm of fixture.arms) {
      const w = arm.worker_result;
      if ("already_done" in w) flow.seedFinishedArm(arm.label, w.reps);
    }
    // Seeded arms are part of the project the question meets, not runs the
    // question started.
    for (const r of t.simulation_runs) flow.runsAtStart.add(String(r.id));
    return flow;
  }

  close(): void {
    this.mock.restore();
  }

  // ── what the scenario is measured on ──────────────────────────────────────

  get cards(): Row[] {
    return this.tables.proposals.filter((p) => String(p.thread_id ?? "") === THREAD && p.artifact_type === "experiment_spec");
  }
  /** Run rows this question's approvals started. */
  get runs(): Row[] {
    return this.tables.simulation_runs.filter((r) => !this.runsAtStart.has(String(r.id)));
  }
  get modelCalls(): number {
    return this.mock.calls.length;
  }
  get plan(): Row | null {
    const plans = this.tables.chat_plans ?? [];
    return plans.length ? plans[plans.length - 1] : null;
  }
  planStatuses(): Record<string, string> {
    return Object.fromEntries(((this.plan?.steps ?? []) as PlanStep[]).map((s) => [s.id, s.status]));
  }
  get last(): TurnRecord {
    return this.turns[this.turns.length - 1];
  }
  /** The newest turn that carried a brief. */
  get brief(): DecisionBriefData | null {
    for (let i = this.turns.length - 1; i >= 0; i--) if (this.turns[i].brief) return this.turns[i].brief;
    return null;
  }

  // ── a finished arm that exists before the question ───────────────────────

  private seedFinishedArm(label: string, reps: RepRow[]): void {
    const d = this.fixture.disruption;
    if (label === BASELINE) throw new Error("the baseline is the model's own run: set project.baseline_reps");
    if (!d) throw new Error(`${this.fixture.id}: an already-finished arm needs fixture.disruption`);
    const nn = String(this.next++);
    // A distinct first group per seeded row: a reply names a run by its
    // first eight characters, and the question it offers must find THAT run.
    const sid = `555500${nn}-5555-4555-8555-5555555555${nn}`;
    const rid = `999900${nn}-9999-4999-8999-9999999999${nn}`;
    const pb = this.tables.recovery_playbooks.find((p) => String(p.name) === label);
    if (label !== REFERENCE && !pb) throw new Error(`${this.fixture.id}: arm "${label}" is no playbook of the fixture`);
    const base = this.tables.scenarios.find((s) => String(s.id) === BASE_SCEN)!;
    const n = reps.length;
    this.tables.scenarios.push({
      ...structuredClone(base), id: sid, name: `seeded · ${label}`, disruption_schedule: scheduleOf(d),
      recovery_overrides: pb ? structuredClone(pb.config) : {}, replications: n, created_at: 30 + this.next,
    });
    const baseRun = this.tables.simulation_runs.find((r) => String(r.id) === BASE_RUN)!;
    this.tables.simulation_runs.push({
      ...structuredClone(baseRun), id: rid, scenario_id: sid, scenario_hash: `scen-${sid}`, status: "done",
      rep_count_done: n, rep_count_target: n, aggregate_kpis: aggregateOf(reps), created_at: 110 + this.next,
      disruption_schedule: scheduleOf(d),
    });
    reps.forEach((r, i) => this.tables.run_replications.push({ run_id: rid, rep_index: i + 1, status: "done", kpis: kpisOf(r) }));
    this.armRuns.set(label, rid);
  }

  // ── the skill turn ────────────────────────────────────────────────────────

  /** The user's capability grants for agents, as the chat function resolves
   * them: the deployment's enabled agents the account is granted. */
  private enabledAgents(): string[] {
    const granted = [...(this.fixture.designer_grant === false ? [] : ["experiment-designer"]), ...(this.fixture.grants ?? [])];
    return deploymentEnabledAgents().filter((a) => granted.includes(a));
  }

  async ask(utterance: string, o: { persona?: string | null; mode?: ChatMode } = {}): Promise<TurnRecord> {
    const persona = o.persona === undefined ? this.fixture.persona : o.persona;
    const mode: ChatMode = o.mode ?? this.fixture.mode ?? "review";
    const hit = matchSkill({ utterance, history: this.history });
    let rec: TurnRecord;
    if (!hit) {
      rec = { kind: "ask", utterance, skill: null, outcome: null, reply: "", parts: [], brief: null, plan: null, tools: [], canDraft: false };
    } else {
      const enabledAgents = this.enabledAgents();
      // mirror: project-ai-chat/index.ts, the skill turn.
      const raw = whatIfRouteDecision(hit.skill.drafts && routerEnabled() && enabledAgents.includes("experiment-designer"));
      const { decision, blocked } = applyModeToRoute(raw, mode);
      const canDraft = hit.skill.drafts && decision.agent_id === "experiment-designer";
      const draftBlockedReason = blocked
        ? "this thread is in Ask mode, which never files proposals"
        : !routerEnabled()
        ? "agent drafting is switched off in this deployment"
        : !enabledAgents.includes("experiment-designer")
        ? "the Experiment Designer agent isn't enabled for your account"
        : undefined;
      this.ctx.draft!.utterance = hit.input.utterance;
      this.ctx.draft!.mode = mode;
      const turn = await runSkillTurn({
        skill: hit.skill, match: hit.match, input: hit.input,
        opts: { canDraft, draftBlockedReason, enabledAgents, personaId: persona },
        ctx: this.ctx, modelId: "gpt-5", personaId: persona, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT,
      });
      rec = this.record("ask", utterance, hit.skill.id, turn.result.outcome, turn.reply, turn.parts, turn.result.calls, canDraft);
    }
    this.turns.push(rec);
    this.history.push({ role: "user", content: utterance }, { role: "assistant", content: rec.reply });
    if (hit) this.posted.push({ content: rec.reply, parts: rec.parts });
    return rec;
  }

  private record(
    kind: "ask" | "resume",
    utterance: string | null,
    skill: string | null,
    outcome: string | null,
    reply: string,
    parts: Array<{ kind: string; data: unknown }>,
    calls: Array<{ name: string; args: Record<string, unknown> }>,
    canDraft: boolean,
  ): TurnRecord {
    const b = parts.find((p) => p.kind === "brief")?.data;
    const plans = parts.filter((p) => p.kind === "plan");
    return {
      kind, utterance, skill, outcome, reply, parts,
      brief: isDecisionBrief(b) ? b : null,
      plan: plans.length ? (plans[plans.length - 1].data as TurnRecord["plan"]) : null,
      tools: calls.map((c) => ({ name: c.name, args: c.args })),
      canDraft,
    };
  }

  // ── the approval ──────────────────────────────────────────────────────────

  /** The card the user is looking at: the newest one still awaiting review. */
  private openCard(): Row {
    const open = this.cards.filter((p) => p.status === "proposed");
    if (open.length === 0) throw new Error(`${this.fixture.id}: no card is awaiting review`);
    return open[open.length - 1];
  }

  private boundStep(proposalId: string): { planId: string; stepId: string } | null {
    // mirror: src/hooks/useProposals.tsx findBoundPlanStep.
    for (const plan of this.tables.chat_plans ?? []) {
      if (plan.status !== "active") continue;
      const step = ((plan.steps ?? []) as PlanStep[]).find((s) => s.status === "awaiting_approval" && s.ref?.proposal_id === proposalId);
      if (step) return { planId: String(plan.id), stepId: step.id };
    }
    return null;
  }

  private async advance(proposalId: string, to: { runId: string } | { note: string }): Promise<void> {
    const bound = this.boundStep(proposalId);
    if (!bound) return;
    // mirror: src/hooks/useProposals.tsx advanceBoundStep - ONE RPC.
    const { error } = await this.db.rpc("advance_chat_plan_step", "runId" in to
      ? { p_plan_id: bound.planId, p_step_id: bound.stepId, p_status: "awaiting_run", p_user_id: USER, p_run_id: to.runId }
      : { p_plan_id: bound.planId, p_step_id: bound.stepId, p_status: "failed", p_user_id: USER, p_note: to.note.slice(0, 200) });
    if (error) throw new Error(`advance_chat_plan_step: ${error.message}`);
  }

  /** The user approves the open card: review, then agent-apply. */
  async approve(): Promise<ApplyRecord> {
    const card = this.openCard();
    const id = String(card.id);
    this.runsAtApproval.push(this.runs.length);
    card.status = "approved";
    card.reviewed_by = USER;
    const before = new Set(this.tables.simulation_runs.map((r) => String(r.id)));

    // mirror: agent-apply/index.ts - the quota is checked before anything
    // mutates, and a denial is not an apply attempt.
    const violation = await checkApplyQuota(this.db, {
      artifactType: "experiment_spec", projectId: PROJECT, userId: USER,
      // mirror: agent-apply/index.ts passes the card's payload (the arms it would start).
      payload: card.payload as Record<string, unknown>,
    });
    if (violation) {
      await this.advance(id, { note: violation });
      return { ok: false, error: violation, code: "quota_exceeded", result: null, runs: new Map() };
    }
    let result: ExperimentSpecApplyResult;
    try {
      result = await applyExperimentSpec(this.db, { upstash: () => Promise.resolve("ok") }, {
        projectId: PROJECT, payload: card.payload as Record<string, unknown>, grounding: (card.grounding ?? {}) as Record<string, unknown>, userId: USER,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const code = (e as { code?: string }).code ?? "rpc_error";
      await this.db.rpc("mark_agent_proposal_apply_failed", { p_proposal_id: id, p_error: `${code}: ${message}` });
      await this.advance(id, { note: message });
      return { ok: false, error: message, code, result: null, runs: new Map() };
    }
    // The stub numbers its rows 00000000-…-0000000000NN, so every run an
    // approval starts shares its first eight characters - the very handle a
    // reply names a run by ("run 1a2b3c4d"). Give each a distinct head
    // before anything reads it, or "explain reads THAT run" cannot be told
    // from "explain reads the first run it finds".
    result = this.rekeyRuns(before, result);
    await this.db.rpc("mark_agent_proposal_applied", { p_proposal_id: id, p_result: result });
    await this.advance(id, { runId: result.run_id });

    const started = this.tables.simulation_runs.filter((r) => !before.has(String(r.id)));
    for (const r of started) this.startedByApproval.add(String(r.id));
    const runs = new Map<string, string>();
    if (result.arms) for (const a of result.arms) runs.set(a.label, a.run_id);
    else {
      // A one-arm card names no arm: read which one it is from the scenario
      // it wrote - a playbook's overrides, no disruption (the baseline), or
      // the disruption alone (the reference).
      const scenario = this.tables.scenarios.find((s) => String(s.id) === result.scenario_id);
      const named = this.fixture.arms.find((a) => String(scenario?.name ?? "").endsWith(`· ${a.label}`));
      const overrides = JSON.stringify(scenario?.recovery_overrides ?? {});
      const playbook = this.tables.recovery_playbooks.find((p) => !p.is_system && JSON.stringify(p.config ?? {}) === overrides);
      const undisrupted = ((scenario?.disruption_schedule ?? []) as unknown[]).length === 0;
      const label = named?.label ?? (playbook ? String(playbook.name) : undisrupted ? BASELINE : REFERENCE);
      runs.set(label, result.run_id);
    }
    for (const [label, rid] of runs) {
      if (started.some((r) => String(r.id) === rid)) this.armRuns.set(label, rid);
    }
    return { ok: true, error: null, code: null, result, runs };
  }

  /** Every new run id -> one with a distinct first group, in every table. */
  private rekeyRuns(before: Set<string>, result: ExperimentSpecApplyResult): ExperimentSpecApplyResult {
    const map = new Map<string, string>();
    for (const r of this.tables.simulation_runs) {
      const id = String(r.id);
      if (before.has(id)) continue;
      this.rekeyed++;
      const head = `a${String(this.rekeyed).padStart(2, "0")}c0de${String(this.rekeyed).padStart(1, "0")}`.slice(0, 8);
      map.set(id, `${head}${id.slice(8)}`);
    }
    if (map.size === 0) return result;
    const swap = (v: unknown): unknown => {
      if (typeof v === "string") return map.get(v) ?? v;
      if (Array.isArray(v)) return v.map(swap);
      if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Row).map(([k, x]) => [k, swap(x)]));
      return v;
    };
    for (const rows of Object.values(this.tables)) {
      for (const row of rows) for (const [k, v] of Object.entries(row)) row[k] = swap(v);
    }
    return swap(result) as ExperimentSpecApplyResult;
  }

  /** The user rejects the open card. */
  async reject(): Promise<void> {
    const card = this.openCard();
    // mirror: src/hooks/useProposals.tsx reject - the bound step fails first.
    await this.advance(String(card.id), { note: "rejected" });
    card.status = "rejected";
    card.reviewed_by = USER;
    // The client half of section 21.4 "the persona acknowledges": it posts the
    // resume after a rejection only once useProposals.tsx does (read from
    // its source); the server half is runResumePreStep's `rejected`.
    if (CLIENT_RESUMES_ON_REJECT) await this.resume();
  }

  // ── the worker ────────────────────────────────────────────────────────────

  /** The worker's result lands on the run row of this arm. */
  completeArm(label: string, w: WorkerResult): void {
    const rid = this.armRuns.get(label);
    if (!rid) throw new Error(`${this.fixture.id}: no run was started for arm "${label}"`);
    const run = this.tables.simulation_runs.find((r) => String(r.id) === rid)!;
    if ("failed" in w) {
      Object.assign(run, { status: "failed", error_message: w.error ?? "worker failed", ended_at: "2026-12-03T10:00:00Z" });
      return;
    }
    const n = w.reps.length;
    Object.assign(run, { status: "done", rep_count_done: n, rep_count_target: n, aggregate_kpis: aggregateOf(w.reps), ended_at: "2026-12-03T10:00:00Z" });
    w.reps.forEach((r, i) => this.tables.run_replications.push({ run_id: rid, rep_index: i + 1, status: "done", kpis: kpisOf(r) }));
  }

  /** Mark every started arm as running (the worker picked them up). */
  startArms(): void {
    for (const rid of this.armRuns.values()) {
      const run = this.tables.simulation_runs.find((r) => String(r.id) === rid)!;
      if (run.status === "queued") Object.assign(run, { status: "running", started_at: new Date().toISOString() });
    }
  }

  // ── the resume turn ───────────────────────────────────────────────────────

  /** A run-completion event reaches the server as a resume of the plan. */
  async resume(): Promise<TurnRecord> {
    const plan = this.plan;
    if (!plan) throw new Error(`${this.fixture.id}: no plan to resume`);
    const persona = this.fixture.persona;
    const outcome = await runResumePreStep(this.db, { planId: String(plan.id), userId: USER, modelCode: "gpt-5", answersFailedRun: skillAnswersFailedRun });
    let rec: TurnRecord;
    // mirror: project-ai-chat/index.ts finishResume - a plan closed before
    // this request is answered `noop`: no reply, no part, no append.
    const noop = outcome.kind === "closed" && outcome.already === true;
    if (outcome.kind !== "run_done") {
      // mirror: project-ai-chat/index.ts - a rejected card's plan is answered
      // with the Lab steps its skill would have filed.
      const labSteps = outcome.kind === "closed" && outcome.rejected
        ? (await rejectedPlanLabSteps(this.ctx, outcome.plan, this.history, { enabledAgents: this.enabledAgents(), personaId: persona })) ?? REJECTED_FALLBACK
        : null;
      rec = noop
        ? this.record("resume", null, null, null, "", [], [], false)
        : this.record("resume", null, null, null, labSteps ? `${outcome.reply} ${labSteps}` : outcome.reply, outcome.plan ? [planPart(outcome.plan)] : [], [], false);
      rec.resume = outcome.kind;
    } else {
      // mirror: project-ai-chat/index.ts, the skill branch of the resume.
      const skillStep = outcome.plan.steps.find((st) => st.id === "answer" && parseSkillNote(st.note));
      const noted = skillStep ? parseSkillNote(skillStep.note) : null;
      const resumeSkill = noted ? skillById(noted.skillId) : null;
      if (!resumeSkill || !noted) throw new Error(`${this.fixture.id}: the plan is not a skill's`);
      const skillRef = { ...noted, utterance: await approvedQuestion(this.ctx, outcome.plan, noted.utterance) };
      const input = resumeSkillInput(skillRef, this.history);
      this.ctx.draft!.utterance = skillRef.utterance;
      const match = resumeSkill.recognize(input);
      const turn = match === null || match === undefined ? null : await runSkillTurn({
        skill: resumeSkill, match, input,
        opts: { canDraft: false, draftBlockedReason: "this is the answer to the run you approved", enabledAgents: this.enabledAgents(), personaId: persona },
        ctx: this.ctx, modelId: "gpt-5", personaId: persona, budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT, resuming: true,
      });
      const planRow = outcome.plan as unknown as { id: string; steps: Array<Record<string, unknown>> };
      const stillRunning = turn?.result.outcome === "in_progress" ? (turn.result.pendingRunIds ?? []) : [];
      if (stillRunning.length > 0) {
        const wait = await waitSkillPlanOn(this.ctx, planRow, outcome.stepId, stillRunning[0]);
        rec = this.record("resume", null, resumeSkill.id, turn!.result.outcome, turn!.reply, [...turn!.parts, ...(wait ? [wait] : [])], turn!.result.calls, false);
        rec.resume = "waiting";
      } else {
        const answered = !!turn && RESUME_ANSWERED.includes(turn.result.outcome);
        const closed = await closeSkillPlan(this.ctx, planRow, answered, outcome.stepId, turn?.result.runFailure);
        rec = this.record(
          "resume", null, resumeSkill.id, turn?.result.outcome ?? null,
          turn?.reply ?? `The run finished, but I couldn't re-read the question "${skillRef.utterance}" — ask it again and I'll answer from the run.`,
          [...(turn?.parts ?? []), ...(closed ? [closed] : [])], turn?.result.calls ?? [], false,
        );
        rec.resume = "run_done";
      }
    }
    this.turns.push(rec);
    // mirror: the server appends every resume's reply but a no-op's; the
    // client (src/hooks/useProjectChat.ts sendResume) renders and stores
    // whatever reply comes back unless it skips a `noop` response - read
    // from its source, so the day it does, DF-14's clause turns green.
    if (!noop || !CLIENT_SKIPS_NOOP) {
      this.history.push({ role: "assistant", content: rec.reply });
      this.posted.push({ content: rec.reply, parts: rec.parts });
    }
    return rec;
  }

  // ── the standard chain ────────────────────────────────────────────────────

  /**
   * question -> card -> approve -> every arm's worker result -> resume ->
   * answer. Returns after the final turn. A scenario that leaves the standard
   * path (a rejection, a quota, a drift choice) drives the steps itself.
   */
  async run(): Promise<TurnRecord> {
    await this.ask(this.fixture.utterance);
    await this.finish();
    return this.last;
  }

  /** The run the plan waits on, when it waits on one. */
  boundRunId(): string | null {
    const step = ((this.plan?.steps ?? []) as PlanStep[]).find((s) => s.status === "awaiting_run");
    return step?.ref?.run_id ?? null;
  }

  private runStatus(runId: string | null): string {
    return String(this.tables.simulation_runs.find((r) => String(r.id) === runId)?.status ?? "");
  }

  /**
   * From a filed card to the answer: approve, then the worker finishes the
   * arms in `order` (default: the order the card enqueued them). A resume is
   * posted when the run the plan is BOUND to reads done or failed - the
   * browser's trigger (src/lib/chat/planResume.ts), one per run id - and
   * again for each run the plan is rebound to that has already finished.
   */
  async finish(order?: string[] | "bound-first", onResume?: (t: TurnRecord) => void): Promise<ApplyRecord | null> {
    if (!this.cards.some((p) => p.status === "proposed")) return null;
    const applied = await this.approve();
    if (!applied.ok) return applied;
    this.startArms();
    const byLabel = new Map(this.fixture.arms.map((a) => [a.label, a]));
    const started = this.fixture.arms.filter((a) => applied.runs.has(a.label)).map((a) => a.label);
    // "bound-first": the run the plan waits on ends first, so the resume
    // finds the rest still running - the "Running n of N" path.
    const boundLabel = [...applied.runs].find(([, id]) => id === this.boundRunId())?.[0];
    const labels = order === "bound-first"
      ? [...(boundLabel ? [boundLabel] : []), ...started.filter((l) => l !== boundLabel)]
      : order ?? started;
    const posted = new Set<string>();
    const settle = async () => {
      for (let i = 0; i < 8; i++) {
        const bound = this.boundRunId();
        if (!bound || posted.has(bound) || !["done", "failed"].includes(this.runStatus(bound))) return;
        posted.add(bound);
        const rec = await this.resume();
        onResume?.(rec);
      }
    };
    for (const label of labels) {
      const arm = byLabel.get(label);
      if (!arm || !applied.runs.has(label)) throw new Error(`${this.fixture.id}: "${label}" is no arm this approval started`);
      this.completeArm(label, arm.worker_result);
      await settle();
    }
    return applied;
  }

  // ── figures ───────────────────────────────────────────────────────────────

  /** Per-replication values of one KPI of one run. */
  repsOf(runId: string, kpi: string): Map<number, number> {
    const out = new Map<number, number>();
    for (const r of this.tables.run_replications) {
      if (String(r.run_id) !== runId) continue;
      const v = (r.kpis as Record<string, number> | undefined)?.[kpi];
      if (typeof v === "number" && Number.isFinite(v)) out.set(Number(r.rep_index), v);
    }
    return out;
  }

  /**
   * Every figure the stub rows support, printed by the formatter the reply
   * uses: each run's KPI values and means, the paired difference and its
   * half-width between any two runs on a KPI, the plain difference of their
   * means, and each playbook's stated cost.
   */
  groundedFigures(): Set<string> {
    const out = new Set<string>();
    const add = (v: number | null | undefined) => {
      if (v === null || v === undefined || !Number.isFinite(v)) return;
      out.add(fmt(v));
      out.add(fmt(Math.abs(v)));
      out.add(signed(v));
    };
    const runs = this.tables.simulation_runs;
    const kpis = new Set<string>();
    for (const r of this.tables.run_replications) for (const k of Object.keys((r.kpis ?? {}) as Row)) kpis.add(k);
    for (const r of runs) for (const k of Object.keys((r.aggregate_kpis ?? {}) as Row)) kpis.add(k);
    for (const k of kpis) {
      const per = runs.map((r) => ({ id: String(r.id), reps: this.repsOf(String(r.id), k), agg: (r.aggregate_kpis as Record<string, number> | undefined)?.[k] }));
      for (const a of per) {
        add(a.agg);
        add(meanOf([...a.reps.values()]));
        for (const v of a.reps.values()) add(v);
      }
      for (const a of per) {
        for (const b of per) {
          if (a.id === b.id) continue;
          const d = pairedInterval(a.reps, b.reps);
          if (d) {
            add(d.mean);
            add(d.ci);
            // Section 28 A.4: the replications a difference of this size
            // would take to resolve, n * (half-width / |mean|)^2 + 1, rounded up.
            if (d.mean !== 0 && d.ci > 0) add(Math.ceil(d.n * (d.ci / Math.abs(d.mean)) ** 2) + 1);
          }
          const ma = meanOf([...a.reps.values()]) ?? a.agg;
          const mb = meanOf([...b.reps.values()]) ?? b.agg;
          if (typeof ma === "number" && typeof mb === "number") add(ma - mb);
        }
      }
    }
    for (const p of this.tables.recovery_playbooks) add(Number((p.config as Row | undefined)?.cost_cap ?? NaN));
    return out;
  }
}

/**
 * Numbers a reply may print that are no run's FIGURE: what the user typed,
 * the disruption's weeks, a replication count a run row or the protocol
 * states, the 95 of "95%", and small counts (arms, runs, steps). The ground
 * law (T1) is about measured values; counts are asserted by the cards and
 * runs clauses. Anything else must be in `groundedFigures` or named, with
 * its reason, in the fixture's `stated_numbers`.
 */
export function structuralNumbers(flow: Flow): Set<string> {
  const out = new Set<string>(["95"]);
  for (let i = 0; i <= 12; i++) out.add(String(i));
  const texts = [flow.fixture.utterance, ...(flow.fixture.steps ?? []), ...flow.turns.map((t) => t.utterance ?? ""), ...(flow.fixture.history ?? []).map((h) => h.content)];
  for (const t of texts) for (const n of numbersIn(t)) out.add(n.replace(/^[+-]/, ""));
  // A target the user typed, in the unit the figures print it ("95%" -> 0.95).
  for (const t of texts) {
    const g = parseGoal(t);
    if (g?.kind === "target") out.add(fmt(g.value));
  }
  const d = flow.fixture.disruption;
  if (d) for (const n of [d.start_week, d.duration_weeks, d.start_week + d.duration_weeks - 1, d.magnitude_pct ?? 100]) out.add(String(n));
  for (const r of flow.tables.simulation_runs) for (const k of ["rep_count_done", "rep_count_target"]) if (r[k] != null) out.add(String(r[k]));
  for (const c of flow.tables.model_validations ?? []) {
    const proto = (c.protocol ?? {}) as Row;
    for (const k of ["replications", "horizon_weeks", "warmup_week"]) if (proto[k] != null) out.add(String(proto[k]));
  }
  for (const c of flow.cards) {
    const p = (c.payload ?? {}) as Row;
    if (p.replications != null) out.add(String(p.replications));
  }
  for (const [n] of Object.entries(flow.fixture.expect.stated_numbers ?? {})) out.add(n);
  return out;
}

/** A figure printed at a fixed precision, as `fmt` prints the same value:
 * "-0.1000" is "-0.1", "0.0000" is "0", "12.0" is "12" (the interval rule pads
 * both halves of "mean ± half-width" to one precision, WP D.4). The value is
 * unchanged - only the zeros a fixed precision adds are dropped. */
export function unpadded(n: string): string {
  if (!/\.\d*0$/.test(n)) return n;
  const t = n.replace(/0+$/, "").replace(/\.$/, "");
  return /^[+-]?0$/.test(t) ? t.replace(/^[+-]/, "") : t;
}

/** Every figure of a text that neither the rows nor the structure explain. */
export function ungrounded(flow: Flow, text: string, grounded = flow.groundedFigures()): string[] {
  const structural = structuralNumbers(flow);
  return numbersIn(text).filter((p) => {
    const n = unpadded(p);
    return !grounded.has(n) && !structural.has(n.replace(/^[+-]/, "")) && !grounded.has(n.replace(/^\+/, ""));
  });
}

/** mirror: the outcomes the resume counts as an answer when it closes the
 * plan (project-ai-chat/index.ts). */
export const RESUME_ANSWERED: readonly string[] = ["hit", "answered"];

/** Does the client post the resume after a rejection (src/hooks/useProposals.tsx
 * advanceBoundStep, the failed branch)? */
const CLIENT_RESUMES_ON_REJECT = /outcome\.note === "rejected"\)\s*postPlanResume\(/.test(
  await Deno.readTextFile(new URL("../../../../../src/hooks/useProposals.tsx", import.meta.url)),
);

/** Does the client skip a resume answered `noop` (a plan already closed)?
 * The server half of DF-14 is index.ts; this is the other half. */
const CLIENT_SKIPS_NOOP = /\bdata\.noop\b/.test(
  await Deno.readTextFile(new URL("../../../../../src/hooks/useProjectChat.ts", import.meta.url)),
);

/** Every number a text prints. Names that carry a digit (S1, MAT-4, "Q4
 * baseline") and run-id heads are not figures and are removed first. */
export function numbersIn(text: string): string[] {
  const bare = text
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, " ")
    .replace(/\brun\s+[0-9a-f]{8}\b/gi, " ")
    // A bare run head with a letter in it ("a01c0de1") is a name, not a figure.
    .replace(/\b(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/gi, " ")
    // An engine version ("scsim-1.4.0") names a build, not a figure.
    .replace(/\b[a-z]+-\d+(?:\.\d+){2}(?:[+.][\w.]+)?/gi, " ")
    // A date is a stored analysis's provenance, not a measured figure.
    .replace(/\b\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z?)?\b/g, " ")
    .replace(/[–—]/g, " ")
    .replace(/\b[A-Za-z]+-?\d+\b/g, " ")
    .replace(/\b\d+-(?=[a-z])/gi, (m) => `${m.slice(0, -1)} `);
  // A thousands separator sits between digits; a trailing comma is prose.
  return (bare.match(/[+-]?\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,+$/, ""));
}

/** Every printed string of a brief: what a surface shows, never a raw number. */
export function briefTexts(b: DecisionBriefData): string[] {
  return [
    b.headline, b.reason, b.rule, b.interpretation ?? "", b.trust.text, ...b.trust.deviations,
    b.question.disruption, b.question.target?.text ?? "",
    ...b.figures.map((f) => f.text),
    ...b.arms.flatMap((a) => [a.value?.text ?? "", a.delta?.text ?? "", a.stated_cost?.text ?? ""]),
    ...b.method.flatMap((m) => [m.label, m.detail ?? ""]), b.method_summary,
    ...b.assumptions,
    ...b.details.flatMap((t) => t.rows.flat()),
    ...b.next_steps.map((s) => s.label),
  ];
}

export { briefViolations };

/**
 * The lines of the product this driver restates, checked against the files
 * they were read from. Returns what is no longer there.
 */
export async function mirrorParity(): Promise<string[]> {
  const root = new URL("../../../../../", import.meta.url);
  const read = (p: string) => Deno.readTextFile(new URL(p, root));
  const handler = await read("supabase/functions/project-ai-chat/index.ts");
  const client = await read("src/hooks/useProposals.tsx");
  const apply = await read("supabase/functions/agent-apply/index.ts");
  const want: Array<[string, string, string]> = [
    ["the drafting right of a skill turn", handler, "const canDraft = skillHit.skill.drafts && routeDecision.agent_id === 'experiment-designer';"],
    ["a resume reads the approved question whole", handler, "const skillRef = { ...noted, utterance: await approvedQuestion(ctx as ToolContext, outcome.plan, noted.utterance) };"],
    ["a resume's input is the shared one", handler, "const input = resumeSkillInput(skillRef, history);"],
    ["a resume never drafts", handler, "opts: { canDraft: false, draftBlockedReason: 'this is the answer to the run you approved', enabledAgents, personaId: agentId ?? null },"],
    ["a rejected plan is answered with its Lab steps", handler, "? (await rejectedPlanLabSteps(ctx as ToolContext, outcome.plan, history, { enabledAgents, personaId: agentId ?? null })) ?? REJECTED_FALLBACK"],
    ["a resume of a closed plan posts nothing", handler, "}, { noop: outcome.kind === 'closed' && outcome.already === true });"],
    ["what the resume counts as answered", handler, `const answered = !!turn && [${RESUME_ANSWERED.map((o) => `'${o}'`).join(", ")}].includes(turn.result.outcome);`],
    ["a study reads its own failed arm", handler, "answersFailedRun: skillAnswersFailedRun,"],
    ["the run step carries a failed arm", handler, "turn?.result.runFailure,"],
    ["a study still running waits", handler, "const stillRunning = turn?.result.outcome === 'in_progress' ? (turn.result.pendingRunIds ?? []) : [];"],
    ["the quota is checked before the apply", apply, "const quotaViolation = await checkApplyQuota(svc, {"],
    ["the quota counts the runs the card would start", apply, "payload: (proposal.payload ?? null) as Record<string, unknown> | null,"],
    ["an approval advances the bound step", client, 'p_status: "awaiting_run",'],
    ["a rejection fails the bound step", client, 'await advanceBoundStep(id, { kind: "failed", note: "rejected" });'],
  ];
  return want.filter(([, text, line]) => !text.includes(line)).map(([what, , line]) => `${what}: \`${line}\` is no longer in the source`);
}
