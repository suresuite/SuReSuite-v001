// The Answer Card — the `answer` chat message part (ai-agents.md §30.6;
// owner design 2026-12-05, "scenario library").
//
// A Decision Brief (decisionBrief.ts) answers "what should we do?" from
// paired runs. Every OTHER answer with figures worth seeing is this card: the
// critical-node ranking, the most central nodes, the stress test, a sweep,
// the pre-run check. Its shape is the approved one for all of them:
//
//   the answer   one sentence, and at most one sentence of reason
//   figures      up to three, each a label, a value and one line under it
//   one chart    picked for the question — ranked BARS (a ranking against
//                one measure) or INTERVALS (a paired difference per level,
//                read against zero) — with its table one switch away
//   next steps   one solid button, the rest quiet
//   stands on    the trust line (T4), and Show your work: Steps,
//                Assumptions, Evidence
//
// ONE definition, read by the skills that emit it (project-ai-chat/skills/)
// and by the three chat surfaces that render it (src/components/chat/parts/
// AnswerCard.tsx). Pure types and pure guards: no Deno API, no React.
//
// THE SAME LAW AS THE BRIEF (§4.6 non-negotiable 1, §30.9): the server
// computes; the client formats and NEVER computes. Every figure a surface
// prints is a `text` field written by the formatter the reply text uses. A
// `raw` / `interval` number is here to PLACE a mark and for nothing else —
// never printed, rounded, summed, ranked or compared by a client. The tone
// of a mark is chosen here, by the producer, from what the answer names; a
// client never derives one from a number.
//
// A card is emitted only from a stored analysis, a stored stress test,
// finished runs or the pre-run check (T1). It carries its own trust line
// (T4) and its own limits (T3: `assumptions`). A card a client cannot read
// is never half-drawn: the surface prints the reply text, which says the
// same thing in full.

import type { BriefAction, BriefStep, BriefTable } from "./decisionBrief.ts";

export const ANSWER_CARD_VERSION = 1 as const;

/** One of up to three figures under the answer, printed as given. */
export interface AnswerFigure {
  label: string;
  text: string;
  /** The line under the value; null = none. */
  sub: string | null;
}

/** How a mark is drawn. Chosen by the producer from what the answer names,
 * and always said in words beside it too (§17.2: colour is never the only
 * carrier):
 *   pick  the one the headline names (indigo)
 *   rest  context (grey)
 *   loss  a measured worsening (red — reserved for losses) */
export type AnswerTone = "pick" | "rest" | "loss";

/** One bar of a ranking, in the order the producer ranked it. */
export interface AnswerBar {
  label: string;
  /** The value exactly as printed. */
  text: string;
  /** Placement only: the bar's length. null = the value is printed, no bar. */
  raw: number | null;
  tone: AnswerTone;
  /** A flag printed after the label ("only source of 2 materials"); null = none. */
  note: string | null;
}

export interface AnswerBarsChart {
  form: "bars";
  /** What the bars measure, as the chart's title. */
  title: string;
  bars: AnswerBar[];
  /** A line every bar is read against (the nexus threshold), with its words. */
  marker: { text: string; raw: number } | null;
  /** One sentence under the chart: what was measured, and from what. */
  caption: string;
}

/** One level of a sweep: its difference against the first level. */
export interface AnswerIntervalRow {
  label: string;
  /** The difference as printed ("-0.0310 ± 0.0080"); on the row the others
   * are measured against, the word that says so. */
  text: string;
  /** Placement only. null on the row the others are measured against, and
   * on a row with no paired difference. */
  interval: { mean: number; ci: number } | null;
  tone: AnswerTone;
  /** The row's verdict as printed ("not resolved", "worse"); null = none. */
  note: string | null;
}

export interface AnswerIntervalsChart {
  form: "intervals";
  title: string;
  rows: AnswerIntervalRow[];
  caption: string;
}

