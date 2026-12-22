// The coordinating agents' scenario settings (P-X.2, G23 / WP X2.3).
//
// The scenario stores them under `recovery_overrides.coordination` — a key of
// its own, beside `response`, so switching the agents on never replaces the
// policy version's recovery family (`sim_worker/local.py` merges keys
// wholesale). `scsim/scsim/io/project_map.py::_map_coordination` is the one
// reader: it validates every setting alone against the plugin's model, drops a
// refused one with a warning, and reads each risk signal in weeks OR days (the
// event rule). This module writes only what that reader reads.
//
// DEFAULTS, RANGES AND ENUMS ARE NOT AUTHORED HERE. They come from the engine's
// registry export (`registry.generated.json`, the single source for policy
// schemas — blueprint §6.2). What is authored here is display copy: a label and a
// hint per setting, and the grouping. `coordination.test.ts` fails when the
// plugin gains a setting this list does not label, so a new engine setting
// cannot silently go missing from the panel.

import registry from "@/lib/policies/registry.generated.json";
import { paramDefault, paramEnum, paramProp, paramRange } from "@/lib/policies/registryAccess";
import {
  normalizeEntityName,
  tallyEvidence,
  type EvidenceRow,
} from "../../../supabase/functions/_shared/networkEvidence";

export const COORDINATION_POLICY = "coordinated_planning";

/** Inputs the mapper reads as lists, not as settings (`_COORD_INPUT_KEYS`). */
export const COORDINATION_INPUT_KEYS = [
  "risk_signals",
  "exposure_map",
  "key_customers",
  "demand_signals",
  "nexus_scores",
] as const;
/** Keys that are about the entry, not the plugin (`_COORD_META_KEYS`). */
export const COORDINATION_META_KEYS = ["enabled", "provenance"] as const;
/** The study harness's world assumptions (`_COORD_WORLD_KEYS`): the mapper
 *  REFUSES them from a project, so the panel never offers them. A project's
 *  suppliers are real; how biased their promises are is not a setting. */
export const COORDINATION_WORLD_KEYS = [
  "supplier_eta_bias_mean",
  "supplier_eta_bias_sd",
  "supplier_eta_noise_sd",
  "competing_buyers",
  "customer_pushout_flex_mean",
  "customer_pullin_flex_mean",
  "customer_flex_sd",
] as const;

/** The `cp_*` counters P-X.2's `kpi_contribution` emits (labels in kpiDisplay). */
export const COORDINATION_KPI_KEYS = [
  "cp_plans",
  "cp_messages",
  "cp_alerts_raised",
  "cp_alt_confirmed",
  "cp_alt_refused",
  "cp_buffer_confirmed",
  "cp_withdrawn",
  "cp_expedited",
  "cp_actions_rejected",
  "cp_kit_repairs",
  "cp_eta_abs_error_weeks",
  "cp_signals_shifted",
  // Roster v2 — the control tower (multi-agent-coordination.md §11).
  "cp_pushed_out",
  "cp_pulled_in",
  "cp_confirmed",
  "cp_overtime",
  "cp_reserved_used",
  "cp_key_fill_rate",
  "cp_prep_spend_estimate",
  "cp_prep_actions",
  "cp_rehearsals",
  "cp_rehearsal_switches",
] as const;

export type SignalStatus = "verified" | "corroborated" | "provisional";
export type EdgeConfidence = "verified" | "provisional";

/** A risk signal as stored. The Sentinel writes the DAY form (`sensed_day`,
 *  `duration_days`, `onset_delay_days`, `target`); this panel writes the WEEK
 *  form. The mapper reads either — weeks first, else days / 7. */
export interface CoordinationSignal {
  target_id?: string;
  target?: string;
  sensed_week?: number;
  sensed_day?: number;
  duration_weeks?: number;
  duration_days?: number;
  onset_delay_weeks?: number;
  onset_delay_days?: number;
  status?: SignalStatus;
  ttl_weeks?: number | null;
  event_type?: string;
  provenance?: Record<string, unknown>;
}

export interface CoordinationEdge {
  upstream_id: string;
  supplier_id: string;
  confidence?: EdgeConfidence;
  provenance?: Record<string, unknown>;
}

export interface CoordinationConfig {
  enabled: boolean;
  risk_signals?: CoordinationSignal[];
  exposure_map?: CoordinationEdge[];
  provenance?: Record<string, unknown>;
  [setting: string]: unknown;
}

