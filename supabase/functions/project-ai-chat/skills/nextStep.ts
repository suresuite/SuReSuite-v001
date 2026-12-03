// A brief's follow-ups: "make a report" and "do it" (ai-agents.md section 30.5
// DF-23, DF-04; WP D.4).
//
// A Decision Brief ends with its next steps. Two follow-ups a user types after
// one are about THAT answer, and neither is a new question:
//
//   - "make a report" drafts ONE decision-report card BOUND TO THE STUDY where
//     the Report Builder is enabled (reportTools.ts draftStudyReport): exactly
//     the brief's runs, its trust line, its outcome and its recommendation.
//     Where it is not enabled the reply says so, and says where the same
//     evidence is exported today - the page, by name.
//   - "do it" takes the brief's PRIMARY next step: a send step is performed as
//     if the user pressed it; a link is named, exactly. After a recommendation
//     the reply is honest that adopting a strategy is the user's decision,
//     made outside the simulator, and says what the playbook changes and where
//     a planner records it. Nothing here claims an action happened.
//
// THE BINDING IS DATA. History is text only, so the brief is recomputed: the
// question the answer was for is re-run through the skill that answered it,
// with drafting off - deterministic, over the stored runs, no model call - and
// the runs the answer NAMED must be the runs of the brief it gives back. If
// they are not (a newer run of the same study exists), nothing is drafted.

import { isDecisionBrief, type BriefAction, type DecisionBriefData } from "../../_shared/decisionBrief.ts";
import { applyModeToRoute } from "../modes.ts";
import { CONFIRMATION_RE, deploymentEnabledAgents, routerEnabled } from "../router.ts";
import { draftStudyReport, REPORT_AGENT_ID, studyReportRuns } from "../reportTools.ts";
import type { ToolContext } from "../tools.ts";
import { whatIfRouteDecision } from "../whatIf.ts";
import { dbOf, fmt, type Skill, type SkillInput, type SkillOptions, type SkillResult } from "./common.ts";
import { followsStudyAnswer, NEXT_STEP_MARK, runsNamedIn, studyAnswerIndex } from "./studyAnswer.ts";
import { matchSkill } from "./index.ts";
import { AGENT_TURNS } from "../agentTurn.ts";

/** Skills whose answer carries a Decision Brief - the only ones a follow-up
 * can be about. */
const BRIEF_SKILLS = new Set(["decide", "mitigation", "whatif", "criticalwhatif"]);

