// Suite H (ai-agents.md section 30.5): the chat function's HTTP handler,
// executed whole, for DF-01, DF-04, DF-11 and DF-16, and for the owner's
// demo sentence of 2026-12-04 (DEMO-1 model in force, DEMO-2 drifted).
//
// Section 30.1 T2: no test executed the handler, so skill -> router -> mode
// gate -> agent -> verifier -> plan was never run as one path. Here each
// scenario is posted to the handler in index.ts exactly as the browser posts
// it (src/hooks/useProjectChat.ts), over the DF fixtures' stub project and a
// scripted provider; the approval and the worker are the DF driver's
// (decision_flow.ts). What is asserted is what the handler did: the card and
// the plan it filed, the message it stored and what a reload returns, the
// telemetry and usage rows it wrote, the provider calls it made, and what a
// resume of a closed plan answers.
//
// Run normally, this file spawns ONE inner `deno test` of itself under a
// generated import map in which `serve` records the handler and
// `createClient` reaches the stub (harness/handler_flow.ts says why that is
// the only seam that needs no change to index.ts), and reports each inner
// case as a step. With SUITE_H_INNER=1 it is that inner run.
//
// Each scenario runs under two flag states: the values the deploy step sets
// (production lists only the V&V Analyst and the Experiment Designer), and
// every flag on with every agent granted (the Report Builder, the Policy
// Configurator and the Sentinel among them).
//
// The verifier is on the path in both states (VERIFIER_ENABLED is true in
// production), but the decision skill these four scenarios run offers no
// interpretation (skills/decision.ts: `interpretation: null`), so it never
// calls the provider and the verifier has no prose to judge here. That is
// asserted, not assumed: the provider is scripted with NO response, every
// call is recorded, and each scenario holds its fixture's model-call bound.

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  canonical,
  type Clauses,
  handlerMirrorParity,
  type HandlerFlow,
  type HandlerTurn,
  INNER_ENV,
  inState,
  recordCase,
  runInnerSuite,
  STATES,
  type FlagState,
} from "./harness/handler_flow.ts";
import {
  briefTexts,
  briefViolations,
  type DfFixture,
  loadFixtures,
  MODEL,
  NEW_VER,
  PROJECT,
  REFERENCE,
  THREAD,
  ungrounded,
  USER,
  VER,
} from "./harness/decision_flow.ts";
import type { DecisionBriefData } from "../../_shared/decisionBrief.ts";
import type { PlanStep } from "../planTools.ts";
import { MODE_NOTICE_TEXT } from "../modes.ts";
import { decideRun, parseRunChoice, resolveModelContext } from "../modelContext.ts";
import { AGENT_REPLICATIONS_DEFAULT_CAP } from "../experimentTools.ts";
import { WHATIF_RULE } from "../whatIf.ts";
import type { Row } from "./harness/stub_db.ts";

const EXPEDITE = "Expedite Shipments";
const BACKUP = "Activate Backup Supplier";
const SCENARIOS = ["DF-01", "DF-04", "DF-11", "DF-16"] as const;
type ScenarioId = (typeof SCENARIOS)[number];
/** The owner's demo sentence, with the model in force and with the project
 * drifted from it (see "the owner's demo sentence" below). */
const DEMO_SCENARIOS = ["DEMO-1 model in force", "DEMO-2 project drifted"] as const;
type DemoId = (typeof DEMO_SCENARIOS)[number];

const SEAM_CASE = "seam: the handler is index.ts's, and its access check refuses a stranger before anything runs";
const caseName = (id: string, state: FlagState) => `${id} · ${state.name}`;
/** Every inner case, in the order the inner run registers them. */
const CASES: string[] = [
  SEAM_CASE,
  ...STATES.flatMap((s) => SCENARIOS.map((id) => caseName(id, s))),
  ...STATES.flatMap((s) => DEMO_SCENARIOS.map((id) => caseName(id, s))),
];

// ── known defects (reported, never adjusted to) ─────────────────────────────

/** H-1: a resume that re-runs the plan's skill writes chat.request,
 * plan.step_changed and chat.reply rows, none of which names the skill.
 * H-2: in Ask mode the mode gate replaces the router decision's
 * `short_circuit: "skill:decide"` with "mode_ask" (modes.ts applyModeToRoute),
 * so no row of the turn names the skill that answered it. */