// ── settings ────────────────────────────────────────────────────────────────

export type SettingGroup = "planning" | "capabilities" | "tower" | "limits";

export interface CoordinationSettingDef {
  key: string;
  label: string;
  hint: string;
  group: SettingGroup;
}

/** Display copy only. Order is the panel's order. */
export const COORDINATION_SETTINGS: CoordinationSettingDef[] = [
  { key: "mode", group: "planning", label: "Planning mode",
    hint: "mas: the agents negotiate (Contract Net with the suppliers, budget review by finance). central: one planner with the same information decides alone — the reference arm." },
  { key: "cycle_weeks", group: "planning", label: "Planning cycle",
    hint: "How often the orchestrator re-plans." },
  { key: "plan_latency_weeks", group: "planning", label: "Plan latency",
    hint: "Weeks between deciding a plan and its orders taking effect." },
  { key: "first_plan_week", group: "planning", label: "First plan week",
    hint: "No plan before this week (absolute, like an event's week)." },
  { key: "alert_threshold", group: "planning", label: "Alert threshold",
    hint: "The weighted probability a risk signal must reach before the agents act on it." },
  { key: "negotiation", group: "capabilities", label: "Negotiate spare capacity",
    hint: "Ask alternative suppliers for capacity by sealed bid, competing with rival buyers." },
  { key: "eta_calibration", group: "capabilities", label: "Calibrate supplier promises",
    hint: "Learn how far each supplier's recovery estimates run late and correct for it." },
  { key: "risk_sensing", group: "capabilities", label: "Act on risk signals",
    hint: "Buffer before a sensed disruption reaches a supplier (Sentinel signals, Cartographer map)." },
  { key: "kit_allocation", group: "capabilities", label: "Kit-aware allocation",
    hint: "Do not buy a material whose product is blocked anyway by another missing part." },
  { key: "expediting", group: "capabilities", label: "Expedite",
    hint: "Pay a premium to shorten a lead time when the gap is worth it." },
  { key: "reschedule_open_orders", group: "capabilities", label: "Reschedule open orders",
    hint: "Withdraw orders a confirmed alternative has made redundant." },
  { key: "safety_weeks", group: "limits", label: "Safety cover",
    hint: "Weeks of demand the agents add on top of the outage they expect." },
  { key: "weekly_budget", group: "limits", label: "Weekly budget",
    hint: "Finance refuses actions beyond this spend per week. Blank = no cap." },
  { key: "max_bid_pct", group: "limits", label: "Highest bid",
    hint: "The most the agents bid above a material's cost for spare capacity." },
  { key: "max_rounds", group: "limits", label: "Negotiation rounds",
    hint: "Rounds of bidding before an unfilled request is given up." },
  { key: "expedite_premium_pct", group: "limits", label: "Expedite premium",
    hint: "What an expedited order costs above the material's cost." },
  { key: "expedite_lead_time_weeks", group: "limits", label: "Expedited lead time",
    hint: "Lead time of an expedited order." },
  { key: "eta_prior_inflation", group: "limits", label: "Distrust of a new supplier's promise",
    hint: "How much a supplier's first recovery estimate is stretched before any is scored." },
  // ── the control tower (roster v2, §11): every lever is off unless set ──
  { key: "managers", group: "tower", label: "Department managers",
    hint: "Name the agents after the departments that own each decision: procurement, production, logistics, sales and a network analyst. Changes no number on its own." },
  { key: "prep_ranking", group: "tower", label: "Prepare: what to protect first",
    hint: "Before any disruption, fund buffers and reserved capacity in this order. nexus: what the nexus battery says the company cannot lose. volume: the largest spend first." },
  { key: "prep_budget", group: "tower", label: "Prepare: budget",
    hint: "Total the preparedness plan may commit over the rest of the horizon. 0 = no preparation." },
  { key: "prep_week", group: "tower", label: "Prepare: week",
    hint: "Week the plan is made. Blank = the first measured week." },
  { key: "prep_buffer_weeks", group: "tower", label: "Prepare: buffer cover",
    hint: "Weeks of a material's demand held as a preparedness buffer." },
  { key: "prep_reserve_share", group: "tower", label: "Prepare: reserved share",
    hint: "Share of a material's weekly need reserved at its alternative supplier, served before any rival buyer." },
  { key: "reserve_fee_pct", group: "tower", label: "Prepare: reservation fee",
    hint: "Weekly fee for reserved capacity, as a share of the material's cost." },
  { key: "overtime", group: "tower", label: "Overtime",
    hint: "Production may run above capacity where the extra output pays its premium. Defers to short-term capacity (P-P.5) when that policy is on." },
  { key: "overtime_factor", group: "tower", label: "Overtime ceiling",
    hint: "Capacity with overtime, as a multiple of normal capacity." },
  { key: "overtime_premium_pct", group: "tower", label: "Overtime premium",
    hint: "What an overtime unit costs above normal, as a share of its price." },
  { key: "pushout", group: "tower", label: "Push orders out",
    hint: "Sales asks customers to take part of an order later when supply is short. Key accounts are asked last; a discount is paid only where the margin covers it." },
  { key: "pushout_weeks", group: "tower", label: "Push-out by",
    hint: "How many weeks later a pushed-out order is delivered." },
  { key: "pushout_discount_pct", group: "tower", label: "Push-out discount",
    hint: "Discount offered on a pushed-out unit." },
  { key: "pullin", group: "tower", label: "Pull orders in",
    hint: "When a surge is expected beyond capacity, sales asks customers to take part of a later order now, while there is spare output." },
  { key: "pullin_weeks", group: "tower", label: "Pull-in from",
    hint: "How many weeks ahead an order may be pulled in from." },
  { key: "pullin_discount_pct", group: "tower", label: "Pull-in discount",
    hint: "Discount offered on a pulled-in unit." },
  { key: "early_confirmation", group: "tower", label: "Confirm key orders early",
    hint: "Key accounts confirm their orders within a horizon, so the plan uses their real orders instead of the forecast, for a fee." },
  { key: "confirmation_horizon_weeks", group: "tower", label: "Confirmation horizon",
    hint: "How many weeks ahead a key account confirms." },
  { key: "confirmation_fee_pct", group: "tower", label: "Confirmation fee",
    hint: "Fee for a confirmed unit, as a share of its price." },
  { key: "rehearsal", group: "tower", label: "Rehearse each plan",
    hint: "Before committing, run each candidate plan through the simulator on what the firm believes (never the real future) and commit the best." },
  { key: "rehearsal_horizon_weeks", group: "tower", label: "Rehearsal horizon",
    hint: "The shortest look-ahead of a rehearsal; it stretches to cover a believed disruption and its recovery." },
];

