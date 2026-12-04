/**
 * PlanCard — the CONNECTED plan line (ai-agents.md §21.2, §21.4, §30.6).
 *
 * The view is `ProcessLine` and has its own tests. What is held here is what
 * the wrapper owns whether or not the step list is open: it reads the plan
 * row, the bound proposal and the run rows the proposal lists; the line says
 * "n of N" from those rows; and when the run a step is bound to completes, ONE
 * resume is posted — not a second one on the next completion event, and not
 * a second one from the minute re-read (§30.5 DF-14).
 *
 * The database is a hand-rolled fake: the three reads the card makes and the
 * realtime handlers it registers, which the test fires by hand.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

type Row = Record<string, unknown>;
type Handler = (payload: { new: Row }) => void;

const state = vi.hoisted(() => ({
  plan: null as Record<string, unknown> | null,
  proposals: {} as Record<string, Record<string, unknown>>,
  runs: {} as Record<string, Record<string, unknown>>,
  handlers: {} as Record<string, Array<(payload: { new: Record<string, unknown> }) => void>>,
  channels: [] as string[],
  removed: 0,
}));

vi.mock("@/integrations/supabase/client", () => {
  const tableRows = (table: string) => (table === "proposals" ? state.proposals : state.runs);
  return {
    supabase: {
      rpc: async () => ({ data: state.plan ? [state.plan] : [], error: null }),
      from: (table: string) => ({
        select: () => ({
          eq: (_column: string, id: string) => ({
            maybeSingle: async () => ({ data: tableRows(table)[id] ?? null }),
          }),
        }),
      }),
      channel: (name: string) => {
        state.channels.push(name);
        const channel = {
          on: (_event: string, filter: { table: string; filter: string }, cb: (payload: { new: Record<string, unknown> }) => void) => {
            const key = filter.table + ":" + filter.filter;
            (state.handlers[key] ??= []).push(cb);
            return channel;
          },
          subscribe: () => channel,
        };
        return channel;
      },
      removeChannel: () => {
        state.removed += 1;
      },
    },
  };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));

import { PlanCard, type PlanPartData } from "../PlanCard";
import { _resetPlanResumeState, registerPlanResumePoster } from "@/lib/chat/planResume";
import { NOW, PROCESS_FIXTURES, PROPOSAL_ID } from "../parts/__fixtures__/process";

const THREAD = "thread-1";
const fixture = PROCESS_FIXTURES.runningTwoOfFour;
const snapshot = fixture.plan as PlanPartData;
const planRow = (steps = snapshot.steps, status = "active"): Row => ({
  id: snapshot.plan_id,
  title: snapshot.title,
  status,
  steps,
  thread_id: THREAD,
});

const emit = (table: string, id: string, row: Row) => {
  const handlers: Handler[] = state.handlers[table + ":id=eq." + id] ?? [];
  act(() => handlers.forEach((h) => h({ new: row })));
};

function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}
const lineOf = (view: ReactTestRenderer) => textIn(view.root.findByProps({ "data-process-line": "" }));

async function mount(): Promise<ReactTestRenderer> {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(<PlanCard data={snapshot} />);
  });
  // The reads resolve in two rounds: the plan row, then the rows it names.
  await act(async () => {});
  await act(async () => {});
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  _resetPlanResumeState();
  state.plan = planRow();
  state.proposals = {
    [PROPOSAL_ID]: { id: PROPOSAL_ID, status: "applied", applied_result: { run_id: "run-d", arms: fixture.stepRuns!.run } },
  };
  state.runs = Object.fromEntries(Object.entries(fixture.runs!).map(([id, r]) => [id, { id, ...r }]));
  state.handlers = {};
  state.channels = [];
  state.removed = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the connected plan line", () => {
  it("is one collapsed line, and says n of N from the runs the applied proposal lists", async () => {
    const view = await mount();
    expect(lineOf(view)).toBe("Running 2 of 4 · run dispatched — 12/30 replications");
    expect(view.root.findByType("button").props["aria-expanded"]).toBe(false);
    expect(view.root.findAllByType("ol")).toHaveLength(0);
    act(() => view.unmount());
  });

  it("the count follows the run rows as they move — a realtime UPDATE, not a timer", async () => {
    const view = await mount();
    emit("simulation_runs", "run-b", { id: "run-b", ...fixture.runs!["run-b"], status: "done", rep_count_done: 30 });
    emit("simulation_runs", "run-c", { id: "run-c", ...fixture.runs!["run-c"], status: "running", rep_count_done: 7, started_at: new Date(NOW).toISOString() });
    expect(lineOf(view)).toBe("Running 3 of 4 · run dispatched — 7/30 replications");
    act(() => view.unmount());
  });

  it("without arms on the proposal it waits on the bound run alone", async () => {
    state.proposals[PROPOSAL_ID].applied_result = { run_id: "run-d" };
    const view = await mount();
    expect(lineOf(view)).toBe("Run queued · run dispatched — 0/30 replications");
    act(() => view.unmount());
  });

  it("follows the plan row by realtime: done is a quiet line", async () => {
    const view = await mount();
    emit("chat_plans", snapshot.plan_id, planRow(snapshot.steps.map((s) => ({ ...s, status: "done" })), "done"));
    expect(textIn(view.root.findByType("button"))).toBe("Done · 3 steps");
    act(() => view.unmount());
  });

  it("gives every channel its own name, so two cards of one plan do not share a subscription", async () => {
    const a = await mount();
    const first = [...state.channels];
    const b = await mount();
    const second = state.channels.slice(first.length);
    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBe(first.length);
    expect(second.filter((name) => first.includes(name))).toEqual([]);
    act(() => {
      a.unmount();
      b.unmount();
    });
    expect(state.removed).toBe(first.length + second.length);
  });
});

// ui-F2: a step that failed on its card points at the card only when the
// card says why. The wrapper reads the FAILED step's card too — its status
// and its apply_error — and follows it live, so the line changes the moment
// the server stores a reason on the card.
describe("a step that failed on its proposal card", () => {
  const QUOTA = "Daily agent-run quota: this card does not fit: 8 of 10 runs used today, and it starts 4";
  const failedSteps = () =>
    snapshot.steps.map((s) =>
      s.status === "awaiting_run" ? { ...s, status: "failed", ref: { proposal_id: PROPOSAL_ID }, note: QUOTA } : s,
    );

  it("prints the step's reason while the card has none, and points to the card once it has one", async () => {
    state.plan = planRow(failedSteps(), "failed");
    // What the daily-quota refusal leaves: approved, no apply_error.
    state.proposals = { [PROPOSAL_ID]: { id: PROPOSAL_ID, status: "approved", apply_error: null, applied_result: null } };
    const view = await mount();
    expect(lineOf(view)).toBe("Failed · " + QUOTA);
    emit("proposals", PROPOSAL_ID, {
      id: PROPOSAL_ID,
      status: "approved",
      apply_error: "quota_exceeded: Organization capacity: 3 of 3 runs in flight",
      applied_result: null,
    });
    expect(lineOf(view)).toBe("Failed · the proposal card says why");
    act(() => view.unmount());
  });
});

describe("resume when the bound run completes (§21.4, DF-14)", () => {
  const done = { id: "run-d", status: "done", rep_count_done: 30, rep_count_target: 30, created_at: null, started_at: null };

  it("posts nothing while the bound run is still open", async () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    // Another arm finishing is not the bound run finishing.
    emit("simulation_runs", "run-b", { id: "run-b", ...fixture.runs!["run-b"], status: "done", rep_count_done: 30 });
    expect(poster).not.toHaveBeenCalled();
    act(() => view.unmount());
  });

  it("posts the resume ONCE when the bound run completes, and not again on a second completion event", async () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    emit("simulation_runs", "run-d", done);
    expect(poster).toHaveBeenCalledTimes(1);
    expect(poster).toHaveBeenCalledWith(snapshot.plan_id);
    // The same completion, delivered again.
    emit("simulation_runs", "run-d", done);
    emit("simulation_runs", "run-d", { ...done });
    expect(poster).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
  });

  it("the minute re-read of a finished run does not post it again", async () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    emit("simulation_runs", "run-d", done);
    state.runs["run-d"] = done;
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await act(async () => {});
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await act(async () => {});
    expect(poster).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
  });

  it("a failed run resumes too, once — the plan has to hear that it failed", async () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    emit("simulation_runs", "run-d", { ...done, status: "failed", rep_count_done: 0 });
    emit("simulation_runs", "run-d", { ...done, status: "failed", rep_count_done: 0 });
    expect(poster).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
  });

  it("a run that finished while the tab was closed resumes once on the first read, with the list still closed", async () => {
    state.runs["run-d"] = done;
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    expect(poster).toHaveBeenCalledTimes(1);
    expect(view.root.findByType("button").props["aria-expanded"]).toBe(false);
    emit("simulation_runs", "run-d", done);
    expect(poster).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
  });

  it("a finished plan posts nothing, even when its part's snapshot still says it waits", async () => {
    // The part is a snapshot from when the plan waited; the ROW says done.
    state.plan = planRow(snapshot.steps.map((s) => ({ ...s, status: "done" })), "done");
    state.runs["run-d"] = done;
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    const view = await mount();
    expect(poster).not.toHaveBeenCalled();
    expect(textIn(view.root.findByType("button"))).toBe("Done · 3 steps");
    // What the snapshot made it watch is let go once the row is read.
    const transient = state.channels.filter((name) => name.startsWith("plan-run-") || name.startsWith("plan-proposal-"));
    expect(state.removed).toBe(transient.length);
    act(() => view.unmount());
  });
});
