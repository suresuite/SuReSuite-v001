// The page the Project Intelligence clip is filmed on: the platform's own
// chat (MessageStream) over thread.json, one question and its answer at a
// time. Nothing here writes a word or a number of an answer.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router-dom";
import "@/index.css";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { ProposalCard } from "@/components/chat/ProposalCard";
import { REPLAY_PARTS } from "@/components/chat/parts/liveParts";
import thread from "./thread.json";

const all = thread as unknown as ChatMessage[];
/** The plan and the figures are the recorded ones; the card is the live one
 * over its recorded row (row.ts), so that Approve can be pressed. */
const parts = { ...REPLAY_PARTS, proposal: (id: string | null | undefined) => <ProposalCard proposalId={id} /> };
export interface Shot { ids: string[]; typed?: string }

export function Page() {
  const [shot, setShot] = useState<Shot>({ ids: [] });
  useEffect(() => {
    (window as unknown as { shot: (s: Shot) => void }).shot = (s) => flushSync(() => setShot(s));
    document.documentElement.dataset.ready = "yes";
  }, []);
  const shown = shot.ids.map((id) => all.find((m) => m.id === id)!);
  // A question while it is typed is the recorded one, cut.
  if (shot.typed !== undefined && shown.length) shown[shown.length - 1] = { ...shown[shown.length - 1], content: shot.typed };
  return <MessageStream key={shot.ids[0]} messages={shown} loading={false} error={null} threadMode="review" onModeChange={() => {}} mergedMeta onSend={() => {}} liveParts={parts} />;
}

createRoot(document.getElementById("root")!).render(<MemoryRouter><Page /></MemoryRouter>);