export type SettingKind = "enum" | "integer" | "number" | "boolean" | "nullable_number";

export interface ResolvedSetting extends CoordinationSettingDef {
  kind: SettingKind;
  unit: string;
  default: unknown;
  min?: number;
  max?: number;
  options?: string[];
}

interface SchemaLike {
  type?: string;
  unit?: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  enum?: string[];
  anyOf?: Array<{ type?: string; minimum?: number; maximum?: number }>;
}

/** One setting with its engine facts read from the registry. */
export function resolveSetting(def: CoordinationSettingDef): ResolvedSetting {
  const prop = (paramProp(COORDINATION_POLICY, def.key) ?? {}) as SchemaLike;
  const range = paramRange(COORDINATION_POLICY, def.key) ?? {};
  const options = paramEnum(COORDINATION_POLICY, def.key);
  let kind: SettingKind;
  let min = range.min;
  let max = range.max;
  if (options) kind = "enum";
  else if (prop.type === "boolean") kind = "boolean";
  else if (prop.type === "integer") kind = "integer";
  else if (prop.type === "number") kind = "number";
  else {
    // `Optional[float]` exports as anyOf [number, null].
    const num = prop.anyOf?.find((a) => a.type === "number" || a.type === "integer");
    kind = "nullable_number";
    min = num?.minimum;
    max = num?.maximum;
  }
  return {
    ...def,
    kind,
    unit: prop.unit ?? "",
    default: paramDefault(COORDINATION_POLICY, def.key),
    min,
    max,
    options,
  };
}

export const RESOLVED_SETTINGS: ResolvedSetting[] = COORDINATION_SETTINGS.map(resolveSetting);

/** The value the run uses: the stored one, else the engine's default. */
export function settingValue(cfg: CoordinationConfig, s: ResolvedSetting): unknown {
  return Object.prototype.hasOwnProperty.call(cfg, s.key) ? cfg[s.key] : s.default;
}

