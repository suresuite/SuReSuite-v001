// Which Validated Model a chat experiment follows, and whether it may
// (ai-agents.md §27 WP V.2).
//
// The platform's storyline is data → policy version → baseline → VALIDATED
// MODEL → experiments that follow the model → comparison against the model's
// own baseline. The chat skills used to skip the model entirely. This module
// resolves it by the Lab's own rules (`_shared/modelRules.ts`) and turns the
// result into ONE decision per ask:
//
//   follow   run the model's versions and protocol (a validated result)
//   explore  an exploratory run — only when the user asked for one
//   stop     say why, and what the user can choose or do next
//
// Owner decisions 2026-11-09 (§27.3/§27.8): with no model, exploratory is
// allowed only on explicit request; when the project drifted from the model
// the chat STOPS AND ASKS every time — it never picks a mode for the user.

import type { ToolContext } from "./tools.ts";
import { currentHashes } from "./vvTools.ts";
import {
  cardDrift,
  cardProtocol,
  driftReasons,
  driftSince,
  modelChoices,
  modelDisplayName,
  modelInForce,
  modelRunOffer,
  type ModelCardLike,
  type ModelRunOffer,
  type ProtocolLike,
} from "../_shared/modelRules.ts";

import type { Db } from "./skills/common.ts";

export type RunMode = "model" | "exploratory";

/** What the user said about HOW to run, in their own words. */
export interface RunChoice {
  mode: RunMode | null;
  extendHorizon: boolean;
  /** "exploratory" was asked for in so many words ("exploratory", "run it
   * anyway"), not inferred from a drift answer ("with the current data").
   * Absent = explicit: a choice built in code states what it means. */
  explicit?: boolean;
}

