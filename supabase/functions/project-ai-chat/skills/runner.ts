// One skill turn (ai-agents.md §26 WP M.1 + M.3) — what index.ts runs when
// a skill claims the message, and what the §21.4 resume runs when a skill's
// run finishes.
//
//   1. run the skill (code: resolve, read, draft through the handlers);
//   2. if it offers an interpretation, ONE tool-free model call writes it;
//      with the verifier on, the prose is verified (§22.3) and DROPPED on a
//      failure — the deterministic answer always ships, so a rate-limited
//      provider cannot take a skill down;
//   3. if it filed a card, it files a plan (M.3: continuity) so the answer
//      arrives after approval and run completion without a second question.

import { runChat, type ChatRunResult } from "../providers.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import { planPart, planToolEnabled, sweepPlanIntegrity } from "../planTools.ts";
import { verifyWithRetry, type RecordedToolCall, type VerifyWithRetryResult } from "../verifier.ts";
import type { RequestBudget } from "../budgets.ts";
import type { Skill, SkillInput, SkillOptions, SkillResult } from "./common.ts";

/** No tools, no project block — every number it may use is in the handoff. */
export const SKILL_INTERPRETER_SYSTEM =
  "You are the Supply Chain assistant, briefing a teammate on a simulation result or a documented platform fact. " +
  "You have no tools. Use only the numbers and passages given in the message, write plain sentences " +
  "(no headers, no tables, no bullet lists), and never present a difference as statistically significant " +
  "unless the message says it is.";

export type SkillVerdict = VerifyWithRetryResult<{ reply: string; calls: RecordedToolCall[]; result: ChatRunResult }>;

export interface SkillTurn {
  result: SkillResult;
  /** The shipped reply (deterministic + verified interpretation). */
  reply: string;
  parts: Array<{ kind: string; data: unknown }>;
  verdict: SkillVerdict | null;
  planId: string | null;
}

/** The note on a skill plan's answer step: which skill to re-run on resume,
 * and the question it answers (§21.1 caps a note at 200 chars). */
export const SKILL_NOTE_PREFIX = "skill:";
/** Separates the question from the earlier message that named its subject. */
const SUBJECT_SEP = " |re: ";
const flat = (t: string) => t.replace(/\s+/g, " ").replace(/\|re: /g, "re: ").trim();
export function skillNote(skillId: string, utterance: string, subject?: string): string {
  const room = 200 - SKILL_NOTE_PREFIX.length - skillId.length - 1;
  const q = flat(utterance);
  const sub = subject ? flat(subject) : "";
  if (!sub) return `${SKILL_NOTE_PREFIX}${skillId}|${q.slice(0, room)}`;
  // The subject is what the resume cannot recover; it gets room first, the
  // question (re-recognized by its own skill, so a prefix is enough) the rest.
  const subRoom = Math.min(sub.length, room - SUBJECT_SEP.length - Math.min(q.length, 40));
  const qRoom = room - SUBJECT_SEP.length - subRoom;
  return `${SKILL_NOTE_PREFIX}${skillId}|${q.slice(0, qRoom)}${SUBJECT_SEP}${sub.slice(0, subRoom)}`;
}
export function parseSkillNote(note: string | undefined): { skillId: string; utterance: string; subject: string | null } | null {
  if (!note || !note.startsWith(SKILL_NOTE_PREFIX)) return null;
  const body = note.slice(SKILL_NOTE_PREFIX.length);
  const bar = body.indexOf("|");
  if (bar < 0) return null;
  const rest = body.slice(bar + 1);
  const at = rest.indexOf(SUBJECT_SEP);
  return at < 0
    ? { skillId: body.slice(0, bar), utterance: rest, subject: null }
    : { skillId: body.slice(0, bar), utterance: rest.slice(0, at), subject: rest.slice(at + SUBJECT_SEP.length) || null };
}

/** The input a resume re-runs the skill on: the stored question, and the
 * earlier message that named its subject as the only history. */
export function resumeInput(ref: { utterance: string; subject: string | null }): SkillInput {
  return { utterance: ref.utterance, history: ref.subject ? [{ role: "user", content: ref.subject }] : [] };
}

/** The resume's input for a stored note: the note's subject as the only
 * history when it has one, else the thread's own history (a plan filed
 * before the note carried its subject). ONE place, so index.ts, the
 * rejected-card answer and the eval harness cannot read it differently. */
export function resumeSkillInput(ref: { utterance: string; subject: string | null }, history: SkillInput["history"]): SkillInput {
  return ref.subject ? resumeInput(ref) : { utterance: ref.utterance, history };
}

/**
 * The question the user APPROVED, whole (guardrails-F1, decision-DEC-2).
 * The note keeps 200 characters (section 21.1), so a longer question lost its
 * tail on resume - the stated target, or even the decision words - and the
 * resume answered a different question than the card promised: a brief that
 * recommended the arm the target rules out, or no answer to the runs at all.
 * The card the plan is bound to carries the question it was drafted from
 * (payload.question, 500 characters), so the resume reads it there. It is
 * taken only when the note is its prefix: a card that does not hold the
 * noted question is not trusted to replace it, and the note still answers.
 */
