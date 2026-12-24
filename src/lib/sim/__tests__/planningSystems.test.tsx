/**
 * WP CT26: the paper's comparison (Nguyen & Ivanov, INCOM 2027) on the overview.
 * The page states the paper's figures, from the paper's own stored results, and
 * names the agents as the paper does.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import PlanningSystems from "@/components/tower/PlanningSystems";
import { PlanProject, PrepareReactProject, SenseProject } from "@/components/tower/ProjectEvidence";
import { agentLabel } from "@/lib/sim/decisionTrace";
import { CYCLE_COLUMNS, LONGEST, cycleRow, demo, demoHeadline, gainOverIbp, paper, pct1 } from "@/lib/sim/planningSystems";
import study from "../../../../docs/research/control-tower.json";

const html = renderToStaticMarkup(createElement(PlanningSystems));

describe("the paper's study", () => {
  it("holds the paper's headline: MAS 97.9, IBP 97.0, MRP 96.2", () => {
    const m = paper.business_as_usual.mean;
    expect([pct1(m.MAS), pct1(m.IBP), pct1(m.MRP)]).toEqual(["97.9 %", "97.0 %", "96.2 %"]);
  });
  it("holds the paper's Table 2, to the decimal", () => {
    const row = (k: string) => CYCLE_COLUMNS.map((c) => (Number(cycleRow(k)[c]) * 100).toFixed(1));
    expect(row("ibp_monthly")).toEqual(["97.0", "95.3", "93.3", "91.0", "88.6"]);
    expect(row("ibp_weekly")).toEqual(["97.9", "97.0", "95.9", "94.5", "92.5"]);
    expect(row("mas_weekly")).toEqual(["97.9", "97.0", "95.9", "94.5", "92.5"]);
  });
  it("shows the gain growing with the disruption, from 0.9 points to about 4", () => {
    const g = gainOverIbp().map((x) => x.points);
    expect(g[0].toFixed(1)).toBe("0.9");
    expect(g[g.length - 1]).toBeGreaterThan(3.5);
    for (let i = 1; i < g.length; i++) expect(g[i]).toBeGreaterThan(g[i - 1]);
  });
  it("has one weekly value per measured week for every system and supplier", () => {
    expect(paper.weeks).toHaveLength(paper.design.measured_weeks);
    for (const s of [paper.business_as_usual.weekly, ...paper.disruptions.map((d) => d.weekly)]) {
      for (const k of ["MRP", "IBP", "MAS"] as const) expect(s[k]).toHaveLength(paper.weeks.length);
    }
    expect(paper.disruptions.map((d) => d.supplier)).toEqual(["A", "B", "C", "Q"]);
  });
  it("names its source: the paper's repository and commit", () => {
    expect(paper.source.repository).toMatch(/autonomous-planning/);
    expect(paper.source.commit).toMatch(/^[0-9a-f]{40}$/);
  });
});

describe("the comparison on the overview", () => {
  it("opens on the demo project and prints its figures from the study file", () => {
    // One source on the page: the demo project. No switch to the paper's results.
    expect(html).not.toContain("data-source-tab");
    expect(html).not.toContain("INCOM");
    for (const k of ["MRP", "IBP", "MAS"] as const) expect(html).toContain(pct1(demoHeadline(demo.policies[0], k)));
    expect(html.match(/data-case=/g)).toHaveLength(demo.suppliers.length);
    expect(html).toContain('data-cycle="gain"');
    expect(html).not.toMatch(/NaN|undefined/);
  });
  it("shows both planning processes, step by step", () => {
    for (const w of ["Demand review", "Supply review", "Reconciliation", "Executive review", "Joint planning"]) expect(html).toContain(w);
  });
});

describe("the same question on the demo project", () => {
  const row = (p: (typeof demo.policies)[number], k: string) => p.cycles.find((c) => c.key === k)!;
  it("is the demo project's own data, on the engine the control-tower study ran on", () => {
    expect(demo.dataset).toBe("scripts/demo_project/dataset.json");
    expect(demo.engine).toBe((study as { engine_version: string }).engine_version);
    expect(demo.policies.map((p) => p.label)).toEqual(["Baseline policies", "Safety stock 28 days"]);
  });
  it("orders the systems as the paper does, under both policy versions", () => {
    for (const p of demo.policies) {
      const [mrp, ibp, wk, mas] = ["mrp", "ibp_monthly", "ibp_weekly", "mas_weekly"].map((k) => Number(row(p, k)[LONGEST]));
      expect(mas).toBeGreaterThan(ibp);
      expect(ibp).toBeGreaterThan(mrp);
      expect(wk).toBe(mas);
    }
  });
  it("shows safety stock helping every system, and no difference without a disruption", () => {
    const [a, b] = demo.policies;
    for (const k of ["mrp", "ibp_monthly", "mas_weekly"]) expect(Number(row(b, k)[LONGEST])).toBeGreaterThan(Number(row(a, k)[LONGEST]));
    for (const p of demo.policies) expect(new Set(p.cycles.map((c) => c.none)).size).toBe(1);
  });
  it("has a weekly series for every supplier case", () => {
    for (const p of demo.policies) for (const d of p.disruptions) for (const k of ["MRP", "IBP", "MAS"] as const) expect(d.weekly[k]).toHaveLength(demo.weeks.length);
  });
});

describe("one planning week", () => {
  it("is the paper's message order, five steps, with its limits one click away", () => {
    expect(html.match(/data-loop-step/g)).toHaveLength(5);
    for (const w of ["Orders at risk", "Priorities", "Proposal", "Approval"]) expect(html).toContain(w);
  });
});

describe("the agents' names follow the paper", () => {
  it("has an orchestrator, a supply and a fulfillment agent", () => {
    expect(agentLabel("orchestrator")).toBe("Orchestrator agent");
    expect(agentLabel("procurement")).toBe("Supply agent");
    expect(agentLabel("sales")).toBe("Fulfillment agent");
    expect(agentLabel("supply")).toBe("Supply agent");
    expect(agentLabel("fulfillment")).toBe("Fulfillment agent");
  });
});

// WP CT28: each use case on the demo project's own data. These blocks sit outside the use-case
// pages' text ratchets (as the message list does), so they carry their own budget here.
describe("the use cases on the project's data", () => {
  const words = (h: string) => h.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const blocks = { prepare: renderToStaticMarkup(createElement(PrepareReactProject)), sense: renderToStaticMarkup(createElement(SenseProject)), plan: renderToStaticMarkup(createElement(PlanProject)) };
  it("render from the study file, with no empty value and at most 110 words each", () => {
    for (const h of Object.values(blocks)) {
      expect(h).toContain('data-testid="project-evidence"');
      expect(h).not.toMatch(/NaN|undefined|null/);
      expect(words(h)).toBeLessThanOrEqual(110);
    }
  });
  it("use case 1: preparing and reacting both pay, and together they pay most", () => {
    const [a, b] = demo.policies;
    const c = (p: typeof a, k: string) => p.cycles.find((x) => x.key === k)!.cells["S-MCU"][LONGEST];
    expect(c(a, "mas_weekly").fill).toBeGreaterThan(c(a, "mrp").fill);
    expect(c(b, "mrp").fill).toBeGreaterThan(c(a, "mrp").fill);
    expect(c(b, "mas_weekly").fill).toBe(Math.max(...[a, b].flatMap((p) => ["mrp", "ibp_monthly", "mas_weekly"].map((k) => c(p, k).fill))));
    expect(blocks.prepare.match(/data-cell=/g)).toHaveLength(6);
  });
  it("use case 2: a warning longer than the lead time removes the loss; the tier-2 firm is the project's own", () => {
    for (const c of demo.sensing.cases) {
      const last = c.notices[c.notices.length - 1];
      expect(last.notice_weeks).toBeGreaterThan(c.lead_time_weeks);
      expect(last.fill).toBeGreaterThan(0.995);
      expect(last.lost_sales).toBeLessThan(c.notices[0].lost_sales);
    }
    expect(demo.sensing.shared_upstream.feeds.length).toBeGreaterThan(1);
    expect(blocks.sense).toContain(demo.sensing.shared_upstream.country);
  });
  it("use case 3: in a calm quarter the stock policy changes the stock held, not the deliveries", () => {
    const [a, b] = demo.policies;
    expect(a.calm.fill).toBe(b.calm.fill);
    expect(b.calm.stock).toBeGreaterThan(a.calm.stock);
  });
});
