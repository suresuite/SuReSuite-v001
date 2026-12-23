/**
 * WP D3 (docs/demo/plan.md) — the Replay panel says, before anyone runs anything,
 * what a replay shows and how it differs from the study, in plain words.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ value: { user: null as null | { id: string; email: string; name: string }, demo: false } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth.value }));
vi.mock("@/hooks/useGlobalProject", () => ({ useGlobalProject: () => ({ setGlobalSelectedProjectId: () => undefined }) }));

import ReplayPanel from "../ReplayPanel";
import { marginAfterCosts, publishedReplay } from "@/lib/sim/demoReplay";
import { ARM_WORDS, arm, money, pct, pct2 } from "@/lib/sim/demoStory";

const raw = () => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ReplayPanel)));
const render = () => raw()
  .replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");

describe("the Replay panel", () => {
  it("states every way a replay differs from the study, from the published file", () => {
    const text = render();
    expect(publishedReplay.differences_from_study).toHaveLength(4);
    for (const d of publishedReplay.differences_from_study) expect(text, d.key).toContain(d.words);
    expect(text).toContain("A replay is not an exact copy of the study");
  });

  it("shows each plan's study and published replay numbers", () => {
    const text = render();
    for (const a of publishedReplay.arms) {
      expect(text).toContain(ARM_WORDS[a.key].name);
      expect(text, a.key).toContain(pct(arm(a.key).fill.mean));
      expect(text, a.key).toContain(pct2(a.run_row.aggregate_kpis.fill_rate));
      expect(text, a.key).toContain(money(marginAfterCosts(a.run_row.aggregate_kpis)));
    }
    expect(text).toContain(`engine ${publishedReplay.engine_version}`);
  });

  it("says that testing plans first changes nothing in a replay, when the published file says so", () => {
    const last = publishedReplay.arms[6];
    // The sentence follows the published file: said when the last two plans are identical, and only then.
    const says = render().includes("in the replay, testing plans first changes nothing");
    expect(says).toBe(last.net_vs_previous?.identical === true);
  });

  it("asks a visitor to sign in, and never offers the button to the read-only demo account", () => {
    auth.value = { user: null, demo: false };
    expect(render()).toContain("Sign in to replay it");
    expect(raw()).not.toContain("<button");
    auth.value = { user: { id: "d", email: "demo@example.test", name: "Demo" }, demo: true };
    const demo = render();
    expect(demo).toContain("The demo account can look but not create projects.");
    expect(raw()).not.toContain("<button");
  });

  it("offers the button to a signed-in person", () => {
    auth.value = { user: { id: "u", email: "p@example.test", name: "P" }, demo: false };
    expect(raw()).toMatch(/<button[^>]*>Replay this quarter<\/button>/);
    expect(render()).not.toContain("Sign in to replay it");
  });

  it("uses no engine jargon", () => {
    auth.value = { user: null, demo: false };
    const text = render();
    for (const w of ["P-X.2", "FIPA", "CFP", "nexus", "performative", "orchestrator", "cp_", "fill_rate", "cost_of_resilience"]) {
      expect(text, w).not.toContain(w);
    }
  });
});
