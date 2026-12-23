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
import { agentLabel } from "@/lib/sim/decisionTrace";
import { CYCLE_COLUMNS, cycleRow, gainOverIbp, paper, pct1 } from "@/lib/sim/planningSystems";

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
  it("prints the three systems' figures and the table from the same file", () => {
    for (const k of ["MRP", "IBP", "MAS"] as const) expect(html).toContain(pct1(paper.business_as_usual.mean[k]));
    expect(html).toContain('data-cycle="gain"');
    expect(html).not.toMatch(/NaN|undefined/);
  });
  it("shows both planning processes, step by step", () => {
    for (const w of ["Demand review", "Supply review", "Reconciliation", "Executive review", "Joint planning"]) expect(html).toContain(w);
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
