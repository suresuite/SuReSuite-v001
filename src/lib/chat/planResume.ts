/**
 * §21.4 client resume plumbing (ai-agents.md, Phase H3): resumes are
 * CLIENT-caused turns — no server-side timer, queue, or background
 * continuation exists (D2/Q33). Two triggers post them:
 *
 *  1. the proposal card's approve flow (useProposals.tsx), after the apply
 *     response carries applied_result.run_id and the bound plan step has
 *     been advanced to awaiting_run;
 *  2. the run row reading done/failed (PlanCard's subscription and its
 *     minute re-read) — ONE auto-resume per run id; once posted, further
 *     completion events are no-ops.
 *
 * The active chat surface registers a poster per SERVER thread id
 * (useProjectChat); a trigger with no registered poster is a no-op — a
 * closed browser simply delays resume until the user returns (§21.4: the
 * plan and run are server state; nothing is lost).
 */

export type PlanResumePoster = (planId: string) => void | Promise<void>;

const posters = new Map<string, PlanResumePoster>();
const resumedRuns = new Set<string>();

/** Register the chat surface's resume poster for a server thread id.
 * Returns the unregister cleanup. Last registration wins (one visible chat
 * surface per thread). */
export function registerPlanResumePoster(serverThreadId: string, poster: PlanResumePoster): () => void {
  posters.set(serverThreadId, poster);
  return () => {
    if (posters.get(serverThreadId) === poster) posters.delete(serverThreadId);
  };
}

/** Post one resume turn into the thread's chat surface. Returns false when
 * no surface is mounted for that thread (the reload path recovers: the
 * checklist is server state and the next visit resumes). */
export function postPlanResume(serverThreadId: string, planId: string): boolean {
  const poster = posters.get(serverThreadId);
  if (!poster) return false;
  void poster(planId);
  return true;
}

/** §21.4 run resume: ONE auto-resume per run id. Safe to call from every
 * realtime event and every re-read of the row — once a resume for a run has
 * been POSTED, repeats are no-ops (§30.5 DF-14: a second completion event
 * posts nothing).
 *
 * A run is spent only when its resume was actually handed to a chat surface.
 * A call that finds no poster (the tab was reopened and the plan line read
 * the finished run before the thread registered its poster) spends nothing:
 * the next read of the row posts it. Marking the run first, as this did
 * before Phase D, turned that race into an answer that never arrived.
 * Returns true when this call posted the resume. */
export function resumeOnRunTransition(runId: string, serverThreadId: string, planId: string): boolean {
  if (resumedRuns.has(runId)) return false;
  if (!postPlanResume(serverThreadId, planId)) return false;
  resumedRuns.add(runId);
  return true;
}

/** Test seam. */
export function _resetPlanResumeState(): void {
  posters.clear();
  resumedRuns.clear();
}
