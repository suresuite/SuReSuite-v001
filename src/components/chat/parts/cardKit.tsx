import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BriefAction, BriefStep, BriefTable } from "../../../../supabase/functions/_shared/decisionBrief";

/**
 * What the two answer cards share (ai-agents.md §30.6; owner design
 * 2026-12-05): the Decision Brief (DecisionBrief.tsx) and the Answer Card
 * (AnswerCard.tsx) are one family — the same kicker, the same figure tiles,
 * the same buttons and the same "Show your work" — so each is drawn here
 * ONCE and the two cards cannot drift apart.
 *
 * Every piece is a pure view of payload fields: it prints `text` as given,
 * and nothing here formats, rounds, sums, compares or ranks a result.
 */

/* ── class constants (sharp dialect: rounded-sm, hairlines, mono kickers) ── */

export const KICKER = "font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground";
export const QUIET_LINK =
  "inline-flex min-h-11 items-center rounded-sm text-[13px] text-foreground underline decoration-[#c4c4c4] underline-offset-4 hover:decoration-foreground md:min-h-8";
export const QUIET_BUTTON =
  "inline-flex min-h-11 items-center rounded-sm border border-[--hair-border] bg-background px-3 text-[13px] text-foreground hover:border-foreground disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:border-[--hair-border] md:min-h-8";
export const PRIMARY_BUTTON =
  "inline-flex min-h-11 items-center rounded-sm bg-foreground px-3.5 text-[13px] font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-8";

/** Shown only where a row is stacked and the cell needs its own label. */
export const NARROW_ONLY = "[@container_(min-width:720px)]:sr-only";

/** The figure tiles. Where the card is 520px or wider, one column per
 * figure and each tile stacked: label, value, difference. Narrower — a phone —
 * they are a list, one figure a line with its value at the right and its
 * difference under it: three columns of a printed interval do not fit a
 * phone, and the payload's text is never shortened to make them. Literal
 * classes, so the build keeps them. */
export const TILE_COLUMNS = [
  "grid-cols-1",
  "grid-cols-1",
  "grid-cols-1 [@container_(min-width:520px)]:grid-cols-2",
  "grid-cols-1 [@container_(min-width:520px)]:grid-cols-3",
];
export const TILE =
  "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 bg-background px-3 py-2 [@container_(min-width:520px)]:flex [@container_(min-width:520px)]:flex-col [@container_(min-width:520px)]:items-stretch [@container_(min-width:520px)]:py-2.5";
export const TILE_VALUE =
  "text-right text-[17px] font-semibold leading-tight tabular-nums tracking-[-0.01em] text-foreground [@container_(min-width:520px)]:mt-1 [@container_(min-width:520px)]:text-left [@container_(min-width:520px)]:text-[20px]";
export const TILE_DELTA =
  "col-span-2 mt-0.5 text-[11.5px] leading-[1.35] text-muted-foreground [text-wrap:pretty] [@container_(min-width:520px)]:mt-1";

/* ── defensive reads: a guard vouches for the top level only ──────────── */

export const listOf = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const textOf = (v: unknown): string => (typeof v === "string" ? v : "");

export function StepButton({
  step,
  primary,
  onSend,
}: {
  step: BriefAction;
  primary: boolean;
  onSend?: (message: string) => void;
}) {
  if (step.kind === "link") {
    const href = textOf(step.href);
    // In-app only: "/…" and never "//host" (a protocol-relative URL).
    if (!href.startsWith("/") || href.startsWith("//")) return null;
    return (
      <Link to={href} className={primary ? PRIMARY_BUTTON : QUIET_LINK} data-step={step.id}>
        {step.label}
        {!primary && <span aria-hidden="true">&nbsp;→</span>}
      </Link>
    );
  }
  const message = textOf(step.message);
  if (step.kind !== "send" || !message) return null;
  return (
    <button
      type="button"
      className={primary ? PRIMARY_BUTTON : QUIET_BUTTON}
      data-step={step.id}
      disabled={!onSend}
      onClick={() => onSend?.(message)}
    >
      {step.label}
    </button>
  );
}

