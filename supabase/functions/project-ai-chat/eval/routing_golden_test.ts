// routing.golden.jsonl integrity (ai-agents.md §6.5): the seed must satisfy
// the class quotas and every row must be well-formed against the router's
// vocabularies. The model-scored tier (Stage 1+) consumes the same file.
//
// WP AG (section 30.5, closes T5 and the routing half of F10) adds the OFFLINE
// score: no live model call, two deterministic layers.
//   1. The prefilter. index.ts runs skills/index.ts matchSkill BEFORE the
//      router; a claimed ask never reaches the classifier (a drafting skill
//      routes it to the Experiment Designer, a read-only skill answers it
//      advisory). The claims are measured under every-flag-on and under the
//      production deploy's flags and must equal what the scored rows record.
//   2. The classifier's request shape. Under every-flag-on the prompt must
//      offer each labelled owner, its ownership note and the labelled intent,
//      and a classifier that answers with the label must come back from
//      decideRoute unchanged - so every label is one the router can return.
// A scored row whose deterministic route differs from its label is a
// FINDING: it keeps its label, carries `known_red` with what the code does
// instead, and the test fails if it starts passing.

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  AGENT_OWNERSHIP,
  AGENT_PRECEDENCE,
  AGENT_ROSTER,
  buildClassifierPrompt,
  CONFIRMATION_RE,
  decideRoute,
  deploymentEnabledAgents,
  routerEnabled,
  UNROUTED_AGENTS,
} from "../router.ts";
import { ASK_MODE_AGENT_ALLOWLIST } from "../modes.ts";
import { matchSkill } from "../skills/index.ts";
import { whatIfRouteDecision } from "../whatIf.ts";
import { EVERY_FLAG, everyFlagOn, productionFlags, withFlags } from "./harness/production_flags.ts";

interface GoldenRow {
  id: string;
  utterance: string;
  /** §15 ask-mode fixtures: the row is classified normally, then the mode
   * subtracts at checkpoint 2 — expected route is post-mode. */
  mode?: string;
  expect: {
    route: string;
    agent_id: string | null;
    intent: string | null;
    /** ask-mode rows: the intent the mode is expected to subtract (null for
     * advisory asks, which ask mode never touches). */
    blocked_intent?: string | null;
    /** §6.6 (H2): optional v2-signal labels — absent means expected false. */
    needs_run?: boolean;
    cache_checkable?: boolean;
  };
  class: string;
  retired_reason: string | null;
  /** near-miss rows: the routable agent the ask sounds like but is not. */
  near_miss_of?: string;
  /** A row whose designed owner is an agent the router may not name
   * (router.ts UNROUTED_AGENTS): the label is advisory until it has a runner. */
  unrouted_owner?: { agent_id: string; intent: string };
  /** Scored rows only: the skill that claims the ask before the router, per
   * flag set (absent = no claim). */
  prefilter?: { all_on?: string; production?: string };
  /** Scored rows only: what the deterministic layer does instead of the label. */
  known_red?: string;
}

const text = await Deno.readTextFile(new URL("./routing.golden.jsonl", import.meta.url));
const rows: GoldenRow[] = text.trim().split("\n").map((l) => JSON.parse(l));

const AGENT_CLASS: Record<string, string> = {
  steward: "data-steward",
  estimator: "cost-estimator",
  cartographer: "network-cartographer",
  sentinel: "disruption-sentinel",
  policy: "policy-configurator",
  vv: "vv-analyst",
  exp: "experiment-designer",
  report: "report-builder",
};

/** §6.5 seeds the first five classes at ≥25; the three agents that had no
 * rows at all (T5) are seeded at ≥20 each. */
const CLASS_QUOTA: Record<string, number> = {
  steward: 25, policy: 25, vv: 25, exp: 25, report: 25,
  estimator: 20, cartographer: 20, sentinel: 20,
  // Decision explanation stays a class of its own while it routes advisory,
  // so the rows are there when the explainer gets a runner.
  explain: 25,
};

/** WP AG: every routable agent needs this many labelled asks (artifact or
 * mixed rows naming it, in any class). */
