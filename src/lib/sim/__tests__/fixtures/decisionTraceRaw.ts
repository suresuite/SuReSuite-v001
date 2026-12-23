// A decision-trace read as `run_decision_trace` returns it, for the trace tests.
// Record shape: `scsim/core/decisions.py`, pinned by sim-worker's
// `test_inspection_run_with_agents_returns_their_messages`.
import type { TraceRecord } from "@/lib/sim/decisionTrace";

const msg = (week: number, from: string, to: string, perf: string, subject: string, decision = {}): TraceRecord => ({
  week, policy: "coordinated_planning", catalog_ref: "P-X.2", node_kind: "agent", node: from,
  rationale: `msg_${perf}`, inputs: { receiver: to, subject, round: 1 }, decision,
});

export const RAW = {
  run_id: "r1",
  weeks: [
    { week: 13, records: [
      msg(13, "orchestrator", "supplier:S2", "cfp", "spare_capacity", { units: 40 }),
      msg(13, "supplier:S2", "orchestrator", "propose", "spare_capacity", { units: 30, bid_pct: 12.5 }),
      { week: 13, policy: "coordinated_planning", catalog_ref: "P-X.2", node_kind: "material", node: "M1",
        rationale: "alt_confirmed", inputs: { supplier: "S2" }, decision: { units: 30 } },
      { week: 13, policy: "backup_supplier", catalog_ref: "P-S.1", node_kind: "material", node: "M1",
        rationale: "coverage_above_threshold", inputs: {}, decision: {} },
    ] },
    { week: 12, records: [msg(12, "risk", "orchestrator", "inform", "assessment")] },
    { week: 14, records: [{ week: 14, policy: "backup_supplier", node_kind: "material", node: "M1",
      rationale: "x", inputs: {}, decision: {} }] },
    { week: "bad", records: [] },
  ],
  record_count: 6,
  dropped: 0,
  expired: false,
};

