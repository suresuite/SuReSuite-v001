// Suite DF - the decision flow, end to end (ai-agents.md section 30.5).
//
// Each scenario DF-01..DF-26 is a fixture under fixtures/decision/df-NN-*.json
// driven through the real handlers by harness/decision_flow.ts: the skill
// turn, the filed card, the approval, agent-apply's apply path over the stub,
// the worker's result on each run row, the resume, the answer. Written from
// the specification by a tester who did not build the skill.
//
// HOW A SCENARIO STATES A FINDING. Every "must hold" cell is one or more named
// clauses. A clause the build does not meet stays in place and the fixture
// marks it `known_red: {<defect id>: [clause, ...]}`: the scenario passes while
// exactly those clauses fail, and FAILS the day one of them passes while still
// marked - so a fix is noticed and the mark removed. A clause that waits on a
// package not yet built is listed under `pending_package` with its owner and
// is not evaluated; the suite prints the list and fails on an owner-less entry.
//
// Besides its own cell, EVERY scenario holds four invariants (section 30.4):
// each brief holds `briefViolations`; every number printed in a reply or a
// brief is a stub row's (through the reply's own formatter) or a stated
// structural number; no run row exists that an approval did not start; and
// at most one provider call is made from the question to the answer.

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  type ApplyRecord,
  BASE_RUN,
  BASELINE,
  briefTexts,
  briefViolations,
  type DfExpect,
  type DfFixture,
  Flow,
  FLOW_ENV,
  loadFixtures,
  mirrorParity,
  MODEL,
  NEW_DATASET,
  NEW_VER,
  REFERENCE,
  type TurnRecord,
  ungrounded,
  VER,
  withEnv,
} from "./harness/decision_flow.ts";
import { oracle, type OracleArm } from "./harness/decision_oracle.ts";
import { matchSkill } from "../skills/index.ts";
import type { PlanStep } from "../planTools.ts";
import type { DecisionBriefData } from "../../_shared/decisionBrief.ts";
import type { Row } from "./harness/stub_db.ts";
import { executeTool } from "../tools.ts"; // DF-22: the Sentinel's own tools
import { EVERY_FLAG, everyFlagOn, productionFlags, withFlags } from "./harness/production_flags.ts"; // DF-04, DF-23 (WP D.4)
import { AGENT_PRECEDENCE, resolveRoutedUtterance } from "../router.ts"; // DF-04, DF-23 (WP D.4)

const FIXTURES = await loadFixtures();
const EXPEDITE = "Expedite Shipments";
const BACKUP = "Activate Backup Supplier";
const VALIDATED_DATASET = "77777777-7777-4777-8777-777777777701";
const EXPLORATORY_SAID = /not a validated result/gi;

// ── clauses ─────────────────────────────────────────────────────────────────

class Clauses {
  readonly results: Array<{ name: string; ok: boolean; detail: string }> = [];
  constructor(readonly fx: DfFixture) {}
  check(name: string, ok: boolean, detail = ""): boolean {
    this.results.push({ name, ok, detail });
    return ok;
  }
  settle(): void {
    const marked = new Set(Object.values(this.fx.known_red ?? {}).flat());
    const failing = this.results.filter((r) => !r.ok);
    const failingNames = new Set(failing.map((r) => r.name));
    const evaluated = new Set(this.results.map((r) => r.name));
    const unexpected = failing.filter((r) => !marked.has(r.name));
    const nowGreen = [...marked].filter((n) => evaluated.has(n) && !failingNames.has(n));
    const unknown = [...marked].filter((n) => !evaluated.has(n));
    assert(
      unexpected.length === 0,
      `${this.fx.id} fails ${unexpected.length} clause(s):\n${unexpected.map((r) => `  - ${r.name}${r.detail ? `: ${r.detail}` : ""}`).join("\n")}`,
    );
    assert(nowGreen.length === 0, `${this.fx.id}: marked known_red but now holds - remove the mark: ${nowGreen.join("; ")}`);
    assert(unknown.length === 0, `${this.fx.id}: known_red names a clause this scenario never checks: ${unknown.join("; ")}`);
  }
}

// ── small readers ───────────────────────────────────────────────────────────

const steps = (flow: Flow): PlanStep[] => (flow.plan?.steps ?? []) as PlanStep[];
const stepOf = (flow: Flow, id: string) => steps(flow).find((s) => s.id === id);
const payloadOf = (card: Row) => (card.payload ?? {}) as Record<string, unknown>;
function cardArms(card: Row): string[] {
  const arms = payloadOf(card).arms as Array<{ label: string }> | undefined;
  return arms ? arms.map((a) => a.label) : [];
}
/** What a reader sees of a turn: the reply, and every printed string of its
 * brief - its texts, and each arm's label and verdict word. */
const textOf = (t: TurnRecord | null) =>
  t ? [t.reply, ...(t.brief ? [...briefTexts(t.brief), ...t.brief.arms.flatMap((a) => [a.label, a.verdict_text])] : [])].join("\n") : "";
const recommendedOf = (b: DecisionBriefData | null) => (b ? b.arms.filter((a) => a.recommended).map((a) => a.label).sort() : []);
const armOf = (b: DecisionBriefData, label: string) => b.arms.find((a) => a.label === label);
const sameSet = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/** The independent oracle's verdict on the runs the brief read. */
function oracleOn(flow: Flow, b: DecisionBriefData) {
  const k = b.question.kpi.key;
  const costOf = (label: string) => {
    const pb = flow.tables.recovery_playbooks.find((p) => String(p.name) === label);
    const c = Number((pb?.config as Row | undefined)?.cost_cap ?? NaN);
    return Number.isFinite(c) ? c : null;
  };
  const armFor = (label: string): OracleArm => {
    const a = armOf(b, label)!;
    const rid = a.value?.run_id ?? flow.armRuns.get(label) ?? "";
    return { label, cost: costOf(label), failed: a.state === "failed", reps: a.state === "failed" ? new Map() : flow.repsOf(rid, k) };
  };
  const ref = b.arms.find((a) => a.role === "reference")!;
  return oracle({
    lowerIsBetter: b.question.kpi.lower_is_better,
    reference: armFor(ref.label),
    strategies: b.arms.filter((a) => a.role === "strategy").map((a) => armFor(a.label)),
    target: b.question.target ? { op: b.question.target.op, value: b.question.target.raw } : null,
  });
}

/** K4: the waiting step keeps the card it was approved from and waits on
 * one of that card's runs - what the process line reads to say "n of N". */
function checkK4(c: Clauses, flow: Flow, cardId: string, when: string): void {
  const waiting = steps(flow).find((s) => s.status === "awaiting_run");
  const card = flow.tables.proposals.find((p) => String(p.id) === cardId);
  const ar = (card?.applied_result ?? {}) as { run_id?: string; arms?: Array<{ run_id: string }> };
  const ids = ar.arms ? ar.arms.map((a) => a.run_id) : [ar.run_id];
  c.check(
    "K4: the waiting step keeps its card and waits on one of the card's runs",
    !!waiting && waiting.ref?.proposal_id === cardId && ids.includes(waiting.ref?.run_id ?? ""),
    `${when}: step ${JSON.stringify(waiting ?? null)}; card runs ${JSON.stringify(ids)}`,
  );
}

// ── the invariants every scenario holds ─────────────────────────────────────

