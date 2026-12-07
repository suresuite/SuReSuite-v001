/**
 * Fixtures for the process line and the shortened approval card
 * (ai-agents.md §30.6) — the one place their states are written down. The
 * tests and the review gallery (dev/brief-gallery.tsx) both read these, so
 * what is reviewed by eye is what is held by test.
 *
 * The plans are the shape `filePlan` writes (project-ai-chat/skills/runner.ts):
 * three steps, the run step bound to its proposal and then to its run. The
 * run rows are `simulation_runs` rows as the surface reads them. `NOW` is the
 * clock every fixture is read at, so a "queued for N min" line is fixed.
 */
import type { RunLivenessInput } from "../../../../../supabase/functions/_shared/runLiveness";
import type { Proposal as ProposalView } from "@/components/chat/ProposalCardView";
import { experimentSpecRows, specGate, specSummary } from "@/lib/chat/experimentSpecCard";
import type { ProcessLineProps, ProcessStep } from "../processSummary";

export const NOW = Date.parse("2026-12-03T10:30:00Z");
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

export const PROPOSAL_ID = "5f0c2a6e-3b1d-4c8e-9a71-2d6f0b9e4c11";
const RUNS = ["run-a", "run-b", "run-c", "run-d"] as const;
const ARM_LABELS = ["S1 down, no response", "Dual-source S1's two critical parts", "Expedite inbound freight", "Safety stock +2 weeks"];
const ARMS = RUNS.map((run_id, i) => ({ run_id, label: ARM_LABELS[i] }));

/** The marker a skill plan parks in its answer step (never shown to a reader). */
const SKILL_NOTE = "skill:decide|what should we do if S1 fails for four weeks |re: supplier S1";

const steps = (check: string, run: string, answer: string, extra: Partial<ProcessStep> = {}): ProcessStep[] => [
  { id: "check", label: "Look for a finished run that already answers it", status: check },
  { id: "run", label: "Run it once you approve", status: run, ...extra },
  { id: "answer", label: "Answer from the results", status: answer, note: SKILL_NOTE },
];

const plan = (status: string, s: ProcessStep[]) => ({
  plan_id: "plan-1",
  title: "What should we do if S1 fails for four weeks?",
  status,
  steps: s,
});

const run = (status: string, done: number, queuedMin: number, startedMin: number | null = null): RunLivenessInput => ({
  status,
  rep_count_done: done,
  rep_count_target: 30,
  created_at: minutesAgo(queuedMin),
  started_at: startedMin === null ? null : minutesAgo(startedMin),
});

const bound = { ref: { proposal_id: PROPOSAL_ID, run_id: "run-d" } };

export type ProcessFixtureName =
  | "awaitingApproval"
  | "queued"
  | "running"
  | "runningTwoOfFour"
  | "staleQueued"
  | "failed"
  | "failedOnCard"
  | "done";

export const PROCESS_FIXTURES: Record<ProcessFixtureName, ProcessLineProps> = {
  awaitingApproval: {
    plan: plan("active", steps("done", "awaiting_approval", "pending", { ref: { proposal_id: PROPOSAL_ID } })),
    proposals: { [PROPOSAL_ID]: "proposed" },
    now: NOW,
  },
  // One run, dispatched two minutes ago, not started.
  queued: {
    plan: plan("active", steps("done", "awaiting_run", "pending", { ref: { proposal_id: PROPOSAL_ID, run_id: "run-a" } })),
    runs: { "run-a": run("queued", 0, 2) },
    now: NOW,
  },
  // One run, running.
  running: {
    plan: plan("active", steps("done", "awaiting_run", "pending", { ref: { proposal_id: PROPOSAL_ID, run_id: "run-a" } })),
    runs: { "run-a": run("running", 12, 6, 5) },
    now: NOW,
  },
  // Four arms: the first is done, the second is running, two are queued.
  runningTwoOfFour: {
    plan: plan("active", steps("done", "awaiting_run", "pending", bound)),
    stepRuns: { run: ARMS },
    runs: {
      "run-a": run("done", 30, 9, 8),
      "run-b": run("running", 12, 9, 4),
      "run-c": run("queued", 0, 9),
      "run-d": run("queued", 0, 9),
    },
    now: NOW,
  },
  // Four arms, none started fourteen minutes after dispatch.
  staleQueued: {
    plan: plan("active", steps("done", "awaiting_run", "pending", bound)),
    stepRuns: { run: ARMS },
    runs: {
      "run-a": run("queued", 0, 14),
      "run-b": run("queued", 0, 14),
      "run-c": run("queued", 0, 14),
      "run-d": run("queued", 0, 14),
    },
    now: NOW,
  },
  // The daily quota refused the apply. agent-apply answers with the reason
  // and writes nothing to the card, so the card is approved with no
  // apply_error (it says "applying…"); the step's note is the only place the
  // reason is kept (review finding ui-F2).
  failed: {
    plan: plan(
      "failed",
      steps("done", "failed", "pending", {
        ref: { proposal_id: PROPOSAL_ID },
        note: "Daily agent-run quota: this card does not fit: 8 of 10 runs used today, and it starts 4",
      }),
    ),
    proposals: { [PROPOSAL_ID]: "approved" },
    now: NOW,
  },
  // The apply failed and the server stored why on the card
  // (mark_agent_proposal_apply_failed): the card prints it beside Retry.
  failedOnCard: {
    plan: plan(
      "failed",
      steps("done", "failed", "pending", {
        ref: { proposal_id: PROPOSAL_ID },
        note: "quota_exceeded: Organization capacity: 3 of 3 runs in flight",
      }),
    ),
    proposals: { [PROPOSAL_ID]: "approved" },
    applyErrors: { [PROPOSAL_ID]: "quota_exceeded: Organization capacity: 3 of 3 runs in flight" },
    now: NOW,
  },
  done: {
    plan: plan("done", steps("done", "done", "done", bound)),
    now: NOW,
  },
};

