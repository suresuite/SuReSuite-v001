import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The hook module imports the Supabase client; the pure functions under test do not use it.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));

import { deriveCredibility, type CredibilityContext, type ModelValidationCard } from "@/hooks/useModelValidation";
import { staleMessage, modelStatusText } from "@/lib/sim/validatedModel";
import { defaultModel } from "@/lib/sim/labModel";
import {
  cardDrift,
  driftReasons,
  driftSince,
  modelInForce,
} from "../../../../supabase/functions/_shared/modelRules";

// Which Validated Model is IN FORCE is ONE rule (`modelInForce`, authored in
// `supabase/functions/_shared/modelRules.ts`). The page's badge and the chat both
// read it, so the chat cannot follow one model while the page shows another — which
// is what the 2026-12-04 demo found: the chat took the NEWEST model and said the
// project had moved; the page took the one validated on the current policies and
// said validated. The chat's half is `eval/model_in_force_test.ts`.

const P_NOW = "p".repeat(64);   // the project's current policy hash
const P_OLD = "o".repeat(64);   // a policy the project no longer has
const G = "g".repeat(64);
const G2 = "h".repeat(64);
const I = "i".repeat(64);
const I2 = "j".repeat(64);
const S = "s".repeat(64);

const card = (over: Partial<ModelValidationCard> = {}): ModelValidationCard => ({
  id: "m",
  project_id: "proj",
  policy_version_id: "pv",
  policy_hash: P_NOW,
  dataset_version_id: "ds",
  graph_hash: G,
  hash_simulation: I,
  scenario_hash: S,
  scenario_fingerprint: {},
  engine_fingerprint: null,
  adopted_warmup_days: 28,
  warmup_method: "engine",
  recommended_replications: 10,
  replication_basis: {},
  validation_tests: [],
  findings_snapshot: [],
  verdict: "validated",
  basis: "statistical",
  evidence_run_id: null,
  status: "active",
  validated_at: "2026-10-01T09:00:00Z",
  author_email: null,
  created_at: "2026-10-01T09:00:00Z",
  ...over,
});

/** The page's context, as the chat reads it (no scenario in a chat). */
const live = (ctx: CredibilityContext) => ({
  policy: ctx.policyHash ?? null,
  graph: ctx.graphHash,
  simulation: ctx.simulationHash ?? null,
  scenario: ctx.scenarioHash,
});

describe("the demo project: two models, the NEWER validated on an older policy", () => {
  const older = card({ id: "older", validated_at: "2026-09-01T09:00:00Z" });
  const newer = card({ id: "newer", policy_hash: P_OLD, validated_at: "2026-11-01T09:00:00Z" });
  const ctx: CredibilityContext = { policyHash: P_NOW, graphHash: G, simulationHash: I, scenarioHash: null };

  it("the page shows the OLDER one, validated — and the shared rule picks the same card", () => {
    const cred = deriveCredibility([newer, older], ctx);
    expect(cred.state).toBe("validated");
    expect(cred.state !== "unvalidated" && cred.card.id).toBe("older");
    expect(modelInForce([newer, older], live(ctx))?.id).toBe("older");
    expect(cardDrift(older, live(ctx))).toEqual([]);
  });

  it("the Lab's default model, given the live hashes, is the same card; a link still wins", () => {
    expect(defaultModel([newer, older], null, live(ctx))?.id).toBe("older");
    expect(defaultModel([newer, older], "newer", live(ctx))?.id).toBe("newer");
  });
});