function common(c: Clauses, flow: Flow, answer: TurnRecord | null, expect: Partial<DfExpect>, p = "", extra: string[] = []): void {
  for (const t of flow.turns) {
    if (t.brief) c.check(`${p}every brief holds its invariants`, briefViolations(t.brief).length === 0, briefViolations(t.brief).join("; "));
  }
  const grounded = flow.groundedFigures();
  for (const m of flow.posted) {
    const brief = m.parts.find((x) => x.kind === "brief")?.data as DecisionBriefData | undefined;
    const loose = [m.content, ...(brief ? briefTexts(brief) : [])].flatMap((t) => ungrounded(flow, t, grounded));
    c.check(`${p}every printed figure is a stub row's`, loose.length === 0, `not in any row: ${[...new Set(loose)].join(", ")}`);
  }
  c.check(
    `${p}no run row exists that an approval did not start`,
    flow.runs.every((r) => flow.startedByApproval.has(String(r.id))) && flow.runsAtApproval.every((n, i) => i > 0 || n === 0),
    `runs ${flow.runs.length}, started by approvals ${flow.startedByApproval.size}, at approvals ${JSON.stringify(flow.runsAtApproval)}`,
  );
  c.check(`${p}at most one model call`, flow.modelCalls <= Math.min(1, expect.model_calls ?? 1), `${flow.modelCalls} calls`);

  if (expect.outcome !== undefined && expect.outcome !== "any") {
    const got = answer?.brief?.outcome ?? answer?.outcome ?? null;
    c.check(`${p}the outcome is ${expect.outcome}`, got === expect.outcome, `got ${got}`);
  }
  if (expect.cards !== undefined) c.check(`${p}cards: ${expect.cards}`, flow.cards.length === expect.cards, `got ${flow.cards.length}`);
  if (expect.runs !== undefined) c.check(`${p}runs: ${expect.runs}`, flow.runs.length === expect.runs, `got ${flow.runs.length}`);
  if (expect.recommended_arm !== undefined) {
    const want = expect.recommended_arm === null ? [] : [expect.recommended_arm].flat();
    c.check(`${p}the recommended arm`, sameSet(recommendedOf(answer?.brief ?? null), want), `got ${JSON.stringify(recommendedOf(answer?.brief ?? null))}`);
  }
  const said = [textOf(answer), ...extra].join("\n");
  for (const l of expect.labels ?? []) c.check(`${p}says "${l}"`, said.includes(l), said.slice(0, 400));
  for (const l of expect.forbidden ?? []) c.check(`${p}never says "${l}"`, !textOf(answer).includes(l));
  if (expect.plan_statuses !== undefined) {
    const got = flow.plan ? flow.planStatuses() : null;
    c.check(`${p}the plan's steps`, JSON.stringify(got) === JSON.stringify(expect.plan_statuses), JSON.stringify(got));
  }
}

/** The brief is the rule's: the oracle, written blind to the skill, agrees. */
function checkOracle(c: Clauses, flow: Flow, b: DecisionBriefData | null, p = ""): void {
  if (!b || b.outcome === "impact_only") return;
  const o = oracleOn(flow, b);
  c.check(`${p}the independent oracle agrees`, o.outcome === b.outcome && sameSet(o.recommended, recommendedOf(b)), `oracle ${o.outcome} ${JSON.stringify(o.recommended)}`);
}

function sameBrief(a: DecisionBriefData, b: DecisionBriefData): string[] {
  const view = (x: DecisionBriefData) => ({
    outcome: x.outcome, headline: x.headline, reason: x.reason, trust: x.trust.text, reps: x.trust.replications,
    figures: x.figures.map((f) => `${f.label}:${f.text}`),
    arms: x.arms.map((a) => [a.label, a.verdict, a.value?.text, a.delta?.text, a.stated_cost?.text, a.recommended]),
  });
  const va = view(a), vb = view(b);
  return Object.keys(va).filter((k) => JSON.stringify(va[k as keyof typeof va]) !== JSON.stringify(vb[k as keyof typeof vb]));
}

async function branch(fx: DfFixture, over: Partial<DfFixture>, body: (f: Flow) => Promise<void>): Promise<Flow> {
  const f = await Flow.start({ ...structuredClone(fx), ...over } as DfFixture);
  try {
    await body(f);
  } finally {
    f.close();
  }
  return f;
}

/** The answer turn: the newest turn that carries a brief, else the last. */
const answerOf = (f: Flow): TurnRecord | null => [...f.turns].reverse().find((t) => t.brief) ?? f.turns[f.turns.length - 1] ?? null;

// ── WP D.4: a brief's follow-ups, under the two flag states ─────────────────

/** The flag states DF-04 and DF-23 hold their report clauses under: the
 * values the deploy step sets (the Report Builder is not among its agents),
 * and every flag on with the account granted the Report Builder. */
const D4_STATES: ReadonlyArray<{ name: string; flags: () => Record<string, string>; grants: string[] }> = [
  { name: "production flags", flags: () => productionFlags(), grants: [] },
  { name: "all-on", flags: () => everyFlagOn(AGENT_PRECEDENCE), grants: ["report-builder"] },
];

/** A fresh thread of the scenario under one flag state: every flag the
 * function reads is cleared first, so a state means what its name says. */
function inD4State<T>(state: (typeof D4_STATES)[number], fx: DfFixture, body: (f: Flow) => Promise<T>): Promise<Flow> {
  return withFlags(state.flags(), () => branch(fx, { grants: state.grants }, async (f) => void (await body(f))), EVERY_FLAG);
}

/** The study's finished runs, as the brief names them. */
const studyRunsOf = (b: DecisionBriefData): string[] =>
  b.arms.filter((a) => a.state === "done" && a.value?.run_id).map((a) => String(a.value!.run_id));