/* ── Show your work: Steps · Assumptions · Evidence ───────────────────── */

export const STEP_TONE: Record<string, string> = {
  done: "text-muted-foreground",
  skipped: "text-muted-foreground",
  failed: "text-red-700 dark:text-red-400",
};

export function StepsBody({ steps, rule, toolActivity }: { steps: BriefStep[]; rule: string; toolActivity?: ReactNode }) {
  return (
    <>
      {steps.length > 0 && (
        <ol className="m-0 list-decimal space-y-1 pl-5 marker:font-mono marker:text-[11px] marker:text-muted-foreground">
          {steps.map((s) => (
            <li key={s.id}>
              <span className="text-foreground">{s.label}</span>
              {s.detail ? <span className="text-muted-foreground"> — {s.detail}</span> : null}
              {/* The status is a state the procedure reported, printed as a word. */}
              <span className={cn("ml-2 font-mono text-[10px] uppercase tracking-[0.12em]", STEP_TONE[s.status] ?? "text-muted-foreground")}>
                {s.status}
              </span>
            </li>
          ))}
        </ol>
      )}
      {rule && (
        <p className="mb-0 mt-2 leading-[1.55] text-foreground [text-wrap:pretty]">
          {/* What the field IS, not a claim that it ran: on a partial study
              the procedure reports the rule and a skipped step beside it. */}
          <span className="font-medium">Decision rule:</span> {rule}
        </p>
      )}
      {toolActivity ? <div className="mt-2">{toolActivity}</div> : null}
    </>
  );
}

export function LimitsBody({ assumptions, deviations }: { assumptions: string[]; deviations: string[] }) {
  return (
    <>
      {assumptions.length > 0 && (
        <ul className="m-0 list-disc space-y-1 pl-5 marker:text-muted-foreground">
          {assumptions.map((a, i) => (
            <li key={i} className="[text-wrap:pretty]">{a}</li>
          ))}
        </ul>
      )}
      {deviations.length > 0 && (
        <>
          <div className={cn(KICKER, "mb-1 mt-2.5")}>Protocol deviations</div>
          <ul className="m-0 list-disc space-y-1 pl-5 marker:text-muted-foreground">
            {deviations.map((d, i) => (
              <li key={i} className="[text-wrap:pretty]">{d}</li>
            ))}
          </ul>
        </>
      )}
      {assumptions.length === 0 && deviations.length === 0 && (
        <p className="m-0 text-muted-foreground">The procedure reported none.</p>
      )}
    </>
  );
}

export const DETAIL_TH =
  "whitespace-nowrap border-b border-[--zinc-border] bg-[#fafafa] px-2.5 py-1.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground dark:bg-muted";
export const DETAIL_TD =
  "whitespace-nowrap border-b border-[#f0f0f0] px-2.5 py-1.5 font-mono text-[12px] tabular-nums text-foreground dark:border-border";

/** A cell longer than this is a sentence, not a figure: it wraps, so no part of it is off the card. */
const SENTENCE = 48;

