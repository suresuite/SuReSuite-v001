import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRIEF_VERDICT_FALLBACK, BRIEF_VERDICT_TONES, PART_TREATMENTS } from "@/lib/chat/partStyles";
import {
  isDecisionBrief,
  type BriefAction,
  type BriefArm,
  type BriefStep,
  type BriefTable,
  type DecisionBriefData,
} from "../../../../supabase/functions/_shared/decisionBrief";
import { IntervalPlot } from "./IntervalPlot";
import { scalePosition, sharedIntervalScale, type IntervalScale } from "./intervalScale";

/**
 * The Decision Brief (ai-agents.md §30.6) — the answer to a decision
 * question, as one card in three layers:
 *
 *   1 · brief     open       what it stands on, the answer, the KPI at up to
 *                            three points, one row per arm, the next step
 *   2 · method    collapsed  how it was worked out · assumptions and limits
 *   3 · evidence  on request the full tables and the runs behind them
 *
 * THE ONE LAW (§4.6 non-negotiable 1, §30.9): the server computes, this
 * component formats and never computes. Every figure printed below is a
 * `text` field of the payload, printed as given. `mean` and `ci` reach
 * IntervalPlot to place a mark and go nowhere else; nothing here rounds,
 * sums, compares or ranks a result, and no word of the outcome is chosen
 * here — the headline, the reason and every verdict word are the payload's.
 * The only words this file owns are labels for what a field IS ("stated
 * cost", "recommended" on an arm the payload marks, "higher is better" from
 * the KPI's declared direction).
 *
 * A pure view: no fetching, no client, no surface-specific branch. The page,
 * the phone and the floating bubble render this same component, and the
 * layout answers to the card's OWN width through a container query — the
 * bubble is a narrow panel on a wide screen, which a viewport breakpoint
 * cannot see. `md:` is kept for what the viewport does decide: the 44px
 * touch floor.
 */

export interface DecisionBriefProps {
  brief: DecisionBriefData;
  /** Posts a next step's `message` as the user's next chat message, exactly
   * as if typed. A surface that cannot post leaves it out: the step is then
   * shown, disabled, with the reason — never hidden and never a dead button. */
  onSend?: (message: string) => void;
  /** The surface's own tool-activity row for this message, when it has one;
   * it sits inside "How this was worked out" instead of as a row of its own. */
  toolActivity?: ReactNode;
}

/* ── class constants (sharp dialect: rounded-sm, hairlines, mono kickers) ── */

const KICKER = "font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground";
const QUIET_BUTTON =
  "inline-flex min-h-11 items-center rounded-sm text-[13px] text-foreground underline decoration-[#c4c4c4] underline-offset-4 hover:decoration-foreground md:min-h-8";
const PRIMARY_BUTTON =
  "inline-flex min-h-11 items-center rounded-sm bg-foreground px-3.5 text-[13px] font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-8";

// One row per arm. Narrow (the phone, the bubble): label and verdict on the
// first line, the plot and its interval beneath, the stated cost under that.
// Wide: one line, five columns. The non-plot tracks are fixed so the plot
// column — and therefore the zero line — is the same in every row.
const ARM_GRID =
  "grid grid-cols-[minmax(0,1fr)_8.25rem] gap-x-3 [@container_(min-width:720px)]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_8.25rem_5.5rem_7.25rem] [@container_(min-width:720px)]:gap-x-4";
const AT_LABEL =
  "col-start-1 row-start-1 min-w-0 [@container_(min-width:720px)]:py-1";
/** Px from the top of a row to the middle of its first text line, in both
 * layouts: the whisker is drawn there (IntervalPlot markY). */
const FIRST_LINE_Y = 13;
const AT_PLOT =
  "relative col-start-1 row-start-2 min-h-[26px] min-w-0 self-stretch [@container_(min-width:720px)]:col-start-2 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:min-h-7";
const AT_DELTA =
  "col-start-2 row-start-2 min-w-0 pt-1 [@container_(min-width:720px)]:col-start-3 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:py-1";
