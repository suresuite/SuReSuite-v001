/**
 * The control tower's simulation baseline, in the Simulation Lab's terms: the
 * project data and policies the engine read (by content hash), and the Lab's own
 * validation tests (`validationStats`: KS and Welch t, both p >= 0.05) of the
 * usual plan's steady-state weekly fill against the demo project's observed year.
 * Every value is computed here from the study file and the observed file.
 */
import { study } from "@/lib/sim/demoStory";
import { empiricalToEngineUnits } from "@/lib/sim/empiricalUnits";
import { ksStatistic, welchTTest } from "@/lib/sim/validationStats";
import { shortHash } from "@/lib/sim/validatedModel";
import observedCsv from "../../../scripts/demo_project/empirical/fill_rate_pct.csv?raw";

const b = (study as unknown as { baseline: { data: { file: string; sha256: string; rows: Record<string, number> }; policy: { file: string; sha256: string }; observed: string; weekly_fill: number[] } }).baseline;

/** The observed file, read as the Validation step reads an upload: the last column of each line, in percent. */
const observed = empiricalToEngineUnits("%", observedCsv.split(/\r?\n/).map((l) => parseFloat(l.split(/[,;\t]/).pop()?.trim() ?? "")).filter((n) => !Number.isNaN(n)));
const ks = ksStatistic(observed, b.weekly_fill);
const t = welchTTest(observed, b.weekly_fill);

export const TOWER_BASELINE = {
  data: b.data, policy: b.policy, observedFile: b.observed,
  observedWeeks: observed.length, simulatedPoints: b.weekly_fill.length,
  ks, t, pass: ks.p >= 0.05 && t.p >= 0.05,
  dataHash: shortHash(b.data.sha256)!, policyHash: shortHash(b.policy.sha256)!,
};
