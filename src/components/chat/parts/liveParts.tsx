import type { ReactNode } from "react";
import { PlanCard, type PlanPartData } from "../PlanCard";
import { ProposalCard } from "../ProposalCard";
import { ProcessLine } from "./ProcessLine";

/**
 * The two parts of a message that are LIVE ROWS rather than text
 * (ai-agents.md §21.2, §4.6): a plan and a proposal. Their part carries an id
 * and a snapshot; what is on screen is the row, read by a connected component
 * (`PlanCard`, `ProposalCard`).
 *
 * Every chat surface — the page's `MessageStream`, the phone's `ThreadView`,
 * the bubble's `ChatBubblePanel` — is otherwise a pure view of the messages it
 * is handed. It takes these two renderers as a prop, so the surface itself
 * reads nothing: the app passes nothing and gets `CONNECTED_PARTS`; the review
 * gallery and the surface tests pass renderers over fixtures and mount the
 * REAL surfaces with no client. One surface, one layout, two sources of rows.
 */
export interface LiveParts {
  /** `toolActivity`: the turn's tool-activity row, drawn inside the line's
   *  opened list rather than as a row of its own (ProcessLine). */
  plan: (data: PlanPartData, toolActivity?: ReactNode, opts?: {
    /** Draw nothing while the plan waits for the approval card beside it. */
    quiet?: boolean;
  }) => ReactNode;
  proposal: (
    proposalId: string | null | undefined,
    opts: { skin?: boolean; onSuggestUtterance?: (utterance: string) => void },
  ) => ReactNode;
}

/** The app's renderers: each reads its row and keeps it current. */
export const CONNECTED_PARTS: LiveParts = {
  plan: (data, toolActivity, opts) => <PlanCard data={data} toolActivity={toolActivity} quiet={opts?.quiet} />,
  proposal: (proposalId, opts) => <ProposalCard proposalId={proposalId} {...opts} />,
};

/**
 * The renderers of a replay (ai-agents.md section 34). The plan is the
 * snapshot its message carries, drawn with no connection: the connected card
 * posts a paid resume turn when its run ends. The proposal is its row as it
 * stands now, read only: no Approve, no Reject, no "viewed" event.
 */
export const REPLAY_PARTS: LiveParts = {
  plan: (data, toolActivity, opts) => <ProcessLine plan={data} now={0} toolActivity={toolActivity} quiet={opts?.quiet} />,
  proposal: (proposalId, { skin }) => <ProposalCard proposalId={proposalId} skin={skin} readOnly />,
};