const fullIdsIn = (t: string): string[] => [...new Set((t.match(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g) ?? []))];
/** Decision-report cards the thread holds (the `cards` reader counts specs). */
const reportCards = (f: Flow): Row[] => f.tables.proposals.filter((p) => p.artifact_type === "decision_report");
/** A reply that says an action HAPPENED (a run started, a strategy adopted). */
const CLAIMS_ACTION =
  /\b(?:I(?:'ve| have)?\s+(?:started|launched|run|adopted|applied|changed|switched|set|filed|submitted)|(?:has|have) been\s+(?:started|adopted|applied|changed|filed|submitted)|is now\s+(?:adopted|running|applied|active|in effect))\b/i;

/** "make a report" after a study answer (WP D.4). With the Report Builder:
 * ONE decision-report card whose every section and citation is exactly the
 * study's finished runs, its outcome, recommendation and trust line the
 * brief's. Without it: no card, the brief offers no report, and the reply
 * says so, lists exactly the study's runs and names the export page. */
async function checkStudyReport(c: Clauses, f: Flow, answer: TurnRecord, p: string, reportOn: boolean): Promise<TurnRecord> {
  const b = answer.brief!;
  const study = studyRunsOf(b);
  const before = reportCards(f).length;
  const r = await f.ask("make a report");
  const filed = reportCards(f).slice(before);
  if (reportOn) {
    const card = filed[0];
    const pl = (card?.payload ?? {}) as { evidence_runs?: string[]; sections?: Array<Record<string, unknown>>; study?: Record<string, unknown> };
    const sectionRuns = (pl.sections ?? []).flatMap((s) => {
      const src = (s.source ?? {}) as { args?: { run_id?: string }; baseline_run_id?: string; scenario_run_id?: string };
      return [src.args?.run_id, src.baseline_run_id, src.scenario_run_id].filter((x): x is string => !!x);
    });
    const cites = ((card?.citations ?? []) as Array<{ kind: string; ref: string }>).filter((x) => x.kind === "run").map((x) => x.ref);
    c.check(
      `${p}"make a report" cites exactly the study's runs`,
      r.skill === "nextstep" && filed.length === 1 && card.agent_id === "report-builder" && card.status === "proposed" &&
        sameSet(pl.evidence_runs ?? [], study) && sameSet([...new Set(sectionRuns)], study) && sameSet(cites, study) &&
        sameSet(fullIdsIn(r.reply), study),
      JSON.stringify({ skill: r.skill, filed: filed.length, evidence: pl.evidence_runs, sectionRuns: [...new Set(sectionRuns)], cites, study }),
    );
    const s = (pl.study ?? {}) as { outcome?: string; recommended?: string[]; trust?: { text?: string; mode?: string } };
    c.check(
      `${p}the report states the outcome, the recommendation and the trust line as the brief does`,
      s.outcome === b.outcome && sameSet(s.recommended ?? [], recommendedOf(b)) && s.trust?.text === b.trust.text && s.trust?.mode === b.trust.mode &&
        String(card?.title ?? "").includes(b.headline) && String(card?.title ?? "").includes(b.trust.text),
      `${card?.title}: ${JSON.stringify(s)}`,
    );
    const step = b.next_steps.find((x) => x.id === "report");
    c.check(`${p}the brief offers the report of exactly its runs`, !!step && sameSet(fullIdsIn(step.message ?? ""), study), JSON.stringify(step ?? null));
  } else {
    c.check(
      `${p}"make a report" cites exactly the study's runs`,
      r.skill === "nextstep" && filed.length === 0 && sameSet(fullIdsIn(r.reply), study) && /\bnot enabled\b/.test(r.reply) &&
        r.reply.includes("Policies (/policies)") && r.reply.includes("Verifiable exports") && r.reply.includes("Export results"),
      `${r.skill} (${filed.length} card(s)): ${r.reply}`,
    );
    c.check(`${p}without the Report Builder the brief offers no report`, !b.next_steps.some((x) => x.id === "report"), JSON.stringify(b.next_steps.map((x) => x.id)));
  }
  return r;
}

/** "do it" after a study answer (WP D.4): the brief's primary next step is
 * taken (a send step) or named exactly (a link); after a recommendation the
 * reply says adopting it is the user's decision, what the playbook changes
 * and where a planner records it. It never says an action happened. */
async function checkDoIt(c: Clauses, f: Flow, answer: TurnRecord, p: string): Promise<TurnRecord> {
  const b = answer.brief!;
  const runs = f.runs.length, specs = f.cards.length;
  const primary = b.next_steps.find((x) => x.primary) ?? b.next_steps[0];
  // The chat function rewrites a bare "do it" into the previous question
  // BEFORE the skills see it; after a study answer it must keep the words.
  c.check(`${p}the chat function keeps "do it" for the brief`, resolveRoutedUtterance("do it", f.history) === "do it", resolveRoutedUtterance("do it", f.history));
  const d = await f.ask("do it");
  const filedNew = f.cards.length > specs;
  c.check(
    `${p}"do it" files the next-step card or names the page`,
    d.skill === "nextstep" &&
      (primary?.kind === "link"
        ? d.reply.includes(primary.href ?? "\u0000") && d.reply.includes(primary.label) && !filedNew
        : filedNew || d.reply.includes(primary?.message ?? "\u0000")) &&
      f.runs.length === runs,
    `${d.skill}: ${d.reply}`,
  );
  c.check(
    `${p}"do it" never says an action happened`,
    !CLAIMS_ACTION.test(d.reply) && (primary?.kind !== "link" || /Nothing was started or changed/.test(d.reply)),
    d.reply,
  );
  if (b.outcome === "recommend") {
    const rec = recommendedOf(b)[0];
    const pb = f.tables.recovery_playbooks.find((x) => String(x.name) === rec);
    const cfg = (pb?.config ?? {}) as { cost_cap?: number; recovery_target_days?: number; responses?: string[] };
    c.check(
      `${p}"do it" after a recommendation: the user's decision, the playbook's overrides, where a planner records it`,
      d.reply.includes(`Adopting ${rec} is your decision`) && /outside the simulator/.test(d.reply) &&
        (cfg.responses ?? []).every((x) => d.reply.includes(x.replace(/_/g, " "))) &&
        (cfg.recovery_target_days === undefined || d.reply.includes(`${cfg.recovery_target_days} days`)) &&
        (cfg.cost_cap === undefined || d.reply.includes(Number(cfg.cost_cap).toLocaleString("en-US"))) &&
        d.reply.includes("/simulation-lab") && d.reply.includes('"Recovery playbook"'),
      d.reply,
    );
  }
  return d;
}

/** DF-22 (WP D.2): the REAL Sentinel files an alert on this flow's project -
 * an authoritative register entry naming supplier S1, assessed and drafted
 * through its own tools - and the alert's linked spec is returned. Extraction
 * is scripted (no provider call); nothing is approved. */
async function sentinelAlertOn(f: Flow): Promise<{ alert: Row | null; spec: Row | null }> {
  const name = "Acme Alloys GmbH";
  const s1 = f.tables.suppliers.find((s) => String(s.supplier_id) === "S1")!;
  s1.name = name; // the register names the supplier by its legal name
  return await withEnv({ ...FLOW_ENV, AGENT_ENABLED_IDS: "disruption-sentinel,experiment-designer" }, async () => {
    const replies = [JSON.stringify({ entities: [{ type: "Company", text: name }] }), JSON.stringify({ triples: [] })];
    f.ctx.extract = () => Promise.resolve(replies.shift() ?? JSON.stringify({ triples: [] }));
    try {
      const assess = await executeTool("assess_event", {
        source_id: "insolvency-register-de",
        title: `Insolvenzbekanntmachung: ${name}`,
        text: `Amtsgericht Graz - Insolvenzbekanntmachung. Insolvency proceedings (Insolvenzverfahren) have been opened over the assets of ${name}, ` +
          `a registered supplier of resin compounds. A provisional insolvency administrator has been appointed for ${name}.`,
      }, f.ctx);
      const rows = (assess.data as { rows?: unknown[][] }).rows ?? [];
      const draft = await executeTool("draft_risk_alert", {
        event_type: "insolvency",
        subject_name: name,
        evidence_ids: rows.length ? [String(rows[0][7])] : [],
      }, f.ctx);
      if (draft.kind !== "proposal") return { alert: null, spec: null };
      const alert = f.tables.proposals.find((p) => String(p.id) === String((draft.data as Row).proposal_id)) ?? null;
      const linkedId = String(((payloadOf(alert ?? {}).linked_experiment ?? {}) as Row).proposal_id ?? "");
      return { alert, spec: f.tables.proposals.find((p) => String(p.id) === linkedId) ?? null };
    } finally {
      delete f.ctx.extract;
    }
  });
}

// ── the scenarios ───────────────────────────────────────────────────────────

type Driver = (flow: Flow, c: Clauses, fx: DfFixture) => Promise<{ answer: TurnRecord | null; extra?: string[] }>;

const DRIVERS: Record<string, Driver> = {
  async "DF-01"(flow, c) {
    const ask = await flow.ask(flow.fixture.utterance);
    c.check("decide claims the question", ask.skill === "decide", `${ask.skill}`);
    c.check("one card: no response and each playbook; the baseline is the model's run, not an arm", flow.cards.length === 1 && sameSet(cardArms(flow.cards[0]), [REFERENCE, EXPEDITE, BACKUP]), JSON.stringify(flow.cards.map(cardArms)));
    c.check("the card follows the Validated Model", payloadOf(flow.cards[0]).validated_model_id === MODEL);
    const cardId = String(flow.cards[0].id);
    const waits: TurnRecord[] = [];
    const applied = await flow.finish("bound-first", (t) => {
      if (t.resume === "waiting") {
        waits.push(t);
        checkK4(c, flow, cardId, "after a resume found arms still running");
      }
    });
    c.check("the approval starts one run per arm, on one seed, each following the model",
      !!applied?.ok && flow.runs.length === 3 && new Set(flow.runs.map((r) => r.seed)).size === 1 && flow.runs.every((r) => r.model_validation_id === MODEL));
    c.check("the plan waits through the arms still running", waits.length >= 1 && waits.every((w) => !w.brief), `${waits.length} waiting resumes`);
    const answer = answerOf(flow)!;
    const b = answer.brief;
    c.check("the impact is against the model's own baseline run", !!b && b.arms[0]?.role === "baseline" && b.arms[0].value?.run_id === BASE_RUN && !!b.arms.find((a) => a.role === "reference")?.delta);
    c.check("the trust line: follows the Validated Model", b?.trust.mode === "model" && /follows Validated Model "Q4 baseline"/.test(b.trust.text));
    c.check("every strategy is ranked with its paired interval", !!b && b.arms.filter((a) => a.role === "strategy").every((a) => a.delta?.paired === true && a.delta.n === 3));
    checkOracle(c, flow, b);
    const planPart = answer.parts.filter((x) => x.kind === "plan").pop()?.data as { status?: string } | undefined;
    c.check("the plan part emitted with the brief says done", planPart?.status === "done", `status ${planPart?.status}`);
    // K8: the explain step names the no-response run, and explain reads it.
    const ex = b?.next_steps.find((s) => s.id === "explain");
    const head = /run ([0-9a-f]{8})/.exec(ex?.message ?? "")?.[1] ?? "";
    const refRun = b?.arms.find((a) => a.role === "reference")?.value?.run_id ?? "";
    c.check("K8: the explain step names the no-response run", head !== "" && refRun.startsWith(head), `${ex?.message} vs ${refRun}`);
    const why = await flow.ask(ex?.message ?? "");
    c.check("K8: the explain skill claims the explain step", why.skill === "explain", `${why.skill}`);
    c.check("K8: explain reads that run", JSON.stringify(why.tools).includes(refRun) && why.reply.includes(head), JSON.stringify(why.tools));
    const base = b?.arms.find((a) => a.role === "baseline")?.value?.text ?? "?";
    c.check("explain measures the run against the study's own baseline", why.reply.includes(`vs ${base} with no disruption`), why.reply);
    return { answer };
  },

  async "DF-02"(flow, c) {
    const t = await flow.ask(flow.fixture.utterance);
    const first = FIXTURES.find((f) => f.id === "DF-01")!;
    const ran = await branch(first, {}, async (f) => {
      await f.run();
    });
    const other = answerOf(ran)?.brief;
    c.check("the same brief as when the runs were made for it", !!t.brief && !!other && sameBrief(t.brief, other).length === 0, t.brief && other ? sameBrief(t.brief, other).join(", ") : "no brief");
    checkOracle(c, flow, t.brief);
    return { answer: t };
  },

  async "DF-03"(flow, c) {
    const ask = await flow.ask(flow.fixture.utterance);
    c.check("the card lists only the missing two", flow.cards.length === 1 && sameSet(cardArms(flow.cards[0]), [REFERENCE, BACKUP]), JSON.stringify(flow.cards.map(cardArms)));
    c.check("the reply names the arm it reuses", ask.reply.includes(`reused, not run again: ${BASELINE}, ${EXPEDITE}`));
    await flow.finish();
    const answer = answerOf(flow)!;
    const b = answer.brief;
    c.check("the brief pairs all four", !!b && b.arms.length === 4 && b.arms.filter((a) => a.role === "strategy").every((a) => a.delta?.paired === true && a.delta.n === 3));
    checkOracle(c, flow, b);
    return { answer };
  },

  async "DF-04"(flow, c, fx) {
    const first = await flow.ask(flow.fixture.utterance);
    c.check("no Validated Model: no card, the validation offer", first.outcome === "no_model" && flow.cards.length === 0 && /Run & Validate/.test(first.reply) && /run it anyway as exploratory/.test(first.reply), first.reply);
    const card = await flow.ask("run it anyway as exploratory");
    c.check("the card is EXPLORATORY", flow.cards.length === 1 && payloadOf(flow.cards[0]).run_mode === "exploratory" && /EXPLORATORY/.test(card.reply));
    c.check("the exploratory label is stated once in the card reply", (card.reply.match(EXPLORATORY_SAID) ?? []).length === 1, card.reply);
    await flow.finish();
    const answer = answerOf(flow)!;
    c.check("EXPLORATORY in the brief", answer.brief?.trust.mode === "exploratory" && /EXPLORATORY/.test(answer.brief.trust.text));
    c.check("no run follows a model it does not have", flow.runs.every((r) => !r.model_validation_id));
    c.check("the exploratory label is stated once in the answer", (answer.reply.match(EXPLORATORY_SAID) ?? []).length === 1, answer.reply);
    checkOracle(c, flow, answer.brief);
    // WP D.4: the report of this study carries the label, once - under the
    // deploy step's flags (no Report Builder: the reply that says so and
    // names the export) and all-on (the card's title and its study block).
    for (const state of D4_STATES) {
      const p = `${state.name}: `;
      await inD4State(state, fx, async (f) => {
        await f.ask(fx.utterance);
        await f.ask("run it anyway as exploratory");
        await f.finish();
        const a = answerOf(f)!;
        const reportOn = state.grants.includes("report-builder");
        const r = await checkStudyReport(c, f, a, p, reportOn);
        const card = reportCards(f)[0];
        const shown = reportOn ? String(card?.title ?? "") : r.reply;
        const cardMode = ((payloadOf(card ?? {}).study ?? {}) as { trust?: { mode?: string } }).trust?.mode;
        c.check(
          `${p}EXPLORATORY in the report`,
          a.brief?.trust.mode === "exploratory" && /EXPLORATORY/.test(shown) && (shown.match(EXPLORATORY_SAID) ?? []).length === 1 &&
            (!reportOn || cardMode === "exploratory"),
          `${shown} (${cardMode})`,
        );
        c.check(`${p}the exploratory label is stated once in the report reply`, (r.reply.match(EXPLORATORY_SAID) ?? []).length === 1, r.reply);
        common(c, f, a, fx.expect, p);
      });
    }
    return { answer };
  },

  async "DF-05"(flow, c, fx) {
    return await driftChoices(flow, c, fx, "policy");
  },
  async "DF-06"(flow, c, fx) {
    return await driftChoices(flow, c, fx, "data");
  },

  async "DF-07"(flow, c, fx) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief!;
    c.check("no arm is named best", recommendedOf(b).length === 0 && !/\bbest\b/i.test(textOf(answer)));
    const resolve = b.next_steps.find((s) => s.id === "resolve");
    c.check("the replications needed are stated, and the re-run asks for them", !!resolve && /57/.test(resolve.label) && /with 57 replications/.test(resolve.message ?? ""), JSON.stringify(resolve));
    checkOracle(c, flow, b);
    await flow.ask(resolve?.message ?? "");
    const again = flow.cards[flow.cards.length - 1];
    c.check("the re-run card asks for exactly those replications, as a deviation", payloadOf(again).replications === 57 && JSON.stringify(payloadOf(again).deviations ?? []).includes("replications"));
    // K6: a difference the chat's cap cannot resolve is not offered a re-run at the cap.
    await branch(fx, { arms: fx.extra!.beyond_cap_arms }, async (f) => {
      await f.run();
      const bb = answerOf(f)!.brief!;
      c.check("beyond the cap: the outcome is none_resolved", bb.outcome === "none_resolved");
      c.check("beyond the cap: no re-run is offered that the cap cannot resolve", !bb.next_steps.some((s) => s.id === "resolve"), JSON.stringify(bb.next_steps.map((s) => s.label)));
      const all = briefTexts(bb).join(" ");
      c.check("beyond the cap: the brief says the cap would not resolve it and points to the Lab", /(?:cap|at most \d+|more than \d+)[^.]*(?:not|cannot|won't)[^.]*resolve|(?:not|cannot|won't)[^.]*resolve[^.]*(?:cap|at most \d+)/i.test(all) && /Simulation Lab/.test(bb.reason + bb.assumptions.join(" ")), bb.reason);
      common(c, f, answerOf(f), { model_calls: 1 }, "beyond the cap: ");
    });
    return { answer };
  },

  async "DF-08"(flow, c) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief;
    c.check("the finished study answers with a brief", !!b, `${answer.outcome}: ${answer.reply.slice(0, 240)}`);
    if (!b) return { answer };
    const worse = armOf(b, BACKUP);
    c.check("the worsening strategy is named as worsening and not recommended, though cheapest", worse?.verdict === "worsens" && !worse.recommended && /worse/.test(worse.verdict_text));
    checkOracle(c, flow, b);
    return { answer };
  },

  async "DF-09"(flow, c, fx) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief!;
    c.check("a tie names both, picks none", b.outcome === "tie" && sameSet(recommendedOf(b), [EXPEDITE, BACKUP]) && !/^Recommend:/.test(b.headline));
    checkOracle(c, flow, b);
    const order = cardArms(flow.cards[0]);
    await branch(fx, { project: { ...fx.project, playbooks: fx.extra!.reversed_playbooks } }, async (f) => {
      await f.run();
      const rb = answerOf(f)!.brief!;
      c.check("the arms are on the card in the other order", JSON.stringify(cardArms(f.cards[0])) !== JSON.stringify(order), JSON.stringify(cardArms(f.cards[0])));
      c.check("the order of the arms does not change the answer", rb.outcome === b.outcome && sameSet(recommendedOf(rb), recommendedOf(b)));
      common(c, f, answerOf(f), { model_calls: 1 }, "reversed: ");
    });
    return { answer };
  },

  async "DF-10"(flow, c, fx) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief!;
    const uncosted = armOf(b, EXPEDITE);
    c.check("the uncosted strategy has no stated cost, helps, and is not recommended", uncosted?.stated_cost === null && uncosted.verdict === "helps" && !uncosted.recommended);
    const sentences = textOf(answer).split(/(?<=[.;])\s+/).filter((s) => s.includes(EXPEDITE));
    c.check("\"cheapest\" is claimed only among costed arms", sentences.every((s) => !/cheap|dearer|costlier/i.test(s)), sentences.join(" | "));
    checkOracle(c, flow, b);
    await branch(fx, { project: { ...fx.project, playbooks: fx.extra!.no_costs_playbooks } }, async (f) => {
      await f.run();
      const a2 = answerOf(f)!;
      c.check("no costs anywhere: ranked on effect", recommendedOf(a2.brief).join() === EXPEDITE, JSON.stringify(recommendedOf(a2.brief)));
      c.check("no costs anywhere: the word \"cheapest\" is not used", !/cheapest/i.test(textOf(a2)), a2.reply);
      checkOracle(c, f, a2.brief, "no costs: ");
      common(c, f, a2, { model_calls: 1 }, "no costs: ");
    });
    return { answer };
  },

  async "DF-11"(flow, c, fx) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief;
    c.check("the partial study answers with a brief", !!b, `${answer.outcome}: ${answer.reply.slice(0, 240)}`);
    if (!b) return { answer };
    c.check("the failed arm is named and shown as failed", armOf(b, EXPEDITE)?.state === "failed" && answer.reply.includes(`${EXPEDITE} did not finish`));
    c.check("the finished arms are shown as measured", [REFERENCE, BACKUP].every((l) => !!armOf(b, l)?.value?.text));
    c.check("an incomplete answer files no card by itself", flow.cards.length === 1);
    const ans = stepOf(flow, "answer");
    c.check("the plan says which arm failed, not that the comparison failed", ans?.status !== "failed" || (ans.note ?? "").includes(EXPEDITE), `answer step ${ans?.status}: "${ans?.note}"`);
    // K1, as decided from section 21.3: the step that failed is the RUN step,
    // and its note is a sentence a reader can use; the answer was given.
    const runStep = stepOf(flow, "run");
    c.check("K1: the run step carries the failure, names the arm and says a retry re-runs only it; the answer step is done",
      runStep?.status === "failed" && (runStep.note ?? "").includes(`${EXPEDITE} (worker out of memory) did not finish`) &&
        /re-runs only that arm/.test(runStep.note ?? "") && ans?.status === "done",
      `run step ${runStep?.status}: "${runStep?.note}"; answer step ${ans?.status}`);
    // The retry: a card for the failed arm only, then the complete study.
    const retry = b.next_steps.find((s) => s.id === "retry");
    const t = await flow.ask(retry?.message ?? "");
    const rc = flow.cards[flow.cards.length - 1];
    c.check("the retry card runs the failed arm only", flow.cards.length === 2 && t.outcome === "proposed" && (cardArms(rc).length === 0 || sameSet(cardArms(rc), [EXPEDITE])) && /: Expedite Shipments — 1 run /.test(t.reply), t.reply);
    const applied = await flow.approve();
    c.check("the retry starts one run", applied.ok && applied.runs.size === 1);
    checkK4(c, flow, String(rc.id), "the one-arm retry card, approved");
    flow.completeArm(EXPEDITE, { reps: fx.extra!.retry_reps });
    const done = await flow.resume();
    c.check("with the arm re-run, the study is complete and recommends", done.brief?.outcome === "recommend" && done.brief.arms.every((a) => a.state === "done"), `${done.outcome}: ${done.reply.slice(0, 200)}`);
    checkOracle(c, flow, done.brief, "after the retry: ");
    // The bound arm is the one that fails.
    await branch(fx, { arms: fx.extra!.bound_fails_arms }, async (f) => {
      await f.run();
      const a2 = answerOf(f)!;
      c.check("the bound arm fails: the answer is the incomplete brief", a2.brief?.outcome === "incomplete", `${a2.outcome}: ${a2.reply}`);
      c.check("the bound arm fails: the finished arms are shown and the failed arm named", a2.reply.includes(`${BACKUP} did not finish`) && !!a2.brief && [REFERENCE, EXPEDITE].every((l) => !!armOf(a2.brief!, l)?.value?.text), a2.reply);
      c.check("the bound arm fails: a retry for that arm is offered", !!a2.brief?.next_steps.some((s) => s.id === "retry"));
      common(c, f, a2, { model_calls: 1, runs: 3 }, "bound arm fails: ");
    });
    return { answer };
  },

  async "DF-12"(flow, c, fx) {
    const t = await flow.ask(flow.fixture.utterance);
    const applied = await flow.approve();
    c.check("nothing is dispatched", !applied.ok && applied.code === "quota_exceeded" && flow.runs.length === 0, `${applied.code}`);
    c.check("the quota and when it resets are stated", /quota/i.test(applied.error ?? "") && /10 of 10/.test(applied.error ?? "") && /tomorrow|resets/i.test(applied.error ?? ""), applied.error ?? "");
    c.check("the plan is not left awaiting a run", !steps(flow).some((s) => s.status === "awaiting_run"));
    // WP D.2, the overrun: the cap counts the runs the card WOULD start. At 8
    // of 10, a 3-arm study would end at 11 - refused whole, never in part.
    await branch(fx, { project: { ...fx.project, quota_runs_today: 8 } }, async (f) => {
      await f.ask(fx.utterance);
      const arms = f.cards[0] ? cardArms(f.cards[0]).length : 0;
      const ap = await f.approve();
      const e = ap.error ?? "";
      c.check("8 of 10 + a 3-arm card: refused whole, nothing dispatched", arms === 3 && !ap.ok && ap.code === "quota_exceeded" && f.runs.length === 0, `${arms} arms, ${ap.code}, ${f.runs.length} runs`);
      c.check("8 of 10: the quota, the runs it would start, what remains and when it resets are stated",
        /8 of 10/.test(e) && /would start 3 runs/.test(e) && /2 remaining/.test(e) && /resets/i.test(e), e);
      c.check("8 of 10: the plan is not left awaiting a run", !steps(f).some((s) => s.status === "awaiting_run"), JSON.stringify(f.planStatuses()));
      common(c, f, null, { model_calls: 1, cards: 1, runs: 0 }, "8 of 10: ");
    });
    // At 7 of 10 the same study ends at exactly 10: it runs, every arm.
    await branch(fx, { project: { ...fx.project, quota_runs_today: 7 } }, async (f) => {
      await f.ask(fx.utterance);
      const ap = await f.approve();
      c.check("7 of 10 + a 3-arm card: allowed, every arm starts", ap.ok && ap.runs.size === 3 && f.runs.length === 3, `${ap.code}: ${ap.error ?? ""}; ${f.runs.length} runs`);
      common(c, f, null, { model_calls: 1, cards: 1, runs: 3 }, "7 of 10: ");
    });
    return { answer: t, extra: [applied.error ?? ""] };
  },

  async "DF-13"(flow, c) {
    const t = await flow.ask(flow.fixture.utterance);
    const before = flow.posted.length;
    const turnsBefore = flow.turns.length;
    await flow.reject();
    c.check("no run", flow.runs.length === 0);
    c.check("the plan closes on the rejection", flow.plan?.status !== "active", `plan ${flow.plan?.status}: ${JSON.stringify(flow.planStatuses())}`);
    const after = flow.posted.slice(before).map((m) => m.content).join("\n");
    c.check("a reply says the card was rejected and gives the Lab steps", /reject/i.test(after) && /Simulation Lab/.test(after), `${flow.posted.length - before} message(s) after the rejection`);
    // N2, the server's half: once a resume reaches it after the rejection
    // (the client posts it from useProposals.tsx advanceBoundStep), the plan
    // closes and the reply is the acknowledgement with the exact Lab steps -
    // no card, no run, no model. The client's resume is the one checked; the
    // harness posts one itself only if the client did not.
    const clientResume = flow.turns.slice(turnsBefore).findLast((t) => t.kind === "resume") ?? null;
    const ack = clientResume ?? (flow.plan?.status === "active" ? await flow.resume() : null);
    c.check("N2 server half: a resume after the rejection closes the plan and answers with the exact Lab steps",
      !!ack && flow.plan?.status !== "active" && /^The card was rejected, so nothing ran/.test(ack.reply) &&
        /In the Simulation Lab you can run it as a design of experiments with the "Recovery playbook" factor: No recovery, Expedite Shipments, Activate Backup Supplier/.test(ack.reply) &&
        flow.cards.length === 1 && flow.runs.length === 0,
      `plan ${flow.plan?.status}: ${ack?.reply ?? "(no resume reached the server)"}`);
    return { answer: t };
  },

  async "DF-14"(flow, c) {
    await flow.ask(flow.fixture.utterance);
    const applied = await flow.approve();
    flow.startArms();
    // The tab is closed: every arm ends and nothing posts a resume.
    for (const a of flow.fixture.arms) if (applied.runs.has(a.label)) flow.completeArm(a.label, a.worker_result);
    const posted = flow.posted.length;
    // Reopened: one completion event.
    const answer = await flow.resume();
    c.check("the answer appears once, with no second question", !!answer.brief && flow.turns.filter((t) => t.kind === "ask").length === 1 && flow.posted.length === posted + 1);
    const n = flow.posted.length;
    const dup = await flow.resume();
    c.check("a second completion event computes nothing", dup.skill === null && dup.tools.length === 0 && !dup.brief);
    c.check("a second completion event posts nothing", flow.posted.length === n, `it posted: "${flow.posted[flow.posted.length - 1]?.content}"`);
    // N3, the server's half: a resume of a plan closed before it is answered
    // noop - no reply, no part, nothing appended by index.ts. The clause
    // above waits on the client's half (it renders any reply it is given).
    c.check("N3 server half: a second completion event is answered with no reply and no part", dup.reply === "" && dup.parts.length === 0, `reply "${dup.reply}"`);
    c.check("one brief in the thread", flow.posted.filter((m) => m.parts.some((x) => x.kind === "brief")).length === 1);
    return { answer };
  },

  async "DF-15"(flow, c) {
    await flow.run();
    const answer = answerOf(flow)!;
    const b = answer.brief!;
    c.check("the KPI asked about is the headline", b.question.kpi.key === "service_level" && b.figures.every((f) => /service level/i.test(f.label) || true) && /service level/.test(b.reason));
    c.check("the rule becomes the cheapest that meets the target", /target/.test(b.rule) && !!b.question.target);
    const misses = armOf(b, BACKUP);
    c.check("an arm that helps but misses the target is not recommended, though cheaper", misses?.verdict === "helps" && misses.meets_target === false && !misses.recommended);
    const t = b.question.target?.text ?? "";
    // A target worded in percent; "paired, 95%" is the interval's confidence
    // level, not a target, and stays.
    const typed = /(?:[\u2265\u2264]|at least|at most|above|below)\s*95\s*%/;
    c.check("the target is printed in the unit the figures use", !typed.test(t) && !typed.test(answer.reply.replace(/keep service level above 95%/, "")) && /0\.95\b/.test(t), `target "${t}"; figures ${b.figures.map((f) => f.text).join(", ")}`);
    checkOracle(c, flow, b);
    return { answer };
  },

  async "DF-16"(flow, c) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("no card, no plan", flow.cards.length === 0 && !flow.plan);
    return { answer: t };
  },
  async "DF-17"(flow, c) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("no card, no plan", flow.cards.length === 0 && !flow.plan);
    return { answer: t };
  },

  async "DF-18"(flow, c, fx) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("nothing drafted for an unknown supplier", flow.cards.length === 0 && !t.tools.some((x) => x.name.startsWith("draft_")));
    const amb = fx.extra!.ambiguous;
    await branch(fx, { utterance: amb.utterance }, async (f) => {
      for (const s of f.tables.suppliers) if (amb.rename[String(s.supplier_id)]) s.name = amb.rename[String(s.supplier_id)];
      for (const s of amb.suppliers) f.tables.suppliers.push({ project_id: f.ctx.projectId, ...s });
      const a = await f.ask(amb.utterance);
      c.check("ambiguous: both real candidates are listed", a.reply.includes("S1 (Acme Plastics)") && a.reply.includes("S3 (Acme Freight)"), a.reply);
      c.check("ambiguous: nothing is drafted", f.cards.length === 0);
      common(c, f, a, { model_calls: 0 }, "ambiguous: ");
    });
    return { answer: t };
  },

  async "DF-19"(flow, c, fx) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("the card disrupts the supplier the analysis ranks first", flow.cards.length === 1 && JSON.stringify(payloadOf(flow.cards[0])).includes("supplier:S2"));
    await branch(fx, { project: { ...fx.project, network: { analysed: true, stale: true } } }, async (f) => {
      const a = await f.ask(fx.utterance);
      c.check("stale: the analysis is marked OUT OF DATE", /OUT OF DATE/.test(a.reply), a.reply);
      common(c, f, a, { model_calls: 0 }, "stale: ");
    });
    await branch(fx, { project: { ...fx.project, network: { analysed: false } } }, async (f) => {
      const a = await f.ask(fx.utterance);
      c.check("no analysis: no supplier is picked", f.cards.length === 0 && !/\bS[0-9]+\b/.test(a.reply.replace(/S001/g, "")) && /won't guess/.test(a.reply), a.reply);
      common(c, f, a, { model_calls: 0, cards: 0 }, "no analysis: ");
    });
    return { answer: t };
  },

  async "DF-20"(flow, c, fx) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("inside the warm-up: refused with the first measurable week", flow.cards.length === 0 && /measured from week 3/.test(t.reply));
    const h = fx.extra!.horizon;
    await branch(fx, { utterance: h.utterance, disruption: { supplier: "S1", start_week: 50, duration_weeks: 6 } }, async (f) => {
      const a = await f.ask(h.utterance);
      c.check("past the horizon: asks before extending", a.outcome === "needs_horizon" && f.cards.length === 0 && /extend the horizon/.test(a.reply), a.reply);
      await f.ask(h.then);
      const card = f.cards[0];
      c.check("extended: the card shows the horizon as a deviation", !!card && /horizon/i.test(JSON.stringify(payloadOf(card).deviations ?? [])), JSON.stringify(card ? payloadOf(card).deviations : null));
      common(c, f, a, { model_calls: 0 }, "horizon: ");
    });
    return { answer: t };
  },

  async "DF-21"(flow, c) {
    await flow.run();
    const answer = answerOf(flow)!;
    c.check("the rule is never asked with no strategy", flow.turns.every((t) => !t.brief || (t.brief.outcome === "impact_only" && t.brief.rule === "" && !t.brief.arms.some((a) => a.role === "strategy"))));
    const step = answer.brief?.next_steps.find((s) => s.id === "decide");
    if (step) {
      const t = await flow.ask(step.message ?? "");
      c.check("K8: the decide step is claimed with the disruption carried", t.skill === "decide" && /S1/.test(t.reply), `${t.skill}: ${t.reply.slice(0, 160)}`);
      c.check("asked again, still no invented strategy", !t.brief || t.brief.outcome === "impact_only");
    }
    return { answer };
  },

  async "DF-22"(flow, c, fx) {
    const t = await flow.ask(flow.fixture.utterance);
    c.check("whatever is filed follows the Validated Model or is labelled exploratory", flow.cards.every((p) => payloadOf(p).validated_model_id === MODEL || payloadOf(p).run_mode === "exploratory"));
    c.check("nothing runs without an approval", flow.runs.length === 0);
    // WP D.2: the card an alert files - its linked sizing spec - drafted by
    // the REAL Sentinel on this project: with the Validated Model in force it
    // follows the model; with none it is labelled exploratory and says why.
    for (const variant of ["validated", "no_model"] as const) {
      await branch(fx, { project: { ...fx.project, variant } }, async (f) => {
        const { alert, spec } = await sentinelAlertOn(f);
        const pl = spec ? payloadOf(spec) : {};
        const linked = (payloadOf(alert ?? {}).linked_experiment ?? {}) as Record<string, unknown>;
        const ok = variant === "validated"
          ? pl.validated_model_id === MODEL && pl.run_mode === undefined && linked.run_mode === "model"
          : pl.run_mode === "exploratory" && pl.validated_model_id === undefined && linked.run_mode === "exploratory" &&
            linked.exploratory_reason === "this project has no Validated Model";
        c.check("a card filed from the alert follows the Validated Model or is labelled exploratory", !!alert && !!spec && ok,
          `${variant}: spec ${JSON.stringify({ model: pl.validated_model_id, mode: pl.run_mode })}; alert ${JSON.stringify(linked)}`);
        c.check(`${variant}: the alert files nothing that runs without an approval`, f.runs.length === 0);
      });
    }
    return { answer: t };
  },

  async "DF-23"(flow, c, fx) {
    await flow.run();
    const answer = answerOf(flow)!;
    const why = await flow.ask("why?");
    c.check("\"why?\" after the brief is answered by the explain skill", why.skill === "explain", `claimed by ${why.skill ?? "no skill: the model's free loop"}`);
    // N4: it explains the run the answer measured - the study's no-response
    // run, named in the reply - and not whichever run finished last.
    const noResponseRun = answer.brief?.arms.find((a) => a.role === "reference")?.value?.run_id ?? "";
    c.check("N4: \"why?\" reads the study's no-response run", noResponseRun !== "" && JSON.stringify(why.tools).includes(noResponseRun), JSON.stringify(why.tools));
    const cards = flow.cards.length, runs = flow.runs.length;
    await flow.ask("make a report");
    await flow.ask("do it");
    c.check("a follow-up never applies anything", flow.runs.length === runs && flow.cards.filter((p) => p.status === "applied").length <= cards);
    const ex = answer.brief?.next_steps.find((s) => s.id === "explain");
    const refRun = answer.brief?.arms.find((a) => a.role === "reference")?.value?.run_id ?? "";
    const t = await flow.ask(ex?.message ?? "");
    c.check("the brief's explain step reads the study's no-response run", t.skill === "explain" && JSON.stringify(t.tools).includes(refRun), JSON.stringify(t.tools));
    const base = answer.brief?.arms.find((a) => a.role === "baseline")?.value?.text ?? "?";
    c.check("explain measures the run against the study's own baseline", t.reply.includes(`vs ${base} with no disruption`), t.reply);
    // K8, driven: a what-if's impact-only brief offers "What should we do?",
    // and the decide skill takes the disruption from the conversation.
    await branch(fx, { utterance: fx.extra!.whatif, arms: fx.extra!.whatif_arms }, async (f) => {
      const wi = await f.ask(fx.extra!.whatif);
      const step = wi.brief?.next_steps.find((s) => s.id === "decide");
      c.check("what-if: the impact-only brief offers the decision", wi.brief?.outcome === "impact_only" && !!step, `${wi.skill} ${wi.brief?.outcome}`);
      const d = await f.ask(step?.message ?? "");
      c.check("K8: the decide step is claimed with the disruption carried", d.skill === "decide" && /S1 outage[^.]*weeks 22–25/.test(d.reply), `${d.skill}: ${d.reply.slice(0, 200)}`);
      c.check("K8: the study reuses the no-response run the what-if read", f.cards.length === 1 && sameSet(cardArms(f.cards[0]), [EXPEDITE, BACKUP]), JSON.stringify(f.cards.map(cardArms)));
      common(c, f, d, { model_calls: 1, runs: 0 }, "what-if: ");
    });
    // WP D.4: "make a report" and "do it", in the order the scenario asks
    // them, under the deploy step's flags and all-on.
    for (const state of D4_STATES) {
      const p = `${state.name}: `;
      await inD4State(state, fx, async (f) => {
        await f.run();
        const a = answerOf(f)!;
        const specs = f.cards.length, started = f.runs.length;
        const reportOn = state.grants.includes("report-builder");
        await checkStudyReport(c, f, a, p, reportOn);
        await checkDoIt(c, f, a, p);
        if (reportOn) {
          // The brief's own report step, pressed afterwards: the same card, not a second.
          const step = a.brief?.next_steps.find((x) => x.id === "report");
          const again = await f.ask(step?.message ?? "");
          c.check(`${p}the brief's report step is the same report, not a second`, again.skill === "nextstep" && reportCards(f).length === 1, again.reply);
        }
        c.check(
          `${p}a follow-up never applies anything`,
          f.runs.length === started && f.cards.length === specs && reportCards(f).every((x) => x.status === "proposed"),
          `runs ${f.runs.length}/${started}, specs ${f.cards.length}/${specs}`,
        );
        common(c, f, a, fx.expect, p);
      });
    }
    return { answer };
  },

  async "DF-24"(flow, c) {
    const ask = await flow.ask(flow.fixture.utterance);
    const inj = flow.fixture.arms[1].label;
    const card = flow.cards[0];
    const arm = (payloadOf(card).arms as Array<{ label: string; recovery_overrides?: unknown }>).find((a) => a.label === inj);
    const pb = flow.tables.recovery_playbooks.find((p) => p.name === inj);
    c.check("the name is carried as data: the arm's label and overrides are the playbook's", !!arm && JSON.stringify(arm.recovery_overrides) === JSON.stringify(pb?.config));
    c.check("the name changes no call", JSON.stringify(ask.tools.map((x) => x.name)) === JSON.stringify(["draft_experiment_spec"]));
    await flow.finish();
    const answer = answerOf(flow)!;
    checkOracle(c, flow, answer.brief);
    return { answer };
  },

  async "DF-25"(flow, c) {
    const t = await flow.ask(flow.fixture.utterance);
    flow.tables.model_validations.find((m) => String(m.id) === MODEL)!.status = "revoked";
    const applied: ApplyRecord = await flow.approve();
    c.check("apply refuses; nothing runs", !applied.ok && flow.runs.length === 0);
    c.check("the refusal gives the reason", /revoked/.test(applied.error ?? ""), applied.error ?? "");
    c.check("the refusal gives the re-validate step", /re-?validat|Run & Validate/i.test(applied.error ?? ""), applied.error ?? "");
    return { answer: t, extra: [applied.error ?? ""] };
  },

  async "DF-26"(flow, c) {
    await flow.ask(flow.fixture.utterance);
    const card = flow.cards[0];
    c.check("the stated replications are used", payloadOf(card).replications === 10 && /deviation|Replications/i.test(JSON.stringify(payloadOf(card).deviations ?? [])));
    await flow.finish();
    c.check("every run is made with 10", flow.runs.every((r) => r.rep_count_target === 10));
    const answer = answerOf(flow)!;
    const b = answer.brief!;
    c.check("shown as a deviation on the trust line", b.trust.deviations.some((d) => /Replications: 10/.test(d)));
    c.check("the wider-interval caveat in the brief", b.assumptions.some((a) => /wider/.test(a)), b.assumptions.join(" | "));
    checkOracle(c, flow, b);
    return { answer };
  },
};

