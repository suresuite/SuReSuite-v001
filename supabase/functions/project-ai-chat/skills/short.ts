// Writes the short form of an answer (_shared/shortAnswer.ts, ai-agents.md
// section 37) from facts the full answer already states. No new number: a
// share is the brief's own figure printed as a percentage.

import type { BriefFigure, DecisionBriefData } from "../../_shared/decisionBrief.ts";
import { isShortAnswer, SHORT_ANSWER_VERSION, type ShortAnswerData } from "../../_shared/shortAnswer.ts";
import { PLANNING_AGENTS_LABEL } from "../../_shared/planningAgents.ts";
import { VOCABULARY } from "./vocabulary.ts";

export interface ShortPart { kind: "short"; data: ShortAnswerData }

/** The part, or nothing when it would not be drawn. */
export function shortPart(data: Omit<ShortAnswerData, "version">): ShortPart[] {
  const full = { version: SHORT_ANSWER_VERSION, ...data };
  return isShortAnswer(full) ? [{ kind: "short", data: full }] : [];
}

/** What a KPI means, for a reader who does not know its name. */
const PLAIN: Record<string, string> = {
  fill_rate: "Demand delivered",
  service_level: "Demand delivered on time",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Shares as percentages, with only as many decimals as keep different
 * values apart and never call a value below 1 "100%". */
export function percents(values: number[]): string[] {
  const at = (d: number) => values.map((v) => `${(v * 100).toFixed(d)}%`);
  for (const d of [0, 1]) {
    const texts = at(d);
    if (values.every((v, i) => values.every((w, j) => v === w || texts[i] !== texts[j]) && (v >= 1 || Number.parseFloat(texts[i]) < 100))) return texts;
  }
  return at(2);
}

function bars(brief: DecisionBriefData): ShortAnswerData["bars"] {
  const by = (role: "baseline" | "reference") => brief.arms.find((a) => a.role === role && a.state === "done")?.value ?? null;
  const pick = brief.outcome === "recommend" ? brief.arms.find((a) => a.recommended) : undefined;
  // "What if it started two weeks earlier?" is measured against the disrupted run it was moved from.
  const moved = brief.arms.find((a) => a.role === "baseline" && /^Original run\b/.test(a.label));
  const rows: Array<[string, BriefFigure | null]> = pick
    ? [["No response", by("reference")], [`With ${pick.label === PLANNING_AGENTS_LABEL ? "the planning agents" : pick.label}`, pick.value]]
    : [[moved?.label ?? "No disruption", by("baseline")], [moved ? "With the change" : "With the disruption", by("reference")]];
  const raws = rows.map(([, f]) => f?.raw ?? null);
  if (raws.some((v) => v === null || v < 0)) return undefined;
  const values = raws as number[], share = VOCABULARY.kpi.find((k) => k.key === brief.question.kpi.key)?.unit === "fraction" && values.every((v) => v <= 1);
  const top = share ? 1 : Math.max(...values), texts = share ? percents(values) : rows.map(([, f]) => f!.text);
  return {
    title: PLAIN[brief.question.kpi.key] ?? cap(brief.question.kpi.label),
    rows: rows.map(([label], i) => ({ label, text: texts[i], fill: top > 0 ? values[i] / top : 0 })),
  };
}

/** A brief in one sentence and two bars. Every other word of it stays in the
 * brief, which the surface draws behind "Show details". */
export function shortOfBrief(brief: DecisionBriefData): ShortPart[] {
  const pick = brief.outcome === "recommend" ? brief.arms.find((a) => a.recommended) : undefined;
  const n = brief.trust.deviations.length;
  const actions = brief.next_steps.filter((s) => s.id === "retry" || s.id === "resolve" || s.id === "order");
  return shortPart({
    text: !pick
      ? [brief.headline.replace(/[.\s]+$/, "") + ".", brief.outcome === "impact_only" ? "" : brief.reason].filter(Boolean).join(" ")
      : pick.label === PLANNING_AGENTS_LABEL ? "Let the planning agents respond." : `Use "${pick.label}".`,
    bars: bars(brief),
    note: [
      brief.trust.mode === "exploratory" ? "Exploratory, not a validated result" : cap(brief.trust.text),
      n ? `${n} protocol ${n === 1 ? "deviation" : "deviations"}` : "",
    ].filter(Boolean).join(" \u00b7 "),
    ...(actions.length ? { actions } : {}),
  });
}

/** What the approval card beside it asks for, and what the user left out and
 * was therefore assumed (the reason for each stays in the full reply). */
export const shortOfCard = (n: number, assumed: string[], disrupted: string[] = []): ShortPart[] =>
  shortPart({
    text: (n === 1 ? "I will run one simulation" : `I will simulate ${n} options`) +
      (disrupted.length ? ` for the disruption of ${disrupted.join(" and ")}.` : "."),
    ...(assumed.length ? { note: `I assumed ${assumed.map((d) => d.replace(/\s*\([^)]*\)/g, "").trim()).join(", ")}.` } : {}),
  });

/** The stop of a project with no Validated Model. The rough look stays the
 * user's own choice, one press away. */
export const shortOfNoModel = (): ShortPart[] =>
  shortPart({
    text: "This project has no validated model yet. I can still take a rough look.",
    actions: [{ id: "explore", label: "Take a rough look", kind: "send", message: "Run it anyway as exploratory" }],
  });
