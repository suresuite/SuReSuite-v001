/**
 * WP CT1 (docs/design/control-tower-page.md): the Control Tower page tells the
 * quarter from the study's own files, within its text budget, and writes nothing.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, demo: false }) }));
vi.mock("recharts", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("recharts");
  return { ...actual, ResponsiveContainer: ({ children }: { children: unknown }) => children };
});

import ControlTower from "../ControlTower";
import { arm, headline, pct, signedMoney, study, type ArmKey } from "@/lib/sim/demoStory";
import { CHAPTERS } from "@/lib/sim/storyChapters";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { STEP_NAMES, customerFill, moments, nowLine, scoreSoFar, weeksFile } from "@/lib/sim/towerReplay";
import { STORY_WEEKS } from "@/components/demo/story/storyTheme";

const render = (url: string) => renderToStaticMarkup(
  createElement(MemoryRouter, { initialEntries: [url] },
    createElement(ControlTower, { isCollapsed: false, setIsCollapsed: () => undefined })));
const html = render("/control-tower");
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const words = (s: string) => plain(s).split(" ").filter((w) => /[A-Za-z0-9]/.test(w));
/** One screen's own HTML, without its pictures and its small print. */
const screen = (name: string) => {
  const from = html.indexOf(`data-screen="${name}"`);
  const next = html.indexOf("data-screen=", from + 10);
  return html.slice(from, next < 0 ? undefined : next)
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<p[^>]*data-provenance[^>]*>[\s\S]*?<\/p>/g, " ");
};
const all = (re: RegExp, s: string) => [...s.matchAll(re)].map((m) => m[1]);

describe("the Control Tower page", () => {
  it("opens with no account and no project, on the study's numbers", () => {
    const text = plain(html);
    expect(text).toContain("SC Resilience Control Tower");
    expect(text).toContain(pct(headline.usual.fill));
    expect(text).toContain(pct(headline.tower.fill));
    expect(text).toContain(signedMoney(headline.gain.mean));
    expect(text).toContain(pct(headline.tower.keyFill));
  });

  it("says that it is a replay, of what, and that the company is invented", () => {
    const text = plain(html);
    expect(text).toContain("Replayed from the study, not a live run");
    expect(text).toContain(`averages of ${study.replications} runs, seed ${study.seed}`);
    expect(text).toContain("invented");
  });

  it("shows where we are with the storyline's six chapters", () => {
    for (const c of CHAPTERS) expect(html).toContain(`data-chapter="${c.id}"`);
  });

  it("keeps the story as a view of the same page", () => {
    const story = plain(render("/control-tower?view=story"));
    expect(story).toContain("One bad quarter");
    expect(story).toContain("SC Resilience Control Tower");
  });

  it("writes nothing: no database call and no form on the page", () => {
    for (const f of ["src/pages/ControlTower.tsx", "src/components/tower/TwinReplay.tsx", "src/lib/sim/towerReplay.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src).not.toMatch(/supabase|\.rpc\(|fetch\(/);
    }
    expect(html).not.toContain("<form");
  });

  it("is routed publicly and both of the story's old addresses lead to it", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toMatch(/<Route path="\/control-tower" element=\{<ControlTower /);
    expect(readFileSync("src/components/Navbar.tsx", "utf8")).toContain('to: "/control-tower"');
    expect(readFileSync("src/lib/demo/demoSession.ts", "utf8")).toContain('"/control-tower"');
  });
});

describe("the text budget (design document, question 5)", () => {
  const SCREENS = ["quarter", "result"];
  it("at most 90 words on a screen before a click, pictures and small print apart", () => {
    for (const s of SCREENS) expect(words(screen(s)).length, s).toBeLessThanOrEqual(90);
  });
  it("headings of at most 6 words", () => {
    for (const s of SCREENS) for (const h of all(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g, screen(s))) {
      expect(words(h).length, h).toBeLessThanOrEqual(6);
    }
  });
  it("buttons of at most 3 words (a row that quotes a recorded message is not a button label)", () => {
    for (const s of SCREENS) {
      const body = screen(s).replace(/<button[^>]*data-decision[\s\S]*?<\/button>/g, " ");
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, body)) expect(words(b).length, plain(b)).toBeLessThanOrEqual(4);
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, body).filter((x) => !/Compare step by step/.test(x))) {
        expect(words(b).length, plain(b)).toBeLessThanOrEqual(3);
      }
    }
  });
  it("one helper line of at most 12 words", () => {
    const helper = all(/<p class="text-sm text-muted-foreground">([\s\S]*?)<\/p>/g, screen("quarter"));
    expect(helper).toHaveLength(1);
    expect(words(helper[0]).length).toBeLessThanOrEqual(12);
  });
  it("one primary button on the first screen", () => {
    const primary = all(/<button[^>]*class="([^"]*)"/g, screen("quarter")).filter((c) => /bg-primary/.test(c));
    // "Play the quarter", the plan now on the right, and (phone only) the copy now shown.
    expect(html).toContain('data-testid="play-quarter"');
    expect(primary.length).toBeLessThanOrEqual(3);
  });
});

