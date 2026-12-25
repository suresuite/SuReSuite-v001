/**
 * Replay of a saved conversation (ai-agents.md section 34).
 *
 * The thread's own stored messages, shown again one question at a time. It
 * asks no model and starts no run: every word and figure is the one that was
 * answered then. Only the waiting is shortened, and the replay bar says so
 * for as long as a replay is on screen.
 */
import type { ChatMessage } from "@/hooks/useProjectChat";

/** One question with its answer. A turn the assistant took by itself (the
 *  answer that follows a finished run) has no question. */
export interface ReplayTurn {
  question: ChatMessage | null;
  answer: ChatMessage;
}

/** A question that got no answer (a failed turn) is left out. */
export function replayTurns(messages: readonly ChatMessage[]): ReplayTurn[] {
  const out: ReplayTurn[] = [];
  let question: ChatMessage | null = null;
  for (const m of messages) {
    if (m.role === "user") question = m;
    else {
      out.push({ question, answer: m });
      question = null;
    }
  }
  return out;
}

export type ReplayPhase = "idle" | "typing" | "waiting";
export interface ReplayState {
  /** Turns fully on screen; the turn in progress is `turns[done]`. */
  done: number;
  phase: ReplayPhase;
  /** Characters of the question typed so far. */
  typed: number;
}
export const REPLAY_START: ReplayState = { done: 0, phase: "idle", typed: 0 };

const TICK_MS = 30;
/** A long question types faster, so none takes longer than this. */
const TYPING_MAX_MS = 2400;
/** The typed question rests this long before it is sent. */
const SEND_MS = 450;
export const WAIT_MS = 1400;

/** What the presenter's "next" does: start the turn, or finish it at once. */
export function replayNext(s: ReplayState, turns: readonly ReplayTurn[]): ReplayState {
  if (s.done >= turns.length) return s;
  if (s.phase !== "idle") return { done: s.done + 1, phase: "idle", typed: 0 };
  return { done: s.done, phase: turns[s.done].question ? "typing" : "waiting", typed: 0 };
}

export function replayBack(s: ReplayState): ReplayState {
  // Mid-turn, back takes the question away; at rest, it takes the last turn.
  return { done: s.phase === "idle" ? Math.max(0, s.done - 1) : s.done, phase: "idle", typed: 0 };
}

/** The step the clock takes next, or null when the replay waits for a key. */
export function replayTick(s: ReplayState, turns: readonly ReplayTurn[]): { after: number; to: ReplayState } | null {
  if (s.phase === "idle" || s.done >= turns.length) return null;
  if (s.phase === "waiting") return { after: WAIT_MS, to: { done: s.done + 1, phase: "idle", typed: 0 } };
  const length = turns[s.done].question?.content.length ?? 0;
  if (s.typed >= length) return { after: SEND_MS, to: { ...s, phase: "waiting" } };
  const step = Math.max(1, Math.ceil(length / (TYPING_MAX_MS / TICK_MS)));
  return { after: TICK_MS, to: { ...s, typed: Math.min(length, s.typed + step) } };
}

/** What is on screen: the thread so far, and the text in the composer. */
export function replayFrame(s: ReplayState, turns: readonly ReplayTurn[]): { messages: ChatMessage[]; input: string; loading: boolean } {
  const messages = turns.slice(0, s.done).flatMap((t) => (t.question ? [t.question, t.answer] : [t.answer]));
  const question = turns[s.done]?.question ?? null;
  if (s.phase === "waiting" && question) messages.push(question);
  return {
    messages,
    input: s.phase === "typing" && question ? question.content.slice(0, s.typed) : "",
    loading: s.phase === "waiting",
  };
}

const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The day the answers were given, or the first and last day. */
export function recordedOn(turns: readonly ReplayTurn[]): string {
  if (turns.length === 0) return "";
  const at = turns.map((t) => t.answer.createdAt);
  const first = day(Math.min(...at));
  const last = day(Math.max(...at));
  return first === last ? first : first + " to " + last;
}
