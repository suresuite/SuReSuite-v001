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
import { ShortAnswer } from "@/components/chat/parts/ShortAnswer";
import { AnswerCard } from "@/components/chat/parts/AnswerCard";
import {
  answerOfMessage,
  briefOfMessage,
  isPlanFoldedElsewhere,
  plansFoldedIntoBriefs,
  shortOfMessage,
  staysOnFace,
} from "@/components/chat/parts/briefOfMessage";
import { MobileProse } from "@/components/mobile";
import { useProseLines } from "@/hooks/useViewport";
import { ArrowDown } from "lucide-react";
import { ChatError } from "@/components/chat/ChatError";
import { NextSteps } from "@/components/chat/NextSteps";
import { cn } from "@/lib/utils";

/** Px from the bottom within which the stream counts as "at the latest". */
const NEAR_BOTTOM = 120;
/** Plain text reads best narrower than a card (about 75 characters). */
const PROSE_COL = "max-w-[720px]";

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
  /** Asks the failed question again in place; null when nothing can be retried. */
  onRetry?: (() => void) | null;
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
  onRetry = null,
}: MessageStreamProps) {
  const streamRef = useRef<HTMLDivElement | null>(null);
  const proseLines = useProseLines();
  const [, setSavedMemory] = useState<Record<string, boolean>>({});

  // Keep the newest turn in view without scrollIntoView. A reader who has
  // scrolled up to re-read is left where they are and offered the arrow.
  const [away, setAway] = useState(false);
  const awayRef = useRef(false);
  const lastRole = messages[messages.length - 1]?.role;
  const toLatest = () => {
    const el = streamRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    awayRef.current = false;
    setAway(false);
  };
  const onScroll = () => {
    const el = streamRef.current;
    if (!el) return;
    const far = el.scrollHeight - el.scrollTop - el.clientHeight > NEAR_BOTTOM;
    awayRef.current = far;
    setAway(far);
  };
  useEffect(() => {
    const el = streamRef.current;
    // The reader's own message always comes into view.
    if (el && (!awayRef.current || lastRole === "user")) el.scrollTop = el.scrollHeight;
  }, [messages.length, loading, lastRole]);

  // §30.6: a finished plan is drawn once — inside the brief that answers it.
  const foldedPlanIds = React.useMemo(() => plansFoldedIntoBriefs(messages), [messages]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
    <div ref={streamRef} onScroll={onScroll} className={cn("min-h-0 flex-1 overflow-y-auto overflow-x-hidden", className)}>
      <div className={cn("flex flex-col gap-4", containerClassName)}>
        {messages.map((m) => {
          if (m.role === "user") {
            return (
              <div key={m.id} className="flex justify-end">
                <div
                  className={cn(
                    // Quiet on purpose: the answer, not the question, is the
                    // darkest thing in the thread.
                    "max-w-[78%] whitespace-pre-wrap rounded-sm bg-[#efefef] px-3 py-2 text-[14px] leading-[1.55] text-foreground dark:bg-neutral-800",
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
          const short = shortOfMessage(m);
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
          const linePlan = card || short ? undefined : bodyParts.find((p) => p.kind === "plan");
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
          const latest = m === messages[messages.length - 1] && !loading && !error;
          const drawPart = (part: (typeof bodyParts)[number], i: number, quiet = false) => {
            // Proposals render via ProposalCard in the app (they need
            // the proposals hook for approve/apply state).
            if (part.kind === "proposal") {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const d = part.data as any;
              return (
                <React.Fragment key={i}>
                  {!quiet && d?.agent && <AgentDivider agentName={d.agent} />}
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
                    { quiet },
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
          };
          /** The answer in full: all of the turn when it has no short form. */
          const full = (shown: typeof bodyParts) => (
            <>
              {brief && <DecisionBrief brief={brief} onSend={onSend} toolActivity={cardActivity} />}
              {answer && <AnswerCard card={answer} onSend={onSend} toolActivity={cardActivity} />}
              {/* The work comes first, as one quiet line; the answer follows. */}
              {!card && mergedMeta && (
                <MetaRow lead toolCalls={activityInLine ? [] : m.toolCalls ?? []} evidence={evidence?.data} />
              )}
              {!card &&
                m.content &&
                (skin ? (
                  // Agent prose clamps by lines on a phone (v2 §5.4): a long
                  // reply shows what the device can hold and expands in place.
                  // Nothing is deferred and nothing is lost.
                  <MobileProse lines={proseLines}>{m.content}</MobileProse>
                ) : (
                  <div className={cn("whitespace-pre-wrap text-[14px] leading-[1.65] text-foreground", PROSE_COL)}>
                    {m.content}
                  </div>
                ))}
              {shown.map((p) => drawPart(p, bodyParts.indexOf(p)))}
              {card || mergedMeta
                ? null
                : !activityInLine && m.toolCalls && m.toolCalls.length > 0 && <ActivityGroup toolCalls={m.toolCalls} />}
            </>
          );
          // Section 37: the answer in its short form, with the full one a
          // press away. What waits for the user stays on the face.
          if (short) {
            const face = bodyParts.filter(staysOnFace);
            return (
              <ShortAnswer
                key={m.id}
                short={short}
                onSend={onSend}
                latest={latest}
                card={face.length > 0 ? face.map((p) => drawPart(p, bodyParts.indexOf(p), true)) : undefined}
              >
                {full(bodyParts.filter((p) => !staysOnFace(p)))}
              </ShortAnswer>
            );
          }
          return (
            <div key={m.id}>
              {full(bodyParts)}
              {/* A plain answer ends in its next step, as a card does. */}
              {!card && <NextSteps message={m} onSend={onSend} latest={latest} />}
            </div>
          );
        })}

        {/* §30.6: a turn in flight reports nothing until it returns, so the
            line says only that, and how long it has really been. */}
        {loading && <InFlightLine />}
        {error && <ChatError error={error} onRetry={onRetry} />}
      </div>
    </div>
      {away && (
        <button
          type="button"
          onClick={toLatest}
          aria-label="Go to the latest message"
          data-to-latest=""
          className="absolute bottom-3 left-1/2 inline-flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border border-[--hair-border] bg-background text-foreground shadow-md hover:bg-[#f4f4f4] md:h-9 md:w-9"
        >
          <ArrowDown aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