/** Why the mapper would refuse this value (and use the default instead), or null. */
export function settingProblem(s: ResolvedSetting, value: unknown): string | null {
  if (s.kind === "nullable_number" && (value === null || value === undefined)) return null;
  if (s.kind === "boolean") return typeof value === "boolean" ? null : "must be on or off";
  if (s.kind === "enum") {
    return s.options?.includes(String(value)) ? null : `must be one of ${s.options?.join(", ")}`;
  }
  const n = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n)) return "must be a number";
  if (s.kind === "integer" && !Number.isInteger(n)) return "must be a whole number";
  if (s.min != null && n < s.min) return `must be at least ${s.min}`;
  if (s.max != null && n > s.max) return `must be at most ${s.max}`;
  return null;
}

/** Store a setting. Setting it back to the engine's default REMOVES the key, so
 *  a scenario carries only what it changed and a later default still reaches it. */
export function withSetting(
  cfg: CoordinationConfig, s: ResolvedSetting, value: unknown,
): CoordinationConfig {
  const next: CoordinationConfig = { ...cfg };
  if (value === s.default || (value === undefined && s.kind !== "nullable_number")) {
    delete next[s.key];
  } else {
    next[s.key] = value;
  }
  return next;
}

// ── the stored entry ────────────────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** The coordination entry from a merged recovery config, or an empty, off one. */
export function readCoordination(raw: unknown): CoordinationConfig {
  if (!isRecord(raw)) return { enabled: false };
  return {
    ...raw,
    enabled: raw.enabled === true,
    risk_signals: Array.isArray(raw.risk_signals) ? (raw.risk_signals as CoordinationSignal[]) : [],
    exposure_map: Array.isArray(raw.exposure_map) ? (raw.exposure_map as CoordinationEdge[]) : [],
  };
}

/** The settings the scenario changes from the engine's defaults. */
export function changedSettings(cfg: CoordinationConfig): string[] {
  return RESOLVED_SETTINGS.filter((s) => Object.prototype.hasOwnProperty.call(cfg, s.key))
    .map((s) => s.key);
}

// ── risk signals ────────────────────────────────────────────────────────────

const SIGNAL_SCHEMA = (registry as unknown as {
  policies: Array<{ id: string; params_schema: { $defs: Record<string, { properties: Record<string, SchemaLike> }> } }>;
}).policies.find((p) => p.id === COORDINATION_POLICY)?.params_schema.$defs ?? {};

const defDefault = (def: string, field: string): unknown => SIGNAL_SCHEMA[def]?.properties?.[field]?.default;

/** The signal model's own defaults (registry `$defs.RiskSignal`). */
export const SIGNAL_DEFAULTS = {
  duration_weeks: Number(defDefault("RiskSignal", "duration_estimate_weeks") ?? 8),
  onset_delay_weeks: Number(defDefault("RiskSignal", "onset_delay_weeks") ?? 0),
  status: (defDefault("RiskSignal", "status") ?? "verified") as SignalStatus,
  event_type: String(defDefault("RiskSignal", "event_type") ?? "outage"),
};
export const SIGNAL_STATUSES = (SIGNAL_SCHEMA.RiskSignal?.properties?.status?.enum ??
  ["verified", "corroborated", "provisional"]) as SignalStatus[];
export const EDGE_CONFIDENCES = (SIGNAL_SCHEMA.ExposureEdge?.properties?.confidence?.enum ??
  ["verified", "provisional"]) as EdgeConfidence[];

const filled = (v: unknown): boolean => v !== undefined && v !== null && v !== "";

/** `_weeks_from`: the week field as given, else the day field / 7. */
function weeksFrom(
  entry: CoordinationSignal, weeks: keyof CoordinationSignal, days: keyof CoordinationSignal,
): number | null {
  if (filled(entry[weeks])) return Number(entry[weeks]);
  if (filled(entry[days])) return Number(entry[days]) / 7;
  return null;
}

/** `_strip_kind`: "supplier:S1" → "S1". */
export function stripKind(raw: unknown): string {
  const s = String(raw ?? "").trim();
  const i = s.lastIndexOf(":");
  return i >= 0 ? s.slice(i + 1) : s;
}

export interface SignalView {
  target: string;
  sensedWeek: number;
  durationWeeks: number;
  onsetDelayWeeks: number;
  status: SignalStatus;
  eventType: string;
  /** Where it came from, e.g. "disruption-sentinel" — null when typed here. */
  source: string | null;
}

