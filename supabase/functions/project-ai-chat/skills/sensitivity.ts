// M5 Sensitivity (ai-agents.md §26.3). "How sensitive is fill rate to how
// long the outage lasts / how severe it is / when it starts?" — a one-factor
// sweep run as ONE comparison card (§26 M.2), arms = the factor's levels on
// the same random numbers, compared against the first level.
//
// What it does NOT sweep, and says so: project DATA (a lead time, demand
// variability, a price, safety stock). A comparison arm can vary only what a
// scenario carries — its disruption schedule and recovery overrides — so a
// data sweep needs per-arm data overrides in the engine (WP M.2b). Saying so
// beats sweeping something else and calling it the asked factor.

import { describeEvents, prepareWhatIf, WHATIF_RULE, whatIfReply } from "../whatIf.ts";
import { COMPARISON_ARMS_MAX, EXPERIMENT_AGENT_ID, experimentTypesEnabled } from "../experimentTools.ts";
import { AGENT_TURNS } from "../agentTurn.ts";
import { fmt, intervalText, orderKpis, type Skill, type SkillInput, type SkillResult } from "./common.ts";
import { disruptionSubject } from "./disruptionSubject.ts";
import { parseRunChoice } from "../modelContext.ts";
import { DATA_FACTORS, kpiLabel, SENSITIVITY_WORDS, SWEEP_FACTOR_WORDS } from "./vocabulary.ts";
import { ANSWER_CARD_VERSION, type AnswerCardData, type AnswerIntervalRow } from "../../_shared/answerCard.ts";
import type { BriefStep } from "../../_shared/decisionBrief.ts";
import { answerPart, answerPersona, capital, listed, methodSummary } from "./answer.ts";
import {
  compareOnKpi,
  draftStudy,
  loadArmResults,
  locateArms,
  progressLine,
  studyHorizonDays,
  studyTable,
  type StudyArm,
  waitingCardReply,
} from "./study.ts";

// The recognition words are rows of the one vocabulary table
// (skills/vocabulary.ts, ai-agents.md section 30.3-5).

type Factor = "duration" | "magnitude" | "start";

function factorOf(text: string): Factor | null {
  if (SWEEP_FACTOR_WORDS.duration.test(text)) return "duration";
  if (SWEEP_FACTOR_WORDS.magnitude.test(text)) return "magnitude";
  if (SWEEP_FACTOR_WORDS.start.test(text)) return "start";
  return null;
}

/** Levels the user listed ("2, 4 and 8 weeks", "25/50/75%"), else defaults
 * around the base disruption — never more than the arm cap. */
function levels(text: string, factor: Factor, base: { durationWeeks: number; magnitude: number; startWeek: number }): number[] {
  // Only a LIST attached to the factor's unit counts: "2, 4 and 8 weeks",
  // "25/50/75%", "start weeks 10, 14, 18" — so the base disruption's own
  // "week 22" is never read as a level.
  const LIST = "((?:\\d{1,3}\\s*%?\\s*(?:,|and|or|\\/)\\s*)+\\d{1,3})";
  const re = factor === "duration"
    ? new RegExp(`${LIST}\\s*(?:weeks?|wks?)`, "i")
    : factor === "magnitude"
    ? new RegExp(`${LIST}\\s*%`, "i")
    : new RegExp(`weeks?\\s+${LIST}`, "i");
  const m = text.match(re);
  const listed = m ? [...m[1].matchAll(/\d{1,3}/g)].map((x) => Number(x[0])).filter((n) => n > 0) : [];
  const uniq = (xs: number[]) => [...new Set(xs)].slice(0, COMPARISON_ARMS_MAX);
  if (listed.length >= 2) return uniq(listed);
  if (factor === "duration") {
    const d = base.durationWeeks;
    return uniq([Math.max(1, Math.round(d / 2)), d, d * 2, d * 3].filter((w) => w <= WHATIF_RULE.duration_weeks_max));
  }
  if (factor === "magnitude") return [25, 50, 75, WHATIF_RULE.full_outage_pct];
  const s = base.startWeek;
  return uniq([Math.max(WHATIF_RULE.start_week_min, s - 8), Math.max(WHATIF_RULE.start_week_min, s - 4), s, s + 4]);
}

