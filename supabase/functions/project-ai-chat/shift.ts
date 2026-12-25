// "What if the disruption at Kestrel started two weeks earlier?" (ai-agents.md
// section 35). The question is about a run that exists: the same scenario
// with the disruption moved. This module reads the shift out of the words,
// finds the run it is about, and builds the moved scenario. It files nothing.

import registry from "../_shared/registry.generated.json" with { type: "json" };
import { engineTargetOf, type DisruptionRule } from "../_shared/disruptionRules.ts";
import type { Db } from "./skills/common.ts";
import { VOCABULARY } from "./skills/vocabulary.ts";

const RULE = (registry as unknown as { disruption: DisruptionRule }).disruption;
const T = VOCABULARY.timing;
const COUNT = `\\d{1,3}|an?|${Object.keys(T.numberWords).join("|")}`;
const RELATIVE = new RegExp(`\\b(${COUNT})[- ]\\s*(${T.unit})\\s+(earlier|sooner|later|longer|shorter)\\b`, "i");
/** The verb a move of the start needs: "fill rate two weeks later" is not one. */
const STARTS = /\b(?:start|starts|started|begin|begins|began|begun|happen|happens|happened|occur|occurs|occurred|hit|hits|strikes?|struck|c[ao]mes?|arrives?|arrived)\b[^.?!]{0,40}$/i;
const ENDS = /\b(?:end|ends|ended|recover|recovers|recovered|finish|finishes|finished|stops?|stopped)\b[^.?!]{0,40}$/i;

export interface Shift {
  /** Weeks added to the start (negative: earlier). */
  start: number;
  /** Weeks added to the duration. */
  duration: number;
  /** "2 weeks earlier", as the answer repeats it. */
  said: string;
}

/** The relative time in a message: `rest` is the message with those words
 * blanked (same length), so "two weeks earlier" is never read as a two-week
 * disruption; `shift` is null when they move no disruption. */
export function readShift(text: string, weeksOf: (n: number, unit: string) => number): { rest: string; shift: Shift | null } {
  const m = RELATIVE.exec(text);
  if (!m) return { rest: text, shift: null };
  const rest = text.slice(0, m.index) + " ".repeat(m[0].length) + text.slice(m.index + m[0].length);
  const word = m[1].toLowerCase();
  const n = /^\d/.test(word) ? Number(word) : T.numberWords[word] ?? 1;
  const w = weeksOf(n, m[2]);
  const how = m[3].toLowerCase();
  const said = `${w} ${w === 1 ? "week" : "weeks"} ${how}`;
  const before = text.slice(0, m.index);
  if (how === "longer" || how === "shorter") return { rest, shift: { start: 0, duration: how === "longer" ? w : -w, said } };
  const by = how === "later" ? w : -w;
  if (STARTS.test(before)) return { rest, shift: { start: by, duration: 0, said } };
  if (ENDS.test(before)) return { rest, shift: { start: 0, duration: by, said } };
  return { rest, shift: null };
}

type Obj = Record<string, unknown>;

export interface OriginalRun {
  id: string;
  scenarioId: string | null;
  policyVersionId: string | null;
  seed: number | null;
  /** The run's own disruptions, moved as asked. */
  schedule: Obj[];
  /** Its response and agent settings, moved the same way; {} when it had none. */
  overrides: Obj;
  /** The agents' warning of the disruption was moved with it. */
  noticeMoved: boolean;
  /** The disruption as that run had it, in weeks. */
  startWeek: number;
  durationWeeks: number;
}

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
/** Same content whatever the order of its keys. */
export function sameContent(a: unknown, b: unknown): boolean {
  const canon = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(canon) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
  return JSON.stringify(canon(a ?? {})) === JSON.stringify(canon(b ?? {}));
}

function hits(e: Obj, target: string, supplierIds: ReadonlySet<string>): boolean {
  const t = engineTargetOf(String(e.target ?? e.target_id ?? ""), supplierIds, RULE);
  return (t.kind === "plant" && target === "node:plant") || (t.kind === "supplier" && target === `supplier:${t.id}`);
}