/** A stored signal read the way the mapper reads it. */
export function signalView(entry: CoordinationSignal, fallbackSource: string | null = null): SignalView {
  const prov = isRecord(entry.provenance) ? entry.provenance : null;
  const fromSentinel = prov && Array.isArray(prov.evidence_ids);
  return {
    target: stripKind(entry.target_id ?? entry.target),
    sensedWeek: weeksFrom(entry, "sensed_week", "sensed_day") ?? 0,
    durationWeeks: weeksFrom(entry, "duration_weeks", "duration_days") ?? SIGNAL_DEFAULTS.duration_weeks,
    onsetDelayWeeks: weeksFrom(entry, "onset_delay_weeks", "onset_delay_days") ?? SIGNAL_DEFAULTS.onset_delay_weeks,
    status: (entry.status ?? SIGNAL_DEFAULTS.status) as SignalStatus,
    eventType: entry.event_type ?? SIGNAL_DEFAULTS.event_type,
    source: typeof prov?.source === "string" ? prov.source : fromSentinel ? "disruption-sentinel" : fallbackSource,
  };
}

/** Write an edit back in the WEEK form, dropping the day keys it replaces so
 *  the two can never disagree. Provenance is kept: an edited Sentinel signal is
 *  still the Sentinel's evidence, now with a human's numbers. */
export function editSignal(entry: CoordinationSignal, patch: Partial<SignalView>): CoordinationSignal {
  const v = { ...signalView(entry), ...patch };
  const out: CoordinationSignal = {
    target_id: v.target,
    sensed_week: Math.max(0, Math.round(v.sensedWeek)),
    duration_weeks: v.durationWeeks,
    onset_delay_weeks: v.onsetDelayWeeks,
    status: v.status,
    event_type: v.eventType,
  };
  if (filled(entry.ttl_weeks)) out.ttl_weeks = entry.ttl_weeks;
  if (entry.provenance) {
    out.provenance = Object.keys(patch).length
      ? { ...entry.provenance, edited: true }
      : entry.provenance;
  }
  return out;
}

export function newSignal(target: string, sensedWeek: number): CoordinationSignal {
  return {
    target_id: target,
    sensed_week: Math.max(0, Math.round(sensedWeek)),
    duration_weeks: SIGNAL_DEFAULTS.duration_weeks,
    onset_delay_weeks: SIGNAL_DEFAULTS.onset_delay_weeks,
    status: SIGNAL_DEFAULTS.status,
    event_type: SIGNAL_DEFAULTS.event_type,
  };
}

/** What the run will do with this signal that the user should know first. */
export function signalNotes(
  v: SignalView, supplierIds: readonly string[], edges: readonly CoordinationEdge[],
  warmupWeek: number | null,
): string[] {
  const notes: string[] = [];
  const mapped = edges.some((e) => e.upstream_id === v.target);
  if (!v.target) notes.push("names no target — the mapper skips it");
  else if (!supplierIds.includes(v.target) && !mapped) {
    notes.push("names neither a project supplier nor a mapped upstream firm, so it can raise no alert");
  }
  if (!(v.durationWeeks > 0)) notes.push("needs a duration above zero — the mapper skips it");
  if (warmupWeek != null && v.sensedWeek < warmupWeek) {
    notes.push(`sensed before the warm-up ends, so it is moved to week ${warmupWeek} (counted in “signals moved”)`);
  }
  return notes;
}

// ── exposure map ────────────────────────────────────────────────────────────

/** Why the mapper would skip this edge, or null. */
export function edgeProblem(e: CoordinationEdge, supplierIds: readonly string[]): string | null {
  if (!String(e.upstream_id ?? "").trim()) return "names no upstream firm — skipped";
  if (!supplierIds.includes(stripKind(e.supplier_id))) {
    return `${e.supplier_id} is not a supplier of this project — skipped`;
  }
  return null;
}

const edgeKey = (e: CoordinationEdge) => `${e.upstream_id.trim()}|${stripKind(e.supplier_id)}`;

export interface SupplierRow {
  supplier_id: string;
  name?: string | null;
}

export interface CartographerImport {
  edges: CoordinationEdge[];
  /** SuppliesTo triples whose customer is not one of this project's suppliers. */
  unresolved: number;
  /** Triples of another relation (Produces, LocatedIn, OwnedBy): not edges. */
  otherRelations: number;
}

