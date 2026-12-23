// The demonstration's Sentinel moment, end to end and offline
// (docs/demo/storyline.md §5b; docs/demo/plan.md §8, WP D7).
//
// News -> a structured, verified event -> matched to OUR supplier through the
// approved supply map -> an alert a person approves -> "plan with agents": the
// same event becomes the coordinating agents' risk signal and the map edge
// their exposure map -> both arms dispatch. Every step is the production code
// path; the only scripted part is the entity-extraction sub-call, as in the
// Sentinel's own suite. The three report texts are read from
// docs/demo/news-article.md, so the demo's article and this test cannot differ.

import { reviewDump } from "./harness/review_dump.ts";
import { assert, assertEquals, assertStringIncludes } from "./harness/asserts.ts";
import { makeAgentRpcs, makeStubDb, type Row, type StubDb } from "./harness/stub_db.ts";
import { executeTool, type ToolContext, type ToolEnvelope } from "../tools.ts";
import "../agentTurn.ts"; // registers the staged tools
import { AGENTS_COMPARISON_ARMS, classifyEventType, EVENT_DURATION_DAYS } from "../../_shared/riskEvents.ts";
import { getRegisteredSource } from "../../_shared/sourceRegistry.ts";
import { applyRiskAlert } from "../../agent-apply/riskAlertApply.ts";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

interface Fixture {
  utterance: string;
  // A table snapshot, or {reuse, patch} before loadFixture merges it.
  project_snapshot: Record<string, unknown> & { reuse: string; patch: Record<string, unknown> };
  docs: Array<{ block: string; source_id: string; title: string }>;
  extraction: { entities: unknown; triples: unknown };
  expect: {
    event_type: string; status: string; independent_sources: number; matches_include: string;
    risk_signal_target: string; exposure_edge: string[]; duration_days: number; disruption_target: string;
  };
}

async function readJson(name: string): Promise<Fixture> {
  return JSON.parse(await Deno.readTextFile(new URL(`./fixtures/disruption-sentinel/${name}.json`, import.meta.url)));
}

async function loadFixture(): Promise<Fixture> {
  const f = await readJson("demo-strike-moment");
  const base = await readJson(f.project_snapshot.reuse);
  f.project_snapshot = { ...base.project_snapshot, ...f.project_snapshot.patch };
  return f;
}

/** One marked block of docs/demo/news-article.md, as plain text. */
async function block(name: string): Promise<string> {
  const md = await Deno.readTextFile(new URL("../../../../docs/demo/news-article.md", import.meta.url));
  const m = md.match(new RegExp(`<!-- ${name}:start -->\\n([\\s\\S]*?)\\n<!-- ${name}:end -->`));
  if (!m) throw new Error(`docs/demo/news-article.md has no block "${name}"`);
  return m[1].replace(/\*\*/g, "").replace(/(^|\s)\*([^*]+)\*/g, "$1$2").replace(/\s+/g, " ").trim();
}

function storedProposal(db: StubDb, env: ToolEnvelope): Row {
  assertEquals(env.kind, "proposal", `expected a proposal, got ${env.kind}: ${env.data}`);
  const id = String((env.data as Record<string, unknown>).proposal_id);
  const row = db.tables.proposals.find((p) => String(p.id) === id);
  if (!row) throw new Error(`proposal ${id} not stored`);
  return row;
}

