// "Replay this quarter": the demo project, created and run the way a person would.
//
// Nothing here is a second path. The project is made by `create_project`, its
// seven files land and promote through `ingest-file` (tiers 0 and 1, then
// `ingest_apply_run` into tier 2), its policies are saved by the policy page's
// own three calls, its seven scenarios are the lab's `ladderArms` written by
// `createScenarioRow`, and every run is dispatched by `dispatchExperiment`, the
// one dispatch `sim-command` → `create_simulation_run` serves.
//
// The published numbers a finished replay is compared with are
// docs/research/control-tower-replay.json (scripts/control_tower_project/replay.py),
// and the ways a replay differs from the study are that file's own list.
import { supabase } from "@/integrations/supabase/client";
import replayJson from "../../../docs/research/control-tower-replay.json";
import { createProject, refreshProjectDerivedData, type ProjectActor } from "@/lib/projects/createProject";
import { ingestRunAction, landFile } from "@/lib/ingest/landFile";
import { createScenarioRow, SCENARIO_ENGINE_DEFAULTS, type Scenario } from "@/hooks/useScenarios";
import type { SimulationRun } from "@/hooks/useSimulationRun";
import { CapacityExceededError, dispatchExperiment } from "./dispatch";
import { endForWeeks } from "./projectWindow";
import type { ArmKey, Stat } from "./demoStory";
import {
  REPLAY_FILES, REPLAY_POLICY_OVERRIDES, REPLAY_PROJECT, REPLAY_SCENARIO_NAME,
  replayArms, replayPolicyDefaults, replayScenarioFields, type StudyDifference,
} from "./demoReplayProject";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

// ── the published replay ─────────────────────────────────────────────────────

export const ROW_KPIS = ["fill_rate", "revenue", "lost_sales_value", "cost_of_resilience"] as const;
export type RowKpi = (typeof ROW_KPIS)[number];

interface Delta extends Stat { identical: boolean; significant: boolean }
export interface PublishedArm {
  key: ArmKey;
  suffix: string;
  fill: Stat;
  key_fill: Stat | null;
  lost_sales: Stat;
  revenue: Stat;
  cost_of_resilience: Stat;
  net: Stat;
  net_vs_static: Delta | null;
  net_vs_previous: Delta | null;
  fill_vs_previous: Delta | null;
  plans_tested: Stat | null;
  plans_switched: Stat | null;
  run_row: {
    aggregate_kpis: Record<RowKpi, number>;
    ci_half_widths: Record<RowKpi, number>;
    rep_count_done: number;
  };
}
export interface PublishedReplay {
  generated_by: string;
  engine_version: string;
  seed: number;
  replications: number;
  measured_weeks: number;
  differences_from_study: StudyDifference[];
  arms: PublishedArm[];
}
export const publishedReplay = replayJson as unknown as PublishedReplay;
export const publishedArm = (key: ArmKey): PublishedArm => {
  const a = publishedReplay.arms.find((x) => x.key === key);
  if (!a) throw new Error(`no published replay arm ${key}`);
  return a;
};

/** Revenue after what protecting the company cost. Lost sales are inside the
 *  cost of resilience and already missing from revenue, so they are added back. */
export function marginAfterCosts(k: Record<RowKpi, number>): number {
  return k.revenue - (k.cost_of_resilience - k.lost_sales_value);
}

export interface ArmComparison {
  key: ArmKey;
  /** every row KPI equals the published one to the four decimals a run row keeps */
  matches: boolean;
  differing: RowKpi[];
}

/** A finished run against the published replay, KPI by KPI. */
export function compareWithPublished(key: ArmKey, run: Pick<SimulationRun, "aggregate_kpis">): ArmComparison {
  const want = publishedArm(key).run_row.aggregate_kpis;
  const differing = ROW_KPIS.filter((k) => {
    const got = run.aggregate_kpis?.[k];
    return typeof got !== "number" || Math.abs(got - want[k]) > 5e-5;
  });
  return { key, matches: differing.length === 0, differing };
}

/** `scsim-0.8.3+14f9782c399a` → `0.8.3`; null when the run names no scsim build. */
export function engineVersionOf(codeVersion: string | null | undefined): string | null {
  const m = /^scsim-([0-9][^+]*)/.exec(codeVersion ?? "");
  return m ? m[1] : null;
}

// ── preparing the project ────────────────────────────────────────────────────

export type ReplayStepId = "project" | "files" | "derive" | "policy" | "scenarios" | "runs";
export const REPLAY_STEPS: { id: ReplayStepId; label: string }[] = [
  { id: "project", label: "Create the demo project" },
  { id: "files", label: "Load its seven files through the normal upload" },
  { id: "derive", label: "Build the supply network from the files" },
  { id: "policy", label: "Save the planning rules" },
  { id: "scenarios", label: "Set up the seven plans" },
  { id: "runs", label: "Run each plan on the simulator" },
];