const AT_COST =
  "col-span-2 col-start-1 row-start-3 min-w-0 [@container_(min-width:720px)]:col-span-1 [@container_(min-width:720px)]:col-start-4 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:py-1";
const AT_VERDICT =
  "col-start-2 row-start-1 min-w-0 [@container_(min-width:720px)]:col-start-5 [@container_(min-width:720px)]:py-1";
/** Shown only where the row is one line and the column needs its header. */
const WIDE_ONLY = "sr-only [@container_(min-width:720px)]:not-sr-only";
/** Shown only where the row is stacked and the cell needs its own label. */
const NARROW_ONLY = "[@container_(min-width:720px)]:sr-only";

/* ── defensive reads: isDecisionBrief() vouches for the top level only ──── */

const listOf = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const textOf = (v: unknown): string => (typeof v === "string" ? v : "");

/* ── layer 2 / 3 disclosure line ──────────────────────────────────────── */

function Disclosure({
  label,
  summary,
  open,
  onToggle,
  panelId,
  children,
}: {
  label: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  panelId: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-[--zinc-border]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left text-[12.5px] leading-[1.45] text-muted-foreground hover:text-foreground md:min-h-0 md:py-1"
      >
        <ChevronRight aria-hidden="true" className={cn("h-3 w-3 shrink-0 transition-transform", open && "rotate-90")} />
        <span className="min-w-0 flex-1 [text-wrap:pretty]">
          <span className="font-medium">{label}</span>
          {summary ? <span> · {summary}</span> : null}
        </span>
      </button>
      {open && (
        <div id={panelId} className="pb-3 pl-5 text-[12.5px] leading-[1.55] text-foreground">
          {children}
        </div>
      )}
    </div>
  );
}

/* ── layer 1 pieces ───────────────────────────────────────────────────── */

function Verdict({ arm, hasTarget }: { arm: BriefArm; hasTarget: boolean }) {
  const tone = BRIEF_VERDICT_TONES[arm.verdict] ?? BRIEF_VERDICT_FALLBACK;
  return (
    <div className="text-right text-[12.5px] leading-[1.4] [@container_(min-width:720px)]:text-left">
      {/* The verdict is a printed word. The mark and the tone sit beside it
          and are never the only carrier. */}
      <span className={cn("font-medium", tone.tone)}>
        {tone.mark ? <span aria-hidden="true">{tone.mark} </span> : null}
        {arm.verdict_text}
      </span>
      {hasTarget && typeof arm.meets_target === "boolean" && (
        <span className="block text-[11px] leading-[1.3] text-muted-foreground">
          {arm.meets_target ? "meets the target" : "misses the target"}
        </span>
      )}
    </div>
  );
}

/** The mark on an arm the payload names. One arm named (`recommend`) wears
 * the ink chip; several named (`tie`) wear the outlined one, so a tie never
 * reads as a pick. The word is the same and is always printed. */
const NAMED_CHIP =
  "inline-block whitespace-nowrap rounded-sm px-1.5 align-[1px] font-mono text-[9.5px] font-normal uppercase leading-[1.5] tracking-[0.12em]";