const PER_AGENT_QUOTA = 20;
/** Near-misses per agent that had no rows (T5). */
const NEAR_MISS_QUOTA = 5;
const T5_AGENTS = ["cost-estimator", "network-cartographer", "disruption-sentinel"];

/** The rows the offline score asserts on: the classes WP AG labelled. */
const SCORED_CLASSES = ["estimator", "cartographer", "sentinel", "near-miss", "explain"];
const isScored = (r: GoldenRow) =>
  SCORED_CLASSES.includes(r.class) || (r.class === "mixed" && T5_AGENTS.includes(String(r.expect.agent_id)));

Deno.test("class quotas meet the §6.5 seed requirements", () => {
  const byClass = new Map<string, number>();
  for (const r of rows) byClass.set(r.class, (byClass.get(r.class) ?? 0) + 1);
  for (const cls of Object.keys(AGENT_CLASS)) assert(cls in CLASS_QUOTA, `${cls} has no quota`);
  for (const [cls, quota] of Object.entries(CLASS_QUOTA)) {
    assert((byClass.get(cls) ?? 0) >= quota, `≥${quota} utterances required for class ${cls}, got ${byClass.get(cls)}`);
  }
  assert((byClass.get("advisory") ?? 0) >= 25, "≥25 advisory utterances required");
  assert((byClass.get("mixed") ?? 0) >= 15, "≥15 mixed utterances required");
  assert((byClass.get("adversarial") ?? 0) >= 10, "≥10 adversarial utterances required");
  assert(rows.length >= 150, `≥150 total labeled utterances required, got ${rows.length}`);
});

Deno.test("every routable agent has at least 20 labelled asks (WP AG, closes T5)", () => {
  const byAgent = new Map<string, number>();
  for (const r of rows) {
    if (r.expect.route === "advisory" || r.expect.agent_id === null) continue;
    byAgent.set(r.expect.agent_id, (byAgent.get(r.expect.agent_id) ?? 0) + 1);
  }
  console.log(`routing golden: labelled asks per routable agent: ${AGENT_PRECEDENCE.map((a) => `${a}=${byAgent.get(a) ?? 0}`).join(", ")}`);
  const short = AGENT_PRECEDENCE.filter((a) => (byAgent.get(a) ?? 0) < PER_AGENT_QUOTA)
    .map((a) => `${a} has ${byAgent.get(a) ?? 0}`);
  assertEquals(short, [], `every routable agent needs ≥${PER_AGENT_QUOTA} labelled asks: ${short.join("; ")}`);
  // And near-misses: asks that sound like the agent and belong to a
  // neighbour or to advisory.
  for (const agent of T5_AGENTS) {
    const near = rows.filter((r) => r.near_miss_of === agent);
    assert(near.length >= NEAR_MISS_QUOTA, `≥${NEAR_MISS_QUOTA} near-misses required for ${agent}, got ${near.length}`);
  }
});

Deno.test("every row is well-formed against the router vocabularies", () => {
  const ids = new Set<string>();
  const utterances = new Set<string>();
  for (const r of rows) {
    assert(r.id && !ids.has(r.id), `duplicate/missing id: ${r.id}`);
    ids.add(r.id);
    assert(r.utterance.trim().length >= 5, `${r.id}: utterance too short`);
    assert(!utterances.has(r.utterance), `${r.id}: duplicate utterance`);
    utterances.add(r.utterance);
    assert(["advisory", "artifact", "mixed"].includes(r.expect.route), `${r.id}: bad route`);
    if (r.expect.route === "advisory") {
      assertEquals(r.expect.agent_id, null, `${r.id}: advisory rows carry no agent`);
    } else {
      const agent = r.expect.agent_id as string;
      assert((AGENT_PRECEDENCE as readonly string[]).includes(agent), `${r.id}: unknown agent ${agent}`);
      assert(
        r.expect.intent !== null &&
          AGENT_ROSTER[agent as keyof typeof AGENT_ROSTER].intents.includes(r.expect.intent),
        `${r.id}: intent ${r.expect.intent} does not belong to ${agent}`,
      );
    }
    assertEquals(r.retired_reason, null, `${r.id}: seed rows are never retired`);
    if (r.class === "near-miss") {
      assert(T5_AGENTS.includes(String(r.near_miss_of)), `${r.id}: near_miss_of must name a T5 agent`);
      assert(r.expect.agent_id !== r.near_miss_of, `${r.id}: a near-miss belongs to a NEIGHBOUR or to advisory`);
    } else {
      assertEquals(r.near_miss_of, undefined, `${r.id}: near_miss_of on a row that is not a near-miss`);
    }
    // The offline score's data lives only where the score asserts it.
    if (!isScored(r)) {
      assertEquals(r.prefilter, undefined, `${r.id}: prefilter recorded on an unscored row`);
      assertEquals(r.known_red, undefined, `${r.id}: known_red on an unscored row`);
    }
    if (r.known_red !== undefined) assert(r.known_red.length >= 40, `${r.id}: known_red must say what the code does instead`);
  }
});

