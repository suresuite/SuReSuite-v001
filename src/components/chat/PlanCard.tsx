import type { RunLivenessInput } from "../../../supabase/functions/_shared/runLiveness";
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { resumeOnRunTransition } from "@/lib/chat/planResume";
import { supabase } from "@/integrations/supabase/client";
import { ProcessLine } from "./parts/ProcessLine";
import type { ProcessRunRef } from "./parts/processSummary";

/**
 * PlanCard (ai-agents.md §21.2, §30.6) — the live plan, CONNECTED.
 *
 * The {kind:"plan"} part carries {plan_id} plus a render snapshot; this
 * component subscribes to the chat_plans row (the D3 pattern: row + part +
 * realtime, like a proposal card) so the plan is CURRENT on any device and
 * survives reloads — the plan is server state, not client state.
 *
 * Since Phase D it draws nothing itself. It reads the rows and hands them to
 * `ProcessLine` (parts/), which shows the plan as ONE line with the step
 * list one click down, on the page, the phone and the floating bubble alike.
 * What this file owns is everything that must happen whether or not the list
 * is open:
 *
 *   · the chat_plans row, by realtime;
 *   · the bound proposal's status and — once applied — the runs it lists,
 *     which is where "2 of 4" comes from (agent-apply records one run per
 *     arm in applied_result.arms);
 *   · the simulation_runs rows those runs name: realtime, plus a re-read
 *     each minute because the UPDATE is not guaranteed to arrive (38(ai));
 *   · the §21.4 run resume: when the run a step is BOUND to reads done or
 *     failed, ONE resume turn is posted for that run id.
 *
 * Nothing here is timed or inferred. The only clock is the one runLiveness
 * is handed, to say how long a run row has sat where it is.
 */

export interface PlanStepData {
  id: string;
  label: string;
  status: string;
  note?: string;
  ref?: { proposal_id?: string; run_id?: string };
}

export interface PlanPartData {
  plan_id: string;
  title: string;
  status: string;
  steps: PlanStepData[];
}

interface PlanRow extends PlanPartData {
  thread_id: string | null;
}

// The chat_plans table/RPCs postdate the generated supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

const rowOf = (r: Record<string, unknown>): PlanRow => ({
  plan_id: String(r.id),
  title: String(r.title ?? "Task plan"),
  status: String(r.status ?? "active"),
  steps: Array.isArray(r.steps) ? (r.steps as PlanStepData[]) : [],
  thread_id: (r.thread_id as string | null) ?? null,
});

/** Two cards of one plan can be on screen at once (the turn that filed it and
 * the turn that closed it), so every channel name carries the card's own id:
 * a shared topic would be one subscription that the first unmount tears down. */
function usePlanRow(snapshot: PlanPartData, cardId: string): PlanRow {
  const { user } = useAuth();
  const [row, setRow] = useState<PlanRow>({ ...snapshot, thread_id: null });

  const refresh = useCallback(async () => {
    if (!snapshot.plan_id || !user?.id) return;
    const { data, error } = await db.rpc("get_chat_plan", {
      p_plan_id: snapshot.plan_id,
      p_user_id: user.id,
    });
    const r = Array.isArray(data) ? data[0] : data;
    if (!error && r) setRow(rowOf(r));
  }, [snapshot.plan_id, user?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (!snapshot.plan_id) return;
    const channel = db
      .channel(`chat-plan-${snapshot.plan_id}-${cardId}`)
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "chat_plans", filter: `id=eq.${snapshot.plan_id}` },
        // deno-style payload typing kept loose: REPLICA IDENTITY FULL rows
        (payload: { new: Record<string, unknown> }) => setRow(rowOf(payload.new)))
      .subscribe();
    return () => { db.removeChannel(channel); };
  }, [snapshot.plan_id, cardId]);

  return row;
}

interface BoundProposal {
  status: string;
  /** The reason a failed apply stored on the card; null while it has none. */
  applyError: string | null;
  /** The runs the applied proposal lists, in arm order (comparison specs). */
  arms: ProcessRunRef[];
}

const proposalOf = (r: Record<string, unknown>): BoundProposal => {
  const applied = r.applied_result && typeof r.applied_result === "object" ? (r.applied_result as Record<string, unknown>) : null;
  const arms = Array.isArray(applied?.arms) ? (applied!.arms as Array<Record<string, unknown>>) : [];
  return {
    status: String(r.status ?? ""),
    applyError: typeof r.apply_error === "string" && r.apply_error ? r.apply_error : null,
    arms: arms
      .filter((a) => a && typeof a.run_id === "string" && a.run_id)
      .map((a) => ({ run_id: String(a.run_id), ...(typeof a.label === "string" && a.label ? { label: a.label } : {}) })),
  };
};

/** The proposals the plan's waiting steps are bound to: status + listed runs. */
function useBoundProposals(ids: string[], cardId: string): Record<string, BoundProposal> {
  const [rows, setRows] = useState<Record<string, BoundProposal>>({});
  const key = ids.join(",");
  useEffect(() => {
    const wanted = key ? key.split(",") : [];
    if (wanted.length === 0) return;
    let cancelled = false;
    const apply = (r: Record<string, unknown> | null) => {
      if (cancelled || !r || typeof r.id !== "string") return;
      setRows((prev) => ({ ...prev, [r.id as string]: proposalOf(r) }));
    };
    const channels = wanted.map((id) => {
      db.from("proposals").select("id,status,apply_error,applied_result").eq("id", id).maybeSingle()
        .then(({ data }: { data: Record<string, unknown> | null }) => apply(data));
      return db
        .channel(`plan-proposal-${id}-${cardId}`)
        .on("postgres_changes",
          { event: "UPDATE", schema: "public", table: "proposals", filter: `id=eq.${id}` },
          (payload: { new: Record<string, unknown> }) => apply(payload.new))
        .subscribe();
    });
    return () => {
      cancelled = true;
      channels.forEach((c: unknown) => db.removeChannel(c));
    };
  }, [key, cardId]);
  return rows;
}

