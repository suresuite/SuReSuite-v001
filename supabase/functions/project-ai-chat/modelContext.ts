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
  cardInputsMatch,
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

/** What joins a question to the answers its stops were given. */
export const ANSWER_JOIN = " \u2014 ";

/** "start at week 10", "week 10": the earlier start a horizon stop offers,
 * and nothing else in the message (a longer one is an ask of its own). */
export const START_ANSWER =
  /^\s*(?:ok(?:ay)?[,.]?\s+)?(?:(?:start|begin|run|make)(?:\s+it)?\s+)?(?:(?:at|in|from|on)\s+)?week\s*#?\s*(\d{1,3})\s*[.!]?\s*$/i;

/**
 * A question and EVERY answer given to its stops, oldest first. One question
 * can meet two stops (how to run, then how long), so an answer joined without
 * the ones before it brings the first stop back, for ever (the owner's thread
 * of 2026-12-25). An answer repeated is kept once, at its latest place.
 */
export function joinAnswers(ask: string, answers: readonly string[]): string {
  const key = (a: string) => a.trim().toLowerCase();
  const kept = answers.filter((a, i) => {
    const later = answers.slice(i + 1);
    if (later.some((b) => key(b) === key(a))) return false;
    // A choice of how to run that a later answer changed is not repeated.
    const c = parseRunChoice(a);
    return !(c.mode !== null && !c.extendHorizon && later.some((b) => parseRunChoice(b).mode !== null));
  });
  return [ask, ...kept.map((a) => a.trim())].join(ANSWER_JOIN).slice(0, 2000);
}

export function parseRunChoice(text: string): RunChoice {
  const t = String(text ?? "");
  // The mode said LAST is the choice: a question about "the validated model"
  // answered "run as exploratory" is exploratory, and so is a changed mind.
  const modeOf = (s: string): RunMode | null => MODEL_WORDS.test(s) ? "model" : EXPLORATORY_WORDS.test(s) ? "exploratory" : null;
  const said = t.split(ANSWER_JOIN).map(modeOf).filter((m): m is RunMode => m !== null);
  return {
    mode: said.length > 0 ? said[said.length - 1] : modeOf(t),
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
  /** Whether each half the model was validated on still matches the project:
   * `null` = the live hash could not be read, which is never a claim either
   * way. Absent where nothing was resolved. `composite` is the whole data
   * (`current_graph_hash`): the inputs can match while it moved (a deep-tier
   * change the simulation does not read), and then "the data did not change"
   * is not true. */
  matches?: { policy: boolean | null; inputs: boolean | null; composite?: boolean | null };
  /** WHEN the policies moved, read only when they did (`policyChangeOf`):
   * `null` = not known (no validation date, or the versions could not be
   * read) — then nothing is said about versions. */
  policyChange?: PolicyChange | null;
}

/** A policy version saved after the model was validated, as the stop names it. */
export interface SavedPolicyVersion {
  /** How the Policies page names it (`src/lib/versions/versionLabels.ts` policyRef):
   * "Policy 20261116" by its stored code, "Policy v2" before it carried one. */
  ref: string | null;
  label: string | null;
  author: string | null;
  /** When it was saved (`stamp`: the UTC day and minute), or null. */
  savedOn: string | null;
  /** Its content IS the project's current policies. */
  isCurrent: boolean;
}

/** What the policy versions say about a policy drift: the version saved after
 * the validation that explains it, or none (`version: null`) — the current
 * policies then differ from the validated ones without a newer version (an
 * unsaved edit, or WP 13.4's re-hash of every snapshot). */
export interface PolicyChange {
  version: SavedPolicyVersion | null;
}

/** A timestamp as the chat shows it to a person: its day, `YYYY-MM-DD` — the
 * model skill's own rule (`skills/model.ts`, "validated 2026-11-12"), so the
 * stop and that skill print a model's date alike. Not a timestamp string:
 * null. The skill imports this one. */
export const day = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/** A timestamp as the drift stop shows it: its UTC day AND minute, labelled
 * ("2026-11-16 23:54 UTC"). The stop compares two moments a person will look
 * up on the Policies page, which renders them in the viewer's local time; a
 * bare UTC day can read as the wrong day there (23:54 UTC is 00:54 the next
 * day in Berlin), so the stop says which clock it uses. Not a parsable
 * timestamp: null. */
export const stamp = (v: unknown): string | null => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(v)) return null;
  const t = Date.parse(v);
  if (!Number.isFinite(t)) return day(v);
  const iso = new Date(t).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
};

/** A policy version as the Policies page names it — the rule of
 * `src/lib/versions/versionLabels.ts` policyRef ("Policy <code>", else "Policy v<n>"),
 * restated because an edge function cannot import from `src/`;
 * `eval/drift_stop_message_test.ts` pins both forms. */
function policyRef(row: Record<string, unknown>): string | null {
  const code = typeof row.version_code === "string" && row.version_code.trim() ? row.version_code.trim() : null;
  if (code) return `Policy ${code}`;
  return typeof row.version_no === "number" && Number.isFinite(row.version_no) ? `Policy v${row.version_no}` : null;
}

/** A timestamp as a comparable instant: an ISO string or epoch number (the
 * stub project's), else null. */
const instant = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  return null;
};