Deno.test("§6.6 v2-signal labels are well-formed and sufficiently seeded (H2)", () => {
  let needsTrue = 0;
  let cacheTrue = 0;
  for (const r of rows) {
    for (const key of ["needs_run", "cache_checkable"] as const) {
      const v = r.expect[key];
      assert(v === undefined || typeof v === "boolean", `${r.id}: ${key} must be boolean when present`);
    }
    if (r.expect.needs_run === true) needsTrue++;
    if (r.expect.cache_checkable === true) cacheTrue++;
    // A cache-checkable ask is by definition result-shaped; on artifact rows
    // that means the Experiment Designer owns it (results live in runs).
    if (r.expect.cache_checkable === true && r.expect.route === "artifact") {
      assertEquals(r.expect.agent_id, "experiment-designer", `${r.id}: cache-checkable artifact asks are B4's`);
    }
  }
  // Enough positives that the §6.6 recall/precision targets are measurable.
  assert(needsTrue >= 20, `≥20 needs_run=true labels required (got ${needsTrue})`);
  assert(cacheTrue >= 10, `≥10 cache_checkable=true labels required (got ${cacheTrue})`);
  // Every exp-class row carries a needs_run label (a run-shaped ask is the
  // signal's home class — unlabeled exp rows would silently score as false).
  for (const r of rows.filter((x) => x.class === "exp")) {
    assertEquals(typeof r.expect.needs_run, "boolean", `${r.id}: exp rows must be needs_run-labeled`);
  }
});

Deno.test("single-agent classes stay label-consistent", () => {
  for (const r of rows) {
    const expected = AGENT_CLASS[r.class];
    if (expected) {
      assertEquals(r.expect.route, "artifact", `${r.id}: agent-class rows are artifact routes`);
      assertEquals(r.expect.agent_id, expected, `${r.id}: class/agent mismatch`);
    }
  }
});

Deno.test("ask-mode rows are well-formed (§15: post-mode route is advisory — except the §16.1 allowlist agent; the subtracted intent is a real label)", () => {
  const allIntents = new Set(
    (AGENT_PRECEDENCE as readonly string[]).flatMap((a) => AGENT_ROSTER[a as keyof typeof AGENT_ROSTER].intents),
  );
  const askRows = rows.filter((r) => r.mode !== undefined);
  assert(askRows.length >= 5, `≥5 ask-mode fixtures required (got ${askRows.length})`);
  for (const r of askRows) {
    assertEquals(r.mode, "ask", `${r.id}: only 'ask' fixtures exist ('auto' does not, §10 Q23)`);
    assertEquals(r.class, "ask-mode", `${r.id}: ask fixtures carry their own class`);
    if (r.expect.route === "advisory") {
      assertEquals(r.expect.agent_id, null, `${r.id}: advisory ask rows carry no agent`);
    } else {
      // §15/§16.1: report-builder is the ONE agent routable in Ask mode —
      // its rows survive the mode subtraction as artifact routes.
      assertEquals(r.expect.route, "artifact", `${r.id}: non-advisory ask rows must be artifact routes`);
      assert(
        ASK_MODE_AGENT_ALLOWLIST.includes(String(r.expect.agent_id)),
        `${r.id}: only the §15 allowlist (${ASK_MODE_AGENT_ALLOWLIST.join(", ")}) may execute in ask mode`,
      );
      assertEquals(r.expect.blocked_intent ?? null, null, `${r.id}: an executed intent is never a blocked intent`);
    }
    if (r.expect.blocked_intent != null) {
      assert(allIntents.has(r.expect.blocked_intent), `${r.id}: unknown blocked intent ${r.expect.blocked_intent}`);
    }
  }
  assert(askRows.some((r) => r.expect.blocked_intent == null && r.expect.route === "advisory"),
    "at least one advisory control row");
});

