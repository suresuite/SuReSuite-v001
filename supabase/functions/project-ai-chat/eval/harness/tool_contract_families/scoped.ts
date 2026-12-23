// Suite TC family "scoped" (ai-agents.md section 30.5): the core context
// with PROJECT-SCOPED, table-driven mirrors of the read RPCs the vv,
// experiment and network tools call.
//
// WHY A FAMILY OF ITS OWN. Those tools do no project filtering themselves:
// they pass ctx.projectId to an RPC and trust what comes back. The general
// stub (makeAgentRpcs) answers list_model_validations / list_policy_versions
// for EVERY project, and network_fixture.ts answers the network reads with
// constants - so a TC-5 call there would test the stub, not the tool. Here
// every mirror filters on the project id the tool PASSED, so planting another
// project's rows asks the real question: did the tool send its own project,
// and does anything of the other project's reach the envelope?
//
// WHAT THE MIRRORS ARE. Shapes, not the SQL: the real functions are proved
// against PostgreSQL by supabase/rehearsal. "Current" is a fixture column
// (analysis_runs.is_current), standing in for the database's level-hash rule
// (analysis_current_run), because what is under test is what the CHAT does
// with a current or out-of-date run, not how the database decides.
//
// Tables a fixture may carry for these mirrors:
//   model_validations   { project_id, id, status, verdict, ... }  (list_model_validations)
//   policy_versions     { project_id, id, label, policy_hash, created_at }
//   analysis_runs       { project_id, id, analysis_kind, status, input_scope,
//                         started_at, finished_at, is_current, params }
//   analysis_results    { run_id, entity_type, entity_id, metrics }
//   network_nodes       { project_id, uid, name, prominence, metrics_source,
//                         metrics_run_id, metrics_computed_at, hash_is_current }
//   nexus_stress        { project_id, created_at, result: <the RPC's payload> }
//   level_hashes        { project_id, scope, hash }  (current_level_hash; none = unknown)
//   run_decision_trace_records { project_id, run_id, week, seq, policy, catalog_ref,
//                         node_kind, node, rationale, inputs, decision,
//                         run_records_dropped }  (run_decision_trace: ONE ROW PER RECORD
//                         here, where the database keeps one row per week with the
//                         records in a jsonb array - flat so that suite TC's TC-8 can
//                         plant text in a single cell. The mirror assembles the weeks
//                         the RPC returns; `expired` is simulation_runs.series_expired_at.)

import { type BuiltContext, type ContextBuilder, coreContext } from "../tool_contract.ts";
import { makeAgentRpcs, makeStubDb, type Row } from "../stub_db.ts";
import type { ToolContext } from "../../../tools.ts";

const NAME_TABLES: Array<[string, string]> = [
  ["suppliers", "supplier_id"], ["materials", "material_id"], ["products", "product_id"], ["customers", "customer_id"],
];

