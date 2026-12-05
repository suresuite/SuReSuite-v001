/**
 * The process line (ai-agents.md §30.6, §21.2), as a pure view.
 *
 * What is held here: the line prints the state the plan row and the run rows
 * report, in those words, and nothing a clock made up; it is ONE line,
 * collapsed by default, with the step list one click down; the status is
 * always a printed word and the state is announced politely.
 *
 * Every state comes from `__fixtures__/process.ts`. vitest runs in node with
 * no DOM, so the view is mounted with react-test-renderer.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { InFlightLine, ProcessLine } from "../ProcessLine";
import { CARD_OWNS_REASON, isFinishedPlanPart, summarizeProcess, type ProcessLineProps } from "../processSummary";
import { NOW, PROCESS_FIXTURES, PROPOSAL_ID } from "../__fixtures__/process";

const { awaitingApproval, queued, running, runningTwoOfFour, staleQueued, failed, failedOnCard, done } = PROCESS_FIXTURES;

function mount(props: ProcessLineProps): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<ProcessLine {...props} />);
  });
  return view;
}

function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}

const lineOf = (view: ReactTestRenderer) => view.root.findByProps({ "data-process-line": "" });
const toggleOf = (view: ReactTestRenderer) => view.root.findByType("button");
const allText = (view: ReactTestRenderer) => textIn(view.root);

/** The words a step-by-clock indicator would print. None may ever appear. */
const INVENTED = /\bread\b|reading|thinking|analy[sz]ing|elapsed|validated/i;

afterEach(() => {
  vi.useRealTimers();
});