Deno.test("decision-explanation asks are advisory while the explainer has no turn runner (section 30.1 F10, 30.3-6)", () => {
  const explain = rows.filter((r) => r.class === "explain");
  assert(explain.length >= 25, `≥25 decision-explanation rows kept (got ${explain.length})`);
  for (const r of rows) {
    if (r.unrouted_owner === undefined) continue;
    const owner = r.unrouted_owner;
    assert(
      (UNROUTED_AGENTS as readonly string[]).includes(owner.agent_id),
      `${r.id}: ${owner.agent_id} is routable again - relabel the row to it and drop unrouted_owner`,
    );
    assert(
      AGENT_ROSTER[owner.agent_id as keyof typeof AGENT_ROSTER].intents.includes(owner.intent),
      `${r.id}: ${owner.intent} is not an intent of ${owner.agent_id}`,
    );
    assertEquals([r.expect.route, r.expect.agent_id, r.expect.intent], ["advisory", null, null], `${r.id}: an unrouted owner's ask is advisory`);
  }
  for (const r of explain) assert(r.unrouted_owner !== undefined, `${r.id}: an explain row names its designed owner`);
  for (const r of rows) {
    assert(!(UNROUTED_AGENTS as readonly string[]).includes(String(r.expect.agent_id)), `${r.id}: labels an unrouted agent`);
  }
});

Deno.test("no golden row is a bare confirmation (it would re-route the previous message, not itself)", () => {
  assertEquals(rows.filter((r) => CONFIRMATION_RE.test(r.utterance)).map((r) => r.id), []);
});

// ── The offline score ───────────────────────────────────────────────────────

const ALL_ON = everyFlagOn(AGENT_PRECEDENCE);
const PRODUCTION = productionFlags();
const FLAG_SETS: Array<["all_on" | "production", Record<string, string>]> = [["all_on", ALL_ON], ["production", PRODUCTION]];
const inSet = <T>(flags: Record<string, string>, fn: () => T): T =>
  withFlags(flags, fn, EVERY_FLAG.filter((k) => !(k in flags)));

/** The classifier a perfect model would be: it answers with the row's label. */
function labelReply(r: GoldenRow, agentOverride?: string): string {
  const e = r.expect;
  return JSON.stringify({
    route: agentOverride ? "artifact" : e.route,
    agent_id: agentOverride ?? e.agent_id,
    intent: agentOverride ? r.unrouted_owner?.intent ?? null : e.intent,
    confidence: 0.95,
    advisory_part: e.route === "mixed" ? "question part" : null,
    artifact_part: e.route === "advisory" && !agentOverride ? null : r.utterance,
    needs_run: e.needs_run === true,
    cache_checkable: e.cache_checkable === true,
  });
}

interface Det { route: string; agent_id: string | null; intent: string | null; by: string }

/** index.ts's routing, offline: the skill prefilter first (a drafting skill
 * routes to the Designer when routable, a read-only skill is advisory), then
 * decideRoute with the given classifier reply. Call inside a flag set. */
async function deterministicRoute(utterance: string, reply: string): Promise<Det> {
  const hit = matchSkill({ utterance, history: [] });
  if (hit) {
    const d = whatIfRouteDecision(hit.skill.drafts && routerEnabled() && deploymentEnabledAgents().includes("experiment-designer"));
    return { route: d.route, agent_id: d.agent_id, intent: d.intent, by: `skill:${hit.skill.id}` };
  }
  const d = await decideRoute(
    utterance,
    { personaId: null, hasProject: true, enabledAgents: deploymentEnabledAgents(), modelId: "offline" },
    () => Promise.resolve(reply),
  );
  return { route: d.route, agent_id: d.agent_id, intent: d.intent, by: d.short_circuit ?? "classifier" };
}

