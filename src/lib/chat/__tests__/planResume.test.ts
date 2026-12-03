/**
 * §21.4 run resume — pinned idempotent (ai-agents.md §30.5 scenario DF-14:
 * "the answer appears once, with no second question; a second completion
 * event posts nothing").
 *
 * The plan line calls `resumeOnRunTransition` on EVERY read of a finished run
 * row — the realtime UPDATE, and the minute re-read that exists because the
 * UPDATE is not guaranteed to arrive. So the function, not its caller, is
 * what makes the resume happen once.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  _resetPlanResumeState,
  postPlanResume,
  registerPlanResumePoster,
  resumeOnRunTransition,
} from "../planResume";

const THREAD = "thread-1";
const PLAN = "plan-1";

beforeEach(() => {
  _resetPlanResumeState();
});

describe("resumeOnRunTransition", () => {
  it("posts ONE resume when a run completes", () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(true);
    expect(poster).toHaveBeenCalledTimes(1);
    expect(poster).toHaveBeenCalledWith(PLAN);
  });

  it("a second completion event for the same run posts nothing (DF-14)", () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    resumeOnRunTransition("run-a", THREAD, PLAN);
    // The realtime UPDATE, then the minute re-read, then another UPDATE.
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(false);
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(false);
    expect(poster).toHaveBeenCalledTimes(1);
  });

  it("another run of the same plan resumes once of its own (a study waits on one arm after another)", () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    resumeOnRunTransition("run-a", THREAD, PLAN);
    resumeOnRunTransition("run-b", THREAD, PLAN);
    resumeOnRunTransition("run-b", THREAD, PLAN);
    expect(poster).toHaveBeenCalledTimes(2);
  });

  it("with no chat surface mounted nothing is posted — and the run is NOT spent", () => {
    // The tab was reopened: the plan line read the finished run before the
    // thread registered its poster.
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(false);
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    // The next read of the row posts the resume: once.
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(true);
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(false);
    expect(poster).toHaveBeenCalledTimes(1);
  });

  it("a poster for another thread is not this thread's", () => {
    const other = vi.fn();
    registerPlanResumePoster("thread-2", other);
    expect(resumeOnRunTransition("run-a", THREAD, PLAN)).toBe(false);
    expect(other).not.toHaveBeenCalled();
  });
});

describe("the poster registry", () => {
  it("the last registration wins, and unregistering an older one leaves it", () => {
    const first = vi.fn();
    const second = vi.fn();
    const unregisterFirst = registerPlanResumePoster(THREAD, first);
    registerPlanResumePoster(THREAD, second);
    unregisterFirst();
    expect(postPlanResume(THREAD, PLAN)).toBe(true);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(PLAN);
  });

  it("returns false when no surface is mounted for the thread", () => {
    expect(postPlanResume(THREAD, PLAN)).toBe(false);
  });
});
