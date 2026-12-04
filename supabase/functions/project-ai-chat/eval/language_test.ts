// Suite L — language (ai-agents.md section 30.5; closes section 30.1 F3, F4).
//
// Understanding is a PARSE, widened by a paraphrase table and never by the
// model (section 30.3-5). fixtures/decision/paraphrases.jsonl holds the
// wordings a supply-chain planner types, each with the parse it must
// produce, and the near-misses that must stay unclaimed:
//
//   disruption  the wording of the disruption  -> parseWhatIf
//   timing      the form of start and duration -> parseWhatIf
//   kpi         the KPI the question is about  -> parseKpi
//   goal        a stated target, or cheapest   -> parseGoal
//   decision    the response words             -> DECISION_WORDS
//   near_miss   NOT a disruption or decision ask: parseWhatIf returns null
//               and no drafting skill claims it
//
// One Deno test per row, so a red row is named in the output and the
// per-vocabulary baseline (section 30.7 D.0) is a count of test names.
//
// The published examples are checked from the live registry, never from a
// copy: an example a skill prints in "what can you do?" that the same skill
// does not claim is a promise the product breaks (F3 was exactly that).

import { assert, assertEquals } from "./harness/asserts.ts";
import { parseWhatIf } from "../whatIf.ts";
import { matchSkill, SKILLS, whatIfSkill } from "../skills/index.ts";
import { personaLens } from "../agents.ts";
import { KPI_ORDER, LOWER_IS_BETTER } from "../skills/common.ts";
import { DECISION_WORDS, kpiInRuns, parseGoal, parseKpi, unreadTarget, VOCABULARY } from "../skills/vocabulary.ts";
import registry from "../../_shared/registry.generated.json" with { type: "json" };

// Every skill on, whatever an earlier test file left behind.
Deno.env.delete("MODELER_SKILLS");
Deno.env.delete("WHATIF_LOOP_ENABLED");

type Vocab = "disruption" | "timing" | "kpi" | "goal" | "decision" | "near_miss";

interface Row {
  id: string;
  vocab: Vocab;
  utterance: string;
  /** false = read as the subject of a follow-up (parseWhatIf requireQuestion:false). */
  question?: boolean;
  note?: string;
  expect: Record<string, unknown> | null;
  /** goal rows only: true = a target WAS stated and could not be used, so the
   * answer must say so (unreadTarget) rather than drop it or read it as a level. */
  unread?: boolean;
}

const rows: Row[] = (await Deno.readTextFile(new URL("./fixtures/decision/paraphrases.jsonl", import.meta.url)))
  .split("\n").filter(Boolean).map((l) => JSON.parse(l));

/** The owner's sentence (section 30.5 DF-01). */
const OWNER_SENTENCE = "what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do?";

const QUOTA: Record<Vocab, number> = { disruption: 30, timing: 30, kpi: 30, goal: 30, decision: 30, near_miss: 40 };

/** The skill (if any) that claims a message with no history. */
function claimedBy(utterance: string): { id: string; drafts: boolean } | null {
  const hit = matchSkill({ utterance, history: [] });
  return hit ? { id: hit.skill.id, drafts: hit.skill.drafts } : null;
}

// ── the fixture itself ──────────────────────────────────────────────────────

Deno.test("L fixture: unique ids, a known vocabulary on every row, and the section 30.5 quotas", () => {
  assertEquals(new Set(rows.map((r) => r.id)).size, rows.length, "row ids are unique");
  for (const r of rows) assert(r.vocab in QUOTA, `${r.id}: unknown vocab ${r.vocab}`);
  for (const [vocab, min] of Object.entries(QUOTA)) {
    const n = rows.filter((r) => r.vocab === vocab).length;
    assert(n >= min, `${vocab}: ${n} rows, section 30.5 needs at least ${min}`);
  }
});

Deno.test("L fixture: the owner's sentence is a disruption, a KPI and a decision row", () => {
  for (const vocab of ["disruption", "kpi", "decision"]) {
    assert(
      rows.some((r) => r.vocab === vocab && r.utterance === OWNER_SENTENCE),
      `the owner's sentence is missing from the ${vocab} rows`,
    );
  }
});