const EXPLORATORY_WORDS =
  /\b(explorator\w*|run\s+it\s+anyway|anyway|(?:with|on|use|using)\s+(?:the\s+)?(?:current|new|newest|latest|today'?s)\s+(?:data|polic\w+)|current\s+(?:data|polic\w+)|new\s+polic\w+)\b/i;
const MODEL_WORDS =
  /\b(as\s+validated|validated\s+(?:model|data|polic\w+|versions?)|replay(?:\s+the)?(?:\s+validated)?|follow\s+the\s+model|use\s+the\s+(?:validated\s+)?model)\b/i;
/** The words that ASK for an exploratory run whatever the model's state.
 * The rest of EXPLORATORY_WORDS ("current data", "new policy", a bare
 * "anyway") answer the drift question and mean nothing without drift
 * (guardrails-F2): "with our current policies, what should we do?" asked of
 * a model the project still matches is not a request to leave it. */
const EXPLICIT_EXPLORATORY_WORDS = /\b(explorator\w*|(?:run|do)\s+it\s+anyway)\b/i;
const EXTEND_WORDS = /\b(extend(?:ed|ing)?\s+(?:the\s+)?(?:horizon|run|simulation)|longer\s+(?:horizon|run|simulation))\b/i;

export function parseRunChoice(text: string): RunChoice {
  const t = String(text ?? "");
  return {
    mode: MODEL_WORDS.test(t) ? "model" : EXPLORATORY_WORDS.test(t) ? "exploratory" : null,
    extendHorizon: EXTEND_WORDS.test(t),
    explicit: EXPLICIT_EXPLORATORY_WORDS.test(t),
  };
}

export interface ScenarioWorldRow {
  id: string;
  name?: string;
  horizon_days?: number;
  time_step?: string;
  demand_model?: unknown;
  seed?: number;
  crn?: boolean;
  warmup_mode?: string;
  warmup_days?: number;
  replications?: number;
  stopping_rule?: unknown;
  disruption_schedule?: Array<Record<string, unknown>>;
  recovery_overrides?: Record<string, unknown>;
}

export interface ModelContext {
  /** The model in force, or null when the project has none. */
  card: Record<string, unknown> | null;
  /** How the model is named to the user. */
  name: string;
  protocol: ProtocolLike;
  /** What moved since validation: "policy", "data". */
  drift: string[];
  offer: ModelRunOffer | null;
  /** The scenario the model's evidence run simulated — its baseline. */
  evidenceScenario: ScenarioWorldRow | null;
  evidenceRunId: string | null;
  /** The model's horizon in days (its fingerprint, else its baseline's). */
  horizonDays: number | null;
}


/** The model the user NAMED in `utterance`, by its name or code — or none. A
 * label more than one model carries names none of them: Save Validated Model
 * calls every model saved without a name "Validated model", and "validated
 * model" is in what people type, so it must not pick the newest of them over
 * the model in force. Of the labels the utterance contains, the longest wins
 * ("Q3 baseline long run" is not "Q3 baseline"). */
function modelNamedIn<T extends Record<string, unknown>>(utterance: string, choices: T[]): T | undefined {
  const lower = utterance.toLowerCase();
  const labels = (c: T) =>
    [c.name, c.model_code].filter((v): v is string => typeof v === "string" && v.length >= 3).map((v) => v.toLowerCase());
  const carriers = new Map<string, number>();
  for (const c of choices) for (const l of new Set(labels(c))) carriers.set(l, (carriers.get(l) ?? 0) + 1);
  let best: { card: T; len: number } | undefined;
  for (const c of choices) {
    for (const l of labels(c)) {
      if (carriers.get(l) === 1 && lower.includes(l) && l.length > (best?.len ?? 0)) best = { card: c, len: l.length };
    }
  }
  return best?.card;
}

/** Resolve the project's model. `utterance` may name one ("use model X").
 * `modelId` (optional) resolves THAT model when it is one of the project's
 * models in force — the draft tool checks a model a caller named by id
 * (§30.3-4) with the same drift rule; omitted, nothing changes. */
export async function resolveModelContext(ctx: ToolContext, utterance = "", modelId?: string): Promise<ModelContext> {
  const db = ctx.supabase as unknown as Db;
  const none: ModelContext = {
    card: null, name: "", protocol: {}, drift: [], offer: null, evidenceScenario: null, evidenceRunId: null, horizonDays: null,
  };
  let cards: Array<Record<string, unknown>> = [];
  try {
    const { data } = await db.rpc("list_model_validations", { p_project_id: ctx.projectId });
    cards = (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
  } catch {
    return none;
  }
  const all = cards as Array<Record<string, unknown> & ModelCardLike>;
  const choices = modelChoices(all);
  if (choices.length === 0) return none;
  // "use model X": a model the caller names by id, or the user by its name or
  // code, wins. Otherwise the model IN FORCE is the page's: `modelInForce`, the
  // one rule the badge (useModelValidation.deriveCredibility) reads too — a
  // model validated on the project's current policies before a newer one that
  // was not, then the one whose simulation inputs match, then the newest.
  const named = (modelId ? choices.find((c) => String(c.id) === modelId) : undefined) ??
    modelNamedIn(utterance, choices);
  const hashes = await currentHashes(db, ctx.projectId);
  const card = modelInForce(all, hashes, named ? String(named.id) : null)!;

  // Drift against the live project — the rule behind the §9.5 badge
  // (`cardDrift`, which useModelValidation.deriveCredibility and
  // vvTools.deriveValidationBadge read). "unknown" is never drift.
  const drift: string[] = cardDrift(card, hashes);
  const offer = modelRunOffer(
    { status: String(card.status), dataset_version_id: (card.dataset_version_id as string | null) ?? null },
    { state: drift.length ? "stale" : "validated", drift },
  );

  // The model's baseline: the scenario its evidence run simulated.
  let evidenceScenario: ScenarioWorldRow | null = null;
  const evidenceRunId = typeof card.evidence_run_id === "string" ? card.evidence_run_id : null;
  if (evidenceRunId) {
    try {
      const { data: run } = await db.from("simulation_runs").select("id,scenario_id").eq("id", evidenceRunId).maybeSingle();
      const sid = (run as Record<string, unknown> | null)?.scenario_id;
      if (sid) {
        const { data: sc } = await db.from("scenarios").select("*").eq("id", sid).maybeSingle();
        evidenceScenario = (sc as ScenarioWorldRow | null) ?? null;
      }
    } catch { /* the model still stands; its baseline row is unknown */ }
  }
  const protocol = cardProtocol(card);
  const fp = (card.scenario_fingerprint ?? null) as Record<string, unknown> | null;
  const horizonDays = protocol.horizon_weeks != null
    ? protocol.horizon_weeks * 7
    : Number(fp?.horizon_days) > 0
    ? Number(fp!.horizon_days)
    : Number(evidenceScenario?.horizon_days) > 0
    ? Number(evidenceScenario!.horizon_days)
    : null;
  return { card, name: modelDisplayName(card), protocol, drift, offer, evidenceScenario, evidenceRunId, horizonDays };
}

export type RunDecision =
  | { kind: "follow"; note: string | null }
  | { kind: "explore"; why: string }
  | { kind: "stop"; code: "no_model" | "needs_choice" | "model_blocked"; message: string };

const VALIDATE_HOW =
  "Validate your baseline first: Policies → Run & Validate (or ask me \"what does it take to validate my model?\").";

/** The ONE decision per ask (see header). */
export function decideRun(model: ModelContext, choice: RunChoice): RunDecision {
  // Without drift there is no choice to answer, so only an explicit request
  // leaves the model (section 27.8-3) - and only an explicit one is reported
  // as "you asked for an exploratory run".
  const asked = choice.mode === "exploratory" && choice.explicit !== false;
  if (!model.card) {
    if (asked) {
      return { kind: "explore", why: "this project has no Validated Model" };
    }
    return {
      kind: "stop",
      code: "no_model",
      message: "This project has no Validated Model yet, so a run now would be an unvalidated number, not a result. " +
        `${VALIDATE_HOW} If you want a rough look anyway, say "run it anyway as exploratory" — it will be labelled exploratory.`,
    };
  }
  const offer = model.offer!;
  if (offer.kind === "blocked") {
    if (asked) return { kind: "explore", why: offer.reason.replace(/\.$/, "") };
    return {
      kind: "stop",
      code: "model_blocked",
      message: `${offer.reason} Until then I can only run this as exploratory — say "run it as exploratory" if you want that.`,
    };
  }
  if (model.drift.length === 0) {
    return asked
      ? { kind: "explore", why: "you asked for an exploratory run" }
      : { kind: "follow", note: null };
  }
  // Drifted: the user chooses, every time (owner decision 3).
  const what = driftReasons(model.drift).join(" and ");
  const replayable = !(offer.kind === "moved" && !offer.replayable);
  const since = driftSince(model.drift, `"${model.name}"`);
  if (choice.mode === "exploratory") return { kind: "explore", why: since };
  if (choice.mode === "model") {
    if (!replayable) {
      return {
        kind: "stop",
        code: "needs_choice",
        message: `"${model.name}" can't be run as validated: ${what}, and the model doesn't record the data version it was validated on. ` +
          `Say "run it as exploratory", or re-validate. ${VALIDATE_HOW}`,
      };
    }
    return {
      kind: "follow",
      note: `Run as validated: this uses the data and policies "${model.name}" was validated with, not the project's current ones (${what}).`,
    };
  }
  return {
    kind: "stop",
    code: "needs_choice",
    message: `Before I set this up: ${since}. How do you want to run it?\n` +
      (replayable ? `- "run as validated" — the model's own data and policies (a validated result about the validated setup)\n` : "") +
      `- "run as exploratory" — the project's current data and policies (labelled exploratory, not a validated result)\n` +
      `- or re-validate first. ${VALIDATE_HOW}`,
  };
}
