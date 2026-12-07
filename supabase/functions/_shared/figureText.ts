// How the server prints a number it states as a figure (ai-agents.md §30.6).
//
// ONE rule, shared by both ends. The modeler skills print every figure of a
// Decision Brief with it (project-ai-chat/skills/common.ts re-exports it),
// and the approval card prints an arm's stated cost with it
// (src/lib/chat/experimentSpecCard.ts), so a cost reads the same on the card
// that asks for the runs and on the answer they produce. Pure: no Deno and
// no browser API, so both can import it.

/** 4 decimals below 10, 1 below 1000, grouped thousands from there —
 * "0.9712", "52.5", "40,000" — and "—" for a value that is not a number. */
export function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1000) return Math.round(n).toLocaleString("en-US");
  if (a >= 10) return String(Math.round(n * 10) / 10);
  return String(Math.round(n * 10000) / 10000);
}