Deno.test("L fixture: the what-if skill's published example is a row (read from the registry)", () => {
  assert(
    rows.some((r) => r.vocab === "disruption" && r.utterance === whatIfSkill.example),
    `"${whatIfSkill.example}" is published by the what-if skill and is not a disruption row`,
  );
});

/** The owner's demo sentence (2026-12-04): typed in production on a project
 * with a Validated Model. It says neither "what if" nor "?", so no skill read
 * it and the LLM tool loop answered instead of the deterministic what-if path. */
const DEMO_SENTENCE = "if there are a disruption with supplier S-FAST at week 30, disruption last 2 weeks, what are impacts";

Deno.test("L fixture: the owner's demo sentence (2026-12-04) is a disruption row, claimed by the what-if skill", () => {
  assert(
    rows.some((r) => r.vocab === "disruption" && r.utterance === DEMO_SENTENCE),
    "the owner's demo sentence is missing from the disruption rows",
  );
  // An impact ask with no response words: the what-if skill's, not decide's.
  assertEquals(claimedBy(DEMO_SENTENCE), { id: "whatif", drafts: true });
});

// The decide skill answers the owner's question end to end (section 30.3-1).
// Its published example IS the owner's sentence, and the Risk Analyst's
// opening question is the same ask about a supplier the stored analysis
// names: both are decision rows, and both are claimed by decide - not by
// what-if (which would stop at the impact) nor mitigation (which would skip it).
Deno.test("L fixture: the decide skill's example and the Risk Analyst's opener are decision rows, claimed by decide", () => {
  const decide = SKILLS.find((s) => s.id === "decide");
  assert(decide, "no decide skill is registered");
  assertEquals(decide.example, OWNER_SENTENCE);
  const opener = personaLens("risk-analyst").openers[0];
  for (const u of [decide.example, opener]) {
    assert(rows.some((r) => r.vocab === "decision" && r.utterance === u), `"${u}" is not a decision row`);
    assert(DECISION_WORDS.test(u), `"${u}" carries no decision words`);
    assertEquals(claimedBy(u), { id: "decide", drafts: true }, u);
  }
});

// ── one test per row ────────────────────────────────────────────────────────

for (const row of rows) {
  Deno.test(`L ${row.vocab} ${row.id}: ${row.utterance}`, () => {
    const u = row.utterance;
    if (row.vocab === "disruption" || row.vocab === "timing") {
      const ask = parseWhatIf(u, row.question === false ? { requireQuestion: false } : undefined);
      assert(ask !== null, "not read as a disruption what-if");
      assertEquals(
        { targets: ask.targets, startWeek: ask.startWeek, durationWeeks: ask.durationWeeks, magnitudePct: ask.magnitudePct },
        row.expect,
      );
      return;
    }
    if (row.vocab === "kpi") {
      const hit = parseKpi(u);
      assertEquals(hit?.key ?? null, row.expect!.key);
      if (hit) {
        // ONE authority for a KPI's direction: the regexp compareOnKpi reads.
        assertEquals(hit.lowerIsBetter, LOWER_IS_BETTER.test(hit.key), `${hit.key}: direction disagrees with LOWER_IS_BETTER`);
        assert(hit.label.length > 0, "a KPI is printed by its label");
        assertEquals(hit.runKeys[0], hit.key, "runKeys starts with the KPI's own key");
      }
      return;
    }
    if (row.vocab === "goal") {
      const goal = parseGoal(u);
      if (typeof row.unread === "boolean") {
        assertEquals(unreadTarget(u) !== null, row.unread, `unreadTarget: ${unreadTarget(u)}`);
      }
      if (row.expect === null) {
        assertEquals(goal, null);
        return;
      }
      assert(goal !== null, "no goal read");
      assertEquals(goal.kind, row.expect.kind);
      if (goal.kind === "target") {
        assertEquals({ kpi: goal.kpi, op: goal.op }, { kpi: row.expect.kpi, op: row.expect.op });
        assert(
          Math.abs(goal.value - Number(row.expect.value)) < 1e-9,
          `value ${goal.value}, expected ${row.expect.value}`,
        );
        if (typeof row.expect.text === "string") assertEquals(goal.text, row.expect.text);
      }
      return;
    }
    if (row.vocab === "decision") {
      assertEquals(DECISION_WORDS.test(u), row.expect!.decision);
      return;
    }
    // near_miss
    assertEquals(parseWhatIf(u), null, "claimed as a disruption what-if");
    // A word used in another sense must not make the sentence the SUBJECT of
    // a later "how do I mitigate it?" either (rows that pin `subject`).
    if (row.expect && "subject" in row.expect) {
      assertEquals(parseWhatIf(u, { requireQuestion: false }), null, "claimed as the subject of a follow-up");
    }
    const by = claimedBy(u);
    assert(!by?.drafts, `claimed by the drafting skill "${by?.id}"`);
    if (row.expect && "decision" in row.expect) {
      assertEquals(DECISION_WORDS.test(u), row.expect.decision, "decision words");
    }
  });
}

