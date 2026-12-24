// What a use-case page draws from: the recorded run, or the visitor's live run once
// there is one. One frame, so a page never mixes the two without saying so.

import { arm, headline, study } from "@/lib/sim/demoStory";
import type { DecisionTrace } from "@/lib/sim/decisionTrace";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import type { LivePlan } from "@/lib/sim/towerLive";
import type { LiveResult } from "@/lib/sim/towerLiveRun";
import type { Stop } from "@/lib/sim/towerSteps";

const e = study.events;

export interface RunFrame {
  /** The live run this frame is; null for the recorded run. */
  live: LiveResult | null;
  trace: DecisionTrace;
  /** The stop the run simulated; null when no supplier stops. */
  stop: (Stop & { weeks: number }) | null;
  warningWeek: number;
  budget: number;
  /** Orders delivered: the usual plan and the agents, and per week. */
  usual: { fill: number; weekly: number[] };
  agents: { fill: number; weekly: number[] };
  /** Net revenue of the agents over the usual plan. */
  gain: number;
  /** The run in one sentence, for a report. */
  basis: string;
  reproducibility: string;
}

export const RECORDED_FRAME: RunFrame = {
  live: null,
  trace: recordedTrace,
  stop: { supplier: e.outage.supplier, from: e.outage.from_week, to: e.outage.to_week, weeks: e.outage.weeks },
  warningWeek: e.supply_warning.week,
  budget: study.preparedness_budget,
  usual: { fill: headline.usual.fill, weekly: arm("static").weekly.fill },
  agents: { fill: headline.tower.fill, weekly: arm("tower").weekly.fill },
  gain: headline.gain.mean,
  basis: `Basis: ${study.replications} simulated runs on the demo project\u2019s data (scsim ${study.engine_version}, seed ${study.seed}). It shows how the agents work, not what a real company saves.`,
  reproducibility: `Engine scsim ${study.engine_version}, seed ${study.seed}, ${study.replications} runs; decisions from run ${recordedRun.replication} of ${recordedRun.ofReplications}. Recorded run of the study. The demo project\u2019s data.`,
};

/** The frame of a live run: every value is that run's own. */
export function liveFrame(r: LiveResult): RunFrame {
  const budget = Number((r.plan.settings as { prep_budget?: unknown }).prep_budget ?? study.preparedness_budget);
  return {
    live: r,
    trace: r.trace ?? { ...recordedTrace, weeks: [] },
    stop: r.outage ? { supplier: r.outage.supplier, from: r.outage.week, to: r.outage.week + r.outage.weeks - 1, weeks: r.outage.weeks } : null,
    warningWeek: r.warningWeek ?? e.supply_warning.week,
    budget,
    usual: { fill: r.usual.fill, weekly: r.usual.weekly },
    agents: { fill: r.agents.fill, weekly: r.agents.weekly },
    gain: r.agents.net - r.usual.net,
    basis: `Basis: a live run of ${r.replications} simulations on the demo project\u2019s data (scsim ${r.engine}, seed ${r.seed}). It shows how the agents work, not what a real company saves.`,
    reproducibility: `Engine scsim ${r.engine}, seed ${r.seed}, ${r.replications} runs; decisions from one logged run. Live run in the browser. The demo project\u2019s data.`,
  };
}

export const frameOf = (r: LiveResult | null): RunFrame => (r ? liveFrame(r) : RECORDED_FRAME);

/** Do the page's inputs still equal the ones a live run was computed from? */
export const samePlan = (a: LivePlan, b: LivePlan) => JSON.stringify(a) === JSON.stringify(b);