export async function approvedQuestion(
  ctx: ToolContext,
  plan: { steps: ReadonlyArray<{ ref?: { proposal_id?: string } | null }> },
  noted: string,
): Promise<string> {
  const ids = [...new Set(plan.steps.map((s) => s.ref?.proposal_id).filter((id): id is string => typeof id === "string" && id.length > 0))];
  const head = flat(noted);
  if (ids.length === 0 || !head) return noted;
  try {
    const { data } = await (ctx.supabase as unknown as {
      from: (t: string) => { select: (c: string) => { in: (k: string, v: string[]) => { eq: (k: string, v: string) => PromiseLike<{ data: unknown }> } } };
    }).from("proposals").select("id,payload").in("id", ids).eq("project_id", ctx.projectId);
    for (const row of (data ?? []) as Array<{ payload?: { question?: unknown } | null }>) {
      const q = typeof row.payload?.question === "string" ? flat(row.payload.question) : "";
      if (q.length > head.length && q.startsWith(head)) return q;
    }
  } catch {
    // The note still answers what it holds; a failed read is no reason to
    // leave approved runs unanswered.
  }
  return noted;
}

async function filePlan(
  ctx: ToolContext,
  skill: Skill,
  input: SkillInput,
  proposalId: string,
  title: string,
  subject?: string,
  /** A drafting skill may word the three steps itself (section 30.6: the
   * process reads "Run 4 arms on Validated Model X"). The ids and their
   * order are the plan's contract and never change. */
  labels?: SkillResult["planLabels"],
): Promise<{ planId: string | null; part: { kind: string; data: unknown } | null }> {
  if (!planToolEnabled() || !ctx.draft?.threadId) return { planId: null, part: null };
  const note = skillNote(skill.id, input.utterance, subject);
  const worded = (text: string | undefined, fallback: string) => (text && text.trim() ? text.trim().slice(0, 120) : fallback);
  const steps = (check: string, run: string, ref?: Record<string, string>) => [
    { id: "check", label: worded(labels?.check, "Look for a finished run that already answers it"), status: check },
    { id: "run", label: worded(labels?.run, "Run it once you approve"), status: run, ...(ref ? { ref } : {}) },
    { id: "answer", label: worded(labels?.answer, "Answer from the results"), status: "pending", note },
  ];
  const created = await executeTool("update_task_plan", { title: title.slice(0, 140), steps: steps("active", "pending") }, ctx);
  const planId = created.kind === "plan" ? String((created.data as Record<string, unknown>).plan_id ?? "") : "";
  if (!planId) return { planId: null, part: null };
  await executeTool("update_task_plan", { plan_id: planId, steps: steps("done", "active") }, ctx);
  const last: ToolEnvelope = await executeTool(
    "update_task_plan",
    { plan_id: planId, steps: steps("done", "awaiting_approval", { proposal_id: proposalId }) },
    ctx,
  );
  return { planId, part: last.kind === "plan" ? { kind: "plan", data: last.data } : null };
}

export async function runSkillTurn(args: {
  skill: Skill;
  match: unknown;
  input: SkillInput;
  opts: SkillOptions;
  ctx: ToolContext;
  modelId: string | undefined | null;
  personaId: string | null;
  budget: RequestBudget;
  verifierOn: boolean;
  projectId: string;
  /** Resume turns re-run the skill; they never file a second plan. */
  resuming?: boolean;
}): Promise<SkillTurn> {
  // The persona is a lens the skill reads (section 30.3-3); a caller that
  // did not put it in the options still passes it here.
  const result = await args.skill.run(args.ctx, args.match, args.input, {
    ...args.opts,
    personaId: args.opts.personaId ?? args.personaId,
  });
  let reply = result.reply;
  let verdict: SkillVerdict | null = null;
  let verifiedProse = "";

  if (result.interpretation) {
    try {
      const interp = await runChat(args.modelId, result.interpretation, [], null, args.personaId, {
        system: SKILL_INTERPRETER_SYSTEM,
        budget: args.budget,
      });
      let prose = interp.blocked ? "" : (interp.reply ?? "").trim();
      if (prose && args.verifierOn) {
        const v = await verifyWithRetry({
          projectId: args.projectId,
          db: args.ctx.supabase,
          userMessage: args.input.utterance,
          contextText: result.interpretation,
          attempt: { reply: prose, calls: result.calls as RecordedToolCall[], result: interp },
          retry: null,
          nearestAction: null,
        });
        if (v.fallback) prose = "";
        else {
          verdict = { ...v, reply: prose };
          verifiedProse = prose;
        }
      }
      if (prose) {
        reply = result.leadWithInterpretation ? `${prose}${result.footer ? `\n\n${result.footer}` : ""}` : `${reply}\n\n${prose}`;
      }
    } catch (e) {
      console.warn(`[skill:${args.skill.id}] interpretation skipped:`, e instanceof Error ? e.message : e);
    }
  }

  // A brief or an answer card IS the answer on a surface that renders it, so
  // the verified interpretation rides on it too (decisionBrief.ts and
  // answerCard.ts `interpretation`: set only after the verifier passed it,
  // never an unverified sentence).
  const parts = result.parts.map((p) =>
    (p.kind === "brief" || p.kind === "answer") && verifiedProse && p.data && typeof p.data === "object"
      ? { ...p, data: { ...(p.data as Record<string, unknown>), interpretation: verifiedProse } }
      : p
  );
  let planId: string | null = null;
  if (result.proposal && !result.proposal.duplicate && !args.resuming) {
    try {
      const filed = await filePlan(
        args.ctx,
        result.planAs?.skill ?? args.skill,
        result.planAs?.input ?? args.input,
        result.proposal.proposal_id,
        result.proposal.title,
        result.subjectText,
        result.planLabels,
      );
      planId = filed.planId;
      if (filed.part) parts.push(filed.part);
    } catch (e) {
      // A plan is continuity, not a gate: the card stands without it.
      console.warn(`[skill:${args.skill.id}] plan filing skipped:`, e instanceof Error ? e.message : e);
    }
  }
  return { result, reply, parts, verdict, planId };
}

