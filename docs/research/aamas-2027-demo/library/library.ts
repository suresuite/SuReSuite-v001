/* eslint-disable @typescript-eslint/no-explicit-any -- the replies of the chat are read as plain JSON */
// The answers of the question library. They are not written by hand: this file asks the chat code of the platform
// (supabase/functions/project-ai-chat) each question of threads.json over the demo project, and keeps what it replies.
//   library.ts        ask, and list the simulations the chat wants to run in jobs.json (runs.py runs them)
//   library.ts write  ask with all runs finished, and write answers.json (present.ts gives each answer its picture)
import { Flow, FLOW_ENV, PROJECT, withEnv } from "../../../../supabase/functions/project-ai-chat/eval/harness/decision_flow.ts";
import { scoreCriticalNodes } from "../../../../supabase/functions/_shared/criticalNodes.ts";
import { productLevelMetrics } from "../../../../supabase/functions/_shared/productMetrics.ts";
import { build } from "./present.ts";
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
const HERE = new URL("./", import.meta.url), REPO = new URL("../../../../", HERE), TMP = Deno.env.get("LIBRARY_TMP") ?? "/tmp/suresuite-library/";
const json = (f: string, base: URL | string = REPO) => JSON.parse(Deno.readTextFileSync(new URL(f, base)));
const demo = json("scripts/demo_project/dataset.json"), tower = json("scripts/control_tower_project/dataset.json"), stress = json("stress-test.json", HERE), study = json("docs/research/control-tower.json");
const P = { project_id: PROJECT }, all = <T>(x: T[]) => [...new Set(x)], own = (r: Row, i: number) => ({ id: `row-${i}`, ...r, ...P });
const EXPLORE = "Run it anyway as exploratory", DAY = "2026-12-25T08:00:00Z";

const bom: Row[] = demo.bom_multi_level, products: string[] = demo.products.map((p: Row) => p.product_id);
const names = new Map<string, string>([...demo.suppliers.map((s: Row) => [s.supplier_id, s.name]), ...demo.materials.map((m: Row) => [m.material_id, m.name]), ...demo.products.map((p: Row) => [p.product_id, p.name]), ...tower.customers.map((c: Row) => [c.customer_id, c.name])]);
const depth = (id: string) => bom.filter((b) => b.material_id === id).reduce((m, b) => Math.max(m, Number(b.level)), -1);
const total = (m: string) => demo.inbound.filter((r: Row) => r.material_id === m).reduce((n: number, r: Row) => n + r.volume, 0);
/** The lanes as the platform stores them: weekly volume, share of the supply, units per product. */
const lanes: Row[] = [
  ...demo.inbound.map((r: Row) => ({ data_source: "inbound", from_location: r.supplier_id, to_location: r.material_id, weighted: r.volume, material_consumption_rate: r.volume, sourcing_ratio: r.volume / total(r.material_id) })),
  ...bom.map((b) => ({ data_source: "bom", from_location: b.material_id, to_location: b.higher_level_component_id, material_consumption_rate: b.consumption_rate, weighted: null, sourcing_ratio: null })),
  ...demo.outbound.map((r: Row) => ({ data_source: "outbound", from_location: r.product_id, to_location: r.customer_id, weighted: r.volume, material_consumption_rate: null, sourcing_ratio: null })),
];
const critical = scoreCriticalNodes(lanes as never), metrics = productLevelMetrics(lanes.map((r) => ({ ...r, plant_name: "PLANT" })) as never);
const RUN = { critical_nodes: "c0de0001-0000-4000-8000-000000000001", product_metrics: "c0de0002-0000-4000-8000-000000000002" } as Record<string, string>;
const ranked = (l: Row[]) => l.map((r, i) => ({ ...r, rank: i + 1, zero_reason: r.average_eur === 0 ? "absorbed" : null }));
const rpcs: Record<string, (a: Row) => unknown> = {
  analysis_current_run: (a) => RUN[a._analysis_kind] ?? null,
  analysis_latest_run: (a) => RUN[a._analysis_kind] ?? null,
  get_network_nodes: () => [],
  get_critical_node_stats: () => ({ run_id: RUN.critical_nodes, finished_at: DAY, is_current: true, method: critical.method, threshold: critical.threshold, demand_basis: critical.demand_basis, warnings: critical.substitutions,
    total: critical.nodes.length, nexus: critical.nodes.filter((n) => n.is_critical).length, top: critical.nodes.filter((n) => n.rank !== null).sort((a, b) => a.rank! - b.rank!).slice(0, 10) }),
  get_product_level_metrics: () => metrics.results.map((r) => { const m = r.metrics as Row; return { id: r.entity_id, uid: r.entity_id, name: names.get(r.entity_id) ?? r.entity_id, echelon: r.entity_type, ...m, connection_count: m.connections, metrics_source: "store", run_id: RUN.product_metrics, computed_at: DAY, hash_is_current: true }; }),
  get_nexus_stress_results: () => ({ run_id: "c0de0003-0000-4000-8000-000000000003", finished_at: DAY, code_version: `scsim-${study.engine_version}`, scenario: { durations_weeks: stress.durations_weeks, effect: "lead_time_extension", measure_unit: "EUR" },
    summary: { replications: stress.replications, seed: study.seed }, baseline: { model_name: "Control Tower study, business as usual" }, data_is_current: true, model_is_active: true, suppliers: ranked(stress.supplier), materials: ranked(stress.material) }),
};