/** A report asked for in words: a verb of making or wanting, and "report". */
const REPORT_WORD = /\breports?\b/i;
const REPORT_ASK =
  /\b(?:make|create|draft|build|write|generate|produce|prepare|compile|turn|export)\b|\bput\s+together\b|\b(?:give|send|get)\s+(?:me|us)\b|\b(?:i|we)\s+(?:want|need|would\s+like|'d\s+like)\b|\b(?:can|could|would)\s+(?:you|i|we)\b|^\s*(?:a\s+|the\s+)?(?:decision\s+)?report\b/i;
/** A report the brief is not: another template of the Report Builder's. */
const OTHER_REPORT =
  /\b(?:risk\s+posture|readiness|data[-\s]?(?:trust|quality|readiness)|trust\s+report|supplier\s+risk|material\s+risk|stress\s+test)\b/i;

/** Is the "nextstep" follow-up switched on (MODELER_SKILLS, as every skill)? */
export function nextStepEnabled(): boolean {
  const raw = (Deno.env.get("MODELER_SKILLS") ?? "").trim().toLowerCase();
  if (raw === "off" || raw === "false" || raw === "none") return false;
  return raw ? raw.split(",").map((s) => s.trim()).includes("nextstep") : true;
}

export type NextStepMatch = { kind: "report"; runIds: string[] } | { kind: "doit" };

/** Where the same evidence is exported today, when no report can be drafted
 * here (the page and its controls, by their exact names). */
export const EXPORT_PATH =
  'On Policies (/policies), open History, then the "Model version history" sheet\'s "Verifiable exports": ' +
  'pick each run below under "Pick a completed run…" and choose "Export results" (its metadata, per-seed KPIs and weekly series).';

/** Where a planner records an adopted recovery playbook. */
export const PLAYBOOK_PAGE =
  'the Simulation Lab (/simulation-lab), stage 2 "Recovery playbook", with the playbook picker (save it as a playbook or save its changes)';

const runList = (runs: Array<{ id: string; label: string }>) => runs.map((r) => `${r.label} — run ${r.id}`).join("; ");

// ── the study, recomputed ───────────────────────────────────────────────────

export interface RecomputedStudy {
  brief: DecisionBriefData;
  /** The answer's own text, as it was posted. */
  answer: string;
  calls: SkillResult["calls"];
}

/**
 * The brief of the study answer a follow-up is about, recomputed from the
 * stored runs, or the reason it cannot be. The question is the newest user
 * message before the answer; it is matched exactly as when it was asked
 * (with the conversation as it stood then) and its skill re-run with drafting
 * off. The runs the answer named must be the runs of that brief.
 */
export async function recomputeStudy(
  ctx: ToolContext,
  history: SkillInput["history"],
  opts: SkillOptions,
): Promise<RecomputedStudy | { refusal: string; calls: SkillResult["calls"] }> {
  const calls: SkillResult["calls"] = [];
  const ai = studyAnswerIndex(history);
  if (ai < 0) return { refusal: "There is no study answer just above to follow up on.", calls };
  const answer = history[ai].content;
  let qi = -1;
  for (let i = ai - 1; i >= 0; i--) {
    if (history[i]?.role === "user" && typeof history[i].content === "string" && history[i].content.trim()) {
      qi = i;
      break;
    }
  }
  const hit = qi >= 0 ? matchSkill({ utterance: history[qi].content, history: history.slice(0, qi) }) : null;
  if (!hit || !BRIEF_SKILLS.has(hit.skill.id)) {
    return { refusal: "I can't find the question that answer was for, so I can't re-read its runs.", calls };
  }
  const rctx: ToolContext = { ...ctx, ...(ctx.draft ? { draft: { ...ctx.draft, utterance: hit.input.utterance } } : {}) };
  let r: SkillResult;
  try {
    r = await hit.skill.run(rctx, hit.match, hit.input, {
      canDraft: false,
      draftBlockedReason: "this is a follow-up on an answer you already have",
      enabledAgents: opts.enabledAgents,
      personaId: opts.personaId ?? null,
    });
  } catch {
    return { refusal: "The runs behind that answer could not be re-read just now.", calls };
  }
  calls.push(...r.calls);
  const brief = r.parts.find((p) => p.kind === "brief")?.data;
  if (!isDecisionBrief(brief)) {
    return { refusal: "The runs behind that answer are no longer all finished in this project, so there is no study to follow up on.", calls };
  }
  // The binding: every run the answer named is a run of this brief, and the
  // run it measured (the disruption with no response) is among them.
  const named = runsNamedIn(answer);
  const ids = brief.runs.map((x) => x.id.toLowerCase());
  const unknown = [
    ...named.ids.filter((id) => !ids.includes(id)),
    ...named.heads.filter((h) => !ids.some((id) => id.startsWith(h))),
  ];
  const ref = brief.arms.find((a) => a.role === "reference" && a.state === "done")?.value?.run_id?.toLowerCase();
  const refNamed = !ref || named.ids.includes(ref) || named.heads.some((h) => ref.startsWith(h));
  if (unknown.length > 0 || !refNamed) {
    return {
      refusal: `The runs behind that answer have changed since it was given (${unknown.length ? `it named ${unknown.join(", ")}, which the study no longer reads` : "it no longer reads the run it measured"}), so nothing is drafted from it. Ask the question again for an answer on the current runs.`,
      calls,
    };
  }
  return { brief, answer, calls };
}

// ── "make a report" ─────────────────────────────────────────────────────────

async function reportAnswer(ctx: ToolContext, m: Extract<NextStepMatch, { kind: "report" }>, input: SkillInput, opts: SkillOptions): Promise<SkillResult> {
  const enabled = opts.enabledAgents.includes(REPORT_AGENT_ID);
  const study = await recomputeStudy(ctx, input.history, opts);
  const calls = study.calls;
  if ("refusal" in study) return { reply: study.refusal, parts: [], calls, outcome: "not_bound" };
  const b = study.brief;
  const runs = studyReportRuns(b);
  const exportWay = () =>
    `The same evidence can be exported today. ${EXPORT_PATH} The study's runs: ${runList(runs)}. ` +
    `Each also opens in the Simulation Lab at /simulation-lab?run=<run id>. Carry the study's trust line with them: ${b.trust.text}.`;

  if (!enabled) {
    // The brief does not offer the report here; a typed ask is answered honestly.
    const where = deploymentEnabledAgents().includes(REPORT_AGENT_ID)
      ? "is not enabled for your account"
      : "is not enabled in this deployment";
    return {
      reply: `The report builder ${where}, so no decision report of ${NEXT_STEP_MARK} can be drafted here. ${exportWay()}`,
      parts: [], calls, outcome: "report_unavailable",
    };
  }
  if (b.outcome === "incomplete") {
    const retry = b.next_steps.find((s) => s.id === "retry");
    return {
      reply: `${b.headline}, so no decision report of ${NEXT_STEP_MARK} is drafted: a report is made only over a finished study.` +
        (retry?.message ? ` Say "${retry.message}" to re-run only what failed.` : ""),
      parts: [], calls, outcome: "report_refused",
    };
  }
  // The brief's own report step names its runs: they must be this study's.
  if (m.runIds.length > 0) {
    const want = new Set(runs.map((r) => r.id.toLowerCase()));
    const asked = new Set(m.runIds.map((id) => id.toLowerCase()));
    if (want.size !== asked.size || [...asked].some((id) => !want.has(id))) {
      return {
        reply: `Those runs are not the runs of ${NEXT_STEP_MARK} (${runList(runs)}), so no report is drafted from them.`,
        parts: [], calls, outcome: "not_bound",
      };
    }
  }
  const env = await draftStudyReport(ctx, b);
  calls.push({ name: "draft_decision_report", args: { study: b.skill, runs: runs.map((r) => r.id) }, envelope: env });
  if (env.kind !== "proposal") {
    return {
      reply: `No decision report of ${NEXT_STEP_MARK} was drafted: ${String(env.data ?? "the draft was refused").replace(/\.?$/, ".")} ${exportWay()}`,
      parts: [], calls, outcome: "report_refused",
    };
  }
  const proposal = env.data as { title: string; duplicate?: boolean };
  const drafter = AGENT_TURNS[REPORT_AGENT_ID]?.name ?? "Report Builder";
  return {
    reply: `The ${drafter} ${proposal.duplicate ? "already has" : "drafted"} ONE report card of ${NEXT_STEP_MARK}, because a report is filed only as a card you approve: ` +
      `"${proposal.title}". It cites exactly the study's ${runs.length} runs (${runList(runs)}), states the outcome as the answer did ` +
      `and carries the study's trust line, both in its title. ` +
      "Every figure in it is read from those runs when the document is made; nothing renders until you approve the card.",
    // A report card binds no plan: it is not a run the answer waits on.
    parts: [{ kind: "proposal", data: env.data }],
    calls,
    outcome: proposal.duplicate ? "report_duplicate" : "report_proposed",
  };
}

// ── "do it" ─────────────────────────────────────────────────────────────────

/** A playbook's stated overrides, in words: what adopting it changes. */
function overridesText(config: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(config)) {
    if (v === null || v === undefined || v === "") continue;
    const value = Array.isArray(v) ? v.map((x) => String(x).replace(/_/g, " ")).join(", ") : typeof v === "number" ? fmt(v) : typeof v === "object" ? JSON.stringify(v) : String(v);
    parts.push(
      k === "responses" ? `responses: ${value}`
      : k === "recovery_target_days" ? `recovery target: ${value} days`
      : k === "cost_cap" ? `stated cost cap: ${value}`
      : `${k.replace(/_/g, " ")}: ${value}`,
    );
  }
  return parts.length ? parts.join("; ") : "it states no override";
}

