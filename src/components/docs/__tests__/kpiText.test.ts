// The page about the results table: every measure a run produces is explained, nothing is
// explained that no run produces, and the example numbers are the recorded ones.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXAMPLE_RUNS, INTERNAL_ROWS, KPI_GROUPS, KPI_TEXT, LIBRARY_KPIS } from "../kpiText";
import { RUN_KPIS } from "../generated/policy.generated";
import registry from "@/lib/policies/registry.generated.json";
import { KPI_BY_KEY, KPI_ORDER } from "@/lib/sim/kpiDisplay";

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

/** Flags the table uses for its notes. They are never rows of their own (`kpiRows.ts`). */
const FLAGS = ["recovery_measurable", "ttr_censored", "tts_censored"];
const emitted = RUN_KPIS.emitted.map((e) => e.key).filter((k) => !FLAGS.includes(k));

describe("the results table, row by row", () => {
  it("explains every measure a run produces, and no other", () => {
    expect(emitted.length).toBeGreaterThan(20);
    expect(Object.keys(KPI_TEXT).sort()).toEqual([...emitted].sort());
  });

  it("puts every measure in one group, in the order of the screen", () => {
    const grouped = Object.values(KPI_GROUPS).flatMap((g) => g.keys);
    expect([...grouped].sort()).toEqual([...emitted].sort());
    expect(grouped.map((k) => KPI_ORDER.get(k) ?? -1)).toEqual(
      grouped.map((k) => KPI_ORDER.get(k) ?? -1).sort((a, b) => a - b),
    );
    expect(grouped.filter((k) => !KPI_BY_KEY[k])).toEqual([]);
  });

  it("leaves the notes to the flags it knows", () => {
    const flags = /RECOVERY_FLAGS = new Set\(\[([^\]]+)\]\)/.exec(read("src", "lib", "sim", "kpiRows.ts"))?.[1] ?? "";
    expect(flags.match(/[a-z_]+/g)?.sort()).toEqual([...FLAGS].sort());
  });

  it("shows the numbers of the recorded example runs", () => {
    const recorded = JSON.parse(read("public", "examples", "control-unit", "verification.json"));
    for (const [key, { example }] of Object.entries(KPI_TEXT)) {
      EXAMPLE_RUNS.forEach(({ run }, i) => {
        const value = recorded[run].replication_kpis[0][key];
        if (!example) {
          expect(value ?? 0, `${key} has a number in ${run} and no example`).toBe(0);
        } else if (typeof value === "number") {
          expect(example[i], `${key} in ${run}`).toBeCloseTo(value, 4);
        } else {
          expect(example[i] ?? null, `${key} in ${run} was not measured`).toBeNull();
        }
      });
    }
  });
});

describe("rows with an internal name", () => {
  // The measures that single policies add. Read from the engine's own code, so that a new
  // one fails here until somebody explains it.
  const policies = join(ROOT, "scsim", "scsim", "policies");
  const files = readdirSync(policies, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".py"));
  const written = new Set<string>();
  const collect = (code: string) => {
    for (const m of code.matchAll(/out\[f?"([a-z_]+?)_?(?:\{[^"]*)?"\]/g)) written.add(m[1]);
    for (const m of code.matchAll(/"([a-z_]+)": float\(/g)) written.add(m[1]);
  };
  for (const f of files) {
    const body = readFileSync(join(policies, f), "utf8").split("def kpi_contribution")[1];
    if (body) collect(body.split(/\n {4}(?:def |@)/)[0]);
  }
  collect(read("scsim", "scsim", "kpi", "compute.py"));
  const described = INTERNAL_ROWS.flatMap((r) => r.name.split(", ")).map((n) => n.replace(/_?…$/, ""));

  it("finds the engine's names", () => {
    expect([...written]).toEqual(expect.arrayContaining(["fill_rate_row", "min_segment_fill_rate", "mrp_late_receipt_weeks"]));
  });

  it("explains each of them", () => {
    const missing = [...written].filter((k) => !k.startsWith("cp") && !KPI_TEXT[k] && !described.includes(k));
    expect(missing).toEqual([]);
  });

  it("explains nothing that the engine does not write", () => {
    const engine = read("scsim", "scsim", "core", "engine.py");
    expect(described.filter((k) => !written.has(k) && !engine.includes(`"${k}"`))).toEqual([]);
  });
});

describe("measures of the library", () => {
  it("covers what the registry lists and no run produces", () => {
    const names = (registry as { kpis: { name: string }[] }).kpis.map((k) => k.name);
    const only = names.filter((n) => !RUN_KPIS.emitted.some((e) => e.key === n) && n !== "resilience_index");
    expect(Object.keys(LIBRARY_KPIS).sort()).toEqual(only.sort());
  });
});
