/* eslint-disable @typescript-eslint/no-explicit-any -- the replies of the chat are read as plain JSON */
// The answers of the Project Intelligence page for the video. They are not written by hand: this runs the chat code of
// the platform (supabase/functions/project-ai-chat) on this machine, over the demo project and the stress test of the study.
// These two questions are answered by its rules, without a call to an LLM. Run it from the folder .../project-ai-chat/eval:
//   deno run --allow-read --allow-env --allow-write chat-answers.ts <answers.json>
const REPO = new URL("../../../../", import.meta.url), CHAT = new URL("supabase/functions/project-ai-chat/", REPO).href;
const { makeStubDb } = await import(`${CHAT}eval/harness/stub_db.ts`);
await import(`${CHAT}agentTurn.ts`);
const { matchSkill } = await import(`${CHAT}skills/index.ts`);
const { runSkillTurn } = await import(`${CHAT}skills/runner.ts`);
const { makeRequestBudget } = await import(`${CHAT}budgets.ts`);
type Row = Record<string, any>;
const json = async (f: string) => JSON.parse(await Deno.readTextFile(new URL(f, REPO)));
const demo = await json("scripts/demo_project/dataset.json"), study = await json("docs/research/control-tower.json"), stress = await json("docs/research/aamas-2027-demo/video/stress-test.json");
const PROJECT = "11111111-1111-4111-8111-111111111111", USER = "22222222-2222-4222-8222-222222222222";
const P = { project_id: PROJECT }, all = <T,>(x: T[]) => [...new Set(x)];

const bom: Row[] = demo.bom_multi_level, parents = all(bom.map((b) => b.higher_level_component_id)), products = demo.products.map((p: Row) => p.product_id);
const echelons: [string, string][] = [
  ...demo.suppliers.map((s: Row) => [s.supplier_id, "supplier"]), ...demo.materials.map((m: Row) => [m.material_id, "material"]),
  ...parents.filter((p) => !products.includes(p)).map((p) => [p, "subassembly"]), ...products.map((p: string) => [p, "product"]),
  ...all(demo.outbound.map((o: Row) => o.customer_id)).map((c) => [c, "customer"]),
] as [string, string][];
const depth = (id: string): number | null => bom.filter((b) => b.material_id === id).reduce((m, b) => Math.max(m, Number(b.level)), -1);
const lanes = [
  ...demo.inbound.map((r: Row) => ["inbound", r.supplier_id, r.material_id]), ...bom.map((b) => ["bom", b.material_id, b.higher_level_component_id]),
  ...demo.outbound.map((r: Row) => ["outbound", r.product_id, r.customer_id]),
];
const tables: Record<string, Row[]> = {
  node_list: echelons.map(([node_id, echelon]) => ({ ...P, node_id, echelon, node_type: echelon, bom_depth: echelon === "product" ? 0 : (depth(node_id) ?? -1) < 0 ? null : depth(node_id) })),
  supply_chain_data: lanes.map(([data_source, from_location, to_location], id) => ({ ...P, id, data_source, from_location, to_location })),
  outbound_logistics: demo.outbound.map((o: Row, id: number) => ({ ...P, id, ...o })),
  suppliers: demo.suppliers.map((r: Row) => ({ ...P, ...r })), materials: demo.materials.map((r: Row) => ({ ...P, ...r })), products: demo.products.map((r: Row) => ({ ...P, ...r })),
};
if (Math.round(stress.supplier[0].average_eur) !== study.nexus.find((n: Row) => n.kind === "supplier").average_loss) throw new Error("stress-test.json is not the stress test of the study: run stress-test.py");
const ranked = (l: Row[]) => l.map((r, i) => ({ ...r, rank: i + 1, zero_reason: null }));
const stored = { run_id: "study-stress-test", finished_at: "2026-12-25T08:00:00Z", code_version: `scsim-${study.engine_version}`, scenario: { durations_weeks: stress.durations_weeks, effect: "lead_time_extension", measure_unit: "EUR" }, summary: { replications: stress.replications, seed: study.seed },
  baseline: { model_name: "Control Tower study, business as usual" }, data_is_current: true, model_is_active: true, suppliers: ranked(stress.supplier), materials: ranked(stress.material) };
const answers: Record<string, unknown> = {};
for (const message of ["Describe my supply chain network.", "I have €5,000 for resilience. Where should I invest?"]) {
  const input = { utterance: message, history: [] }, hit = matchSkill(input);
  if (!hit) throw new Error(`no skill answers: ${message}`);
  const ctx = { projectId: PROJECT, userId: USER, supabase: makeStubDb(tables, { get_nexus_stress_results: () => stored }), draft: { userEmail: "demo@example.com", threadId: null, modelCode: "gpt-5", providerCode: "openai", canProposals: false, utterance: message } };
  const t = await runSkillTurn({ skill: hit.skill, match: hit.match, input, opts: { canDraft: false, enabledAgents: [] }, ctx, modelId: "gpt-5", personaId: "risk-analyst", budget: makeRequestBudget(), verifierOn: false, projectId: PROJECT } as any);
  answers[message] = { reply: t.reply, parts: t.result.parts, toolCalls: t.toolCalls ?? t.result.calls.map((c: Row) => ({ name: c.name, args: c.args, ok: true, row_count: c.row_count ?? 0 })) };
}
await Deno.writeTextFile(Deno.args[0], JSON.stringify(answers, null, 1));
