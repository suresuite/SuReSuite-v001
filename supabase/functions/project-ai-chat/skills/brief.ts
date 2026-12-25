// The Decision Brief, server side (ai-agents.md section 30.6, WP D.5).
//
// The decide, mitigation and what-if skills answer in words AND with one
// `brief` part (supabase/functions/_shared/decisionBrief.ts). This file is
// where the two are made from the same facts:
//
//   - every sentence of the outcome (headline, reason, rule, impact) is
//     written HERE, once, and the reply text and the brief both carry it;
//   - every printed number goes through `fmt`/`signed` (common.ts), the
//     formatter the reply text uses, so brief and prose cannot disagree;
//   - the raw numbers the payload also carries place a mark on the interval
//     plot and are never printed by a client.
//
// Nothing here reads a database, calls a model or decides anything: the
// procedure (decision.ts) reports what it did and found, the rule
// (decisionRule.ts) reports the outcome, and this file words them.

import { PLANNING_AGENTS_LABEL } from "../../_shared/planningAgents.ts";
import {
  briefViolations,
  DECISION_BRIEF_VERSION,
  type BriefAction,
  type BriefArm,
  type BriefFigure,
  type BriefInterval,
  type BriefStep,
  type BriefTable,
  type BriefVerdict,
  type DecisionBriefData,
} from "../../_shared/decisionBrief.ts";
import { personaLens, resolveAgent } from "../agents.ts";
import { REPLICATIONS_MAX } from "../experimentTools.ts";
import { baselineWords, describeEvents, exploratoryWhy, type KpiRow as WhatIfKpiRow, type WhatIfOutcome } from "../whatIf.ts";
import { fmt, intervalText, LOWER_IS_BETTER, orderKpis, signed } from "./common.ts";
import type { RuleResult, RuleVerdict } from "./decisionRule.ts";
import { explainSkill } from "./explain.ts";
import { kpiByKey, kpiInRuns, type KpiHit } from "./vocabulary.ts";

// ── the KPI the answer is about (section 30.3-2 "Inputs") ───────────────────

export interface KpiChoice {
  key: string;
  label: string;
  lowerIsBetter: boolean;
  /** asked = the question (or its target) named it; persona = the lens's
   * default; first = the first headline KPI the runs carry. */
  source: "asked" | "persona" | "first";
  /** What the reader must be told about the choice (T2): a substitution, a
   * default taken. Printed in the reply and in the brief's assumptions. */
  notes: string[];
}

/**
 * The KPI of an answer: the one the question names; else the persona lens's
 * default; else the first of KPI_ORDER the runs carry. `carried` is the KPI
 * keys the runs hold. A KPI the runs do not report is never silently swapped:
 * the note says which one was used instead, and why.
 */
export function chooseKpi(args: {
  asked: KpiHit | null;
  personaId?: string | null;
  carried: Iterable<string>;
}): KpiChoice | null {
  const carried = [...new Set(args.carried)];
  const persona = args.personaId ? resolveAgent(args.personaId).name : null;
  const asked = args.asked;
  if (asked) {
    const r = kpiInRuns(asked, carried);
    if (r) {
      return {
        key: r.key, label: r.label, lowerIsBetter: r.lowerIsBetter, source: "asked",
        notes: r.substituted ? [`These runs do not report ${asked.label} under its own name; it is read on ${r.label}.`] : [],
      };
    }
  }
  const lens = kpiByKey(personaLens(args.personaId).kpi);
  const viaLens = lens ? kpiInRuns(lens, carried) : null;
  if (lens && viaLens) {
    const whose = persona ? `the ${persona} default` : "the default";
    const read = viaLens.substituted ? `${viaLens.label} (how these runs report ${lens.label})` : viaLens.label;
    return {
      key: viaLens.key, label: viaLens.label, lowerIsBetter: viaLens.lowerIsBetter, source: "persona",
      notes: [
        asked
          ? `These runs do not report ${asked.label}, so ${read} is used instead (${whose}).`
          : `The question names no KPI, so ${read} is used (${whose}).`,
      ],
    };
  }
  const first = orderKpis(carried, 1)[0];
  if (!first) return null;
  const label = kpiByKey(first)?.label ?? first;
  return {
    key: first, label, lowerIsBetter: LOWER_IS_BETTER.test(first), source: "first",
    notes: [
      asked
        ? `These runs do not report ${asked.label}, so ${label} is used instead (the first headline KPI they carry).`
        : `The question names no KPI, so ${label} is used (the first headline KPI the runs carry).`,
    ],
  };
}

