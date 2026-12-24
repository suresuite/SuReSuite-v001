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

import { formatMoney } from "@/lib/sim/money";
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
  /** Shown only while this lever is on: a detail of it, not a choice of its own. */
  needs?: string;
}

/** Display copy only. Order is the panel's order. */
export const COORDINATION_SETTINGS: CoordinationSettingDef[] = [
  { key: "mode", group: "planning", label: "Who plans",
    hint: "Agents negotiate with suppliers and finance, or one central planner decides alone." },
  { key: "cycle_weeks", group: "planning", label: "Plan every",
    hint: "How often a new plan is made." },
  { key: "plan_latency_weeks", group: "planning", label: "Delay before a plan takes effect",
    hint: "Weeks between deciding and the orders going out." },
  { key: "first_plan_week", group: "planning", label: "First plan in week",
    hint: "No plan is made before this week." },
  { key: "alert_threshold", group: "planning", label: "Act on a risk when it is at least",
    hint: "How likely a risk must be (0 to 1) before the agents react." },
  { key: "negotiation", group: "capabilities", label: "Ask other suppliers for capacity",
    hint: "Bid for spare capacity at backup suppliers, against other buyers." },
  { key: "eta_calibration", group: "capabilities", label: "Check supplier promises",
    hint: "Learn which suppliers recover later than they say, and plan for it." },
  { key: "risk_sensing", group: "capabilities", label: "React to risk warnings",
    hint: "Stock up before a warned disruption reaches a supplier." },
  { key: "kit_allocation", group: "capabilities", label: "Don't buy parts that can't be used",
    hint: "Skip a part when its product is stuck waiting for a different part anyway." },
  { key: "expediting", group: "capabilities", label: "Expedite shipments",
    hint: "Pay extra for faster delivery when it saves more than it costs." },
  { key: "reschedule_open_orders", group: "capabilities", label: "Cancel orders no longer needed",
    hint: "Cancel orders at a supplier that is down once a backup has confirmed." },
  { key: "safety_weeks", group: "limits", label: "Extra safety cover",
    hint: "Weeks of demand added on top of the expected outage." },
  { key: "weekly_budget", group: "limits", label: "Weekly spending limit",
    hint: "Finance says no to anything beyond this. Leave blank for no limit." },
  { key: "max_bid_pct", group: "limits", label: "Highest price for spare capacity",
    hint: "Most the agents will pay above the normal cost of a part." },
  { key: "max_rounds", group: "limits", label: "Bidding rounds",
    hint: "Rounds of bidding before a request is given up." },
  { key: "expedite_premium_pct", group: "limits", label: "Expediting surcharge",
    hint: "Extra cost of an expedited order, above the part's cost." },
  { key: "expedite_lead_time_weeks", group: "limits", label: "Expedited delivery time",
    hint: "How many weeks an expedited order takes." },
  { key: "eta_prior_inflation", group: "limits", label: "Doubt about a new supplier's promise",
    hint: "How much a first recovery estimate is stretched before the supplier has a track record." },
  // ── the control tower (roster v2, §11): every lever is off unless set ──
  { key: "managers", group: "tower", label: "Department managers",
    hint: "Procurement, production, logistics and sales each own their decisions. Needed for preparation." },
  { key: "prep_ranking", group: "tower", label: "Prepare in advance",
    hint: "Before any disruption, buy safety stock and book spare capacity for the most important items first." },
  { key: "prep_budget", group: "tower", label: "Resilience budget", needs: "prep_ranking",
    hint: "Total that may be spent on preparation. 0 means nothing is bought." },
  { key: "prep_week", group: "tower", label: "Prepare in week", needs: "prep_ranking",
    hint: "Leave blank to prepare when the measured period starts." },
  { key: "prep_buffer_weeks", group: "tower", label: "Safety stock", needs: "prep_ranking",
    hint: "Weeks of demand kept as safety stock." },
  { key: "prep_reserve_share", group: "tower", label: "Spare capacity to book", needs: "prep_ranking",
    hint: "Share of weekly need booked at the alternative supplier, ahead of other buyers." },
  { key: "reserve_fee_pct", group: "tower", label: "Booking fee", needs: "prep_ranking",
    hint: "Weekly fee for booked capacity, as a share of the part's cost." },
  { key: "overtime", group: "tower", label: "Overtime",
    hint: "Produce more than normal capacity when the extra sales pay for it." },
  { key: "overtime_factor", group: "tower", label: "Maximum with overtime", needs: "overtime",
    hint: "Capacity with overtime, as a multiple of normal (1.25 = 25 % more)." },
  { key: "overtime_premium_pct", group: "tower", label: "Overtime cost", needs: "overtime",
    hint: "Extra cost of an overtime unit, as a share of its price." },
  { key: "pushout", group: "tower", label: "Ask customers to wait",
    hint: "When supply is short, ask customers to take part of an order later. Key customers are asked last." },
  { key: "pushout_weeks", group: "tower", label: "Wait for", needs: "pushout",
    hint: "How many weeks later the order is delivered." },
  { key: "pushout_discount_pct", group: "tower", label: "Discount for waiting", needs: "pushout",
    hint: "Offered only when the margin covers it." },
  { key: "pullin", group: "tower", label: "Deliver early",
    hint: "Before a rush, ask customers to take part of a later order now, while there is room." },
  { key: "pullin_weeks", group: "tower", label: "Up to", needs: "pullin",
    hint: "How many weeks early an order may be delivered." },
  { key: "pullin_discount_pct", group: "tower", label: "Discount for early delivery", needs: "pullin",
    hint: "Discount on each unit delivered early." },
  { key: "early_confirmation", group: "tower", label: "Confirm key orders early",
    hint: "Key customers confirm their orders ahead, so the plan uses real orders instead of a forecast." },
  { key: "confirmation_horizon_weeks", group: "tower", label: "Confirm how far ahead", needs: "early_confirmation",
    hint: "Weeks ahead that key customers confirm." },
  { key: "confirmation_fee_pct", group: "tower", label: "Confirmation fee", needs: "early_confirmation",
    hint: "Fee per confirmed unit, as a share of its price." },
  { key: "rehearsal", group: "tower", label: "Test each plan first",
    hint: "Try each candidate plan in the simulator, using only what the company knows, and pick the best." },
  { key: "rehearsal_horizon_weeks", group: "tower", label: "Look ahead", needs: "rehearsal",
    hint: "Weeks each test looks ahead, at least. It looks further if a disruption is expected." },
];

