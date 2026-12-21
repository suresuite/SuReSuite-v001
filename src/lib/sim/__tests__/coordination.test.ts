// WP X2.3 — the coordinating agents' scenario settings (G23).
//
// Three parities hold the panel to the engine rather than to itself:
//   1. every P-X.2 setting is labelled here or is a key the mapper reads as
//      something other than a setting (registry export);
//   2. the three key lists match `project_map.py::_COORD_*`;
//   3. the `cp_*` counters match `kpi_contribution` and each has a label.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { paramFields } from "@/lib/policies/registryAccess";
import { KPI_BY_KEY } from "@/lib/sim/kpiDisplay";
import {
  COORDINATION_INPUT_KEYS,
  COORDINATION_KPI_KEYS,
  COORDINATION_META_KEYS,
  COORDINATION_POLICY,
  COORDINATION_SETTINGS,
  COORDINATION_WORLD_KEYS,
  RESOLVED_SETTINGS,
  SIGNAL_DEFAULTS,
  backupSupplierSuppressed,
  cartographerEdges,
  changedSettings,
  edgeProblem,
  editSignal,
  mergeEdges,
  readCoordination,
  settingProblem,
  settingValue,
  signalNotes,
  signalView,
  stripKind,
  warmupWeek,
  withSetting,
} from "@/lib/sim/coordination";
import type { EvidenceRow } from "../../../../supabase/functions/_shared/networkEvidence";

const ROOT = join(__dirname, "../../../..");
const PROJECT_MAP = readFileSync(join(ROOT, "scsim/scsim/io/project_map.py"), "utf8");
const PLUGIN = readFileSync(
  join(ROOT, "scsim/scsim/policies/coordination/p_x2_coordinated_planning.py"), "utf8");

