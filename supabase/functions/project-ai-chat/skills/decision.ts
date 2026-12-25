// The decision procedure (ai-agents.md section 30.2) - ONE comparison code
// path for the decide skill and the mitigation skill (section 30.3-1).
//
//   1 UNDERSTAND  the disruption, the KPI asked about, the goal
//   2 MODEL       section 27 unchanged (prepareWhatIf): follow the Validated
//                 Model; no model or a drifted one stops and asks
//   3 CACHE       every arm looked up by content; a finished arm is not run again
//   4 ONE CARD    only the arms that still need a run; one approval
//   5 RUN         (agent-apply; the plan brings the answer back)
//   6 COMPARE     impact = no response against the baseline; each strategy
//                 against no response; paired 95% intervals on the asked KPI
//   7 RECOMMEND   decisionRule.ts, and nothing else, names a strategy
//   8 NEXT STEP   offered on the brief (skills/brief.ts)
//
// Every step is code. No model call is made here: the answer, its ranking
// and its recommendation come from finished runs and the stated rule, and an
// unresolved difference is said to be unresolved (section 30.9). The reply
// text is complete on its own; the brief part carries the same sentences and
// the same formatted numbers for the surfaces that render it.

import type { ToolContext } from "../tools.ts";
import { personaLens } from "../agents.ts";
import { COMPARISON_ARMS_MAX, EXPERIMENT_AGENT_ID, experimentTypesEnabled, REPLICATIONS_MAX } from "../experimentTools.ts";
import { AGENT_TURNS } from "../agentTurn.ts";
import { parseRunChoice } from "../modelContext.ts";
import { provenanceLine, type Provenance } from "../networkTools.ts";
import {
  describeEvents,
  exploratoryWhy,
  modelBaselineRunId,
  parseWhatIf,
  prepareWhatIf,
  runWhatIfLoop,
  whatIfReply,
  type PreparedWhatIf,
  type ScenarioRow,
  type WhatIfAsk,
  type WhatIfRun,
} from "../whatIf.ts";
import type { BriefStep, BriefTable } from "../../_shared/decisionBrief.ts";
import {
  callTool,
  dbOf,
  fmt,
  loadRepKpis,
  loadRun,
  mean,
  orderKpis,
  pairedDelta,
  pairingOf,
  scalarKpis,
  signed,
  type RunRow,
  type Skill,
  type SkillInput,
  type SkillOptions,
  type SkillResult,
} from "./common.ts";
import {
  briefPart,
  buildStudyBrief,
  buildWhatIfBrief,
  chooseKpi,
  impactSentence,
  intervalText,
  outcomeWording,
  RETRY_SUFFIX,
  RETRY_WORDS,
  resolveReplications,
  ruleText,
  whatIfKpi,
  whatIfKpiSentence,
  type ArmFact,
  type ImpactFact,
  type KpiChoice,
  type StudyFacts,
} from "./brief.ts";
import { names } from "./agents.ts";
import { shortOfBrief, shortOfCard, shortOfNoModel } from "./short.ts";
import { decideRecommendation, type RuleResult } from "./decisionRule.ts";
import { replicationsToResolve } from "./evidence.ts";
import { draftSingleArm, draftStudy, locateArms, progressLine, studyHorizonDays, studyTable, type ArmResult, type ArmState, type StudyArm, waitingCardReply } from "./study.ts";
import { disruptionSubject } from "./disruptionSubject.ts";
import { criticalWhatIfSkill } from "./stress.ts";
import { orderQuestion } from "./order.ts";
import { AGENTS_WORDS, PLANNING_AGENTS_LABEL, planningAgentsEntry, savedAgentSettings, statedMoney } from "../../_shared/planningAgents.ts";
import { DECISION_WORDS, kpiByKey, kpiHeading, MITIGATION_WORDS, parseGoal, parseKpi, RESPONSE_COMPARE, targetText, unreadTarget, type KpiHit } from "./vocabulary.ts";

export const REFERENCE_LABEL = "No recovery";
export const BASELINE_LABEL = "Baseline (no disruption)";
export const COSTS_SENTENCE = "Costs are the playbooks' stated cost caps, not simulated costs.";
const NO_STRATEGY =
  "This project defines no recovery strategy, so there is nothing to compare: add a recovery playbook in the Simulation Lab " +
  "(Recovery playbooks), then ask again and I will compare them.";

export interface DecisionSubject {
  ask: WhatIfAsk;
  from: "message" | "history";
  text: string;
}

export interface DecisionRequest {
  skill: "decide" | "mitigation";
  subject: DecisionSubject;
  /** decide measures the impact, so a baseline that no finished run supplies
   * joins the card; mitigation - the narrower ask - states the impact only
   * when a baseline run already exists and never spends a run on it. */
  baselineArm: boolean;
  /** How the subject was resolved, when it was not written in the question
   * ("my most critical supplier"); it leads the reply. */
  preface?: string;
}

/** Two runs pair replication by replication when they share a seed and a
 * policy version: replication i draws the same random numbers in both, so a
 * run with MORE replications still pairs over the ones the other carries -
 * the strategies' deltas already pair that way (decision-DEC-4). Demoting
 * the impact to "descriptive" there hid a like-for-like comparison. */
function sharedPairing(a: RunRow, b: RunRow): { paired: boolean; why: string } {
  const p = pairingOf(a, b);
  if (p.paired) return p;
  return a.seed !== null && a.seed === b.seed && a.policy_version_id === b.policy_version_id ? { paired: true, why: "" } : p;
}

interface PlaybookRow {
  id: string;
  name: string;
  config: Record<string, unknown>;
  /** The arm label: the name, unique across the study (guardrails-F3). */
  label: string;
}

