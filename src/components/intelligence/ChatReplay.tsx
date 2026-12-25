import { useEffect, useMemo, useState, type ComponentType } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { REPLAY_PARTS, type LiveParts } from "@/components/chat/parts/liveParts";
import {
  recordedOn, replayBack, replayFrame, replayNext, replayTick, replayTurns, REPLAY_START, type ReplayState,
} from "@/lib/chat/replay";
import { ChatWorkspaceView, type ChatWorkspaceViewProps } from "./ChatWorkspace";
import { cn } from "@/lib/utils";

/**
 * A saved conversation, played back for a presentation or a recording
 * (ai-agents.md section 34). The page's own layout over the thread's own
 * messages: nothing is asked, approved or run from here, and the bar that
 * says "Recorded" stands where the composer would be, always in view.
 *
 * Keys, for a presenter's clicker too: right arrow, Page Down or Space for
 * the next step, left arrow or Page Up to go back, Escape to leave.
 */
export function ChatReplay({
  messages,
  onExit,
  liveParts = REPLAY_PARTS,
  ...view
}: Pick<ChatWorkspaceViewProps, "agentId" | "userName" | "threadMode" | "fullScreen" | "onFullScreenChange"> & {
  messages: ChatMessage[];
  onExit: () => void;
  liveParts?: LiveParts;
}) {
  const turns = useMemo(() => replayTurns(messages), [messages]);
  const [state, setState] = useState<ReplayState>(REPLAY_START);
  const frame = useMemo(() => replayFrame(state, turns), [state, turns]);

  useEffect(() => {
    const tick = replayTick(state, turns);
    if (!tick) return;
    const t = setTimeout(() => setState(tick.to), tick.after);
    return () => clearTimeout(t);
  }, [state, turns]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      // Space on a focused button presses that button.
      if (e.key === " " && el?.closest?.("button, a, input")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") setState((s) => replayNext(s, turns));
      else if (e.key === "ArrowLeft" || e.key === "PageUp") setState(replayBack);
      else if (e.key === "Escape") onExit();
      else return;
      // Escape leaves the replay first; full screen keeps its own Escape.
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [turns, onExit]);

  // A reply button does what it did in the recording, or nothing: pressing
  // the one the user chose then sends that message without typing it.
  const press = (text: string) =>
    setState((s) => (s.phase === "idle" && turns[s.done]?.question?.content.trim() === text.trim() ? { ...s, phase: "waiting" } : s));

  const atEnd = state.done >= turns.length;
  return (
    <ChatWorkspaceView
      {...view}
      replaying
      onAgentChange={() => {}}
      onModeChange={() => {}}
      messages={frame.messages}
      loading={frame.loading}
      error={null}
      onSend={press}
      liveParts={liveParts}
      composer={
        <div data-replay="" className="rounded-sm border border-[--hair-border] bg-background">
          <div data-replay-input="" className={cn("min-h-[38px] whitespace-pre-wrap px-3 pb-1.5 pt-[9px] text-[14px] leading-[1.4]", frame.input ? "text-foreground" : "text-muted-foreground")}>
            {frame.input || (atEnd ? "End of the recording" : "")}
          </div>
          <div className="flex items-center gap-1 border-t border-[#ececec] py-1 pl-3 pr-1.5">
            <span data-recorded="" className="min-w-0 flex-1 text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">Recorded {recordedOn(turns)}</span> · waiting time shortened
            </span>
            <span className="px-1 font-mono text-[11px] tabular-nums text-muted-foreground">
              {state.done} / {turns.length}
            </span>
            <BarButton label="Start again" icon={RotateCcw} onClick={() => setState(REPLAY_START)} />
            <BarButton label="Back" icon={ChevronLeft} onClick={() => setState(replayBack)} />
            <BarButton label="Next" icon={ChevronRight} onClick={() => setState((s) => replayNext(s, turns))} disabled={atEnd} />
            <BarButton label="Leave the replay" icon={X} onClick={onExit} />
          </div>
        </div>
      }
    />
  );
}

function BarButton({ label, icon: Icon, onClick, disabled }: { label: string; icon: ComponentType<{ className?: string }>; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-muted-foreground hover:bg-[#f4f4f4] hover:text-foreground disabled:opacity-40 md:h-7 md:w-7"
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}