export const sensitivitySkill: Skill = {
  id: "sensitivity",
  drafts: true,
  describe: "sweeps one disruption factor (duration, severity or start week) and shows how the KPIs move, with paired intervals",
  example: "how sensitive is fill rate to how long the S001 outage lasts?",
  recognize(input: SkillInput) {
    if (!SENSITIVITY_WORDS.test(input.utterance)) return null;
    return { subject: disruptionSubject(input) };
  },
  async run(ctx, match, input, opts): Promise<SkillResult> {
    const calls: SkillResult["calls"] = [];
    const text = input.utterance;
    const factor = factorOf(text);
    if (!factor && DATA_FACTORS.test(text)) {
      const what = text.match(DATA_FACTORS)?.[0] ?? "that input";
      return {
        reply: `I can't sweep ${what} yet: a comparison arm can only vary what a scenario carries (the disruption and the recovery response), ` +
          `and varying project data per arm needs an engine hook that isn't built (ai-agents.md §26 WP M.2b). ` +
          `What I can sweep today: the disruption's duration, severity or start week.`,
        parts: [], calls, outcome: "unsupported_factor",
      };
    }
    const subject = (match as { subject: ReturnType<typeof disruptionSubject> }).subject;
    if (!subject) {
      return {
        reply: "Which disruption should I vary? For example: \"how sensitive is fill rate to how long an S001 outage lasts?\"",
        parts: [], calls, outcome: "needs_disruption",
      };
    }
    const f: Factor = factor ?? "duration";
    const p = await prepareWhatIf(ctx, subject.ask, parseRunChoice(input.utterance));
    if (!p.ok) return { reply: whatIfReply(p.outcome), parts: [], calls, outcome: p.outcome.kind };
    const prep = p.prep;
    const startWeek = prep.events[0].startWeek;
    const lv = levels(text, f, { durationWeeks: prep.durationWeeks, magnitude: prep.magnitude, startWeek });
    if (lv.length < 2) {
      return { reply: "A sweep needs at least two levels — name them, e.g. \"2, 4 and 8 weeks\".", parts: [], calls, outcome: "invalid" };
    }
    const arms: StudyArm[] = lv.map((v) => {
      const schedule = prep.schedule.map((e) => {
        if (f === "duration") return { ...e, duration_days: v * 7 };
        if (f === "magnitude") return { ...e, magnitude_pct: v };
        return { ...e, start_day: v * 7 };
      });
      const label = f === "duration" ? `${v} wk` : f === "magnitude" ? (v >= WHATIF_RULE.full_outage_pct ? "full outage" : `${v}% cut`) : `start wk ${v}`;
      return { label, disruption_schedule: schedule, recovery_overrides: {} };
    });
    const what = describeEvents(prep.events);
    const factorWords = f === "duration" ? "duration" : f === "magnitude" ? "severity" : "start week";

    const states = await locateArms(ctx, calls, prep, arms);
    if (states.every((s) => s.state === "done")) {
      const results = await loadArmResults(ctx, arms, states);
      const headline = orderKpis(results.flatMap((r) => [...r.kpis.keys()]), 1)[0];
      const cmp = headline ? compareOnKpi(results, headline) : [];
      const steps = cmp.slice(1).map((c) =>
        `${c.label}: ${c.delta ? `${intervalText(c.delta)}${c.verdict === "unresolved" ? " (unresolved)" : ""}` : "—"}`
      );
      const table = studyTable(results);
      // §30.6: a finished sweep is a card — each level's paired difference
      // against the first, read against zero.
      const card = headline && table && cmp.length >= 2
        ? sweepCard({
          kpi: headline, cmp, factorWords, what, reps: results[0]?.run.rep_count_done ?? 0,
          table: table.data as { columns: string[]; rows: string[][] },
          runs: results.map((r) => ({ id: r.run.id, label: r.label })),
          model: prep.mode === "model" ? prep.model.name : null, modeNote: prep.modeNote ?? null,
          defaults: prep.defaults, personaId: opts.personaId,
        })
        : null;
      const answer = answerPart(card, "sensitivity");
      return {
        reply: `Sensitivity of ${headline ?? "the KPIs"} to the disruption's ${factorWords} (${what}; reference ${arms[0].label}, ` +
          `paired over ${results[0]?.run.rep_count_done ?? 0} replications): ${steps.join("; ")}.`,
        parts: answer ? [answer] : table ? [table] : [], calls, outcome: "answered",
      };
    }
    if (states.some((s) => s.state === "pending")) {
      return { reply: `The ${factorWords} sweep is running. ${progressLine(arms, states)}`, parts: [], calls, outcome: "in_progress", pendingRunIds: states.flatMap((s) => (s.state === "pending" ? [s.runId] : [])) };
    }
    if (!opts.canDraft || !experimentTypesEnabled().includes("comparison")) {
      return {
        reply: `No sweep of the ${factorWords} has run for ${what}, and I couldn't draft one ` +
          `(${!experimentTypesEnabled().includes("comparison") ? "comparison experiments are not enabled" : opts.draftBlockedReason ?? "drafting isn't available here"}). ` +
          `Levels I'd run: ${arms.map((a) => a.label).join(", ")}, ${prep.replications} replications each.`,
        parts: [], calls, outcome: "not_proposed",
      };
    }
    const { proposal, refusal } = await draftStudy(ctx, calls, prep, {
      name: `Sweep ${factorWords}: ${what.replace(/ \(\d+ wk\)/g, "")}`,
      horizonDays: studyHorizonDays(prep, arms.map((a) => a.disruption_schedule)),
      arms,
      title: `Sensitivity to ${factorWords}: ${what.replace(/ \(\d+ wk\)/g, "")}`,
    });
    if (!proposal) return { reply: `I couldn't draft the sweep: ${refusal}`, parts: [], calls, outcome: "refused" };
    if (proposal.duplicate) {
      return {
        reply: waitingCardReply("sweep", what), parts: [], calls, proposal, outcome: "proposed",
        ...(subject.from === "history" ? { subjectText: subject.text } : {}),
      };
    }
    // Section 30.5 P-7: the card is the Experiment Designer's
    // (proposals.agent_id), so the reply names who drafted it and why, once,
    // the way the decide skill's card does.
    const drafter = AGENT_TURNS[EXPERIMENT_AGENT_ID]?.name ?? "Experiment Designer";
    return {
      reply: `The ${drafter} drafted ONE sweep card, because a run is filed only as a card you approve: the ${factorWords} at ${arms.map((a) => a.label).join(", ")}, ` +
        `${arms.length} runs × ${prep.replications} replications on the same random numbers. Approve it to run; ` +
        `once it finishes I'll show how the KPIs move with paired intervals.` +
        (prep.mode === "model"
          ? ` Every arm follows Validated Model "${prep.model.name}".${prep.modeNote ? ` ${prep.modeNote}` : ""}`
          : ` ${prep.modeNote ?? "Exploratory — not a validated result."}`) +
        (prep.defaults.length ? ` I assumed ${prep.defaults.join(", ")}.` : ""),
      parts: [{ kind: "proposal", data: proposal }], calls, proposal, outcome: "proposed",
      ...(subject.from === "history" ? { subjectText: subject.text } : {}),
    };
  },
};