async function playbookConfig(ctx: ToolContext, name: string): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await dbOf(ctx).from("recovery_playbooks").select("id,name,config,is_system,project_id")
      .or(`project_id.eq.${ctx.projectId},is_system.eq.true`).limit(100);
    const row = ((data ?? []) as Array<Record<string, unknown>>).find((r) => String(r.name ?? "") === name);
    return row ? ((row.config ?? {}) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * "do it" on a brief: its PRIMARY next step. A send step is taken as if the
 * user pressed it - its message is matched and run exactly as a typed one
 * would be, with the drafting gate the chat function applies (a card is
 * still only a card). A link is named, page and address. Exported for the
 * test of a send primary, which no brief offers today.
 */
export async function answerDoIt(
  ctx: ToolContext,
  brief: DecisionBriefData,
  history: SkillInput["history"],
  opts: SkillOptions,
): Promise<SkillResult> {
  const calls: SkillResult["calls"] = [];
  const primary: BriefAction | undefined = brief.next_steps.find((s) => s.primary) ?? brief.next_steps[0];
  const lines: string[] = [];
  if (primary?.kind === "send" && primary.message) {
    const hit = matchSkill({ utterance: primary.message, history });
    if (hit && hit.skill.id !== "nextstep") {
      // mirror: project-ai-chat/index.ts, the skill turn's drafting gate.
      const mode = ctx.draft?.mode === "ask" ? "ask" : "review";
      const raw = whatIfRouteDecision(hit.skill.drafts && routerEnabled() && opts.enabledAgents.includes("experiment-designer"));
      const { decision, blocked } = applyModeToRoute(raw, mode);
      const canDraft = hit.skill.drafts && decision.agent_id === "experiment-designer";
      const rctx: ToolContext = { ...ctx, ...(ctx.draft ? { draft: { ...ctx.draft, utterance: hit.input.utterance } } : {}) };
      const draftBlockedReason = blocked
        ? "this thread is in Ask mode, which never files proposals"
        : !routerEnabled()
        ? "agent drafting is switched off in this deployment"
        : !opts.enabledAgents.includes("experiment-designer")
        ? "the Experiment Designer agent isn't enabled for your account"
        : undefined;
      const r = await hit.skill.run(rctx, hit.match, hit.input, {
        canDraft,
        draftBlockedReason,
        enabledAgents: opts.enabledAgents,
        personaId: opts.personaId ?? null,
      });
      return {
        ...r,
        reply: `The next step of ${NEXT_STEP_MARK} is "${primary.label}", taken as if you pressed it ("${primary.message}"):\n\n${r.reply}`,
        calls: [...calls, ...r.calls],
        // A card it files is that skill's: the plan resumes that skill on that message.
        ...(r.proposal ? { planAs: { skill: hit.skill, input: hit.input } } : {}),
      };
    }
    lines.push(`The next step of ${NEXT_STEP_MARK} is "${primary.label}": say "${primary.message}" to take it.`);
  } else if (primary?.kind === "link" && primary.href) {
    lines.push(
      `The next step of ${NEXT_STEP_MARK} is a page, not an action I take: "${primary.label}" — ${primary.href}. Nothing was started or changed.`,
    );
  } else {
    lines.push(`The study answered above offers no next step to take.`);
  }
  if (brief.outcome === "recommend") {
    const label = brief.arms.find((a) => a.recommended)?.label ?? "";
    const config = label ? await playbookConfig(ctx, label) : null;
    lines.push(
      `Adopting ${label} is your decision, made outside the simulator: nothing here adopts it, and no run, card or setting changes because of this message. ` +
        (config ? `What it changes, as the playbook states it: ${overridesText(config)}. ` : "") +
        `A planner records the adopted playbook in ${PLAYBOOK_PAGE}.`,
    );
  }
  return { reply: lines.join(" "), parts: [], calls, outcome: primary?.kind === "link" ? "named_page" : "no_step" };
}

// ── the skill ───────────────────────────────────────────────────────────────

/**
 * Not a member of SKILLS: it answers only a follow-up of a study answer, and
 * matchSkill asks it first (skills/index.ts), so "make a report" right after
 * a brief never reaches the router's report agent with a free hand.
 */
export const nextStepSkill: Skill = {
  id: "nextstep",
  drafts: false,
  describe: "takes a Decision Brief's follow-ups: a report bound to the study, and its next step",
  example: "make a report",
  recognize(input: SkillInput): NextStepMatch | null {
    const u = String(input.utterance ?? "");
    if (u.length > 400) return null;
    if (CONFIRMATION_RE.test(u)) return followsStudyAnswer(input.history) ? { kind: "doit" } : null;
    if (!REPORT_WORD.test(u) || !REPORT_ASK.test(u) || OTHER_REPORT.test(u)) return null;
    if (studyAnswerIndex(input.history) < 0) return null;
    return { kind: "report", runIds: runsNamedIn(u).ids };
  },
  async run(ctx, match, input, opts): Promise<SkillResult> {
    const m = match as NextStepMatch;
    if (m.kind === "report") return await reportAnswer(ctx, m, input, opts);
    const study = await recomputeStudy(ctx, input.history, opts);
    if ("refusal" in study) return { reply: study.refusal, parts: [], calls: study.calls, outcome: "not_bound" };
    const r = await answerDoIt(ctx, study.brief, input.history, opts);
    return { ...r, calls: [...study.calls, ...r.calls] };
  },
};