const scopedContext: ContextBuilder = (input) => {
  const { tables } = input;
  const rpcs = makeAgentRpcs(tables);
  const inProject = (r: Row, p: unknown) => String(r.project_id) === String(p);
  const desc = (k: string) => (a: Row, b: Row) => String(b[k] ?? "").localeCompare(String(a[k] ?? ""));

  rpcs.list_model_validations = (a) =>
    (tables.model_validations ?? []).filter((c) => inProject(c, a.p_project_id))
      .sort((x, y) => Number(y.created_at ?? 0) - Number(x.created_at ?? 0));
  rpcs.list_policy_versions = (a) =>
    (tables.policy_versions ?? []).filter((v) => inProject(v, a.p_project_id))
      .sort((x, y) => Number(y.created_at ?? 0) - Number(x.created_at ?? 0))
      .map(({ id, label, parent_version_id, policy_hash, created_at }) => ({
        id, label, author_email: null, author_name: null,
        parent_version_id: parent_version_id ?? null, policy_hash: policy_hash ?? null, created_at,
      }));
  rpcs.current_level_hash = (a) =>
    (tables.level_hashes ?? []).find((h) => inProject(h, a.p_project_id) && h.scope === a.p_scope)?.hash ?? null;

  // ── the analysis store (§28 Phase A) ──────────────────────────────────────
  const runsOf = (p: unknown, kind: unknown) =>
    (tables.analysis_runs ?? []).filter((r) => inProject(r, p) && r.analysis_kind === kind && r.status === "succeeded")
      .sort(desc("finished_at"));
  rpcs.analysis_current_run = (a) => runsOf(a._project_id, a._analysis_kind).find((r) => r.is_current === true)?.id ?? null;
  rpcs.analysis_latest_run = (a) => runsOf(a._project_id, a._analysis_kind)[0]?.id ?? null;
  // The database's rule for the page reads: the current run, else the newest.
  const pageRun = (p: unknown, kind: string) => {
    const runs = runsOf(p, kind);
    return runs.find((r) => r.is_current === true) ?? runs[0] ?? null;
  };
  const nameOf = (p: unknown, id: string): string => {
    for (const [t, col] of NAME_TABLES) {
      const r = (tables[t] ?? []).find((x) => inProject(x, p) && String(x[col]) === id);
      if (r?.name) return String(r.name);
    }
    return id;
  };
  rpcs.get_critical_node_stats = (a) => {
    const run = pageRun(a.p_project_id, "critical_nodes");
    if (!run) return { run_id: null };
    const rows = (tables.analysis_results ?? []).filter((r) => r.run_id === run.id && r.entity_type === "node");
    const m = (r: Row) => (r.metrics ?? {}) as Row;
    const params = (run.params ?? {}) as Row;
    return {
      run_id: run.id, finished_at: run.finished_at, is_current: run.is_current === true,
      method: params.method ?? "demand_at_risk", threshold: params.threshold ?? 0.5,
      demand_basis: params.demand_basis ?? "", warnings: run.warnings ?? [],
      total: rows.length, nexus: rows.filter((r) => m(r).is_critical === true).length,
      top: rows.filter((r) => m(r).rank != null).sort((x, y) => Number(m(x).rank) - Number(m(y).rank)).slice(0, 10)
        .map((r) => ({ node_id: r.entity_id, ...m(r) })),
    };
  };
  rpcs.get_product_level_metrics = (a) => {
    const run = pageRun(a.p_project_id, "product_metrics");
    if (!run) return [];
    return (tables.analysis_results ?? []).filter((r) => r.run_id === run.id).map((r) => {
      const m = (r.metrics ?? {}) as Row;
      return {
        id: r.entity_id, uid: r.entity_id, name: nameOf(a.p_project_id, String(r.entity_id)), echelon: r.entity_type, flow: null,
        degree_centrality: m.degree_centrality, weighted_degree_centrality: m.weighted_degree_centrality,
        eigenvector_centrality: m.eigenvector_centrality, betweenness_centrality: m.betweenness_centrality,
        closeness_centrality: m.closeness_centrality, prominence: m.prominence, connection_count: m.connections,
        metrics_source: "store", run_id: run.id, computed_from_hash: "h", computed_at: run.finished_at,
        hash_is_current: run.is_current === true,
      };
    });
  };
  rpcs.get_network_nodes = (a) => (tables.network_nodes ?? []).filter((n) => inProject(n, a.p_project_id)).map((n) => ({ ...n }));
  rpcs.get_nexus_stress_results = (a) => {
    const row = (tables.nexus_stress ?? []).filter((s) => inProject(s, a.p_project_id)).sort(desc("created_at"))[0];
    return row ? structuredClone(row.result) : { run_id: null };
  };

  // ── the decision trace (G23 WP X2.3b) ─────────────────────────────────────
  // The ONE exception to "every mirror filters on the project the tool
  // passed", and on purpose: the real run_decision_trace takes a run id, not
  // a project id, and answers for ANY run its reader may read. So this mirror
  // answers for any run in the tables, the other project's included - which
  // is what makes TC-5 ask the real question: the tool must check the run's
  // project itself, before this is ever called. (The reader check,
  // has_project_access, is the database's and is proved by its rehearsal.)
  rpcs.run_decision_trace = (a) => {
    const run = (tables.simulation_runs ?? []).find((r) => String(r.id) === String(a.p_run_id));
    if (!run) throw new Error(`run_decision_trace: no run ${a.p_run_id}`);
    const records = (tables.run_decision_trace_records ?? []).filter((r) => String(r.run_id) === String(a.p_run_id));
    const weeks = [...new Set(records.map((r) => Number(r.week)))].sort((x, y) => x - y);
    return {
      run_id: a.p_run_id,
      weeks: weeks.map((week) => ({
        week,
        records: records.filter((r) => Number(r.week) === week)
          .sort((x, y) => Number(x.seq ?? 0) - Number(y.seq ?? 0))
          .map(({ policy, catalog_ref, node_kind, node, rationale, inputs, decision }) =>
            structuredClone({ week, policy, catalog_ref, node_kind, node, rationale, inputs, decision })),
      })),
      record_count: records.length,
      dropped: records.reduce((n, r) => Math.max(n, Number(r.run_records_dropped ?? 0)), 0),
      expired: run.series_expired_at != null,
    };
  };

  // The core context (project, user, draft attribution) over THIS stub.
  const db = makeStubDb(tables, rpcs);
  const { ctx: base } = coreContext({ ...input }) as BuiltContext;
  const ctx: ToolContext = { ...base, supabase: db as unknown as ToolContext["supabase"] };
  return { ctx, db };
};

export default scopedContext;
