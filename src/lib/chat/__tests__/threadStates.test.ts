/**
 * The thread list's "Needs you" and "Running" (lib/chat/threadStates.ts):
 * read from the live plan ROW, never inferred.
 */
import { describe, expect, it } from "vitest";
import { THREAD_STATE_WORDS, threadStateOfPlan, threadStates } from "../threadStates";

const step = (id: string, status: string) => ({ id, label: id, status });
const plan = (thread_id: string, status: string, statuses: string[], updated_at = "2026-12-05T10:00:00Z") => ({
  thread_id,
  status,
  steps: statuses.map((s, i) => step("s" + i, s)),
  updated_at,
});

describe("a thread's state is its live plan row's", () => {
  it("a step awaiting approval is 'needs you'; a step awaiting a run is 'running'", () => {
    expect(threadStateOfPlan(plan("t", "active", ["done", "awaiting_approval", "pending"]))).toBe("needs_you");
    expect(threadStateOfPlan(plan("t", "active", ["done", "awaiting_run", "pending"]))).toBe("running");
  });

  it("claims nothing for a plan that waits on nothing, or that is not live", () => {
    expect(threadStateOfPlan(plan("t", "active", ["active", "pending", "pending"]))).toBeNull();
    expect(threadStateOfPlan(plan("t", "active", ["done", "failed", "pending"]))).toBeNull();
    for (const closed of ["done", "failed", "abandoned", "expired"]) {
      // A closed row's steps are history, not a state the thread is in.
      expect(threadStateOfPlan(plan("t", closed, ["done", "awaiting_approval", "pending"]))).toBeNull();
    }
    expect(threadStateOfPlan({ status: "active", steps: null })).toBeNull();
    expect(threadStateOfPlan({ status: "active", steps: [null, 3, "x"] })).toBeNull();
  });

  it("'needs you' is never hidden behind 'running'", () => {
    expect(threadStateOfPlan(plan("t", "active", ["awaiting_run", "awaiting_approval"]))).toBe("needs_you");
  });

  it("per thread, the row written last speaks; a thread with no state is absent", () => {
    const states = threadStates([
      plan("a", "active", ["done", "awaiting_approval"], "2026-12-05T09:00:00Z"),
      plan("a", "active", ["done", "awaiting_run"], "2026-12-05T10:00:00Z"),
      plan("b", "active", ["done", "awaiting_approval"]),
      plan("c", "active", ["active", "pending"]),
    ]);
    expect(states).toEqual({ a: "running", b: "needs_you" });
  });

  it("the line under a title is the process line's own words", () => {
    expect(THREAD_STATE_WORDS.needs_you.line).toBe("Waiting for your approval");
    expect(THREAD_STATE_WORDS.needs_you.group).toBe("Needs you");
    expect(THREAD_STATE_WORDS.running.group).toBe("Running");
  });
});