// ── the four steps (docs/design/control-tower-page.md, question 6) ───────────

/** The step of the story a lever belongs to: the panel groups by it, as the page does. */
export type SettingStep = "prepare" | "sense" | "respond" | "recover" | "rehearse";

export const SETTING_STEPS: { id: SettingStep; title: string }[] = [
  { id: "prepare", title: "1 Prepare" },
  { id: "sense", title: "2 Sense" },
  { id: "respond", title: "3 Respond" },
  { id: "recover", title: "4 Recover" },
  { id: "rehearse", title: "Test first" },
];

const LEVER_STEP: Record<string, SettingStep> = {
  managers: "prepare", prep_ranking: "prepare",
  risk_sensing: "sense", eta_calibration: "sense", early_confirmation: "sense",
  negotiation: "respond", expediting: "respond", overtime: "respond",
  kit_allocation: "respond", reschedule_open_orders: "respond",
  pushout: "recover", pullin: "recover",
  rehearsal: "rehearse",
};

/** The step of a lever, or of the lever a detail belongs to; null for the planning rhythm and the limits. */
export function settingStep(def: CoordinationSettingDef): SettingStep | null {
  return LEVER_STEP[def.key] ?? (def.needs ? LEVER_STEP[def.needs] ?? null : null);
}

const tidy = (n: number) => String(Number(n.toFixed(2)));
const weeks = (n: number) => `${tidy(n)} ${n === 1 ? "week" : "weeks"}`;
const share = (n: number) => `${tidy(n * 100)} %`;

