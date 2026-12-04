/**
 * The brief fixtures are the only place the tests and the gallery get a brief
 * from, so they are held to the contract first: every one is a brief this
 * build can render (isDecisionBrief) and holds the server's own invariants
 * (briefViolations — the same function the server runs before it emits one).
 * A fixture that drifted from the contract would make every surface test
 * below it a test of something the server never sends.
 */
import { describe, expect, it } from "vitest";
import {
  DECISION_BRIEF_VERSION,
  briefViolations,
  isDecisionBrief,
  type BriefOutcome,
} from "../../../../../supabase/functions/_shared/decisionBrief";
import { BRIEF_FIXTURES, OUTCOME_FIXTURES } from "../__fixtures__/briefs";

const ALL_OUTCOMES: BriefOutcome[] = [
  "recommend",
  "tie",
  "none_resolved",
  "none_helps",
  "none_needed",
  "none_meets_target",
  "incomplete",
  "impact_only",
];

describe("brief fixtures", () => {
  it.each(Object.entries(BRIEF_FIXTURES))("%s is a sound brief of this contract version", (_name, brief) => {
    expect(brief.version).toBe(DECISION_BRIEF_VERSION);
    expect(isDecisionBrief(brief)).toBe(true);
    expect(briefViolations(brief)).toEqual([]);
  });

  it("covers every outcome the contract defines, one fixture each", () => {
    expect(OUTCOME_FIXTURES.map(([outcome]) => outcome).sort()).toEqual([...ALL_OUTCOMES].sort());
    for (const [outcome, brief] of OUTCOME_FIXTURES) expect(brief.outcome).toBe(outcome);
  });

  it("covers the conditions a brief is read under", () => {
    expect(BRIEF_FIXTURES.recommendExploratory.trust.mode).toBe("exploratory");
    expect(BRIEF_FIXTURES.recommendWithDeviations.trust.deviations.length).toBeGreaterThan(0);
    // The full card: a baseline, a reference and five strategies with long names.
    expect(BRIEF_FIXTURES.recommendSixArms.arms.filter((a) => a.role !== "baseline")).toHaveLength(6);
    expect(BRIEF_FIXTURES.recommendLowerIsBetter.question.kpi.lower_is_better).toBe(true);
  });

  it("every printed figure is text, and every figure carries the number it was printed from", () => {
    for (const brief of Object.values(BRIEF_FIXTURES)) {
      for (const f of brief.figures) {
        expect(typeof f.text).toBe("string");
        expect(Number.isFinite(f.raw)).toBe(true);
      }
      for (const a of brief.arms) {
        if (a.delta) {
          expect(typeof a.delta.text).toBe("string");
          expect(Number.isFinite(a.delta.mean) && Number.isFinite(a.delta.ci)).toBe(true);
        }
      }
    }
  });
});
