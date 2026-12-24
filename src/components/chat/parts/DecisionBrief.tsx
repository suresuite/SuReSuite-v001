import { useId, useState, type ReactNode } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRIEF_VERDICT_FALLBACK, BRIEF_VERDICT_TONES, PART_TREATMENTS } from "@/lib/chat/partStyles";
import {
  isDecisionBrief,
  type BriefAction,
  type BriefArm,
  type BriefInterval,
  type BriefOutcome,
  type BriefStep,
  type BriefTable,
  type DecisionBriefData,
} from "../../../../supabase/functions/_shared/decisionBrief";
import {
  EvidenceBody,
  KICKER,
  LimitsBody,
  listOf,
  NARROW_ONLY,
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
import { IntervalPlot, type IntervalTone } from "./IntervalPlot";
import { scalePosition, sharedIntervalScale, type IntervalScale } from "./intervalScale";

/**
 * The Decision Brief (ai-agents.md §30.6) — the answer to a decision
 * question, as one card. Laid out to the owner's approved answer design
 * (2026-12-05, "Project Intelligence chat — design proposals"):
 *
 *   what it is    the outcome as a label, then what was asked: the
 *                 disruption, the KPI and its helpful direction, a target
 *   the answer    the headline (the only large text) and its one reason
 *   three figures the KPI at baseline / with the disruption / with the pick,
 *                 each tile carrying the difference the payload states for
 *                 the arm it was read from
 *   the options   one row per strategy: its interval against zero, the
 *                 change, the stated cost. The verdict COLUMN is gone (owner,
 *                 2026-12-05); a row whose verdict is anything but "helps"
 *                 still says so in words beside its change (§30.9: an
 *                 unresolved difference is said to be unresolved)
 *   next steps    one solid button, the rest quiet
 *   what it       the trust line (T4) and "Show your work": Steps,
 *   stands on     Assumptions, Evidence — collapsed until asked for
 *
 * THE ONE LAW (§4.6 non-negotiable 1, §30.9): the server computes, this
 * component formats and never computes. Every figure printed below is a
 * `text` field of the payload, printed as given. `mean` and `ci` reach
 * IntervalPlot to place a mark and go nowhere else; nothing here rounds,
 * sums, compares or ranks a result, and no word of the outcome is chosen
 * here — the headline, the reason and every verdict word are the payload's.
 * A tile's difference is FOUND, not formed: the arm whose value was read from
 * the same run as the figure (`run_id`) carries it. The only words this file
 * owns are labels for what a field IS (the outcome's name, "stated cost",
 * "recommended" on an arm the payload marks, "higher is better" from the
 * KPI's declared direction, what a difference is against).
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
   * it sits in "Show your work" under the steps instead of as a row of its own. */
  toolActivity?: ReactNode;
}

/** What each outcome IS, as a label above the headline. A label, not a
 * claim: the headline under it is the payload's own words. */
const OUTCOME_LABEL: Record<BriefOutcome, string> = {
  recommend: "Recommendation",
  tie: "Tie",
  none_resolved: "No recommendation",
  none_helps: "No recommendation",
  none_meets_target: "No recommendation",
  none_needed: "No response needed",
  incomplete: "Incomplete study",
  impact_only: "Impact",
};

// One row per option. Narrow (the phone, the bubble): the label on the first
// line, the plot and the change beneath, the stated cost under that. Wide:
// one line, four columns. The non-plot tracks are fixed so the plot column —
// and therefore the zero line — is the same in every row.
const ARM_GRID =
  "grid grid-cols-[minmax(0,1fr)_8.75rem] gap-x-3 [@container_(min-width:720px)]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9.5rem_6.5rem] [@container_(min-width:720px)]:gap-x-4";
const AT_LABEL =
  "col-span-2 col-start-1 row-start-1 min-w-0 [@container_(min-width:720px)]:col-span-1 [@container_(min-width:720px)]:py-1";
/** Px from the top of a row's plot cell to the middle of the change's first
 * text line, in both layouts: the whisker is drawn there (IntervalPlot markY). */
const FIRST_LINE_Y = 13;
const AT_PLOT =
  "relative col-start-1 row-start-2 min-h-[26px] min-w-0 self-stretch [@container_(min-width:720px)]:col-start-2 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:min-h-7";
const AT_DELTA =
  "col-start-2 row-start-2 min-w-0 pt-1 [@container_(min-width:720px)]:col-start-3 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:py-1";
const AT_COST =
  "col-span-2 col-start-1 row-start-3 min-w-0 [@container_(min-width:720px)]:col-span-1 [@container_(min-width:720px)]:col-start-4 [@container_(min-width:720px)]:row-start-1 [@container_(min-width:720px)]:py-1";
