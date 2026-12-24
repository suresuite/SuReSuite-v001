/**
 * WP D1 (docs/demo/plan.md) — the story, the screen and the study cannot disagree
 * (gate `single-source`).
 *
 * `docs/research/control-tower.json` is the study's own output. This suite holds
 * (1) the loader to it, (2) the JSON to the published page beside it, and
 * (3) every euro amount, percentage and week in `docs/demo/storyline.md` to it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import {
  arm, budget, firm, headline, money, pct, points, provenanceLine, signedMoney, study, world,
  type Stat,
} from "../demoStory";
import { recordedRun, recordedTrace } from "../demoStoryTrace";
import { ACT_ORDER, actSummary, agentConversation } from "../decisionTrace";

const read = (p: string) => readFileSync(p, "utf8");
const json = JSON.parse(read("docs/research/control-tower.json"));
const page = read("docs/research/control-tower.md");
const story = read("docs/demo/storyline.md");

/** Every number anywhere in the study's data, as the two formats a page prints. */
function studyNumbers(): { euros: Set<string>; shares: Set<string> } {
  const euros = new Set<string>();
  const shares = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "number") {
      euros.add(money(Math.abs(v)));
      if (Math.abs(v) <= 1) shares.add(pct(Math.abs(v)));
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  // The weekly series are drawn, never quoted; leaving them out keeps the set
  // to figures a sentence may cite.
  walk({ ...json, supplier_a_capacity: null, ladder: json.ladder.map((a: object) => ({ ...a, weekly: null })) });
  return { euros, shares };
}

describe("the loader reads the study's file and nothing else", () => {
  it("the headline is the JSON's", () => {
    const first = json.ladder[0];
    const last = json.ladder[json.ladder.length - 1];
    expect(headline.usual.fill).toBe(first.fill.mean);
    expect(headline.usual.lostSales).toBe(first.lost_sales.mean);
    expect(headline.usual.netRevenue).toBe(first.net_revenue.mean);
    expect(headline.tower.fill).toBe(last.fill.mean);
    expect(headline.tower.lostSales).toBe(last.lost_sales.mean);
    expect(headline.tower.netRevenue).toBe(last.net_revenue.mean);
    expect(headline.gain.mean).toBe(json.end_to_end.vs_static.net_revenue.mean);
    expect(headline.gain.mean).toBe(last.net_revenue.mean - first.net_revenue.mean);
  });

  it("the ladder is seven arms, each step paired against the one above", () => {
    expect(study.ladder.map((a) => a.key)).toEqual(
      ["static", "central", "agents_v1", "prepare", "internal", "revenue", "tower"]);
    expect(arm("static").d_net_revenue).toBeNull();
    for (const a of study.ladder.slice(1)) expect(a.d_net_revenue).not.toBeNull();
    // The steps add up to the end-to-end gain (paired means are additive).
    const sum = study.ladder.slice(1).reduce((n, a) => n + a.d_net_revenue!.mean, 0);
    expect(Math.abs(sum - headline.gain.mean)).toBeLessThanOrEqual(study.ladder.length);
  });

  it("an unknown arm, world or budget throws instead of showing nothing", () => {
    expect(() => arm("nope" as never)).toThrow();
    expect(() => world("nope")).toThrow();
    expect(() => budget(123)).toThrow();
  });

  it("says where every figure comes from", () => {
    expect(provenanceLine()).toContain(json.engine_version);
    expect(provenanceLine()).toContain(String(json.seed));
    expect(provenanceLine()).toContain(`${json.replications} paired runs`);
  });
});

describe("the JSON is the published page, as data", () => {
  const cell = (s: Stat, d: number) => {
    const f = (x: number) => x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    return s.half_width === 0 ? f(s.mean) : `${f(s.mean)} ± ${f(s.half_width)}`;
  };
  it("every ladder row of the page is the JSON's row", () => {
    for (const a of study.ladder) {
      const row = page.split("\n").find((l) => l.startsWith(`| ${a.label} | `) && l.includes("±") && l.split("|").length > 9);
      expect(row, a.label).toBeDefined();
      expect(row).toContain(`| ${cell(a.fill, 3)} |`);
      expect(row).toContain(`| ${cell(a.lost_sales, 0)} |`);
      expect(row).toContain(`| ${cell(a.net_revenue, 0)} |`);
      if (a.d_net_revenue) {
        const d = a.d_net_revenue;
        const sign = d.mean >= 0 ? "+" : "-";
        expect(row).toContain(`${sign}${Math.abs(d.mean).toLocaleString("en-US")} ± ${d.half_width.toLocaleString("en-US")}${d.significant ? " *" : " |"}`);
      }
    }
  });
  it("the engine version, seed and replications are the page's", () => {
    expect(page).toContain(`Engine \`${study.engine_version}\` · ${study.replications} CRN replications`);
    expect(page).toContain(`seed ${study.seed}`);
  });
});