const moved = (schedule: Obj[], target: string, supplierIds: ReadonlySet<string>, s: Shift): Obj[] =>
  schedule.map((e) => hits(e, target, supplierIds)
    ? { ...e, start_day: Number(e.start_day ?? 0) + s.start * 7, duration_days: Number(e.duration_days ?? 0) + s.duration * 7 }
    : e);

/** A warning the agents get about the disruption moves with its start, so
 * they have the same notice as before. */
function movedOverrides(overrides: Obj, supplier: string, s: Shift): Obj {
  const c = overrides.coordination;
  if (!s.start || !isObj(c) || !Array.isArray(c.risk_signals)) return overrides;
  const upstream = new Set((Array.isArray(c.exposure_map) ? c.exposure_map : []).filter(isObj)
    .filter((x) => String(x.supplier_id) === supplier).map((x) => String(x.upstream_id)));
  return {
    ...overrides,
    coordination: {
      ...c,
      risk_signals: c.risk_signals.map((x) =>
        isObj(x) && (String(x.target_id) === supplier || upstream.has(String(x.target_id))) && Number.isFinite(Number(x.sensed_week))
          ? { ...x, sensed_week: Math.max(1, Number(x.sensed_week) + s.start) }
          : x),
    },
  };
}

/** The newest finished run that disrupts `target`, moved. A run that is
 * itself the moved copy of an OLDER one is passed over: the question asked
 * again (as it is when its own run finishes) is about the same original. */
export async function originalRun(
  db: Db,
  projectId: string,
  target: string,
  supplierIds: ReadonlySet<string>,
  s: Shift,
  scheduleKey: (x: Obj[] | undefined, ids: ReadonlySet<string>) => string | null,
): Promise<OriginalRun | null> {
  let rows: Obj[] = [];
  const scenarios = new Map<string, Obj>();
  try {
    const { data } = await db.from("simulation_runs")
      .select("id,scenario_id,status,policy_version_id,seed,disruption_schedule,created_at")
      .eq("project_id", projectId).eq("status", "done").order("created_at", { ascending: false }).limit(40);
    rows = (data ?? []) as Obj[];
    const ids = [...new Set(rows.map((r) => String(r.scenario_id ?? "")).filter(Boolean))];
    if (ids.length > 0) {
      const { data: sc } = await db.from("scenarios").select("id,disruption_schedule,recovery_overrides").in("id", ids);
      for (const x of (sc ?? []) as Obj[]) scenarios.set(String(x.id), x);
    }
  } catch {
    return null;
  }
  const runs = rows.map((r) => {
    const sc = scenarios.get(String(r.scenario_id ?? ""));
    const own = Array.isArray(r.disruption_schedule) ? r.disruption_schedule : sc?.disruption_schedule;
    return {
      r,
      schedule: (Array.isArray(own) ? own : []) as Obj[],
      overrides: isObj(sc?.recovery_overrides) ? sc!.recovery_overrides as Obj : {},
    };
  }).filter((x) => x.schedule.some((e) => hits(e, target, supplierIds)));
  const supplier = target.replace(/^supplier:/, "");
  for (const [i, x] of runs.entries()) {
    const copy = runs.slice(i + 1).some((o) =>
      scheduleKey(moved(o.schedule, target, supplierIds, s), supplierIds) === scheduleKey(x.schedule, supplierIds) &&
      sameContent(movedOverrides(o.overrides, supplier, s), x.overrides));
    if (copy) continue;
    const e = x.schedule.find((y) => hits(y, target, supplierIds))!;
    const overrides = movedOverrides(x.overrides, supplier, s);
    return {
      id: String(x.r.id),
      scenarioId: x.r.scenario_id ? String(x.r.scenario_id) : null,
      policyVersionId: x.r.policy_version_id ? String(x.r.policy_version_id) : null,
      seed: x.r.seed === null || x.r.seed === undefined ? null : Number(x.r.seed),
      schedule: moved(x.schedule, target, supplierIds, s),
      overrides,
      noticeMoved: !sameContent(overrides, x.overrides),
      startWeek: Math.round(Number(e.start_day ?? 0) / 7),
      durationWeeks: Math.round(Number(e.duration_days ?? 0) / 7),
    };
  }
  return null;
}