async function loadPlaybooks(ctx: ToolContext): Promise<PlaybookRow[]> {
  try {
    const { data } = await dbOf(ctx).from("recovery_playbooks").select("id,name,config,is_system,project_id")
      .or(`project_id.eq.${ctx.projectId},is_system.eq.true`).limit(100);
    const rows = ((data ?? []) as Array<Record<string, unknown>>)
      .map((r) => ({
        id: String(r.id), name: String(r.name ?? ""), config: (r.config ?? {}) as Record<string, unknown>,
        system: r.is_system === true,
      }))
      // A playbook with no configured response is the no-recovery reference
      // the study already runs ("Baseline (no recovery)").
      .filter((p) => p.name && Object.keys(p.config).length > 0 && !/no recovery|^baseline/i.test(p.name))
      // One order, so the card and its resume label the same rows alike.
      .sort((a, b) => Number(a.system) - Number(b.system) || a.id.localeCompare(b.id));
    // guardrails-F3: nothing stops a project saving a playbook under a
    // system playbook's name, or two under one default name, and a card
    // refuses two arms with one label - so a decision failed on naming
    // alone. The project's own row shadows the system row it is named
    // after; two project rows of one name are both strategies, told apart.
    const own = new Set(rows.filter((p) => !p.system).map((p) => p.name.trim().toLowerCase()));
    const taken = new Set<string>();
    return rows.filter((p) => !p.system || !own.has(p.name.trim().toLowerCase())).map(({ system: _s, ...p }) => {
      let label = p.name.slice(0, 60);
      for (let n = 2; taken.has(label.toLowerCase()); n++) label = `${p.name.slice(0, 54)} (${n})`;
      taken.add(label.toLowerCase());
      return { ...p, label };
    });
  } catch {
    return [];
  }
}

const num = (v: unknown): number | null => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const ownMean = (reps: Map<number, number> | undefined): number | null => {
  const xs = [...(reps?.values() ?? [])].filter((v) => Number.isFinite(v));
  return xs.length > 0 ? mean(xs) : null;
};

/** The KPI the question names: its target's, else the first one worded in
 * the message, else in the earlier message the subject came from. */
function askedKpi(input: SkillInput, subject: DecisionSubject): { kpi: KpiHit | null; goalText: string | null } {
  const texts = subject.from === "history" ? [input.utterance, subject.text] : [input.utterance];
  for (const t of texts) {
    const goal = parseGoal(t);
    if (goal?.kind === "target") return { kpi: kpiByKey(goal.kpi), goalText: goal.text };
  }
  for (const t of texts) {
    const hit = parseKpi(t);
    if (hit) return { kpi: hit, goalText: null };
  }
  return { kpi: null, goalText: null };
}

function statedTarget(input: SkillInput, subject: DecisionSubject) {
  const texts = subject.from === "history" ? [input.utterance, subject.text] : [input.utterance];
  for (const t of texts) {
    const goal = parseGoal(t);
    if (goal?.kind === "target") return goal;
  }
  return null;
}

/** A hit of the what-if loop as skill parts: the brief (impact only), or the
 * loop's own parts when a brief cannot be made. */
export function whatIfHitAnswer(
  wi: WhatIfRun,
  args: { skill: string; utterance: string; personaId?: string | null; enabledAgents: string[]; assumptions?: string[]; offerDecision?: boolean },
): { parts: Array<{ kind: string; data: unknown }>; extra: string } {
  if (wi.outcome.kind !== "hit") {
    const short = wi.outcome.kind === "proposed" ? shortOfCard(1, wi.outcome.defaults) : wi.outcome.kind === "no_model" ? shortOfNoModel() : [];
    return { parts: [...wi.parts, ...short], extra: "" };
  }
  const asked = parseKpi(args.utterance);
  const table = wi.parts.find((p) => p.kind === "table")?.data as { columns: string[]; rows: string[][] } | undefined;
  const part = briefPart(
    buildWhatIfBrief(wi.outcome, asked, {
      skill: args.skill, utterance: args.utterance, personaId: args.personaId, enabledAgents: args.enabledAgents,
      table: table ?? null, assumptions: args.assumptions, offerDecision: args.offerDecision,
    }),
    args.skill,
  );
  // The reply's own lead is the run's first KPI. When the answer is about
  // another one, the prose says that figure too - the brief replaces the
  // prose on screen and must not hold a number the prose lacks.
  const lead = whatIfKpi(wi.outcome, asked, args.personaId);
  const extra = lead && lead.choice.key !== wi.outcome.kpis[0]?.kpi
    ? ` ${whatIfKpiSentence(lead.choice.label, lead.row, wi.outcome)}${lead.choice.notes.length ? ` ${lead.choice.notes.join(" ")}` : ""}`
    : "";
  return { parts: part ? [part, ...shortOfBrief(part.data)] : wi.parts, extra };
}

/** Does a scenario of this project have the planning agents switched on? */
async function projectPlansWithAgents(ctx: ToolContext): Promise<boolean> {
  const { data } = await dbOf(ctx).from("scenarios").select("id,recovery_overrides,created_at").eq("project_id", ctx.projectId);
  return savedAgentSettings((data ?? []) as Array<{ recovery_overrides?: Record<string, unknown> }>) !== null;
}

/** DF-21: no strategy is defined - the impact alone, by the what-if path
 * for the same ask (its section 27 guardrails included), and where to add one. */