/** One measure over the weeks of a run. One series, one axis. */
export interface AnswerLineChart {
  form: "line";
  title: string;
  /** The series' name, printed at the line's end. */
  series: string;
  /** Week and value, in week order. `text` is the value as printed. */
  points: Array<{ week: number; raw: number; text: string }>;
  /** A span of weeks marked on the plot (a disruption), with its words. */
  band: { from: number; to: number; text: string } | null;
  caption: string;
}

/** Two values of one measure: before and after, or one run and another. */
export interface AnswerPairChart {
  form: "pair";
  title: string;
  /** Exactly two, in the order they are read. */
  bars: [AnswerBar, AnswerBar];
  /** The difference as printed, with what it is ("paired, 95%"). */
  change: { label: string; text: string; tone: AnswerTone };
  caption: string;
}

export type AnswerChart = AnswerBarsChart | AnswerIntervalsChart | AnswerLineChart | AnswerPairChart;

/** What the card stands on (T4):
 *   model        finished runs that follow a Validated Model
 *   analysis     a stored analysis or check that is current
 *   exploratory  finished runs that do not follow a Validated Model
 *   stale        a stored result the project has moved on from */
export type AnswerTrustState = "model" | "analysis" | "exploratory" | "stale";

export interface AnswerCardData {
  version: typeof ANSWER_CARD_VERSION;
  /** The skill that produced it: "critical" | "centrality" | "stress" | "sensitivity" | "readiness". */
  skill: string;
  /** What this answer IS, as the kicker: "Critical nodes", "Stress test". */
  label: string;
  /** What it is about, printed after the label; null = nothing more to say. */
  context: string | null;
  /** The persona lens it was asked under; the kicker text only (§17.2). */
  persona: { id: string; name: string } | null;

  /** The answer in one sentence. */
  headline: string;
  /** At most one sentence of why; null = the headline says it all. */
  reason: string | null;
  /** The optional verified interpretation, set by the turn runner after the
   * verifier passed it (skills/runner.ts); null otherwise. */
  interpretation: string | null;

  /** Zero to three figures. */
  figures: AnswerFigure[];
  /** The one chart, or null when a table is the answer's clearest form. */
  chart: AnswerChart | null;
  /** The chart's figures as a table (its Table view), or — with no chart —
   * the answer's table itself. Cells printed as given. */
  table: BriefTable | null;

  trust: {
    state: AnswerTrustState;
    /** The line as printed. A stale card says "out of date" and an
     * exploratory one says "exploratory" in it (answerViolations). */
    text: string;
  };

  /** Zero or more next steps; the first `primary` one is the button. */
  next_steps: BriefAction[];
  /** Show your work — the steps the producer actually took. */
  method: BriefStep[];
  /** The collapsed line's text, e.g. "2 steps". */
  method_summary: string;
  /** Show your work — every default taken and every limit of the figures. */
  assumptions: string[];
  /** Every run the card read, for the links out (/simulation-lab?run=<id>). */
  runs: Array<{ id: string; label: string }>;
}

const FORMS: ReadonlySet<string> = new Set(["bars", "intervals", "line", "pair"]);
const TRUST_STATES: ReadonlySet<string> = new Set<AnswerTrustState>(["model", "analysis", "exploratory", "stale"]);
const TONES: ReadonlySet<string> = new Set<AnswerTone>(["pick", "rest", "loss"]);

/** Is `data` a card this build can render? A surface that gets `false`
 * prints the message's text instead and never a half-understood card. */
export function isAnswerCard(data: unknown): data is AnswerCardData {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  const trust = d.trust as Record<string, unknown> | null | undefined;
  const chart = d.chart as Record<string, unknown> | null | undefined;
  return d.version === ANSWER_CARD_VERSION &&
    typeof d.headline === "string" && d.headline.length > 0 &&
    typeof d.label === "string" &&
    Array.isArray(d.figures) && Array.isArray(d.method) &&
    Array.isArray(d.assumptions) && Array.isArray(d.next_steps) &&
    !!trust && typeof trust === "object" && typeof trust.text === "string" &&
    typeof trust.state === "string" && TRUST_STATES.has(trust.state) &&
    (chart === null || chart === undefined ||
      (typeof chart === "object" && typeof chart.form === "string" && FORMS.has(chart.form) &&
        (chart.form === "bars" || chart.form === "pair"
          ? Array.isArray(chart.bars)
          : chart.form === "line"
          ? Array.isArray(chart.points)
          : Array.isArray(chart.rows))));
}

