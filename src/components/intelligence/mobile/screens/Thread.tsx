/**
 * SC Intelligences — thread (screens 05 working / 06 answer / 06c
 * intelligence & model sheet, mobile handoff pass).
 *
 * One screen because the two states are the same conversation at different
 * moments: working while `loading`, answer once the assistant turn lands.
 * Composer stays live here (thread views only) so a follow-up question is a
 * normal send rather than a new thread — including a handoff: "ask the
 * other" changes which intelligence the NEXT turn in this same thread routes
 * to (D-fix: a handoff used to open a brand new thread, which is why there
 * was never a single conversation to trace).
 *
 * D1: the previous version filtered `messages` down to `role === "assistant"`
 * only, so the user's own question was never rendered — the single biggest
 * defect in the review. This version renders every turn, user and assistant,
 * in order.
 */
import { ChatError } from "@/components/chat/ChatError";
import * as React from "react";
import { ArrowUp, ChevronDown, Paperclip } from "lucide-react";
import { MobilePageHeader } from "@/components/mobile";
import { useProjectChat, type ChatMessage } from "@/hooks/useProjectChat";
import type { Thread as ThreadRecord } from "@/hooks/useChatThreads";
import { getModelLabel } from "@/components/chat/ModelPicker";
import { IntelBadge, ReadStrip } from "../primitives";
import { getIntel, personaToIntelId, intelToPersonaId, SC_INTEL } from "../intel";
import { withAttachedContext, splitAttachedContext } from "../format";
import { WorkingState } from "./WorkingState";
import { SourcesSheet, type SourceCitation } from "./SourcesSheet";
import { IntelModelSheet } from "./IntelModelSheet";
import { AttachContextSheet, type AttachedItem } from "./AttachContextSheet";
import { MessagePart } from "../../MessageParts";
import type { PlanPartData } from "@/components/chat/PlanCard";
import { CONNECTED_PARTS, type LiveParts } from "@/components/chat/parts/liveParts";
import { isFinishedPlanPart } from "@/components/chat/parts/processSummary";
import { DecisionBrief } from "@/components/chat/parts/DecisionBrief";
import { ShortAnswer } from "@/components/chat/parts/ShortAnswer";
import { AnswerCard } from "@/components/chat/parts/AnswerCard";
import {
  NO_FOLDED_PLANS,
  answerOfMessage,
  briefOfMessage,
  isPlanFoldedElsewhere,
  plansFoldedIntoBriefs,
  shortOfMessage,
  staysOnFace,
} from "@/components/chat/parts/briefOfMessage";
import { cn } from "@/lib/utils";

function citationsOf(msg: ChatMessage): SourceCitation[] {
  const evidence = msg.parts?.find((p) => p.kind === "evidence");
  const data = evidence?.data as { citations?: SourceCitation[] } | undefined;
  return Array.isArray(data?.citations) ? data.citations : [];
}

/** Splits assistant prose on inline `[1]`-style marks into tappable
 *  citation superscripts (§6.3), numbered in order of first appearance. */
function AnswerProse({ text, onOpenSources }: { text: string; onOpenSources: () => void }) {
  const segments = text.split(/(\[\d+\])/g);
  return (
    <p className="text-[14px] leading-[1.35] text-[#3f3f46] [text-wrap:pretty]">
      {segments.map((seg, i) => {
        const m = seg.match(/^\[(\d+)\]$/);
        if (!m) return <React.Fragment key={i}>{seg}</React.Fragment>;
        return (
          <sup
            key={i}
            role="button"
            tabIndex={0}
            onClick={onOpenSources}
            className="cursor-pointer pl-0.5 font-mono text-[9px] font-semibold text-[#bf2330]"
          >
            {m[1]}
          </sup>
        );
      })}
    </p>
  );
}

/** The user's own turn — right-aligned bubble, no label, no avatar, no
 *  timestamp (D1). Attached context, if any, renders as its own mono line
 *  beneath rather than inside the question's prose. */
