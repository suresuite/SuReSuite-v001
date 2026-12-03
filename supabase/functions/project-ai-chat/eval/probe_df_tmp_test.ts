import { Flow, FLOW_ENV, withEnv, type DfFixture, BASELINE, REFERENCE } from "./harness/decision_flow.ts";

const Q = "what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do?";
const base = (o: Partial<DfFixture>): DfFixture => ({
  id: "probe", title: "", description: "", project: { variant: "validated" }, persona: "risk-analyst",
  utterance: Q,
  disruption: { supplier: "S1", start_week: 22, duration_weeks: 4 },
  arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925] } },
  ],
  expect: { outcome: "recommend", cards: 1, runs: 3, model_calls: 0 },
  ...o,
});
const show = (f: Flow, tag: string, full = true) => {
  console.log(`\n===== ${tag}`);
  for (const t of f.turns) {
    console.log(`--- ${t.kind} [${t.utterance ?? ""}] skill=${t.skill} outcome=${t.outcome} resume=${t.resume ?? ""} parts=${t.parts.map((p) => p.kind).join(",")} canDraft=${t.canDraft} tools=${t.tools.map((x) => x.name).join(",")}`);
    console.log(t.reply);
    if (t.brief && full) console.log("BRIEF", JSON.stringify({ o: t.brief.outcome, h: t.brief.headline, r: t.brief.reason, trust: t.brief.trust, kpi: t.brief.question.kpi, arms: t.brief.arms.map((a) => [a.label, a.verdict, a.value?.text, a.delta?.text, a.stated_cost?.text, a.recommended, a.meets_target]), next: t.brief.next_steps, assumptions: t.brief.assumptions, target: t.brief.question.target }));
    if (t.plan) console.log("PLAN", t.plan.status, JSON.stringify(t.plan.steps.map((s) => [s.id, s.status, s.note ?? "", s.ref ?? ""])));
  }
  console.log(`cards=${f.cards.length} runs=${f.runs.length} modelCalls=${f.modelCalls} plan=${JSON.stringify(f.planStatuses())} planStatus=${f.plan?.status} posted=${f.posted.length}`);
  console.log("runs:", JSON.stringify(f.runs.map((r) => ({ id: String(r.id).slice(-4), st: r.status, seed: r.seed, mv: r.model_validation_id ? "M" : null, ex: r.exploratory, po: r.protocol_overrides, reps: r.rep_count_target, pv: String(r.policy_version_id).slice(-2), dv: r.dataset_version_id ? String(r.dataset_version_id).slice(-2) : null }))));
  for (const c of f.cards) { const p = c.payload as Record<string, any>; console.log("card:", c.status, JSON.stringify({ title: c.title, type: p.experiment_type, arms: p.arms?.map((a: any) => a.label), ns: p.new_scenario?.name, h: p.new_scenario?.horizon_days, reps: p.replications, vm: p.validated_model_id, mode: p.run_mode, dev: p.deviations, proto: p.protocol, pv: p.policy_version_id, keys: Object.keys(p) })); }
};

