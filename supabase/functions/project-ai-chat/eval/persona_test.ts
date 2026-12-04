// Suite P - personas (ai-agents.md section 30.5), cases P-2..P-7. P-1 (the
// pinned surfaces) and the static half of P-2 (the lens table, each opener
// claimed or tool-answered) live in persona_surface_test.ts; this file DRIVES
// what that one declares: the opener is answered, the numbers do not move by
// persona, the front door is the same, no project means no project figure,
// the verifier stops an ungrounded persona reply, and a specialist's draft is
// attributed.
//
// Written from the specification by a tester who did not build the personas.
// A case the build does not meet is listed in KNOWN_RED with its defect id:
// the case passes while exactly that assertion fails, and FAILS when it starts
// to hold while still listed.

import { assert, assertEquals } from "./harness/asserts.ts";
import { Flow, FLOW_ENV, type DfFixture, loadFixtures, withEnv } from "./harness/decision_flow.ts";
import { installFetchMock } from "./harness/fetch_mock.ts";
import { PERSONA_LENS } from "../../_shared/personaLens.ts";
import { personaLens } from "../agents.ts";
import { matchSkill } from "../skills/index.ts";
import { executeTool } from "../tools.ts";
import { personaToolDeclarations } from "../personaTools.ts";
import { runChat } from "../providers.ts";
import { verifyReply, verifyWithRetry, type RecordedToolCall } from "../verifier.ts";
import { DRAFTER_NAMES } from "../../../../src/lib/chat/drafters.ts";
import type { DecisionBriefData } from "../../_shared/decisionBrief.ts";

const PERSONAS = Object.keys(PERSONA_LENS);
const DF01 = (await loadFixtures()).find((f) => f.id === "DF-01")!;
/** The owner's question with no KPI named: each persona's lens picks one. */
const ASK = "what happens if S1 is down 4 weeks from week 22, and what should we do?";

/** Cases the build does not meet today: case -> defect id (reported). */
const KNOWN_RED: Record<string, string> = {
};

async function expectRed(id: string, body: () => Promise<void>): Promise<void> {
  if (!KNOWN_RED[id]) return await body();
  let failed: unknown = null;
  try {
    await body();
  } catch (e) {
    failed = e;
  }
  assert(failed !== null, `${id} is listed as known red (${KNOWN_RED[id]}) but now holds - remove it from KNOWN_RED`);
  console.log(`${id} known red (${KNOWN_RED[id]}): ${failed instanceof Error ? failed.message.split("\n")[0] : failed}`);
}

const fixture = (over: Partial<DfFixture>): DfFixture => ({ ...structuredClone(DF01), known_red: undefined, ...over } as DfFixture);

/** Openers no skill claims, and the tool on every persona's surface that answers each. */
const TOOL_FOR: Record<string, { tool: string; args: Record<string, unknown> }> = {
  // group_by is required by the declaration the model is given (§30.5 TC-1).
  "Where does our procurement spend go?": { tool: "get_procurement_spend", args: { group_by: "supplier" } },
  "Who are our suppliers?": { tool: "list_project_entities", args: { entity_type: "supplier" } },
};

// ── P-2: every opener is answered, not only claimed ─────────────────────────

for (const id of PERSONAS) {
  Deno.test(`P-2 ${id}: each opening question is answered by the skill that claims it, or by its tool, on a real project`, () =>
    withEnv(FLOW_ENV, async () => {
      for (const opener of personaLens(id).openers) {
        const flow = await Flow.start(fixture({ persona: id, utterance: opener, project: { variant: "validated", network: { analysed: true } } }));
        try {
          const hit = matchSkill({ utterance: opener, history: [] });
          if (hit) {
            const t = await flow.ask(opener);
            assert(t.reply.trim().length > 0, `${id}: "${opener}" - ${hit.skill.id} answered nothing`);
            assert(!/\bcouldn't\b|\bcan't\b|\berror\b/i.test(t.reply.split("\n")[0]) || t.outcome === "proposed", `${id}: "${opener}" - ${hit.skill.id} answered with a failure: ${t.reply.slice(0, 200)}`);
            assertEquals(flow.runs.length, 0, `${id}: "${opener}" started a run without an approval`);
            assert(flow.modelCalls <= 1, `${id}: "${opener}" made ${flow.modelCalls} model calls`);
          } else {
            const by = TOOL_FOR[opener];
            assert(by !== undefined, `${id}: "${opener}" is claimed by no skill and no tool answers it`);
            assert(personaToolDeclarations().some((d) => d.name === by.tool), `${by.tool} is not on the persona surface`);
            const env = await executeTool(by.tool, by.args, flow.ctx);
            assert(env.meta.note !== "error" && (env.meta.row_count ?? 0) > 0, `${id}: "${opener}" - ${by.tool} returned ${env.meta.note ?? ""} with ${env.meta.row_count} rows`);
          }
        } finally {
          flow.close();
        }
      }
    }));
}

