import type { ChatPart } from "@/hooks/useProjectChat";
import { isDecisionBrief, type DecisionBriefData } from "../../../../supabase/functions/_shared/decisionBrief";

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