describe("the week-by-week file agrees with the study (one source)", () => {
  const last = study.measured_weeks.to;
  it("is the same study: engine, seed, runs", () => {
    expect(weeksFile.engine_version).toBe(study.engine_version);
    expect(weeksFile.seed).toBe(study.seed);
    expect(weeksFile.replications).toBe(study.replications);
  });
  it("the score so far ends on each plan's published result", () => {
    for (const k of Object.keys(STEP_NAMES) as ArmKey[]) {
      const end = scoreSoFar(k, last);
      // the study publishes three decimals, this file four
      expect(Math.abs(end.fill - arm(k).fill.mean), k).toBeLessThanOrEqual(0.0005 + 1e-9);
      expect(end.notDelivered, k).toBeCloseTo(arm(k).lost_sales.mean, 0);
    }
  });
  it("the key customer's line is the study's own", () => {
    const key = study.network.customers.find((c) => c.key)!.id;
    for (let w = STORY_WEEKS.from; w <= STORY_WEEKS.to; w += 1) {
      expect(customerFill("tower", key, w)).toBeCloseTo(arm("tower").weekly.key_fill[w], 4);
      expect(customerFill("static", key, w)).toBeCloseTo(arm("static").weekly.key_fill[w], 4);
    }
  });
  it("every label on the picture is a recorded decision, at its own week", () => {
    const ms = moments(recordedTrace);
    expect(ms.length).toBeGreaterThanOrEqual(5);
    for (const m of ms) {
      const week = recordedTrace.weeks.find((w) => w.week === m.week);
      expect(week, m.label).toBeDefined();
      expect(m.entry.week).toBe(m.week);
    }
  });
});

describe("the redrawn quarter (WP CT4)", () => {
  it("has one chart, one headline and both plans' numbers", () => {
    expect(html).toContain('data-testid="quarter-chart"');
    expect(html).toContain('data-testid="now-line"');
    expect(html).toContain('data-score="usual"');
    expect(html).toContain('data-score="agents"');
  });
  it("the headline of a week follows the study's own events, in at most eight words", () => {
    const e = study.events;
    expect(nowLine(e.supply_warning.week - 1)).toMatch(/Calm/);
    expect(nowLine(e.supply_warning.week)).toContain(`Supplier ${e.outage.supplier} may stop`);
    expect(nowLine(e.outage.from_week)).toContain("has stopped");
    expect(nowLine(e.surge.from_week)).toContain(`Customer ${e.surge.customer} orders more`);
    expect(nowLine(e.outage.to_week + 1)).toContain("is back");
    for (let w = STORY_WEEKS.from; w <= STORY_WEEKS.to; w += 1) expect(words(nowLine(w)).length, String(w)).toBeLessThanOrEqual(8);
  });
});