/** What a number means, with its unit: no setting is shown as a bare number. */
const MEANINGS: Record<string, (v: number) => string> = {
  cycle_weeks: (v) => (v === 1 ? "A new plan every week" : `A new plan every ${weeks(v)}`),
  plan_latency_weeks: (v) => (v === 0 ? "A plan takes effect at once" : `A plan takes effect ${weeks(v)} later`),
  first_plan_week: (v) => (v === 0 ? "From the first week" : `From week ${tidy(v)}`),
  alert_threshold: (v) => `Act at a ${share(v)} chance or more`,
  safety_weeks: (v) => `${weeks(v)} of extra cover`,
  weekly_budget: (v) => `${formatMoney(v)} a week at most`,
  max_bid_pct: (v) => `Pay up to ${tidy(v)} % above the part\u2019s cost`,
  max_rounds: (v) => `${tidy(v)} ${v === 1 ? "round" : "rounds"} of bidding`,
  expedite_premium_pct: (v) => `${tidy(v)} % of the part\u2019s cost on top`,
  expedite_lead_time_weeks: (v) => `Arrives in ${weeks(v)}`,
  eta_prior_inflation: (v) => (v === 1 ? "A first estimate is taken as given" : `A first estimate is stretched by ${share(v - 1)}`),
  prep_budget: (v) => (v === 0 ? "Nothing is bought" : `${formatMoney(v)} in total`),
  prep_week: (v) => `In week ${tidy(v)}`,
  prep_buffer_weeks: (v) => `${weeks(v)} of demand kept in stock`,
  prep_reserve_share: (v) => `Book ${share(v)} of weekly need at the alternative supplier`,
  reserve_fee_pct: (v) => `${tidy(v)} % of the part\u2019s cost, each week`,
  overtime_factor: (v) => `+${share(v - 1)} capacity with overtime`,
  overtime_premium_pct: (v) => `An overtime unit costs ${tidy(v)} % of its price more`,
  pushout_weeks: (v) => `Delivered ${weeks(v)} later`,
  pushout_discount_pct: (v) => `${tidy(v)} % off the price`,
  pullin_weeks: (v) => `Up to ${weeks(v)} early`,
  pullin_discount_pct: (v) => `${tidy(v)} % off the price`,
  confirmation_horizon_weeks: (v) => `Confirmed ${weeks(v)} ahead`,
  confirmation_fee_pct: (v) => `${tidy(v)} % of the confirmed revenue`,
  rehearsal_horizon_weeks: (v) => `Test each plan ${weeks(v)} ahead`,
};

/** A number setting's value in words with its unit; null for a switch, a choice or an empty box. */
export function settingMeaning(key: string, value: unknown): string | null {
  const say = MEANINGS[key];
  if (!say || typeof value !== "number" || !Number.isFinite(value)) return null;
  return say(value);
}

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
        kinds: Object.fromEntries([
          ...(b.materials ?? []).map((r) => [r.id, "material"]),
          ...(b.suppliers ?? []).map((r) => [r.id, "supplier"]),
        ]),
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
  if (!rows.products.includes(s.product_id)) return `This project has no product called ${s.product_id}, so this warning will be ignored.`;
  if (s.customer_id && !(rows.byProduct[s.product_id] ?? []).includes(s.customer_id)) {
    return `${s.customer_id} doesn't buy ${s.product_id}, so this warning will be ignored.`;
  }
  if (s.sensed_week > s.start_week) return "This warning arrives after the change has started, so it is no help.";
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
    notes.push("Preparation is on but its budget is 0, so nothing will be bought in advance. Set a budget under Prepare.");
  }
  if (ranking === "nexus" && Number(val("prep_budget")) > 0 && scores === 0) {
    notes.push("Preparation needs to know what to protect first. Import the ranking from the stress test below.");
  }
  const keys = Array.isArray(cfg.key_customers) ? cfg.key_customers.length : 0;
  if (val("early_confirmation") === true && keys === 0) {
    notes.push("Early order confirmation only works for key customers. Pick at least one below.");
  }
  const signals = Array.isArray(cfg.demand_signals) ? cfg.demand_signals.length : 0;
  if (shocks.length > 0 && signals === 0) {
    notes.push("This scenario changes customer demand, but nobody has told the agents. They will only notice when the orders arrive.");
  }
  return notes;
}

// ── the comparison ladder (multi-agent-coordination.md §11.6, in the Lab) ──────

/** Each act's settings, in ladder order: the first key of each is the switch the
 *  step turns on, the rest are its tuning, carried from the scenario as set. */
const LADDER_STAGES: { suffix: string; keys: string[]; on: Record<string, unknown> }[] = [
  { suffix: "+ prepare in advance", keys: ["managers", "prep_ranking", "prep_budget", "prep_week", "prep_buffer_weeks",
    "prep_reserve_share", "reserve_fee_pct"], on: { managers: true } },
  { suffix: "+ overtime", keys: ["overtime", "overtime_factor", "overtime_premium_pct"], on: { overtime: true } },
  { suffix: "+ move customer orders", keys: ["pushout", "pushout_weeks", "pushout_discount_pct", "pullin", "pullin_weeks",
    "pullin_discount_pct", "early_confirmation", "confirmation_horizon_weeks", "confirmation_fee_pct"],
    on: { pushout: true, pullin: true, early_confirmation: true } },
  { suffix: "+ test plans first", keys: ["rehearsal", "rehearsal_horizon_weeks"], on: { rehearsal: true } },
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
      suffix: "one central planner",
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
    if (stage.suffix === "+ prepare in advance") {
      const s = RESOLVED_SETTINGS.find((x) => x.key === "prep_ranking");
      if (s && settingValue(next, s) === "none") next = set(next, "prep_ranking", "nexus");
    }
    arms.push({ suffix: stage.suffix, coordination: next });
    cur = next;
  }
  return arms;
}
