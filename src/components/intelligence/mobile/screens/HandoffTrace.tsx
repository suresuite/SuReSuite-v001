/**
 * SC Intelligences — handoff trace (screen 07b, mobile handoff pass).
 *
 * One panel per intelligence that answered in this thread, each row a turn
 * the thread RECORDS: the tool calls the answer came back with, the sources
 * it cites, and the gap between the question and the answer (both stamps are
 * the thread's own). Between segments, the fact that the next answer came
 * from another intelligence; then the proposals filed in this thread.
 *
 * Phase D (ai-agents.md §30.1 finding U4) removed what was not recorded: a
 * turn with no citations used to be filled in from the intelligence's
 * DECLARED read domains and every row was stamped "completed read"; the note
 * between segments stated a reason for the handoff that nobody had given.
 * A turn that records no read now says so.
 */
import * as React from "react";
import { MobilePageHeader, MobilePanel, MobileRow } from "@/components/mobile";
import type { Thread } from "@/hooks/useChatThreads";
import type { Proposal } from "@/hooks/useProposals";
import { DrafterBadge } from "../primitives";
import { getIntel } from "../intel";
import { buildSegments, turnRow } from "./handoffSegments";

export function HandoffTraceScreen({
  thread,
  proposals,
  onBack,
}: {
  thread: Thread;
  proposals: Proposal[];
  onBack: () => void;
}) {
  const segments = React.useMemo(() => buildSegments(thread), [thread]);

  return (
    <>
      <MobilePageHeader variant="detail" title="Trace" subtitle="what this thread records" onBack={onBack} />
      <div className="flex flex-col gap-3 px-[var(--m-gutter)] pb-4">
        {segments.map((seg, i) => {
          const intel = getIntel(seg.intelId);
          const next = segments[i + 1] ? getIntel(segments[i + 1].intelId) : null;
          return (
            <React.Fragment key={i}>
              <MobilePanel label={`${intel.badge} · ${intel.name.toLowerCase()}`} accent={intel.fg}>
                {seg.turns.map((t, j) => {
                  const row = turnRow(t);
                  return (
                    <MobileRow
                      key={j}
                      label={row.label}
                      sub={row.sub}
                      value={t.durationS != null ? `${t.durationS}s` : undefined}
                    />
                  );
                })}
              </MobilePanel>

              {next && (
                <div
                  className="rounded-[4px] border border-[#d4d4d4] bg-white px-3 py-2.5 text-[12.5px] leading-[1.5] text-[#3f3f46] [text-wrap:pretty]"
                  style={{ borderLeft: "2px solid #18181b" }}
                >
                  Handed over: the next answer came from the {next.name.toLowerCase()}.
                </div>
              )}
            </React.Fragment>
          );
        })}

        <MobilePanel label="proposals filed in this thread" tone="primary" counter={proposals.length}>
          {proposals.length === 0 && (
            <div className="px-3 py-3 text-[13px] text-[#525252]">No proposal has been filed in this thread.</div>
          )}
          {proposals.map((p) => (
            <MobileRow
              key={p.id}
              leading={<DrafterBadge agentId={p.agent_id} />}
              label={p.title}
              sub={p.status}
            />
          ))}
        </MobilePanel>
      </div>
    </>
  );
}
