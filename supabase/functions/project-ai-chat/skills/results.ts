// M3 Results brief and compare (ai-agents.md §26.3). "What did the last run
// show?", "results of run 3166d661", "compare run A and B".
//
// Every number is a persisted run value (T1). A comparison is PAIRED only
// when the two runs share the seed, the replication count and the policy
// version — the CRN conditions — and otherwise says it is descriptive and
// why (§9.3's rule, the comparability.ts posture: still compared, labelled).

import { callTool, dbOf, fmt, followedModelId, intervalText, runKindLabel, loadRecentRuns, loadRepKpis, loadRun, orderKpis, pairedDelta, runCi, scalarKpis, signed, type RunRow, type Skill, type SkillInput, type SkillResult, pairingOf } from "./common.ts";

import { ANSWER_CARD_VERSION, type AnswerCardData, type AnswerChart, type AnswerTone } from "../../_shared/answerCard.ts";
import { chooseForm } from "../../_shared/answerForm.ts";
import type { BriefAction, BriefStep } from "../../_shared/decisionBrief.ts";
import { answerPart, answerPersona, methodSummary } from "./answer.ts";
import { kpiHeading } from "./vocabulary.ts";
import { LOWER_IS_BETTER, mean } from "./common.ts";

/** The weekly series the results card draws: orders delivered. */
export const SERIES_KEY = "fill_rate";
const DAYS_PER_WEEK = 7;

/** One weekly series of a run, as the mean over its finished replications.
 * Weeks count from 1. Empty when the run stored no series. */
export async function weeklyMean(db: ReturnType<typeof dbOf>, runId: string, key: string): Promise<Array<{ week: number; raw: number }>> {
  const rows: number[][] = [];
  try {
    const { data } = await db.from("run_replications").select("rep_index,status,time_series").eq("run_id", runId).limit(500);
    for (const r of (data ?? []) as Array<Record<string, unknown>>) {
      const st = String(r.status ?? "done");
      if (st !== "done" && st !== "completed") continue;
      const xs = ((r.time_series ?? {}) as Record<string, unknown>)[key];
      if (Array.isArray(xs) && xs.length > 0) rows.push(xs.map((v) => Number(v)));
    }
  } catch { /* no series: the card is figures and a table */ }
  if (rows.length === 0) return [];
  const n = Math.min(...rows.map((r) => r.length));
  const out: Array<{ week: number; raw: number }> = [];
  for (let w = 0; w < n; w++) {
    const xs = rows.map((r) => r[w]).filter((v) => Number.isFinite(v));
    if (xs.length > 0) out.push({ week: w + 1, raw: mean(xs) });
  }
  return out;
}

/** The first disruption of a run as a span of weeks, or null. */
function disruptionBand(run: RunRow): { from: number; to: number; text: string } | null {
  const e = (run.disruption_schedule ?? [])[0];
  if (!e) return null;
  const n = (v: unknown) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
  const from = n(e.start_week) ?? (n(e.start_day) !== null ? Math.floor(n(e.start_day)! / DAYS_PER_WEEK) : null);
  const len = n(e.duration_weeks) ?? (n(e.duration_days) !== null ? Math.ceil(n(e.duration_days)! / DAYS_PER_WEEK) : null);
  if (from === null || len === null || len <= 0) return null;
  const target = String(e.target ?? "").replace(/^(?:node|supplier):/, "");
  return { from, to: from + len - 1, text: target ? `${target} disrupted` : "Disruption" };
}

const trustOf = (run: RunRow, kind: string): AnswerCardData["trust"] =>
  followedModelId(run)
    ? { state: "model", text: `Run ${run.id.slice(0, 8)}: ${kind}, ${run.rep_count_done} replications${run.code_version ? `, engine ${run.code_version}` : ""}.` }
    : { state: "exploratory", text: `Run ${run.id.slice(0, 8)}: ${kind}, ${run.rep_count_done} replications${run.code_version ? `, engine ${run.code_version}` : ""}.` };