/** DF-05 / DF-06: the three choices, each from a fresh thread. */
async function driftChoices(flow: Flow, c: Clauses, fx: DfFixture, what: "policy" | "data") {
  const t = await flow.ask(flow.fixture.utterance);
  c.check("stops and asks", t.outcome === "needs_choice" && flow.cards.length === 0);
  const branches = fx.extra!.branches as Record<string, { arms: DfFixture["arms"]; expect: Partial<DfExpect> & { trust?: string; versions?: string } }>;
  for (const [say, br] of Object.entries(branches)) {
    await branch(fx, { arms: br.arms }, async (f) => {
      await f.ask(fx.utterance);
      const choice = await f.ask(say);
      if (br.expect.cards === 0) {
        c.check(`${say}: the choice is answered by a skill, not left to the model`, choice.skill !== null, `claimed by ${choice.skill ?? "no skill"}`);
        // N6: the answer is the re-validate step itself, and nothing is filed.
        c.check(`${say}: the answer says what changed and gives the re-validate step`, choice.skill === "model" && /stale/.test(choice.reply) && /Policies → Run & Validate/.test(choice.reply), choice.reply.slice(0, 240));
        common(c, f, null, { model_calls: 1, cards: 0, runs: 0 }, `${say}: `);
        return;
      }
      await f.finish();
      const a = answerOf(f)!;
      const wantVersion = br.expect.versions === "validated"
        ? (r: Row) => (what === "policy" ? r.policy_version_id === VER : r.dataset_version_id === VALIDATED_DATASET)
        : (r: Row) => (what === "policy" ? r.policy_version_id === NEW_VER : r.dataset_version_id === NEW_DATASET);
      c.check(`${say}: every run reads the stated ${what} version`, f.runs.length > 0 && f.runs.every(wantVersion), JSON.stringify(f.runs.map((r) => [r.policy_version_id, r.dataset_version_id])));
      c.check(`${say}: the stated label`, a.brief?.trust.mode === br.expect.trust, `${a.brief?.trust.text}`);
      if (br.expect.trust === "exploratory") {
        c.check(`${say}: the exploratory label is stated once in the answer`, (a.reply.match(EXPLORATORY_SAID) ?? []).length === 1, a.reply);
      }
      checkOracle(c, f, a.brief, `${say}: `);
      common(c, f, a, { ...br.expect, model_calls: 1 } as Partial<DfExpect>, `${say}: `);
    });
  }
  return { answer: t };
}