export interface ReplayProgress { step: ReplayStepId; done: number; total: number; note?: string }
type Report = (p: ReplayProgress) => void;

export interface ReplayScenario { key: ArmKey; suffix: string; id: string; name: string }
export interface PreparedReplay {
  projectId: string;
  /** false when the project already existed and was reused */
  created: boolean;
  policyVersionId: string;
  scenarios: ReplayScenario[];
}

const WINDOW_START = "2027-01-04";

/** The demo project of this user, by name, or null. */
export async function findReplayProject(user: ProjectActor): Promise<string | null> {
  const { data, error } = await sb.rpc("list_projects", { p_user_id: user.id, p_user_email: user.email });
  if (error) throw new Error(`Could not list your projects: ${error.message ?? error}`);
  const hit = (Array.isArray(data) ? data : []).find((p: { name?: string }) => p?.name === REPLAY_PROJECT.name);
  return (hit as { id?: string } | undefined)?.id ?? null;
}

async function landAll(projectId: string, user: ProjectActor, report: Report) {
  let done = 0;
  for (const f of REPLAY_FILES) {
    report({ step: "files", done, total: REPLAY_FILES.length, note: f.label });
    const file = new File([f.text], f.file, { type: "text/csv" });
    const run = await landFile({ file, dataset: f.dataset, projectId, userId: user.id });
    // The demo's own files hold no row the validators refuse (controlTowerProject.test.ts).
    // If the server holds one back anyway, stop: promoting the rest would run a
    // different network under the demo's name.
    if ((run.rows_held ?? 0) > 0) {
      throw new Error(`${f.file}: ${run.rows_held} row(s) were held back by the upload check, so nothing was promoted.`);
    }
    await ingestRunAction("apply", run.run_id, user.id);
    done += 1;
  }
  report({ step: "files", done, total: REPLAY_FILES.length });
}

