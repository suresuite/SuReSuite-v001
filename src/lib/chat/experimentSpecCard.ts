/**
 * What an `experiment_spec` proposal card shows and asks (ai-agents.md §5.4,
 * §20.8). Pure, read straight from the stored payload — never recomputed.
 *
 * Why it exists: the card rendered `payload.rows`, which an experiment spec
 * does not have, so it showed an empty table. Worse, it never displayed
 * `payload.findings_preview`, and `agent-apply` honors the reviewer's
 * acknowledgment ONLY when the card displayed the warn findings
 * (`experimentSpecApply.ts`). So a spec with even one pre-run warning could
 * not be dispatched from the chat: Approve and Retry both ended in
 * `gate_blocked: … (ack_required)`.
 */
import type { ProposalRow } from "@/components/chat/ProposalCardView";
import { fmt } from "../../../supabase/functions/_shared/figureText";

export const EXPERIMENT_SPEC = "experiment_spec";

export interface GateFinding {
  severity: "block" | "warn" | string;
  field: string;
  message: string;
}

export interface SpecGate {
  /** block + warn findings, in stored order (info rows are not gating). */
  findings: GateFinding[];
  /** At least one warning and no block: the reviewer must acknowledge. */
  ackRequired: boolean;
  /** A block finding: the dispatcher refuses whatever the reviewer ticks. */
  blocked: boolean;
}

export function specGate(payload: Record<string, unknown> | undefined): SpecGate {
  const raw = Array.isArray(payload?.findings_preview) ? (payload!.findings_preview as unknown[]) : [];
  const findings = raw
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
    .map((f) => ({ severity: String(f.severity ?? ""), field: String(f.field ?? ""), message: String(f.message ?? "") }))
    .filter((f) => f.severity === "warn" || f.severity === "block");
  const blocked = findings.some((f) => f.severity === "block");
  return { findings, ackRequired: !blocked && findings.some((f) => f.severity === "warn"), blocked };
}

/**
 * What a person approving a spec needs, and no more (ai-agents.md §30.6): what
 * will run, on which model, how much compute, and — for a comparison — the
 * arms by name with the cost each states. Every string is read from the
 * stored payload; the one figure composed here is the total the card has
 * always stated for a comparison (replications per arm × the arms listed),
 * and a stated cost is printed by the server's own rule (`fmt`,
 * _shared/figureText.ts), so it reads as the answer will print it.
 * Everything else about the spec is `experimentSpecRows`, one click down.
 */
export interface SpecSummary {
  /** The decision question the run answers, as stored. */
  question: string | null;
  /** What kind of result this run is (§27): it follows a Validated Model, it
   * is exploratory, or the card states neither. */
  basis: { kind: "validated" | "exploratory" | "unstated"; text: string };
  /** How many deviations from the model's protocol the card lists. */
  deviations: number;
  /** Total compute, as the card states it; null when no replications are stored. */
  compute: string | null;
  /** The arms a comparison lists; 0 for a single run. */
  arms: number;
  /** What the shared scenario does, one entry per stored disruption: what
   * happens and when. Empty when the card re-runs a stored scenario. */
  events: Array<{ what: string; when: string | null }>;
  /** How long the simulation runs, from the stored horizon: "34 weeks". */
  horizon: string | null;
  /** A comparison's arms in stored order — the first is the reference every
   * other arm is compared against (§26 M.2) — each with the cost its
   * recovery playbook states (`cost_cap`), or null when it states none.
   * Empty for a single run. */
  armList: Array<{ label: string; reference: boolean; cost: string | null }>;
}

function comparisonArms(payload: Record<string, unknown>): Array<Record<string, unknown>> | null {
  const arms = Array.isArray(payload.arms) ? (payload.arms as Array<Record<string, unknown>>) : null;
  return payload.experiment_type === "comparison" && arms ? arms : null;
}

/** The comparison's total, exactly as the replications row has always put it. */
function comparisonCompute(n: number, arms: number): string {
  return `${n} per arm × ${arms} arms = ${n * arms} (same random numbers in every arm)`;
}

/** The cost an arm's playbook states, as the server prints a figure. */
function statedCost(arm: Record<string, unknown>): string | null {
  const o = arm.recovery_overrides && typeof arm.recovery_overrides === "object" ? (arm.recovery_overrides as Record<string, unknown>) : null;
  const n = o && o.cost_cap != null ? Number(o.cost_cap) : NaN;
  return Number.isFinite(n) ? fmt(n) : null;
}

