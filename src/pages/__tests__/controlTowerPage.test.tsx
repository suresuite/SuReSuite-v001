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
import { STEP_NAMES, customerFill, moments, scoreSoFar, weeksFile } from "@/lib/sim/towerReplay";
import { LATE, TOWER_STEPS, networkState, towerStep } from "@/lib/sim/towerSteps";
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
    expect(plain(html)).toContain("SC Resilience Control Tower");
    const text = plain(render("/control-tower?step=result"));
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
    for (const f of ["src/pages/ControlTower.tsx", "src/components/tower/GuidedStory.tsx", "src/components/tower/NetworkSchematic.tsx", "src/lib/sim/towerReplay.ts"]) {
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

describe("the text budget (design document, question 5), on every step", () => {
  const pages = TOWER_STEPS.map((st) => ({ id: st.id, html: render(`/control-tower?step=${st.id}`) }));
  /** A step's own screen, without its pictures and its small print. */
  const body = (page: string) => {
    const from = page.indexOf("data-screen=");
    return page.slice(from)
      .replace(/<svg[\s\S]*?<\/svg>/g, " ")
      .replace(/<div[^>]*data-testid="schematic-list"[\s\S]*?<\/ul><\/div>/g, " ")
      .replace(/<p[^>]*data-provenance[^>]*>[\s\S]*?<\/p>/g, " ");
  };
  it("at most 90 words on a screen before a click, pictures and small print apart", () => {
    for (const pg of pages) expect(words(body(pg.html)).length, pg.id).toBeLessThanOrEqual(90);
  });
  it("headings of at most 6 words", () => {
    for (const pg of pages) for (const h of all(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g, body(pg.html))) {
      expect(words(h).length, `${pg.id}: ${plain(h)}`).toBeLessThanOrEqual(6);
    }
  });
  it("buttons of at most 3 words (a row that quotes a recorded message is not a button label)", () => {
    for (const pg of pages) {
      const b0 = body(pg.html).replace(/<button[^>]*data-decision[\s\S]*?<\/button>/g, " ");
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, b0)) expect(words(b).length, plain(b)).toBeLessThanOrEqual(4);
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, b0).filter((x) => !/Compare step by step/.test(x))) {
        expect(words(b).length, plain(b)).toBeLessThanOrEqual(3);
      }
    }
  });
  it("one answer line of at most 12 words", () => {
    for (const st of TOWER_STEPS) expect(words(st.answer).length, st.id).toBeLessThanOrEqual(12);
    for (const pg of pages.filter((x) => x.id !== "result")) expect(all(/data-testid="(step-answer)"/g, pg.html), pg.id).toHaveLength(1);
  });
  it("one primary button on a step: the way forward", () => {
    for (const pg of pages) {
      const primary = all(/<button[^>]*class="([^"]*)"/g, body(pg.html)).filter((c) => /bg-primary/.test(c));
      expect(primary.length, pg.id).toBeLessThanOrEqual(1);
      if (pg.id !== "result") expect(pg.html, pg.id).toContain('data-testid="step-next"');
    }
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

describe("the guided story (WP CT5)", () => {
  it("one step a screen, in the storyline's order, each with its own address", () => {
    expect(TOWER_STEPS.map((x) => x.id)).toEqual(CHAPTERS.map((c) => c.id));
    for (const st of TOWER_STEPS) expect(render(`/control-tower?step=${st.id}`)).toContain(st.id === "result" ? 'data-screen="result"' : `data-step="${st.id}"`);
    expect(html).toContain('data-step="problem"');
  });
  it("the problem is drawn under the usual plan and every other step with the agents", () => {
    expect(html).toContain("Usual plan</span>");
    expect(render("/control-tower?step=respond")).toMatch(/data-testid="plan-tag"[^>]*>With the agents/);
  });
  it("a headline's numbers are the study's", () => {
    const e = study.events;
    expect(towerStep("problem").headline).toContain(`${e.outage.weeks} weeks`);
    expect(towerStep("recover").headline).toContain(`${((e.surge.factor - 1) * 100).toFixed(0)} %`);
    expect(towerStep("nonsense").id).toBe("problem");
  });
  it("the network of a week is the study's: who is stopped, who waits, what is ordered", () => {
    const e = study.events;
    const mid = e.surge.from_week + 4;
    const usual = networkState("static", mid, recordedTrace);
    const tower = networkState("tower", mid, recordedTrace);
    expect(usual.suppliers.find((x) => x.id === e.outage.supplier)!.status).toBe("stopped");
    expect(tower.suppliers.find((x) => x.id === e.outage.supplier)!.status).toBe("stopped");
    for (const c of usual.customers) { expect(c.delivered).toBeCloseTo(customerFill("static", c.id, mid), 6); expect(c.late).toBe(c.delivered < LATE); }
    expect(usual.customers.every((c) => c.late)).toBe(true);
    expect(tower.customers.some((c) => c.late)).toBe(false);
    const calm = networkState("tower", e.supply_warning.week - 2, recordedTrace);
    expect(calm.suppliers.find((x) => x.id === e.rival.supplier)!.status).toBe("booked");
    expect(calm.suppliers.find((x) => x.id === e.outage.supplier)!.status).toBe("running");
    // No backup is booked under the usual plan.
    expect(networkState("static", e.supply_warning.week - 2, recordedTrace).suppliers.every((x) => x.status === "running")).toBe(true);
  });
  it("every step with decisions quotes the recorded run", () => {
    for (const id of ["prepare", "sense", "respond", "recover"]) expect(render(`/control-tower?step=${id}`), id).toContain("data-decision=");
  });
});