describe("the line prints exactly what was reported", () => {
  it("awaiting approval: the state, and the step it is", () => {
    const view = mount(awaitingApproval);
    expect(textIn(lineOf(view))).toBe("Waiting for your approval");
    expect(textIn(toggleOf(view))).toBe("Waiting for your approvalstep 2 of 3");
    expect(view.root.findByProps({ role: "region" }).props["data-process-state"]).toBe("awaiting_approval");
  });

  it("awaiting approval: the bound card's own status is printed once it is anything but waiting", () => {
    const view = mount({ ...awaitingApproval, proposals: { [PROPOSAL_ID]: "expired" } });
    expect(textIn(lineOf(view))).toBe("Waiting for your approval · proposal: expired");
  });

  it("queued: what the run row says, in runLiveness's words", () => {
    expect(textIn(lineOf(mount(queued)))).toBe("Run queued · run dispatched — 0/30 replications");
  });

  it("running: the row's own replication count", () => {
    expect(textIn(lineOf(mount(running)))).toBe("Running · run dispatched — 12/30 replications");
  });

  it("running n of N: the count is a count of the run rows read", () => {
    expect(textIn(lineOf(mount(runningTwoOfFour)))).toBe("Running 2 of 4 · run dispatched — 12/30 replications");
    // One more row reads done: the count moves because a ROW moved.
    const next = mount({
      ...runningTwoOfFour,
      runs: {
        ...runningTwoOfFour.runs,
        "run-b": { ...runningTwoOfFour.runs!["run-b"]!, status: "done", rep_count_done: 30 },
        "run-c": { ...runningTwoOfFour.runs!["run-c"]!, status: "running", rep_count_done: 4, started_at: new Date(NOW - 60_000).toISOString() },
      },
    });
    expect(textIn(lineOf(next))).toBe("Running 3 of 4 · run dispatched — 4/30 replications");
  });

  it("running n of N: the clock alone moves no count and no step", () => {
    const later = summarizeProcess({ ...runningTwoOfFour, now: NOW + 20 * 60_000 });
    expect(later.state).toBe("Running 2 of 4");
    expect(later.position).toBe("step 2 of 3");
    expect(later.details.map((d) => d.text)).toEqual(["run dispatched — 12/30 replications"]);
  });

  it("a run row that has not been read is not counted and not described", () => {
    const view = mount({ ...runningTwoOfFour, runs: { "run-a": runningTwoOfFour.runs!["run-a"] } });
    expect(textIn(lineOf(view))).toBe("Waiting on 4 runs");
    expect(textIn(lineOf(mount({ ...queued, runs: {} })))).toBe("Waiting on the run");
  });

  it("stale-queued: the run row's own complaint, flagged as not moving", () => {
    const view = mount(staleQueued);
    expect(textIn(lineOf(view))).toBe(
      "Run 1 of 4 queued · queued for 14 min — the simulation worker hasn't started this run",
    );
    const summary = summarizeProcess(staleQueued);
    expect(summary.details[0].alert).toBe(true);
  });

  it("failed on its proposal card: the line says it failed and points to the card, which owns the reason", () => {
    const view = mount(failedOnCard);
    // The card prints the quota reason beside Retry (§4.6). The line prints
    // fixed words that point there — never the reason a second time.
    expect(textIn(lineOf(view))).toBe("Failed · " + CARD_OWNS_REASON);
    expect(textIn(lineOf(view))).not.toContain("quota");
    // The failed step's label describes the step, not its state; between
    // "Failed" and the pointer it read as a state. It is not on the line.
    expect(textIn(lineOf(view))).not.toContain("once you approve");
    expect(view.root.findByProps({ role: "region" }).props["data-process-state"]).toBe("failed");
    // One click down: the step, its own status word and the same pointer —
    // the opened list does not restate the reason either.
    act(() => {
      toggleOf(view).props.onClick();
    });
    expect(allText(view)).toContain("Run it once you approvefailed — " + CARD_OWNS_REASON);
    expect(allText(view)).not.toContain("quota");
  });

  it("failed on its proposal card with no note: the same fixed words — the line invents no reason", () => {
    const steps = failedOnCard.plan.steps.map((s) => (s.status === "failed" ? { ...s, note: undefined } : s));
    const view = mount({ ...failedOnCard, plan: { ...failedOnCard.plan, steps } });
    expect(textIn(lineOf(view))).toBe("Failed · " + CARD_OWNS_REASON);
  });

  // ui-F2: the daily quota refuses an apply and writes nothing to the card,
  // which stays approved with no apply_error and says "applying…". Pointing
  // at it sent the reader to a card that does not say why; the step's note
  // is the only place the reason is kept, so the line prints it.
  it("failed by the daily quota, which leaves the card approved with no apply_error: the line prints the reason", () => {
    const view = mount(failed);
    const note = failed.plan.steps.find((s) => s.status === "failed")!.note!;
    expect(textIn(lineOf(view))).toBe("Failed · " + note);
    expect(textIn(lineOf(view))).not.toContain(CARD_OWNS_REASON);
    expect(summarizeProcess(failed).details[0].alert).toBe(true);
    act(() => {
      toggleOf(view).props.onClick();
    });
    expect(allText(view)).toContain("Run it once you approvefailed — " + note);
  });

  it("failed on a card the line has not read: the reason as the server wrote it, never a pointer it cannot check", () => {
    const view = mount({ ...failed, proposals: undefined });
    expect(textIn(lineOf(view))).toBe("Failed · " + failed.plan.steps.find((s) => s.status === "failed")!.note);
  });

  it("failed on a card that was rejected or expired: the card says which, so the line points to it", () => {
    for (const status of ["rejected", "expired"]) {
      const steps = failed.plan.steps.map((s) => (s.status === "failed" ? { ...s, note: "rejected" } : s));
      const view = mount({ ...failed, plan: { ...failed.plan, steps }, proposals: { [PROPOSAL_ID]: status } });
      expect(textIn(lineOf(view))).toBe("Failed · " + CARD_OWNS_REASON);
    }
  });

  it("failed off any card: the status word and the reason, as the server wrote it", () => {
    const steps = failed.plan.steps.map((s) =>
      s.status === "failed" ? { ...s, ref: undefined, note: "the worker refused the run" } : s,
    );
    const view = mount({ ...failed, plan: { ...failed.plan, steps } });
    expect(textIn(lineOf(view))).toBe("Failed · the worker refused the run");
    expect(summarizeProcess({ ...failed, plan: { ...failed.plan, steps } }).details[0].alert).toBe(true);
  });

  it("failed off any card with no reason given: the line names the step that failed", () => {
    const steps = failed.plan.steps.map((s) => (s.status === "failed" ? { ...s, ref: undefined, note: undefined } : s));
    const view = mount({ ...failed, plan: { ...failed.plan, steps } });
    expect(textIn(lineOf(view))).toBe("Failed · Run it once you approve");
  });

  it("done: the word and the step count, as a secondary line", () => {
    const view = mount(done);
    expect(textIn(toggleOf(view))).toBe("Done · 3 steps");
    expect(summarizeProcess(done).secondary).toBe(true);
    // Finished, it is a quiet line: no rail, no box.
    expect(String(view.root.findByProps({ role: "region" }).props.className)).not.toContain("border-l-indigo");
    expect(String(view.root.findByProps({ role: "region" }).props.className)).not.toContain("rounded");
  });

  it("an abandoned or expired plan says so in the row's own word", () => {
    expect(summarizeProcess({ ...done, plan: { ...done.plan, status: "expired" } }).state).toBe("Expired");
    expect(summarizeProcess({ ...done, plan: { ...done.plan, status: "abandoned" } }).state).toBe("Abandoned");
  });

  it("no state prints a word a step-by-clock indicator would", () => {
    for (const props of Object.values(PROCESS_FIXTURES)) {
      const view = mount(props);
      expect(allText(view)).not.toMatch(INVENTED);
      act(() => toggleOf(view).props.onClick());
      expect(allText(view)).not.toMatch(INVENTED);
    }
  });

  it("the server's bookkeeping note is never printed as a reason", () => {
    const view = mount(runningTwoOfFour);
    act(() => toggleOf(view).props.onClick());
    expect(allText(view)).not.toContain("skill:");
  });
});