export async function start(id: string) {
  const f = await Flow.start({ id, title: "", description: "", project: { variant: "no_model", playbooks: [] }, persona: null, utterance: "-", arms: [], expect: { outcome: "", cards: 1, runs: 0, model_calls: 0 } } as never);
  const t = f.tables as Record<string, Row[]>;
  for (const k of ["suppliers", "materials", "products", "customers"]) t[k] = tower[k].map(own);
  for (const [k, d] of [["inbound_logistics", "inbound"], ["bom_single_level", "bom"], ["outbound_logistics", "outbound"]]) t[k] = tower[d].map(own);
  t.supply_chain_data = lanes.map((r, i) => ({ ...r, ...P, id: i }));
  const node = (node_id: string, echelon: string) => ({ ...P, node_id, echelon, node_type: echelon, bom_depth: echelon === "product" ? 0 : depth(node_id) < 0 ? null : depth(node_id) });
  t.node_list = [...demo.suppliers.map((s: Row) => node(s.supplier_id, "supplier")), ...demo.materials.map((m: Row) => node(m.material_id, "material")),
    ...all(bom.map((b) => b.higher_level_component_id)).filter((p) => !products.includes(p)).map((p) => node(p, "subassembly")), ...products.map((p) => node(p, "product")), ...tower.customers.map((c: Row) => node(c.customer_id, "customer"))];
  t.analysis_runs = Object.entries(RUN).map(([analysis_kind, id]) => ({ ...P, id, analysis_kind, status: "succeeded", input_scope: "process", started_at: DAY, finished_at: DAY, params: analysis_kind === "critical_nodes" ? { method: critical.method, threshold: critical.threshold } : {}, row_counts: analysis_kind === "critical_nodes" ? { demand_basis: critical.demand_basis } : {}, warnings: [] }));
  t.analysis_results = [...critical.nodes.map((n) => ({ run_id: RUN.critical_nodes, entity_type: "node", entity_id: n.node_id, metrics: n })), ...metrics.results.map((r) => ({ run_id: RUN.product_metrics, ...r }))];
  t.simulation_runs.length = 0; t.run_replications.length = 0; t.policy_versions[0].label = "Control tower demo";
  const setup = json("setup.json", HERE); t.scenarios.splice(0, 99, { ...t.scenarios[0], ...setup, ...P, name: "One bad quarter" });
  const old = f.db.rpc.bind(f.db), extra: Record<string, unknown> = {};
  f.db.rpc = (n: string, a: Row = {}) => n in extra ? Promise.resolve({ data: extra[n], error: null }) : rpcs[n] ? Promise.resolve({ data: rpcs[n](a), error: null }) : old(n, a);
  return { f, t, extra };
}
/** Ask; where the chat says that the project has no validated model, take the rough look, as the user does. */
async function ask(f: Flow, q: string) { const n = f.cards.length, r = await f.ask(q); return f.cards.length === n && /exploratory/i.test(r.reply) && (r.outcome ?? "").match(/model|mode/) ? await f.ask(EXPLORE) : r; }
const canon = (v: unknown): string => Array.isArray(v) ? `[${v.map(canon).join(", ")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}: ${canon((v as Row)[k])}`).join(", ")}}` : JSON.stringify(v);
const jobs = new Map<string, Row>();
/** The finished run of one arm, or nothing when runs.py has not run it yet. */
async function result(job: Row): Promise<Row | null> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canon(job))), key = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
  jobs.set(key, job); try { return JSON.parse(Deno.readTextFileSync(`${TMP}run-${key}.json`)); } catch { return null; }
}
const COSTS = ["ss_holding", "backup_premium", "multi_sourcing_premium", "expediting", "overtime", "backorder_penalty", "monitoring"];
let clock = 1000;
/** Approve the card, and give every arm its finished run of the engine. The messages of the agents come from a run with
 * one replication. It is older than the study, as when the user prepares it before a demo. */
async function finish(f: Flow, t: Record<string, Row[]>, extra: Record<string, unknown>) {
  const card = f.cards.at(-1)!.payload as Row, arms: Row[] = card.arms ?? [{ label: null, ...card.new_scenario }], done: [Row, Row][] = []; let missing = false, one: Row | null = null;
  const job = (a: Row, reps: number) => ({ schedule: a.disruption_schedule, recovery: a.recovery_overrides, horizon: card.new_scenario.horizon_days, reps });
  for (const a of arms) { const r = await result(job(a, card.replications)); if (r) done.push([a, r]); else missing = true; }
  const team = arms.find((a) => a.label === "Planning agents"); if (team) { one = await result(job(team, 1)); if (!one) missing = true; }
  if (missing) return null;
  const ap = await f.approve(); if (!ap.ok) throw new Error(`approve: ${ap.error}`); f.startArms();
  for (const [a, r] of done) { const label = a.label ?? [...ap.runs.keys()][0], id = ap.runs.get(label)!; if (t.simulation_runs.find((x) => x.id === id)!.status !== "done") f.completeArm(label, { reps: r.reps.map((x: Row) => x.kpis) as never }); t.simulation_runs.find((x) => x.id === id)!.created_at = ++clock; for (const x of t.run_replications.filter((x) => x.run_id === id)) x.time_series = { fill_rate: r.reps[x.rep_index - 1].fill }; }
  if (team) { const src = t.simulation_runs.find((r) => r.id === ap.runs.get("Planning agents"))!; t.simulation_runs.push({ ...src, id: "b7c0de01-0000-4000-8000-" + String(++clock).padStart(12, "0"), rep_count_target: 1, rep_count_done: 1, aggregate_kpis: one!.kpis, created_at: 0 }); extra.run_decision_trace = one!.trace; }
  last = Object.fromEntries(done.map(([a, r]) => [a.label ?? "run", { fill_rate: r.kpis.fill_rate, lost_sales: r.kpis.lost_sales_value, extra_cost: r.kpis.cost_of_resilience, recovery_weeks: r.kpis.ttr_weeks, costs: Object.fromEntries(COSTS.map((k) => [k, r.reps.reduce((n: number, x: Row) => n + (x.kpis[`cost_${k}`] ?? 0), 0) / r.reps.length])), weekly: r.reps[0].fill.map((_: number, w: number) => r.reps.reduce((n: number, x: Row) => n + (x.fill[w] ?? 1), 0) / r.reps.length) }]));
  return await f.resume();
}
/** The runs of the last answer, for the pictures. */
let last: Row = {};

await withEnv(FLOW_ENV, async () => {
  const out: Row[] = [], dump: string[] = [];
  for (const [i, th] of json("threads.json", HERE).entries()) {
    const { f, t, extra } = await start(`t${i}`);
    for (const q of th.ask) {
      const n = f.cards.length; last = {}; let r = await ask(f, q); const drafted = f.cards.length > n;
      if (drafted) { const done = await finish(f, t, extra); if (!done) break; r = done; }
      out.push({ thread: i, topic: th.topic, ...(th.path ? { path: th.path } : {}), question: q, skill: r.skill, outcome: r.outcome, simulated: drafted, reply: r.reply, parts: r.parts, arms: last });
      dump.push(`### [${i}] ${q}\n[${r.skill} / ${r.outcome}${drafted ? " / simulated" : ""}] ${r.reply}\n  parts: ${r.parts.map((p) => p.kind).join(",")}  ${JSON.stringify(r.parts.find((p) => p.kind === "short")?.data ?? "")}`);
    }
    f.close();
  }
  Deno.mkdirSync(TMP, { recursive: true });
  Deno.writeTextFileSync(TMP + "jobs.json", JSON.stringify([...jobs.values()])); Deno.writeTextFileSync(TMP + "asked.json", JSON.stringify(out)); Deno.writeTextFileSync(TMP + "asked.txt", dump.join("\n\n"));
  if (Deno.args[0] === "write") { const cards = build(out as never, { demo, tower, stress, critical, metrics, runs: json("runs.json", HERE), cover: json("scripts/control_tower_project/platform.json").policy.defaults.inventory.coverage_weeks }); Deno.writeTextFileSync(new URL("answers.json", HERE), JSON.stringify(cards, null, 1) + "\n"); console.log(`${cards.length} cards`); }
  console.log(`${out.length} answered, ${jobs.size} runs needed`);
});