/** §21.4 resume, skill-shaped: the run bound to the plan finished. Re-run
 * the skill on its stored question (now a cache hit), then close the plan:
 * run → done, answer → active → done (two calls: §21.1 rule 3). */
export async function closeSkillPlan(
  ctx: ToolContext,
  plan: { id: string; steps: Array<Record<string, unknown>> },
  answered: boolean,
  /** The step that waited on the run — "run", or an appended "run-retry"
   * when a Retry rebound the plan (planTools.ts, §10 entry 38(ah)). */
  runStepId = "run",
  /** The skill answered over a failed arm (SkillResult.runFailure): the RUN
   * step fails with this note and the answer step is done - the comparison
   * ran and reported a partial study; it did not fail (K1). */
  runFailure?: string | null,
): Promise<{ kind: string; data: unknown } | null> {
  const base = plan.steps.map((s) => ({ ...s }));
  const set = (id: string, patch: Record<string, unknown>) => base.map((s) => (s.id === id ? { ...s, ...patch } : s));
  let steps = set(runStepId, runFailure ? { status: "failed", note: runFailure.slice(0, 200) } : { status: "done" });
  await executeTool("update_task_plan", { plan_id: plan.id, steps }, ctx);
  steps = steps.map((s) => (s.id === "answer" ? { ...s, status: "active" } : s));
  await executeTool("update_task_plan", { plan_id: plan.id, steps }, ctx);
  steps = steps.map((s) => (s.id === "answer" ? { ...s, status: answered || runFailure ? "done" : "failed" } : s));
  const last = await executeTool("update_task_plan", { plan_id: plan.id, steps }, ctx);
  // Every step is terminal now: the PLAN's status follows them (section 21.3).
  // update_task_plan writes steps only, and this branch runs no integrity
  // sweep after it, so without this the part emitted with the brief said
  // "active" and no surface could fold a finished plan into its brief (K3).
  const swept = await sweepPlanIntegrity(ctx.supabase as unknown as Parameters<typeof sweepPlanIntegrity>[0], { planId: plan.id, userId: ctx.userId });
  if (swept.plan && swept.plan.status !== "active") return planPart(swept.plan);
  return last.kind === "plan" ? { kind: "plan", data: last.data } : null;
}

/** A study resumed while some arms still run: the run step waits on one of
 * them (append-only: same step, new ref) and the answer stays pending. The
 * next run_done resumes it again; it never fails an answer that is coming. */
export async function waitSkillPlanOn(
  ctx: ToolContext,
  plan: { id: string; steps: Array<Record<string, unknown>> },
  runStepId: string,
  runId: string,
): Promise<{ kind: string; data: unknown } | null> {
  // §21.1 rule 3: a waiting step reaches another wait only through active.
  const current = plan.steps.find((s) => s.id === runStepId);
  let base = plan.steps.map((s) => ({ ...s }));
  if (current && current.status !== "active") {
    base = base.map((s) => (s.id === runStepId ? { ...s, status: "active" } : s));
    await executeTool("update_task_plan", { plan_id: plan.id, steps: base }, ctx);
  }
  const steps = base.map((s) => {
    if (s.id !== runStepId) return s;
    const ref = (s.ref && typeof s.ref === "object" ? s.ref : {}) as Record<string, unknown>;
    return { ...s, status: "awaiting_run", ref: { ...ref, run_id: runId } };
  });
  const last = await executeTool("update_task_plan", { plan_id: plan.id, steps }, ctx);
  return last.kind === "plan" ? { kind: "plan", data: last.data } : null;
}