describe("one line, the step list one click down", () => {
  it("is collapsed by default in every state: aria-expanded false and no step list", () => {
    for (const props of Object.values(PROCESS_FIXTURES)) {
      const view = mount(props);
      expect(toggleOf(view).props["aria-expanded"]).toBe(false);
      expect(view.root.findAllByType("ol")).toHaveLength(0);
      expect(view.root.findAllByType("button")).toHaveLength(1);
    }
  });

  it("in flight, a stepper shows one segment per step the plan row reports, toned by that row's status word", () => {
    for (const props of Object.values(PROCESS_FIXTURES)) {
      const view = mount(props);
      const stepper = view.root.findAll((n) => typeof n.type === "string" && n.props["data-stepper"] !== undefined);
      const finished = summarizeProcess(props).secondary;
      // Finished, the line steps back and draws no stepper.
      expect(stepper).toHaveLength(finished ? 0 : 1);
      if (finished) continue;
      // It repeats the words of the line and the list: hidden from assistive technology.
      expect(stepper[0].props["aria-hidden"]).toBe("true");
      const segments = stepper[0].findAll((n) => typeof n.type === "string" && n.props["data-step-status"] !== undefined);
      expect(segments.map((n) => n.props["data-step-status"])).toEqual(props.plan.steps.map((s) => s.status));
      // Each segment carries the step's own label, as the row has it.
      expect(segments.map(textIn)).toEqual(props.plan.steps.map((s) => s.label));
    }
  });

  it("opens to the full step list, each step with its printed status word", () => {
    const view = mount(runningTwoOfFour);
    act(() => toggleOf(view).props.onClick());
    const toggle = toggleOf(view);
    expect(toggle.props["aria-expanded"]).toBe(true);
    const panel = view.root.findByProps({ id: toggle.props["aria-controls"] });
    const steps = panel.findAllByType("li").map(textIn);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toBe("Look for a finished run that already answers itdone");
    expect(steps[1]).toContain("Run it once you approveawaiting run");
    expect(steps[2]).toBe("Answer from the resultspending");
    // Every run the applied proposal lists, with what ITS row says.
    expect(steps[1]).toContain("run 1 of 4 · S1 down, no response · run done — 30/30 replications");
    expect(steps[1]).toContain("run 2 of 4 · Dual-source S1's two critical parts · run dispatched — 12/30 replications");
    expect(steps[1]).toContain("run 4 of 4 · Safety stock +2 weeks · run dispatched — 0/30 replications");
    expect(textIn(panel)).toContain("plan active");
  });

  it("closes again", () => {
    const view = mount(done);
    act(() => toggleOf(view).props.onClick());
    expect(view.root.findAllByType("ol")).toHaveLength(1);
    act(() => toggleOf(view).props.onClick());
    expect(view.root.findAllByType("ol")).toHaveLength(0);
    expect(toggleOf(view).props["aria-expanded"]).toBe(false);
  });

  it("announces politely: the state on the line, the steps in the list", () => {
    const view = mount(awaitingApproval);
    expect(lineOf(view).props["aria-live"]).toBe("polite");
    expect(view.root.findByProps({ role: "region" }).props["aria-label"]).toBe(
      "Plan: What should we do if S1 fails for four weeks?",
    );
    act(() => toggleOf(view).props.onClick());
    expect(view.root.findByType("ol").props["aria-live"]).toBe("polite");
  });

  it("waiting is a visible state and never a spinner: nothing animates", () => {
    for (const props of Object.values(PROCESS_FIXTURES)) {
      const view = mount(props);
      act(() => toggleOf(view).props.onClick());
      const animated = view.root.findAll((n) => typeof n.props.className === "string" && /animate-/.test(n.props.className));
      expect(animated).toHaveLength(0);
    }
  });

  it("has a 44px target on the phone and wraps instead of truncating", () => {
    const view = mount(staleQueued);
    expect(String(toggleOf(view).props.className)).toContain("min-h-11");
    const clipped = view.root.findAll((n) => typeof n.props.className === "string" && /\btruncate\b|line-clamp/.test(n.props.className));
    expect(clipped).toHaveLength(0);
  });
});