export function specSummary(payload: Record<string, unknown> | undefined): SpecSummary {
  const p = payload ?? {};
  const arms = comparisonArms(p);
  const ns = p.new_scenario && typeof p.new_scenario === "object" ? (p.new_scenario as Record<string, unknown>) : null;
  const schedule = ns && Array.isArray(ns.disruption_schedule) ? (ns.disruption_schedule as Array<Record<string, unknown>>) : [];
  const horizonWeeks = ns ? weeks(ns.horizon_days) : null;
  const modelName = typeof p.model_name === "string" && p.model_name ? p.model_name : null;
  const basis: SpecSummary["basis"] = p.validated_model_id
    ? { kind: "validated", text: `Follows Validated Model ${modelName ? `"${modelName}"` : String(p.validated_model_id).slice(0, 8)}` }
    : p.run_mode === "exploratory"
      ? { kind: "exploratory", text: "Exploratory — follows no Validated Model, not a validated result" }
      : { kind: "unstated", text: "This card names no Validated Model" };
  const n = p.replications != null ? Number(p.replications) : null;
  return {
    question: typeof p.question === "string" && p.question.trim() ? p.question.trim() : null,
    basis,
    deviations: p.validated_model_id && Array.isArray(p.deviations) ? p.deviations.length : 0,
    compute: n === null ? null : arms ? comparisonCompute(n, arms.length) : `${n} ${n === 1 ? "replication" : "replications"}`,
    arms: arms ? arms.length : 0,
    events: schedule.map((e) => eventParts(e ?? {})),
    horizon: horizonWeeks === null ? null : `${horizonWeeks} weeks`,
    armList: (arms ?? []).map((a, i) => ({
      label: String(a.label ?? `arm ${i + 1}`),
      reference: i === 0,
      cost: statedCost(a),
    })),
  };
}

function weeks(days: unknown): number | null {
  const n = Number(days);
  return Number.isFinite(n) ? Math.round(n / 7) : null;
}

/** "supplier:S001" → "supplier S001"; "node:plant" → "the plant". */
function targetLabel(t: unknown): string {
  const s = String(t ?? "");
  if (s === "node:plant" || s === "plant") return "the plant";
  return s.includes(":") ? `${s.slice(0, s.indexOf(":"))} ${s.slice(s.indexOf(":") + 1)}` : s;
}

/** One stored disruption: what happens ("supplier S1, outage (lead-time
 * delay)") and when ("weeks 22–25"). */
function eventParts(e: Record<string, unknown>): { what: string; when: string | null } {
  const start = weeks(e.start_day);
  const dur = weeks(e.duration_days);
  const mag = Number(e.magnitude_pct ?? 100);
  const effect = mag >= 100 ? "outage (lead-time delay)" : `${mag}% capacity reduction`;
  const window = start !== null && dur !== null
    ? dur <= 1 ? `week ${start}` : `weeks ${start}–${start + dur - 1}`
    : "";
  return { what: [targetLabel(e.target), effect].filter(Boolean).join(", "), when: window || null };
}

function eventText(e: Record<string, unknown>): string {
  const { what, when } = eventParts(e);
  return [what, when].filter(Boolean).join(", ");
}

