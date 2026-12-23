// M8 Explain a result (ai-agents.md §26.3). "Why did fill rate drop at
// week 24?" — answered from what the run RECORDED: its disruption schedule
// (stamped at dispatch), its warm-up, and its KPIs against the matching
// no-disruption baseline run. WHICH decision was taken is in the run's
// decision traces, which an inspection run (one replication, computed on the
// server) records: when the run has one with coordinating-agent records, the
// skill reads them with get_agent_conversation and lists them, each with its
// citable ref; when it has none, it says the true reason. Either way the
// timeline part stays labelled a timeline explanation, never a causal one -
// this skill writes no sentence about why an agent decided anything.

import { pyRound } from "../whatIf.ts";
import { agentConversationState } from "../traceTools.ts";
import {
  callTool,
  dbOf,
  fmt,
  loadRecentRuns,
  loadRun,
  orderKpis,
  scalarKpis,
  signed,
  type RunRow,
  type Skill,
  type SkillInput,
  type SkillResult,
  runKindLabel,
} from "./common.ts";

const EXPLAIN_WORDS =
  /\bwhy\s+(?:did|does|is|was|were|do)\b[^?]*\b(fill\s*rate|service|backlog|stock[-\s]?outs?|lost\s+sales|cost|revenue|profit|ttr|tts|drop\w*|fall\w*|fell|spik\w*|ris\w*|rose|low|high|bad|worse)\b/i;

/** A bare "why?" (or "why is that?") right after an answer that measured a
 * run: it asks about THAT answer, so it is the explain skill's (DF-23). */
const BARE_WHY = /^\s*(?:and\s+|but\s+|so\s+)?why(?:\s+(?:is\s+that|was\s+that|so|that|not))?\s*[?.!]*\s*$/i;

/** A whole run id, as the brief's explain step names it. */
const FULL_RUN_ID = /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i;

/** The run the previous answer measured, by its printed handle: the run "with
 * no response" a decision names, else the first run it names that is not the
 * baseline it was measured against. */
function runOfPriorAnswer(history: SkillInput["history"]): string | null {
  const prior = [...history].reverse().find((h) => h.role === "assistant")?.content ?? "";
  const noResponse = /with no response \(run ([0-9a-f]{8})\)/i.exec(prior);
  if (noResponse) return noResponse[1].toLowerCase();
  for (const m of prior.matchAll(/(baseline, )?\brun ([0-9a-f]{8})/gi)) if (!m[1]) return m[2].toLowerCase();
  return null;
}

/** Is a run's disruption KNOWN to be none? A run row stamped since §27 says
 * so itself; an older row with no stamp is read through its scenario. An
 * unstamped row is never assumed undisrupted - that read a legacy OUTAGE run
 * as the baseline and printed "0.87 vs 0.87 with no disruption" (N8). */
async function undisrupted(db: ReturnType<typeof dbOf>, r: RunRow): Promise<boolean> {
  if (Array.isArray(r.disruption_schedule)) return r.disruption_schedule.length === 0;
  if (!r.scenario_id) return false;
  try {
    const { data } = await db.from("scenarios").select("id,disruption_schedule").eq("id", r.scenario_id).maybeSingle();
    const sched = (data as { disruption_schedule?: unknown } | null)?.disruption_schedule;
    return Array.isArray(sched) && sched.length === 0;
  } catch {
    return false;
  }
}

/** The run's no-disruption counterpart. A run that followed a Validated
 * Model is measured against that model's own no-disruption evidence run -
 * the baseline the study's brief measured against, so the two answers agree
 * (section 30.5 DF-01, DF-23). Otherwise: a finished run of the same policy
 * version whose disruption is known to be none. */