const KNOWN_RED: Record<ScenarioId, Record<string, string[]>> = {
  "DF-01": { "H-1": ["the resume turn's telemetry names the skill it re-ran"] },
  "DF-04": { "H-1": ["the resume turn's telemetry names the skill it re-ran"] },
  "DF-11": { "H-1": ["the resume turn's telemetry names the skill it re-ran"] },
  "DF-16": { "H-2": ["the ask turn's telemetry names the skill that answered"] },
};

// ── small readers ───────────────────────────────────────────────────────────

const payloadOf = (card: Row) => (card.payload ?? {}) as Record<string, unknown>;
const cardArms = (card: Row): string[] => ((payloadOf(card).arms ?? []) as Array<{ label: string }>).map((a) => a.label);
const sameSet = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const kinds = (parts: Array<{ kind: string }> | undefined) => (parts ?? []).map((p) => p.kind);
const briefsIn = (t: HandlerTurn) => t.parts.filter((p) => p.kind === "brief");
const recommendedOf = (b: DecisionBriefData | null) => (b ? b.arms.filter((a) => a.recommended).map((a) => a.label).sort() : []);
const armOf = (b: DecisionBriefData, label: string) => b.arms.find((a) => a.label === label);
const textOf = (t: HandlerTurn | null) =>
  t ? [t.reply, ...(t.brief ? [...briefTexts(t.brief), ...t.brief.arms.flatMap((a) => [a.label, a.verdict_text])] : [])].join("\n") : "";
const stepsOf = (h: HandlerFlow): PlanStep[] => (h.flow.plan?.steps ?? []) as PlanStep[];
const eventsOf = (t: HandlerTurn, kind: string) => t.events.filter((e) => e.event_kind === kind);
const routerOf = (t: HandlerTurn) => (eventsOf(t, "router.decision")[0]?.payload ?? {}) as Record<string, unknown>;
/** The answer: the newest resume that carried a brief. */
const answerOf = (h: HandlerFlow): HandlerTurn | null => [...h.turns].reverse().find((t) => t.kind === "resume" && t.brief) ?? null;

/** A row names a skill when its payload carries `skill:<id>` (the router's
 * short-circuit form) or a `skill` field equal to it. */
function namesSkill(e: Row, skill: string): boolean {
  const p = (e.payload ?? {}) as Record<string, unknown>;
  return JSON.stringify(p).includes(`"skill:${skill}"`) || p.skill === skill || p.skill_id === skill;
}

// ── what every scenario holds ───────────────────────────────────────────────

