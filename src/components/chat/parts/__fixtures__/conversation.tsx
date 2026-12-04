/**
 * One scripted thread, in the states a decision question passes through
 * (ai-agents.md §30.6) — the fixture the review gallery and the surface
 * tests mount the REAL surfaces over:
 *
 *   waiting   the question · the turn with the approval card and the process
 *             line "Waiting for your approval"
 *   running   the same turn after approval: the card applied, the line
 *             "Running 2 of 4"
 *   failed    the same turn when the run could not start
 *   answered  …and the answer turn: the Decision Brief, with the finished
 *             plan folded into "How this was worked out"
 *
 * Nothing here is new content: the plan rows are `PROCESS_FIXTURES`, the card
 * is `CARD_FIXTURES`, the brief is whichever one the caller hands in (a
 * hand-written fixture or one of the server's own). The turn's reply text is
 * the sentence the decide skill writes when it files a card
 * (project-ai-chat/skills/decision.ts), and the part order — proposal, then
 * plan — is the order it emits.
 *
 * The plan and the card are LIVE rows in the app. `staticParts` is their
 * stand-in: the same two pure views the connected components render
 * (`ProcessLine`, `ProposalCardView`), fed from this fixture instead of the
 * database, so a surface is mounted whole with no client.
 */
import type { ChatMessage, ChatPart } from "@/hooks/useProjectChat";
import type { Proposal as ProposalView } from "@/components/chat/ProposalCardView";
import { ProposalCardView } from "@/components/chat/ProposalCardView";
import type { DecisionBriefData } from "../../../../../supabase/functions/_shared/decisionBrief";
import type { LiveParts } from "../liveParts";
import { ProcessLine } from "../ProcessLine";
import type { ProcessLineProps } from "../processSummary";
import { BRIEF_FIXTURES } from "./briefs";
import { CARD_FIXTURES, NOW, PROCESS_FIXTURES, PROPOSAL_ID } from "./process";

export type ConversationState = "waiting" | "running" | "failed" | "answered";
export const CONVERSATION_STATES: ConversationState[] = ["waiting", "running", "failed", "answered"];

export interface Conversation {
  state: ConversationState;
  messages: ChatMessage[];
  /** The plan row as it reads in this state — one plan, however many turns show it. */
  plan: ProcessLineProps;
  /** The proposal row as it reads in this state. */
  card: ProposalView;
}

export const QUESTION = "What should we do if supplier S1 fails for four weeks?";

/** The decide skill's reply when it files a card (decision.ts), for this study. */
export const CARD_REPLY =
  "I've drafted ONE study card for a four-week outage at supplier S1: S1 down, no response, Dual-source S1's two critical parts, " +
  "Expedite inbound freight, Safety stock +2 weeks — 4 runs × 30 replications on the same random numbers. " +
  "Nothing runs until you approve it; once the runs finish I'll state the impact against the baseline, rank the strategies " +
  "with paired 95% intervals on fill rate and recommend the cheapest that measurably helps.";

/** The text a brief replaces; a surface that shows it beside a brief is wrong. */
export const ANSWER_PROSE = "ANSWER-PROSE: the brief's content as plain text.";

const at = (minutes: number) => NOW - minutes * 60_000;

const proposalPart: ChatPart = {
  kind: "proposal",
  data: {
    proposal_id: PROPOSAL_ID,
    status: "proposed",
    title: CARD_FIXTURES.proposed.title,
    artifact_type: "experiment_spec",
    summary: "4 arms × 30 replications",
    provenance: "llm_drafted",
  },
};

/** The plan part is a SNAPSHOT taken when the turn was written; the line on
 * screen is the row. Both turns of a finished study carry the same plan id. */
const planPart = (snapshot: ProcessLineProps): ChatPart => ({ kind: "plan", data: snapshot.plan });

const PLAN: Record<ConversationState, ProcessLineProps> = {
  waiting: PROCESS_FIXTURES.awaitingApproval,
  running: PROCESS_FIXTURES.runningTwoOfFour,
  failed: PROCESS_FIXTURES.failed,
  answered: PROCESS_FIXTURES.done,
};

const CARD: Record<ConversationState, ProposalView> = {
  waiting: CARD_FIXTURES.proposed,
  running: CARD_FIXTURES.applied,
  // The card was approved; the daily quota refused to start the run. That
  // refusal writes nothing to the card (agent-apply answers with the reason
  // and marks no apply failure), so the card is left approved with no
  // apply_error, exactly as `PROCESS_FIXTURES.failed` leaves its step
  // (review finding ui-F2).
  failed: {
    ...CARD_FIXTURES.proposed,
    status: "approved",
    applyError: null,
  },
  answered: CARD_FIXTURES.applied,
};

/**
 * The thread in one state. `brief` is the answer of the `answered` state
 * (default: the hand-written `recommend`); it is ignored in the others.
 */
export function conversation(state: ConversationState, brief: DecisionBriefData = BRIEF_FIXTURES.recommend): Conversation {
  const messages: ChatMessage[] = [
    { id: "q-1", role: "user", content: QUESTION, createdAt: at(14) },
    {
      id: "a-1",
      role: "assistant",
      agentId: "risk-analyst",
      content: CARD_REPLY,
      createdAt: at(13),
      parts: [proposalPart, planPart(PROCESS_FIXTURES.awaitingApproval)],
      toolCalls: [
        { name: "list_recovery_playbooks", args: {}, ok: true, row_count: 3 },
        { name: "draft_experiment_spec", args: {}, ok: true, row_count: 1 },
      ],
    },
  ];
  if (state === "answered") {
    messages.push({
      id: "a-2",
      role: "assistant",
      agentId: "risk-analyst",
      content: ANSWER_PROSE,
      createdAt: at(1),
      parts: [{ kind: "brief", data: brief }, planPart(PROCESS_FIXTURES.done)],
      toolCalls: [
        { name: "compare_strategies", args: {}, ok: true, row_count: 5 },
        { name: "get_run_kpis", args: {}, ok: true, row_count: 4 },
      ],
    });
  }
  return { state, messages, plan: PLAN[state], card: CARD[state] };
}

export interface StaticPartHandlers {
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onRetry?: (id: string) => void;
}

/** The two live parts, over this fixture's rows instead of the database. */
export function staticParts(thread: Conversation, handlers: StaticPartHandlers = {}): LiveParts {
  const noop = () => {};
  return {
    plan: (_data, toolActivity) => <ProcessLine {...thread.plan} toolActivity={toolActivity} />,
    proposal: (_proposalId, opts) => (
      <ProposalCardView
        skin={opts.skin}
        proposal={thread.card}
        onApprove={handlers.onApprove ?? noop}
        onReject={handlers.onReject ?? noop}
        onRetry={handlers.onRetry ?? noop}
      />
    ),
  };
}