// ── the answer card (section 30.6) ──────────────────────────────────────────

const SWEEP_NOTE: Record<string, string | null> = {
  improves: "better",
  worsens: "worse",
  unresolved: "not resolved",
  no_pairs: "cannot be compared",
  reference: "reference",
};

/** A finished sweep as an answer card: every level's paired difference on
 * the headline KPI against the first level, with the words the reply uses. */
export function sweepCard(a: {
  kpi: string;
  cmp: ReturnType<typeof compareOnKpi>;
  factorWords: string;
  what: string;
  reps: number;
  table: { columns: string[]; rows: string[][] };
  runs: Array<{ id: string; label: string }>;
  model: string | null;
  modeNote: string | null;
  defaults: string[];
  personaId?: string | null;
}): AnswerCardData {
  const label = kpiLabel(a.kpi);
  const [ref, ...levels] = a.cmp;
  const worse = levels.filter((c) => c.verdict === "worsens").map((c) => c.label);
  const better = levels.filter((c) => c.verdict === "improves").map((c) => c.label);
  const open = levels.filter((c) => c.verdict === "unresolved" || c.verdict === "no_pairs").map((c) => c.label);
  const headline = worse.length && better.length
    ? `${capital(label)} is measurably worse at ${listed(worse)} and better at ${listed(better)} than at ${ref.label}.`
    : worse.length
    ? `${capital(label)} is measurably worse at ${listed(worse)} than at ${ref.label}.`
    : better.length
    ? `${capital(label)} is measurably better at ${listed(better)} than at ${ref.label}.`
    : `No ${a.factorWords} tested moves ${label} measurably from ${ref.label}.`;
  const last = levels[levels.length - 1];
  const rows: AnswerIntervalRow[] = a.cmp.map((c) => ({
    label: c.label,
    text: c.verdict === "reference" ? fmt(c.value) : c.delta ? intervalText(c.delta) : "—",
    interval: c.delta ? { mean: c.delta.mean, ci: c.delta.ci } : null,
    tone: c.verdict === "worsens" ? "loss" : "rest",
    note: SWEEP_NOTE[c.verdict] ?? null,
  }));
  const exploratory = a.model === null;
  const trustText = exploratory
    ? (/exploratory/i.test(a.modeNote ?? "") ? a.modeNote as string : `Exploratory — not a validated result.${a.modeNote ? ` ${a.modeNote}` : ""}`)
    : `follows Validated Model "${a.model}"`;
  const method: BriefStep[] = [
    { id: "runs", label: "Found the sweep's finished runs", detail: `${a.cmp.length} levels`, status: "done" },
    {
      id: "compare", label: `Compared every level with ${ref.label} on ${label}`,
      detail: `paired over ${a.reps} replications, 95% interval`, status: "done",
    },
  ];
  return {
    version: ANSWER_CARD_VERSION,
    skill: "sensitivity",
    label: "Sensitivity",
    context: `${a.what} · ${a.factorWords}`,
    persona: answerPersona(a.personaId),
    headline,
    reason: open.length ? `${listed(open)} ${open.length === 1 ? "is" : "are"} not resolved at ${a.reps} replications.` : null,
    interpretation: null,
    figures: [
      { label: `At ${ref.label}`, text: fmt(ref.value), sub: label },
      ...(last ? [{ label: `At ${last.label}`, text: fmt(last.value), sub: last.delta ? `${intervalText(last.delta)} against ${ref.label}` : null }] : []),
      { label: "Replications", text: String(a.reps), sub: "paired, per level" },
    ],
    chart: {
      form: "intervals",
      title: `Change in ${label} against ${ref.label}`,
      rows,
      caption: `Each level's difference from ${ref.label}, paired per replication on the same random numbers; 95% interval.`,
    },
    table: { title: "Every headline KPI of the sweep", columns: a.table.columns, rows: a.table.rows },
    trust: { state: exploratory ? "exploratory" : "model", text: trustText },
    next_steps: [
      { id: "lab", label: "Open in Simulation Lab", kind: "link", href: `/simulation-lab?run=${encodeURIComponent(a.runs[0]?.id ?? "")}` },
    ],
    method,
    method_summary: methodSummary(method, a.runs.length),
    assumptions: [
      "A sweep varies the disruption only; the project's data stays as it is.",
      ...(a.defaults.length ? [`Assumed ${a.defaults.join(", ")}.`] : []),
    ],
    runs: a.runs,
  };
}