async function common(c: Clauses, h: HandlerFlow, fx: DfFixture): Promise<void> {
  // The reload: what list_chat_messages returns, mapped the way the browser
  // maps it, against the thread the user saw.
  const reloaded = await h.reload();
  const diff = (() => {
    if (reloaded.length !== h.local.length) return `reload has ${reloaded.length} message(s), the browser showed ${h.local.length}`;
    for (let i = 0; i < reloaded.length; i++) {
      const a = h.local[i], b = reloaded[i];
      if (a.role !== b.role || a.content !== b.content) return `message ${i + 1}: ${a.role} "${a.content.slice(0, 60)}" vs ${b.role} "${b.content.slice(0, 60)}"`;
      if (canonical(a.parts ?? []) !== canonical(b.parts ?? [])) return `message ${i + 1}: parts ${JSON.stringify(kinds(a.parts))} shown, ${JSON.stringify(kinds(b.parts))} reloaded`;
      if (canonical(a.toolCalls ?? []) !== canonical(b.toolCalls ?? [])) return `message ${i + 1}: tool calls differ`;
    }
    return "";
  })();
  c.check("the thread round-trips: a reload returns every message the user saw, parts included", diff === "", diff);

  const answered = h.turns.filter((t) => t.response.noop !== true);
  const unstored = answered.filter((t) =>
    t.response.persisted !== true || t.stored.length !== 1 || t.stored[0].role !== "assistant" ||
    t.stored[0].content !== t.reply || canonical(t.stored[0].parts) !== canonical(t.response.parts ?? [])
  );
  c.check(
    "every reply the handler answered is the message it stored, part for part",
    unstored.length === 0,
    unstored.map((t) => `${t.kind}: persisted ${t.response.persisted}, stored ${t.stored.length} row(s) with parts ${JSON.stringify(t.stored.map((s) => kinds(s.parts as Array<{ kind: string }>)))} for ${JSON.stringify(kinds(t.parts))}`).join("; "),
  );

  // A card's message is stored WITH its card.
  for (const t of h.turns.filter((x) => x.parts.some((p) => p.kind === "proposal"))) {
    const pid = String((t.parts.find((p) => p.kind === "proposal")?.data as Row | undefined)?.proposal_id ?? "");
    const row = t.stored[0];
    c.check(
      "the message that filed a card is stored with its proposal part and the card's id",
      !!row && String(row.proposal_id) === pid && (row.parts as Array<{ kind: string; data: Row }>).some((p) => p.kind === "proposal" && String(p.data.proposal_id) === pid) &&
        h.flow.cards.some((card) => String(card.id) === pid),
      `row ${JSON.stringify({ proposal_id: row?.proposal_id, parts: kinds(row?.parts as Array<{ kind: string }>) })}, part ${pid}`,
    );
  }

  // Telemetry and usage: each request's rows are attributed, and a skill
  // turn's rows say which skill answered.
  for (const t of h.turns) {
    const rows = [...t.events, ...t.usage];
    const loose = rows.filter((r) => t.requestIds.length !== 1 || String(r.user_id) !== USER || String(r.project_id) !== PROJECT || (r.event_kind !== undefined && String(r.thread_id) !== THREAD));
    c.check(
      "every row a request wrote names its one request, the user, the project and (telemetry) the thread",
      rows.length > 0 && loose.length === 0,
      `${t.kind}: ${rows.length} row(s), request ids ${JSON.stringify(t.requestIds)}, unattributed ${loose.length}`,
    );
  }
  for (const t of h.turns.filter((x) => x.kind === "ask")) {
    c.check("every ask turn writes its ai_usage_logs row", t.usage.length === 1 && t.usage[0].status === "success", `${t.usage.length} row(s): ${JSON.stringify(t.usage.map((u) => u.status))}`);
  }
  for (const t of h.turns.filter((x) => x.ranSkill)) {
    const name = t.kind === "ask" ? "the ask turn's telemetry names the skill that answered" : "the resume turn's telemetry names the skill it re-ran";
    c.check(name, t.events.some((e) => namesSkill(e, t.ranSkill!)), `skill ${t.ranSkill}; rows: ${t.events.map((e) => `${e.event_kind} ${JSON.stringify(e.payload)}`).join(" | ")}`);
  }

  c.check(`at most ${Math.min(1, fx.expect.model_calls)} model call(s)`, h.modelCalls <= Math.min(1, fx.expect.model_calls), `${h.modelCalls}: ${JSON.stringify(h.providerUrls)}`);

  // What a reload shows is grounded: every printed figure is a stub row's.
  const grounded = h.flow.groundedFigures();
  for (const m of reloaded.filter((x) => x.role === "assistant")) {
    const brief = m.parts?.find((x) => x.kind === "brief")?.data as DecisionBriefData | undefined;
    const loose = [m.content, ...(brief ? briefTexts(brief) : [])].flatMap((text) => ungrounded(h.flow, text, grounded));
    c.check("every printed figure is a stub row's", loose.length === 0, `not in any row: ${[...new Set(loose)].join(", ")}`);
    if (brief) c.check("every brief holds its invariants", briefViolations(brief).length === 0, briefViolations(brief).join("; "));
  }
  c.check(
    "no run row exists that an approval did not start",
    h.flow.runs.every((r) => h.flow.startedByApproval.has(String(r.id))) && h.flow.runsAtApproval.every((n, i) => i > 0 || n === 0),
    `runs ${h.flow.runs.length}, started by approvals ${h.flow.startedByApproval.size}`,
  );
}

