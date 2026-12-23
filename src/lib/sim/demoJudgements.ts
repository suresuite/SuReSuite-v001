// The two thinking moments of the story (docs/demo/storyline.md §5b): what the
// risk manager and the planning lead said, read from the study's recording
// (`llm_strategist` in control-tower.json, written by
// scsim/scripts/control_tower_llm.py). Nothing here writes an answer.
//
// While the recording is a FIXTURE the answers are hand-made examples, and every
// judgement carries `example: true`; a surface that shows one must say
// "example, not a recorded model answer" (EXAMPLE_LABEL) beside it.

import { firm } from "@/lib/sim/demoStory";
import type { Act } from "@/lib/sim/decisionTrace";
import { formatMoney } from "@/lib/sim/money";
import raw from "../../../docs/research/control-tower.json";

export const EXAMPLE_LABEL = "Example, not a recorded model answer";

interface RiskAnswer {
  severity: string; likelihood: string; onset_weeks: number;
  duration_weeks_low: number; duration_weeks_high: number; exposed_suppliers: string[]; reasoning: string;
}
interface LeadAnswer { settings: Record<string, unknown>; reasoning: string }
interface Decision {
  id: string; role: "risk_manager" | "planning_lead"; week: number; hash: string;
  answer: RiskAnswer | LeadAnswer | null; rejected_by_schema: string | null;
}
interface TestCount { runs: number; used: number; worse_so_default_kept: number; no_difference: number }
interface WorldRow {
  key: string;
  simulator_test: Record<string, TestCount>;
  briefed_replication_test: Record<string, { used: boolean; strategy_score: number; plan_in_force_score: number }>;
}
export interface Strategist {
  fixture: boolean; note: string; model: string | null; recording: string;
  briefed_on_replication: number; moments: number[]; menu: string[];
  decisions: Decision[]; worlds: WorldRow[];
}

export const strategist = (raw as unknown as { llm_strategist: Strategist }).llm_strategist;

/** Plain words for the settings on the planning lead's menu. */
export const SETTING_WORDS: Record<string, (v: unknown) => string> = {
  overtime: (v) => (v ? "allow overtime" : "no overtime"),
  pushout: (v) => (v ? "ask customers to take orders later" : "do not ask customers to wait"),
  pullin: (v) => (v ? "offer customers earlier delivery" : "do not offer earlier delivery"),
  expediting: (v) => (v ? "allow rush deliveries" : "no rush deliveries"),
  reschedule_open_orders: (v) => (v ? "withdraw orders that are stuck" : "leave stuck orders in place"),
  safety_weeks: (v) => `hold ${v} weeks of extra cover`,
  max_bid_pct: (v) => `bid up to ${v} % above the usual price for scarce supply`,
  weekly_budget: (v) => (v === null ? "no weekly limit on extra costs" : `spend at most ${formatMoney(Number(v))} a week on extra costs`),
  alert_threshold: (v) => `act on a warning from ${(Number(v) * 100).toFixed(0)} % likelihood`,
  pushout_weeks: (v) => `ask customers to wait at most ${v} weeks`,
  pullin_weeks: (v) => `offer delivery up to ${v} weeks earlier`,
};

export interface Judgement {
  id: string;
  week: number;
  act: Act;
  agent: "Risk agent" | "Orchestrator agent";
  /** What the agent decided, in one sentence. */
  said: string;
  /** Its own reasoning, as recorded. */
  reasoning: string;
  /** What checked it before it was used, and how that came out. */
  check: string;
  example: boolean;
  model: string | null;
}

const storm = strategist.worlds.find((w) => w.key === "perfect storm");

function saidByRisk(a: RiskAnswer): string {
  const who = a.exposed_suppliers.length ? a.exposed_suppliers.map(firm).join(" and ") : "none of our suppliers";
  return `reads the news and judges it ${a.severity} and ${a.likelihood}: it reaches ${who}, starts in `
    + `${a.onset_weeks} weeks and lasts ${a.duration_weeks_low} to ${a.duration_weeks_high} weeks.`;
}

function saidByLead(a: LeadAnswer): string {
  const parts = Object.entries(a.settings).map(([k, v]) => (SETTING_WORDS[k] ?? (() => `${k} = ${String(v)}`))(v));
  return parts.length ? `sets the strategy: ${parts.join("; ")}.` : "keeps the plan as it is.";
}

function checkOf(d: Decision): string {
  if (d.answer === null) {
    return `Its answer did not fit the allowed form (${d.rejected_by_schema}), so it was dropped and the rules' own setting stayed.`;
  }
  if (d.role === "risk_manager") {
    return "Checked before use: the answer must fit a fixed form and may name only suppliers on the company's own "
      + "supply map. It then becomes the warning the planners act on.";
  }
  const t = storm?.briefed_replication_test[String(d.week)];
  const all = storm?.simulator_test[String(d.week)];
  if (!t || !all) return "Kept the plan, so there was nothing to test.";
  const scores = `${formatMoney(t.strategy_score)} against ${formatMoney(t.plan_in_force_score)} for the plan in force`;
  const here = t.used
    ? `Tested in the simulator before use: it scored ${scores}, so it was used.`
    : t.strategy_score === t.plan_in_force_score
      ? `Tested in the simulator before use: it scored the same as the plan in force (${formatMoney(t.strategy_score)}), so the plan stayed.`
      : `Tested in the simulator before use: it scored ${scores}, so the rules' plan stayed.`;
  return `${here} Over all ${all.runs} runs it was used in ${all.used} and turned down in ${all.runs - all.used}.`;
}

export const JUDGEMENTS: Judgement[] = strategist.decisions.map((d) => ({
  id: d.id,
  week: d.week,
  act: d.role === "risk_manager" ? "sense" : "respond",
  agent: d.role === "risk_manager" ? "Risk agent" : "Orchestrator agent",
  said: d.answer === null ? "gave an answer that was not usable."
    : d.role === "risk_manager" ? saidByRisk(d.answer as RiskAnswer) : saidByLead(d.answer as LeadAnswer),
  reasoning: d.answer?.reasoning ?? "",
  check: checkOf(d),
  example: strategist.fixture,
  model: strategist.model,
}));
