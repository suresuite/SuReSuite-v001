// The conversation of the LLM clip: four questions, answered by the chat's own skills on this machine. No word and no
// number of an answer is written here. It is the project of eval/harness/demo_thread.ts (a LOCAL COPY of the demo
// project; its Validated Model is a local row, not a platform record), with two differences: it has no recovery
// playbooks, so question 2 compares the planning agents with no response, and question 3 reads that same agents arm.
// Question 2 is asked twice: before its runs exist (the card to approve) and after them (the result).
//   python3 pi/film/run.py <runs.json>, then from supabase/functions/project-ai-chat/eval:
//   deno run -A --config deno.json --no-check <this file> <runs.json>
const REPO = new URL("../../../../../../", import.meta.url), CHAT = new URL("supabase/functions/project-ai-chat/", REPO).href;
const { DESIGNER } = await import(`${CHAT}eval/harness/decision_fixture.ts`);
for (const [k, v] of Object.entries({ ...DESIGNER, CHAT_STORE_ENABLED: "true", PLAN_TOOL_ENABLED: "true" })) Deno.env.set(k, v as string);
const { demoProject, QUESTIONS, RUN } = await import(`${CHAT}eval/harness/demo_thread.ts`);
const { makeStubDb } = await import(`${CHAT}eval/harness/stub_db.ts`);
const { matchSkill } = await import(`${CHAT}skills/index.ts`);
const { runSkillTurn } = await import(`${CHAT}skills/runner.ts`);
const { makeRequestBudget } = await import(`${CHAT}budgets.ts`);
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const [baseline, noResponse, study, inspection, ...invest]: Row[] = JSON.parse(await Deno.readTextFile(Deno.args[0]));
const { tables, rpcs }: { tables: Record<string, Row[]>; rpcs: Row } = await demoProject();
const P = tables.projects[0].id, STUDY = "a9e27500-0000-4000-8000-000000000001", SCENARIO = "5ce00000-0000-4000-8000-000000000020";
const keep = [RUN.baseline, RUN.no_recovery, RUN.agents], runs = tables.simulation_runs.filter((r) => keep.includes(r.id));
const scenarios = tables.scenarios.filter((s) => runs.some((r) => r.scenario_id === s.id));
const messages = runs.find((r) => r.id === RUN.agents)!, { inspection: _, ...arm } = inspection.scenario;
messages.aggregate_kpis = inspection.aggregate_kpis;
Object.assign(scenarios.find((s) => s.id === messages.scenario_id)!, arm);
// The studies of the film have 30 replications (run.py says why), so the baseline and the local model have them too.
let run_replications = tables.run_replications;
for (const [id, made] of [[RUN.baseline, baseline], [RUN.no_recovery, noResponse]] as Array<[string, Row]>) {
  const r = runs.find((x) => x.id === id)!;
  Object.assign(r, { rep_count_target: made.rep_count_done, rep_count_done: made.rep_count_done, aggregate_kpis: made.aggregate_kpis });
  scenarios.find((s) => s.id === r.scenario_id)!.replications = made.rep_count_done;
  run_replications = [...run_replications.filter((x) => x.run_id !== id), ...made.replications.map((x: Row) => ({ run_id: id, rep_index: x.rep_index, status: "done", kpis: x.kpis }))];
}
for (const m of tables.model_validations) Object.assign(m, { recommended_replications: baseline.rep_count_done, protocol: { ...m.protocol, replications: baseline.rep_count_done } });
rpcs.run_decision_trace = () => ({ run_id: RUN.agents, expired: false, ...inspection.decision_trace });
const before: Record<string, Row[]> = { ...tables, run_replications, scenarios, recovery_playbooks: [], simulation_runs: runs.filter((r) => r.id === RUN.baseline) };
const after: Record<string, Row[]> = {
  ...before, scenarios: [...scenarios, { ...study.scenario, id: SCENARIO, project_id: P, name: study.label, created_at: 0 }],
  simulation_runs: [...runs, {
    ...runs.find((r) => r.id === RUN.no_recovery), id: STUDY, scenario_id: SCENARIO, scenario_hash: "scenario-study",
    rep_count_done: study.rep_count_done, aggregate_kpis: study.aggregate_kpis,
  }],
  run_replications: [...run_replications, ...study.replications.map((r: Row) => ({ run_id: STUDY, rep_index: r.rep_index, status: "done", kpis: r.kpis }))],
};