/** N3, the server's half: a resume of a plan already closed changes nothing. */
async function checkNoop(c: Clauses, h: HandlerFlow): Promise<void> {
  const planId = String(h.flow.plan?.id ?? "");
  c.check("the plan is closed before the second completion event", !!planId && h.flow.plan?.status !== "active", `plan ${h.flow.plan?.status}`);
  const before = { cards: h.flow.cards.length, runs: h.flow.runs.length, stored: h.stored.length, calls: h.modelCalls, plan: canonical(h.flow.plan) };
  const n = await h.resume(planId);
  c.check(
    "N3 server half: a resume of the closed plan is answered noop - no reply, no part, nothing stored, nothing run",
    n.response.noop === true && n.reply === "" && n.parts.length === 0 && n.response.persisted !== true && n.stored.length === 0 &&
      h.stored.length === before.stored && h.modelCalls === before.calls && h.flow.cards.length === before.cards &&
      h.flow.runs.length === before.runs && canonical(h.flow.plan) === before.plan,
    JSON.stringify({ response: n.response, stored: n.stored.length, calls: h.modelCalls - before.calls }),
  );
}

// ── the scenarios ───────────────────────────────────────────────────────────

type Driver = (c: Clauses, h: HandlerFlow, fx: DfFixture) => Promise<void>;

