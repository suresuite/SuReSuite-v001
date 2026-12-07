/**
 * MessageStream — the turn list, extracted verbatim from ChatWorkspace so the
 * desktop workspace and the mobile tree render ONE implementation of the nine
 * message-part kinds instead of two that drift.
 *
 * Nothing about the markup changed in the move: the desktop wrapper passes the
 * classes it used inline, so a 1280px render is byte-identical to what
 * ChatWorkspace produced before. The mobile tree passes its own gutter.
 */
import React, { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { ActivityGroup, AgentDivider, MessagePart, MetaRow } from "./MessageParts";
import type { PlanPartData } from "@/components/chat/PlanCard";
import { CONNECTED_PARTS, type LiveParts } from "@/components/chat/parts/liveParts";
import { InFlightLine } from "@/components/chat/parts/ProcessLine";
import { isFinishedPlanPart } from "@/components/chat/parts/processSummary";
import { DecisionBrief } from "@/components/chat/parts/DecisionBrief";
import { AnswerCard } from "@/components/chat/parts/AnswerCard";
import {
  answerOfMessage,
  briefOfMessage,
  isPlanFoldedElsewhere,
  plansFoldedIntoBriefs,
} from "@/components/chat/parts/briefOfMessage";
import { MobileProse } from "@/components/mobile";
import { useProseLines } from "@/hooks/useViewport";
import { cn } from "@/lib/utils";

interface MessageStreamProps {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  threadMode: "ask" | "review";
  onModeChange: (m: "ask" | "review") => void;
  /** Scroll container classes. */
  className?: string;
  /** Inner column classes — the max-width and gutter differ per platform. */
  containerClassName?: string;
  /**
   * The user turn's bubble. Omit it and the desktop bubble renders exactly as
   * it always has; the mobile tree passes the skin's 16px bubble (spec §7,
   * which reserves that radius for a sheet and a chat bubble and nothing
   * else). It is a class override rather than a branch so there is still one
   * implementation of the nine part kinds.
   */
  userBubbleClassName?: string;
  /** Wear the mobile skin (v2 §4C) in the parts this stream renders itself —
   *  today that is the proposal card. Desktop passes nothing. */
  skin?: boolean;
  /**
   * Fold the grounding chip and the activity accordion into one MetaRow
   * (v1b space pass). Opt-in rather than default: the phone tree has the
   * vertical budget for two blocks and no 28px chrome band to pay for, so it
   * keeps the stacked pair and this stream stays one implementation of the
   * nine part kinds either way.
   */
  mergedMeta?: boolean;
  /** §30.6: posts a Decision Brief's next step as the user's next message,
   *  exactly as if typed. */
  onSend?: (message: string) => void;
  /** Where a plan and a proposal get their rows (parts/liveParts.tsx). The
   *  app passes nothing and they read the database; the review gallery and
   *  the tests pass fixtures. Everything else here is a view of `messages`. */
  liveParts?: LiveParts;
}

export function MessageStream({
  messages,
  loading,
  error,
  threadMode,
  onModeChange,
  className,
  containerClassName,
  userBubbleClassName,
  skin = false,
  mergedMeta = false,
  onSend,
  liveParts = CONNECTED_PARTS,
}: MessageStreamProps) {
  const streamRef = useRef<HTMLDivElement | null>(null);
  const proseLines = useProseLines();
  const [, setSavedMemory] = useState<Record<string, boolean>>({});

  // Keep the newest turn in view without scrollIntoView.
  useEffect(() => {
    const el = streamRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, loading]);

  // §30.6: a finished plan is drawn once — inside the brief that answers it.
  const foldedPlanIds = React.useMemo(() => plansFoldedIntoBriefs(messages), [messages]);

  return (
    <div ref={streamRef} className={cn("min-h-0 flex-1 overflow-y-auto overflow-x-hidden", className)}>
      <div className={cn("flex flex-col gap-4", containerClassName)}>
        {messages.map((m) => {
          if (m.role === "user") {
            return (
              <div key={m.id} className="flex justify-end">
                <div
                  className={cn(
                    "max-w-[78%] whitespace-pre-wrap rounded-sm bg-foreground px-3 py-2 text-[14px] leading-[1.55] text-background",
                    userBubbleClassName,
                  )}
                >
                  {m.content}
                </div>
              </div>
            );
          }
          // The merged row owns the evidence part, so it must not also render
          // as a standalone chip further up the stack.
          const parts = m.parts ?? [];
          // §30.6: a valid Decision Brief IS the answer — it renders in place
          // of the reply text, and this message's tool-activity row moves
          // inside its "Show your work" (Steps). The grounding chip
          // then stays a part of its own rather than half of a merged row.
          // A brief this build cannot read yields null here and the reply
          // text renders exactly as it always has.
          const brief = briefOfMessage(m);
          // §30.6: every other answer with figures is an Answer Card, which
          // IS the answer in the same way — prose, activity and plan alike.
          const answer = answerOfMessage(m);
          const card = Boolean(brief || answer);
          const evidence = mergedMeta && !card ? parts.find((p) => p.kind === "evidence") : undefined;
          // §30.6: when the brief arrives, its finished plan folds into the
          // brief's method layer. A plan still waiting keeps its own line.
          const foldedPlans = card ? parts.filter(isFinishedPlanPart) : [];
          // The turn that FILED that plan no longer shows it a second time.
          const bodyParts = parts.filter(
            (p) => p !== evidence && !foldedPlans.includes(p) && !isPlanFoldedElsewhere(p, foldedPlanIds),
          );
          // §30.6: the process line replaces the activity row. A turn whose
          // plan line is drawn here carries its tool activity inside that
          // line's opened list, not as a second process row beside it.
          const linePlan = card ? undefined : bodyParts.find((p) => p.kind === "plan");
          const activityInLine = Boolean(linePlan && m.toolCalls && m.toolCalls.length > 0);
          const cardActivity =
            foldedPlans.length > 0 || (m.toolCalls && m.toolCalls.length > 0) ? (
              <>
                {foldedPlans.map((p, i) => (
                  <React.Fragment key={"plan" + i}>{liveParts.plan(p.data as PlanPartData)}</React.Fragment>
                ))}
                {m.toolCalls && m.toolCalls.length > 0 && <ActivityGroup toolCalls={m.toolCalls} />}
              </>
            ) : undefined;
          return (
            <div key={m.id}>
              {brief && <DecisionBrief brief={brief} onSend={onSend} toolActivity={cardActivity} />}
              {answer && <AnswerCard card={answer} onSend={onSend} toolActivity={cardActivity} />}
              {!card &&
                m.content &&
                (skin ? (
                  // Agent prose clamps by lines on a phone (v2 §5.4): a long
                  // reply shows what the device can hold and expands in place.
                  // Nothing is deferred and nothing is lost.
                  <MobileProse lines={proseLines}>{m.content}</MobileProse>
                ) : (
                  <div className="whitespace-pre-wrap text-[14px] leading-[1.65] text-foreground">
                    {m.content}
                  </div>
                ))}
              {bodyParts.map((part, i) => {
                // Proposals render via ProposalCard in the app (they need
                // the proposals hook for approve/apply state).
                if (part.kind === "proposal") {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const d = part.data as any;
                  return (
                    <React.Fragment key={i}>
                      {d?.agent && <AgentDivider agentName={d.agent} />}
                      {/* The container resolves the proposal (approve/
                          apply state) and renders ProposalCardView. */}
                      {liveParts.proposal(d?.proposal_id, { skin })}
                    </React.Fragment>
                  );
                }
                const key = m.id + ":" + i;
                // §21.2: the plan is a live row too — one line, current.
                if (part.kind === "plan") {
                  return (
                    <React.Fragment key={key}>
                      {liveParts.plan(
                        part.data as PlanPartData,
                        part === linePlan && activityInLine ? <ActivityGroup toolCalls={m.toolCalls ?? []} /> : undefined,
                      )}
                    </React.Fragment>
                  );
                }
                return (
                  <MessagePart
                    key={key}
                    part={part}
                    onSwitchToReview={threadMode === "ask" ? () => onModeChange("review") : undefined}
                    onSaveMemory={() => setSavedMemory((s) => ({ ...s, [key]: true }))}
                    onDismissMemory={() => setSavedMemory((s) => ({ ...s, [key]: false }))}
                  />
                );
              })}
              {card ? null : mergedMeta ? (
                <MetaRow toolCalls={activityInLine ? [] : m.toolCalls ?? []} evidence={evidence?.data} />
              ) : (
                !activityInLine && m.toolCalls && m.toolCalls.length > 0 && <ActivityGroup toolCalls={m.toolCalls} />
              )}
            </div>
          );
        })}

        {/* §30.6: a turn in flight reports nothing until it returns, so the
            line says only that, and how long it has really been. */}
        {loading && <InFlightLine />}
        {error && (
          <div className="rounded-sm border border-[#f0c7cb] bg-[#fdf2f3] px-3 py-2 text-[12.5px] text-[#8a2a30]">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
