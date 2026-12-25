/**
 * The replay of a saved conversation (ai-agents.md section 34): the stored
 * messages and no others, labelled, and nothing that asks, approves or runs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { ChatMessage } from "@/hooks/useProjectChat";
import { ChatReplay } from "@/components/intelligence/ChatReplay";
import { ProposalCardView } from "../ProposalCardView";
import {
  recordedOn, replayBack, replayFrame, replayNext, replayTick, replayTurns, REPLAY_START, type ReplayState, type ReplayTurn,
} from "@/lib/chat/replay";

const at = Date.UTC(2026, 11, 25, 12);
const msg = (id: string, role: "user" | "assistant", content: string, createdAt = at): ChatMessage => ({ id, role, content, createdAt });
const THREAD = [
  msg("u0", "user", "a question that failed"),
  msg("u1", "user", "what if S-CONN stops for 12 weeks"),
  msg("a1", "assistant", 'Choose: "run as validated" or "run as exploratory".'),
  msg("u2", "user", "run as validated"),
  msg("a2", "assistant", "The card is ready."),
  msg("a3", "assistant", "The run is finished."),
];
const turns = replayTurns(THREAD);

/** Runs the clock until the replay waits for a key. */
const settle = (s: ReplayState, over: ReplayTurn[] = turns): { state: ReplayState; ms: number } => {
  let ms = 0;
  for (let t = replayTick(s, over); t; t = replayTick(s, over)) { ms += t.after; s = t.to; }
  return { state: s, ms };
};

describe("the replay's steps", () => {
  it("pairs each question with its answer; a failed question is out, a follow-up answer stands alone", () => {
    expect(turns.map((t) => [t.question?.id ?? null, t.answer.id])).toEqual([["u1", "a1"], ["u2", "a2"], [null, "a3"]]);
  });
  it("played to its end it shows the stored messages, unchanged and in order", () => {
    let s = REPLAY_START;
    for (let i = 0; i < turns.length; i++) s = settle(replayNext(s, turns)).state;
    expect(replayFrame(s, turns)).toEqual({ messages: THREAD.slice(1), input: "", loading: false });
    expect(replayNext(s, turns)).toEqual(s);
  });
  it("types the question, sends it, waits, answers; no question takes long", () => {
    const typing = replayNext(REPLAY_START, turns);
    expect(replayFrame({ ...typing, typed: 7 }, turns)).toEqual({ messages: [], input: "what if", loading: false });
    expect(replayFrame({ ...typing, phase: "waiting" }, turns)).toMatchObject({ messages: [THREAD[1]], loading: true });
    const long = replayTurns([msg("u", "user", "x".repeat(2000)), msg("a", "assistant", "y")]);
    expect(settle(replayNext(REPLAY_START, long), long).ms).toBeLessThan(5000);
  });
  it("next in the middle finishes the turn; back undoes one", () => {
    const mid = replayNext(REPLAY_START, turns);
    expect(replayNext(mid, turns)).toEqual({ done: 1, phase: "idle", typed: 0 });
    expect(replayBack(mid)).toEqual(REPLAY_START);
    expect(replayBack({ done: 2, phase: "idle", typed: 0 }).done).toBe(1);
  });
  it("says when it was recorded", () => {
    expect(recordedOn(turns)).toBe("25 Dec 2026");
    expect(recordedOn(replayTurns([msg("a", "assistant", "x"), msg("b", "assistant", "y", at + 86_400_000)]))).toBe("25 Dec 2026 to 26 Dec 2026");
  });
});

describe("the replay on the page", () => {
  let onKey: (e: unknown) => void = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      addEventListener: (type: string, f: (e: unknown) => void) => { if (type === "keydown") onKey = f; },
      removeEventListener: () => {},
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  const words = (n: ReactTestInstance | string): string => (typeof n === "string" ? n : n.children.map(words).join(" ")).replace(/\s+/g, " ").trim();
  const by = (r: ReactTestRenderer, prop: string) => r.root.findAll((n) => typeof n.type === "string" && n.props[prop] !== undefined);
  const button = (r: ReactTestRenderer, name: string) => r.root.findAll((n) => n.type === "button" && (n.props["aria-label"] === name || words(n) === name))[0];
  // Each step sets the next timer, so the clock moves in small steps.
  const rest = () => { for (let i = 0; i < 130; i++) act(() => { vi.advanceTimersByTime(50); }); };
  const mount = (onExit = () => {}) => {
    let r!: ReactTestRenderer;
    act(() => { r = create(<MemoryRouter><ChatReplay messages={THREAD} onExit={onExit} agentId={null} userName="" threadMode="review" /></MemoryRouter>); });
    return r;
  };

  it("carries its label from the first frame to the last", () => {
    const r = mount();
    const label = () => words(by(r, "data-recorded")[0]);
    expect(label()).toBe("Recorded 25 Dec 2026 · waiting time shortened");
    for (let i = 0; i < 3; i++) {
      act(() => button(r, "Next").props.onClick());
      rest();
      expect(label()).toContain("Recorded 25 Dec 2026");
    }
    expect(words(r.root)).toContain("The run is finished.");
    expect(words(r.root)).not.toContain("a question that failed");
    expect(button(r, "Next").props.disabled).toBe(true);
  });
  it("a reply button plays the choice made then, and the other does nothing", () => {
    const r = mount();
    act(() => button(r, "Next").props.onClick());
    rest();
    act(() => button(r, "Run as exploratory").props.onClick());
    rest();
    expect(words(r.root)).not.toContain("The card is ready.");
    act(() => button(r, "Run as validated").props.onClick());
    rest();
    expect(words(r.root)).toContain("The card is ready.");
  });
  it("Escape leaves the replay and nothing else; right arrow plays", () => {
    const onExit = vi.fn();
    const r = mount(onExit);
    const press = (key: string) => {
      const e = { key, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
      act(() => onKey(e));
      return e;
    };
    press("ArrowRight");
    rest();
    expect(words(r.root)).toContain("1 / 3");
    expect(press("Escape").stopImmediatePropagation).toHaveBeenCalled();
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});

it("a card waiting for approval offers no button in a replay", () => {
  const card = {
    id: "p", title: "Run it", agent: "Experiment Designer", agentId: "experiment-designer",
    artifactType: "parameter_changeset", provenance: "", status: "proposed", rows: [], citations: [],
  };
  const buttons = (readOnly: boolean) => {
    let r!: ReactTestRenderer;
    act(() => { r = create(<ProposalCardView proposal={card as never} onApprove={() => {}} onReject={() => {}} onRetry={() => {}} readOnly={readOnly} />); });
    return r.root.findAll((n) => n.type === "button").length;
  };
  expect(buttons(false)).toBe(2);
  expect(buttons(true)).toBe(0);
});