const DRIVERS: Record<ScenarioId, Driver> = {
  async "DF-01"(c, h, fx) {
    const ask = await h.ask(fx.utterance);
    const r = routerOf(ask);
    c.check(
      "the skill routes before the router: the decision is the skill's, to the Experiment Designer, with no classifier call",
      ask.ranSkill === "decide" && r.short_circuit === "skill:decide" && r.agent_id === "experiment-designer" && r.route === "artifact" && ask.providerCalls === 0,
      `ran ${ask.ranSkill}; router ${JSON.stringify(r)}; ${ask.providerCalls} provider call(s)`,
    );
    const card = h.flow.cards[0];
    c.check(
      "the ask files one card (no response and each playbook) and one plan",
      h.flow.cards.length === 1 && sameSet(cardArms(card), [REFERENCE, EXPEDITE, BACKUP]) && sameSet(kinds(ask.parts), ["proposal", "short", "plan"]) &&
        canonical(h.flow.planStatuses()) === canonical({ check: "done", run: "awaiting_approval", answer: "pending" }),
      `${h.flow.cards.length} card(s) ${JSON.stringify(h.flow.cards.map(cardArms))}; parts ${JSON.stringify(kinds(ask.parts))}; plan ${JSON.stringify(h.flow.planStatuses())}`,
    );
    c.check("the card follows the Validated Model", payloadOf(card ?? {}).validated_model_id === MODEL);
    c.check("no run before the approval", h.flow.runs.length === 0, `${h.flow.runs.length} run(s)`);

    const applied = await h.flow.finish();
    c.check(
      "the approval starts one run per arm, on one seed, each following the model",
      !!applied?.ok && h.flow.runs.length === 3 && new Set(h.flow.runs.map((x) => x.seed)).size === 1 && h.flow.runs.every((x) => x.model_validation_id === MODEL),
      `${applied?.code ?? ""} ${h.flow.runs.length} run(s)`,
    );
    const answer = answerOf(h);
    c.check(
      "the resume answers with exactly one brief part",
      !!answer && briefsIn(answer).length === 1 && h.turns.filter((t) => t.kind === "resume" && t.brief).length === 1,
      answer ? JSON.stringify(kinds(answer.parts)) : "no resume carried a brief",
    );
    const b = answer?.brief ?? null;
    c.check(`the outcome is ${fx.expect.outcome}, recommending ${fx.expect.recommended_arm}`, b?.outcome === fx.expect.outcome && sameSet(recommendedOf(b), [String(fx.expect.recommended_arm)]), `${b?.outcome} ${JSON.stringify(recommendedOf(b))}`);
    for (const l of fx.expect.labels ?? []) c.check(`says "${l}"`, textOf(answer).includes(l), textOf(answer).slice(0, 300));
    c.check("the plan closes done", h.flow.plan?.status === "done" && canonical(h.flow.planStatuses()) === canonical(fx.expect.plan_statuses), `${h.flow.plan?.status} ${JSON.stringify(h.flow.planStatuses())}`);
    c.check("the verifier has no prose to judge: no interpretation, no evidence part", !b?.interpretation && !h.turns.some((t) => t.parts.some((p) => p.kind === "evidence")));
    await checkNoop(c, h);
  },

  async "DF-04"(c, h, fx) {
    const first = await h.ask(fx.utterance);
    c.check(
      "no Validated Model: no card, the validation offer",
      h.flow.cards.length === 0 && !h.flow.plan && /Run & Validate/.test(first.reply) && /run it anyway as exploratory/.test(first.reply) && first.ranSkill === "decide",
      first.reply.slice(0, 300),
    );
    const step = await h.ask(fx.steps![0]);
    c.check(
      "run it anyway as exploratory: the card is labelled",
      h.flow.cards.length === 1 && payloadOf(h.flow.cards[0]).run_mode === "exploratory" && /EXPLORATORY/.test(step.reply) && step.parts.some((p) => p.kind === "proposal"),
      `${h.flow.cards.length} card(s), run_mode ${payloadOf(h.flow.cards[0] ?? {}).run_mode}: ${step.reply.slice(0, 200)}`,
    );
    const applied = await h.flow.finish();
    c.check(`the approval starts ${fx.expect.runs} runs, none following a model`, !!applied?.ok && h.flow.runs.length === fx.expect.runs && h.flow.runs.every((x) => !x.model_validation_id), `${h.flow.runs.length} run(s)`);
    const answer = answerOf(h);
    const b = answer?.brief ?? null;
    c.check("the resume answers with exactly one brief part", !!answer && briefsIn(answer).length === 1, answer ? JSON.stringify(kinds(answer.parts)) : "no brief");
    c.check("EXPLORATORY in the brief", b?.trust.mode === "exploratory" && /EXPLORATORY/.test(b.trust.text), b?.trust.text ?? "");
    c.check(`the outcome is ${fx.expect.outcome}, recommending ${fx.expect.recommended_arm}`, b?.outcome === fx.expect.outcome && sameSet(recommendedOf(b), [String(fx.expect.recommended_arm)]), `${b?.outcome} ${JSON.stringify(recommendedOf(b))}`);
    for (const l of fx.expect.labels ?? []) c.check(`says "${l}"`, textOf(answer).includes(l), textOf(answer).slice(0, 300));
    c.check("the plan closes done", h.flow.plan?.status === "done" && canonical(h.flow.planStatuses()) === canonical(fx.expect.plan_statuses), `${h.flow.plan?.status} ${JSON.stringify(h.flow.planStatuses())}`);
    await checkNoop(c, h);
  },

  async "DF-11"(c, h, fx) {
    await h.ask(fx.utterance);
    c.check("the ask files one card and one plan", h.flow.cards.length === 1 && !!h.flow.plan, `${h.flow.cards.length} card(s)`);
    const applied = await h.flow.finish();
    c.check("the approval starts three runs", !!applied?.ok && h.flow.runs.length === 3, `${h.flow.runs.length} run(s)`);
    const answer = answerOf(h);
    const b = answer?.brief ?? null;
    c.check("the resume answers with exactly one brief part", !!answer && briefsIn(answer).length === 1, answer ? JSON.stringify(kinds(answer.parts)) : "no brief");
    c.check("the study is incomplete and recommends nothing", b?.outcome === "incomplete" && recommendedOf(b).length === 0 && !textOf(answer).includes("Recommend:"), `${b?.outcome} ${JSON.stringify(recommendedOf(b))}`);
    c.check("the failed arm is named and shown as failed", !!b && armOf(b, EXPEDITE)?.state === "failed" && (answer?.reply ?? "").includes(`${EXPEDITE} did not finish`), answer?.reply.slice(0, 300) ?? "");
    c.check("the finished arms are shown as measured", !!b && [REFERENCE, BACKUP].every((l) => !!armOf(b, l)?.value?.text));
    for (const l of fx.expect.labels ?? []) c.check(`says "${l}"`, textOf(answer).includes(l), textOf(answer).slice(0, 300));
    const run = stepsOf(h).find((s) => s.id === "run"), ans = stepsOf(h).find((s) => s.id === "answer");
    c.check(
      "the run step carries the failure and names the arm; the answer step is done",
      run?.status === "failed" && (run.note ?? "").includes(EXPEDITE) && ans?.status === "done",
      `run ${run?.status} "${run?.note}"; answer ${ans?.status}`,
    );
    c.check("no further card is filed by the answer", h.flow.cards.length === 1, `${h.flow.cards.length} card(s)`);
    await checkNoop(c, h);
  },

  async "DF-16"(c, h, fx) {
    const t = await h.ask(fx.utterance);
    c.check("Ask mode: no card, no plan, no run", h.flow.cards.length === 0 && !h.flow.plan && h.flow.runs.length === 0, `${h.flow.cards.length} card(s), plan ${!!h.flow.plan}`);
    for (const l of fx.expect.labels ?? []) c.check(`says "${l}"`, t.reply.includes(l), t.reply.slice(0, 300));
    const notice = t.parts.find((p) => p.kind === "mode_notice")?.data as Row | undefined;
    c.check(
      "the server appends the mode notice and its part, after the skill's answer",
      t.reply.endsWith(MODE_NOTICE_TEXT) && t.reply.length > MODE_NOTICE_TEXT.length && notice?.blocked_agent_id === "experiment-designer" &&
        t.parts[t.parts.length - 1]?.kind === "mode_notice",
      `${JSON.stringify(kinds(t.parts))}; ${JSON.stringify(notice ?? null)}`,
    );
    const r = routerOf(t);
    const blocked = (eventsOf(t, "mode.blocked_intent")[0]?.payload ?? null) as Row | null;
    c.check(
      "the mode gate subtracts the Designer the skill routed to",
      t.ranSkill === "decide" && r.route === "advisory" && r.agent_id === null && blocked?.agent_id === "experiment-designer" && blocked?.mode === "ask",
      `ran ${t.ranSkill}; router ${JSON.stringify(r)}; blocked ${JSON.stringify(blocked)}`,
    );
  },
};