function UserTurn({ msg }: { msg: ChatMessage }) {
  const { context, text } = splitAttachedContext(msg.content);
  return (
    <div className="flex flex-shrink-0 flex-col items-end gap-1">
      <div
        className="max-w-[86%] rounded-[16px] px-3 py-2 text-[14px] leading-[1.32] text-[#171717]"
        style={{ background: "#e9e9ec" }}
      >
        {text}
      </div>
      {context && <span className="font-mono text-[10.5px] text-[#525252]">{context}</span>}
    </div>
  );
}

/** The centred marker between two intelligences in one thread (handoff
 *  trace §Handoff): two badges around an arrow, then the sources the answer
 *  before the handoff cited — its own citations, and nothing when it cited
 *  none (§30.1 U4: no row is filled in from a persona's declared domains). */
function HandoffMarker({
  fromId,
  toId,
  carried,
}: {
  fromId: string;
  toId: string;
  carried: string[];
}) {
  return (
    <div className="flex flex-shrink-0 flex-col items-center gap-2.5 py-1">
      <div className="flex w-full items-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-[#e8e8ea]" />
        <div className="flex items-center gap-1.5">
          <IntelBadge id={fromId} size={18} />
          <span aria-hidden className="text-[11px] text-[#9a9a9a]">→</span>
          <IntelBadge id={toId} size={18} />
        </div>
        <span aria-hidden className="h-px flex-1 bg-[#e8e8ea]" />
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8a8a8a]">handed over</span>
      {carried.length > 0 && (
        <div className="w-full overflow-hidden rounded-[4px] border border-[#d4d4d4]">
          <div className="border-b border-[#d4d4d4] bg-[#fafafa] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252]">
            cited before the handoff
          </div>
          {carried.map((item, i) => (
            <div
              key={i}
              className="border-b border-[#e8e8ea] px-3 py-1.5 text-[12.5px] text-[#3f3f46] last:border-b-0"
            >
              {item}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnswerBlock({
  msg,
  intelId,
  showTrace,
  onOpenSources,
  onOpenProposal,
  onOpenTrace,
  onHandOff,
  onSend,
  liveParts = CONNECTED_PARTS,
  foldedPlanIds = NO_FOLDED_PLANS,
  latest = true,
}: {
  msg: ChatMessage;
  intelId: string;
  /** Only the thread's last answer offers "Read the trace", and only once a
   *  handoff has actually happened. */
  showTrace: boolean;
  onOpenSources: () => void;
  onOpenProposal: (proposalId: string) => void;
  onOpenTrace: () => void;
  onHandOff: () => void;
  /** §30.6: posts a Decision Brief's next step as the user's next message. */
  onSend?: (message: string) => void;
  /** Where a plan gets its row (parts/liveParts.tsx): the database in the
   *  app, fixtures in the review gallery and the tests. */
  liveParts?: LiveParts;
  /** §30.6: the plans the THREAD's briefs have folded in. A finished plan is
   *  drawn once, inside the brief that answers it. */
  foldedPlanIds?: ReadonlySet<string>;
  /** Is this the newest message? Only that one takes a reply (section 37). */
  latest?: boolean;
}) {
  const citations = citationsOf(msg);
  // §30.6: a valid Decision Brief IS the answer and renders in place of the
  // prose. One this build cannot read yields null, and the prose renders.
  const brief = briefOfMessage(msg);
  // §30.6: every other answer with figures is an Answer Card — the answer
  // in the same way, in place of the prose.
  const answer = answerOfMessage(msg);
  // §30.6: when the brief arrives, its finished plan folds into the brief's
  // method layer. A plan still waiting keeps its own line below.
  const foldedPlans = brief || answer ? (msg.parts ?? []).filter(isFinishedPlanPart) : [];
  const cardActivity =
    foldedPlans.length > 0 ? (
      <>
        {foldedPlans.map((p, i) => (
          <React.Fragment key={i}>{liveParts.plan(p.data as PlanPartData)}</React.Fragment>
        ))}
      </>
    ) : undefined;
  const readItems = citations.slice(0, 6).map((c) => ({ label: c.label ?? c.ref ?? c.kind ?? "source" }));

  const parts = (msg.parts ?? []).filter(
    (p) => p.kind !== "evidence" && !foldedPlans.includes(p) && !isPlanFoldedElsewhere(p, foldedPlanIds),
  );
  const drawPart = (part: (typeof parts)[number], i: number, quiet = false) => {
    // The phone opens a proposal on its own screen: in the turn, the
    // card is one row that leads there.
    if (part.kind === "proposal") {
      const id = (part.data as { proposal_id?: string } | null)?.proposal_id;
      return id ? (
        <button
          key={i}
          type="button"
          data-proposal-row=""
          onClick={() => onOpenProposal(id)}
          className={cn(
            "flex w-full min-h-11 items-center justify-between rounded-[4px] border border-[#d4d4d4] px-3 text-[13px] font-medium text-[#171717]",
            quiet && "mt-3",
          )}
        >
          See the proposal
          <span aria-hidden className="text-[#6b6b6b]">›</span>
        </button>
      ) : null;
    }
    // §21.2: the plan is a live row — one line, current.
    return part.kind === "plan" ? (
      <React.Fragment key={i}>{liveParts.plan(part.data as PlanPartData, undefined, { quiet })}</React.Fragment>
    ) : (
      <MessagePart key={i} part={part} />
    );
  };
  // Section 37: the short form, with the full answer a press away.
  const short = shortOfMessage(msg);
  const face = parts.filter(staysOnFace);
  const rest = parts.filter((p) => !staysOnFace(p));
  const full = brief ? (
    <DecisionBrief brief={brief} onSend={onSend} toolActivity={cardActivity} />
  ) : answer ? (
    <AnswerCard card={answer} onSend={onSend} toolActivity={cardActivity} />
  ) : (
    <AnswerProse text={msg.content} onOpenSources={onOpenSources} />
  );

  const other = SC_INTEL.find((a) => a.id !== intelId) ?? SC_INTEL[0];

  return (
    <div className="flex flex-shrink-0 flex-col gap-3">
      {short ? (
        <ShortAnswer short={short} onSend={onSend} latest={latest} card={face.length > 0 ? face.map((p, i) => drawPart(p, i, true)) : undefined}>
          {full}
          {rest.map((p, i) => drawPart(p, i))}
        </ShortAnswer>
      ) : (
        full
      )}

      {/* other parts (kpi/table/bullets/plan/proposal), in the order the
          server wrote them — the same order the page draws them in, so the
          card's row comes first and the process line sits under it. */}
      {!short && parts.map((p, i) => drawPart(p, i))}

      <ReadStrip items={readItems} className="mt-0" />

      <div className="overflow-hidden rounded-[4px] border border-[#d4d4d4]">
        {citations.length > 0 && (
          <button
            type="button"
            onClick={onOpenSources}
            className="flex w-full min-h-11 items-center justify-between border-b border-[#e8e8ea] px-3 text-[13px] font-medium text-[#171717] last:border-b-0"
          >
            Sources · {citations.length}
            <span aria-hidden className="text-[#6b6b6b]">›</span>
          </button>
        )}
        <button
          type="button"
          onClick={onHandOff}
          className="flex w-full min-h-11 items-center justify-between border-b border-[#e8e8ea] px-3 text-[13px] font-medium text-[#171717] last:border-b-0"
        >
          Ask the {other.name.toLowerCase()}
          <span aria-hidden className="text-[#6b6b6b]">›</span>
        </button>
        {showTrace && (
          <button
            type="button"
            onClick={onOpenTrace}
            className="flex w-full min-h-11 items-center justify-between px-3 text-[13px] font-medium text-[#171717]"
          >
            Read the trace
            <span aria-hidden className="text-[#6b6b6b]">›</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ── the thread, as a pure view ───────────────────────────────────────── */

export interface ThreadViewProps {
  /** The thread's own title; anything else falls back to the first message. */
  threadTitle?: string | null;
  /** The thread's persona (`thread.agentId`), for a turn that records none. */
  threadAgentId?: string | null;
  messages: ChatMessage[];
  loading: boolean;
  /** When the turn in flight left, or null when none is in flight. */
  turnStartedAt: number | null;
  error: string | null;
  /** Asks the failed question again in place; null when nothing can be retried. */
  onRetry?: (() => void) | null;
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  /** The composer's field — the screen focuses it after a handoff. */
  inputRef: React.RefObject<HTMLTextAreaElement>;
  activeIntelId: string;
  /** The model's label, as the picker prints it. */
  modelLabel: string;
  attached: AttachedItem[];
  onBack: () => void;
  onOpenAttach: () => void;
  onOpenIntelSheet: () => void;
  onOpenSources: (msg: ChatMessage) => void;
  onOpenProposal: (proposalId: string) => void;
  onOpenTrace: () => void;
  /** "Ask the other": route the next turn to `intelId`. */
  onHandOff: (intelId: string) => void;
  /** §30.6: posts a Decision Brief's next step as the user's next message. */
  onSend?: (message: string) => void;
  liveParts?: LiveParts;
  /** The screen's sheets. */
  children?: React.ReactNode;
}

/**
 * The thread screen with nothing connected: the header, every turn in order,
 * the working line, the composer. It reads no hook that reaches the server —
 * `ThreadScreen` below owns the chat hook and the sheets and hands this the
 * messages — so the review gallery and the tests mount the phone's real
 * layout over a scripted thread.
 */
export function ThreadView({
  threadTitle,
  threadAgentId,
  messages,
  loading,
  turnStartedAt,
  error,
  onRetry = null,
  input,
  onInputChange,
  onSubmit,
  inputRef,
  activeIntelId,
  modelLabel,
  attached,
  onBack,
  onOpenAttach,
  onOpenIntelSheet,
  onOpenSources,
  onOpenProposal,
  onOpenTrace,
  onHandOff,
  onSend,
  liveParts = CONNECTED_PARTS,
  children,
}: ThreadViewProps) {
  const [focused, setFocused] = React.useState(false);

  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "22px";
    el.style.height = Math.min(120, Math.max(22, el.scrollHeight)) + "px";
  }, [input, inputRef]);

  // The working line is shown for exactly as long as the request is in
  // flight. There is no Stop: `send` cannot be aborted (supabase-js's
  // functions.invoke takes no AbortSignal here), so a Stop control could only
  // hide this line while the turn carried on and its answer landed anyway.
  const showWorking = loading && turnStartedAt != null;

  // A thread's intelligence sequence — first-appearance order of everyone
  // who has answered so far, which is what turns "ask the other" into a
  // recorded handoff rather than a one-off badge swap.
  const intelSequence = React.useMemo(() => {
    const seq: string[] = [];
    for (const m of messages) {
      if (m.role !== "assistant") continue;
      const id = personaToIntelId(m.agentId ?? threadAgentId);
      if (seq[seq.length - 1] !== id) seq.push(id);
    }
    return seq;
  }, [messages, threadAgentId]);
  const distinctIntel = React.useMemo(() => [...new Set(intelSequence)], [intelSequence]);
  const hasHandoff = distinctIntel.length > 1;

  const title = threadTitle && threadTitle !== "New chat" ? threadTitle : messages[0]?.content || "New chat";

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;

  // §30.6: a finished plan is drawn once — inside the brief that answers it.
  const foldedPlanIds = React.useMemo(() => plansFoldedIntoBriefs(messages), [messages]);

  let prevAssistant: ChatMessage | null = null;

  return (
    <div className="flex h-[calc(100svh-var(--pi-chrome,170px))] min-h-[420px] flex-col overflow-hidden">
      <MobilePageHeader variant="detail" title={title} onBack={onBack} />

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-white px-[var(--m-gutter)] py-3">
        {messages.map((m) => {
          if (m.role !== "assistant") {
            return <UserTurn key={m.id} msg={m} />;
          }

          const intelId = personaToIntelId(m.agentId ?? threadAgentId);
          const fromId = prevAssistant ? personaToIntelId(prevAssistant.agentId ?? threadAgentId) : null;
          let marker: React.ReactNode = null;
          if (prevAssistant && fromId && fromId !== intelId) {
            const carriedCitations = citationsOf(prevAssistant)
              .slice(0, 3)
              .map((c) => c.label ?? c.ref ?? c.kind)
              .filter((x): x is string => Boolean(x));
            marker = (
              <HandoffMarker
                key={`handoff-${m.id}`}
                fromId={fromId}
                toId={intelId}
                carried={carriedCitations}
              />
            );
          }
          prevAssistant = m;

          return (
            <React.Fragment key={m.id}>
              {marker}
              <AnswerBlock
                msg={m}
                intelId={intelId}
                showTrace={hasHandoff && m.id === lastAssistantId}
                onOpenSources={() => onOpenSources(m)}
                onOpenProposal={onOpenProposal}
                onOpenTrace={onOpenTrace}
                onSend={onSend}
                liveParts={liveParts}
                foldedPlanIds={foldedPlanIds}
                latest={m === messages[messages.length - 1] && !loading && !error}
                onHandOff={() => onHandOff(SC_INTEL.find((a) => a.id !== intelId)?.id ?? SC_INTEL[0].id)}
              />
            </React.Fragment>
          );
        })}

        {showWorking && <WorkingState turnStartedAt={turnStartedAt} />}

        {error && !showWorking && (
          <ChatError error={error} onRetry={onRetry} className="flex-shrink-0" />
        )}
      </div>

      <div className="shrink-0 border-t border-[#ebebeb] bg-white px-4 pb-[10px] pt-[6px]">
        <div
          className={cn(
            "rounded-[22px] border bg-white transition-colors duration-200 motion-reduce:transition-none",
            focused ? "border-[#18181b]" : "border-[#d4d4d4]",
          )}
          style={focused ? { boxShadow: "0 0 0 3px rgba(24,24,27,.09)" } : undefined}
        >
          <div className="flex items-end gap-1.5 px-2 py-1.5">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              placeholder={showWorking ? "Working on it…" : `Ask the ${getIntel(activeIntelId).name.toLowerCase()}…`}
              className="min-h-[22px] max-h-[120px] flex-1 resize-none overflow-y-auto rounded-[inherit] border-0 bg-transparent py-0.5 text-[15px] leading-[1.4] text-[#171717] outline-none focus-visible:ring-0 focus-visible:ring-offset-0 appearance-none [-webkit-tap-highlight-color:transparent] placeholder:text-[#9a9a9a]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-0.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAttach}
                aria-label={attached.length > 0 ? `Attach ${attached.length}` : "Attach context"}
                title="Attach context"
                // 44px target on the phone (docs/mobile-ui-spec.md §2.4); the
                // negative margin keeps the 30px row it sits in unchanged.
                className="-m-[7px] grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#525252] md:m-0 md:h-[30px] md:w-[30px]"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenIntelSheet}
                className="-my-[7px] flex h-11 items-center md:my-0 md:h-[30px]"
              >
                <span className="flex h-[30px] items-center gap-1 rounded-full border border-[#d4d4d4] px-2 font-mono text-[11px] text-[#3f3f46]">
                  <IntelBadge id={activeIntelId} size={18} />
                  {modelLabel}
                  <ChevronDown className="h-3 w-3 text-[#9a9a9a]" />
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={onSubmit}
              disabled={loading || !input.trim()}
              aria-label="Send"
              title="Send"
              className="-m-[7px] grid h-11 w-11 shrink-0 place-items-center md:m-0 md:h-[30px] md:w-[30px]"
            >
              <span
                className={cn(
                  "grid h-[30px] w-[30px] place-items-center rounded-full transition-colors duration-200 motion-reduce:transition-none",
                  !loading && input.trim() ? "bg-[#18181b] text-white" : "bg-[#f0f0f0] text-[#b8b8b8]",
                )}
              >
                <ArrowUp className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
        {attached.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {attached.map((a, i) => (
              <span
                key={i}
                className="rounded-[4px] border border-[#d4d4d4] bg-white px-2 py-1 font-mono text-[10.5px] text-[#525252]"
              >
                {a.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {children}
    </div>
  );
}

/* ── the thread, connected ────────────────────────────────────────────── */

export interface ThreadScreenProps {
  threadId: string;
  thread: ThreadRecord | undefined;
  model: string;
  onModelChange: (id: string) => void;
  onBack: () => void;
  initialMessage?: string | null;
  onConsumeInitialMessage: () => void;
  onOpenProposal: (proposalId: string) => void;
  onOpenTrace: () => void;
  onUpdateAgent: (intelId: string) => void;
}

/** Owns the chat hook, what is being composed and the three sheets; draws
 *  nothing itself — `ThreadView` does. */
export function ThreadScreen({
  threadId,
  thread,
  model,
  onModelChange,
  onBack,
  initialMessage,
  onConsumeInitialMessage,
  onOpenProposal,
  onOpenTrace,
  onUpdateAgent,
}: ThreadScreenProps) {
  const { messages, loading, error, send, retry } = useProjectChat(threadId);
  const [input, setInput] = React.useState("");
  const [sourcesFor, setSourcesFor] = React.useState<ChatMessage | null>(null);
  const [turnStartedAt, setTurnStartedAt] = React.useState<number | null>(null);
  const [attachOpen, setAttachOpen] = React.useState(false);
  const [attached, setAttached] = React.useState<AttachedItem[]>([]);
  const [intelSheetOpen, setIntelSheetOpen] = React.useState(false);
  const [activeIntelId, setActiveIntelId] = React.useState(() => personaToIntelId(thread?.agentId));
  const sentInitial = React.useRef(false);
  const taRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    if (!initialMessage || sentInitial.current) return;
    sentInitial.current = true;
    onConsumeInitialMessage();
    setTurnStartedAt(Date.now());
    void send(initialMessage, {
      model,
      projectId: thread?.projectId ?? null,
      agentId: intelToPersonaId(activeIntelId),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage]);

  const submit = () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setAttached([]);
    setTurnStartedAt(Date.now());
    void send(withAttachedContext(text, attached), {
      model,
      projectId: thread?.projectId ?? null,
      agentId: intelToPersonaId(activeIntelId),
    });
  };

  // §30.6: a Decision Brief's next step is a normal send — the same routing
  // and the same working state as a typed follow-up. The draft in the
  // composer is the user's and is left alone.
  const sendFollowUp = (text: string) => {
    if (loading) return;
    setTurnStartedAt(Date.now());
    void send(text, {
      model,
      projectId: thread?.projectId ?? null,
      agentId: intelToPersonaId(activeIntelId),
    });
  };

  return (
    <ThreadView
      threadTitle={thread?.title}
      threadAgentId={thread?.agentId}
      messages={messages}
      loading={loading}
      turnStartedAt={turnStartedAt}
      error={error}
      onRetry={retry}
      input={input}
      onInputChange={setInput}
      onSubmit={submit}
      inputRef={taRef}
      activeIntelId={activeIntelId}
      modelLabel={getModelLabel(model)}
      attached={attached}
      onBack={onBack}
      onOpenAttach={() => setAttachOpen(true)}
      onOpenIntelSheet={() => setIntelSheetOpen(true)}
      onOpenSources={setSourcesFor}
      onOpenProposal={onOpenProposal}
      onOpenTrace={onOpenTrace}
      onSend={sendFollowUp}
      onHandOff={(otherId) => {
        setActiveIntelId(otherId);
        onUpdateAgent(otherId);
        taRef.current?.focus();
      }}
    >
      <SourcesSheet
        open={Boolean(sourcesFor)}
        citations={sourcesFor ? citationsOf(sourcesFor) : []}
        onClose={() => setSourcesFor(null)}
      />

      <IntelModelSheet
        open={intelSheetOpen}
        onClose={() => setIntelSheetOpen(false)}
        intelId={activeIntelId}
        onSelectIntel={(id) => {
          setActiveIntelId(id);
          onUpdateAgent(id);
        }}
        model={model}
        onSelectModel={onModelChange}
      />

      <AttachContextSheet
        open={attachOpen}
        projectId={thread?.projectId ?? null}
        selected={attached}
        onClose={() => setAttachOpen(false)}
        onAttach={(items) => {
          setAttached(items);
          setAttachOpen(false);
        }}
      />
    </ThreadView>
  );
}
