// Empirical series for the Validation step, in the units the engine uses.
//
// The upload slots are labelled with each KPI's display unit — "CSV (%)" for the fill rate and the
// utilisations — so a person uploads percentages (99.8). The run's own series are fractions (0.998), and
// the two-sample tests compare a number with a number: a percentage left as it is can never match, and the
// test fails with a statistic of D = 1 whatever the data say. The conversion is by the declared unit, never
// guessed from the values.

/** The uploaded values in the engine's unit: percent → fraction, anything else unchanged. */
export function empiricalToEngineUnits(unit: string, values: readonly number[]): number[] {
  return unit === "%" ? values.map((v) => v / 100) : [...values];
}