function ArmRow({
  arm,
  scale,
  hasTarget,
  basisInRow,
  soleNamed,
}: {
  arm: BriefArm;
  scale: IntervalScale | null;
  hasTarget: boolean;
  /** false when every interval shares one basis and the caption prints it once. */
  basisInRow: boolean;
  /** true when this is the only arm the payload names. */
  soleNamed: boolean;
}) {
  const delta = arm.delta ?? null;
  const value = arm.value ?? null;
  const cost = arm.stated_cost ?? null;
  const named = arm.recommended === true;
  return (
    <div
      role="row"
      data-arm-role={arm.role}
      data-recommended={named ? "true" : undefined}
      className={cn(ARM_GRID, "border-t border-[--zinc-border] py-2 [@container_(min-width:720px)]:py-0")}
    >
      <div role="cell" className={cn(AT_LABEL, "text-[13px] leading-[1.4] text-foreground [overflow-wrap:anywhere]")}>
        <span className={cn(named && "mr-2 font-semibold")}>{arm.label}</span>
        {/* Marked by a printed word and by weight — never by colour alone. */}
        {named && (
          <span className={cn(NAMED_CHIP, soleNamed ? PART_TREATMENTS.brief.chip : "border border-foreground text-foreground")}>
            recommended
          </span>
        )}
      </div>
      <div role="cell" className={AT_PLOT}>
        {scale && (
          <IntervalPlot
            scale={scale}
            interval={delta ? { mean: delta.mean, ci: delta.ci } : null}
            label={arm.label}
            intervalText={delta ? delta.text : ""}
            markY={FIRST_LINE_Y}
            className="absolute inset-0"
          />
        )}
      </div>
      <div role="cell" className={cn(AT_DELTA, "text-[12.5px] leading-[1.4]")}>
        {delta ? (
          <>
            <span className="block font-mono tabular-nums text-foreground">{delta.text}</span>
            {basisInRow && delta.basis ? (
              <span className="block text-[10.5px] leading-[1.3] text-muted-foreground">{delta.basis}</span>
            ) : null}
          </>
        ) : value ? (
          <>
            <span className="font-mono tabular-nums text-foreground">{value.text}</span>
            <span className="text-[10.5px] text-muted-foreground"> mean</span>
          </>
        ) : (
          <span aria-hidden="true" className="text-muted-foreground">—</span>
        )}
      </div>
      {arm.role === "strategy" ? (
        <div role="cell" className={cn(AT_COST, "text-[12px] leading-[1.4] [@container_(min-width:720px)]:text-[12.5px]")}>
          <span className={cn(NARROW_ONLY, "text-muted-foreground")}>Stated cost </span>
          {cost ? (
            <span className="font-mono tabular-nums text-foreground">{cost.text}</span>
          ) : (
            <span className="text-muted-foreground">none stated</span>
          )}
        </div>
      ) : (
        <div role="cell" className={cn(AT_COST, "hidden [@container_(min-width:720px)]:block")} />
      )}
      <div role="cell" className={AT_VERDICT}>
        <Verdict arm={arm} hasTarget={hasTarget} />
      </div>
    </div>
  );
}

