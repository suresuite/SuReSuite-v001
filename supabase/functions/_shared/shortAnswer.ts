// The short form of an answer (ai-agents.md section 37): one sentence, at
// most two bars or three short steps, and one line that says what the result
// is. The full reply stays in the message, behind "Show details".
//
// The server writes every word and every number here from the same facts as
// the full answer; a surface prints it and computes nothing. A message
// without this part (an older one, or a skill that has none) shows its full
// answer as before.

import type { BriefAction } from "./decisionBrief.ts";

export const SHORT_ANSWER_VERSION = 1 as const;

export interface ShortBar {
  label: string;
  /** Exactly what a surface prints. */
  text: string;
  /** 0 to 1, the bar's length. Placement only. */
  fill: number;
}

export interface ShortAnswerData {
  version: typeof SHORT_ANSWER_VERSION;
  /** The answer in one sentence. */
  text: string;
  /** What the bars show, in plain words, and the bars. */
  bars?: { title: string; rows: ShortBar[] };
  /** Who did what, at most three. */
  steps?: string[];
  /** What the result is: exploratory or validated, and its deviations. */
  note?: string;
  /** The one or two things to press, when the answer needs a reply. */
  actions?: BriefAction[];
}

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const listOk = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || (Array.isArray(v) && v.length > 0 && v.every(ok));

/** Vouches for a part before a surface draws it; anything else is not drawn
 * and the full answer shows. */
export function isShortAnswer(v: unknown): v is ShortAnswerData {
  if (!isObject(v) || v.version !== SHORT_ANSWER_VERSION || !isText(v.text)) return false;
  if (v.bars !== undefined) {
    if (!isObject(v.bars) || !isText(v.bars.title) || v.bars.rows === undefined) return false;
    const bar = (r: unknown) => isObject(r) && isText(r.label) && isText(r.text) && typeof r.fill === "number" && r.fill >= 0 && r.fill <= 1;
    if (!listOk(v.bars.rows, bar)) return false;
  }
  return listOk(v.steps, isText) && (v.note === undefined || isText(v.note)) &&
    listOk(v.actions, (a) => isObject(a) && isText(a.label) && (a.kind === "send" ? isText(a.message) : a.kind === "link" && isText(a.href)));
}