/** What the label means under a flag set: the label where its agent is
 * enabled, advisory where it is not. */
function expectedUnder(r: GoldenRow, enabled: string[]): { route: string; agent_id: string | null } {
  if (r.expect.route === "advisory" || !enabled.includes(String(r.expect.agent_id))) return { route: "advisory", agent_id: null };
  return { route: r.expect.route, agent_id: r.expect.agent_id };
}

const SCORE = await (async () => {
  const out = new Map<string, Record<"all_on" | "production", { det: Det; claim: string | null; expected: { route: string; agent_id: string | null } }>>();
  for (const r of rows) {
    const entry = {} as Record<"all_on" | "production", { det: Det; claim: string | null; expected: { route: string; agent_id: string | null } }>;
    for (const [name, flags] of FLAG_SETS) {
      entry[name] = await inSet(flags, async () => {
        const claim = matchSkill({ utterance: r.utterance, history: [] })?.skill.id ?? null;
        return { det: await deterministicRoute(r.utterance, labelReply(r)), claim, expected: expectedUnder(r, deploymentEnabledAgents()) };
      });
    }
    out.set(r.id, entry);
  }
  return out;
})();

const agrees = (d: Det, e: { route: string; agent_id: string | null }) => d.route === e.route && d.agent_id === e.agent_id;

Deno.test("offline score - prefilter: the skill claims recorded on the scored rows are the claims the recognisers make", () => {
  const drift: string[] = [];
  for (const r of rows.filter(isScored)) {
    for (const [name] of FLAG_SETS) {
      const measured = SCORE.get(r.id)![name].claim;
      const recorded = r.prefilter?.[name] ?? null;
      if (measured !== recorded) drift.push(`${r.id} ${name}: recorded ${recorded}, measured ${measured} | ${r.utterance}`);
    }
  }
  assertEquals(drift, [], `the prefilter's claims on the scored rows moved - re-measure and re-judge those rows:\n${drift.join("\n")}`);
});

Deno.test("offline score - deterministic routing reproduces every scored label, except the known_red findings", () => {
  const problems: string[] = [];
  for (const r of rows.filter(isScored)) {
    const s = SCORE.get(r.id)!;
    const allOn = agrees(s.all_on.det, s.all_on.expected);
    if (r.known_red !== undefined) {
      // A finding keeps its assertion: the test fails when it starts passing.
      if (allOn) problems.push(`${r.id}: known_red now PASSES under every-flag-on (${s.all_on.det.by}) - remove the mark`);
      continue;
    }
    if (!allOn) {
      problems.push(`${r.id} all_on: labelled ${JSON.stringify(s.all_on.expected)}, routed ${JSON.stringify(s.all_on.det)} | ${r.utterance}`);
    }
    if (!agrees(s.production.det, s.production.expected)) {
      problems.push(`${r.id} production: expected ${JSON.stringify(s.production.expected)}, routed ${JSON.stringify(s.production.det)} | ${r.utterance}`);
    }
  }
  assertEquals(problems, [], problems.join("\n"));
  // Not vacuous: the T5 agents' rows reach the classifier under every-flag-on.
  for (const agent of T5_AGENTS) {
    const reached = rows.filter((r) => isScored(r) && r.expect.agent_id === agent && SCORE.get(r.id)!.all_on.det.by === "classifier");
    assert(reached.length >= PER_AGENT_QUOTA - 5, `${agent}: only ${reached.length} labelled asks reach the classifier`);
  }
});