/* ── the approval card ────────────────────────────────────────────────── */

const event = { target: "supplier:S1", target_type: "node", start_day: 154, duration_days: 28, magnitude_pct: 100 };

/** A comparison spec as `draft_experiment_spec` stores it (four arms). */
export const COMPARISON_PAYLOAD: Record<string, unknown> = {
  schema_version: 1,
  experiment_type: "comparison",
  question: "Which response to a four-week outage at supplier S1 protects the fill rate best?",
  validated_model_id: "0b7d7f4e-52a1-4a43-9d0e-6a3e0f1c2b90",
  model_name: "2026Q4 baseline",
  protocol: { replications: 30, horizon_weeks: 34, warmup_week: 8, root_seed: 20261, crn: true },
  deviations: [],
  new_scenario: {
    name: "S1 outage, weeks 22–25",
    horizon_days: 238,
    disruption_schedule: [event],
    recovery_overrides: {},
  },
  arms: [
    { label: "S1 down, no response" },
    // A playbook's config is the arm's recovery_overrides; its cost_cap is
    // the cost the arm states (skills/decision.ts). The third states none.
    { label: "Dual-source S1's two critical parts", recovery_overrides: { dual_source: { share: 0.4 }, cost_cap: 40000 } },
    { label: "Expedite inbound freight", recovery_overrides: { expedite: { days: 5 }, cost_cap: 65000 } },
    { label: "Safety stock +2 weeks", recovery_overrides: { safety_stock: { weeks: 2 } } },
  ],
  policy_version_id: "4e6b609b-cb1a-412e-9408-15912bacd780",
  policy_version_label: "Min, Max S1=90k, S4=25k",
  replications: 30,
  findings_preview: [
    { severity: "warn", field: "products.demand_cv", message: "products.demand_cv is missing for 1 row(s); the run uses the stated default" },
    { severity: "info", field: "lanes", message: "not gating" },
  ],
};

/** The same spec, exploratory and with a clean pre-run check. */
export const EXPLORATORY_PAYLOAD: Record<string, unknown> = {
  ...COMPARISON_PAYLOAD,
  validated_model_id: undefined,
  model_name: undefined,
  protocol: undefined,
  deviations: undefined,
  run_mode: "exploratory",
  findings_preview: [],
};

/** The view a container builds for a spec — the same three reads ProposalCard makes. */
export function specView(payload: Record<string, unknown>, over: Partial<ProposalView> = {}): ProposalView {
  const gate = specGate(payload);
  return {
    id: PROPOSAL_ID,
    title: "Compare three responses to a four-week S1 outage",
    agent: "Experiment Designer",
    agentId: "experiment-designer",
    artifactType: "experiment_spec",
    provenance: "AI-drafted — verify",
    status: "proposed",
    expiresLabel: "expires in 13d",
    rows: experimentSpecRows(payload),
    citations: ["scenario 7c1e", "policy_version 4e6b"],
    findings: gate.findings,
    ackRequired: gate.ackRequired,
    spec: specSummary(payload),
    ...over,
  };
}

export type CardFixtureName = "proposed" | "exploratory" | "expired" | "applied";

export const CARD_FIXTURES: Record<CardFixtureName, ProposalView> = {
  proposed: specView(COMPARISON_PAYLOAD),
  exploratory: specView(EXPLORATORY_PAYLOAD),
  expired: specView(COMPARISON_PAYLOAD, { status: "expired" }),
  applied: specView(COMPARISON_PAYLOAD, { status: "applied", appliedAt: "3 Dec 2026, 10:12" }),
};