export function DetailTable({ table, titled = true }: { table: BriefTable; titled?: boolean }) {
  const columns = listOf<string>(table.columns);
  const rows = listOf<string[]>(table.rows);
  return (
    <div className="mt-2.5 first:mt-0">
      {/* Untitled where a heading above already names it (a chart's Table view). */}
      {titled ? <div className={cn(KICKER, "mb-1")}>{table.title}</div> : null}
      {/* §2.7: the table scrolls, the identifying column stays (sticky left-0). */}
      <div className="overflow-x-auto rounded-sm border border-[--zinc-border]">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i} scope="col" className={cn(DETAIL_TH, i === 0 && "sticky left-0 z-[1]")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="[&:last-child>*]:border-b-0">
                {listOf<string>(r).map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className={cn(DETAIL_TD, "sticky left-0 z-[1] whitespace-normal bg-background text-left font-sans font-medium")}>
                      {/* The frozen label wraps where the card is narrow, so
                          it never crowds the figures off the screen. */}
                      <span className="block w-[8.5rem] [overflow-wrap:anywhere] [@container_(min-width:720px)]:w-auto">{cell}</span>
                    </th>
                  ) : (
                    <td key={j} className={cn(DETAIL_TD, String(cell).length > SENTENCE && "min-w-[14rem] whitespace-normal font-sans")}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={cn(NARROW_ONLY, "mt-1 text-[11px] text-muted-foreground")}>
        swipe the table sideways for the remaining columns
      </div>
    </div>
  );
}

export function EvidenceBody({ tables, runs }: { tables: BriefTable[]; runs: Array<{ id: string; label: string }> }) {
  return (
    <>
      {tables.map((t, i) => (
        <DetailTable key={i} table={t} />
      ))}
      {runs.length > 0 && (
        <>
          <div className={cn(KICKER, "mb-0.5 mt-2.5 first:mt-0")}>Runs</div>
          <ul className="m-0 list-none p-0">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline gap-x-2">
                <Link
                  to={"/simulation-lab?run=" + encodeURIComponent(r.id)}
                  className="inline-flex min-h-11 items-center text-foreground underline decoration-[#c4c4c4] underline-offset-4 hover:decoration-foreground md:min-h-0"
                >
                  {r.label}
                </Link>
                <span className="min-w-0 break-all font-mono text-[10.5px] text-muted-foreground">{r.id}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export type WorkTab = "steps" | "limits" | "evidence";

/**
 * The tabs of "Show your work". A WAI-ARIA tablist: the selected tab is the
 * one in the tab order, the arrow keys and Home/End move between tabs, and
 * each panel is labelled by its tab. Every tab is a 44px target on touch.
 */
export function WorkTabs({
  rootId: id,
  tabs,
  selected,
  onSelect,
  children,
}: {
  /** The DOM id the "Show your work" control points at. */
  rootId: string;
  tabs: Array<{ key: WorkTab; label: string }>;
  selected: WorkTab;
  onSelect: (tab: WorkTab) => void;
  children: ReactNode;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (e: KeyboardEvent<HTMLButtonElement>) => {
    const at = tabs.findIndex((t) => t.key === selected);
    const next =
      e.key === "ArrowRight" ? (at + 1) % tabs.length
        : e.key === "ArrowLeft" ? (at - 1 + tabs.length) % tabs.length
          : e.key === "Home" ? 0
            : e.key === "End" ? tabs.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    onSelect(tabs[next].key);
    refs.current[tabs[next].key]?.focus();
  };
  return (
    <div id={id} className="mt-1">
      <div role="tablist" aria-label="Show your work" className="flex gap-1 border-b border-[--zinc-border]">
        {tabs.map((t) => {
          const on = t.key === selected;
          return (
            <button
              key={t.key}
              ref={(el) => {
                refs.current[t.key] = el;
              }}
              type="button"
              role="tab"
              id={id + "-tab-" + t.key}
              aria-selected={on}
              aria-controls={id + "-panel-" + t.key}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(t.key)}
              onKeyDown={move}
              className={cn(
                "-mb-px inline-flex min-h-11 items-center border-b-2 px-2 text-[12.5px] md:min-h-8",
                on ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={id + "-panel-" + selected}
        aria-labelledby={id + "-tab-" + selected}
        tabIndex={0}
        className="pt-2.5 text-[12.5px] leading-[1.55] text-foreground outline-none focus-visible:ring-1 focus-visible:ring-foreground"
      >
        {children}
      </div>
    </div>
  );
}

/** The control that opens "Show your work", with what was done counted. */
export function ShowWorkButton({
  open,
  controls,
  summary,
  onToggle,
}: {
  open: boolean;
  controls: string;
  summary: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      data-show-work=""
      className="ml-auto inline-flex min-h-11 items-center gap-1.5 text-[12.5px] text-foreground hover:underline md:min-h-8"
    >
      <span className="font-medium">Show your work</span>
      {summary ? <span className="text-muted-foreground">· {summary}</span> : null}
      <ChevronDown aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")} />
    </button>
  );
}
