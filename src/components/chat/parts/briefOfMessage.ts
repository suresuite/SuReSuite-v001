import type { ChatPart } from "@/hooks/useProjectChat";
import { isDecisionBrief, type DecisionBriefData } from "../../../../supabase/functions/_shared/decisionBrief";
import { isAnswerCard, type AnswerCardData } from "../../../../supabase/functions/_shared/answerCard";
import { isShortAnswer, type ShortAnswerData } from "../../../../supabase/functions/_shared/shortAnswer";
import { isFinishedPlanPart } from "./processSummary";

/**
 * The Decision Brief a message carries, or null (ai-agents.md §30.6).
 *
 * The ONE place the three chat surfaces — the page's MessageStream, the
 * phone's Thread and the floating bubble's MessageBubble — decide whether a
 * message's answer is a brief. When it is, the surface renders DecisionBrief
 * in place of the message's prose, which the brief contains in full. When the
 * part is missing, or isDecisionBrief() does not vouch for it (another
 * version, a truncated payload), this returns null and the surface shows the
 * prose exactly as it did before briefs existed: a half-understood brief is
 * never drawn.
 */
export function briefOfMessage(message: { parts?: ChatPart[] | null }): DecisionBriefData | null {
  for (const part of message.parts ?? []) {
    if (part.kind === "brief" && isDecisionBrief(part.data)) return part.data;
  }
  return null;
}

/**
 * The Answer Card a message carries, or null (ai-agents.md §30.6; owner
 * design 2026-12-05). The same rule as the brief's, for every other answer
 * with figures worth seeing: when a message carries one isAnswerCard()
 * vouches for, the surface renders AnswerCard in place of the prose, which
 * the card contains in full; otherwise the prose renders as it always has.
 * A message never carries both — a brief, if there were one, would win.
 */
export function answerOfMessage(message: { parts?: ChatPart[] | null }): AnswerCardData | null {
  if (briefOfMessage(message)) return null;
  for (const part of message.parts ?? []) {
    if (part.kind === "answer" && isAnswerCard(part.data)) return part.data;
  }
  return null;
}

/** The short form of a message's answer (section 37), or null: the full
 * answer then shows as it always has. */
export function shortOfMessage(message: { parts?: ChatPart[] | null }): ShortAnswerData | null {
  for (const part of message.parts ?? []) {
    if (part.kind === "short" && isShortAnswer(part.data)) return part.data;
  }
  return null;
}

/** The parts of a short answer that stay on its face: what waits for the
 * user, and a plan's line. Every other part is one of its details. */
export const staysOnFace = (part: ChatPart): boolean =>
  !["table", "kpi", "bullets", "evidence", "text", "brief", "answer", "short"].includes(part.kind);

const planIdOf = (part: ChatPart): string | null => {
  const id = (part.data as { plan_id?: unknown } | null | undefined)?.plan_id;
  return typeof id === "string" && id ? id : null;
};

/** No plan is folded anywhere: the default of every surface's prop. */
export const NO_FOLDED_PLANS: ReadonlySet<string> = new Set();

/**
 * The plans a thread's briefs have folded in, by plan id (§30.6: "when the
 * brief arrives the line folds into layer 2").
 *
 * A study's plan is ONE row shown by two turns: the turn that filed it (with
 * the approval card) and the turn that answers it (with the brief). Once the
 * answer carries the finished plan inside "Show your work", the
 * earlier turn's line would be the same plan a second time — "Done · 3 steps"
 * a few lines above the brief that says how it was done. A surface draws a
 * plan whose id is in this set only inside its brief.
 *
 * Only a plan part that SAYS it is done, on a message whose brief this build
 * can read, folds: while the plan waits, and when a brief cannot be read,
 * every turn keeps its line.
 */
export function plansFoldedIntoBriefs(messages: Array<{ parts?: ChatPart[] | null }>): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const message of messages) {
    // A sweep's answer card answers a plan exactly as a brief does.
    if (!briefOfMessage(message) && !answerOfMessage(message)) continue;
    for (const part of message.parts ?? []) {
      const id = isFinishedPlanPart(part) ? planIdOf(part) : null;
      if (id) ids.add(id);
    }
  }
  return ids;
}

/** Is this plan part drawn elsewhere — inside a brief of the same thread? */
export function isPlanFoldedElsewhere(part: ChatPart, folded: ReadonlySet<string>): boolean {
  if (part.kind !== "plan") return false;
  const id = planIdOf(part);
  return id !== null && folded.has(id);
}