// Question 4: after question 2, the project saves two playbooks of its own, each with a budget of 5,000 euros. The button of
// the answer then asks for the comparison: first the card, then the same question with its runs finished.
const FOLLOW = "How do I mitigate a S-PRINT outage for 9 weeks from week 26 with the planning agents and a budget of \u20ac5000?";
const uuid = (p: string, n: number) => `${p}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const saved = invest.filter((r) => r.scenario.recovery_overrides.cost_cap).map((r, i) => ({ id: uuid("91a7b0ff", i), project_id: P, is_system: false, name: r.label, config: r.scenario.recovery_overrides }));
const planned: Record<string, Row[]> = { ...after, recovery_playbooks: saved };
const compared: Record<string, Row[]> = {
  ...planned, scenarios: [...after.scenarios, ...invest.map((r, i) => ({ ...r.scenario, id: uuid("5ce0005e", i), project_id: P, name: r.label, created_at: 0 }))],
  simulation_runs: [...after.simulation_runs, ...invest.map((r, i) => ({
    ...runs.find((x) => x.id === RUN.no_recovery), id: uuid("1abe1000", i), scenario_id: uuid("5ce0005e", i), scenario_hash: `scenario-invest-${i}`,
    disruption_schedule: r.scenario.disruption_schedule, rep_count_done: r.rep_count_done, aggregate_kpis: r.aggregate_kpis,
  }))],
  run_replications: [...after.run_replications, ...invest.flatMap((r, i) => r.replications.map((x: Row) => ({ run_id: uuid("1abe1000", i), rep_index: x.rep_index, status: "done", kpis: x.kpis })))],
};

const thread: Row[] = [];
const say = (role: string, content: string, parts: unknown[] = []) => thread.push({ role, content, parts });
async function ask(utterance: string, project: Record<string, Row[]>, outcome: string) {
  const history = thread.map(({ role, content }) => ({ role, content })), hit = matchSkill({ utterance, history });
  const ctx = {
    projectId: P, userId: "22222222-2222-4222-8222-222222222222", supabase: makeStubDb(project, rpcs),
    draft: { userEmail: "user@example.com", threadId: "33333333-3333-4333-8333-333333333333", modelCode: "none", providerCode: "none", canProposals: true, utterance },
  };
  const t = await runSkillTurn({
    skill: hit.skill, match: hit.match, input: hit.input, opts: { canDraft: true, enabledAgents: ["experiment-designer"] },
    ctx, modelId: "none", personaId: null, budget: makeRequestBudget(), verifierOn: false, projectId: P,
  });
  if (t.result.outcome !== outcome) throw new Error(`"${utterance}" gives ${t.result.outcome}, the film needs ${outcome}: ${t.reply}`);
  return t;
}
for (const [i, q] of QUESTIONS.entries()) {
  const card = i === 1 ? await ask(q, before, "proposed") : null, t = await ask(q, i === 3 ? planned : after, i === 0 ? "described" : "answered");
  say("user", q);
  if (card) say("assistant", card.reply, card.result.parts);
  say("assistant", t.reply, t.result.parts);
}
if (!JSON.stringify(thread.at(-1)!.parts).includes(JSON.stringify(FOLLOW))) throw new Error("the answer has no button with the follow-up question");
const draft = await ask(FOLLOW, planned, "proposed"), found = await ask(FOLLOW, compared, "answered");
say("user", FOLLOW);
say("assistant", draft.reply, draft.result.parts);
say("assistant", found.reply, found.result.parts);
await Deno.writeTextFile(new URL("thread.json", import.meta.url), JSON.stringify({ cards: tables.proposals, messages: thread }, null, 1) + "\n");
for (const m of thread) console.log(`${m.role}: ${m.content}\n`);