// ── P-3: the same numbers under every persona ───────────────────────────────

Deno.test("P-3: one decision ask under all five personas - the same card, the same runs, the same intervals, the same recommendation", () =>
  withEnv(FLOW_ENV, async () => {
    const seen: Array<{ id: string; card: string; runs: number; brief: DecisionBriefData }> = [];
    for (const id of PERSONAS) {
      const flow = await Flow.start(fixture({ persona: id, utterance: ASK }));
      try {
        await flow.run();
        const b = flow.brief;
        assert(b !== null, `${id}: no brief`);
        const p = flow.cards[0]?.payload as Record<string, unknown>;
        seen.push({ id, card: JSON.stringify([p.arms, p.replications, p.validated_model_id]), runs: flow.runs.length, brief: b! });
      } finally {
        flow.close();
      }
    }
    const view = (b: DecisionBriefData) => JSON.stringify({
      outcome: b.outcome,
      arms: b.arms.map((a) => [a.label, a.verdict, a.value?.text, a.delta?.text, a.stated_cost?.text, a.recommended]),
      figures: b.figures.map((f) => f.text),
      evidence: b.details.map((t) => [t.title, t.columns, t.rows]),
      // The persona's kicker (b.persona) is the one field allowed to differ.
      trust: b.trust,
      question: b.question,
    });
    const [first, ...rest] = seen;
    for (const s of rest) {
      assertEquals(s.card, first.card, `${s.id} files another card than ${first.id}`);
      assertEquals(s.runs, first.runs, `${s.id} starts another number of runs`);
      assertEquals(view(s.brief), view(first.brief), `${s.id}'s figures, intervals or recommendation differ from ${first.id}'s`);
    }
  }));

// ── P-4: the front door ─────────────────────────────────────────────────────

for (const id of PERSONAS) {
  Deno.test(`P-4 ${id}: a decision ask reaches decide when the user may draft, and the exact Lab steps when not`, () =>
    withEnv(FLOW_ENV, async () => {
      const may = await Flow.start(fixture({ persona: id }));
      try {
        const t = await may.ask(DF01.utterance);
        assertEquals(t.skill, "decide", `${id}: claimed by ${t.skill}`);
        assertEquals(t.outcome, "proposed");
        assertEquals(may.cards.length, 1);
      } finally {
        may.close();
      }
      const mayNot = await Flow.start(fixture({ persona: id, designer_grant: false }));
      try {
        const t = await mayNot.ask(DF01.utterance);
        assertEquals(t.skill, "decide", `${id}: claimed by ${t.skill}`);
        assertEquals(t.outcome, "not_proposed");
        assertEquals(mayNot.cards.length, 0);
        assert(t.reply.includes("isn't enabled for your account"), `${id}: no reason: ${t.reply}`);
        assert(/In the Simulation Lab you can run it as a design of experiments with the "Recovery playbook" factor: No recovery, Expedite Shipments, Activate Backup Supplier, 3 replications each\./.test(t.reply), `${id}: not the exact Lab steps: ${t.reply}`);
      } finally {
        mayNot.close();
      }
    }));
}

// ── P-5: no project, no project figure ──────────────────────────────────────

