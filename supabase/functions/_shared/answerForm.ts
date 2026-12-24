// The one rule that picks an answer's form (ai-agents.md section 32).
//
// The form follows the JOB of the data, never the taste of whoever wrote the
// answer and never a model's choice: the same shape of answer is drawn the
// same way every time. A producer states the shape it has; this returns the
// form. `null` means no chart: figures alone, or a table.

import type { AnswerChart } from "./answerCard.ts";

export type AnswerShape =
  /** One number is the answer. */
  | { kind: "single" }
  /** Items ordered by one measure. */
  | { kind: "ranking"; items: number }
  /** Levels or options compared against a reference, each with an interval. */
  | { kind: "comparison"; levels: number; intervals: boolean }
  /** One measure over weeks. */
  | { kind: "series"; points: number }
  /** Two values of one measure. */
  | { kind: "pair" }
  /** Rows with several attributes each, no single measure. */
  | { kind: "attributes" };

export type AnswerForm = AnswerChart["form"] | "figures" | "table";

/** A ranking longer than this is a table: bars past it stop being read. */
export const RANKING_BARS_MAX = 12;

export function chooseForm(shape: AnswerShape): AnswerForm {
  switch (shape.kind) {
    case "single":
      return "figures";
    case "ranking":
      return shape.items >= 2 && shape.items <= RANKING_BARS_MAX ? "bars" : shape.items < 2 ? "figures" : "table";
    case "comparison":
      // Without intervals a comparison of levels is a ranking of their values.
      return shape.levels < 2 ? "figures" : shape.intervals ? "intervals" : "bars";
    case "series":
      return shape.points >= 2 ? "line" : "figures";
    case "pair":
      return "pair";
    case "attributes":
      return "table";
  }
}
