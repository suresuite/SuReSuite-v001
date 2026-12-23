// The recorded conversation the story screen plays (docs/demo/plan.md, WP D1):
// one replication of the full control tower, written by the study script with
// the engine's decision log on, in the shape `normalizeTrace` reads. Kept apart
// from `demoStory.ts` so the numbers load without the conversation.

import raw from "../../../docs/research/control-tower-trace.json";
import { normalizeTrace, type DecisionTrace } from "@/lib/sim/decisionTrace";
import type { Weekly } from "@/lib/sim/demoStory";

interface TraceFile {
  run_id: string;
  engine_version: string;
  seed: number;
  replication: number;
  of_replications: number;
  chosen_by: string;
  weeks_kept: { from: number; to: number };
  records_in_run: number;
  this_replication: { fill: number; key_fill: number; lost_sales: number; net_revenue: number; weekly: Weekly };
}

const file = raw as unknown as TraceFile;

export const recordedRun = {
  replication: file.replication,
  ofReplications: file.of_replications,
  chosenBy: file.chosen_by,
  weeksKept: file.weeks_kept,
  recordsInRun: file.records_in_run,
  engineVersion: file.engine_version,
  seed: file.seed,
  result: file.this_replication,
} as const;

export const recordedTrace: DecisionTrace = normalizeTrace(raw, file.run_id);