const RUN_COLUMNS = "id,status,rep_count_done,rep_count_target,created_at,started_at";

/** The simulation_runs rows the plan waits on — what the run rows SAY. */
function useRunRows(ids: string[], cardId: string): Record<string, RunLivenessInput> {
  const [rows, setRows] = useState<Record<string, RunLivenessInput>>({});
  const key = ids.join(",");
  useEffect(() => {
    const wanted = key ? key.split(",") : [];
    if (wanted.length === 0) return;
    let cancelled = false;
    const apply = (id: string, r: Record<string, unknown> | null) => {
      if (cancelled || !r) return;
      const next: RunLivenessInput = {
        status: String(r.status ?? ""),
        rep_count_done: Number(r.rep_count_done ?? 0) || 0,
        rep_count_target: Number(r.rep_count_target ?? 0) || 0,
        created_at: (r.created_at as string | null) ?? null,
        started_at: (r.started_at as string | null) ?? null,
      };
      // Always a new object: a re-read of an unchanged row is still an event
      // for the resume effect (planResume debounces per run id).
      setRows((prev) => ({ ...prev, [id]: next }));
    };
    const load = (id: string) =>
      db.from("simulation_runs").select(RUN_COLUMNS).eq("id", id).maybeSingle()
        .then(({ data }: { data: Record<string, unknown> | null }) => apply(id, data));
    wanted.forEach(load);
    // 38(ai): the realtime UPDATE is not guaranteed to arrive (the owner's
    // S002 run finished while the card sat at 0/5 and never resumed). Re-read
    // the rows each minute; a done/failed row posts the resume exactly as the
    // realtime path does.
    const poll = setInterval(() => wanted.forEach(load), 60_000);
    const channels = wanted.map((id) =>
      db
        .channel(`plan-run-${id}-${cardId}`)
        .on("postgres_changes",
          { event: "UPDATE", schema: "public", table: "simulation_runs", filter: `id=eq.${id}` },
          (payload: { new: Record<string, unknown> }) => apply(id, payload.new))
        .subscribe());
    return () => {
      cancelled = true;
      clearInterval(poll);
      channels.forEach((c: unknown) => db.removeChannel(c));
    };
  }, [key, cardId]);
  return rows;
}

const unique = (xs: Array<string | undefined>): string[] => [...new Set(xs.filter((x): x is string => Boolean(x)))];

export function PlanCard({ data, toolActivity, quiet }: { data: PlanPartData; toolActivity?: ReactNode; quiet?: boolean }) {
  const cardId = useId();
  const plan = usePlanRow(data, cardId);
  const waiting = useMemo(
    () => plan.steps.filter((s) => s.status === "awaiting_approval" || s.status === "awaiting_run"),
    [plan.steps],
  );
  // The failed step's card is read as well: the line points at a card only
  // when the card's own row says why (ui-F2), and it follows that row live.
  const failedOnCards = useMemo(() => plan.steps.filter((s) => s.status === "failed"), [plan.steps]);
  const bound = useBoundProposals(unique([...waiting, ...failedOnCards].map((s) => s.ref?.proposal_id)), cardId);

  // The runs each waiting step waits on. When the applied proposal lists
  // several runs AND the step's bound run is one of them, that list (so the
  // line can say "2 of 4"); otherwise the bound run alone.
  const stepRuns = useMemo(() => {
    const out: Record<string, ProcessRunRef[]> = {};
    for (const s of waiting) {
      if (s.status !== "awaiting_run" || !s.ref?.run_id) continue;
      const arms = s.ref.proposal_id ? bound[s.ref.proposal_id]?.arms ?? [] : [];
      out[s.id] = arms.length > 1 && arms.some((a) => a.run_id === s.ref!.run_id) ? arms : [{ run_id: s.ref.run_id }];
    }
    return out;
  }, [waiting, bound]);

  const runs = useRunRows(unique(Object.values(stepRuns).flatMap((refs) => refs.map((r) => r.run_id))), cardId);

  // Re-read the clock each minute, so "queued for N min" stays true while
  // the line is on screen (38(ai)). It moves no step.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // §21.4 run resume: the run a step is BOUND to reads done or failed. Called
  // on every read of the row; resumeOnRunTransition posts once per run id.
  useEffect(() => {
    if (!plan.thread_id) return;
    for (const s of waiting) {
      const runId = s.status === "awaiting_run" ? s.ref?.run_id : undefined;
      const status = runId ? runs[runId]?.status : undefined;
      if (runId && (status === "done" || status === "failed")) {
        resumeOnRunTransition(runId, plan.thread_id, plan.plan_id);
      }
    }
  }, [waiting, runs, plan.thread_id, plan.plan_id]);

  const proposals = useMemo(
    () => Object.fromEntries(Object.entries(bound).map(([id, p]) => [id, p.status])),
    [bound],
  );
  const applyErrors = useMemo(
    () => Object.fromEntries(Object.entries(bound).map(([id, p]) => [id, p.applyError])),
    [bound],
  );

  return (
    <ProcessLine
      plan={plan}
      runs={runs}
      stepRuns={stepRuns}
      proposals={proposals}
      applyErrors={applyErrors}
      now={now}
      toolActivity={toolActivity}
      quiet={quiet}
    />
  );
}