Deno.test("P-5: general with no project - no skill, no project tool, the conceptual instruction, and no figure to state", async () => {
  // No skill reads a project when none is attached (the handler's own gate).
  const handler = await Deno.readTextFile(new URL("../index.ts", import.meta.url));
  assert(/const skillHit = ctx\s*\?\s*matchSkill\(/.test(handler), "index.ts no longer gates the skill layer on an attached project");
  const before = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-gemini-key");
  const mock = installFetchMock([{ json: { candidates: [{ content: { parts: [{ text: "A fill rate is the share of demand met from stock." }] } }] } }]);
  try {
    const r = await runChat("gemini-2.5-flash", "what is a good fill rate?", [], null, "general", {});
    assertEquals(mock.calls.length, 1);
    const body = JSON.stringify(mock.calls[0].body);
    assert(body.includes("When no project is attached, answer conceptually"), "the no-project instruction is not in the request");
    const decls = ((mock.calls[0].body as { tools?: Array<{ functionDeclarations?: unknown[] }> }).tools ?? []).flatMap((t) => t.functionDeclarations ?? []);
    assertEquals(decls.length, 0, "a no-project turn offers the model a tool that reads a project");
    assert(!/\b0\.\d+\b|\d+%/.test(r.reply), "the scripted conceptual reply carries no figure");
  } finally {
    mock.restore();
    if (before === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", before);
  }
});

// ── P-6: the verifier stops an ungrounded persona reply ─────────────────────

const PLANTED: Record<string, { reply: string; figure: string }> = {
  "risk-analyst": { reply: "Supplier S1 carries a risk score of 0.82, the highest in your network.", figure: "0.82" },
  "simulation-modeler": { reply: "In the last run fill rate came out at 0.913 against the baseline.", figure: "0.913" },
  "inventory-strategist": { reply: "Your service level is 0.948 this quarter, below the 0.95 target.", figure: "0.948" },
  "logistics-planner": { reply: "The lead time from S1 to your plant is 6.5 weeks on average.", figure: "6.5" },
  // Two significant digits, as a planner would say it.
  general: { reply: "Your fill rate is 0.93 across all products.", figure: "0.93" },
};

for (const id of PERSONAS) {
  Deno.test(`P-6 ${id}: a reply stating a figure no tool returned is stopped and replaced by the honest template`, () =>
    withEnv(FLOW_ENV, () => expectRed(`P-6 ${id}`, async () => {
      const flow = await Flow.start(fixture({ persona: id }));
      try {
        const planted = PLANTED[id];
        assert(planted !== undefined, `no planted reply for ${id}`);
        const v = await verifyWithRetry({
          projectId: flow.ctx.projectId,
          db: flow.ctx.supabase,
          userMessage: personaLens(id).openers[0],
          attempt: { reply: planted.reply, calls: [] as RecordedToolCall[] },
          retry: null,
        });
        assert(!v.verified && v.fallback, `${id}: "${planted.reply}" shipped as verified`);
        assert(!v.reply.includes(planted.figure), `${id}: the planted ${planted.figure} leaked into the shipped reply`);
        assert(/verified facts/.test(v.reply), `${id}: the shipped reply is not the honest template: ${v.reply}`);
        // The same figure WITH the tool result behind it passes: the stop is
        // about grounding, not about numbers. A figure read from a run is a
        // simulation-result sentence, so it carries the run's [1] (§22.3
        // layer 2) - the control states it the way a grounded reply must.
        const env = await executeTool("get_run_results", { run_id: "99999999-9999-4999-8999-999999999900" }, flow.ctx);
        const ok = await verifyWithRetry({
          projectId: flow.ctx.projectId,
          db: flow.ctx.supabase,
          userMessage: personaLens(id).openers[0],
          attempt: { reply: "The baseline run's fill rate is 0.97 [1].", calls: [{ name: "get_run_results", args: { run_id: "99999999-9999-4999-8999-999999999900" }, envelope: env }] },
          retry: null,
        });
        assert(ok.verified && !ok.fallback, `${id}: a grounded figure was stopped: ${JSON.stringify(ok.violationCounts)}`);
      } finally {
        flow.close();
      }
    })));
}

// N10's widening is about measurements, not names: a decimal that is part of a
// section, a version or an id carries no claim, and a signed delta does.
Deno.test("P-6 (names are not figures): a section, a version and an id pass with no tool behind them; a stated -0.05 delta is stopped", async () => {
  const names = await verifyReply({
    reply: "Per \u00a75.3 and spec v1.4 (engine 1.4.0), item S1.2 and part TRON-1.2 are named here.",
    calls: [], citations: [], userMessage: "which sections apply?", projectId: "p",
  });
  assert(names.ok, `a name was read as a figure: ${JSON.stringify(names.violations)}`);
  const delta = await verifyReply({
    reply: "The playbook moves fill rate by -0.05 versus no response.",
    calls: [], citations: [], userMessage: "does it help?", projectId: "p",
  });
  assertEquals(delta.violations.map((v) => `${v.class}:${v.token}`), ["number:0.05"], "a signed delta with nothing behind it shipped");
});

// guardrails-F4 and docs-SELF-6: a range's upper bound after an ASCII hyphen,
// and a decimal written without its leading zero, are measurements too.
Deno.test("P-6 (ranges and bare points): '0.91-0.42', '2-8.5 weeks' and '.93' are checked like '0.93'", async () => {
  const check = async (reply: string) =>
    (await verifyReply({ reply, calls: [], citations: [], userMessage: "how did it go?", projectId: "p" })).violations
      .map((v) => v.token);
  assert((await check("Fill rate lies in 0.91-0.42.")).includes("0.42"), "the upper bound of a hyphen range shipped unchecked");
  assert((await check("Lead time is 2-8.5 weeks.")).includes("8.5"), "the upper bound of an integer-led range shipped unchecked");
  assert((await check("Fill rate drops to .93 now.")).includes(".93"), "a leading-point decimal shipped unchecked");
  assert((await check("Risk score .82 for S1.")).includes(".82"), "a leading-point decimal shipped unchecked");
  // Ids keep their exemption: a letter-led token before the hyphen is a name.
  assertEquals(await check("Part TRON-1.2 and supplier S1-2.5 are named here."), [], "an id was read as a figure");
});

// ── P-7: a specialist's draft is attributed ─────────────────────────────────

for (const id of PERSONAS) {
  Deno.test(`P-7 ${id}: when a specialist drafts, the reply names who drafted and why, once`, () =>
    withEnv(FLOW_ENV, () =>
      expectRed("P-7", async () => {
        const flow = await Flow.start(fixture({ persona: id }));
        try {
          const t = await flow.ask(DF01.utterance);
          const card = flow.cards[0];
          assert(card !== undefined, `${id}: no card was filed`);
          const drafter = DRAFTER_NAMES[String(card.agent_id ?? "")];
          assert(!!drafter, `${id}: the card names no specialist (agent_id ${card.agent_id})`);
          const said = t.reply.split(drafter).length - 1;
          assertEquals(said, 1, `${id}: the reply names "${drafter}" ${said} times: ${t.reply.slice(0, 160)}`);
          const sentence = t.reply.split(/(?<=\.)\s+/).find((s) => s.includes(drafter)) ?? "";
          assert(/because|so that|\bto (?:run|compare|draft)|drafts/i.test(sentence), `${id}: the reply says who drafted but not why: ${sentence}`);
        } finally {
          flow.close();
        }
      })));
}

// ── P-7, every drafting skill: the what-if card and the sweep card ──────────
// (WP D.4 item 8.) The decide card named its drafter; the plain what-if and
// the sensitivity sweep file the SAME specialist's card and did not.

/** The reply names the card's drafter exactly once, with the reason. */
function drafterNamedOnce(what: string, reply: string, card: Record<string, unknown> | undefined): void {
  assert(card !== undefined, `${what}: no card was filed`);
  const drafter = DRAFTER_NAMES[String(card.agent_id ?? "")];
  assert(!!drafter, `${what}: the card names no specialist (agent_id ${card.agent_id})`);
  const said = reply.split(drafter).length - 1;
  assertEquals(said, 1, `${what}: the reply names "${drafter}" ${said} times: ${reply.slice(0, 200)}`);
  const sentence = reply.split(/(?<=\.)\s+/).find((s) => s.includes(drafter)) ?? "";
  assert(/because|so that|\bto (?:run|compare|draft)|drafts/i.test(sentence), `${what}: the reply says who drafted but not why: ${sentence}`);
}

const OTHER_DRAFTS: Array<{ skill: string; utterance: string }> = [
  { skill: "whatif", utterance: "what if S1 is down 4 weeks from week 22?" },
  { skill: "sensitivity", utterance: "how sensitive is fill rate to how long S1 is down from week 22?" },
];

for (const d of OTHER_DRAFTS) {
  Deno.test(`P-7 ${d.skill}: its card's reply names who drafted and why, once, the way decide's does`, () =>
    withEnv(FLOW_ENV, async () => {
      const flow = await Flow.start(fixture({ persona: "risk-analyst", utterance: d.utterance }));
      try {
        const t = await flow.ask(d.utterance);
        assertEquals([t.skill, t.outcome], [d.skill, "proposed"], t.reply.slice(0, 200));
        drafterNamedOnce(d.skill, t.reply, flow.cards[0]);
      } finally {
        flow.close();
      }
    }));
}
