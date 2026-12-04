/**
 * The credibility badge's reason for policy drift is the ONE sentence the chat and
 * the other page surfaces read (`driftReasons`, `supabase/functions/_shared/modelRules.ts`).
 *
 * Owner decision 2026-12-04: a model whose policies moved reads "the project's
 * policies no longer match the ones it was validated with" — true also when nobody
 * saved anything (WP 13.4 re-hashed every policy snapshot). The badge's tooltip said
 * "policy settings changed since validation", a second author of the same fact.
 *
 * Rendered to static markup (vitest runs in node with no DOM). Radix renders a
 * closed tooltip's content nowhere, so the tooltip parts render inline here.
 */
import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/ui/tooltip", () => {
  const pass = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return { Tooltip: pass, TooltipTrigger: pass, TooltipContent: pass, TooltipProvider: pass };
});

import { CredibilityBadge } from "../CredibilityBadge";
import type { Credibility, ModelValidationCard } from "@/hooks/useModelValidation";
import { driftReasons } from "@/lib/sim/validatedModel";

const card: ModelValidationCard = {
  id: "m1",
  project_id: "p1",
  policy_version_id: "pv1",
  policy_hash: "abc1234deadbeef",
  dataset_version_id: "dv1",
  graph_hash: "f00dbabcafe",
  hash_simulation: "5a5a5a5a5a",
  scenario_hash: "5ce7a210",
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
  validated_at: "2026-11-12T15:16:00Z",
  author_email: null,
  created_at: "2026-11-12T15:16:00Z",
} as ModelValidationCard;

const text = (cred: Credibility) =>
  renderToStaticMarkup(createElement(CredibilityBadge, { credibility: cred }))
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

describe("the badge's policy-drift reason is driftReasons' sentence", () => {
  it("policy drift reads the shared sentence, and not a second one", () => {
    const shown = text({ state: "stale", card, drift: ["policy"] });
    const [policy] = driftReasons(["policy"]);
    expect(policy).toBe("the project's policies no longer match the ones it was validated with");
    expect(shown).toContain(policy);
    expect(shown).not.toContain("policy settings changed since validation");
  });

  it("the badge authors no policy sentence of its own: it READS driftReasons, so a copy cannot pass for it", () => {
    // The rendered text cannot tell a read from a literal copy that matches today.
    const src = readFileSync(join(__dirname, "../CredibilityBadge.tsx"), "utf8");
    expect(src).toMatch(/policy:\s*driftReasons\(\[\s*["']policy["']\s*\]\)\[0\]/);
    expect(src).not.toMatch(/no longer match/);
  });

  it("the other reasons are unchanged", () => {
    const shown = text({ state: "stale", card, drift: ["data", "scenario", "engine"] });
    expect(shown).toContain("the simulation's inputs changed since validation (the data the engine reads)");
    expect(shown).toContain("baseline scenario changed since validation");
    expect(shown).toContain("engine version differs from the validation evidence run");
  });
});