const RESULTS_WORDS =
  /\b(what\s+did\s+(?:the|my|our)\s+(?:last|latest|recent|previous)?\s*(?:run|simulation)s?\s+(?:show|say|find)|(?:results?|kpis?|outcome)\s+of\s+(?:the\s+|my\s+)?(?:last\s+|latest\s+)?(?:run|simulation)|summari[sz]e\s+(?:the\s+|my\s+)?(?:last\s+|latest\s+)?(?:run|simulation)|compare\s+(?:the\s+)?(?:last\s+two\s+)?runs?|(?:last|latest)\s+run(?:'s)?\s+results?)\b/i;
const RUN_REF = /\b([0-9a-f]{8})(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\b/gi;

interface ResultsMatch {
  compare: boolean;
  refs: string[];
}

async function scenarioName(db: ReturnType<typeof dbOf>, id: string | null): Promise<string> {
  if (!id) return "(no scenario)";
  try {
    const { data } = await db.from("scenarios").select("name").eq("id", id).maybeSingle();
    return String((data as Record<string, unknown> | null)?.name ?? id.slice(0, 8));
  } catch {
    return id.slice(0, 8);
  }
}

export const resultsSkill: Skill = {
  id: "results",
  drafts: false,
  describe: "briefs a finished run's KPIs with their intervals, or compares two runs (paired when they share random numbers)",
  example: "what did the last run show?  ·  compare runs 3166d661 and f09136d8",
  recognize(input: SkillInput): ResultsMatch | null {
    const refs = [...input.utterance.matchAll(RUN_REF)].map((m) => m[0].toLowerCase());
    const compare = /\bcompare\b/i.test(input.utterance) && (refs.length >= 2 || /\bruns\b/i.test(input.utterance));
    if (!RESULTS_WORDS.test(input.utterance) && !(compare && refs.length >= 2)) return null;
    return { compare, refs };
  },
  async run(ctx, match): Promise<SkillResult> {
    const m = match as ResultsMatch;
    const db = dbOf(ctx);
    const calls: SkillResult["calls"] = [];
    const recent = (await loadRecentRuns(db, ctx.projectId, 30)).filter((r) => r.status === "done");
    const byRef = async (ref: string): Promise<RunRow | null> =>
      ref.length > 8 ? await loadRun(db, ctx.projectId, ref) : recent.find((r) => r.id.startsWith(ref)) ?? null;

    const picked: RunRow[] = [];
    for (const ref of m.refs) {
      const r = await byRef(ref);
      if (r && !picked.some((p) => p.id === r.id)) picked.push(r);
    }
    const want = m.compare ? 2 : 1;
    for (const r of recent) {
      if (picked.length >= want) break;
      if (!picked.some((p) => p.id === r.id)) picked.push(r);
    }
    if (picked.length === 0) {
      return { reply: "There are no finished runs on this project yet. Run a scenario in the Simulation Lab (or ask me a what-if) first.", parts: [], calls, outcome: "no_runs" };
    }
    // Record the read (citations + telemetry) through the registered handler.
    for (const r of picked) await callTool(calls, ctx, "get_run_results", { run_id: r.id });

    if (!m.compare || picked.length < 2) {
      const r = picked[0];
      const kpis = scalarKpis(r);
      const keys = orderKpis(kpis.keys());
      const name = await scenarioName(db, r.scenario_id);
      const rows = keys.map((k) => [k, fmt(kpis.get(k)), runCi(r, k) === null ? "—" : `± ${fmt(runCi(r, k))}`]);
      const head = keys[0];
      // Section 32: figures for the headline KPIs, the weekly line when the
      // run stored one, the full table one switch away.
      const kind = await runKindLabel(db, r);
      const series = head ? await weeklyMean(db, r.id, SERIES_KEY) : [];
      const form = chooseForm({ kind: "series", points: series.length });
      const table = { title: "Every KPI of the run", columns: ["KPI", "Mean", "95% CI"], rows: rows.map((x) => x.map(String)) };
      const chart: AnswerChart | null = form === "line"
        ? {
          form: "line", title: `${kpiHeading(SERIES_KEY)} by week`, series: kpiHeading(SERIES_KEY),
          points: series.map((p) => ({ ...p, text: fmt(p.raw) })), band: disruptionBand(r),
          caption: `Mean of ${r.rep_count_done} replications, week by week.`,
        }
        : null;
      const steps: BriefAction[] = [{ id: "lab", label: "Open in Simulation Lab", kind: "link", href: `/simulation-lab?run=${r.id}`, primary: true }];
      const method: BriefStep[] = [
        { id: "read", label: "Read the finished run", detail: `run ${r.id.slice(0, 8)}`, status: "done" },
        series.length
          ? { id: "series", label: "Averaged the weekly series over the replications", detail: `${series.length} weeks`, status: "done" }
          : { id: "series", label: "Looked for a weekly series", detail: "the run stored none", status: "skipped" },
      ];
      const card: AnswerCardData | null = head
        ? {
          version: ANSWER_CARD_VERSION, skill: "results", label: "Run results", context: `scenario "${name}"`, persona: null,
          headline: `${kpiHeading(head)}: ${fmt(kpis.get(head))}${runCi(r, head) !== null ? ` ± ${fmt(runCi(r, head))}` : ""}.`,
          reason: null, interpretation: null,
          figures: keys.slice(0, 3).map((k) => ({ label: kpiHeading(k), text: fmt(kpis.get(k)), sub: runCi(r, k) === null ? null : `± ${fmt(runCi(r, k))} (95%)` })),
          chart, table, trust: trustOf(r, kind), next_steps: steps, method, method_summary: methodSummary(method, 1),
          assumptions: ["Every figure is a stored value of this run; nothing is recomputed."],
          runs: [{ id: r.id, label: name }],
        }
        : null;
      const answer = answerPart(card, "results");
      if (answer) {
        return {
          reply: `Run ${r.id.slice(0, 8)} (scenario "${name}", ${r.rep_count_done} replications, ${kind}${r.code_version ? `, engine version ${r.code_version}` : ""}): ` +
            `${head} ${fmt(kpis.get(head))}${runCi(r, head) !== null ? ` ± ${fmt(runCi(r, head))}` : ""}.`,
          parts: [answer], calls, outcome: "brief",
          interpretation: `[internal handoff — this is not a user message]\nRun ${r.id} results:\n${rows.map((x) => x.join(" ")).join("\n")}\n` +
            `Write 1-2 sentences on what these results say for the user. Use ONLY these numbers; name the run id once.`,
        };
      }
      return {
        reply: `Run ${r.id.slice(0, 8)} (scenario "${name}", ${r.rep_count_done} replications, ${await runKindLabel(db, r)}${r.code_version ? `, engine version ${r.code_version}` : ""}): ` +
          (head ? `${head} ${fmt(kpis.get(head))}${runCi(r, head) !== null ? ` ± ${fmt(runCi(r, head))}` : ""}.` : "no KPIs were recorded."),
        parts: rows.length ? [{ kind: "table", data: { columns: ["KPI", "Mean", "95% CI"], rows } }] : [],
        calls,
        outcome: "brief",
        interpretation: head
          ? `[internal handoff — this is not a user message]\nRun ${r.id} results:\n${rows.map((x) => x.join(" ")).join("\n")}\n` +
            `Write 1-2 sentences on what these results say for the user. Use ONLY these numbers; name the run id once.`
          : null,
      };
    }

    const [a, b] = picked;
    const { paired, why } = pairingOf(a, b);
    const ka = scalarKpis(a);
    const kb = scalarKpis(b);
    const keys = orderKpis([...ka.keys()].filter((k) => kb.has(k)));
    const ra = paired ? await loadRepKpis(db, a.id) : new Map();
    const rb = paired ? await loadRepKpis(db, b.id) : new Map();
    const rows = keys.map((k) => {
      const d = paired && ra.get(k) && rb.get(k) ? pairedDelta(rb.get(k)!, ra.get(k)!) : null;
      return [k, fmt(ka.get(k)), fmt(kb.get(k)), d ? intervalText(d) : signed((kb.get(k) ?? 0) - (ka.get(k) ?? 0))];
    });
    const [na, nb] = [await scenarioName(db, a.scenario_id), await scenarioName(db, b.scenario_id)];
    const kinds = followedModelId(a) === followedModelId(b)
      ? ` Both: ${await runKindLabel(db, a)}.`
      : ` Run ${a.id.slice(0, 8)}: ${await runKindLabel(db, a)}; run ${b.id.slice(0, 8)}: ${await runKindLabel(db, b)}.`;
    // Section 32: two values of one measure are a pair.
    const top = keys[0];
    const va = top ? ka.get(top) ?? null : null;
    const vb = top ? kb.get(top) ?? null : null;
    let pair: { kind: "answer"; data: AnswerCardData } | null = null;
    if (top && va !== null && vb !== null && chooseForm({ kind: "pair" }) === "pair") {
      const diff = vb - va;
      const worse = LOWER_IS_BETTER.test(top) ? diff > 0 : diff < 0;
      const tone: AnswerTone = diff === 0 ? "rest" : worse ? "loss" : "pick";
      const deltaText = String(rows[0][3]);
      const method: BriefStep[] = [
        { id: "read", label: "Read the two finished runs", detail: `${a.id.slice(0, 8)} and ${b.id.slice(0, 8)}`, status: "done" },
        paired
          ? { id: "pair", label: "Paired the replications", detail: "same seed, replication count and policy version", status: "done" }
          : { id: "pair", label: "Replications not paired", detail: why, status: "skipped" },
      ];
      const one = followedModelId(a) && followedModelId(b);
      pair = answerPart({
        version: ANSWER_CARD_VERSION, skill: "results", label: "Run comparison", context: paired ? "paired" : "descriptive", persona: null,
        // Two runs of one scenario are told apart by their ids.
        headline: na === nb
          ? `${kpiHeading(top)}: ${fmt(va)} in run ${a.id.slice(0, 8)}, ${fmt(vb)} in run ${b.id.slice(0, 8)}.`
          : `${kpiHeading(top)}: ${fmt(va)} in "${na}", ${fmt(vb)} in "${nb}".`,
        reason: paired ? null : `The difference is descriptive, not paired: ${why}.`,
        interpretation: null,
        figures: [],
        chart: {
          form: "pair", title: kpiHeading(top),
          bars: [
            { label: `${na} · ${a.id.slice(0, 8)}`, text: fmt(va), raw: va, tone: "rest", note: null },
            { label: `${nb} · ${b.id.slice(0, 8)}`, text: fmt(vb), raw: vb, tone, note: null },
          ],
          change: { label: paired ? "Difference (paired, 95%)" : "Difference (descriptive)", text: deltaText, tone },
          caption: `Second run against the first${paired ? ", replication by replication" : ""}.`,
        },
        table: { title: "Every shared KPI", columns: ["KPI", `Run ${a.id.slice(0, 8)}`, `Run ${b.id.slice(0, 8)}`, paired ? "Δ (paired, 95% CI)" : "Δ (descriptive)"], rows: rows.map((x) => x.map(String)) },
        trust: one
          ? { state: "model", text: `Runs ${a.id.slice(0, 8)} and ${b.id.slice(0, 8)}.${kinds}` }
          : { state: "exploratory", text: `Runs ${a.id.slice(0, 8)} and ${b.id.slice(0, 8)}; at least one is exploratory.${kinds}` },
        next_steps: [{ id: "lab", label: "Open in Simulation Lab", kind: "link", href: `/simulation-lab?run=${b.id}`, primary: true }],
        method, method_summary: methodSummary(method, 2),
        assumptions: ["Every figure is a stored value of the two runs."],
        runs: [{ id: a.id, label: na }, { id: b.id, label: nb }],
      }, "results");
    }
    return {
      reply: `Comparing run ${a.id.slice(0, 8)} ("${na}") with run ${b.id.slice(0, 8)} ("${nb}"): ` +
        (paired
          ? "they share the seed, replication count and policy version, so the differences below are paired with 95% intervals."
          : `the difference is DESCRIPTIVE, not paired — ${why}. Re-run one on the other's settings for a like-for-like comparison.`) + kinds,
      parts: pair ? [pair] : rows.length
        ? [{ kind: "table", data: { columns: ["KPI", `Run ${a.id.slice(0, 8)}`, `Run ${b.id.slice(0, 8)}`, paired ? "Δ (paired, 95% CI)" : "Δ (descriptive)"], rows } }]
        : [],
      calls,
      outcome: paired ? "compared_paired" : "compared_descriptive",
    };
  },
};