/** The spec as the card's [table/entity/field/value/source] rows. */
export function experimentSpecRows(payload: Record<string, unknown> | undefined): ProposalRow[] {
  if (!payload) return [];
  const rows: ProposalRow[] = [];
  // §27: FIRST, what kind of result this run is — it follows a Validated
  // Model (with its protocol and any deviation), or it is exploratory.
  const modelName = typeof payload.model_name === "string" ? payload.model_name : null;
  if (payload.validated_model_id) {
    rows.push({ table: "model", entity: modelName ?? String(payload.validated_model_id).slice(0, 8), field: "follows", value: "Validated Model", source: "validated" });
    const p = payload.protocol && typeof payload.protocol === "object" ? (payload.protocol as Record<string, unknown>) : null;
    if (p) {
      const parts = [
        p.replications != null ? `${p.replications} replications` : null,
        p.horizon_weeks != null ? `${p.horizon_weeks} weeks` : null,
        p.warmup_week != null ? `measured from week ${Number(p.warmup_week) + 1}` : null,
        p.root_seed != null ? `seed ${p.root_seed}` : null,
        p.crn === true ? "common random numbers" : null,
      ].filter(Boolean);
      if (parts.length) rows.push({ table: "model", entity: modelName ?? "—", field: "protocol", value: parts.join(" · "), source: "validated" });
    }
    const devs = Array.isArray(payload.deviations) ? (payload.deviations as Array<Record<string, unknown>>) : [];
    // ai-agents.md §10 38(al): a replications deviation the chat's hard cap
    // made is labelled as the cap, with how to run the full protocol.
    const cap = payload.replications_cap != null ? Number(payload.replications_cap) : null;
    for (const d of devs) {
      const capped = cap !== null && d.key === "replications";
      rows.push({
        table: "model",
        entity: String(d.label ?? d.key ?? ""),
        field: "DEVIATION",
        value: `model ${String(d.model)} → this run ${String(d.run)}` +
          (capped ? ` (chat runs use at most ${cap}; say "with ${String(d.model)} replications" to run the full protocol)` : ""),
        source: capped ? "chat limit" : "your request",
      });
    }
  } else if (payload.run_mode === "exploratory") {
    rows.push({ table: "model", entity: "—", field: "EXPLORATORY", value: "follows no Validated Model — not a validated result", source: "your request" });
  }
  const ns = payload.new_scenario && typeof payload.new_scenario === "object"
    ? (payload.new_scenario as Record<string, unknown>)
    : null;
  const scenarioName = ns ? String(ns.name ?? "") : String(payload.scenario_name ?? payload.scenario_id ?? "");
  const source = ns ? "new scenario" : "existing scenario";
  // §26 M.2: a comparison card lists its arms; the FIRST is the reference.
  const arms = Array.isArray(payload.arms) ? (payload.arms as Array<Record<string, unknown>>) : null;
  if (payload.experiment_type === "comparison" && ns && arms) {
    const baseEvents = Array.isArray(ns.disruption_schedule) ? (ns.disruption_schedule as Array<Record<string, unknown>>) : [];
    arms.forEach((a, i) => {
      const events = Array.isArray(a.disruption_schedule) ? (a.disruption_schedule as Array<Record<string, unknown>>) : baseEvents;
      const overrides = a.recovery_overrides && typeof a.recovery_overrides === "object" ? Object.keys(a.recovery_overrides as object) : [];
      rows.push({
        table: "scenarios",
        entity: String(a.label ?? `arm ${i + 1}`),
        field: i === 0 ? "reference arm" : `arm ${i + 1}`,
        value: [events.map((e) => eventText(e ?? {})).join("; ") || "no disruption", overrides.length ? "with recovery response" : "no recovery response"].join(" · "),
        source: "comparison",
      });
    });
    const h = weeks(ns.horizon_days);
    if (h !== null) rows.push({ table: "scenarios", entity: scenarioName, field: "simulated length", value: `${h} weeks`, source });
  } else if (ns) {
    const events = Array.isArray(ns.disruption_schedule) ? (ns.disruption_schedule as Array<Record<string, unknown>>) : [];
    if (events.length === 0) {
      rows.push({ table: "scenarios", entity: scenarioName, field: "disruption", value: "none", source });
    }
    for (const e of events) {
      rows.push({ table: "scenarios", entity: scenarioName, field: "disruption", value: eventText(e ?? {}), source });
    }
    const h = weeks(ns.horizon_days);
    if (h !== null) rows.push({ table: "scenarios", entity: scenarioName, field: "simulated length", value: `${h} weeks`, source });
  } else if (scenarioName) {
    rows.push({ table: "scenarios", entity: scenarioName, field: "scenario", value: "re-run as stored", source });
  }
  if (payload.policy_version_id) {
    rows.push({
      table: "policy_versions",
      entity: String(payload.policy_version_label ?? String(payload.policy_version_id).slice(0, 8)),
      field: "policy version",
      value: payload.newer_version_exists === true ? "bound (a newer version exists)" : "bound",
      source: "saved version",
    });
  }
  if (payload.replications != null) {
    const n = Number(payload.replications);
    const value = arms && payload.experiment_type === "comparison"
      ? comparisonCompute(n, arms.length)
      : String(payload.replications);
    rows.push({ table: "simulation_runs", entity: "—", field: "replications", value, source: "spec" });
  }
  return rows;
}