const pyTuple = (name: string): string[] => {
  const m = new RegExp(`^${name} = \\(([^)]*)\\)`, "m").exec(PROJECT_MAP);
  if (!m) throw new Error(`${name} not found in project_map.py`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
};

const setting = (key: string) => {
  const s = RESOLVED_SETTINGS.find((x) => x.key === key);
  if (!s) throw new Error(key);
  return s;
};

describe("parity with the engine", () => {
  it("every coordinated_planning parameter is a labelled setting, an input list or a world assumption", () => {
    const fields = paramFields(COORDINATION_POLICY);
    expect(fields.length).toBeGreaterThan(0);
    const accounted = new Set<string>([
      ...COORDINATION_SETTINGS.map((s) => s.key),
      ...COORDINATION_INPUT_KEYS,
      ...COORDINATION_WORLD_KEYS,
    ]);
    expect(fields.filter((f) => !accounted.has(f))).toEqual([]);
    // …and the panel offers nothing the engine does not have.
    expect(COORDINATION_SETTINGS.map((s) => s.key).filter((k) => !fields.includes(k))).toEqual([]);
  });

  it("never offers a world assumption the mapper refuses", () => {
    const offered = new Set(COORDINATION_SETTINGS.map((s) => s.key));
    for (const k of COORDINATION_WORLD_KEYS) expect(offered.has(k)).toBe(false);
  });

  it("the key lists are the mapper's", () => {
    expect([...COORDINATION_WORLD_KEYS]).toEqual(pyTuple("_COORD_WORLD_KEYS"));
    expect([...COORDINATION_INPUT_KEYS]).toEqual(pyTuple("_COORD_INPUT_KEYS"));
    expect([...COORDINATION_META_KEYS]).toEqual(pyTuple("_COORD_META_KEYS"));
  });

  it("the cp_* counters are the plugin's, and each has a label", () => {
    const series = /"series": \{k: np\.zeros\(T\) for k in \(([^)]*)\)/s.exec(PLUGIN);
    expect(series).not.toBeNull();
    // Roster v2's counters (§11) live in their own series, reported when a v2 lever is on.
    const seriesV2 = /"series_v2": \{k: np\.zeros\(T\) for k in \(([^)]*)\)/s.exec(PLUGIN);
    expect(seriesV2).not.toBeNull();
    const fromSeries = [series![1], seriesV2![1]]
      .flatMap((body) => [...body.matchAll(/"([^"]+)"/g)].map((m) => `cp_${m[1]}`));
    const explicit = [...PLUGIN.matchAll(/out\["(cp_[a-z_]+)"\]/g)].map((m) => m[1]);
    expect(new Set(COORDINATION_KPI_KEYS)).toEqual(new Set([...fromSeries, ...explicit]));
    for (const k of COORDINATION_KPI_KEYS) expect(KPI_BY_KEY[k]?.label, k).toMatch(/^Agents · /);
  });

  it("defaults, ranges and choices are read from the registry, not typed", () => {
    expect(setting("mode")).toMatchObject({ kind: "enum", default: "mas", options: ["mas", "central"] });
    expect(setting("cycle_weeks")).toMatchObject({ kind: "integer", default: 1, min: 1, max: 13 });
    expect(setting("weekly_budget")).toMatchObject({ kind: "nullable_number", default: null, min: 0 });
    expect(setting("negotiation")).toMatchObject({ kind: "boolean", default: true });
    expect(SIGNAL_DEFAULTS).toEqual({ duration_weeks: 8, onset_delay_weeks: 0, status: "verified", event_type: "outage" });
  });
});

describe("settings", () => {
  it("shows the default until changed, and stores only what changed", () => {
    const cfg = readCoordination({ enabled: true });
    const cycle = setting("cycle_weeks");
    expect(settingValue(cfg, cycle)).toBe(1);
    const changed = withSetting(cfg, cycle, 2);
    expect(changed.cycle_weeks).toBe(2);
    expect(changedSettings(changed)).toEqual(["cycle_weeks"]);
    // Back to the default removes the key: a later default still reaches it.
    const back = withSetting(changed, cycle, 1);
    expect("cycle_weeks" in back).toBe(false);
    // A blank budget is "no cap", the engine's own default.
    expect("weekly_budget" in withSetting(changed, setting("weekly_budget"), null)).toBe(false);
  });

  it("refuses exactly what the model refuses", () => {
    expect(settingProblem(setting("cycle_weeks"), 0)).toMatch(/at least 1/);
    expect(settingProblem(setting("cycle_weeks"), 14)).toMatch(/at most 13/);
    expect(settingProblem(setting("cycle_weeks"), 1.5)).toMatch(/whole number/);
    expect(settingProblem(setting("mode"), "solo")).toMatch(/mas, central/);
    expect(settingProblem(setting("weekly_budget"), null)).toBeNull();
    expect(settingProblem(setting("weekly_budget"), -1)).toMatch(/at least 0/);
    expect(settingProblem(setting("alert_threshold"), 0.7)).toBeNull();
  });

  it("an absent or malformed entry reads as off", () => {
    expect(readCoordination(undefined).enabled).toBe(false);
    expect(readCoordination({ enabled: "yes" }).enabled).toBe(false);
    expect(readCoordination({ enabled: true, risk_signals: "x" }).risk_signals).toEqual([]);
  });
});

describe("risk signals", () => {
  // The Sentinel writes the day form (riskEvents.ts::coordinationInputs).
  const sentinel = {
    target: "supplier:S1", sensed_day: 1, status: "corroborated" as const, duration_days: 56,
    onset_delay_days: 0, event_type: "strike", provenance: { evidence_ids: ["e1"] },
  };

  it("reads the day form the way the mapper does (weeks first, else days / 7)", () => {
    const v = signalView(sentinel);
    expect(v).toMatchObject({ target: "S1", durationWeeks: 8, onsetDelayWeeks: 0, status: "corroborated", source: "disruption-sentinel" });
    expect(v.sensedWeek).toBeCloseTo(1 / 7);
    expect(signalView({ target_id: "S2", sensed_week: 3, sensed_day: 70 }).sensedWeek).toBe(3);
    expect(signalView({ target_id: "S2" }).durationWeeks).toBe(SIGNAL_DEFAULTS.duration_weeks);
    expect(stripKind("supplier:S9")).toBe("S9");
  });

  it("an edit writes the week form, drops the day keys, and keeps the evidence", () => {
    const e = editSignal(sentinel, { sensedWeek: 20 });
    expect(e).toMatchObject({ target_id: "S1", sensed_week: 20, duration_weeks: 8, status: "corroborated" });
    expect(e).not.toHaveProperty("sensed_day");
    expect(e).not.toHaveProperty("duration_days");
    expect(e.provenance).toEqual({ evidence_ids: ["e1"], edited: true });
  });

  it("says what the run will do with a signal before it runs", () => {
    const edges = [{ upstream_id: "Acme Metals", supplier_id: "S1" }];
    expect(signalNotes(signalView({ target_id: "S1", sensed_week: 20 }), ["S1"], [], 15)).toEqual([]);
    expect(signalNotes(signalView({ target_id: "Acme Metals", sensed_week: 20 }), ["S1"], edges, 15)).toEqual([]);
    expect(signalNotes(signalView({ target_id: "Nobody", sensed_week: 20 }), ["S1"], edges, null)[0])
      .toMatch(/can raise no alert/);
    expect(signalNotes(signalView({ target_id: "S1", sensed_week: 3 }), ["S1"], [], 15)[0])
      .toMatch(/moved to week 15/);
  });

  it("knows the warm-up week only when the scenario fixes it", () => {
    expect(warmupWeek({ days: 105, mode: "manual", horizonDays: 728 })).toBe(15);
    expect(warmupWeek({ days: 700, mode: "manual", horizonDays: 364 })).toBe(26);
    expect(warmupWeek({ days: 105, mode: "auto" })).toBeNull();
    expect(warmupWeek(undefined)).toBeNull();
  });
});

describe("exposure map from the Network Cartographer", () => {
  const row = (id: string, source: string, subject: string, object: string, relation = "SuppliesTo"): EvidenceRow => ({
    id, source_id: source, content_hash: `hash-${id}`, confidence: 0.8,
    triple: { subject: { name: subject }, relation: relation as EvidenceRow["triple"]["relation"], object: { name: object }, quote: "q" },
  });
  const suppliers = [{ supplier_id: "S1", name: "Bolt Works GmbH" }, { supplier_id: "S2", name: null }];

  it("keeps SuppliesTo triples that reach a project supplier, graded by the Q27 tally", () => {
    const rows = [
      row("1", "reuters", "Acme Metals", "Bolt Works GmbH"),
      row("2", "ft", "Acme Metals", "Bolt Works GmbH"),
      row("3", "sec", "Acme Metals", "Bolt Works GmbH"),
      row("4", "blog", "Delta Chips", "S2"),
      row("5", "blog", "Orion", "Someone Else"),
      row("6", "blog", "Acme Metals", "copper", "Produces"),
    ];
    const r = cartographerEdges(rows, suppliers);
    expect(r.edges.map((e) => [e.upstream_id, e.supplier_id, e.confidence])).toEqual([
      ["Acme Metals", "S1", "verified"],
      ["Delta Chips", "S2", "provisional"],
    ]);
    expect(r.edges[0].provenance).toMatchObject({ source: "network-cartographer", map_status: "verified", sources: 3 });
    expect(r.unresolved).toBe(1);
    expect(r.otherRelations).toBe(1);
  });

  it("corroborated (two sources) is provisional — the model has two grades", () => {
    const r = cartographerEdges([row("1", "a", "Acme", "S1"), row("2", "b", "Acme", "S1")], suppliers);
    expect(r.edges[0]).toMatchObject({ confidence: "provisional", provenance: { map_status: "corroborated" } });
  });

  it("an import adds only new edges and never regrades a kept one", () => {
    const kept = [{ upstream_id: "Acme Metals", supplier_id: "S1", confidence: "provisional" as const }];
    const imported = cartographerEdges([row("1", "a", "Acme Metals", "S1"), row("2", "a", "Delta", "S2")], suppliers).edges;
    const { next, added } = mergeEdges(kept, imported);
    expect(added).toBe(1);
    expect(next[0].confidence).toBe("provisional");
    expect(next.map((e) => e.upstream_id)).toEqual(["Acme Metals", "Delta"]);
  });

  it("says when the mapper would skip an edge", () => {
    expect(edgeProblem({ upstream_id: "Acme", supplier_id: "S1" }, ["S1"])).toBeNull();
    expect(edgeProblem({ upstream_id: "Acme", supplier_id: "S9" }, ["S1"])).toMatch(/not a supplier/);
    expect(edgeProblem({ upstream_id: " ", supplier_id: "S1" }, ["S1"])).toMatch(/no upstream/);
  });
});

it("says P-S.1 is not added beside the agents", () => {
  expect(backupSupplierSuppressed({ enabled: true }, ["dual_source_activate"])).toBe(true);
  expect(backupSupplierSuppressed({ enabled: false }, ["dual_source_activate"])).toBe(false);
  expect(backupSupplierSuppressed({ enabled: true }, ["capacity_flex"])).toBe(false);
});