/**
 * The Network Cartographer's evidence (B8, `external_evidence`) as exposure
 * edges: every SuppliesTo triple whose OBJECT is a project supplier, by id or
 * normalized name — the same identity rule the Sentinel's `matchExposure` uses,
 * so a firm the alert would call deep-tier is the firm the map here names.
 * Confidence is the Q27 tally: verified stays verified, corroborated and
 * provisional are provisional (the model has two grades). `upstream_id` is the
 * subject's name, as the Sentinel writes it, so a Sentinel signal on that firm
 * resolves through this edge.
 */
export function cartographerEdges(rows: EvidenceRow[], suppliers: SupplierRow[]): CartographerImport {
  const byKey = new Map<string, string>();
  for (const s of suppliers) {
    const id = String(s.supplier_id ?? "").trim();
    if (!id) continue;
    byKey.set(normalizeEntityName(id), id);
    byKey.set(id.toUpperCase(), id);
    const name = normalizeEntityName(String(s.name ?? ""));
    if (name) byKey.set(name, id);
  }
  const edges: CoordinationEdge[] = [];
  const seen = new Set<string>();
  let unresolved = 0;
  let otherRelations = 0;
  for (const t of tallyEvidence(rows)) {
    if (t.relation !== "SuppliesTo") {
      otherRelations += 1;
      continue;
    }
    const supplier = byKey.get(normalizeEntityName(t.object)) ?? byKey.get(t.object.trim().toUpperCase());
    if (!supplier) {
      unresolved += 1;
      continue;
    }
    const upstream = t.subject.trim();
    if (normalizeEntityName(upstream) === normalizeEntityName(supplier)) continue;
    const edge: CoordinationEdge = {
      upstream_id: upstream,
      supplier_id: supplier,
      confidence: t.status === "verified" ? "verified" : "provisional",
      provenance: {
        source: "network-cartographer",
        map_status: t.status,
        evidence_ids: [...t.evidenceIds],
        sources: t.sourceIds.length,
      },
    };
    const k = edgeKey(edge);
    if (seen.has(k)) continue;
    seen.add(k);
    edges.push(edge);
  }
  return { edges, unresolved, otherRelations };
}

/** Add the edges not already on the scenario. An edge the user kept keeps its
 *  own confidence — an import never overwrites a human's grade. */
export function mergeEdges(
  current: readonly CoordinationEdge[], imported: readonly CoordinationEdge[],
): { next: CoordinationEdge[]; added: number } {
  const have = new Set(current.map(edgeKey));
  const add = imported.filter((e) => !have.has(edgeKey(e)));
  return { next: [...current, ...add], added: add.length };
}

// ── interplay with the other recovery responses ─────────────────────────────

/** The mapper does not add P-S.1 beside the agents (the same orders would be
 *  rerouted twice), so a scenario with both says so where the switch is. */
export function backupSupplierSuppressed(cfg: CoordinationConfig, responses: readonly string[]): boolean {
  return cfg.enabled && responses.includes("dual_source_activate");
}

/** The first absolute week the run measures, when the scenario FIXES it. Only a
 *  manual warm-up is known before the run (`project_map.py`: round(days / 7),
 *  clamped to half the horizon); an automatic one is detected from the run, so
 *  this returns null and the panel says the move happens without naming a week.
 *  The engine moves an event or a signal sensed before it to this week. */
export function warmupWeek(
  warmup: { days?: number | null; mode?: string | null; horizonDays?: number | null } | null | undefined,
): number | null {
  if (!warmup || String(warmup.mode ?? "").toLowerCase() !== "manual") return null;
  const days = Number(warmup.days);
  if (!Number.isFinite(days) || days <= 0) return null;
  const weeks = Math.round(days / 7);
  const horizon = Number(warmup.horizonDays);
  return Number.isFinite(horizon) && horizon > 0 ? Math.min(weeks, Math.floor(Math.round(horizon / 7) / 2)) : weeks;
}

// ── roster v2: the control tower (multi-agent-coordination.md §11) ─────────────

/** A customer's forecast of a change in its orders, as P-X.2's `DemandSignal`
 *  reads it: information only — the change itself is the scenario's demand shock. */
export interface CoordinationDemandSignal {
  product_id: string;
  customer_id?: string | null;
  sensed_week: number;
  start_week: number;
  duration_weeks: number;
  factor_estimate: number;
  status?: SignalStatus;
}