// ── the owner's demo sentence (2026-12-04) ──────────────────────────────────
//
// Typed in production on the project "demo - control unit supply network",
// which has a Validated Model. It says neither "what if" nor "?", so no
// skill read it: the LLM tool loop drafted the run itself (5 replications,
// the chat's exploratory cap, not the model's protocol) and wrote its own
// prose about the drift. These two cases send the EXACT sentence through the
// handler: the deterministic what-if skill must claim it and follow the
// model, and with drift the reply must be decideRun's stop, word for word,
// after which "run as validated" files the card that follows the model.

const DEMO_SENTENCE = "if there are a disruption with supplier S-FAST at week 30, disruption last 2 weeks, what are impacts";
const DEMO_SUPPLIER: Row = { project_id: PROJECT, supplier_id: "S-FAST", name: "Fast Components", capacity_per_week: 900, reliability_score: 0.9 };
/** The model's protocol count: neither the fixture's default (3) nor the
 * LLM path's cap (AGENT_REPLICATIONS_DEFAULT_CAP), so a card carrying it
 * followed the protocol and nothing else. */
const DEMO_PROTOCOL_REPS = 8;
/** What the sentence states, as the card must carry it. No size is stated,
 * so the effect is the engine's own reading of an event with none: the full
 * outage (`project_map._map_events` reads a missing magnitude_pct as 100;
 * `disruptionRules.ts` and the Lab's new event restate WHATIF_RULE.full_outage_pct). */
const DEMO_EVENT = {
  target: "supplier:S-FAST", target_type: "node", start_day: 30 * 7, duration_days: 2 * 7, magnitude_pct: WHATIF_RULE.full_outage_pct,
};
/** The default the reply must name, because the sentence states no size (T2). */
const DEMO_DEFAULT_SAID = "I assumed a full outage";

function demoFixture(base: DfFixture, id: DemoId): DfFixture {
  const drifted = id === "DEMO-2 project drifted";
  return {
    ...structuredClone(base),
    id,
    title: `The owner's demo sentence, ${drifted ? "project drifted from the model" : "model in force"}`,
    description: "The exact sentence typed in production on a project with a Validated Model.",
    project: { variant: drifted ? "policy_drift" : "validated", protocol_replications: DEMO_PROTOCOL_REPS },
    utterance: DEMO_SENTENCE,
    disruption: { supplier: "S-FAST", start_week: 30, duration_weeks: 2 },
    arms: [],
    steps: drifted ? ["run as validated"] : undefined,
    expect: { outcome: drifted ? "needs_choice" : "proposed", cards: 1, runs: 0, model_calls: 0, plan_statuses: null },
    known_red: undefined,
    pending_package: undefined,
    extra: undefined,
  };
}

