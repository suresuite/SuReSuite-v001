// The Answer Card, server side (ai-agents.md §30.6; _shared/answerCard.ts).
//
// The skills whose answer has figures worth seeing — critical, centrality,
// stress, sensitivity and readiness — answer in words AND with one `answer`
// part. Each skill writes its card beside its reply, from the same values
// and through the same formatters, so the card and the prose cannot
// disagree; this file holds what every one of them shares: the gate, the
// persona, a tool table as printed, and the collapsed "Show your work" line.
//
// Nothing here reads a database, calls a model or decides anything.

import {
  answerViolations,
  type AnswerCardData,
} from "../../_shared/answerCard.ts";
import type { BriefStep, BriefTable } from "../../_shared/decisionBrief.ts";
import { resolveAgent } from "../agents.ts";

/** The card as a message part, or null when it breaks one of its own
 * invariants (`answerViolations`): a malformed card is logged and dropped,
 * and the reply text — complete on its own — ships with the skill's table. */
export function answerPart(card: AnswerCardData | null, tag: string): { kind: "answer"; data: AnswerCardData } | null {
  if (!card) return null;
  const broken = answerViolations(card);
  if (broken.length > 0) {
    console.warn(`[answer:${tag}] dropped — ${broken.join("; ")}`);
    return null;
  }
  return { kind: "answer", data: card };
}

/** The persona a card was asked under — the kicker's words only. */
export function answerPersona(personaId: string | null | undefined): AnswerCardData["persona"] {
  if (!personaId) return null;
  const a = resolveAgent(personaId);
  return { id: a.id, name: a.name };
}

/** A tool's table exactly as the table part prints it: every cell through
 * String(), a missing cell as "". */
export function printedTable(title: string, data: { columns?: unknown[]; rows?: unknown[][] }): BriefTable {
  const columns = (data.columns ?? []).map((c) => String(c ?? ""));
  const rows = (data.rows ?? []).map((r) => columns.map((_, i) => String(r?.[i] ?? "")));
  return { title, columns, rows };
}

/** The collapsed "Show your work" line: what was done, counted. */
export function methodSummary(method: BriefStep[], runs = 0): string {
  const steps = `${method.length} ${method.length === 1 ? "step" : "steps"}`;
  return runs > 0 ? `${runs} ${runs === 1 ? "run" : "runs"} · ${steps}` : steps;
}

/** A list in words: "A", "A and B", "A, B and C". */
export function listed(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The first letter up: a clause made the start of a sentence. */
export const capital = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