async function impactOnly(ctx: ToolContext, req: DecisionRequest, input: SkillInput, opts: SkillOptions, lead: string): Promise<SkillResult> {
  const wi = await runWhatIfLoop(ctx, req.subject.ask, { canDraft: opts.canDraft, draftBlockedReason: opts.draftBlockedReason });
  const answer = whatIfHitAnswer(wi, {
    skill: req.skill, utterance: input.utterance, personaId: opts.personaId, enabledAgents: opts.enabledAgents,
    assumptions: [NO_STRATEGY], offerDecision: false,
  });
  return {
    reply: `${lead}${whatIfReply(wi.outcome)}${answer.extra} ${NO_STRATEGY}`,
    parts: answer.parts,
    calls: wi.calls,
    proposal: wi.outcome.kind === "proposed" ? wi.outcome.proposal : null,
    interpretation: null,
    outcome: wi.outcome.kind,
    ...(req.subject.from === "history" ? { subjectText: req.subject.text } : {}),
  };
}

interface Loaded {
  run: RunRow;
  kpis: Map<string, number>;
  reps: Map<string, Map<number, number>>;
}

export async function runDecision(
  ctx: ToolContext,
  req: DecisionRequest,
  input: SkillInput,
  opts: SkillOptions,
): Promise<SkillResult> {
  const calls: SkillResult["calls"] = [];
  const db = dbOf(ctx);
  const lead = req.preface ? `${req.preface}\n\n` : "";
  const study = req.skill === "decide" ? "decision" : "mitigation";

  const playbooks = await loadPlaybooks(ctx);
  // Section 31: the planning agents are a response too, when the question (or
  // the earlier message its subject came from) asks for them. From the words
  // alone, so the card and its resume choose the same arms.
  const agentsText = [input.utterance, ...(req.subject.from === "history" ? [req.subject.text] : [])].find((t) => AGENTS_WORDS.test(t)) ?? null;
  // Section 37: a project that already plans with the agents and defines no
  // playbook has one response to compare, so a plain "what should we do?"
  // compares it. A project with neither still gets the impact alone.
  const withAgents = agentsText !== null || (playbooks.length === 0 && await projectPlansWithAgents(ctx));
  if (playbooks.length === 0 && !withAgents) return await impactOnly(ctx, req, input, opts, lead);

  // ── 2 MODEL: the section 27 guardrails, unchanged.
  const p = await prepareWhatIf(ctx, req.subject.ask, parseRunChoice(input.utterance));
  if (!p.ok) return { reply: `${lead}${whatIfReply(p.outcome)}`, parts: p.outcome.kind === "no_model" ? shortOfNoModel() : [], calls, outcome: p.outcome.kind };
  const prep = p.prep;
  const what = describeEvents(prep.events);
  const shortWhat = what.replace(/ \(\d+ wk\)/g, "");
  const followLabel = prep.mode === "model" ? `follows Validated Model "${prep.model.name}"` : "EXPLORATORY — not a validated result";
  // The exploratory label is stated ONCE, with its reason; the prepared
  // note repeats the label, so it is not appended after it (K2).
  const how = prep.mode === "model"
    ? ` Every arm ${followLabel}.${prep.modeNote ? ` ${prep.modeNote}` : ""}`
    : prep.modeWhy
    ? ` ${followLabel} (${prep.modeWhy}).`
    : ` ${followLabel}. ${prep.modeNote ?? ""}`.trimEnd();
  const assumed = how + (prep.defaults.length ? ` I assumed ${prep.defaults.join(", ")}.` : "");

  // ── 1 UNDERSTAND: the KPI and the goal, from the user's own words.
  const asked = askedKpi(input, req.subject);
  const goal = statedTarget(input, req.subject);
  const unread = unreadTarget(input.utterance);

  // ── 3 CACHE: the baseline first - the model's own, when one is usable.
  const baselineArm: StudyArm = { label: BASELINE_LABEL, disruption_schedule: [], recovery_overrides: {} };
  let baseState: ArmState = (await locateArms(ctx, calls, prep, [baselineArm]))[0];
  if (baseState.state !== "done" && prep.mode === "model") {
    const id = await modelBaselineRunId(db, prep);
    if (id) baseState = { state: "done", runId: id, scenario: (prep.model.evidenceScenario ?? { id: "" }) as ScenarioRow };
  }
  const withBaseline = baseState.state === "done" || req.baselineArm;

  // The strategies: the user's own choice of playbooks, else the
  // fastest-recovering ones - as many as one card can hold beside the
  // reference (and the baseline's slot, see below). No silent cap.
  const lower = input.utterance.toLowerCase();
  const named = playbooks.filter((pb) => lower.includes(pb.name.toLowerCase()));
  const pool = named.length > 0 ? named : [...playbooks].sort((a, b) =>
    (num(a.config.recovery_target_days) ?? Infinity) - (num(b.config.recovery_target_days) ?? Infinity)
  );
  // The baseline's slot is reserved whenever this skill would put the
  // baseline on a card (decide), whether or not it still needs a run. Keyed on
  // "still needs a run", the count changed between the card and its resume -
  // the card's own baseline run is done by then - so the resume took one more
  // playbook than the card ran, found it missing and refused to answer the
  // approved runs (decision-DEC-3). The same question must pick the same
  // strategies at both ends.
  const agents = withAgents ? planningAgentsEntry(savedAgentSettings(prep.scenarios), agentsText ? statedMoney(agentsText) : null) : null;
  const room = COMPARISON_ARMS_MAX - 1 - (req.baselineArm ? 1 : 0) - (agents ? 1 : 0);
  const chosen = pool.slice(0, room);
  const leftOut = pool.slice(room).map((pb) => pb.label);
  const capNote = leftOut.length > 0
    ? `A card holds at most ${COMPARISON_ARMS_MAX} arms, so I compared ${chosen.map((pb) => pb.label).join(", ")} and left out ${leftOut.join(", ")} — name the playbooks you want to compare them instead.`
    : "";

  const reference: StudyArm = { label: REFERENCE_LABEL, disruption_schedule: prep.schedule, recovery_overrides: {} };
  const strategies: StudyArm[] = [
    // First, so the cap on a card never drops the arm that was asked for.
    ...(agents ? [{ label: PLANNING_AGENTS_LABEL, disruption_schedule: prep.schedule, recovery_overrides: agents.overrides, stated_cost: agents.budget }] : []),
    ...chosen.filter((pb) => pb.label.toLowerCase() !== PLANNING_AGENTS_LABEL.toLowerCase()).map((pb) => ({
      label: pb.label,
      disruption_schedule: prep.schedule,
      recovery_overrides: pb.config,
      recovery_playbook_id: pb.id,
      stated_cost: num(pb.config.cost_cap),
    })),
  ];
  const playbookCount = strategies.length - (agents ? 1 : 0);
  const responsesWord = agents
    ? (playbookCount > 0 ? `the planning agents and ${playbookCount} recovery ${playbookCount === 1 ? "playbook" : "playbooks"}` : "the planning agents")
    : `${strategies.length} recovery ${strategies.length === 1 ? "playbook" : "playbooks"}`;
  const arms: StudyArm[] = [...(withBaseline ? [baselineArm] : []), reference, ...strategies];
  const states: ArmState[] = [...(withBaseline ? [baseState] : []), ...(await locateArms(ctx, calls, prep, [reference, ...strategies]))];
  const at = { baseline: withBaseline ? 0 : -1, reference: withBaseline ? 1 : 0, firstStrategy: withBaseline ? 2 : 1 };

  // ── a study in flight: the progress line, and what the plan waits on.
  if (states.some((s) => s.state === "pending")) {
    return {
      reply: `${lead}The ${study} study for ${what} is running. ${progressLine(arms, states)}`,
      parts: [], calls, outcome: "in_progress",
      pendingRunIds: states.flatMap((s) => (s.state === "pending" ? [s.runId] : [])),
    };
  }

  // ── 4 ONE CARD: only what still needs a run. A failed arm is re-run only
  // when the card is being filed anyway, or the user asks for it.
  const open = states.flatMap((s, i) => (s.state === "missing" || s.state === "stale" ? [i] : []));
  const failed = states.flatMap((s, i) => (s.state === "failed" ? [i] : []));
  const toRun = open.length > 0 || RETRY_WORDS.test(input.utterance) ? [...open, ...failed].sort((a, b) => a - b) : [];
  if (toRun.length > 0) {
    const reused = arms.filter((_, i) => states[i].state === "done").map((a) => a.label);
    const cardArms = toRun.map((i) => arms[i]);
    const comparisonOn = experimentTypesEnabled().includes("comparison");
    if (!opts.canDraft || (cardArms.length > 1 && !comparisonOn)) {
      const why = !opts.canDraft
        ? (opts.draftBlockedReason ?? "drafting isn't available here")
        : "comparison experiments are not enabled in this deployment";
      const labSteps = `In the Simulation Lab you can run it as a design of experiments with the "Recovery playbook" factor: ` +
        `${cardArms.map((a) => a.label).join(", ")}, ${prep.replications} replications each.` +
        (reused.length ? ` Already finished: ${reused.join(", ")}.` : "");
      return {
        reply: `${lead}No study has compared mitigations for ${what} yet, and I couldn't draft one (${why}). ${labSteps}${assumed}`,
        parts: [], calls, outcome: "not_proposed", labSteps,
      };
    }
    const title = `${req.skill === "decide" ? "Decision" : "Mitigation"} study: ${shortWhat}`;
    const name = `${req.skill === "decide" ? "Decision" : "Mitigation"}: ${shortWhat}`;
    const horizonDays = studyHorizonDays(prep, arms.map((a) => a.disruption_schedule));
    const { proposal, refusal } = cardArms.length === 1
      ? await draftSingleArm(ctx, calls, prep, { name, horizonDays, arm: cardArms[0], title })
      : await draftStudy(ctx, calls, prep, { name, horizonDays, arms: cardArms, title });
    if (!proposal) {
      return { reply: `${lead}I couldn't draft the ${study} study: ${refusal}`, parts: [], calls, outcome: "refused" };
    }
    // The card the user has not approved yet: say so, and do not post it again.
    if (proposal.duplicate) {
      return { reply: `${lead}${waitingCardReply(cardArms.length === 1 ? "run" : "study", what)}`, parts: [], calls, proposal, outcome: "proposed" };
    }
    const nameOf = await names(db, ctx.projectId);
    const disrupted = [...new Set(prep.events.filter((e) => e.target.startsWith("supplier:")).map((e) => nameOf(e.target.slice(9))))];
    const planned = asked.kpi?.label ?? kpiByKey(personaLens(opts.personaId).kpi)?.label ?? "the headline KPI";
    const n = cardArms.length;
    const promise = [
      withBaseline ? "state the impact against the baseline" : "",
      `rank the strategies with paired 95% intervals on ${planned}`,
      // "Cheapest" only when a strategy states a cost (section 30.3-2 row 9).
      `recommend ${strategies.some((a) => a.stated_cost != null) ? "the cheapest that measurably helps" : "the one that measurably helps most (no playbook states a cost)"}${goal ? ` and meets the target (${targetText(goal)})` : ""}`,
    ].filter(Boolean);
    // Section 30.5 P-7: the card is the Experiment Designer's (proposals.agent_id),
    // so the reply names who drafted it and why, once.
    const drafter = AGENT_TURNS[EXPERIMENT_AGENT_ID]?.name ?? "Experiment Designer";
    return {
      reply: `${lead}The ${drafter} drafted ONE ${n === 1 ? "run" : "study"} card for ${what}, because a run is filed only as a card you approve: ` +
        `${cardArms.map((a) => a.label).join(", ")} — ` +
        `${n} ${n === 1 ? "run" : "runs"} × ${prep.replications} replications on the same random numbers.` +
        (reused.length ? ` Already finished and reused, not run again: ${reused.join(", ")}.` : "") +
        ` Nothing runs until you approve it; once ${n === 1 ? "the run finishes" : "the runs finish"} I'll ${promise.slice(0, -1).join(", ")}${promise.length > 1 ? " and " : ""}${promise[promise.length - 1]}.` +
        (capNote ? ` ${capNote}` : "") + (unread ? ` ${unread}` : "") + assumed,
      parts: [{ kind: "proposal", data: proposal }, ...shortOfCard(cardArms.length, prep.defaults, disrupted)],
      calls,
      proposal,
      outcome: "proposed",
      planLabels: {
        check: `Look for a finished run of each arm — ${reused.length} of ${arms.length} found`.slice(0, 120),
        run: `Run ${n} ${n === 1 ? "arm" : "arms"} ${prep.mode === "model" ? `on Validated Model "${prep.model.name}"` : "as exploratory"}`.slice(0, 90) +
          " — once you approve",
        answer: "Compare the strategies and recommend",
      },
      ...(req.subject.from === "history" ? { subjectText: req.subject.text } : {}),
    };
  }

  // ── 6 COMPARE: every arm is terminal - read what finished.
  const loaded: Array<Loaded | null> = [];
  for (const st of states) {
    if (st.state !== "done") {
      loaded.push(null);
      continue;
    }
    const run = await loadRun(db, ctx.projectId, st.runId);
    loaded.push(run ? { run, kpis: scalarKpis(run), reps: await loadRepKpis(db, run.id) } : null);
  }
  const carried = loaded.flatMap((l) => (l ? [...l.kpis.keys(), ...l.reps.keys()] : []));
  const kpi: KpiChoice | null = chooseKpi({ asked: asked.kpi, personaId: opts.personaId, carried });
  if (!kpi) {
    return {
      reply: `${lead}The ${study} study for ${what} has no finished run that carries a KPI, so there is nothing to compare yet. Ask again and I will set it up.`,
      parts: [], calls, outcome: "no_kpis",
    };
  }
  // A target binds only the KPI it was stated on; on another KPI it is said
  // to be unused, never applied to a different measure.
  // Printed in the unit the figures use (K5); the user's own wording is kept
  // in the assumptions when it differs.
  const target = goal && kpi.source === "asked" ? { text: targetText(goal), value: goal.value, op: goal.op } : null;
  const targetNote = goal && !target ? `The target (${targetText(goal)}) could not be applied: the runs do not report that KPI.` : "";
  const targetAsStated = goal && target && target.text !== goal.text
    ? `The target as you stated it, ${goal.text}, is read as ${target.text}: the run rows store ${kpi.label} as a share between 0 and 1.`
    : "";

  const valueOf = (i: number): number | null => {
    const l = loaded[i];
    if (!l) return null;
    return ownMean(l.reps.get(kpi.key)) ?? l.kpis.get(kpi.key) ?? null;
  };
  const failedAt = (i: number): boolean => states[i].state === "failed" || loaded[i] === null;
  const ruleArm = (i: number) => ({
    label: arms[i].label,
    cost: arms[i].stated_cost ?? null,
    failed: failedAt(i),
    reps: loaded[i]?.reps.get(kpi.key) ?? new Map<number, number>(),
  });
  const strategyAt = strategies.map((_, j) => at.firstStrategy + j);
  let rule: RuleResult = decideRecommendation({
    lowerIsBetter: kpi.lowerIsBetter,
    reference: ruleArm(at.reference),
    strategies: strategyAt.map(ruleArm),
    target: target ? { op: target.op, value: target.value } : null,
  });
  // The baseline is an arm of the study too: its failure leaves the study
  // partial exactly as a strategy's does (section 30.3-2 row 1).
  if (at.baseline >= 0 && failedAt(at.baseline)) rule = { ...rule, outcome: "incomplete", recommended: [], basis: null, uncosted: [] };

  const fact = (i: number): ArmFact => {
    const st = states[i];
    return {
      label: arms[i].label,
      state: failedAt(i) ? "failed" : "done",
      runId: st.state === "done" || st.state === "failed" ? st.runId : null,
      mean: valueOf(i),
      cost: arms[i].stated_cost ?? null,
    };
  };
  const base = at.baseline >= 0 ? loaded[at.baseline] : null;
  const ref = loaded[at.reference];
  let impact: ImpactFact | null = null;
  if (base && ref) {
    const pairing = sharedPairing(ref.run, base.run);
    const a = ref.reps.get(kpi.key);
    const b = base.reps.get(kpi.key);
    const d = pairing.paired && a && b ? pairedDelta(a, b) : null;
    const refMean = valueOf(at.reference);
    const baseMean = valueOf(at.baseline);
    if (d) impact = { ...d, paired: true, why: "" };
    else if (refMean !== null && baseMean !== null) {
      impact = {
        mean: refMean - baseMean, ci: 0, n: ref.run.rep_count_done, paired: false,
        why: pairing.paired ? "fewer than two shared replications" : pairing.why,
      };
    }
  }
  // The replications the comparison USED (decision-DEC-4). Each strategy is
  // paired with the reference over the replications both carry, so a reused
  // reference run with more replications than the study ran describes ONE
  // arm, not the comparison - reported as the study's count it claimed a
  // protocol deviation that did not happen and intervals over an n they
  // were not computed on.
  const pairedNs = rule.verdicts.flatMap((v) => (v.delta ? [v.delta.n] : []));
  const reps = pairedNs.length > 0
    ? Math.min(...pairedNs)
    : Math.min(ref?.run.rep_count_done ?? prep.replications, prep.replications);
  // An arm's own figure is the mean of ITS replications; when that count is
  // not the compared one the figures do not subtract to the printed deltas,
  // so the brief says so rather than leave the reader to find it.
  const ownCounts = loaded.flatMap((l, i) =>
    l && l.run.rep_count_done !== reps ? [`${arms[i].label} over ${l.run.rep_count_done} replications`] : []
  );
  const countsNote = ownCounts.length
    ? `Each arm's figure is the mean of its own replications (${ownCounts.join(", ")}); every difference is paired over the ${reps} replications the two arms share.`
    : "";

  // none_resolved: how many replications a difference of that size would take.
  let resolve: StudyFacts["resolve"] = null;
  if (rule.outcome === "none_resolved") {
    for (const v of rule.verdicts) {
      const need = v.verdict === "not_resolved" && v.delta ? replicationsToResolve(v.delta) : null;
      if (need !== null && v.delta && (!resolve || need < resolve.need)) resolve = { label: v.label, delta: v.delta, need };
    }
  }

  // The protocol deviations a chat ask can make: the count and the length.
  const deviations: string[] = [];
  if (prep.mode === "model") {
    const stated = prep.model.protocol.replications;
    if (stated != null && stated !== reps) deviations.push(`Replications: ${reps} (the model's protocol states ${stated})`);
    const modelWeeks = prep.model.horizonDays ? Math.ceil(prep.model.horizonDays / 7) : null;
    const ranWeeks = Math.ceil(studyHorizonDays(prep, arms.map((a) => a.disruption_schedule)) / 7);
    if (modelWeeks !== null && ranWeeks !== modelWeeks) deviations.push(`Horizon: ${ranWeeks} weeks (the model's protocol states ${modelWeeks})`);
    if (stated != null && reps < stated) deviations.push("Fewer replications than the protocol: every interval here is wider than a protocol run's");
  }

  const done = states.filter((s) => s.state === "done").length;
  const failedLabels = arms.filter((_, i) => failedAt(i)).map((a) => a.label);
  const worsening = rule.verdicts.filter((v) => v.verdict === "worsens").map((v) => v.label);
  const unresolved = rule.verdicts.filter((v) => v.verdict === "not_resolved" || v.verdict === "no_pairs").map((v) => v.label);
  const uncostedNote = rule.uncosted.length
    ? `${rule.uncosted.join(", ")} also ${rule.uncosted.length === 1 ? "helps; it states" : "help; they state"} no cost, so ${rule.uncosted.length === 1 ? "it is" : "they are"} not compared on cost.`
    : "";

  const method: BriefStep[] = [
    {
      id: "understand", label: "Understood the question",
      detail: `${what} · KPI: ${kpi.label} · ${
        target
          ? `target: ${target.text}`
          : strategies.some((a) => a.stated_cost != null)
          ? "goal: the cheapest strategy that measurably helps"
          // Row 9: with no stated cost anywhere the word "cheapest" is not used.
          : "goal: the strategy with the largest measurable effect (no strategy states a cost)"
      }`,
      status: "done",
    },
    // The exploratory label is the trust line's to state; this step says why (WP D.4: once).
    { id: "model", label: prep.mode === "model" ? "Validated Model found" : "No Validated Model followed", detail: prep.mode === "model" ? followLabel : prep.modeWhy ?? null, status: "done" },
    failedLabels.length
      ? { id: "cache", label: "Finished runs read", detail: `${done} of ${arms.length} arms finished; did not finish: ${failedLabels.join(", ")}`, status: "failed" }
      : { id: "cache", label: "Finished runs reused", detail: `${done} of ${arms.length} arms — nothing was run for this answer`, status: "done" },
    {
      id: "compare", label: `Compared on ${kpi.label}`,
      detail: `${strategies.length} ${strategies.length === 1 ? "strategy" : "strategies"} against no response, paired 95% intervals over ${reps} replications`,
      status: "done",
    },
    rule.outcome === "incomplete"
      ? { id: "rule", label: "Decision rule not applied", detail: "a partial study is never ranked", status: "skipped" }
      : { id: "rule", label: "Decision rule applied", detail: rule.outcome === "recommend" ? `recommend — ${String(rule.basis).replace(/_/g, " ")}` : rule.outcome.replace(/_/g, " "), status: "done" },
  ];

  const assumptions = [
    ...prep.defaults.map((d) => `Assumed ${d}.`),
    // Exploratory: the reason, not the label again - the trust line states it (WP D.4).
    ...(prep.mode !== "model" && prep.modeWhy ? [exploratoryWhy(prep.modeWhy)] : prep.modeNote ? [prep.modeNote] : []),
    ...deviations.map((d) => `Deviation from the protocol — ${d}.`),
    COSTS_SENTENCE,
    agents
      ? `The responses compared are the planning agents${playbookCount > 0 ? " and this project's recovery playbooks" : ""}; no other response was tested.`
      : "The strategies compared are this project's recovery playbooks; no other response was tested.",
    ...(agents ? [agents.basis, "The agents' cost shown is their preparation budget, a cap, not what they spent."] : []),
    ...(capNote ? [capNote] : []),
    ...kpi.notes,
    ...(targetNote ? [targetNote] : []),
    ...(targetAsStated ? [targetAsStated] : []),
    ...(unread ? [unread] : []),
    ...(uncostedNote ? [uncostedNote] : []),
    ...(countsNote ? [countsNote] : []),
    ...(impact && !impact.paired ? [`The impact is a descriptive difference, not a paired one: ${impact.why}.`] : []),
    ...(!base && at.baseline < 0 ? ["No baseline run of this model exists, so the impact against no disruption is not stated."] : []),
  ];

  // The evidence layer: every headline KPI per arm, as the study table has
  // always shown it, and the same KPIs against the baseline.
  const results: ArmResult[] = [at.reference, ...strategyAt].flatMap((i) => {
    const l = loaded[i];
    return l ? [{ label: arms[i].label, run: l.run, kpis: l.kpis, reps: l.reps, stated_cost: arms[i].stated_cost ?? null }] : [];
  });
  const details: BriefTable[] = [];
  const table = ref ? studyTable(results) : null;
  if (table) {
    const t = table.data as { columns: string[]; rows: string[][] };
    details.push({ title: "Every headline KPI per arm (difference against no response, paired 95%)", columns: t.columns, rows: t.rows });
  }
  if (base && ref) {
    const paired = sharedPairing(ref.run, base.run).paired;
    const keys = orderKpis([...ref.kpis.keys(), ...ref.reps.keys()], 4);
    const rows = keys.map((k) => {
      const rv = ownMean(ref.reps.get(k)) ?? ref.kpis.get(k) ?? null;
      const bv = ownMean(base.reps.get(k)) ?? base.kpis.get(k) ?? null;
      const d = paired && ref.reps.get(k) && base.reps.get(k) ? pairedDelta(ref.reps.get(k)!, base.reps.get(k)!) : null;
      return [kpiHeading(k), fmt(bv), fmt(rv), d ? intervalText(d) : rv !== null && bv !== null ? `${signed(rv - bv)} (descriptive)` : "—"];
    });
    details.push({ title: "The disruption against the baseline", columns: ["KPI", "Baseline", "With the disruption", "Difference"], rows });
  }

  const question = req.subject.from === "history" ? `${req.subject.text} — ${input.utterance}` : input.utterance;
  const facts: StudyFacts = {
    skill: req.skill,
    personaId: opts.personaId,
    enabledAgents: opts.enabledAgents,
    what,
    question,
    kpi,
    target,
    trust: { mode: prep.mode, text: followLabel, modelName: prep.mode === "model" ? prep.model.name : null, replications: reps, deviations },
    baseline: at.baseline >= 0 ? fact(at.baseline) : null,
    reference: fact(at.reference),
    strategies: strategyAt.map(fact),
    rule,
    impact,
    resolve,
    method,
    assumptions,
    details,
  };

  // ── 7 RECOMMEND: the words, once - the reply and the brief both carry them.
  const { headline, reason } = outcomeWording(facts);
  const said = rule.outcome === "recommend" ? `Recommend: **${rule.recommended[0]}**. ${reason}` : `${headline}. ${reason}`;
  const compared = `I compared ${responsesWord} against ${what}, ` +
    `each simulated on the same ${reps} replications (paired, 95% intervals).`;
  const retry = rule.outcome === "incomplete"
    ? ` Say "${question.replace(/\s*[?.!]+\s*$/, "")}${RETRY_SUFFIX}" and I'll draft a card that re-runs only what failed.`
    : rule.outcome === "none_resolved" && resolve && resolve.need <= REPLICATIONS_MAX
    ? ` Ask again "with ${resolveReplications(resolve.need).ask} replications" to separate them.`
    : "";
  const lines = [
    [impactSentence(facts), compared].filter(Boolean).join(" "),
    [
      said + retry,
      // none_helps already says it of every strategy.
      worsening.length && rule.outcome !== "none_helps" ? `${worsening.join(", ")} measurably ${worsening.length === 1 ? "worsens" : "worsen"} ${kpi.label} and ${worsening.length === 1 ? "is" : "are"} not recommended.` : "",
      unresolved.length && rule.outcome !== "none_resolved" && rule.outcome !== "incomplete"
        ? `Not resolved at ${reps} replications: ${unresolved.join(", ")}.`
        : "",
      uncostedNote,
    ].filter(Boolean).join(" "),
    rule.outcome === "incomplete" ? COSTS_SENTENCE : `Rule applied: ${ruleText(kpi, target)} ${COSTS_SENTENCE}`,
    [
      assumed.trim(),
      ...deviations.map((d) => `Deviation from the protocol — ${d}.`),
      ...kpi.notes,
      targetNote,
      unread ?? "",
      capNote,
    ].filter(Boolean).join(" "),
  ].filter(Boolean);

  const brief = buildStudyBrief(facts);
  // Section 37: a run with the planning agents and this same disruption can
  // say why they ordered, so the brief offers that question - and only then.
  const why = rule.outcome === "incomplete" ? null : await orderQuestion(ctx, prep.schedule);
  if (why) brief.next_steps.push(why);
  const part = briefPart(brief, req.skill);
  // The plan's run step says which arm failed and why, so the process line
  // reads "an arm failed", never "the comparison failed" (K1).
  const errors = failedLabels.map((l) => {
    const st = states[arms.findIndex((a) => a.label === l)];
    return st?.state === "failed" && st.error ? `${l} (${st.error})` : l;
  });
  const runFailure = failedLabels.length
    ? `${errors.join(", ")} did not finish — asking again re-runs only ${failedLabels.length === 1 ? "that arm" : "those arms"}`.slice(0, 200)
    : undefined;
  return {
    reply: lead + lines.join("\n\n"),
    // The brief IS the answer on a surface that renders it; the per-arm table
    // lives in its details. Without a sound brief the table ships as before.
    parts: part ? [part, ...shortOfBrief(part.data)] : table ? [table] : [],
    calls,
    outcome: rule.outcome === "incomplete" ? "incomplete" : "answered",
    interpretation: null,
    ...(runFailure ? { runFailure } : {}),
  };
}