/** The deterministic skill answered the turn: no classifier, no tool loop. */
function claimedByWhatIf(c: Clauses, t: HandlerTurn, what: string): void {
  const r = routerOf(t);
  const loop = t.tools.filter((x) => x.name !== "draft_experiment_spec");
  c.check(
    `${what}: the what-if skill claims it before the router - no classifier call, no LLM tool loop`,
    t.ranSkill === "whatif" && r.short_circuit === "skill:whatif" && r.agent_id === "experiment-designer" && t.providerCalls === 0 && loop.length === 0,
    `ran ${t.ranSkill}; router ${JSON.stringify(r)}; ${t.providerCalls} provider call(s); tools ${JSON.stringify(t.tools.map((x) => x.name))}; reply ${t.reply.slice(0, 200)}`,
  );
}

/** The one card follows the model: its id, its policy version, its protocol's replications. */
function cardFollowsModel(c: Clauses, h: HandlerFlow, what: string): void {
  const card = h.flow.cards[0];
  const p = card ? payloadOf(card) : {};
  const sc = (p.new_scenario ?? {}) as Row;
  c.check(
    `${what}: one card, following the Validated Model with its protocol's ${DEMO_PROTOCOL_REPS} replications (not the chat's cap of ${AGENT_REPLICATIONS_DEFAULT_CAP})`,
    h.flow.cards.length === 1 && p.validated_model_id === MODEL && p.run_mode === undefined && p.policy_version_id === VER &&
      p.replications === DEMO_PROTOCOL_REPS && ((p.deviations ?? []) as unknown[]).length === 0,
    `${h.flow.cards.length} card(s); ${JSON.stringify({ model: p.validated_model_id, run_mode: p.run_mode, version: p.policy_version_id, reps: p.replications, deviations: p.deviations })}`,
  );
  c.check(
    `${what}: the card disrupts S-FAST from week 30 for 2 weeks, as a full outage`,
    canonical(sc.disruption_schedule) === canonical([DEMO_EVENT]),
    JSON.stringify(sc.disruption_schedule ?? null),
  );
  c.check(`${what}: no run before the approval`, h.flow.runs.length === 0, `${h.flow.runs.length} run(s)`);
}

type DemoDriver = (c: Clauses, h: HandlerFlow) => Promise<void>;

const DEMO_DRIVERS: Record<DemoId, DemoDriver> = {
  async "DEMO-1 model in force"(c, h) {
    const ask = await h.ask(DEMO_SENTENCE);
    claimedByWhatIf(c, ask, "the owner's sentence");
    cardFollowsModel(c, h, "the owner's sentence");
    c.check(
      "the reply names the full-outage default it took, because the sentence states no size",
      ask.reply.includes(DEMO_DEFAULT_SAID) && ask.parts.some((p) => p.kind === "proposal"),
      ask.reply,
    );
  },

  async "DEMO-2 project drifted"(c, h) {
    const ask = await h.ask(DEMO_SENTENCE);
    claimedByWhatIf(c, ask, "the owner's sentence");
    // The stop is decideRun's, computed here from the same stub project.
    const model = await resolveModelContext(h.flow.ctx, DEMO_SENTENCE);
    const stop = decideRun(model, parseRunChoice(DEMO_SENTENCE));
    c.check(
      "the project drifted from the model: the reply is decideRun's stop, word for word, and nothing is filed",
      stop.kind === "stop" && stop.code === "needs_choice" && ask.reply === stop.message && h.flow.cards.length === 0 &&
        !ask.parts.some((p) => p.kind === "proposal"),
      `decideRun ${JSON.stringify(stop)}; reply ${JSON.stringify(ask.reply)}; ${h.flow.cards.length} card(s)`,
    );
    const choice = await h.ask("run as validated");
    claimedByWhatIf(c, choice, "run as validated");
    cardFollowsModel(c, h, "run as validated");
    const follow = decideRun(model, parseRunChoice(`${DEMO_SENTENCE} — run as validated`));
    c.check(
      "run as validated: the card binds the model's policy version, not the newer one, and the reply says so",
      follow.kind === "follow" && !!follow.note && choice.reply.includes(follow.note) &&
        payloadOf(h.flow.cards[0] ?? {}).policy_version_id !== NEW_VER,
      `decideRun ${JSON.stringify(follow)}; reply ${choice.reply.slice(0, 400)}`,
    );
  },
};