Deno.test("demo, the Sentinel moment: three fictional reports -> a verified strike -> Supplier A through the map -> an approved alert -> the agents' risk signal, both arms dispatched", async () => {
  const fixture = await loadFixture();
  const tables = structuredClone(fixture.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const upstash = (_args: (string | number)[]) => Promise.resolve("ok");
  const ctx: ToolContext = {
    projectId: PROJECT,
    userId: USER,
    supabase: db as unknown as ToolContext["supabase"],
    draft: {
      userEmail: "a@example.com",
      threadId: "33333333-3333-4333-8333-333333333333",
      modelCode: "gemini-2.5-flash",
      providerCode: "gemini",
      canProposals: true,
      utterance: fixture.utterance,
    },
  };
  Deno.env.set("AGENT_ENABLED_IDS", "disruption-sentinel,experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  Deno.env.set("DEMO_SOURCES_ENABLED", "true");
  try {
    // 1. Sense: each report is assessed; the typer is a keyword rule, not a model.
    let rows: unknown[][] = [];
    let columns: string[] = [];
    for (const doc of fixture.docs) {
      const text = await block(doc.block);
      assertEquals(classifyEventType(text), fixture.expect.event_type, `"${doc.block}" reads as a strike`);
      const hasExtraction = Boolean(getRegisteredSource(doc.source_id)?.role.includes("extraction"));
      const queue = [JSON.stringify({ entities: fixture.extraction.entities }),
        ...(hasExtraction ? [JSON.stringify({ triples: fixture.extraction.triples })] : [])];
      ctx.extract = () => {
        const next = queue.shift();
        if (next === undefined) throw new Error("scripted extraction exhausted");
        return Promise.resolve(next);
      };
      const env = await executeTool("assess_event", { source_id: doc.source_id, text, title: doc.title }, ctx);
      assertEquals(env.kind, "table", `assess returns a table (got ${env.kind}: ${env.data})`);
      ({ columns, rows } = env.data as { columns: string[]; rows: unknown[][] });
    }
    const cell = (name: string) => rows[0][columns.indexOf(name)];
    assertEquals(String(cell("subject")), "Tavora Castings");
    assertEquals(String(cell("event_type")), fixture.expect.event_type);
    assertEquals(Number(cell("independent_sources")), fixture.expect.independent_sources);
    assertEquals(String(cell("status")), fixture.expect.status, "three independent reports verify a news event; one or two do not");
    // 2. Map: the event reaches OUR supplier through the approved map, not by name.
    assertStringIncludes(String(cell("matches")), fixture.expect.matches_include);

    const eventIds = db.tables.external_evidence
      .filter((r) => String((r.triple as Record<string, unknown>).relation) === "EventReported")
      .map((r) => String(r.id));
    assertEquals(eventIds.length, 3);

    // 3. The alert, with "plan with agents": a card for a person, nothing run yet.
    const draft = await executeTool("draft_risk_alert", {
      event_type: "strike", subject_name: "Tavora Castings", evidence_ids: eventIds, plan_with_agents: true,
    }, ctx);
    const alert = storedProposal(db, draft);
    assertEquals(String(alert.status), "proposed", "a card waiting for a person");
    assertEquals(db.tables.simulation_runs.length, 0, "no run before the approval");
    const payload = alert.payload as Record<string, unknown>;
    // Made-up reports are filed under the demonstration sources, never under a
    // real agency's feed, and the card says so in its title and its payload.
    for (const doc of fixture.docs) assertEquals(getRegisteredSource(doc.source_id)?.demonstration, true, doc.source_id);
    assertStringIncludes(String(alert.title), "(fictional, for demonstration)");
    assertEquals(((payload.event as Record<string, unknown>).corroboration as Record<string, unknown>).demonstration, true);
    const deep = ((payload.matched_entities ?? []) as Array<Record<string, unknown>>)
      .find((m) => String(m.kind) === "deep_tier_supplier");
    assert(deep, "the match through the map is on the card");
    assertEquals(String(deep!.entity_id), "A");
    assertEquals((deep!.via_evidence_ids as string[]).length, 3, "and cites the three map rows it rests on");

    // 4. The alert IS the agents' warning: signal on the firm, edge to Supplier A.
    const coordination = payload.coordination as {
      risk_signals: Array<Record<string, unknown>>; exposure_map: Array<Record<string, unknown>>;
    };
    assertEquals(coordination.risk_signals.map((s) => String(s.target)), [fixture.expect.risk_signal_target]);
    assertEquals(String(coordination.risk_signals[0].status), "verified");
    assertEquals(coordination.exposure_map.map((e) => [e.upstream_id, e.supplier_id, e.confidence]), [fixture.expect.exposure_edge]);
    // What the rule-based path does NOT read from the text (the article says
    // "in eight weeks" and "ten to eighteen weeks"): the per-type default applies.
    assertEquals(Number(coordination.risk_signals[0].duration_days), EVENT_DURATION_DAYS.strike);
    assertEquals(Number(coordination.risk_signals[0].duration_days), fixture.expect.duration_days);
    assertEquals(Number(coordination.risk_signals[0].onset_delay_days), 0);

    const linked = payload.linked_experiment as Record<string, unknown>;
    assertEquals(linked.experiment_type, "comparison");
    assertEquals(linked.arms, [...AGENTS_COMPARISON_ARMS]);
    const spec = db.tables.proposals.find((p) => String(p.id) === String(linked.proposal_id))!;
    const arms = (spec.payload as Record<string, unknown>).arms as Array<Record<string, unknown>>;
    assert(arms[0].recovery_overrides === undefined, "the reference arm runs the project's policies untouched");
    const coord = (arms[1].recovery_overrides as { coordination: Record<string, unknown> }).coordination;
    assertEquals(coord.enabled, true);
    assertEquals((coord.risk_signals as Array<Record<string, unknown>>).map((s) => String(s.target)), [fixture.expect.risk_signal_target]);
    assertEquals((coord.exposure_map as Array<Record<string, unknown>>).map((e) => String(e.supplier_id)), ["A"]);
    const scenario = (spec.payload as Record<string, unknown>).new_scenario as { disruption_schedule: Array<Record<string, unknown>> };
    assertEquals(String(scenario.disruption_schedule[0].target), fixture.expect.disruption_target, "both arms face the same event, at Supplier A");

    await reviewDump("sentinel", { assessed: { columns, rows }, alert: structuredClone(alert), experiment: structuredClone(spec) });

    // 5. Approve: only now do the two arms dispatch, through the one path.
    alert.status = "approved";
    const result = await applyRiskAlert(db, { upstash }, {
      projectId: PROJECT,
      payload: alert.payload as Record<string, unknown>,
      grounding: alert.grounding as Record<string, unknown>,
      userId: USER,
    });
    assertEquals(result.arms?.length, 2, "current policies, and the coordinating agents");
    assertEquals(db.tables.simulation_runs.length, 2);
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
    Deno.env.delete("DEMO_SOURCES_ENABLED");
  }
});

Deno.test("demo, the Sentinel moment: one report alone files no alert", async () => {
  const fixture = await loadFixture();
  const tables = structuredClone(fixture.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const ctx: ToolContext = {
    projectId: PROJECT, userId: USER, supabase: db as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "gemini-2.5-flash",
      providerCode: "gemini", canProposals: true, utterance: fixture.utterance },
  };
  Deno.env.set("AGENT_ENABLED_IDS", "disruption-sentinel,experiment-designer");
  Deno.env.set("AGENT_EXPERIMENT_TYPES", "single,comparison");
  Deno.env.set("DEMO_SOURCES_ENABLED", "true");
  try {
    const doc = fixture.docs[0];
    const queue = [JSON.stringify({ entities: fixture.extraction.entities }), JSON.stringify({ triples: [] })];
    ctx.extract = () => Promise.resolve(queue.shift() ?? "{}");
    const env = await executeTool("assess_event", { source_id: doc.source_id, text: await block(doc.block), title: doc.title }, ctx);
    const { columns, rows } = env.data as { columns: string[]; rows: unknown[][] };
    assert(String(rows[0][columns.indexOf("status")]) !== "verified", "one news report is not verified");
    const id = String(rows[0][columns.indexOf("evidence_id")]);
    const draft = await executeTool("draft_risk_alert", { event_type: "strike", subject_name: "Tavora Castings", evidence_ids: [id] }, ctx);
    assertEquals(draft.kind, "text", "refused, with the reason");
    assertEquals(db.tables.proposals.length, 0, "no card");
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
    Deno.env.delete("AGENT_EXPERIMENT_TYPES");
    Deno.env.delete("DEMO_SOURCES_ENABLED");
  }
});

Deno.test("demo, the Sentinel moment: a fictional report is refused where demonstrations are off", async () => {
  const fixture = await loadFixture();
  const tables = structuredClone(fixture.project_snapshot) as Record<string, Row[]>;
  const db = makeStubDb(tables, makeAgentRpcs(tables));
  const ctx: ToolContext = {
    projectId: PROJECT, userId: USER, supabase: db as unknown as ToolContext["supabase"],
    draft: { userEmail: "a@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "gemini-2.5-flash",
      providerCode: "gemini", canProposals: true, utterance: fixture.utterance },
  };
  Deno.env.set("AGENT_ENABLED_IDS", "disruption-sentinel,experiment-designer,network-cartographer");
  Deno.env.delete("DEMO_SOURCES_ENABLED");
  try {
    const before = db.tables.external_evidence.length;
    const doc = fixture.docs[0];
    ctx.extract = () => { throw new Error("the text must not be read"); };
    const env = await executeTool("assess_event", { source_id: doc.source_id, text: await block(doc.block), title: doc.title }, ctx);
    assertEquals(env.kind, "text");
    assertStringIncludes(String(env.data), "demonstrations are not enabled");
    assertEquals(db.tables.external_evidence.length, before, "nothing stored");
  } finally {
    Deno.env.delete("AGENT_ENABLED_IDS");
  }
});