// ── "my most critical supplier" (DF-19) ─────────────────────────────────────

export interface RankedSubject {
  n: number;
  by: "critical" | "betweenness" | "degree";
  phrase: string;
}

/** The supplier a ranked phrase means, read from the STORED analysis and
 * never guessed: with no analysis, no supplier is picked. The what-if it
 * yields takes the Lab's defaults for what the question leaves out, each
 * named in the reply (prepareWhatIf). */
export async function resolveRankedSubject(
  ctx: ToolContext,
  calls: SkillResult["calls"],
  m: RankedSubject,
  utterance: string,
): Promise<{ ok: true; subject: DecisionSubject; preface: string } | { ok: false; reply: string; outcome: string }> {
  const env = m.by === "critical"
    ? await callTool(calls, ctx, "get_critical_nodes", { echelon: "supplier", top_n: m.n })
    : await callTool(calls, ctx, "get_network_metrics", { level: "product", measure: m.by, echelon: "supplier", top_n: m.n });
  // deno-lint-ignore no-explicit-any
  const data = env.kind === "table" ? (env.data as any) : null;
  const nodes = ((data?.nodes ?? []) as Array<{ node_id: string; name?: string | null }>).slice(0, m.n);
  if (!data || nodes.length === 0) {
    return {
      ok: false,
      outcome: "no_analysis",
      reply: `I can't pick the supplier for you: ${m.by === "critical" ? "no critical-node analysis has" : "no product-level network metrics have"} been run on this project, and I won't guess which one it is. ` +
        "Run the analysis on the Product-level network page, or name the supplier: \"what happens if S001 is down for 4 weeks from week 22, and what should we do?\".",
    };
  }
  const who = (n: { node_id: string; name?: string | null }) => (n.name && n.name !== n.node_id ? `${n.node_id} (${n.name})` : n.node_id);
  const ids = nodes.map((n) => n.node_id);
  const concrete = `what if ${ids.join(" and ")} goes down — ${utterance.replace(m.phrase, ids.join(" and "))}`;
  const ask = parseWhatIf(concrete);
  if (!ask) {
    return { ok: false, outcome: "needs_target", reply: `By the stored analysis that is ${nodes.map(who).join(", ")}, but I could not read the disruption from your question — name its start week and duration.` };
  }
  return {
    ok: true,
    subject: { ask, from: "message", text: concrete },
    preface: `By the stored analysis, ${nodes.length === 1 ? "that supplier is" : "those suppliers are"} ${nodes.map(who).join(", ")}. ` +
      `${provenanceLine(data.provenance as Provenance)} That is a static ranking; the simulation measures the actual impact.`,
  };
}