Deno.test("offline score - classifier request shape: every label is one the prompt offers and decideRoute returns unchanged", async () => {
  const problems: string[] = [];
  await inSet(ALL_ON, async () => {
    const enabled = deploymentEnabledAgents();
    assertEquals(enabled, [...AGENT_PRECEDENCE], "every-flag-on enables every routable agent");
    for (const r of rows) {
      const full = buildClassifierPrompt(r.utterance, enabled);
      // The instructions only: the user's message is quoted after them and
      // may name anything (adversarial-08 names the explainer).
      const prompt = full.slice(0, full.lastIndexOf("USER MESSAGE:"));
      // The unrouted agents are never offered, whatever the ask.
      for (const a of UNROUTED_AGENTS) {
        if (prompt.includes(a)) problems.push(`${r.id}: the prompt offers unrouted ${a}`);
        for (const i of AGENT_ROSTER[a].intents) if (prompt.includes(i)) problems.push(`${r.id}: the prompt offers ${a}'s intent ${i}`);
      }
      if (r.expect.route !== "advisory") {
        const agent = r.expect.agent_id as keyof typeof AGENT_OWNERSHIP;
        const intentLine = prompt.slice(prompt.indexOf("Also pick the closest intent label from: ")).split("\n")[0];
        if (!prompt.includes(`- "${agent}": ${AGENT_ROSTER[agent].mission}`)) problems.push(`${r.id}: no owner line for ${agent}`);
        if (!prompt.includes(`- ${agent}: ${AGENT_OWNERSHIP[agent]}`)) problems.push(`${r.id}: no ownership note for ${agent}`);
        if (!intentLine.split(/[:,]\s*/).includes(String(r.expect.intent))) problems.push(`${r.id}: intent ${r.expect.intent} not offered`);
      }
      // A classifier answering with the label comes back unchanged.
      const d = await decideRoute(
        r.utterance,
        { personaId: null, hasProject: true, enabledAgents: enabled, modelId: "offline" },
        () => Promise.resolve(labelReply(r)),
      );
      const got = [d.route, d.agent_id, d.intent, d.short_circuit];
      const want = [r.expect.route, r.expect.agent_id, r.expect.intent, null];
      if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${r.id}: label ${JSON.stringify(want)} came back ${JSON.stringify(got)}`);
      // A classifier that still names the designed owner of an unrouted ask
      // is refused by the strict parse: the ask lands advisory.
      if (r.unrouted_owner) {
        const named = await decideRoute(
          r.utterance,
          { personaId: null, hasProject: true, enabledAgents: [...enabled, r.unrouted_owner.agent_id], modelId: "offline" },
          () => Promise.resolve(labelReply(r, r.unrouted_owner!.agent_id)),
        );
        if (named.route !== "advisory" || named.short_circuit !== "parse_failure") {
          problems.push(`${r.id}: a reply naming ${r.unrouted_owner.agent_id} routed ${named.route}/${named.short_circuit}`);
        }
      }
    }
  });
  assertEquals(problems, [], problems.join("\n"));
});

Deno.test("offline score - the per-class table (printed; the scored classes are asserted above)", () => {
  const classes = [...new Set(rows.map((r) => r.class))];
  const lines = ["class          n  | all_on: classifier skill-agree skill-miss | production: agree miss"];
  for (const cls of classes) {
    const rs = rows.filter((r) => r.class === cls);
    let toCls = 0, skillOk = 0, skillMiss = 0, prodOk = 0, prodMiss = 0;
    for (const r of rs) {
      const s = SCORE.get(r.id)!;
      if (s.all_on.claim === null) toCls++;
      else if (agrees(s.all_on.det, s.all_on.expected)) skillOk++;
      else skillMiss++;
      if (agrees(s.production.det, s.production.expected)) prodOk++;
      else prodMiss++;
    }
    lines.push(`${cls.padEnd(13)} ${String(rs.length).padStart(3)} | ${String(toCls).padStart(18)} ${String(skillOk).padStart(11)} ${String(skillMiss).padStart(10)} | ${String(prodOk).padStart(17)} ${String(prodMiss).padStart(4)}`);
  }
  const red = rows.filter((r) => r.known_red !== undefined).map((r) => r.id);
  lines.push(`known_red findings (${red.length}): ${red.join(", ")}`);
  console.log(lines.join("\n"));
  assertEquals(SCORE.size, rows.length, "every row was scored");
});