const finite = (n: unknown): boolean => typeof n === "number" && Number.isFinite(n);

/** The invariants a card must hold whatever produced it. Returns the list of
 * violations (empty = sound). Run by the server before it emits one and by
 * the tests of every surface, so a malformed card is caught where it is made. */
export function answerViolations(c: AnswerCardData): string[] {
  const out: string[] = [];
  if (!c.headline.trim()) out.push("a card says its answer");
  if (c.figures.length > 3) out.push("at most three figures");
  for (const f of c.figures) {
    if (!f.label || !f.text) out.push("every figure has a label and a value");
  }
  if (c.chart?.form === "bars") {
    if (c.chart.bars.length === 0) out.push("a bar chart has at least one bar");
    for (const b of c.chart.bars) {
      if (!TONES.has(b.tone)) out.push(`bar "${b.label}" has no known tone`);
      if (b.raw !== null && !finite(b.raw)) out.push(`bar "${b.label}" is placed on a number that is not finite`);
    }
    if (c.chart.marker && !finite(c.chart.marker.raw)) out.push("the marker is placed on a number that is not finite");
  }
  if (c.chart?.form === "intervals") {
    if (c.chart.rows.length < 2) out.push("an interval chart compares at least two levels");
    for (const r of c.chart.rows) {
      if (!TONES.has(r.tone)) out.push(`row "${r.label}" has no known tone`);
      if (r.interval && !(finite(r.interval.mean) && finite(r.interval.ci))) {
        out.push(`row "${r.label}" is placed on a number that is not finite`);
      }
    }
  }
  if (c.chart?.form === "line") {
    if (c.chart.points.length < 2) out.push("a line has at least two points");
    let last = -Infinity;
    for (const p of c.chart.points) {
      if (!(finite(p.week) && finite(p.raw))) out.push("a line point is placed on a number that is not finite");
      if (p.week <= last) out.push("a line's weeks run forward, each once");
      last = p.week;
    }
    if (c.chart.band && !(finite(c.chart.band.from) && finite(c.chart.band.to) && c.chart.band.from <= c.chart.band.to)) {
      out.push("the band spans weeks in order");
    }
  }
  if (c.chart?.form === "pair") {
    if (c.chart.bars.length !== 2) out.push("a pair has exactly two values");
    for (const b of c.chart.bars) {
      if (!TONES.has(b.tone)) out.push(`bar "${b.label}" has no known tone`);
      if (b.raw !== null && !finite(b.raw)) out.push(`bar "${b.label}" is placed on a number that is not finite`);
    }
    if (!c.chart.change?.text || !TONES.has(c.chart.change.tone)) out.push("a pair states its difference");
  }
  if (c.chart && !c.table) out.push("a chart carries its table");
  if (c.table) {
    for (const row of c.table.rows) {
      if (row.length !== c.table.columns.length) {
        out.push(`table "${c.table.title}" has a row of ${row.length} cells under ${c.table.columns.length} columns`);
        break;
      }
    }
  }
  if (c.next_steps.filter((s) => s.primary).length > 1) out.push("at most one primary next step");
  for (const s of c.next_steps) {
    if (s.kind === "send" && !s.message) out.push(`next step "${s.id}" sends nothing`);
    if (s.kind === "link" && !(s.href ?? "").startsWith("/")) out.push(`next step "${s.id}" links outside the app`);
    if (s.kind === "link" && (s.href ?? "").startsWith("//")) out.push(`next step "${s.id}" links outside the app`);
  }
  if (c.trust.state === "stale" && !/out of date/i.test(c.trust.text)) {
    out.push("a stale card must say it is out of date in its trust line");
  }
  if (c.trust.state === "exploratory" && !/exploratory/i.test(c.trust.text)) {
    out.push("an exploratory card must say so in its trust line");
  }
  return out;
}