/** Shown only where the row is one line and the column needs its header. */
const WIDE_ONLY = "sr-only [@container_(min-width:720px)]:not-sr-only";

/** What an arm's difference is measured against — the contract's definition
 * of `BriefArm.delta`, by role (decisionBrief.ts). */
const AGAINST: Record<string, string> = {
  strategy: "against no response",
  reference: "against the baseline",
};

/** The verdicts the row needs no word for: "helps" is what the interval
 * already shows (and the verdict column it used to sit in is gone); the
 * baseline and the reference are not verdicts on a strategy. Every other
 * verdict is printed. */
const SILENT_VERDICTS: ReadonlySet<string> = new Set(["helps"]);

/** The whisker's colour, from the payload's own fields — never the numbers. */
function toneOf(arm: BriefArm, soleNamed: boolean): IntervalTone {
  if (arm.recommended === true && soleNamed) return "pick";
  if (arm.verdict === "worsens") return "loss";
  return "rest";
}

/* ── the options: one row per strategy ────────────────────────────────── */

/** The mark on an arm the payload names. One arm named (`recommend`) wears
 * the ink chip; several named (`tie`) wear the outlined one, so a tie never
 * reads as a pick. The word is the same and is always printed. */
const NAMED_CHIP =
  "inline-block whitespace-nowrap rounded-sm px-1.5 align-[1px] font-mono text-[9.5px] font-normal uppercase leading-[1.5] tracking-[0.12em]";

function VerdictNote({ arm, hasTarget }: { arm: BriefArm; hasTarget: boolean }) {
  const tone = BRIEF_VERDICT_TONES[arm.verdict] ?? BRIEF_VERDICT_FALLBACK;
  const word = textOf(arm.verdict_text);
  const sayVerdict = word && !SILENT_VERDICTS.has(arm.verdict);
  const sayTarget = hasTarget && typeof arm.meets_target === "boolean";
  if (!sayVerdict && !sayTarget) return null;
  return (
    <span className="block text-[11.5px] leading-[1.35]">
      {/* The verdict is a printed word. The mark and the tone sit beside it
          and are never the only carrier. */}
      {sayVerdict ? (
        <span data-verdict={arm.verdict} className={cn("font-medium", tone.tone)}>
          {tone.mark ? <span aria-hidden="true">{tone.mark} </span> : null}
          {word}
        </span>
      ) : null}
      {sayVerdict && sayTarget ? <span aria-hidden="true" className="text-muted-foreground"> · </span> : null}
      {sayTarget ? (
        <span className="text-muted-foreground">{arm.meets_target ? "meets the target" : "misses the target"}</span>
      ) : null}
    </span>
  );
}

function ArmRow({
  arm,
  scale,
  hasTarget,
  basisInRow,
  soleNamed,
  costTrack,
}: {
  arm: BriefArm;
  scale: IntervalScale | null;
  hasTarget: boolean;
  /** false when every printed difference shares one basis and it is printed once. */
  basisInRow: boolean;
  /** true when the payload names exactly one arm. */
  soleNamed: boolean;
  /** true when the table has a stated-cost column. */
  costTrack: boolean;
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
      className={cn(ARM_GRID, "border-t border-[--zinc-border] py-2 [@container_(min-width:720px)]:py-0.5")}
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
            tone={toneOf(arm, soleNamed)}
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
        <VerdictNote arm={arm} hasTarget={hasTarget} />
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
      ) : costTrack ? (
        <div role="cell" className={cn(AT_COST, "hidden [@container_(min-width:720px)]:block")} />
      ) : null}
    </div>
  );
}

/* ── next steps ───────────────────────────────────────────────────────── */

/* ── the brief ────────────────────────────────────────────────────────── */