async function baselineOf(db: ReturnType<typeof dbOf>, run: RunRow, runs: RunRow[]): Promise<RunRow | undefined> {
  if (run.model_validation_id) {
    try {
      const { data } = await db.from("model_validations").select("id,evidence_run_id").eq("id", run.model_validation_id).maybeSingle();
      const ev = String((data as { evidence_run_id?: unknown } | null)?.evidence_run_id ?? "");
      const hit = runs.find((r) => r.id === ev && r.id !== run.id);
      if (hit && await undisrupted(db, hit)) return hit;
    } catch { /* fall through to the version's own baseline */ }
  }
  for (const r of runs) {
    if (r.id === run.id || r.policy_version_id !== run.policy_version_id) continue;
    if (await undisrupted(db, r)) return r;
  }
  return undefined;
}

function targetLabel(t: unknown): string {
  const s = String(t ?? "");
  if (s === "node:plant" || s === "plant") return "the plant";
  return s.includes(":") ? s.slice(s.indexOf(":") + 1) : s;
}

export const explainSkill: Skill = {
  id: "explain",
  drafts: false,
  describe: "explains a result from the run's own timeline — warm-up, the disruption window, recovery — against the no-disruption baseline",
  example: "why did fill rate drop at week 24 in the last run?",
  recognize(input: SkillInput) {
    if (BARE_WHY.test(input.utterance)) {
      const ref = runOfPriorAnswer(input.history);
      return ref ? { week: null, ref } : null;
    }
    if (!EXPLAIN_WORDS.test(input.utterance)) return null;
    const wk = input.utterance.match(/\bweek\s*#?\s*(\d{1,3})\b/i);
    // A whole run id is that run and no other (the brief's explain step names
    // one, WP D.4); a typed head is the newest finished run it starts.
    const full = input.utterance.match(FULL_RUN_ID);
    const ref = full ? null : input.utterance.match(/\b([0-9a-f]{8})\b/i);
    return {
      week: wk ? Number(wk[1]) : null,
      ref: full ? full[1].toLowerCase() : ref ? ref[1].toLowerCase() : null,
      exact: !!full,
    };
  },
  async run(ctx, match): Promise<SkillResult> {
    const m = match as { week: number | null; ref: string | null; exact?: boolean };
    const calls: SkillResult["calls"] = [];
    const runs = (await loadRecentRuns(dbOf(ctx), ctx.projectId, 30)).filter((r) => r.status === "done");
    let run: RunRow | undefined;
    if (m.ref && m.exact) {
      const one = runs.find((r) => r.id === m.ref) ?? await loadRun(dbOf(ctx), ctx.projectId, m.ref);
      if (!one || one.status !== "done") {
        return {
          reply: `Run ${m.ref} is not a finished run of this project, so there is nothing of it to explain.`,
          parts: [], calls, outcome: "no_runs",
        };
      }
      run = one;
    } else {
      run = m.ref ? runs.find((r) => r.id.startsWith(m.ref!)) : runs[0];
    }
    if (!run) {
      return { reply: "There's no finished run to explain yet.", parts: [], calls, outcome: "no_runs" };
    }
    await callTool(calls, ctx, "get_run_results", { run_id: run.id });
    // §27 row 13: say what kind of result is being explained.
    const kind = await runKindLabel(dbOf(ctx), run);
    const schedule = run.disruption_schedule ?? [];
    const warm = run.warmup_detected_at;
    const events = schedule.map((e) => {
      const s = Math.max(1, pyRound(Number(e.start_day ?? 0) / 7));
      const d = Math.max(1, pyRound(Number(e.duration_days ?? 0) / 7));
      const mag = Number(e.magnitude_pct ?? 100);
      return { target: targetLabel(e.target), start: s, end: s + d - 1, effect: mag >= 100 ? "outage" : `${mag}% capacity cut` };
    });

    // Where the asked week sits on the run's own timeline.
    let place = "";
    if (m.week !== null) {
      const w = m.week;
      const hit = events.find((e) => w >= e.start && w <= e.end);
      const after = events.filter((e) => w > e.end).sort((a, b) => b.end - a.end)[0];
      if (warm !== null && w < warm) {
        place = `Week ${w} is inside the warm-up (the engine measured from week ${warm}), so no KPI counts it — it is the model filling its pipelines, not a result.`;
      } else if (hit) {
        place = `Week ${w} is inside the disruption: ${hit.target} ${hit.effect}, weeks ${hit.start}–${hit.end}. Supply from it stops or slows, so stock drains and orders backlog until it ends.`;
      } else if (after) {
        place = `Week ${w} is ${w - after.end} week(s) after the disruption on ${after.target} ended (week ${after.end}) — the recovery tail, while delayed orders arrive and the backlog clears.`;
      } else if (events.length) {
        place = `Week ${w} is before the first disruption (week ${Math.min(...events.map((e) => e.start))}), so the run is in its normal regime then; a drop there comes from demand variability, not the event.`;
      } else {
        place = `This run has no disruption, so a dip at week ${w} is ordinary demand and supply variability.`;
      }
    }

    // The run against its no-disruption counterpart: same policy version and
    // seed, empty schedule — the impact the disruption caused.
    const baseline = await baselineOf(dbOf(ctx), run, runs);
    const k = scalarKpis(run);
    const keys = orderKpis(k.keys(), 4);
    const kb = baseline ? scalarKpis(baseline) : null;
    const impact = kb
      ? keys.filter((key) => kb.has(key)).map((key) => `${key} ${fmt(k.get(key))} vs ${fmt(kb.get(key))} with no disruption (${signed((k.get(key) ?? 0) - (kb.get(key) ?? 0))})`).join("; ")
      : "";
    const timeline = events.length
      ? `Run ${run.id.slice(0, 8)} (${kind}) simulated ${events.map((e) => `${e.target} ${e.effect}, weeks ${e.start}–${e.end}`).join("; ")}` +
        `${warm !== null ? `, measured from week ${warm}` : ""}.`
      : `Run ${run.id.slice(0, 8)} (${kind}) has no disruption.`;
    // What the run's coordinating agents said and did, when the run recorded
    // it - and the true reason when it did not.
    const parts: SkillResult["parts"] = [];
    const state = await agentConversationState(ctx, run, m.week);
    let traces: string;
    if (state.reason) {
      traces = `Which policy decision caused each change needs the run's decision traces, and none can be read for this run: ${state.reason}.`;
    } else if (state.inWeek === 0) {
      traces = `The run's decision traces hold ${state.rows} messages and outcomes of its coordinating agents, none of them in week ${m.week}.`;
    } else {
      const env = await callTool(calls, ctx, "get_agent_conversation", { run_id: run.id, ...(m.week !== null ? { week: m.week } : {}) });
      const data = env.kind === "table" ? env.data as { columns: string[]; rows: unknown[][] } : null;
      if (data && data.rows.length > 0) {
        parts.push({ kind: "table", data: { columns: data.columns, rows: data.rows } });
        const first = String(data.rows[0][0]);
        const last = String(data.rows[data.rows.length - 1][0]);
        traces = `The run's decision traces record what its coordinating agents said and did${m.week !== null ? ` in week ${m.week}` : ""}: ` +
          `${state.inWeek} messages and outcomes${data.rows.length < state.inWeek ? `, the first ${data.rows.length} listed below` : ", listed below"} ` +
          `(${first === last ? `[${first}]` : `[${first}] to [${last}]`}). These agents follow fixed rules. ` +
          `Ask about one week, one agent or one act to narrow the list.`;
      } else {
        traces = "Which policy decision caused each change needs the run's decision traces, and they could not be read just now.";
      }
    }
    return {
      reply: [
        timeline,
        place,
        impact ? `Across the run: ${impact} (descriptive; run ${baseline!.id.slice(0, 8)} is the baseline).` : "",
        `This is a timeline explanation from what the run recorded. ${traces} The week-by-week chart is in the Simulation Lab's results.`,
      ].filter(Boolean).join(" "),
      parts,
      calls,
      outcome: m.week !== null ? "placed" : "timeline",
    };
  },
};
