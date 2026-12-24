import { useState } from "react";
import { AlertCircle, ChevronRight, RotateCw } from "lucide-react";
import { explainChatError } from "@/lib/chat/chatError";
import { cn } from "@/lib/utils";

/**
 * A failed turn: one plain line, Retry when asking again can help, and the
 * raw error folded away. Retry answers the question already in the thread;
 * it does not send it a second time.
 */
export function ChatError({ error, onRetry, className }: { error: string; onRetry?: (() => void) | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const view = explainChatError(error);
  return (
    <div role="alert" data-chat-error="" className={cn("rounded-sm border border-[#f0c7cb] bg-[#fdf2f3] px-3 py-2 text-[13px] text-[#8a2a30]", className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-[12rem]">{view.line}</span>
        {view.retryable && onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            data-retry=""
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-[#8a2a30] px-2.5 text-[12.5px] font-medium hover:bg-[#f9e3e5] md:min-h-8"
          >
            <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
            Try again
          </button>
        ) : null}
        {view.detail ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex min-h-11 items-center gap-1 text-[12px] underline-offset-2 hover:underline md:min-h-8"
          >
            Details
            <ChevronRight aria-hidden="true" className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-90")} />
          </button>
        ) : null}
      </div>
      {open && view.detail ? (
        <pre data-error-detail="" className="mb-0 mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap border-t border-[#f0c7cb] pt-1.5 font-mono text-[11px] leading-[1.5] [overflow-wrap:anywhere]">
          {view.detail}
        </pre>
      ) : null}
    </div>
  );
}
