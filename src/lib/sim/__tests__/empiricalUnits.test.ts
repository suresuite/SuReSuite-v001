import { describe, expect, it } from "vitest";
import { empiricalToEngineUnits } from "../empiricalUnits";
import { ksStatistic, welchTTest } from "../validationStats";

// A weekly fill-rate series as the engine produces it: fractions, mostly exactly 1.
const sim = Array.from({ length: 540 }, (_, i) => (i % 40 === 7 ? 0.985 : i % 97 === 3 ? 0.992 : 1));
// The same kind of series as a person would upload it, in percent.
const observedPct = Array.from({ length: 52 }, (_, i) => (i % 26 === 11 ? 98.7 : 100));

describe("empirical series units", () => {
  it("turns a percentage into the engine's fraction, by the declared unit", () => {
    expect(empiricalToEngineUnits("%", [100, 99.8, 98.7])).toEqual([1, 0.998, 0.987]);
  });
  it("leaves every other unit alone", () => {
    expect(empiricalToEngineUnits("units", [0, 3, 12])).toEqual([0, 3, 12]);
    expect(empiricalToEngineUnits("€", [1250.5])).toEqual([1250.5]);
  });
  it("is what lets a matching percentage series pass the tests it used to fail", () => {
    const raw = ksStatistic(observedPct, sim);
    expect(raw.d).toBe(1); // 99.8 against 0.998: nothing overlaps
    const fixed = empiricalToEngineUnits("%", observedPct);
    expect(ksStatistic(fixed, sim).p).toBeGreaterThanOrEqual(0.05);
    expect(welchTTest(fixed, sim).p).toBeGreaterThanOrEqual(0.05);
  });
});
