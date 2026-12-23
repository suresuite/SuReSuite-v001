/**
 * WP D2 (docs/demo/plan.md) — the story screen says the storyline, with the
 * study's numbers, in plain words.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("recharts", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("recharts");
  return { ...actual, ResponsiveContainer: ({ children }: { children: unknown }) => children };
});

import ResilienceStory from "../ResilienceStory";
import { headline, money, pct, provenanceLine, signedMoney, study, HONEST_LIMIT, arm } from "@/lib/sim/demoStory";
import { STORY_ACTS, actAtWeek, pickEntries } from "@/lib/sim/demoStoryActs";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { messageSentence, outcomeSentence, rehearsalScores } from "@/lib/sim/conversationText";
import { plainValue } from "@/lib/sim/decisionTrace";
import { STEP_WEEKS } from "@/components/demo/story/usePlayback";
import { fillSummary, stepWords } from "@/components/demo/story/storyWords";

const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ResilienceStory)));
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
  .replace(/&amp;/g, "&").replace(/\s+/g, " ");
const text = plain(html);

describe("the story screen", () => {
  it("tells the five parts in the storyline's order", () => {
    const order = ["One bad quarter", "Without help, the company keeps its usual plan",
      "Four steps and one rule keep the quarter", "Almost every order kept",
      "What a sceptical director will ask", "How it works, and how to run it yourself"];
    const at = order.map((h) => text.indexOf(h));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("shows the headline numbers, each from the study", () => {
    for (const s of [
      pct(headline.usual.fill), money(headline.usual.lostSales), pct(headline.usual.keyFill),
      signedMoney(headline.gain.mean), pct(headline.tower.fill), pct(headline.tower.keyFill),
      money(headline.tower.lostSales), `+${Math.round(headline.gainShare * 100)} %`,
    ]) expect(text, s).toContain(s);
  });

  it("every step of the ladder is on screen, and a step too small to be sure says so", () => {
    for (const a of study.ladder) {
      expect(text).toContain(pct(a.fill.mean));
      expect(text).toContain(money(a.net_revenue.mean));
      if (a.d_net_revenue) expect(text).toContain(stepWords(a.d_net_revenue));
    }
    const unsure = study.ladder.filter((a) => a.d_net_revenue && !a.d_net_revenue.significant);
    expect(unsure.length).toBeGreaterThan(0);
    for (const a of unsure) expect(stepWords(a.d_net_revenue!)).toContain("too small to be sure");
  });

  it("says where the figures come from, and what they cannot show, more than once", () => {
    expect(text.split(provenanceLine()).length - 1).toBeGreaterThanOrEqual(3);
    expect(text).toContain(HONEST_LIMIT);
  });

  it("uses no engine jargon on screen", () => {
    for (const word of ["P-X.2", "FIPA", "CFP", "nexus", "performative", "roster", "twin"] /* "Orchestrator" left the list: it is the agent's name in the paper */) {
      expect(text, word).not.toContain(word);
    }
    expect(text).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
  });

  it("every chart has a sentence for a reader who cannot see it", () => {
    expect(text).toContain(plain(fillSummary(["static"], "all")));
    expect(fillSummary(["static", "tower"], "key")).toContain(pct(arm("tower").key_fill_observed.mean));
  });

  it("every control has a name", () => {
    for (const name of ["Play the quarter", "Previous step", "Next step", "Whose orders the chart shows"]) {
      expect(html).toContain(`aria-label="${name}"`);
    }
  });
});

describe("the act cards show the agents' own recorded words", () => {
  it("every card finds every message it names in the recorded run", () => {
    for (const act of STORY_ACTS) {
      const picked = pickEntries(recordedTrace, act);
      expect(picked.length, act.title).toBe(act.picks.length);
      for (const p of picked) {
        const said = p.entry.kind === "message" ? messageSentence(p.entry) : outcomeSentence(p.entry);
        expect(text, said).toContain(said);
        // No fallback sentence: a fallback shows raw field names.
        expect(said).not.toContain("\u2192");
      }
    }
  });

  it("a list or a table the engine wrote as text is read back, not shown as nothing", () => {
    expect(plainValue("['mA', 'mB']")).toEqual(["mA", "mB"]);
    expect(plainValue("{'as_planned': 1.5, 'cautious': 2}")).toEqual({ as_planned: 1.5, cautious: 2 });
    expect(plainValue("plain words")).toBe("plain words");
    expect(text).toMatch(/ranks what to protect first: M-LABEL, /);
    const rehearsal = pickEntries(recordedTrace, STORY_ACTS.find((a) => a.act === "rehearse")!)[0].entry;
    expect(rehearsal.kind).toBe("outcome");
    if (rehearsal.kind === "outcome") {
      expect(rehearsalScores({ ...rehearsal.inputs, ...rehearsal.decision }).split(" \u00b7 ")).toHaveLength(3);
    }
  });

  it("the play control walks the story's steps in order", () => {
    expect(STEP_WEEKS).toEqual([...STEP_WEEKS].sort((a, b) => a - b));
    expect(actAtWeek(STEP_WEEKS[0])).toBe("prepare");
    expect(actAtWeek(study.events.supply_warning.week)).toBe("sense");
    expect(actAtWeek(study.events.outage.from_week)).toBe("respond");
    expect(actAtWeek(study.events.outage.to_week)).toBe("recover");
  });
});

describe("the route", () => {
  it("is lazy, public, and does not take the guest entry's path", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain("const ControlTower = lazyChunk(() => import('./pages/ControlTower'));");
    // Since WP CT1 the story is a view of the Control Tower page; both old addresses lead there.
    expect(app).toContain('<Route path="/resilience-story" element={<Navigate to="/control-tower?view=story" replace />} />');
    expect(app).toContain('<Route path="/demo/control-tower" element={<Navigate to="/control-tower?view=story" replace />} />');
    expect(app).toContain('<Route path="/demo" element={<DemoEntry />} />');
  });
});