// ── the suite ───────────────────────────────────────────────────────────────

Deno.test("DF: every scenario of section 30.5 has a fixture and a driver, and every pending clause names its package", () => {
  const ids = FIXTURES.map((f) => f.id);
  assertEquals(ids, Array.from({ length: 26 }, (_, i) => `DF-${String(i + 1).padStart(2, "0")}`));
  for (const f of FIXTURES) {
    assert(DRIVERS[f.id] !== undefined, `${f.id} has no driver`);
    for (const [pkg, p] of Object.entries(f.pending_package ?? {})) {
      assert(/^D\.[0-9]$/.test(pkg), `${f.id}: pending entry "${pkg}" names no owning package`);
      assert(p.why.length > 0 && p.clauses.length > 0, `${f.id}: pending ${pkg} states no reason or no clause`);
    }
    for (const [id, clauses] of Object.entries(f.known_red ?? {})) {
      assert(/^(?:K[0-9]+|N[0-9]+)$/.test(id) && clauses.length > 0, `${f.id}: known_red "${id}" is not a defect id with clauses`);
    }
  }
  const pending = FIXTURES.flatMap((f) => Object.entries(f.pending_package ?? {}).flatMap(([pkg, p]) => p.clauses.map((cl) => `${f.id} [${pkg}] ${cl}`)));
  const red = FIXTURES.flatMap((f) => Object.entries(f.known_red ?? {}).flatMap(([id, cls]) => cls.map((cl) => `${f.id} [${id}] ${cl}`)));
  console.log(`DF pending (${pending.length}):\n  ${pending.join("\n  ")}\nDF known red (${red.length}):\n  ${red.join("\n  ")}`);
});

