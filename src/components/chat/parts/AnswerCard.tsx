import { useId, useState, type ReactNode } from "react";
import { AlertTriangle, Database, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { PART_TREATMENTS } from "@/lib/chat/partStyles";
import {
  isAnswerCard,
  type AnswerBarsChart,
  type AnswerCardData,
  type AnswerFigure,
  type AnswerIntervalsChart,
} from "../../../../supabase/functions/_shared/answerCard";
import type { BriefAction, BriefStep, BriefTable } from "../../../../supabase/functions/_shared/decisionBrief";
import {
  DetailTable,
  EvidenceBody,
  KICKER,
  LimitsBody,
  listOf,
  ShowWorkButton,
  StepButton,
  StepsBody,
  textOf,
  TILE,
  TILE_COLUMNS,
  TILE_DELTA,
  TILE_VALUE,
  WorkTabs,
  type WorkTab,
} from "./cardKit";
import { IntervalPlot } from "./IntervalPlot";
import { Line, Pair } from "./AnswerLine";
import { barScale, scalePosition, sharedIntervalScale, type IntervalScale } from "./intervalScale";

/**
 * The Answer Card (ai-agents.md §30.6; owner design 2026-12-05, "scenario
 * library") — every answer with figures worth seeing that is not a decision:
 * the critical-node ranking, the most central nodes, the stress test, a
 * sweep, the pre-run check. The Decision Brief's sibling, built from the same
 * kit (cardKit.tsx), so the two read as one family:
 *
 *   what it is    the kind of answer, then what it is about
 *   the answer    the headline (the only large text) and its one reason
 *   figures       up to three tiles: label, value, the line under it
 *   one chart     ranked bars or intervals against zero, with a Chart /
 *                 Table switch; with no chart, the table is the body
 *   next steps    one solid button, the rest quiet
 *   stands on     the trust line (T4) and Show your work: Steps,
 *                 Assumptions, Evidence
 *
 * THE ONE LAW (§4.6 non-negotiable 1, §30.9): the server computes, this
 * component formats and never computes. Every figure printed is a `text`
 * field of the payload, printed as given; `raw` and `interval` place a mark
 * and go nowhere else (intervalScale.ts is the only arithmetic, and it only
 * places). A mark's colour is the payload's `tone`, chosen by the producer,
 * and the row always says in words what the colour says (§17.2).
 *
 * A pure view, one component for the page, the phone and the floating
 * bubble; the layout answers to the card's own width (a container query).
 */

export interface AnswerCardProps {
  card: AnswerCardData;
  /** Posts a next step's `message` as the user's next chat message. A
   * surface that cannot post leaves it out: the step is then shown,
   * disabled, with the reason — never hidden and never a dead button. */
  onSend?: (message: string) => void;
  /** The surface's own tool-activity row for this message, shown in "Show
   * your work" under the steps instead of as a row of its own. */
  toolActivity?: ReactNode;
}

/** A mark's colour, by the payload's tone — beside words that say the same. */
const BAR_TONE: Record<string, string> = {
  pick: "bg-indigo-600 dark:bg-indigo-400",
  rest: "bg-[#a3a3a3] dark:bg-neutral-500",
  loss: "bg-red-700 dark:bg-red-400",
};
const NOTE_TONE: Record<string, string> = {
  loss: "text-red-700 dark:text-red-400",
};

// Narrow (the phone, the bubble): the label and the value on one line, the
// mark under them across the card. Wide: label · mark · value on one line.
// An interval's value column is wider: a printed "-0.0040 ± 0.0060" is never
// broken across two lines.
const BAR_ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 [@container_(min-width:560px)]:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_6.5rem]";
const INTERVAL_ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 [@container_(min-width:560px)]:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_10rem]";
const ROW_LABEL = "col-start-1 row-start-1 min-w-0 text-[12.5px] leading-[1.4] text-foreground [overflow-wrap:anywhere]";
const ROW_VALUE =
  "col-start-2 row-start-1 text-right [@container_(min-width:560px)]:col-start-3";
const ROW_MARK =
  "relative col-span-2 col-start-1 row-start-2 mt-1 block [@container_(min-width:560px)]:col-span-1 [@container_(min-width:560px)]:col-start-2 [@container_(min-width:560px)]:row-start-1 [@container_(min-width:560px)]:mt-0";

