/**
 * Where the answer card shows each arm of a Decision Brief — the layout's
 * CONTRACT, stated once for every test that reads a card (DecisionBrief.tsx
 * header; owner design 2026-12-05):
 *
 *   - a strategy is always an option ROW;
 *   - the baseline and the reference are the figure TILE read from their run
 *     (`figures[].run_id === arm.value.run_id`), and a row of their own only
 *     when no figure carries that run — no figure, or an arm that failed;
 *   - a tile prints the difference of the reference or strategy arm it was
 *     read from (never the baseline's: it has none);
 *   - a row prints its verdict word unless the verdict is "helps" — the
 *     verdict column is gone, and "helps" is what the interval shows.
 *
 * Written from the contract, not copied from the component: a card that
 * drops an arm, shows one twice, or hides a verdict that is not "helps" fails
 * every test that uses it.
 */
import type { BriefArm, DecisionBriefData } from "../../../../../supabase/functions/_shared/decisionBrief";

const runsOfFigures = (brief: DecisionBriefData) =>
  new Set((brief.figures ?? []).map((f) => f.run_id).filter((r): r is string => typeof r === "string" && r.length > 0));

/** The arms shown as option rows, in the payload's order. */
export function rowArms(brief: DecisionBriefData): BriefArm[] {
  const runs = runsOfFigures(brief);
  return brief.arms.filter(
    (a) => a.role === "strategy" || a.state === "failed" || !(a.value?.run_id && runs.has(a.value.run_id)),
  );
}

/** The arms shown only as a figure tile. */
export function tileOnlyArms(brief: DecisionBriefData): BriefArm[] {
  const rows = new Set(rowArms(brief));
  return brief.arms.filter((a) => !rows.has(a));
}

/** The difference each tile prints, by figure index (null = none). */
export function tileDeltas(brief: DecisionBriefData): Array<string | null> {
  return brief.figures.map((f) => {
    if (!f.run_id) return null;
    const arm = brief.arms.find(
      (a) => a.value?.run_id === f.run_id && (a.role === "reference" || a.role === "strategy"),
    );
    return arm?.delta ? arm.delta.text : null;
  });
}

/** Does a row print this arm's verdict word? */
export const printsVerdict = (a: BriefArm) => a.verdict !== "helps";

/** The text a row shows where its change goes: the interval, else the value. */
export const rowShows = (a: BriefArm): string | null => (a.delta ? a.delta.text : a.value ? a.value.text : null);

/** Every string the closed card must print, exactly as the payload has it. */
export function layerOneStrings(brief: DecisionBriefData): string[] {
  return [
    ...brief.figures.flatMap((f) => [f.label, f.text]),
    ...tileDeltas(brief),
    ...rowArms(brief).flatMap((a) => [
      a.label,
      rowShows(a),
      a.role === "strategy" && a.stated_cost ? a.stated_cost.text : null,
      printsVerdict(a) ? a.verdict_text : null,
    ]),
  ].filter((s): s is string => typeof s === "string" && s.length > 0);
}