const which = (Deno.env.get("PROBE") ?? "02").split(",");
const on = (id: string) => which.includes(id) || which.includes("all");
const go = async (id: string, fx: DfFixture, body: (f: Flow) => Promise<void>, full = true) => {
  if (!on(id)) return;
  const f = await Flow.start(fx);
  try { await body(f); show(f, id, full); } catch (e) { show(f, id + " THREW", full); console.log("THREW", e); } finally { f.close(); }
};
Deno.test(`probe ${which}`, () => withEnv(FLOW_ENV, async () => {
  await go("02", base({ arms: [
    { label: REFERENCE, worker_result: { already_done: true, reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { already_done: true, reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { already_done: true, reps: [0.905, 0.91, 0.925] } },
  ] }), async (f) => { await f.run(); });
  await go("03", base({ arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { already_done: true, reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925] } },
  ] }), async (f) => { await f.run(); });
  await go("04", base({ project: { variant: "no_model" }, arms: [
    { label: BASELINE, worker_result: { reps: [0.96, 0.97, 0.98, 0.97, 0.96] } },
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88, 0.87, 0.86] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98, 0.95, 0.95] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925, 0.91, 0.90] } },
  ] }), async (f) => { await f.ask(f.fixture.utterance); await f.ask("run it anyway as exploratory"); await f.finish(); });

  const pb = (name: string, cost: number | null, days = 14) => ({ name, cost_cap: cost, recovery_target_days: days });
  // 07: none resolved
  await go("07", base({ project: { variant: "validated", playbooks: [pb("Expedite Shipments", 50000, 10), pb("Activate Backup Supplier", 20000)] }, arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.88, 0.86, 0.90] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.85, 0.89, 0.87] } },
  ] }), async (f) => { await f.run(); const b = f.brief!; const st = b.next_steps.find((s) => s.id === "resolve"); if (st?.message) { await f.ask(st.message); } });
  await go("07b", base({ arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.90, 0.83, 0.881] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.83, 0.90, 0.879] } },
  ] }), async (f) => { await f.run(); });
  await go("08", base({ arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.82, 0.83, 0.835] } },
  ] }), async (f) => { await f.run(); });
  await go("09", base({ project: { variant: "validated", playbooks: [pb("Expedite Shipments", 30000, 10), pb("Activate Backup Supplier", 30000)] }, arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.93, 0.95, 0.94] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.94, 0.94, 0.95] } },
  ] }), async (f) => { await f.run(); });
  await go("10", base({ project: { variant: "validated", playbooks: [pb("Expedite Shipments", null, 10), pb("Activate Backup Supplier", 20000)] }, arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925] } },
  ] }), async (f) => { await f.run(); });
  await go("11", base({ arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { failed: true, error: "worker out of memory" } },
    { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925] } },
  ] }), async (f) => { await f.run(); const st = f.brief?.next_steps.find((s) => s.id === "retry"); if (st?.message) await f.ask(st.message); });
  await go("11b", base({ arms: [
    { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88] } },
    { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98] } },
    { label: "Activate Backup Supplier", worker_result: { failed: true, error: "worker out of memory" } },
  ] }), async (f) => { await f.run(); await f.ask(f.fixture.utterance); });
  await go("12", base({ project: { variant: "validated", quota_runs_today: 10 } }), async (f) => { await f.ask(f.fixture.utterance); const a = await f.approve(); console.log("APPLY", JSON.stringify(a)); await f.resume(); });
  await go("12b", base({ project: { variant: "validated", quota_runs_today: 8 } }), async (f) => { await f.ask(f.fixture.utterance); const a = await f.approve(); console.log("APPLY", a.ok, a.error); });
  await go("13", base({}), async (f) => { await f.ask(f.fixture.utterance); await f.reject(); await f.resume(); await f.ask(f.fixture.utterance); });
  await go("14", base({}), async (f) => { await f.run(); await f.resume(); await f.resume(); });
  for (const v of ["policy_drift", "data_drift"] as const) {
    for (const say of ["run as validated", "run as exploratory", "re-validate first"]) {
      await go(v === "policy_drift" ? "05" : "06", base({ project: { variant: v }, arms: [
        { label: BASELINE, worker_result: { reps: [0.96, 0.97, 0.98, 0.97, 0.96] } },
        { label: REFERENCE, worker_result: { reps: [0.86, 0.87, 0.88, 0.87, 0.86] } },
        { label: "Expedite Shipments", worker_result: { reps: [0.94, 0.96, 0.98, 0.95, 0.95] } },
        { label: "Activate Backup Supplier", worker_result: { reps: [0.905, 0.91, 0.925, 0.91, 0.90] } },
      ] }), async (f) => { await f.ask(f.fixture.utterance); await f.ask(say); await f.finish(); }, false);
    }
  }
}));