describe("a finished plan folds into its brief; a waiting one does not", () => {
  it("only a plan part whose snapshot says done folds", () => {
    expect(isFinishedPlanPart({ kind: "plan", data: done.plan })).toBe(true);
    expect(isFinishedPlanPart({ kind: "plan", data: awaitingApproval.plan })).toBe(false);
    expect(isFinishedPlanPart({ kind: "plan", data: failed.plan })).toBe(false);
    expect(isFinishedPlanPart({ kind: "table", data: { status: "done" } })).toBe(false);
    expect(isFinishedPlanPart({ kind: "plan" })).toBe(false);
  });
});

describe("the in-flight line", () => {
  it("says only that it is working, and the seconds that really passed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let view!: ReactTestRenderer;
    act(() => {
      view = create(<InFlightLine startedAt={NOW - 12_000} />);
    });
    expect(textIn(view.root)).toBe("Working on it12 s");
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(textIn(view.root)).toBe("Working on it15 s");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(textIn(view.root)).toBe("Working on it1 min 15 s");
    act(() => view.unmount());
  });

  it("names no step, however long the turn runs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let view!: ReactTestRenderer;
    act(() => {
      view = create(<InFlightLine />);
    });
    for (const ms of [0, 6_000, 6_000, 30_000, 120_000]) {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
      // The words never change; only the clock reading does.
      expect(textIn(view.root).replace(/[0-9]+ min |[0-9]+ s$/g, "")).toBe("Working on it");
      expect(textIn(view.root)).not.toMatch(INVENTED);
      expect(view.root.findAllByType("li")).toHaveLength(0);
    }
    expect(view.root.findByProps({ role: "status" }).children).toEqual(["Working on it"]);
    act(() => view.unmount());
  });
});