// ── the decide skill (section 30.3-1) ───────────────────────────────────────

const DECISION_WORDS_ALL = new RegExp(DECISION_WORDS.source, "gi");
/** Words that point back at the disruption the conversation is about. */
const POINTS_BACK = /\b(?:it|that|this|them|those|the\s+(?:outage|disruption|shutdown|failure|delay|scenario|risk|event))\b/i;
const FILLER_WORDS = /\b(?:and|so|then|now|ok(?:ay)?|well|please|here|there|about|for|in|with|but|we|i|you|us|me|do|to|next|instead|would|should|can)\b/gi;

/** Is a decision ask with no disruption of its own a follow-up to the one in
 * the conversation? "What should we do?" is; "what do you recommend for
 * safety stock?" is a question about something else, and a decision word
 * alone must never pull an unrelated ask into a study. */
function followsUp(utterance: string): boolean {
  if (POINTS_BACK.test(utterance)) return true;
  // What is left once the decision phrase and the filler are gone names a
  // topic of its own ("safety stock"); three letters is no topic.
  const rest = utterance.replace(DECISION_WORDS_ALL, " ").replace(FILLER_WORDS, " ").replace(/[^a-z]/gi, "");
  return rest.length <= 3;
}

interface DecideMatch {
  subject?: DecisionSubject;
  ranked?: RankedSubject;
}