export function DecisionBrief({ brief, onSend, toolActivity }: DecisionBriefProps) {
  const [workOpen, setWorkOpen] = useState(false);
  const [tab, setTab] = useState<WorkTab>("steps");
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

  // Each figure tile shows the difference of the arm it was read from — the
  // arm whose value came from the same run. A lookup, never a subtraction.
  const armOfFigure = (runId: string | null) =>
    runId ? arms.find((a) => a.value?.run_id === runId && (a.role === "reference" || a.role === "strategy")) : undefined;
  const tileArms = new Set<BriefArm>();
  const tiles = figures.map((f) => {
    const arm = armOfFigure(f.run_id ?? null);
    if (arm) tileArms.add(arm);
    const delta: BriefInterval | null = arm?.delta ?? null;
    return { figure: f, arm, delta };
  });
  // Every arm is shown once: a strategy as an option row; the baseline and
  // the reference as the tile of the figure read from their run — or, when no
  // tile carries them (no figure, or a failed run), as a row of their own.
  const figureRuns = new Set(figures.map((f) => f.run_id).filter(Boolean));
  const rows = arms.filter(
    (a) => a.role === "strategy" || a.state === "failed" || !(a.value?.run_id && figureRuns.has(a.value.run_id)),
  );

  // Placement only: one scale for every row, so lengths are comparable.
  const scale = sharedIntervalScale(rows.map((a) => a.delta ?? null));
  const hasStrategy = rows.some((a) => a.role === "strategy");
  const hasStrategyDelta = rows.some((a) => a.role === "strategy" && a.delta);
  const hasReferenceDelta = rows.some((a) => a.role === "reference" && a.delta);
  // How each printed difference was formed, as the payload words it. When
  // every one says the same thing it is printed once; when they differ (a
  // descriptive difference beside paired ones) each prints its own.
  const printed = [...rows.map((a) => a.delta), ...tiles.map((t) => t.delta)].filter(Boolean) as BriefInterval[];
  const bases = Array.from(new Set(printed.map((d) => textOf(d.basis)).filter(Boolean)));
  const sharedBasis = bases.length === 1 ? bases[0] : null;
  const soleNamed = arms.filter((a) => a.recommended === true).length === 1;

  // The first primary step is the one button; every other step is quiet.
  const primary = steps.find((s) => s.primary === true) ?? null;
  const quiet = steps.filter((s) => s !== primary);
  const blockedSend = !onSend && steps.some((s) => s.kind === "send");

  const workId = uid + "-work";
  const replications = brief.trust.replications;
  const workTabs: Array<{ key: WorkTab; label: string }> = [
    { key: "steps", label: "Steps" },
    { key: "limits", label: "Assumptions (" + assumptions.length + ")" },
    ...(tables.length > 0 || runs.length > 0 ? [{ key: "evidence" as const, label: "Evidence" }] : []),
  ];
  const openWork = (at: WorkTab) => {
    setTab(at);
    setWorkOpen(true);
    // The link sits at the card's foot and the panel at its head.
    if (typeof window !== "undefined") {
      window.setTimeout(() => document.getElementById(workId)?.scrollIntoView({ block: "nearest" }), 0);
    }
  };
  const methodSummary = textOf(brief.method_summary);

  return (
    <section
      role="region"
      aria-label={"Decision brief: " + brief.headline}
      data-brief-outcome={brief.outcome}
      className={cn("w-full min-w-0 [container-type:inline-size]", PART_TREATMENTS.brief.card)}
    >
      <div className="px-3.5 pb-2 pt-3 [@container_(min-width:720px)]:px-5 [@container_(min-width:720px)]:pt-4">
        {/* ── what this is, and what was asked ───────────────────────── */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-[1.45]">
          <span className={cn(KICKER, "text-foreground")} data-brief-label="">
            {OUTCOME_LABEL[brief.outcome]}
          </span>
          {brief.question.disruption ? (
            <span className="text-[12px] text-muted-foreground">
              <span aria-hidden="true">· </span>
              {brief.question.disruption}
            </span>
          ) : null}
          {kpi?.label ? (
            <span className="text-[12px] text-muted-foreground">
              <span aria-hidden="true">· </span>
              {kpi.label}
              {/* The helpful direction, in words, once. */}
              {typeof kpi.lower_is_better === "boolean" ? (kpi.lower_is_better ? ", lower is better" : ", higher is better") : null}
            </span>
          ) : null}
          {target ? (
            <span className="text-[12px] text-muted-foreground">
              <span aria-hidden="true">· </span>target <span className="font-mono tabular-nums text-foreground">{target.text}</span>
            </span>
          ) : null}
          {/* The work, one line above the answer; it opens in place. */}
          <ShowWorkButton open={workOpen} controls={workId} summary={methodSummary} onToggle={() => setWorkOpen((v) => !v)} />
        </div>
        {workOpen && (
          <WorkTabs rootId={workId} tabs={workTabs} selected={workTabs.some((t) => t.key === tab) ? tab : "steps"} onSelect={setTab}>
            {tab === "limits" ? (
              <LimitsBody assumptions={assumptions} deviations={deviations} />
            ) : tab === "evidence" && workTabs.some((t) => t.key === "evidence") ? (
              <EvidenceBody tables={tables} runs={runs} />
            ) : (
              <StepsBody steps={method} rule={textOf(brief.rule)} toolActivity={toolActivity} />
            )}
          </WorkTabs>
        )}

        {/* ── the answer: the only large text on the card ─────────────── */}
        <h3 className="mb-0 mt-1.5 text-[19px] font-semibold leading-[1.25] tracking-[-0.01em] text-foreground [text-wrap:balance] [@container_(min-width:720px)]:text-[22px]">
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

        {/* ── the KPI at up to three points ───────────────────────────── */}
        {tiles.length > 0 && (
          <div
            className={cn(
              "mt-3.5 grid gap-px overflow-hidden rounded-sm border border-[--zinc-border] bg-[--zinc-border]",
              TILE_COLUMNS[Math.min(tiles.length, 3)],
            )}
          >
            {tiles.map(({ figure, arm, delta }, i) => (
              <div key={i} data-figure={i} className={TILE}>
                <div className={cn(KICKER, "min-w-0 leading-[1.35]")}>{figure.label}</div>
                <div className={TILE_VALUE}>{figure.text}</div>
                {delta && arm ? (
                  <div className={TILE_DELTA}>
                    <span className="font-mono tabular-nums text-foreground">{delta.text}</span> {AGAINST[arm.role]}
                    {sharedBasis === null && delta.basis ? <span className="block">{delta.basis}</span> : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
        {rows.length === 0 && sharedBasis ? (
          // No option rows to caption: the one basis is stated under the tiles.
          <div className="mt-1 text-[11.5px] text-muted-foreground">
            Difference: <span data-brief-basis="">{sharedBasis}</span>
          </div>
        ) : null}

        {/* ── one row per option ──────────────────────────────────────── */}
        {rows.length > 0 && (
          <div className="mt-3.5">
            <div role="table" aria-label="Options compared">
              <div role="row" className={cn(ARM_GRID, "items-end pb-1 leading-[1.4]")}>
                <span role="columnheader" className={cn(KICKER, AT_LABEL, WIDE_ONLY, "[@container_(min-width:720px)]:py-0")}>
                  {hasStrategy ? "Option" : "Scenario"}
                </span>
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
                <span role="columnheader" className={cn(KICKER, AT_DELTA, "[@container_(min-width:720px)]:py-0")}>Change</span>
                {/* No strategy, no cost to state: no column. */}
                {hasStrategy ? (
                  <span role="columnheader" className={cn(KICKER, AT_COST, WIDE_ONLY, "[@container_(min-width:720px)]:py-0")}>Stated cost</span>
                ) : null}
              </div>
              {rows.map((arm, i) => (
                <ArmRow
                  key={i}
                  arm={arm}
                  scale={scale}
                  hasTarget={target !== null}
                  basisInRow={sharedBasis === null}
                  soleNamed={soleNamed}
                  costTrack={hasStrategy}
                />
              ))}
            </div>
            {/* What each difference is against — the contract's definition
                of an arm's delta, by role — and how it was formed, once. */}
            {(hasStrategyDelta || hasReferenceDelta) && (
              <p className="mb-0 mt-1.5 border-t border-[--zinc-border] pt-1.5 text-[11.5px] leading-[1.45] text-muted-foreground [text-wrap:pretty]">
                Change in {kpi?.label}{" "}
                {hasStrategyDelta ? "of each option against no response" : null}
                {hasStrategyDelta && hasReferenceDelta ? ", " : null}
                {hasReferenceDelta ? "of no response against the baseline" : null}
                {sharedBasis ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span data-brief-basis="">{sharedBasis}</span>
                  </>
                ) : null}
              </p>
            )}
          </div>
        )}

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
          <span className="inline-flex min-w-0 flex-1 basis-[16rem] flex-wrap items-center gap-x-1.5">
            {exploratory ? (
              <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
            ) : (
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            )}
            {brief.persona?.name ? (
              <>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground">{brief.persona.name}</span>
                <span aria-hidden="true">·</span>
              </>
            ) : null}
            {/* The payload's own words, exactly as given. */}
            <span className={cn(exploratory && "font-semibold text-foreground")}>
              {exploratory && !saysExploratory ? <span className="uppercase">Exploratory — </span> : null}
              {trustText}
            </span>
            {typeof replications === "number" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap tabular-nums">
                  {replications} {replications === 1 ? "replication" : "replications"}
                </span>
              </>
            )}
            {deviations.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => openWork("limits")}
                  aria-controls={workId}
                  className="-my-[11px] inline-flex min-h-11 items-center whitespace-nowrap py-[11px] text-[12px] text-foreground underline decoration-[#c4c4c4] underline-offset-4 hover:decoration-foreground md:my-0 md:min-h-0 md:py-0"
                >
                  {deviations.length} protocol {deviations.length === 1 ? "deviation" : "deviations"}
                </button>
              </>
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