describe("docs/demo/storyline.md says only what the study found", () => {
  const { euros, shares } = studyNumbers();

  it("every euro amount in the story is a number of the study", () => {
    const found = [...new Set(story.match(/€[\d,]*\d/g) ?? [])];
    expect(found.length).toBeGreaterThan(15);
    expect(found.filter((e) => !euros.has(e))).toEqual([]);
  });

  it("every percentage in the story is a number of the study", () => {
    const derived = new Set([
      `${Math.round(headline.gainShare * 100)} %`,                       // +33 %
      `${Math.round((study.events.surge.factor - 1) * 100)} %`,          // 80 % more
    ]);
    const found = [...new Set(story.match(/\d+(?:\.\d+)? %/g) ?? [])];
    expect(found.length).toBeGreaterThan(10);
    expect(found.filter((p) => !shares.has(p) && !derived.has(p))).toEqual([]);
  });

  it("the headline sentence is the study's headline", () => {
    expect(story).toContain(`${signedMoney(headline.gain.mean)} net revenue (+${Math.round(headline.gainShare * 100)} %)`);
    expect(story).toContain(`${points(headline.fillGain.mean).slice(1)} points more orders filled`);
    expect(story).toContain(`another ${money(Math.abs(headline.lostSalesVsEarlier.mean))}`);
  });

  it("the weeks and quantities of the quarter are the scenario's", () => {
    const e = study.events;
    expect(story).toContain(`| Week ${e.supply_warning.week} |`);
    expect(story).toContain(`| Week ${e.demand_forecast.week} |`);
    expect(story).toContain(`| Weeks ${e.outage.from_week}–${e.outage.to_week} | **${firm(e.outage.supplier)} stops delivering** (${e.outage.weeks} weeks)`);
    expect(story).toContain(`grabs ${e.rival.units_per_week} units a week of ${firm(e.rival.supplier)}`);
    expect(story).toContain(`| Weeks ${e.surge.from_week}–${e.surge.to_week} | **The ${firm(e.surge.customer).toLowerCase()} orders`);
    expect(story).toContain(`${e.demand_forecast.weeks_ahead} weeks early`);
    expect(story).toContain(`about ${Math.round(arm("tower").activity!.plans_switched)} times per run`);
    expect(story).toContain(`engine ${study.engine_version}`);
    expect(story).toContain(`${study.replications} paired replications, seed ${study.seed}`);
  });

  it("each act's number is its ladder step", () => {
    expect(story).toContain(`Fill ${pct(arm("agents_v1").fill.mean)} → **${pct(arm("prepare").fill.mean)}**, **${signedMoney(arm("prepare").d_net_revenue!.mean)}**`);
    expect(story).toContain(`Fill **${pct(arm("internal").fill.mean)}**`);
    expect(story).toContain(`Fill **${pct(arm("revenue").fill.mean)}**`);
    expect(story).toContain(`Fill **${pct(arm("tower").fill.mean)}**, **${signedMoney(arm("tower").d_net_revenue!.mean)}**`);
    const b = budget(study.preparedness_budget);
    expect(story).toContain(`${pct(b.nexus.fill.mean)} against ${pct(b.volume.fill.mean)}`);
    expect(story).toContain(`**${signedMoney(b.d_net_revenue.mean)}** net revenue`);
    expect(story).toContain(`(${signedMoney(world("false alarm").d_net_revenue.mean)} and ${signedMoney(world("calm").d_net_revenue.mean)})`);
  });
});

describe("the recorded conversation", () => {
  it("is one replication of the full control tower, and says which", () => {
    expect(recordedRun.ofReplications).toBe(study.replications);
    expect(recordedRun.replication).toBeGreaterThanOrEqual(1);
    expect(recordedRun.replication).toBeLessThanOrEqual(study.replications);
    expect(recordedRun.engineVersion).toBe(study.engine_version);
    expect(recordedRun.seed).toBe(study.seed);
  });
  it("holds every act of the story", () => {
    const acts = actSummary(agentConversation(recordedTrace));
    expect(acts.map((a) => a.act)).toEqual([...ACT_ORDER]);
    for (const a of acts) expect(a.entries, a.act).toBeGreaterThan(0);
    expect(recordedTrace.dropped).toBe(0);
  });
  it("stays small enough to ship with the page", () => {
    expect(read("docs/research/control-tower-trace.json").length).toBeLessThan(300_000);
  });
});