// ── the inner run: the cases ────────────────────────────────────────────────

if (Deno.env.get(INNER_ENV) === "1") {
  const FIXTURES = await loadFixtures();
  const fixture = (id: string) => {
    const fx = FIXTURES.find((f) => f.id === id);
    if (!fx) throw new Error(`suite H: no DF fixture ${id}`);
    return fx;
  };

  Deno.test(SEAM_CASE, async () => {
    await recordCase(SEAM_CASE, {}, async (c) => {
      const fx = fixture("DF-01");
      await inState(STATES[0], fx, [], async (h) => {
        const stranger = "99999999-9999-4999-8999-999999999990";
        const res = await h.post({
          mode: "tools", projectId: PROJECT, agentId: fx.persona, message: fx.utterance, conversationHistory: [],
          userId: stranger, userEmail: "b@example.com", model: "gpt-5", threadId: THREAD,
        });
        c.check(
          "a stranger is refused by the real access check, before telemetry, the skill, the store or the provider",
          res.type === "FORBIDDEN" && h.events.length === 0 && h.stored.length === 0 && h.flow.cards.length === 0 && h.modelCalls === 0 &&
            h.rpcCalls.length === 1 && h.rpcCalls[0].fn === "get_project_dataset_counts" && h.rpcCalls[0].key === "anon-key",
          `${JSON.stringify(res)}; rpc ${JSON.stringify(h.rpcCalls)}`,
        );
        const ok = await h.ask(fx.utterance);
        c.check(
          "the project's own user is served, on the service-role client after the anon access check",
          ok.response.persisted === true && h.rpcCalls.some((x) => x.fn === "get_my_capabilities" && x.key === "service-role-key"),
          JSON.stringify(h.rpcCalls.slice(1, 4)),
        );
      });
    });
  });

  for (const state of STATES) {
    for (const id of SCENARIOS) {
      const name = caseName(id, state);
      Deno.test(name, async () => {
        await recordCase(name, KNOWN_RED[id], async (c) => {
          const fx = fixture(id);
          await inState(state, fx, [], async (h) => {
            await DRIVERS[id](c, h, fx);
            await common(c, h, fx);
          });
        });
      });
    }
  }

  for (const state of STATES) {
    for (const id of DEMO_SCENARIOS) {
      const name = caseName(id, state);
      Deno.test(name, async () => {
        await recordCase(name, {}, async (c) => {
          const fx = demoFixture(fixture("DF-01"), id);
          await inState(state, fx, [], async (h) => {
            // The demo project's supplier, beside the fixture's S1.
            h.flow.tables.suppliers.push(structuredClone(DEMO_SUPPLIER));
            await DEMO_DRIVERS[id](c, h);
            await common(c, h, fx);
          });
        });
      });
    }
  }
} else {
  // ── the outer run ─────────────────────────────────────────────────────────

  Deno.test("suite H: the browser lines the harness restates are still in the source", async () => {
    assertEquals(await handlerMirrorParity(), []);
  });

  Deno.test("suite H: the chat handler, executed whole under the seam (one inner run)", async (t) => {
    const run = await runInnerSuite(new URL(import.meta.url));
    const tail = `\n--- inner run (exit ${run.code}) ---\n${run.stdout.slice(-6000)}\n${run.stderr.slice(-3000)}`;
    for (const name of CASES) {
      await t.step(name, () => {
        const rec = run.report.find((r) => r.name === name);
        assert(rec !== undefined, `the inner run never reported "${name}"${tail}`);
        assert(rec.ok, `${rec.error}\n--- clauses ---\n${rec.clauses.map((x) => `${x.ok ? "ok  " : "FAIL"} ${x.name}${x.ok ? "" : `: ${x.detail}`}`).join("\n")}`);
      });
    }
    await t.step("the inner run ran exactly these cases and exited 0", () => {
      assertEquals(run.report.map((r) => r.name).sort(), [...CASES].sort(), tail);
      assert(run.code === 0, `inner run exit ${run.code}${tail}`);
    });
  });
}
