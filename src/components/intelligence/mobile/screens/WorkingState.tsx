/**
 * SC Intelligences — thread working state (screen 05).
 *
 * One honest line while a turn is in flight: "Working on it" and the seconds
 * that have really passed since the question was sent (ai-agents.md §30.6).
 *
 * What this screen used to draw was removed in Phase D (§30.1 finding U4):
 *
 *   · "<domain> read" steps, advanced every six seconds from the
 *     intelligence's DECLARED read domains. No tool call stood behind any of
 *     them — `useProjectChat.send` does not stream, so a turn reports nothing
 *     until it returns — and a finished step was stamped with a duration
 *     that was the pacing constant, not a measurement;
 *   · "a turn on this project takes 20–80 s — this one is still reading", a
 *     range nothing measured and a claim about reading nothing reported;
 *   · a Stop button that hid this panel while the request carried on.
 *
 * The line itself is `InFlightLine`, the same component the page and the
 * floating bubble show; this file is the phone's layout shell around it.
 */
import { InFlightLine } from "@/components/chat/parts/ProcessLine";

export function WorkingState({
  turnStartedAt,
}: {
  /** `Date.now()` at the moment this turn's `send()` was issued — the turn's
   * own clock, so the elapsed count survives re-renders. */
  turnStartedAt: number;
}) {
  return <InFlightLine startedAt={turnStartedAt} className="flex-shrink-0 py-1" />;
}