// ── the printed forms ───────────────────────────────────────────────────────

/** A difference with its 95% half-width, as every surface prints it: the one
 * rule lives in common.ts, and is re-exported here for the brief's callers. */
export { intervalText };

export function figure(value: number | null, runId: string | null): BriefFigure {
  return { text: fmt(value), raw: value !== null && Number.isFinite(value) ? value : null, run_id: runId };
}

/** The verdict word per verdict - fixed, so a surface never invents one. */
export const VERDICT_TEXT: Record<BriefVerdict, string> = {
  helps: "helps",
  worsens: "makes it worse",
  not_resolved: "not resolved",
  no_pairs: "cannot be compared",
  reference: "no response",
  baseline: "baseline",
  failed: "failed",
};

const PAIRED_BASIS = "paired, 95%";
const DESCRIPTIVE_BASIS = "descriptive — not like-for-like";

function list(labels: string[]): string {
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

/** The replication count the chat will accept for a re-ask (the draft tool's
 * own ceiling), and how a larger need is worded. */
export function resolveReplications(need: number): { ask: number; text: string } {
  return { ask: Math.min(need, REPLICATIONS_MAX), text: need > REPLICATIONS_MAX ? `more than ${REPLICATIONS_MAX}` : String(need) };
}

// ── a study: decide and mitigation ──────────────────────────────────────────

export interface ArmFact {
  label: string;
  state: "done" | "failed";
  /** The run the arm was read from (or the failed run). */
  runId: string | null;
  /** The arm's own mean on the KPI; null when it has none. */
  mean: number | null;
  /** The playbook's stated cost cap (strategies only). */
  cost: number | null;
}

export interface ImpactFact {
  mean: number;
  ci: number;
  n: number;
  paired: boolean;
  /** Why the difference is only descriptive (empty when paired). */
  why: string;
}

export interface TrustFact {
  mode: "model" | "exploratory";
  /** The follow label exactly as the reply prints it. */
  text: string;
  modelName: string | null;
  replications: number;
  deviations: string[];
}

export interface StudyFacts {
  skill: "decide" | "mitigation";
  personaId?: string | null;
  enabledAgents: string[];
  /** The disruption in words (describeEvents). */
  what: string;
  /** The question to re-ask, whole: it names its own disruption. */
  question: string;
  kpi: KpiChoice;
  target: { text: string; value: number; op: ">=" | "<=" } | null;
  trust: TrustFact;
  baseline: ArmFact | null;
  reference: ArmFact;
  /** In the order the rule was given them (rule.verdicts is parallel). */
  strategies: ArmFact[];
  rule: RuleResult;
  /** Reference minus baseline; null when there is no baseline to measure against. */
  impact: ImpactFact | null;
  /** none_resolved: the unresolved strategy closest to resolving, and the
   * replications a difference of its size would take. */
  resolve: { label: string; delta: { mean: number; ci: number; n: number }; need: number } | null;
  method: BriefStep[];
  assumptions: string[];
  details: BriefTable[];
}

/** The rule as it was applied, in one printed sentence (section 30.3-2). */
export function ruleText(kpi: KpiChoice, target: StudyFacts["target"]): string {
  const among = target
    ? `Among the strategies whose paired 95% interval against no response excludes zero on the helpful side and whose mean ${kpi.label} meets the target (${target.text})`
    : `Among the strategies whose paired 95% interval on ${kpi.label} against no response excludes zero on the helpful side`;
  return `${among}, the one with the lowest stated cost is recommended; at an equal lowest cost, or when none states a cost, ` +
    "the one whose effect is measurably larger than each of the others; when they cannot be separated it is a tie and none is picked.";
}

/**
 * Row 9's reason, over the strategies the rule RANKED (decision-DEC-5).
 * Counting every strategy that helps claimed "measurably larger than each of
 * the others" for an unresolved difference with one the target had already
 * excluded, and "no strategy that helps states a cost" of one that does.
 */
function largestEffectReason(by: string, helping: number, eligible: number, target: string | null): string {
  const scope = target ? `measurably helps and meets the target (${target})` : "measurably helps";
  if (eligible > 1) {
    return `${by}. No strategy that ${scope} states a cost, so the ranking is on effect alone, and its effect is measurably larger than each of the others.`;
  }
  if (target && helping > 1) return `${by}, and it is the only strategy that ${scope}.`;
  return `${by}. No strategy that ${scope} states a cost, so the ranking is on effect alone.`;
}

/** The outcome in fixed words: the headline and its one-sentence reason. */
export function outcomeWording(f: StudyFacts): { headline: string; reason: string } {
  const k = f.kpi.label;
  const v = (label: string): RuleVerdict | undefined => f.rule.verdicts.find((x) => x.label === label);
  const costOf = (label: string): number | null => f.strategies.find((s) => s.label === label)?.cost ?? null;
  const helping = f.rule.verdicts.filter((x) => x.verdict === "helps").map((x) => x.label);
  // The set the rule ranked (decisionRule.ts `eligible`): with a target, a
  // strategy that helps and misses it was never compared on effect.
  const eligible = f.rule.verdicts.filter((x) => x.verdict === "helps" && (!f.target || x.meetsTarget === true));
  switch (f.rule.outcome) {
    case "recommend": {
      const label = f.rule.recommended[0];
      const d = v(label)?.delta;
      const by = d ? `It measurably improves ${k} by ${intervalText(d)} over no response` : `It measurably improves ${k} over no response`;
      const cost = costOf(label);
      const reason = f.rule.basis === "cheapest"
        ? `${by}, at the lowest stated cost of the strategies that measurably help (${fmt(cost)}).`
        : f.rule.basis === "cheapest_meets_target"
        ? `${by} and meets the target (${f.target?.text}) at ${fmt(v(label)?.mean)}, at the lowest stated cost of the strategies that do both (${fmt(cost)}).`
        : f.rule.basis === "equal_cost_larger_effect"
        ? `${by}. Several strategies share the lowest stated cost (${fmt(cost)}), and its effect is measurably larger than each of the others at that cost.`
        : largestEffectReason(by, helping.length, eligible.length, f.target?.text ?? null);
      return { headline: `Recommend: ${label}`, reason };
    }
    case "tie": {
      const cost = costOf(f.rule.recommended[0]);
      const same = cost !== null ? `share the lowest stated cost (${fmt(cost)})` : "state no cost";
      return {
        headline: `Tie: ${list(f.rule.recommended)}`,
        // A tie means no strategy is measurably better than EACH of the
        // others - with three, one pair may still differ (decision-DEC-5).
        reason: `Each measurably helps ${k}${f.target ? " and meets the target" : ""}; they ${same}, and none is measurably better than each of the others, so none is picked.`,
      };
    }
    case "none_resolved": {
      // Beyond the chat's cap a re-run from here cannot resolve it, and the
      // answer says so instead of offering one (K6).
      const beyond = f.resolve !== null && f.resolve.need > REPLICATIONS_MAX
        ? ` A card from this chat runs at most ${REPLICATIONS_MAX} replications, so a re-run here would not resolve it; a study that large is set up in the Simulation Lab.`
        : "";
      const more = f.resolve
        ? ` The closest is ${f.resolve.label} (${intervalText(f.resolve.delta)}); a difference of that size would take ${f.resolve.need > REPLICATIONS_MAX ? "" : "about "}${resolveReplications(f.resolve.need).text} replications to resolve.${beyond}`
        : "";
      return {
        headline: `No strategy shows a measurable effect at ${f.trust.replications} replications`,
        reason: `No strategy's paired 95% interval on ${k} against no response excludes zero on the helpful side, so none is named.${more}`,
      };
    }
    case "none_helps":
      return {
        headline: "No strategy helps",
        reason: `Every compared strategy measurably worsens ${k} against no response, so none is recommended.`,
      };
    case "none_needed":
      return {
        headline: "No response is needed to meet the target",
        reason: `With no response ${k} is ${fmt(f.reference.mean)}, which already meets the target (${f.target?.text}).`,
      };
    case "none_meets_target":
      return {
        headline: "No strategy that helps meets the target",
        reason: `${list(helping)} measurably ${helping.length === 1 ? "helps" : "help"} ${k}, but no strategy that helps reaches the target (${f.target?.text}).`,
      };
    case "incomplete": {
      const failed = [f.baseline, f.reference, ...f.strategies].filter((a): a is ArmFact => !!a && a.state === "failed").map((a) => a.label);
      return {
        headline: `The study is incomplete: ${list(failed)} did not finish`,
        reason: "No recommendation is made over a partial study; the finished arms are shown as measured.",
      };
    }
  }
}

/** The impact of the disruption in one sentence - reference against baseline. */
export function impactSentence(f: Pick<StudyFacts, "kpi" | "baseline" | "reference" | "impact">): string {
  const k = f.kpi.label;
  if (f.reference.state !== "done") return "";
  // The no-response run is named by its handle, so a bare "why?" after the
  // answer is explained from THAT run (explain.ts, DF-23).
  const refRun = f.reference.runId ? ` (run ${String(f.reference.runId).slice(0, 8)})` : "";
  if (!f.baseline || f.baseline.state !== "done" || !f.impact) {
    return `With the disruption and no response${refRun}, ${k} is ${fmt(f.reference.mean)}. No baseline run is available, so the impact against no disruption is not stated.`;
  }
  const lead = `The disruption moves ${k} from ${fmt(f.baseline.mean)} (baseline, run ${String(f.baseline.runId).slice(0, 8)}) to ${fmt(f.reference.mean)} with no response${refRun}`;
  return f.impact.paired
    ? `${lead}: ${intervalText(f.impact)} (paired over ${f.impact.n} replications, 95%).`
    : `${lead}: ${signed(f.impact.mean)}, a descriptive difference — the two runs are not like-for-like (${f.impact.why}).`;
}

function impactInterval(i: ImpactFact): BriefInterval {
  return {
    text: i.paired ? intervalText(i) : signed(i.mean),
    mean: i.mean,
    ci: i.paired ? i.ci : 0,
    n: i.n,
    paired: i.paired,
    basis: i.paired ? PAIRED_BASIS : DESCRIPTIVE_BASIS,
  };
}

/** The order the rule ranks strategies in: the named ones, then those that
 * help (cheapest first, stated costs before none), then the unresolved, the
 * incomparable, the harmful and the failed; a larger helpful effect first
 * within a group, the name last so the order never depends on the input's. */
function rankStrategies(f: StudyFacts): Array<{ arm: ArmFact; verdict: RuleVerdict }> {
  const rows = f.strategies.map((arm, i) => ({ arm, verdict: f.rule.verdicts[i] }));
  const group = (r: { arm: ArmFact; verdict: RuleVerdict }): number => {
    if (f.rule.recommended.includes(r.arm.label)) return 0;
    if (r.verdict.verdict === "helps") return r.verdict.meetsTarget === false ? 2 : 1;
    return { not_resolved: 3, no_pairs: 4, worsens: 5, failed: 6, helps: 1 }[r.verdict.verdict];
  };
  const helpful = (r: { verdict: RuleVerdict }): number => {
    const m = r.verdict.delta?.mean;
    return m === undefined ? -Infinity : f.kpi.lowerIsBetter ? -m : m;
  };
  return rows.sort((a, b) =>
    group(a) - group(b) ||
    (group(a) <= 2 ? (a.arm.cost ?? Infinity) - (b.arm.cost ?? Infinity) : 0) ||
    helpful(b) - helpful(a) ||
    (a.arm.label < b.arm.label ? -1 : a.arm.label > b.arm.label ? 1 : 0)
  );
}

/** The explain skill's question about a run, only when that skill claims it:
 * a next step must never be a sentence the product then fails to answer. The
 * message names the run by its WHOLE id, so the explain skill resolves exactly
 * that run even where another shares its first eight characters, and it asks
 * the label's own question in the label's own words (WP D.4). */
function explainAction(kpiLabel: string, runId: string, moved: number | null): BriefAction | null {
  const verb = moved === null || moved === 0 ? "change" : moved < 0 ? "drop" : "rise";
  const label = `Why did ${kpiLabel} ${verb}?`;
  const message = `Why did ${kpiLabel} ${verb} in run ${runId}?`;
  if (explainSkill.recognize({ utterance: message, history: [] }) == null) return null;
  return { id: "explain", label, kind: "send", message };
}

function reportAction(enabledAgents: string[], runs: Array<{ id: string }>): BriefAction | null {
  // Offered only where the Report Builder can take it (owner decision 2).
  if (!enabledAgents.includes("report-builder") || runs.length === 0) return null;
  return {
    id: "report",
    label: "Create decision report",
    kind: "send",
    message: `Create a decision report of this study (runs ${runs.map((r) => r.id).join(", ")})`,
  };
}

function personaOf(personaId: string | null | undefined): DecisionBriefData["persona"] {
  if (!personaId) return null;
  const a = resolveAgent(personaId);
  return { id: a.id, name: a.name };
}

/** The question with a replication count stated (an earlier one replaced). */
export function withReplications(question: string, n: number): string {
  const bare = question.replace(/[,\s]*\b(?:with|at|using)\s+\d{1,3}\s*(?:replications?|reps?)\b/gi, "").replace(/\s*[?.!]+\s*$/, "");
  return `${bare} with ${n} replications`;
}

/** The words that make a re-ask re-run the arms that failed. Deliberately no
 * disruption word in them: the re-ask must parse to the same disruption. */
export const RETRY_SUFFIX = " — run the missing arms again";
export const RETRY_WORDS = /\b(?:re-?run|retry|run\s+(?:\w+\s+){0,4}again)\b/i;

export function buildStudyBrief(f: StudyFacts): DecisionBriefData {
  const { headline, reason } = outcomeWording(f);
  const ranked = rankStrategies(f);
  const arms: BriefArm[] = [];
  if (f.baseline) {
    arms.push({
      label: f.baseline.label, role: "baseline", state: f.baseline.state,
      value: f.baseline.state === "done" ? figure(f.baseline.mean, f.baseline.runId) : null,
      delta: null, stated_cost: null,
      verdict: f.baseline.state === "failed" ? "failed" : "baseline",
      verdict_text: VERDICT_TEXT[f.baseline.state === "failed" ? "failed" : "baseline"],
      meets_target: null, recommended: false,
    });
  }
  const refDone = f.reference.state === "done";
  arms.push({
    label: f.reference.label, role: "reference", state: f.reference.state,
    value: refDone ? figure(f.reference.mean, f.reference.runId) : null,
    delta: refDone && f.impact ? impactInterval(f.impact) : null,
    stated_cost: null,
    verdict: refDone ? "reference" : "failed",
    verdict_text: VERDICT_TEXT[refDone ? "reference" : "failed"],
    meets_target: f.target && refDone && f.reference.mean !== null
      ? (f.target.op === ">=" ? f.reference.mean >= f.target.value : f.reference.mean <= f.target.value)
      : null,
    recommended: false,
  });
  for (const { arm, verdict } of ranked) {
    arms.push({
      label: arm.label, role: "strategy", state: arm.state,
      value: arm.state === "done" ? figure(arm.mean, arm.runId) : null,
      delta: verdict.delta
        ? { text: intervalText(verdict.delta), mean: verdict.delta.mean, ci: verdict.delta.ci, n: verdict.delta.n, paired: true, basis: PAIRED_BASIS }
        : null,
      stated_cost: arm.cost === null ? null : figure(arm.cost, null),
      verdict: verdict.verdict,
      verdict_text: VERDICT_TEXT[verdict.verdict],
      meets_target: f.target ? verdict.meetsTarget : null,
      recommended: f.rule.recommended.includes(arm.label),
    });
  }

  const figures: DecisionBriefData["figures"] = [];
  if (f.baseline?.state === "done") figures.push({ label: "Baseline", ...figure(f.baseline.mean, f.baseline.runId) });
  if (refDone) figures.push({ label: "With the disruption", ...figure(f.reference.mean, f.reference.runId) });
  const picked = f.rule.outcome === "recommend" ? f.strategies.find((s) => s.label === f.rule.recommended[0]) : undefined;
  if (picked) figures.push({ label: `With ${picked.label}`, ...figure(picked.mean, picked.runId) });

  const runs = [f.baseline, f.reference, ...f.strategies]
    .filter((a): a is ArmFact => !!a && !!a.runId)
    .map((a) => ({ id: String(a.runId), label: a.state === "failed" ? `${a.label} — failed` : a.label }));
  const finished = [f.baseline, f.reference, ...f.strategies].filter((a): a is ArmFact => !!a && a.state === "done" && !!a.runId);

  const next: BriefAction[] = [];
  const open = picked?.runId ?? (refDone ? f.reference.runId : finished[0]?.runId) ?? null;
  if (open) next.push({ id: "lab", label: "Open in Simulation Lab", kind: "link", href: `/simulation-lab?run=${open}`, primary: true });
  // Section 31: a study that ran the planning agents links to where their
  // weekly decisions are shown.
  if (f.strategies.some((x) => x.label === PLANNING_AGENTS_LABEL)) {
    next.push({ id: "tower", label: "Open the Control Tower", kind: "link", href: "/control-tower?case=prepare-react" });
  }
  if (f.rule.outcome === "incomplete") {
    next.push({ id: "retry", label: "Run the missing arms again", kind: "send", message: `${f.question.replace(/\s*[?.!]+\s*$/, "")}${RETRY_SUFFIX}` });
  } else {
    const report = reportAction(f.enabledAgents, finished.map((a) => ({ id: String(a.runId) })));
    if (report) next.push(report);
  }
  // A re-run is offered only when the count it asks for would resolve it.
  if (f.rule.outcome === "none_resolved" && f.resolve && f.resolve.need <= REPLICATIONS_MAX) {
    const n = resolveReplications(f.resolve.need).ask;
    next.push({ id: "resolve", label: `Re-run with ${n} replications`, kind: "send", message: withReplications(f.question, n) });
  }
  if (refDone && f.reference.runId) {
    const why = explainAction(f.kpi.label, f.reference.runId, f.impact ? f.impact.mean : null);
    if (why) next.push(why);
  }

  return {
    version: DECISION_BRIEF_VERSION,
    skill: f.skill,
    persona: personaOf(f.personaId),
    trust: {
      mode: f.trust.mode,
      text: f.trust.text,
      model_name: f.trust.modelName,
      replications: f.trust.replications,
      deviations: f.trust.deviations,
    },
    question: {
      disruption: f.what,
      kpi: { key: f.kpi.key, label: f.kpi.label, lower_is_better: f.kpi.lowerIsBetter },
      target: f.target ? { text: f.target.text, raw: f.target.value, op: f.target.op } : null,
    },
    outcome: f.rule.outcome,
    headline,
    reason,
    rule: ruleText(f.kpi, f.target),
    interpretation: null,
    figures,
    arms,
    next_steps: next,
    method: f.method,
    method_summary: `${runs.length} ${runs.length === 1 ? "run" : "runs"} · ${f.method.length} steps`,
    assumptions: f.assumptions,
    details: f.details,
    runs,
  };
}

// ── a what-if hit: the impact alone ─────────────────────────────────────────

export interface WhatIfBriefOptions {
  skill: string;
  utterance: string;
  personaId?: string | null;
  enabledAgents: string[];
  /** The KPI table the reply's own table part carried (moves to details). */
  table?: { columns: string[]; rows: string[][] } | null;
  /** Limits the caller adds ("no strategy is defined"). */
  assumptions?: string[];
  /** Offer the response comparison as a next step (false when the caller
   * already knows there is no strategy to compare). */
  offerDecision?: boolean;
}

type WhatIfHit = Extract<WhatIfOutcome, { kind: "hit" }>;

/** The KPI row of a hit that an answer about `utterance` leads with. */
export function whatIfKpi(hit: WhatIfHit, asked: KpiHit | null, personaId?: string | null): { choice: KpiChoice; row: WhatIfKpiRow } | null {
  const choice = chooseKpi({ asked, personaId, carried: hit.kpis.map((k) => k.kpi) });
  const row = choice ? hit.kpis.find((k) => k.kpi === choice.key) : undefined;
  return choice && row ? { choice, row } : null;
}

/** One sentence on a KPI row of a hit - the reply's own lead, for the KPI the
 * question asked about when that is not the run's first one. */
export function whatIfKpiSentence(label: string, row: WhatIfKpiRow, hit: { originalWeeks?: string } = {}): string {
  const against = row.baseline !== null
    ? ` against ${fmt(row.baseline)} ${baselineWords(hit)}` +
      (row.delta ? ` (${intervalText(row.delta)}, paired over ${row.delta.n} replications)` : ` (${signed(row.value - row.baseline)}, descriptive)`)
    : "";
  return `On ${label}: ${fmt(row.value)}${against}.`;
}

export function buildWhatIfBrief(hit: WhatIfHit, asked: KpiHit | null, o: WhatIfBriefOptions): DecisionBriefData | null {
  const lead = whatIfKpi(hit, asked, o.personaId);
  if (!lead) return null;
  const { choice, row } = lead;
  const model = /^follows Validated Model "(.+)"$/.exec(hit.followLabel ?? "");
  const mode: "model" | "exploratory" = model ? "model" : "exploratory";
  const trustText = hit.followLabel ?? "EXPLORATORY — not a validated result";
  const impact: ImpactFact | null = row.baseline === null
    ? null
    : row.delta
    ? { mean: row.delta.mean, ci: row.delta.ci, n: row.delta.n, paired: true, why: "" }
    : { mean: row.value - row.baseline, ci: 0, n: hit.reps, paired: false, why: "the two runs are not paired" };
  const what = describeEvents(hit.events);
  // The run a "two weeks earlier" question moved, or a run with no disruption.
  const baseLabel = hit.originalWeeks ? `Original run (${hit.originalWeeks})` : "Baseline (no disruption)";

  const arms: BriefArm[] = [];
  if (row.baseline !== null) {
    arms.push({
      label: baseLabel, role: "baseline", state: "done", value: figure(row.baseline, hit.baselineRunId),
      delta: null, stated_cost: null, verdict: "baseline", verdict_text: VERDICT_TEXT.baseline, meets_target: null, recommended: false,
    });
  }
  arms.push({
    label: "With the disruption", role: "reference", state: "done", value: figure(row.value, hit.runId),
    delta: impact ? impactInterval(impact) : null, stated_cost: null,
    verdict: "reference", verdict_text: VERDICT_TEXT.reference, meets_target: null, recommended: false,
  });
  const figures: DecisionBriefData["figures"] = [];
  if (row.baseline !== null) figures.push({ label: hit.originalWeeks ? "Original run" : "Baseline", ...figure(row.baseline, hit.baselineRunId) });
  figures.push({ label: "With the disruption", ...figure(row.value, hit.runId) });

  const runs = [
    ...(hit.baselineRunId ? [{ id: hit.baselineRunId, label: baseLabel }] : []),
    { id: hit.runId, label: "With the disruption" },
  ];
  const next: BriefAction[] = [
    { id: "lab", label: "Open in Simulation Lab", kind: "link", href: `/simulation-lab?run=${hit.runId}`, primary: true },
  ];
  if (o.offerDecision !== false) {
    next.push({ id: "decide", label: "Compare response strategies", kind: "send", message: "What should we do?" });
  }
  const report = reportAction(o.enabledAgents, runs);
  if (report) next.push(report);
  const why = explainAction(choice.label, hit.runId, impact ? impact.mean : null);
  if (why) next.push(why);

  const method: BriefStep[] = [
    { id: "understand", label: "Understood the question", detail: `${what} · KPI: ${choice.label}`, status: "done" },
    // The exploratory label is the trust line's to state; this step says why (WP D.4: once).
    { id: "model", label: mode === "model" ? "Validated Model found" : "No Validated Model followed", detail: mode === "model" ? trustText : hit.modeWhy ?? null, status: "done" },
    { id: "cache", label: "Finished run reused", detail: `run ${hit.runId.slice(0, 8)}, ${hit.reps} replications — nothing was run`, status: "done" },
    row.baseline !== null
      ? { id: "compare", label: `Compared on ${choice.label} against the ${hit.originalWeeks ? "original run" : "baseline"}`, detail: impact?.paired ? `paired 95% interval over ${impact.n} replications` : "descriptive — the two runs are not paired", status: "done" }
      : { id: "compare", label: "No baseline to compare against", detail: null, status: "skipped" },
  ];
  const assumptions = [
    ...hit.defaults.map((d) => `Assumed ${d}.`),
    // Exploratory: the reason, not the label again - the trust line states it (WP D.4).
    ...(mode !== "model" && hit.modeWhy ? [exploratoryWhy(hit.modeWhy)] : hit.modeNote ? [hit.modeNote] : []),
    ...choice.notes,
    ...(row.baseline === null ? ["No baseline run exists, so the impact against no disruption is not stated."] : []),
    ...(impact && !impact.paired ? ["The difference is descriptive, not paired: the two runs do not share their random numbers."] : []),
    hit.originalWeeks
      ? "Only the timing of the disruption was changed; the response is the original run's."
      : "No response strategy was compared: this is the impact of the disruption alone.",
    ...(o.assumptions ?? []),
  ];
  return {
    version: DECISION_BRIEF_VERSION,
    skill: o.skill,
    persona: personaOf(o.personaId),
    trust: { mode, text: trustText, model_name: model ? model[1] : null, replications: hit.reps, deviations: [] },
    question: {
      disruption: what,
      kpi: { key: choice.key, label: choice.label, lower_is_better: choice.lowerIsBetter },
      target: null,
    },
    outcome: "impact_only",
    headline: `With the disruption, ${choice.label} is ${fmt(row.value)}`,
    reason: row.baseline === null
      ? "No baseline run exists to compare against yet, so the impact is not stated."
      : impact?.paired
      ? `Against ${fmt(row.baseline)} ${baselineWords(hit)}: ${intervalText(impact)} (paired over ${impact.n} replications, 95%).`
      : `Against ${fmt(row.baseline)} ${baselineWords(hit)}: ${signed(row.value - row.baseline)}, a descriptive difference — the two runs are not paired.`,
    rule: "",
    interpretation: null,
    figures,
    arms,
    next_steps: next,
    method,
    method_summary: `${runs.length} ${runs.length === 1 ? "run" : "runs"} · ${method.length} steps`,
    assumptions,
    details: o.table ? [{ title: "Every headline KPI of the run", columns: o.table.columns, rows: o.table.rows }] : [],
    runs,
  };
}

// ── the gate ────────────────────────────────────────────────────────────────

/** The brief as a message part, or null when it breaks one of its own
 * invariants (`briefViolations`): a malformed brief is logged and dropped,
 * and the reply text - complete on its own - ships without it. */
export function briefPart(brief: DecisionBriefData | null, tag: string): { kind: "brief"; data: DecisionBriefData } | null {
  if (!brief) return null;
  const broken = briefViolations(brief);
  if (broken.length > 0) {
    console.warn(`[brief:${tag}] dropped — ${broken.join("; ")}`);
    return null;
  }
  return { kind: "brief", data: brief };
}
