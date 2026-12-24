import type { ChatMessage } from "@/hooks/useProjectChat";
import { nextStepsAfter, offeredChoices } from "../../../supabase/functions/_shared/nextSteps";

/**
 * The next step under a plain answer: at most two reply buttons, chosen by
 * the one rule in _shared/nextSteps.ts from the data the turn read. Pressing
 * one posts its question as the user's next message. Only the newest answer
 * offers them, and nothing is drawn when there is nowhere to send to.
 */
export function NextSteps({ message, onSend, latest = true }: { message: ChatMessage; onSend?: (text: string) => void; latest?: boolean }) {
  if (!latest || !onSend || !message.content) return null;
  // A question comes first: its own choices are the only next step.
  const choices = offeredChoices(message.content);
  const steps = choices.length > 0 ? choices : nextStepsAfter(message.toolCalls ?? []);
  if (steps.length === 0) return null;
  return (
    <div data-next-steps="" className="mt-2.5 flex flex-wrap items-center gap-2">
      {steps.map((s, i) => (
        <button
          key={s.send}
          type="button"
          onClick={() => onSend(s.send)}
          title={s.send}
          className={
            i === 0
              ? "inline-flex min-h-11 items-center rounded-sm bg-foreground px-3 text-[13px] font-medium text-background hover:opacity-90 md:min-h-8"
              : "inline-flex min-h-11 items-center rounded-sm border border-[--hair-border] px-3 text-[13px] text-foreground hover:bg-[#f4f4f4] md:min-h-8"
          }
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