function StepButton({
  step,
  primary,
  onSend,
}: {
  step: BriefAction;
  primary: boolean;
  onSend?: (message: string) => void;
}) {
  const look = primary ? PRIMARY_BUTTON : QUIET_BUTTON;
  if (step.kind === "link") {
    const href = textOf(step.href);
    // In-app only: "/…" and never "//host" (a protocol-relative URL).
    if (!href.startsWith("/") || href.startsWith("//")) return null;
    return (
      <Link to={href} className={look} data-step={step.id}>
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
      className={cn(look, !onSend && !primary && "cursor-not-allowed text-muted-foreground no-underline")}
      data-step={step.id}
      disabled={!onSend}
      onClick={() => onSend?.(message)}
    >
      {step.label}
    </button>
  );
}

/* ── layer 2 / 3 bodies ───────────────────────────────────────────────── */

const STEP_TONE: Record<string, string> = {
  done: "text-muted-foreground",
  skipped: "text-muted-foreground",
  failed: "text-red-700 dark:text-red-400",
};

function MethodBody({ steps, rule, toolActivity }: { steps: BriefStep[]; rule: string; toolActivity?: ReactNode }) {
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

function LimitsBody({ assumptions, deviations }: { assumptions: string[]; deviations: string[] }) {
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
    </>
  );
}

const DETAIL_TH =
  "whitespace-nowrap border-b border-[--zinc-border] bg-[#fafafa] px-2.5 py-1.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground dark:bg-muted";
const DETAIL_TD =
  "whitespace-nowrap border-b border-[#f0f0f0] px-2.5 py-1.5 font-mono text-[12px] tabular-nums text-foreground dark:border-border";

function DetailTable({ table }: { table: BriefTable }) {
  const columns = listOf<string>(table.columns);
  const rows = listOf<string[]>(table.rows);
  return (
    <div className="mt-2.5 first:mt-0">
      <div className={cn(KICKER, "mb-1")}>{table.title}</div>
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
                    <td key={j} className={DETAIL_TD}>{cell}</td>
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

function ResultsBody({ tables, runs }: { tables: BriefTable[]; runs: Array<{ id: string; label: string }> }) {
  return (
    <>
      {tables.map((t, i) => (
        <DetailTable key={i} table={t} />
      ))}
      {runs.length > 0 && (
        <>
          <div className={cn(KICKER, "mb-0.5 mt-2.5")}>Runs</div>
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

/* ── the brief ────────────────────────────────────────────────────────── */

export function DecisionBrief({ brief, onSend, toolActivity }: DecisionBriefProps) {
  const [openMethod, setOpenMethod] = useState(false);
  const [openLimits, setOpenLimits] = useState(false);
  const [openResults, setOpenResults] = useState(false);
  const uid = useId();

  // A payload this build does not understand is never half-rendered: the
  // surface shows the message's text instead (decisionBrief.ts).
  if (!isDecisionBrief(brief)) return null;

  const arms = listOf<BriefArm>(brief.arms);
  const figures = listOf<DecisionBriefData["figures"][number]>(brief.figures);
  const steps = listOf<BriefAction>(brief.next_steps);
  const method = listOf<BriefStep>(brief.method);
  const assumptions = listOf<string>(brief.assumptions);
  const deviations = listOf<string>(brief.trust.deviations);
  const tables = listOf<BriefTable>(brief.details);
  const runs = listOf<{ id: string; label: string }>(brief.runs);
  const kpi = brief.question.kpi;
  const target = brief.question.target ?? null;
  const exploratory = brief.trust.mode === "exploratory";
  const trustText = textOf(brief.trust.text);
  // An exploratory brief says so in its own trust line (briefViolations).
  // Should one ever arrive that does not, the mode the server reported is
  // still printed as a word — it is never left to weight or a mark alone.
  const saysExploratory = /exploratory/i.test(trustText);

  // Placement only: one scale for every row, so lengths are comparable.
  const scale = sharedIntervalScale(arms.map((a) => a.delta ?? null));
  const hasStrategyDelta = arms.some((a) => a.role === "strategy" && a.delta);
  const hasStrategy = arms.some((a) => a.role === "strategy");
  // How each difference was formed, as the payload words it. When every row
  // says the same thing it is printed once, in the caption; when rows differ
  // (a descriptive difference beside paired ones) each row prints its own.
  const bases = Array.from(new Set(arms.map((a) => textOf(a.delta?.basis)).filter(Boolean)));
  const sharedBasis = bases.length === 1 ? bases[0] : null;
  const soleNamed = arms.filter((a) => a.recommended === true).length === 1;
  const hasReferenceDelta = arms.some((a) => a.role === "reference" && a.delta);

  // The first primary step is the one button; every other step is quiet.
  const primary = steps.find((s) => s.primary === true) ?? null;
  const quiet = steps.filter((s) => s !== primary);
  const blockedSend = !onSend && steps.some((s) => s.kind === "send");

  const methodId = uid + "-method";
  const limitsId = uid + "-limits";
  const resultsId = uid + "-results";
  const replications = brief.trust.replications;

  return (
    <section
      role="region"
      aria-label={"Decision brief: " + brief.headline}
      data-brief-outcome={brief.outcome}
      className={cn("w-full min-w-0 [container-type:inline-size]", PART_TREATMENTS.brief.card)}
    >
      <div className="px-3.5 pb-1.5 pt-3 [@container_(min-width:720px)]:px-5 [@container_(min-width:720px)]:pt-4">
        {/* ── trust line (T4): what this result stands on ─────────────── */}
        <div className="font-mono text-[11px] leading-[1.6] text-muted-foreground">
          {brief.persona?.name ? (
            <>
              <span className="text-[10px] uppercase tracking-[0.16em] text-foreground">{brief.persona.name}</span>
              <span aria-hidden="true"> · </span>
            </>
          ) : null}
          {/* The payload's own words, exactly as given. */}
          <span className={cn(exploratory && "font-semibold text-foreground")}>
            {exploratory ? <span aria-hidden="true">⚠ </span> : null}
            {exploratory && !saysExploratory ? <span className="uppercase">Exploratory — </span> : null}
            {trustText}
          </span>
          {typeof replications === "number" && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="whitespace-nowrap tabular-nums">
                {replications} {replications === 1 ? "replication" : "replications"}
              </span>
            </>
          )}
          {deviations.length > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <button
                type="button"
                onClick={() => setOpenLimits(true)}
                aria-controls={limitsId}
                className="-my-[11px] inline-flex min-h-11 items-center whitespace-nowrap py-[11px] font-mono text-[11px] text-foreground underline decoration-[#c4c4c4] underline-offset-4 hover:decoration-foreground md:my-0 md:min-h-0 md:py-0"
              >
                {deviations.length} protocol {deviations.length === 1 ? "deviation" : "deviations"}
              </button>
            </>
          )}
        </div>

        {/* ── the answer: the only large text on the card ─────────────── */}
        <h3 className="mb-0 mt-2 text-[19px] font-semibold leading-[1.25] tracking-[-0.01em] text-foreground [text-wrap:balance] [@container_(min-width:720px)]:text-[22px]">
          {brief.headline}
        </h3>
        {brief.reason ? (
          <p className="mb-0 mt-1.5 max-w-[72ch] text-[14px] leading-[1.5] text-foreground [text-wrap:pretty]">{brief.reason}</p>
        ) : null}
        {brief.interpretation ? (
          <p className="mb-0 mt-2 max-w-[72ch] border-l border-[--hair-border] pl-3 text-[13px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">
            <span className={cn(KICKER, "mr-2")}>Interpretation</span>
            {brief.interpretation}
          </p>
        ) : null}

        {/* ── the KPI asked about, at up to three points ──────────────── */}
        {(figures.length > 0 || kpi?.label) && (
          <div className="mt-3.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-[1.4]">
              {kpi?.label ? <span className={KICKER}>{kpi.label}</span> : null}
              {brief.question.disruption ? (
                <span className="text-[12px] text-muted-foreground">{brief.question.disruption}</span>
              ) : null}
              {target ? (
                <span className="text-[12px] text-muted-foreground">
                  <span aria-hidden="true">· </span>target <span className="font-mono tabular-nums text-foreground">{target.text}</span>
                </span>
              ) : null}
            </div>
            {figures.length > 0 && (
              <div
                className="mt-1.5 grid border-y border-[--zinc-border]"
                style={{ gridTemplateColumns: "repeat(" + figures.length + ", minmax(0, 1fr))" }}
              >
                {figures.map((f, i) => (
                  <div key={i} className="flex min-w-0 flex-col justify-between border-l border-[--zinc-border] px-3 py-2 first:border-l-0 first:pl-0">
                    <div className={cn(KICKER, "leading-[1.35]")}>{f.label}</div>
                    <div className="mt-0.5 text-[17px] font-semibold leading-tight tabular-nums tracking-[-0.01em] text-foreground">
                      {f.text}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── one row per arm ─────────────────────────────────────────── */}
        {arms.length > 0 && (
          <div className="mt-3.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px] leading-[1.4] text-muted-foreground">
              <span className={KICKER}>Change in {kpi?.label}</span>
              {/* The helpful direction, in words, once. */}
              {typeof kpi?.lower_is_better === "boolean" && (
                <span>
                  <span aria-hidden="true">· </span>
                  {kpi.lower_is_better ? "lower is better" : "higher is better"}
                </span>
              )}
              {/* What each difference is against — the contract's definition
                  of an arm's delta, by role (decisionBrief.ts BriefArm.delta). */}
              {(hasStrategyDelta || hasReferenceDelta) && (
                <span className="basis-full [text-wrap:pretty] [@container_(min-width:720px)]:basis-auto">
                  <span aria-hidden="true" className="hidden [@container_(min-width:720px)]:inline">· </span>
                  {hasStrategyDelta ? "each strategy against no response" : null}
                  {hasStrategyDelta && hasReferenceDelta ? ", " : null}
                  {hasReferenceDelta ? "no response against the baseline" : null}
                  {/* One basis for every row: printed here, once, as given. */}
                  {sharedBasis ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span data-brief-basis="">{sharedBasis}</span>
                    </>
                  ) : null}
                </span>
              )}
            </div>
            <div role="table" aria-label="Scenarios compared" className="mt-1">
              <div role="row" className={cn(ARM_GRID, "items-end pb-1 leading-[1.4]")}>
                <span role="columnheader" className={cn(KICKER, AT_LABEL, WIDE_ONLY, "[@container_(min-width:720px)]:py-0")}>Scenario</span>
                <span role="columnheader" className={cn(AT_PLOT, "h-3.5 min-h-0 self-end [@container_(min-width:720px)]:min-h-0")}>
                  <span className="sr-only">Interval against zero</span>
                  {scale && (
                    <span
                      className="absolute bottom-0 -translate-x-1/2 font-mono text-[10px] leading-none tabular-nums text-muted-foreground"
                      style={{ left: scalePosition(scale, 0) + "%" }}
                    >
                      0
                    </span>
                  )}
                </span>
                <span role="columnheader" className={cn(KICKER, AT_DELTA, "[@container_(min-width:720px)]:py-0")}>Difference</span>
                {/* No strategy, no cost to state: the track stays, the header does not. */}
                {hasStrategy ? (
                  <span role="columnheader" className={cn(KICKER, AT_COST, WIDE_ONLY, "[@container_(min-width:720px)]:py-0")}>Stated cost</span>
                ) : null}
                <span role="columnheader" className={cn(KICKER, AT_VERDICT, WIDE_ONLY, "[@container_(min-width:720px)]:py-0")}>Verdict</span>
              </div>
              {arms.map((arm, i) => (
                <ArmRow
                  key={i}
                  arm={arm}
                  scale={scale}
                  hasTarget={target !== null}
                  basisInRow={sharedBasis === null}
                  soleNamed={soleNamed}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── the next step: one button, the rest quiet ───────────────── */}
        {steps.length > 0 && (
          <div className="mt-3 border-t border-[--zinc-border] pt-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {primary && <StepButton step={primary} primary onSend={onSend} />}
              {quiet.map((s) => (
                <StepButton key={s.id} step={s} primary={false} onSend={onSend} />
              ))}
            </div>
            {blockedSend && (
              <div className="mt-1 text-[11.5px] leading-[1.4] text-muted-foreground">
                A follow-up cannot be sent from this view. Type it in the chat instead.
              </div>
            )}
          </div>
        )}

        {/* ── layers 2 and 3: collapsed, one line each ────────────────── */}
        <div className="mt-2.5">
          <Disclosure
            label="How this was worked out"
            summary={textOf(brief.method_summary)}
            open={openMethod}
            onToggle={() => setOpenMethod((v) => !v)}
            panelId={methodId}
          >
            <MethodBody steps={method} rule={textOf(brief.rule)} toolActivity={toolActivity} />
          </Disclosure>
          <Disclosure
            label={"Assumptions and limits (" + assumptions.length + ")"}
            summary={
              deviations.length > 0
                ? deviations.length + " protocol " + (deviations.length === 1 ? "deviation" : "deviations")
                : undefined
            }
            open={openLimits}
            onToggle={() => setOpenLimits((v) => !v)}
            panelId={limitsId}
          >
            <LimitsBody assumptions={assumptions} deviations={deviations} />
          </Disclosure>
          {(tables.length > 0 || runs.length > 0) && (
            <Disclosure
              label="Full results"
              open={openResults}
              onToggle={() => setOpenResults((v) => !v)}
              panelId={resultsId}
            >
              <ResultsBody tables={tables} runs={runs} />
            </Disclosure>
          )}
        </div>
      </div>
    </section>
  );
}