describe("the page and the shared rule agree on every case the page's tests pin", () => {
  const cases: Array<[string, ModelValidationCard[], CredibilityContext]> = [
    ["one model, matching", [card()], { policyHash: P_NOW, graphHash: G, simulationHash: I, scenarioHash: S }],
    ["one model, policy moved", [card()], { policyHash: P_OLD, graphHash: G, simulationHash: I, scenarioHash: S }],
    [
      "one policy, the card whose inputs match beats the newer one",
      [card({ id: "old", hash_simulation: I2, validated_at: "2026-10-02T00:00:00Z" }), card({ id: "right" })],
      { policyHash: P_NOW, graphHash: G2, simulationHash: I, scenarioHash: S },
    ],
    [
      "a card with no simulation hash keeps the composite rule",
      [card({ id: "legacy-new", hash_simulation: null, graph_hash: G2, validated_at: "2026-10-03T00:00:00Z" }),
        card({ id: "legacy-old", hash_simulation: null })],
      { policyHash: P_NOW, graphHash: G, simulationHash: I, scenarioHash: S },
    ],
    [
      "the scenario breaks a tie on inputs",
      [card({ id: "other-world", scenario_hash: "x".repeat(64), validated_at: "2026-10-04T00:00:00Z" }), card({ id: "this-world" })],
      { policyHash: P_NOW, graphHash: G, simulationHash: I, scenarioHash: S },
    ],
    [
      "no card on the current policy: the newest, read as policy drift",
      [card({ id: "a", policy_hash: P_OLD }), card({ id: "b", policy_hash: P_OLD, validated_at: "2026-10-05T00:00:00Z" })],
      { policyHash: P_NOW, graphHash: G, simulationHash: I, scenarioHash: S },
    ],
    [
      "an inputs hash not loaded yet is never a preference",
      [card({ id: "newest", hash_simulation: I2, validated_at: "2026-10-06T00:00:00Z" }), card({ id: "x" })],
      { policyHash: P_NOW, graphHash: G, simulationHash: null, scenarioHash: S },
    ],
  ];
  it.each(cases)("%s", (_label, cards, ctx) => {
    const cred = deriveCredibility(cards, ctx);
    const pick = modelInForce(cards, live(ctx));
    expect(cred.state !== "unvalidated" && cred.card.id).toBe(pick?.id);
    expect(cred.state === "stale" ? cred.drift : []).toEqual(pick ? cardDrift(pick, live(ctx)) : []);
  });

  it("'unknown' (the chat's word for an unreadable hash) is never drift and never a preference", () => {
    const c = card();
    expect(cardDrift(c, { policy: "unknown", graph: "unknown", simulation: "unknown" })).toEqual([]);
    const newest = card({ id: "newest", hash_simulation: I2, validated_at: "2026-10-06T00:00:00Z" });
    expect(modelInForce([newest, c], { policy: P_NOW, graph: G, simulation: "unknown" })?.id).toBe("newest");
  });

  it("a model the user named wins among the models in force — never a superseded one", () => {
    const named = card({ id: "named", policy_hash: P_OLD, validated_at: "2026-08-01T00:00:00Z" });
    const gone = card({ id: "gone", status: "superseded" });
    expect(modelInForce([card(), named, gone], { policy: P_NOW }, "named")?.id).toBe("named");
    expect(modelInForce([card(), named, gone], { policy: P_NOW }, "gone")?.id).toBe("m");
  });
});

describe("policy drift, in words that are true when nobody saved a policy (WP 13.4)", () => {
  it("one sentence for the page and the chat", () => {
    expect(driftReasons(["policy"])).toEqual(["the project's policies no longer match the ones it was validated with"]);
    const cred = { state: "stale" as const, drift: ["policy"] };
    expect(staleMessage(cred)).toBe("the project's policies no longer match the ones it was validated with → re-validate");
    expect(modelStatusText({ status: "active" }, cred)).toBe(
      "the project's policies no longer match the ones it was validated with → re-validate",
    );
    for (const s of [staleMessage(cred), modelStatusText({ status: "active" }, cred), driftSince(["policy"], "it")]) {
      expect(s).not.toMatch(/newer polic/);
    }
  });

  it("composed with 'since', each reason reads as a sentence", () => {
    expect(driftSince(["data"], '"Q3"')).toBe('the simulation\'s inputs changed since "Q3" was validated');
    expect(driftSince(["policy"], '"Q3"')).toBe('the project\'s policies no longer match the ones "Q3" was validated with');
    expect(driftSince(["data", "policy"], '"Q3"')).toBe(
      'the simulation\'s inputs changed since "Q3" was validated, and the project\'s policies no longer match the ones it was validated with',
    );
  });

  it("a model's name is quoted as typed, whatever characters it holds", () => {
    // A name is the user's text: `$&` and `$'` are replacement patterns to String#replace.
    expect(driftSince(["policy"], '"Cost $& plan"')).toBe('the project\'s policies no longer match the ones "Cost $& plan" was validated with');
    expect(driftSince(["policy"], '"Q3 $\' run"')).toBe('the project\'s policies no longer match the ones "Q3 $\' run" was validated with');
  });
});