/** The levers "full control tower" switches on. Budgets stay the user's: a
 *  preparedness plan needs a number nobody should be handed by default. */
export const CONTROL_TOWER_PRESET: Readonly<Record<string, unknown>> = {
  managers: true,
  prep_ranking: "nexus",
  overtime: true,
  pushout: true,
  pullin: true,
  early_confirmation: true,
  rehearsal: true,
};

/** `cfg` with every preset lever set, through `withSetting` so a value equal to
 *  the engine's default is not stored. */
export function withControlTower(cfg: CoordinationConfig): CoordinationConfig {
  let next = cfg;
  for (const [key, v] of Object.entries(CONTROL_TOWER_PRESET)) {
    const s = RESOLVED_SETTINGS.find((x) => x.key === key);
    if (s) next = withSetting(next, s, v);
  }
  return next;
}

/** True when every preset lever is on. */
export function controlTowerOn(cfg: CoordinationConfig): boolean {
  return Object.entries(CONTROL_TOWER_PRESET).every(([key, v]) => {
    const s = RESOLVED_SETTINGS.find((x) => x.key === key);
    return !!s && settingValue(cfg, s) === v;
  });
}

/** The stored nexus battery, as far as this module reads it. */
export interface NexusBattery {
  run_id: string | null;
  finished_at?: string | null;
  data_is_current?: boolean;
  materials?: { id: string; average_eur: number }[];
  suppliers?: { id: string; average_eur: number }[];
}

/** Act 1's input: the battery's Average (€ lost per outage) for every material
 *  and supplier it disrupted, keyed by id — what P-X.2's `nexus_scores` reads.
 *  Nothing is computed here: the scores are the battery's own. */
export function nexusScoresFromBattery(b: NexusBattery): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of [...(b.materials ?? []), ...(b.suppliers ?? [])]) {
    if (r && r.id && Number.isFinite(r.average_eur)) out[r.id] = Math.max(0, r.average_eur);
  }
  return out;
}

