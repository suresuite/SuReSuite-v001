/**
 * WP CT32: after a live run a use-case page draws from that run, not from the recorded
 * one. These tests give each page a live result (the engine is not run here) and hold
 * that the run's own values reach the screen and that no shape of run breaks a page.
 */
import { describe, expect, it, vi } from "vitest";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, demo: false }) }));

import CasePrepareReact from "@/components/tower/CasePrepareReact";
import CaseSense from "@/components/tower/CaseSense";
import CasePlan from "@/components/tower/CasePlan";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { firm, pct, study } from "@/lib/sim/demoStory";
import { formatMoney } from "@/lib/sim/money";
import { RECORDED_SCENARIO, RECORDED_SETTINGS } from "@/lib/sim/towerCases";
import { liveRows, type LiveArm, type LiveResult } from "@/lib/sim/towerLiveRun";
import { RECORDED_FRAME, frameOf, samePlan } from "@/lib/sim/towerRunView";

const arm = (fill: number, net: number, lostSales: number): LiveArm => ({ fill, revenue: net, lostSales, cost: 0, net, weekly: Array.from({ length: 80 }, (_, w) => (w > 30 && w < 40 ? fill / 2 : fill)), replications: 12 });
const result = (x: Partial<LiveResult> = {}): LiveResult => ({
  usual: arm(0.612, 1000, 4321), agents: arm(0.987, 6432, 765), compare: arm(0.9, 5000, 2345), plan: { settings: {} },
  outage: { supplier: "S-PCB", week: 20, weeks: 6 }, warningWeek: 14, trace: recordedTrace,
  engine: "9.9.9", replications: 12, seed: 7, horizonWeeks: 80, seconds: 1, matchesPublished: null, ...x,
});
const PAGES: [string, ComponentType<Record<string, unknown>>][] = [["prepare-react", CasePrepareReact as never], ["sense", CaseSense as never], ["plan", CasePlan as never]];
const render = (C: ComponentType<Record<string, unknown>>, run: LiveResult | null) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(C, { onAgent: () => {}, changed: false, settings: {}, initialRun: run })));
const plain = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ");

describe("the frame a page draws from", () => {
  it("is the recorded run until there is a live one", () => {
    expect(frameOf(null)).toBe(RECORDED_FRAME);
    expect(RECORDED_FRAME.stop).toEqual({ supplier: study.events.outage.supplier, from: study.events.outage.from_week, to: study.events.outage.to_week, weeks: study.events.outage.weeks });
  });
  it("then holds only the live run's values", () => {
    const r = result({ plan: { settings: { prep_budget: 1234 } } });
    const f = frameOf(r);
    expect(f.live).toBe(r);
    expect([f.usual.fill, f.agents.fill, f.gain, f.budget, f.warningWeek]).toEqual([0.612, 0.987, 5432, 1234, 14]);
    expect(f.stop).toEqual({ supplier: "S-PCB", from: 20, to: 25, weeks: 6 });
    expect(f.reproducibility).toContain("Live run in the browser");
    expect(f.basis).toContain("scsim 9.9.9, seed 7");
  });
  it("knows when the inputs moved on from the run", () => {
    expect(samePlan({ settings: { a: 1 } }, { settings: { a: 1 } })).toBe(true);
    expect(samePlan({ settings: { a: 1 } }, { settings: { a: 2 } })).toBe(false);
  });
});

describe("a live run redraws each use case", () => {
  it("use case 1: the stop, the two numbers, the budget and the net gain are the run's", () => {
    const t = plain(render(CasePrepareReact as never, result({ plan: { settings: { prep_budget: 1234 } } })));
    expect(t).toContain(`${firm("S-PCB")} is disrupted for 6 weeks.`);
    expect(t).toContain(`${pct(0.612)} → ${pct(0.987)}`);
    expect(t).toContain(`Budget ${formatMoney(1234)}`);
    expect(t).toContain("net revenue over traditional planning");
    expect(t).toContain(`${firm("S-PCB").toUpperCase()} DISRUPTED`);
    expect(t).toContain("This page now shows your live run");
    // the study's ladder figures are not passed off as this run's
    expect(t).not.toContain("Reacting alone");
  });
  it("use case 2: notice and lost sales come from the run and its extra arm", () => {
    const t = plain(render(CaseSense as never, result()));
    expect(t).toContain("The agents know 6 weeks before");
    expect(t).toContain(`${formatMoney(4321)} → ${formatMoney(765)}`);
    expect(t).toContain("Lost sales, agents without the signal");
    expect(t).toContain(formatMoney(2345));
    expect(t).toContain("Actual recovery: week 26");
    expect(t).not.toContain("If the signal does not materialize");
  });
  it("use case 3: the surge numbers are the run's", () => {
    const t = plain(render(CasePlan as never, result({ outage: null })));
    expect(t).toContain(`${pct(0.612)} → ${pct(0.987)}`);
    expect(t).toContain("Demand rise, with the agents");
    expect(t).not.toContain("Advance stock cost");
  });
  it("no shape of run breaks a page: no log, no stop, a stop at either end", () => {
    const shapes: Partial<LiveResult>[] = [
      { trace: null }, { outage: null }, { trace: null, outage: null, compare: null, warningWeek: null },
      { outage: { supplier: "S-MCU", week: 78, weeks: 16 } }, { outage: { supplier: "S-MCU", week: 1, weeks: 1 }, warningWeek: 0 },
    ];
    for (const s of shapes) for (const [name, C] of PAGES) {
      const html = render(C, result(s));
      expect(plain(html), `${name} ${JSON.stringify(Object.keys(s))}`).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
  it("without a live run every page is the recorded one", () => {
    for (const [, C] of PAGES) expect(plain(render(C, null))).toContain("The rest of this page shows the recorded run");
  });
});

describe("the demo inputs a live run applies", () => {
  const recordedPlan = { settings: { ...RECORDED_SETTINGS, prep_budget: RECORDED_SCENARIO.budget } };
  const sched = (r: Record<string, unknown>) => r.disruption_schedule as { target: string; start_week: number }[];
  const signal = (r: Record<string, unknown>) => (r.recovery_overrides as { coordination: { risk_signals: { sensed_week: number; onset_delay_weeks: number }[]; risk_sensing?: boolean } }).coordination;
  it("use case 2: the recorded warning and stop leave the scenario as it is", () => {
    const base = liveRows(recordedPlan).agents;
    const same = liveRows({ ...recordedPlan, demo: { warning: { week: study.events.supply_warning.week, stop: study.events.outage.from_week } } }).agents;
    expect(same).toEqual(base);
  });
  it("use case 2: another warning week and stop week move the signal and the stop; the extra arm senses nothing", () => {
    const rows = liveRows({ ...recordedPlan, demo: { warning: { week: 18, stop: 34 }, compare: "no_sensing" } });
    expect(sched(rows.agents)[0].start_week).toBe(34);
    expect(signal(rows.agents).risk_signals[0]).toMatchObject({ sensed_week: 18, onset_delay_weeks: 16 });
    expect(signal(rows.compare!).risk_sensing).toBe(false);
    expect(sched(rows.compare!)).toEqual(sched(rows.agents));
  });
  it("use case 3: no supplier stops, in both arms", () => {
    const rows = liveRows({ ...recordedPlan, demo: { noStop: true } });
    expect(sched(rows.agents)).toEqual([]);
    expect(sched(rows.usual)).toEqual([]);
    expect(rows.compare).toBeNull();
  });
});