/** Where a bar starts and how long it is, as percentages of its track. */
function barBox(scale: IntervalScale, raw: number): { left: string; width: string } {
  const zero = scalePosition(scale, 0);
  const at = scalePosition(scale, raw);
  return { left: Math.min(zero, at) + "%", width: Math.abs(at - zero) + "%" };
}

/** The marker's words, beside its line: on the line's right while there is
 * room, on its left near the end of the track. Placement only. */
function MarkerLabel({ at, text }: { at: number; text: string }) {
  const right = at > 62;
  return (
    <span
      className={cn(
        "absolute bottom-0 whitespace-nowrap border-dashed border-foreground text-[11.5px] leading-none text-muted-foreground",
        right ? "border-r pr-1.5 text-right" : "border-l pl-1.5",
      )}
      style={right ? { right: 100 - at + "%" } : { left: at + "%" }}
    >
      {text}
    </span>
  );
}

function Bars({ chart }: { chart: AnswerBarsChart }) {
  const bars = listOf<AnswerBarsChart["bars"][number]>(chart.bars);
  const marker = chart.marker && Number.isFinite(chart.marker.raw) ? chart.marker : null;
  const scale = barScale(bars.map((b) => b.raw), marker?.raw ?? null);
  return (
    <div className="mt-2">
      {marker && scale ? (
        // The marker's words, once, above the track: the dashed line in
        // every row below is this line.
        <div className={cn(BAR_ROW, "pb-1")} data-marker="">
          <span className={cn(ROW_MARK, "mt-0 h-4")}>
            <MarkerLabel at={scalePosition(scale, marker.raw)} text={marker.text} />
          </span>
        </div>
      ) : null}
      <ul aria-label={chart.title} className="m-0 list-none p-0">
        {bars.map((b, i) => {
          const placed = scale && typeof b.raw === "number" && Number.isFinite(b.raw) ? barBox(scale, b.raw) : null;
          return (
            <li key={i} data-bar={i} data-tone={b.tone} className={cn(BAR_ROW, "border-b border-[--zinc-border] py-1.5 last:border-b-0")}>
              <span className={ROW_LABEL}>
                {b.label}
                {b.note ? (
                  <span className="text-muted-foreground">
                    <span aria-hidden="true"> · </span>
                    {b.note}
                  </span>
                ) : null}
              </span>
              <span className={cn(ROW_VALUE, "font-mono text-[12px] tabular-nums text-foreground")}>{b.text}</span>
              <span aria-hidden="true" className={cn(ROW_MARK, "h-2")}>
                {placed ? (
                  <span
                    className={cn(
                      "absolute inset-y-0 block",
                      (b.raw as number) < 0 ? "rounded-l-[4px]" : "rounded-r-[4px]",
                      BAR_TONE[b.tone] ?? BAR_TONE.rest,
                    )}
                    style={placed}
                  />
                ) : null}
                {marker && scale ? (
                  <span
                    className="absolute -inset-y-1 block border-l border-dashed border-foreground"
                    style={{ left: scalePosition(scale, marker.raw) + "%" }}
                  />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Px from the top of a row's plot cell to the middle of its first text
 * line, so the whisker and the printed interval share a line. */
const FIRST_LINE_Y = 9;

function Intervals({ chart }: { chart: AnswerIntervalsChart }) {
  const rows = listOf<AnswerIntervalsChart["rows"][number]>(chart.rows);
  const scale = sharedIntervalScale(rows.map((r) => r.interval));
  return (
    <div role="table" aria-label={chart.title} className="mt-2">
      {scale ? (
        <div role="row" className={cn(INTERVAL_ROW, "h-3.5")}>
          <span role="columnheader" className="sr-only">Level</span>
          <span role="columnheader" className={cn(ROW_VALUE, "sr-only")}>Change</span>
          <span role="columnheader" className={cn(ROW_MARK, "mt-0 h-3.5")}>
            <span className="sr-only">Interval against zero</span>
            <span
              aria-hidden="true"
              className="absolute bottom-0 -translate-x-1/2 font-mono text-[10px] leading-none tabular-nums text-muted-foreground"
              style={{ left: scalePosition(scale, 0) + "%" }}
            >
              0
            </span>
          </span>
        </div>
      ) : null}
      {rows.map((r, i) => (
        <div role="row" key={i} data-row={i} data-tone={r.tone} className={cn(INTERVAL_ROW, "border-b border-[--zinc-border] py-1.5 last:border-b-0")}>
          <span role="rowheader" className={ROW_LABEL}>{r.label}</span>
          <span role="cell" className={ROW_VALUE}>
            <span className="whitespace-nowrap font-mono text-[12px] leading-[1.45] tabular-nums text-foreground">{r.text}</span>
            {r.note ? (
              <span className={cn("block text-[11.5px] leading-[1.35]", NOTE_TONE[r.tone] ?? "text-muted-foreground")}>{r.note}</span>
            ) : null}
          </span>
          <span role="cell" className={cn(ROW_MARK, "min-h-[22px] self-stretch")}>
            {scale ? (
              <IntervalPlot
                scale={scale}
                interval={r.interval}
                label={r.label}
                intervalText={r.text}
                markY={FIRST_LINE_Y}
                tone={r.tone}
                className="absolute inset-0"
              />
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Chart or Table — the same figures, two ways. */
function ViewSwitch({ view, onView }: { view: "chart" | "table"; onView: (v: "chart" | "table") => void }) {
  return (
    <div role="group" aria-label="Show as" className="inline-flex shrink-0 rounded-sm border border-[--hair-border] p-0.5">
      {(["chart", "table"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          data-view={v}
          onClick={() => onView(v)}
          className={cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] px-2.5 text-[12px] md:min-h-7",
            view === v ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {v === "chart" ? "Chart" : "Table"}
        </button>
      ))}
    </div>
  );
}

const TRUST_WORD: Record<string, { pattern: RegExp; word: string }> = {
  stale: { pattern: /out of date/i, word: "Out of date — " },
  exploratory: { pattern: /exploratory/i, word: "Exploratory — " },
};

export function AnswerCard({ card, onSend, toolActivity }: AnswerCardProps) {
  const [workOpen, setWorkOpen] = useState(false);
  const [tab, setTab] = useState<WorkTab>("steps");
  const [view, setView] = useState<"chart" | "table">("chart");
  const uid = useId();

  // A payload this build does not understand is never half-rendered: the
  // surface prints the message's text instead (answerCard.ts).
  if (!isAnswerCard(card)) return null;

  const figures = listOf<AnswerFigure>(card.figures).slice(0, 3);
  const steps = listOf<BriefAction>(card.next_steps);
  const method = listOf<BriefStep>(card.method);
  const assumptions = listOf<string>(card.assumptions);
  const runs = listOf<{ id: string; label: string }>(card.runs);
  const chart = card.chart ?? null;
  const table: BriefTable | null = card.table && typeof card.table === "object" ? card.table : null;
  const state = card.trust.state;
  const warn = state === "stale" || state === "exploratory";
  const trustText = textOf(card.trust.text);
  // The server's trust line says the state in words (answerViolations).
  // Should one arrive that does not, the state is still printed as a word —
  // never left to an icon alone.
  const missingWord = TRUST_WORD[state] && !TRUST_WORD[state].pattern.test(trustText) ? TRUST_WORD[state].word : null;
  const Mark = warn ? AlertTriangle : state === "model" ? ShieldCheck : Database;

  const primary = steps.find((s) => s.primary === true) ?? null;
  const quiet = steps.filter((s) => s !== primary);
  const blockedSend = !onSend && steps.some((s) => s.kind === "send");

  const workId = uid + "-work";
  const workTabs: Array<{ key: WorkTab; label: string }> = [
    { key: "steps", label: "Steps" },
    { key: "limits", label: "Assumptions (" + assumptions.length + ")" },
    ...(runs.length > 0 ? [{ key: "evidence" as const, label: "Evidence" }] : []),
  ];

  return (
    <section
      role="region"
      aria-label={"Answer: " + card.headline}
      data-answer-skill={textOf(card.skill)}
      data-trust-state={state}
      className={cn("w-full min-w-0 [container-type:inline-size]", PART_TREATMENTS.brief.card)}
    >
      <div className="px-3.5 pb-2 pt-3 [@container_(min-width:720px)]:px-5 [@container_(min-width:720px)]:pt-4">
        {/* ── what this is, and what it is about ─────────────────────── */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-[1.45]">
          <span className={cn(KICKER, "text-foreground")} data-answer-label="">
            {card.label}
          </span>
          {card.context ? (
            <span className="text-[12px] text-muted-foreground">
              <span aria-hidden="true">· </span>
              {card.context}
            </span>
          ) : null}
          {/* The work, one line above the answer; it opens in place. */}
          <ShowWorkButton
            open={workOpen}
            controls={workId}
            summary={textOf(card.method_summary)}
            onToggle={() => setWorkOpen((v) => !v)}
          />
        </div>
        {workOpen && (
          <WorkTabs rootId={workId} tabs={workTabs} selected={workTabs.some((t) => t.key === tab) ? tab : "steps"} onSelect={setTab}>
            {tab === "limits" ? (
              <LimitsBody assumptions={assumptions} deviations={[]} />
            ) : tab === "evidence" && runs.length > 0 ? (
              <EvidenceBody tables={[]} runs={runs} />
            ) : (
              <StepsBody steps={method} rule="" toolActivity={toolActivity} />
            )}
          </WorkTabs>
        )}

        {/* ── the answer: the only large text on the card ─────────────── */}
        <h3 className="mb-0 mt-1.5 text-[19px] font-semibold leading-[1.25] tracking-[-0.01em] text-foreground [text-wrap:balance] [@container_(min-width:720px)]:text-[22px]">
          {card.headline}
        </h3>
        {card.reason ? (
          <p className="mb-0 mt-1.5 max-w-[72ch] text-[14px] leading-[1.5] text-foreground [text-wrap:pretty]">{card.reason}</p>
        ) : null}
        {card.interpretation ? (
          <p className="mb-0 mt-2 max-w-[72ch] border-l border-[--hair-border] pl-3 text-[13px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">
            <span className={cn(KICKER, "mr-2")}>Interpretation</span>
            {card.interpretation}
          </p>
        ) : null}

        {/* ── up to three figures ─────────────────────────────────────── */}
        {figures.length > 0 && (
          <div
            className={cn(
              "mt-3.5 grid gap-px overflow-hidden rounded-sm border border-[--zinc-border] bg-[--zinc-border]",
              TILE_COLUMNS[figures.length],
            )}
          >
            {figures.map((f, i) => (
              <div key={i} data-figure={i} className={TILE}>
                <div className={cn(KICKER, "min-w-0 leading-[1.35]")}>{f.label}</div>
                <div className={TILE_VALUE}>{f.text}</div>
                {f.sub ? <div className={TILE_DELTA}>{f.sub}</div> : null}
              </div>
            ))}
          </div>
        )}

        {/* ── the one chart, and its table one switch away ────────────── */}
        {chart ? (
          <figure className="m-0 mt-3.5" data-chart={chart.form}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <figcaption className="min-w-0 flex-1 text-[12.5px] font-medium leading-[1.4] text-foreground [text-wrap:pretty]">
                {chart.title}
              </figcaption>
              {table ? <ViewSwitch view={view} onView={setView} /> : null}
            </div>
            {view === "table" && table ? (
              <DetailTable table={table} titled={false} />
            ) : chart.form === "bars" ? (
              <Bars chart={chart} />
            ) : chart.form === "line" ? (
              <Line chart={chart} />
            ) : chart.form === "pair" ? (
              <Pair chart={chart} />
            ) : (
              <Intervals chart={chart} />
            )}
            {chart.caption ? (
              <p className="mb-0 mt-1.5 text-[11.5px] leading-[1.45] text-muted-foreground [text-wrap:pretty]">{chart.caption}</p>
            ) : null}
          </figure>
        ) : table ? (
          <div className="mt-3.5">
            <DetailTable table={table} />
          </div>
        ) : null}

        {/* ── the next step: one button, the rest quiet ───────────────── */}
        {steps.length > 0 && (
          <div className="mt-3.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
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

        {/* ── what it stands on (T4), and Show your work ──────────────── */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[--zinc-border] pt-2 text-[12px] leading-[1.5] text-muted-foreground">
          {/* One run of text, so a long source line wraps under its mark
              instead of leaving the mark alone on a line. */}
          <span className="min-w-0 flex-1 basis-[16rem] [overflow-wrap:anywhere]">
            <Mark
              aria-hidden="true"
              className={cn(
                "mr-1.5 inline h-3.5 w-3.5 shrink-0 -translate-y-px",
                warn ? "text-amber-700 dark:text-amber-400" : state === "model" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
              )}
            />
            {card.persona?.name ? (
              <>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground">{card.persona.name}</span>
                <span aria-hidden="true"> · </span>
              </>
            ) : null}
            <span className={cn(warn && "font-semibold text-foreground")} data-trust="">
              {missingWord ? <span className="uppercase">{missingWord}</span> : null}
              {trustText}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