/** The scores in rank order, highest first. */
export function rankedScores(scores: Record<string, number> | undefined): [string, number][] {
  return Object.entries(scores ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** `cfg` with the battery's scores and where they came from (in the entry's
 *  `provenance`, which the mapper skips, so the engine never reads it). */
export function withNexusScores(cfg: CoordinationConfig, b: NexusBattery): CoordinationConfig {
  const scores = nexusScoresFromBattery(b);
  const prov = isRecord(cfg.provenance) ? cfg.provenance : {};
  return {
    ...cfg,
    nexus_scores: scores,
    provenance: {
      ...prov,
      nexus: {
        source: "nexus stress battery",
        run_id: b.run_id,
        finished_at: b.finished_at ?? null,
        data_is_current: b.data_is_current ?? null,
      },
    },
  };
}

/** A demand signal for a scenario demand change, heard `leadWeeks` before it
 *  starts with the true factor as its estimate — the demo's "the customer told
 *  us"; edit the estimate or the week to tell a less perfect story. */
export function demandSignalFromShock(
  shock: { product_id: string; customer_id?: string | null; start_week: number; duration_weeks: number; factor: number },
  leadWeeks = 8,
): CoordinationDemandSignal {
  return {
    product_id: shock.product_id,
    customer_id: shock.customer_id ?? null,
    sensed_week: Math.max(0, shock.start_week - leadWeeks),
    start_week: shock.start_week,
    duration_weeks: shock.duration_weeks,
    factor_estimate: shock.factor,
    status: "verified",
  };
}

/** Why the mapper would skip this demand signal, or null. */
export function demandSignalProblem(
  s: CoordinationDemandSignal,
  rows: { products: string[]; byProduct: Record<string, string[]> },
): string | null {
  if (!rows.products.includes(s.product_id)) return `no product named ${s.product_id} in this project — skipped`;
  if (s.customer_id && !(rows.byProduct[s.product_id] ?? []).includes(s.customer_id)) {
    return `${s.customer_id} does not buy ${s.product_id} — skipped`;
  }
  if (s.sensed_week > s.start_week) return "sensed after the change starts — it warns of nothing";
  return null;
}

/** What the control tower's settings leave undone, said before the run. */
export function towerNotes(
  cfg: CoordinationConfig,
  shocks: ReadonlyArray<{ product_id: string }>,
): string[] {
  const notes: string[] = [];
  const val = (k: string) => {
    const s = RESOLVED_SETTINGS.find((x) => x.key === k);
    return s ? settingValue(cfg, s) : undefined;
  };
  const ranking = val("prep_ranking");
  const scores = isRecord(cfg.nexus_scores) ? Object.keys(cfg.nexus_scores).length : 0;
  if (ranking !== "none" && !(Number(val("prep_budget")) > 0)) {
    notes.push("Preparedness ranks what to protect but has no budget, so nothing is funded.");
  }
  if (ranking === "nexus" && Number(val("prep_budget")) > 0 && scores === 0) {
    notes.push("Preparedness ranks by nexus but holds no ranking: import the critical-node ranking, or nothing is funded.");
  }
  const keys = Array.isArray(cfg.key_customers) ? cfg.key_customers.length : 0;
  if (val("early_confirmation") === true && keys === 0) {
    notes.push("Early confirmation needs a key account: with none, no order is confirmed.");
  }
  const signals = Array.isArray(cfg.demand_signals) ? cfg.demand_signals.length : 0;
  if (shocks.length > 0 && signals === 0) {
    notes.push("The scenario changes demand but the agents hold no demand signal, so they learn of it only when the orders arrive.");
  }
  return notes;
}

// ── the comparison ladder (multi-agent-coordination.md §11.6, in the Lab) ──────

/** Each act's settings, in ladder order: the first key of each is the switch the
 *  step turns on, the rest are its tuning, carried from the scenario as set. */
const LADDER_STAGES: { suffix: string; keys: string[]; on: Record<string, unknown> }[] = [
  { suffix: "+ prepare", keys: ["managers", "prep_ranking", "prep_budget", "prep_week", "prep_buffer_weeks",
    "prep_reserve_share", "reserve_fee_pct"], on: { managers: true } },
  { suffix: "+ internal levers", keys: ["overtime", "overtime_factor", "overtime_premium_pct"], on: { overtime: true } },
  { suffix: "+ customer levers", keys: ["pushout", "pushout_weeks", "pushout_discount_pct", "pullin", "pullin_weeks",
    "pullin_discount_pct", "early_confirmation", "confirmation_horizon_weeks", "confirmation_fee_pct"],
    on: { pushout: true, pullin: true, early_confirmation: true } },
  { suffix: "control tower", keys: ["rehearsal", "rehearsal_horizon_weeks"], on: { rehearsal: true } },
];

export interface LadderArm {
  suffix: string;
  coordination: CoordinationConfig;
}

/**
 * The study's ladder over THIS scenario: the same world (events, demand changes,
 * signals, map, key accounts, ranking) and one more act per step, so comparing
 * the arms gives each act's value on the user's own network. Every tower lever
 * absent from the scenario takes the engine's default except the step's switch.
 */
export function ladderArms(cfg: CoordinationConfig): LadderArm[] {
  const towerKeys = new Set(LADDER_STAGES.flatMap((s) => s.keys));
  const base: CoordinationConfig = { ...cfg, enabled: true };
  for (const k of towerKeys) delete base[k];
  const set = (c: CoordinationConfig, key: string, v: unknown) => {
    const s = RESOLVED_SETTINGS.find((x) => x.key === key);
    return s ? withSetting(c, s, v) : c;
  };
  const arms: LadderArm[] = [
    { suffix: "no agents", coordination: { ...cfg, enabled: false } },
    {
      suffix: "central planner",
      coordination: ["negotiation", "eta_calibration", "risk_sensing"].reduce(
        (c, k) => set(c, k, false), set({ ...base }, "mode", "central")),
    },
    { suffix: "agents", coordination: set({ ...base }, "mode", "mas") },
  ];
  let cur = arms[2].coordination;
  for (const stage of LADDER_STAGES) {
    let next: CoordinationConfig = { ...cur };
    for (const k of stage.keys) if (Object.prototype.hasOwnProperty.call(cfg, k)) next[k] = cfg[k];
    for (const [k, v] of Object.entries(stage.on)) next = set(next, k, v);
    if (stage.suffix === "+ prepare") {
      const s = RESOLVED_SETTINGS.find((x) => x.key === "prep_ranking");
      if (s && settingValue(next, s) === "none") next = set(next, "prep_ranking", "nexus");
    }
    arms.push({ suffix: stage.suffix, coordination: next });
    cur = next;
  }
  return arms;
}
