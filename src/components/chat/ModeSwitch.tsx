/**
 * Interaction modes — Ask / Review / Auto (ai-agents.md §15, §10 Q23): two
 * live positions, per thread. "Auto" does not exist behaviorally, and the
 * chat_threads.mode CHECK deliberately excludes it; its unlock conditions are
 * stated verbatim below (§10 Q6's revisit trigger). The switch component that
 * used to render these was never mounted and is gone (§30.1 U5); the words
 * stay, because the manual reads them from this file
 * (scripts/data-contract/chains.mjs).
 *
 * Client visibility flag mirrors the server flag CHAT_MODES_ENABLED (§9
 * conventions; both default off ⇒ every thread behaves as 'review'). The
 * server enforces the mode regardless of what any control shows — it is never
 * a client-side cosmetic.
 */

export type ThreadMode = "ask" | "review";

export const DEFAULT_THREAD_MODE: ThreadMode = "review";

export function chatModesUiEnabled(): boolean {
  return import.meta.env.VITE_CHAT_MODES_ENABLED === "true";
}

/** §10 Q6 revisit trigger, verbatim — the only path to a live Auto.
 * Exported so whatever states the unlock conditions states these words rather
 * than paraphrasing them. */
export const AUTO_TOOLTIP =
  "Auto isn't available. It unlocks only after: ≥ 3 consecutive months of per-agent " +
  "accepted-proposal rate ≥ 0.9 AND an org explicitly requesting it AND resolved principals " +
  "(server-verified identity) — and then as a per-org opt-in designed as a new decision, " +
  "scoped first to deterministic diffs. Until then every change is a reviewable proposal.";

/** The two live positions, as the manual states them. */
export const POSITIONS: Array<{ id: ThreadMode; label: string; hint: string }> = [
  { id: "ask", label: "Ask", hint: "Decision Support — answers and analyses only; nothing about the project changes" },
  { id: "review", label: "Review", hint: "Accept edits — agents draft; every change is a proposal card you approve" },
];