// ── the published examples, from the live registry ──────────────────────────

/** A published example its own skill does not claim, whose skill this
 * package does not own. A ratchet, not an exemption: the row below fails
 * when the entry stops being true, so it cannot outlive the defect. */
const KNOWN_UNCLAIMED: ReadonlyArray<{ skill: string; example: string; why: string }> = [
  {
    skill: "model",
    example: "why does it say stale?",
    why: "the model skill's recogniser needs a noun this example does not carry (skills/model.ts)",
  },
];

Deno.test("L examples: every example a skill publishes is claimed by that same skill", () => {
  const broken: string[] = [];
  const seen: string[] = [];
  for (const skill of SKILLS) {
    // "what can you do?" prints the string whole; a middle dot separates the
    // examples inside it.
    for (const example of skill.example.split(/\s+·\s+/).filter(Boolean)) {
      const by = claimedBy(example);
      const known = KNOWN_UNCLAIMED.some((k) => k.skill === skill.id && k.example === example);
      if (known) seen.push(`${skill.id}: ${example}`);
      if (by?.id === skill.id) {
        if (known) broken.push(`"${example}" is now claimed by ${skill.id} - remove it from KNOWN_UNCLAIMED`);
        continue;
      }
      if (!known) broken.push(`${skill.id} publishes "${example}", which is claimed by ${by?.id ?? "no skill"}`);
    }
  }
  assertEquals(broken, []);
  assertEquals(seen.length, KNOWN_UNCLAIMED.length, "a KNOWN_UNCLAIMED entry names an example no skill publishes");
});

// ── the KPI table: never a key no run can carry ─────────────────────────────

Deno.test("L kpi: every key the vocabulary can return is one the skills order by or the engine exports", () => {
  const engine = new Set((registry as unknown as { kpis: Array<{ name: string }> }).kpis.map((k) => k.name));
  const known = new Set([...KPI_ORDER, ...engine]);
  assert(VOCABULARY.kpi.length > 0, "the KPI table is empty");
  for (const k of VOCABULARY.kpi) {
    assert(known.has(k.key), `"${k.key}" is in neither KPI_ORDER nor the engine's KPI export`);
    for (const also of k.also ?? []) {
      assert(engine.has(also.key), `"${also.key}" (a run-row spelling of ${k.key}) is not in the engine's KPI export`);
    }
  }
});

Deno.test("L kpi: the asked KPI is resolved to the key the runs actually carry, and says when it is another one", () => {
  const cost = parseKpi("what does it cost")!;
  // A run that carries the asked key: used as asked.
  assertEquals(kpiInRuns(cost, ["fill_rate", "total_cost"]), {
    key: "total_cost", label: "total cost", lowerIsBetter: true, substituted: false,
  });
  // The engine reports cost under its own name: used, and SAID to be a
  // substitution (T2) with the label of the key that was read.
  assertEquals(kpiInRuns(cost, ["fill_rate", "cost_of_resilience"]), {
    key: "cost_of_resilience", label: "cost of resilience", lowerIsBetter: true, substituted: true,
  });
  // Runs that carry neither: null - the caller names the KPI it falls back to.
  assertEquals(kpiInRuns(cost, ["fill_rate"]), null);
});
