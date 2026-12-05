/**
 * What the thread list says about a thread's live plan (ai-agents.md §14.2,
 * §21.2; owner design 2026-12-05: the list leads with "Needs you" and
 * "Running").
 *
 * THE LAW OF THIS FILE is the process line's (processSummary.ts): every word
 * is a state somebody reported. A thread is "needs you" when its live plan
 * ROW has a step whose status is `awaiting_approval`, and "running" when one
 * is `awaiting_run` — read from `chat_plans`, never inferred from messages,
 * a clock or a run the list has not read. A thread with no live plan, or one
 * whose plan waits on nothing, is in neither group and the list makes no
 * claim about it.
 */

export type ThreadState = "needs_you" | "running";

/** A `chat_plans` row, as the list reads it. */
export interface ThreadPlanRow {
  thread_id: string;
  status: string;
  steps: unknown;
  updated_at?: string | null;
}

/** The group heading and the line under the thread's title, by state. The
 * line is the process line's own words for the same step status. */
export const THREAD_STATE_WORDS: Record<ThreadState, { group: string; line: string }> = {
  needs_you: { group: "Needs you", line: "Waiting for your approval" },
  running: { group: "Running", line: "Waiting on runs" },
};

/** The order the groups are listed in: what needs the reader first. */
export const THREAD_STATE_ORDER: ThreadState[] = ["needs_you", "running"];

/** The state one plan row reports, or null when it reports neither. */
export function threadStateOfPlan(row: Pick<ThreadPlanRow, "status" | "steps">): ThreadState | null {
  if (row.status !== "active" || !Array.isArray(row.steps)) return null;
  const statuses = (row.steps as Array<{ status?: unknown }>).map((s) => (s && typeof s === "object" ? s.status : null));
  if (statuses.includes("awaiting_approval")) return "needs_you";
  if (statuses.includes("awaiting_run")) return "running";
  return null;
}

/**
 * Each thread's state from the plan rows read for it. A thread has one live
 * plan (§21.1 rule 1); should two rows ever be read as active, the one
 * written last speaks, and "needs you" never hides behind "running".
 */
export function threadStates(rows: ThreadPlanRow[]): Record<string, ThreadState> {
  const latest = new Map<string, ThreadPlanRow>();
  for (const row of rows) {
    if (!row || typeof row.thread_id !== "string") continue;
    const seen = latest.get(row.thread_id);
    if (!seen || String(row.updated_at ?? "") > String(seen.updated_at ?? "")) latest.set(row.thread_id, row);
  }
  const out: Record<string, ThreadState> = {};
  for (const [threadId, row] of latest) {
    const state = threadStateOfPlan(row);
    if (state) out[threadId] = state;
  }
  return out;
}