describe("the pick is authored once — every surface reads it", () => {
  const root = join(__dirname, "../../../..");
  const read = (p: string) => readFileSync(join(root, p), "utf8");

  it("the page's badge reads modelInForce and cardDrift", () => {
    const src = read("src/hooks/useModelValidation.tsx");
    const body = src.slice(src.indexOf("export function deriveCredibility"), src.indexOf("export interface UseModelValidationResult"));
    expect(body).toMatch(/modelInForce\(/);
    expect(body).toMatch(/cardDrift\(/);
    expect(body).not.toMatch(/\.filter\(\(c\) => c\.status === "active"/);
  });

  it("the chat's resolver reads modelInForce and cardDrift, and never takes the newest by index", () => {
    const src = read("supabase/functions/project-ai-chat/modelContext.ts");
    expect(src).toMatch(/modelInForce\(/);
    expect(src).toMatch(/cardDrift\(/);
    expect(src).not.toMatch(/choices\[0\]/);
    expect(src).not.toMatch(/\.policy_hash\) !== hashes\.policy/);
  });

  it("the agent's per-card badge reads cardDrift", () => {
    const src = read("supabase/functions/project-ai-chat/vvTools.ts");
    const body = src.slice(src.indexOf("export function deriveValidationBadge"), src.indexOf("async function getValidationStatus"));
    expect(body).toMatch(/cardDrift\(/);
    expect(body).not.toMatch(/policy_hash\) !== hashes\.policy/);
  });
});

describe("the Simulation Lab's default model IS the model in force (owner decision 2026-12-04)", () => {
  const root = join(__dirname, "../../../..");
  const lab = readFileSync(join(root, "src/pages/SimulationLab.tsx"), "utf8");

  it("the Lab passes the live hashes to defaultModel — the policy, the composite and the simulation scope", () => {
    const calls = lab.match(/defaultModel\([^;]*?\);?\n/gs) ?? [];
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(
      /^defaultModel\(\s*cred\.allCards,\s*modelParam,\s*\{\s*policy:\s*policyHash,\s*graph:\s*cred\.currentGraphHash,\s*simulation:\s*cred\.currentSimulationHash,?\s*\}\s*\)/,
    );
  });

  it("given those hashes, the default is modelInForce's pick, and a ?model= link still wins", () => {
    const older = card({ id: "older", validated_at: "2026-09-01T09:00:00Z" });
    const newer = card({ id: "newer", policy_hash: P_OLD, validated_at: "2026-11-01T09:00:00Z" });
    const moved = card({ id: "moved", hash_simulation: I2, validated_at: "2026-10-01T09:00:00Z" });
    const gone = card({ id: "gone", status: "superseded", validated_at: "2026-12-01T09:00:00Z" });
    const cards = [newer, moved, older, gone];
    const labLive = { policy: P_NOW, graph: G, simulation: I };
    expect(defaultModel(cards, null, labLive)?.id).toBe(modelInForce(cards, labLive)?.id);
    expect(defaultModel(cards, null, labLive)?.id).toBe("older");
    // Without the hashes the Lab took the newest — the model the project no longer matches.
    expect(defaultModel(cards, null)?.id).toBe("newer");
    // A link names a model, any status: it wins.
    expect(defaultModel(cards, "gone", labLive)?.id).toBe("gone");
    expect(defaultModel(cards, "newer", labLive)?.id).toBe("newer");
    // A link to a model this project does not have falls back to the model in force.
    expect(defaultModel(cards, "nope", labLive)?.id).toBe("older");
  });
});
