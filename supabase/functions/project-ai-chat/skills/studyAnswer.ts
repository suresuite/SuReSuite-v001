// Is a message the answer to a study? (ai-agents.md section 30.5 DF-23, WP D.4)
//
// A conversation's history is TEXT ONLY ({role, content}): the Decision Brief
// a study answer carried is not in it. What is in it is the answer's own
// words, and two of them are fixed by the code that writes them:
//
//   - a decision or mitigation study says "I compared N recovery playbook(s)
//     against <the disruption>, ..." (skills/decision.ts), and
//   - a what-if answered from a finished run opens "A completed run already
//     answers this: run <uuid> ..." (whatIf.ts whatIfReply).
//
// The brief's follow-ups - "make a report", "do it" - are about THAT answer,
// so they are recognised only right after one. This module is deliberately
// dependency-free: router.ts reads it too (a "do it" after a study answer is
// the brief's next step, not a re-ask of the question).

/** The fixed opening words of an answer that carried a Decision Brief. */
export const STUDY_ANSWER =
  /\bI compared \d+ recovery playbooks? against\b|(?:^|\n)A completed run already answers this: run [0-9a-f]{8}-[0-9a-f]{4}-/;

export function isStudyAnswer(text: unknown): boolean {
  return typeof text === "string" && STUDY_ANSWER.test(text);
}

type Msg = { role: string; content: string };

/** Index of the newest assistant message, or -1. */
function lastAssistantIndex(history: readonly Msg[]): number {
  for (let i = history.length - 1; i >= 0; i--) if (history[i]?.role === "assistant") return i;
  return -1;
}

/** The fixed words every reply to a brief's follow-up carries (skills/
 * nextStep.ts), so a "do it" after "make a report" is still about the same
 * study (section 30.5 DF-23 asks exactly that sequence). */
export const NEXT_STEP_MARK = "the study answered above";

/** The newest assistant message IS a study answer, or a reply to one of its
 * follow-ups: a bare "do it" now means the brief's next step. */
export function followsStudyAnswer(history: readonly Msg[]): boolean {
  const i = lastAssistantIndex(history);
  if (i < 0) return false;
  const text = history[i].content;
  return isStudyAnswer(text) || (typeof text === "string" && text.includes(NEXT_STEP_MARK) && studyAnswerIndex(history) >= 0);
}

/** The study answer a follow-up is about: among the newest `within` assistant
 * messages, the newest that is a study answer. -1 when there is none - an
 * old answer further back is not what "make a report" means. */
export function studyAnswerIndex(history: readonly Msg[], within = 3): number {
  let seen = 0;
  for (let i = history.length - 1; i >= 0 && seen < within; i--) {
    if (history[i]?.role !== "assistant") continue;
    seen++;
    if (isStudyAnswer(history[i].content)) return i;
  }
  return -1;
}

/** Every run an answer names: its whole ids, and the eight-character heads
 * it prints as "run xxxxxxxx". */
export function runsNamedIn(text: string): { ids: string[]; heads: string[] } {
  const ids = [...new Set((text.match(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi) ?? []).map((s) => s.toLowerCase()))];
  const heads = [...new Set([...text.matchAll(/\brun ([0-9a-f]{8})\b(?!-)/gi)].map((m) => m[1].toLowerCase()))];
  return { ids, heads };
}

/** Is the next-step skill on (MODELER_SKILLS; unset = every skill)? Here,
 * beside followsStudyAnswer, because the router's "do it after a brief"
 * rule holds only while this skill is there to answer it (guardrails-F6). */
export function nextStepEnabled(): boolean {
  const raw = (Deno.env.get("MODELER_SKILLS") ?? "").trim().toLowerCase();
  if (raw === "off" || raw === "false" || raw === "none") return false;
  return raw ? raw.split(",").map((s) => s.trim()).includes("nextstep") : true;
}