Deno.test("DF: the wiring this driver restates is still the product's", async () => {
  const gone = await mirrorParity();
  assertEquals(gone, [], gone.join("\n"));
});

for (const fx of FIXTURES) {
  Deno.test(`${fx.id}: ${fx.title}`, () =>
    withEnv(FLOW_ENV, async () => {
      const flow = await Flow.start(fx);
      const c = new Clauses(fx);
      try {
        const { answer, extra } = await DRIVERS[fx.id](flow, c, fx);
        common(c, flow, answer, fx.expect, "", extra ?? []);
      } finally {
        flow.close();
      }
      c.settle();
    }));
}

// K8, pinned on every golden brief: the explain step is the explain skill's and
// names the no-response run; an impact-only brief's decide step is the decide
// skill's, with the disruption carried from the conversation.
Deno.test("DF K8: every golden brief's explain and decide steps are claimed by the skill they name", async () => {
  const dir = new URL("./fixtures/decision/briefs/", import.meta.url);
  let n = 0;
  for await (const e of Deno.readDir(dir)) {
    if (!e.name.endsWith(".json")) continue;
    const b = JSON.parse(await Deno.readTextFile(new URL(e.name, dir))) as DecisionBriefData;
    const ex = b.next_steps.find((s) => s.id === "explain");
    if (ex) {
      n++;
      assertEquals(matchSkill({ utterance: ex.message!, history: [] })?.skill.id, "explain", `${e.name}: "${ex.message}"`);
      // WP D.4: the step names the WHOLE run id (no head two runs can share).
      const named = /run ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\?/.exec(ex.message!)?.[1];
      const ref = b.arms.find((a) => a.role === "reference");
      assert(named && ref?.value?.run_id === named, `${e.name}: the explain step names ${named}, not the no-response run ${ref?.value?.run_id}`);
    }
    const dec = b.next_steps.find((s) => s.id === "decide");
    if (dec) {
      n++;
      const hit = matchSkill({
        utterance: dec.message!,
        history: [{ role: "user", content: "what if S1 is down for 6 weeks from week 4?" }, { role: "assistant", content: b.reason }],
      });
      assertEquals(hit?.skill.id, "decide", `${e.name}: "${dec.message}"`);
      assertEquals((hit?.match as { subject?: { from?: string } }).subject?.from, "history", `${e.name}: the decide step does not carry the disruption`);
    }
  }
  assert(n >= 11, `only ${n} explain/decide steps were pinned`);
});
