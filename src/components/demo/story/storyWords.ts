// Sentences the story screen says about its charts (kept apart from the
// components so both the screen and its tests can use them).
import {
  ARM_WORDS, arm, pct, plusMinusMoney, signedMoney, study, type ArmKey, type Delta,
} from "@/lib/sim/demoStory";

const e = study.events;

export type Who = "all" | "key";

/** A sentence that says what the chart shows, for a reader who cannot see it. */
export function fillSummary(arms: ArmKey[], who: Who): string {
  const subject = who === "key" ? `customer ${e.surge.customer}\u2019s orders` : "orders";
  const parts = arms.map((k) => {
    const a = arm(k);
    const series = who === "key" ? a.weekly.key_fill : a.weekly.fill;
    const worst = Math.min(...series.slice(e.outage.from_week, e.outage.to_week + 4));
    const whole = who === "key" ? a.key_fill_observed.mean : a.fill.mean;
    return `${ARM_WORDS[k].name.replace(/^\+ /, "With ")}: ${pct(whole)} of ${subject} filled over the measured weeks, `
      + `${pct(worst)} in the worst week`;
  });
  return `Share of ${subject} filled each week. ${parts.join(". ")}. Supplier ${e.outage.supplier} delivers nothing in weeks `
    + `${e.outage.from_week}\u2013${e.outage.to_week}.`;
}

/** "+€1,058, too small to be sure" — a step, said honestly. */
export function stepWords(d: Delta): string {
  if (d.identical) return "no difference";
  return d.significant
    ? `${signedMoney(d.mean)} ${plusMinusMoney(d.half_width)}`
    : `${signedMoney(d.mean)}, too small to be sure`;
}