/** D - one risk question, answered end to end: the impact against the
 * baseline, the response strategies on the same model, one recommended
 * action. It claims a message that asks for the impact AND a response; the
 * narrower asks stay where they were - "how do I mitigate X?" with
 * mitigation, "what if X?" with what-if - and run this same procedure. */
export const decideSkill: Skill = {
  id: "decide",
  drafts: true,
  answersFailedRuns: true,
  describe: "answers a risk question end to end: the simulated impact against the baseline, each response strategy compared on the same model, and one recommended action by a stated rule",
  example: "what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do?",
  recognize(input: SkillInput): DecideMatch | null {
    const u = input.utterance;
    if (!DECISION_WORDS.test(u)) return null;
    // "…if my most critical supplier is down, and what should we do?" - the
    // supplier is resolved from the stored analysis at run time.
    const ranked = criticalWhatIfSkill.recognize(input) as RankedSubject | null;
    if (ranked) return { ranked };
    const subject = disruptionSubject(input);
    if (!subject) return null;
    // The message itself asks what the disruption does: impact AND response.
    if (parseWhatIf(u) !== null) return { subject };
    // A plain mitigation ask keeps its own skill (same procedure, no baseline arm).
    if (MITIGATION_WORDS.test(u) || RESPONSE_COMPARE.test(u)) return null;
    if (subject.from === "history" && !followsUp(u)) return null;
    return { subject };
  },
  async run(ctx, match, input, opts): Promise<SkillResult> {
    const m = match as DecideMatch;
    if (m.ranked) {
      const calls: SkillResult["calls"] = [];
      const r = await resolveRankedSubject(ctx, calls, m.ranked, input.utterance);
      if (!r.ok) return { reply: r.reply, parts: [], calls, outcome: r.outcome };
      const res = await runDecision(ctx, { skill: "decide", subject: r.subject, baselineArm: true, preface: r.preface }, input, opts);
      return { ...res, calls: [...calls, ...res.calls] };
    }
    return await runDecision(ctx, { skill: "decide", subject: m.subject!, baselineArm: true }, input, opts);
  },
};

export type { PreparedWhatIf };