async function savePolicies(projectId: string, user: ProjectActor): Promise<string> {
  for (const [family, value] of Object.entries(replayPolicyDefaults())) {
    const { error } = await sb.rpc("save_policy_defaults", {
      p_project_id: projectId, p_family: family, p_value: value, _actor_user_id: user.id,
    });
    if (error) throw new Error(`Saving the planning rules failed: ${error.message ?? error}`);
  }
  if (REPLAY_POLICY_OVERRIDES.length > 0) {
    const { error } = await sb.rpc("bulk_upsert_policy_overrides", {
      p_project_id: projectId, p_rows: JSON.stringify(REPLAY_POLICY_OVERRIDES), _actor_user_id: user.id,
    });
    if (error) throw new Error(`Saving the planning rules failed: ${error.message ?? error}`);
  }
  // Deduplicated by content server-side: a second replay gets the same version back.
  const { data, error } = await sb.rpc("snapshot_policy", {
    p_project_id: projectId, p_label: "Control tower demo", p_user_id: user.id, p_user_email: user.email,
    p_user_name: user.name ?? null, p_parent_version_id: null, p_notes: null,
  });
  if (error || !data) throw new Error(`Saving the planning rules failed: ${error?.message ?? "no version returned"}`);
  return data as string;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function ensureScenarios(projectId: string, report: Report): Promise<ReplayScenario[]> {
  const { data, error } = await sb.from("scenarios").select("*").eq("project_id", projectId);
  if (error) throw new Error(`Could not read the project's scenarios: ${error.message ?? error}`);
  const existing = (data ?? []) as Scenario[];
  const fields = replayScenarioFields();
  const arms = replayArms();
  const out: ReplayScenario[] = [];
  for (const arm of arms) {
    report({ step: "scenarios", done: out.length, total: arms.length });
    const name = `${REPLAY_SCENARIO_NAME} \u00b7 ${arm.suffix}`;
    const want = {
      ...fields,
      recovery_overrides: { ...fields.recovery_overrides, coordination: arm.coordination },
    } as unknown as Partial<Scenario>;
    const have = existing.find((s) => s.name === name);
    let id: string;
    if (!have) {
      const row = await createScenarioRow({ project_id: projectId, name, ...SCENARIO_ENGINE_DEFAULTS, ...want });
      if (!row) throw new Error(`Could not create the scenario "${name}".`);
      id = row.id;
    } else {
      // Someone may have edited a reused scenario in the lab; put it back, or the
      // replay would run something else under this name.
      const drift = (Object.keys(want) as (keyof Scenario)[]).filter((k) => !same(have[k], want[k]));
      if (drift.length > 0) {
        const { error: e } = await sb.from("scenarios").update(want).eq("id", have.id);
        if (e) throw new Error(`Could not reset the scenario "${name}": ${e.message ?? e}`);
      }
      id = have.id;
    }
    out.push({ key: arm.key, suffix: arm.suffix, id, name });
  }
  report({ step: "scenarios", done: out.length, total: arms.length });
  return out;
}

/** Create (or reuse) the demo project and bring it to the point where a run can start. */
export async function prepareReplay(user: ProjectActor, report: Report): Promise<PreparedReplay> {
  report({ step: "project", done: 0, total: 1 });
  let projectId = await findReplayProject(user);
  const created = !projectId;
  if (!projectId) {
    projectId = await createProject({
      name: REPLAY_PROJECT.name, plant: REPLAY_PROJECT.plant, model: REPLAY_PROJECT.model,
      bomLevel: REPLAY_PROJECT.bom_level,
      simulationStart: WINDOW_START,
      simulationEnd: endForWeeks(WINDOW_START, replayScenarioFields().horizon_days / 7),
    }, user);
  }
  report({ step: "project", done: 1, total: 1, note: created ? "created" : "already in your account, reused" });

  await landAll(projectId, user, report);

  report({ step: "derive", done: 0, total: 1 });
  await refreshProjectDerivedData(projectId, user);
  report({ step: "derive", done: 1, total: 1 });

  report({ step: "policy", done: 0, total: 1 });
  const policyVersionId = await savePolicies(projectId, user);
  report({ step: "policy", done: 1, total: 1 });

  const scenarios = await ensureScenarios(projectId, report);
  return { projectId, created, policyVersionId, scenarios };
}

// ── running the seven plans ──────────────────────────────────────────────────

export interface ReplayRun { key: ArmKey; run: SimulationRun; reused: boolean }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readRun(runId: string): Promise<SimulationRun> {
  const { data, error } = await sb.from("simulation_runs").select("*").eq("id", runId).single();
  if (error || !data) throw new Error(`Could not read the run: ${error?.message ?? "no row"}`);
  return data as SimulationRun;
}

export interface RunOptions {
  /** how often a waiting run is read again */
  pollMs?: number;
  /** how long one plan may take before the replay gives up waiting */
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function waitForRun(runId: string, o: Required<Pick<RunOptions, "pollMs" | "timeoutMs">> & { signal?: AbortSignal }) {
  const started = Date.now();
  for (;;) {
    if (o.signal?.aborted) throw new Error("Stopped.");
    const run = await readRun(runId);
    if (run.status === "done") return run;
    if (run.status === "failed" || run.status === "cancelled") {
      throw new Error(`The run ${run.status}${run.error_message ? `: ${run.error_message}` : "."}`);
    }
    if (Date.now() - started > o.timeoutMs) {
      throw new Error("The simulator has not finished this plan yet. The run is still queued in the Simulation Lab; replay again later to pick it up.");
    }
    await sleep(o.pollMs);
  }
}

/**
 * Run the seven plans one after another, each through the normal dispatch, and
 * return each finished run. One at a time: seven at once can exceed an
 * organization's runs in flight, and the wait is how the progress line is honest.
 * A plan whose identical run already finished is reused (the dispatch says so).
 */
export async function runReplay(
  prep: PreparedReplay, user: ProjectActor, report: Report, onRun: (r: ReplayRun) => void, opts: RunOptions = {},
): Promise<ReplayRun[]> {
  const o = { pollMs: opts.pollMs ?? 3000, timeoutMs: opts.timeoutMs ?? 10 * 60_000, signal: opts.signal };
  const out: ReplayRun[] = [];
  for (const s of prep.scenarios) {
    report({ step: "runs", done: out.length, total: prep.scenarios.length, note: s.suffix });
    let runId: string | undefined;
    let reused = false;
    for (let attempt = 0; !runId; attempt += 1) {
      try {
        const res = await dispatchExperiment({
          projectId: prep.projectId, scenarioId: s.id, policyVersionId: prep.policyVersionId,
          // The demo project is generated and checked; its data warnings (optional
          // fields left at their defaults) are accepted here and listed on the run.
          acknowledgeWarnings: true, exploratory: true, actorUserId: user.id,
        });
        if (res.queued) runId = res.runId;
        else if (res.status === "reuse_available" && res.reuseCandidate) { runId = res.reuseCandidate.run_id; reused = true; }
        else {
          const why = (res.findings ?? []).filter((f) => f.severity === "block").map((f) => f.message).join(" ");
          throw new Error(`The pre-run data check refused "${s.suffix}". ${why}`.trim());
        }
        if (!runId) throw new Error("The simulator accepted the run and did not say which one it is.");
      } catch (e) {
        // 429: runs in flight. Anything else (a quota, a refusal) is the user's to read.
        if (e instanceof CapacityExceededError && e.status === 429 && attempt < 20 && !o.signal?.aborted) {
          await sleep(o.pollMs);
          continue;
        }
        throw e;
      }
    }
    const run = await waitForRun(runId, o);
    const r = { key: s.key, run, reused };
    out.push(r);
    onRun(r);
  }
  report({ step: "runs", done: out.length, total: prep.scenarios.length });
  return out;
}