/** WHEN the policies moved since `card` was validated — ONE read of the
 * project's policy versions (`list_policy_versions`), made only on policy
 * drift. Of the versions saved after the validation whose content differs from
 * the model's: the one that IS the current policies, else the newest. Unknown
 * (null) when the model has no validation date, when a version's date cannot
 * be compared with it, or when the read fails: nothing is then claimed. */
async function policyChangeOf(
  db: Db,
  projectId: string,
  card: Record<string, unknown>,
  livePolicy: string,
): Promise<PolicyChange | null> {
  const validated = instant(card.validated_at);
  if (validated === null) return null;
  let rows: Array<Record<string, unknown>>;
  try {
    const { data, error } = await db.rpc("list_policy_versions", { p_project_id: projectId });
    if (error) return null;
    rows = (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
  } catch {
    return null;
  }
  const after: Array<{ row: Record<string, unknown>; at: number }> = [];
  for (const row of rows) {
    const at = instant(row.created_at);
    if (at === null) return null;
    if (at > validated && row.policy_hash !== card.policy_hash) after.push({ row, at });
  }
  if (after.length === 0) return { version: null };
  after.sort((a, b) => b.at - a.at);
  const pick = after.find((v) => v.row.policy_hash === livePolicy) ?? after[0];
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    version: {
      ref: policyRef(pick.row),
      label: text(pick.row.label),
      author: text(pick.row.author_name),
      savedOn: stamp(pick.row.created_at),
      isCurrent: pick.row.policy_hash === livePolicy,
    },
  };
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
  const livePolicy = hashes.policy !== "unknown" ? hashes.policy : null;
  const matches = {
    policy: livePolicy === null ? null : card.policy_hash === livePolicy,
    inputs: cardInputsMatch(card, { graphHash: hashes.graph, simulationHash: hashes.simulation }),
    composite: hashes.graph !== "unknown" ? card.graph_hash === hashes.graph : null,
  };
  // WHEN the policies moved (owner decision 2026-12-04): one read, only on policy drift.
  const policyChange = drift.includes("policy") && livePolicy !== null
    ? await policyChangeOf(db, ctx.projectId, card, livePolicy)
    : null;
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
  return {
    card, name: modelDisplayName(card), protocol, drift, offer, evidenceScenario, evidenceRunId, horizonDays, matches, policyChange,
  };
}

export type RunDecision =
  | { kind: "follow"; note: string | null }
  | { kind: "explore"; why: string }
  | { kind: "stop"; code: "no_model" | "needs_choice" | "model_blocked"; message: string };

/** Where a model is validated — said once per message. */
const VALIDATE_WHERE = "Policies → Run & Validate (or ask me \"what does it take to validate my model?\")";
const VALIDATE_HOW = `Validate your baseline first: ${VALIDATE_WHERE}.`;

/** The facts behind a drift stop, each a sentence ending in a space (owner
 * decision 2026-12-04): the DATE the model was validated; for the policies,
 * WHEN — the version saved since, by its label and date, and whether it is the
 * current policies, or that none was saved and the current policies differ
 * from the validated ones; and the half that did NOT change, when it is known
 * not to have. Nothing is said that was not read: no date, no version, no
 * claim. The only numbers are dates. */
function driftFacts(model: ModelContext): string {
  const out: string[] = [];
  const on = stamp(model.card?.validated_at);
  if (on) out.push(`It was validated on ${on}.`);
  const change = model.drift.includes("policy") ? model.policyChange ?? null : null;
  const v = change?.version ?? null;
  if (v) {
    const which = v.ref
      ? `${v.ref}${v.label ? ` "${v.label}"` : ""}`
      : v.label
      ? `policy version "${v.label}"`
      : "an unnamed policy version";
    const saved = `${which} was saved${v.savedOn ? ` on ${v.savedOn}` : ""}${v.author ? ` by ${v.author}` : ""}`;
    out.push(
      `${on ? "Since then" : "Since it was validated"}, ${saved}, and ` +
        (v.isCurrent
          ? "that version is the project's current policies."
          : "the live policies were edited after it, so they are not that version either."),
    );
  } else if (change) {
    out.push(
      `No policy version was saved ${on ? "since" : "since it was validated"}, but the current policies differ from the validated ones.`,
    );
  }
  if (!model.drift.includes("data") && model.drift.includes("policy") && model.matches?.inputs === true) {
    // "The data" only when the whole of it is unchanged; the inputs alone can
    // match while the deep tier moved (the page's "not read by the simulation").
    out.push(
      model.matches.composite === true
        ? "The data did not change: the simulation's inputs are the ones it was validated on."
        : "The simulation's inputs did not change: they are the ones it was validated on.",
    );
  }
  if (!model.drift.includes("policy") && model.drift.includes("data") && model.matches?.policy === true) {
    out.push("The policies did not change: they are the ones it was validated with.");
  }
  return out.map((x) => `${x} `).join("");
}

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
    message: `Before I set this up: ${since}. ${driftFacts(model)}How do you want to run it?\n` +
      (replayable ? `- "run as validated" — the model's own data and policies (a validated result about the validated setup)\n` : "") +
      `- "run as exploratory" — the project's current data and policies (labelled exploratory, not a validated result)\n` +
      `- or re-validate first: ${VALIDATE_WHERE}.`,
  };
}
