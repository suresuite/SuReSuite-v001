import { useId, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { DARK_HAIRLINES } from "@/lib/chat/partStyles";
import type { ShortAnswerData } from "../../../../supabase/functions/_shared/shortAnswer";
import { StepButton } from "./cardKit";

/**
 * An answer in its short form (ai-agents.md section 37): one sentence, two
 * bars or three steps, and the line that says what the result is. The full
 * answer (`children`) is one press away, and is exactly what the thread
 * showed before.
 *
 * It prints the payload's words and numbers as given. `fill` places a bar
 * and is used for nothing else.
 */
export function ShortAnswer({
  short,
  card,
  onSend,
  latest = true,
  children,
}: {
  short: ShortAnswerData;
  /** What must stay on the face: an approval card, a running plan. */
  card?: ReactNode;
  onSend?: (message: string) => void;
  /** Only the newest answer takes a reply and shows its steps one by one. */
  latest?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId() + "-details";
  const actions = latest ? short.actions ?? [] : [];
  return (
    <div data-short-answer="" className={cn("w-full max-w-[560px]", DARK_HAIRLINES, (open || card) && "max-w-none")}>
      <p data-short-text="" className="m-0 max-w-[560px] text-[17px] font-semibold leading-[1.4] text-foreground [text-wrap:pretty]">{short.text}</p>

      {short.bars && (
        <figure className="m-0 mt-3 max-w-[560px]">
          <figcaption className="text-[13px] text-muted-foreground">{short.bars.title}</figcaption>
          <ul className="m-0 mt-2 list-none space-y-2.5 p-0">
            {short.bars.rows.map((r, i) => (
              <li key={i} data-short-bar={r.label}>
                <div className="flex items-baseline justify-between gap-3 text-[14px] leading-[1.4] text-foreground">
                  <span className="min-w-0 [text-wrap:pretty]">{r.label}</span>
                  <span className="text-[20px] font-semibold tabular-nums">{r.text}</span>
                </div>
                <span aria-hidden="true" className="mt-1 block h-3 w-full bg-[#efefef] dark:bg-neutral-800">
                  <span
                    className={cn("block h-full rounded-r-sm", i === short.bars!.rows.length - 1 ? "bg-foreground" : "bg-[#9a9a9a]")}
                    style={{ width: r.fill * 100 + "%" }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </figure>
      )}

      {short.steps && (
        <ol className="m-0 mt-2 list-none p-0">
          {short.steps.map((s, i) => (
            <li
              key={i}
              data-short-step=""
              className={cn(
                "flex items-baseline gap-3 py-1 text-[15px] leading-[1.45] text-foreground",
                latest && "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 motion-safe:[animation-fill-mode:both]",
              )}
              style={latest ? { animationDelay: 0.7 * i + "s" } : undefined}
            >
              <span aria-hidden="true" className="w-3 font-mono text-[12px] tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 [text-wrap:pretty]">{s}</span>
            </li>
          ))}
        </ol>
      )}

      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {actions.map((a, i) => (
            <StepButton key={a.id} step={a} primary={i === 0} onSend={onSend} />
          ))}
        </div>
      )}

      {card}

      {(short.note || children) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 text-[12.5px] leading-[1.45] text-muted-foreground">
          {short.note && <span data-short-note="">{short.note}</span>}
          {children && (
            <button
              type="button"
              data-short-toggle=""
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={panelId}
              className="inline-flex min-h-11 items-center gap-1 hover:text-foreground md:min-h-8"
            >
              <ChevronRight aria-hidden="true" className={cn("h-3 w-3 transition-transform", open && "rotate-90")} />
              {/* The card beside it has details of its own. */}
              {(open ? "Hide " : "Show ") + (card ? "the full reply" : "details")}
            </button>
          )}
        </div>
      )}
      {open && <div id={panelId} data-short-details="" className="mt-1">{children}</div>}
    </div>
  );
}
