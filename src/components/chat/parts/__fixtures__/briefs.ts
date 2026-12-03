/**
 * Decision Brief fixtures — one realistic, internally consistent brief per
 * rule outcome (ai-agents.md §30.3-2), plus the variants the UI must hold up
 * under: exploratory, protocol deviations, the full card of six arms with
 * long playbook names, and a lower-is-better KPI.
 *
 * THIS MODULE IS THE ONLY PLACE the tests and the review gallery
 * (dev/brief-gallery.tsx) get a brief from. The server's generated goldens
 * replace its CONTENTS later; nothing else may hard-code a brief, so nothing
 * else has to change when they do. Keep the export names.
 *
 * Every figure below is written the way the server's formatter prints it
 * (skills/common.ts `fmt`/`signed`: four significant decimals under 10, a
 * thousands separator from 1,000), and each brief adds up: an arm's value is
 * the reference's value plus its own difference, and the figures tiles repeat
 * the arms they are read from. `briefs.test.ts` asserts every one of them
 * passes briefViolations().
 */
import {
  DECISION_BRIEF_VERSION,
  type BriefArm,
  type BriefFigure,
  type BriefInterval,
  type BriefTable,
  type DecisionBriefData,
} from "../../../../../supabase/functions/_shared/decisionBrief";

/* ── builders ─────────────────────────────────────────────────────────── */

const RUN = {
  baseline: "0b6f2c1e-5a43-4d0b-9a7e-2f1c8d3e4a10",
  reference: "7d1e9a52-3c84-4f6a-8b20-91c4e7a05b21",
  dual: "c2a4f6b8-1d37-4e59-a0c1-5e8f7b6d9a32",
  expedite: "e9b8d7c6-2a15-4c3f-b4d2-6a7c8e9f0b43",
  stock: "4f3e2d1c-9b8a-4a7b-c6e3-7b8d9f0a1c54",
  carrier: "a1b2c3d4-6e5f-4b8c-d7f4-8c9e0a1b2d65",
  reroute: "5c6d7e8f-0a9b-4c1d-e8a5-9d0f1b2c3e76",
  prebuild: "9e8f7a6b-4c5d-4d2e-f9b6-0e1a2c3d4f87",
  consolidate: "3a2b1c0d-8e7f-4e3f-a0c7-1f2b3d4e5a98",
  singlesource: "6b5c4d3e-2f1a-4f4a-b1d8-2a3c4e5f6b09",
} as const;

const fig = (text: string, raw: number | null, run_id: string | null = null): BriefFigure => ({ text, raw, run_id });

const paired = (text: string, mean: number, ci: number, n = 30): BriefInterval => ({
  text, mean, ci, n, paired: true, basis: "paired, 95%",
});

const baselineArm = (value: BriefFigure, meets_target: boolean | null = null): BriefArm => ({
  label: "No disruption", role: "baseline", state: "done", value, delta: null, stated_cost: null,
  verdict: "baseline", verdict_text: "baseline", meets_target, recommended: false,
});

const referenceArm = (
  label: string, value: BriefFigure, delta: BriefInterval | null, meets_target: boolean | null = null,
): BriefArm => ({
  label, role: "reference", state: "done", value, delta, stated_cost: null,
  verdict: "reference", verdict_text: "no response", meets_target, recommended: false,
});

const VERDICT_TEXT = {
  helps: "helps", worsens: "makes it worse", not_resolved: "not resolved", no_pairs: "cannot be compared",
} as const;

const strategyArm = (
  label: string,
  verdict: keyof typeof VERDICT_TEXT,
  value: BriefFigure,
  delta: BriefInterval,
  stated_cost: BriefFigure | null,
  over: Partial<BriefArm> = {},
): BriefArm => ({
  label, role: "strategy", state: "done", value, delta, stated_cost,
  verdict, verdict_text: VERDICT_TEXT[verdict], meets_target: null, recommended: false, ...over,
});

const failedArm = (label: string, stated_cost: BriefFigure | null): BriefArm => ({
  label, role: "strategy", state: "failed", value: null, delta: null, stated_cost,
  verdict: "failed", verdict_text: "failed", meets_target: null, recommended: false,
});

const RULE_CHEAPEST =
  "Cheapest that measurably helps: among the strategies whose paired 95% interval against no response excludes zero on the helpful side, the one with the lowest stated cost cap.";
const COSTS_ARE_CAPS = "Costs are the playbooks' stated cost caps, not simulated costs.";
const BASELINE_REUSED = "The baseline is the Validated Model's evidence run; it was not run again.";
const ONLY_PLAYBOOKS = "Only the project's recovery playbooks were compared; no other response was tested.";

const MODEL_TRUST = {
  mode: "model" as const,
  text: 'follows Validated Model "2026Q4 baseline"',
  model_name: "2026Q4 baseline",
  replications: 30,
  deviations: [] as string[],
};

const FILL_RATE = { key: "fill_rate", label: "Fill rate", lower_is_better: false };
const OUTAGE = "S1 down, weeks 22–25 (4 wk)";
const NO_RESPONSE = "S1 down, no response";

const DUAL = "Dual-source S1's two critical parts";
const EXPEDITE = "Expedite inbound freight";
const STOCK = "Safety stock +2 weeks";

const reportStep = { id: "report", label: "Create decision report", kind: "send" as const, message: "Create a decision report of this study.", primary: true };
const labStep = (run: string) => ({ id: "lab", label: "Open in Simulation Lab", kind: "link" as const, href: "/simulation-lab?run=" + run });

const steps = (found: string, ran: string, ruled: string | null): DecisionBriefData["method"] => [
  { id: "understand", label: "Understood the question", detail: "S1 down in weeks 22–25; the KPI asked about is fill rate", status: "done" },
  { id: "model", label: "Found the Validated Model", detail: found, status: "done" },
  { id: "cache", label: "Looked for finished runs", detail: "the baseline is the model's evidence run", status: "done" },
  { id: "card", label: "Asked for one approval", detail: "approved", status: "done" },
  { id: "run", label: "Ran the arms on one seed", detail: ran, status: "done" },
  { id: "compare", label: "Compared on fill rate", detail: "paired 95% intervals over 30 replications", status: "done" },
  ...(ruled ? [{ id: "rule", label: "Applied the decision rule", detail: ruled, status: "done" as const }] : []),
];

const kpiTable = (rows: string[][]): BriefTable => ({
  title: "Every KPI by arm (mean)",
  columns: ["Arm", "Fill rate", "Service level", "Backlog", "Lost sales"],
  rows,
});
const deltaTable = (rows: string[][]): BriefTable => ({
  title: "Paired difference against no response (95%)",
  columns: ["Arm", "Fill rate", "Service level", "Backlog", "Lost sales"],
  rows,
});

const ROW_BASELINE = ["No disruption", "0.9712", "0.9655", "1,284", "412"];
const ROW_REFERENCE = [NO_RESPONSE, "0.9104", "0.9012", "2,940", "1,376"];
const ROW_DUAL = [DUAL, "0.9627", "0.9548", "1,820", "534"];
const ROW_EXPEDITE = [EXPEDITE, "0.9391", "0.9302", "2,300", "861"];
const ROW_STOCK = [STOCK, "0.9186", "0.9093", "2,810", "1,243"];
const DROW_DUAL = [DUAL, "+0.0523 ± 0.0108", "+0.0536 ± 0.0112", "-1,120 ± 236", "-842 ± 190"];
const DROW_EXPEDITE = [EXPEDITE, "+0.0287 ± 0.0139", "+0.029 ± 0.0141", "-640 ± 251", "-515 ± 204"];
const DROW_STOCK = [STOCK, "+0.0082 ± 0.0131", "+0.0081 ± 0.0135", "-130 ± 262", "-133 ± 215"];

const BASE_VALUE = fig("0.9712", 0.9712, RUN.baseline);
const REF_VALUE = fig("0.9104", 0.9104, RUN.reference);
const IMPACT = paired("-0.0608 ± 0.0091", -0.0608, 0.0091);

const dualArm = (over: Partial<BriefArm> = {}) =>
  strategyArm(DUAL, "helps", fig("0.9627", 0.9627, RUN.dual), paired("+0.0523 ± 0.0108", 0.0523, 0.0108), fig("40,000", 40000), over);
const expediteArm = (over: Partial<BriefArm> = {}) =>
  strategyArm(EXPEDITE, "helps", fig("0.9391", 0.9391, RUN.expedite), paired("+0.0287 ± 0.0139", 0.0287, 0.0139), fig("65,000", 65000), over);
const stockArm = (over: Partial<BriefArm> = {}) =>
  strategyArm(STOCK, "not_resolved", fig("0.9186", 0.9186, RUN.stock), paired("+0.0082 ± 0.0131", 0.0082, 0.0131), fig("22,000", 22000), over);

const STUDY_RUNS = [
  { id: RUN.baseline, label: "No disruption (the model's evidence run)" },
  { id: RUN.reference, label: NO_RESPONSE },
  { id: RUN.dual, label: DUAL },
  { id: RUN.expedite, label: EXPEDITE },
  { id: RUN.stock, label: STOCK },
];

/* ── recommend ────────────────────────────────────────────────────────── */

export const recommend: DecisionBriefData = {
  version: DECISION_BRIEF_VERSION,
  skill: "decide",
  persona: { id: "risk-analyst", name: "Risk Analyst" },
  trust: MODEL_TRUST,
  question: { disruption: OUTAGE, kpi: FILL_RATE, target: null },
  outcome: "recommend",
  headline: "Recommend: Dual-source S1's two critical parts",
  reason:
    "It recovers 0.0523 of the 0.0608 of fill rate the outage costs, at the lowest stated cost of the strategies that measurably help.",
  rule: RULE_CHEAPEST,
  interpretation: null,
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
    { label: "With the recommended strategy", ...fig("0.9627", 0.9627, RUN.dual) },
  ],
  arms: [baselineArm(BASE_VALUE), referenceArm(NO_RESPONSE, REF_VALUE, IMPACT), dualArm({ recommended: true }), expediteArm(), stockArm()],
  next_steps: [reportStep, labStep(RUN.dual)],
  method: steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", "cheapest that measurably helps"),
  method_summary: "4 runs · 7 steps",
  assumptions: [COSTS_ARE_CAPS, BASELINE_REUSED, ONLY_PLAYBOOKS],
  details: [kpiTable([ROW_BASELINE, ROW_REFERENCE, ROW_DUAL, ROW_EXPEDITE, ROW_STOCK]), deltaTable([DROW_DUAL, DROW_EXPEDITE, DROW_STOCK])],
  runs: STUDY_RUNS,
};

/* ── tie ──────────────────────────────────────────────────────────────── */

const CARRIER = "Qualify a second carrier for inbound";

export const tie: DecisionBriefData = {
  ...recommend,
  outcome: "tie",
  headline: "Two strategies cannot be separated: Dual-source S1's two critical parts · Qualify a second carrier for inbound",
  reason:
    "Both measurably help at the same lowest stated cost of 40,000, and the paired difference between them spans zero.",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [
    baselineArm(BASE_VALUE),
    referenceArm(NO_RESPONSE, REF_VALUE, IMPACT),
    dualArm({ recommended: true }),
    strategyArm(CARRIER, "helps", fig("0.9602", 0.9602, RUN.carrier), paired("+0.0498 ± 0.0117", 0.0498, 0.0117), fig("40,000", 40000), { recommended: true }),
    stockArm(),
  ],
  method: steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", "equal lowest cost, and neither is better by a paired interval"),
  details: [
    kpiTable([ROW_BASELINE, ROW_REFERENCE, ROW_DUAL, [CARRIER, "0.9602", "0.9521", "1,870", "560"], ROW_STOCK]),
    deltaTable([DROW_DUAL, [CARRIER, "+0.0498 ± 0.0117", "+0.0509 ± 0.012", "-1,070 ± 244", "-816 ± 197"], DROW_STOCK]),
  ],
  runs: [STUDY_RUNS[0], STUDY_RUNS[1], STUDY_RUNS[2], { id: RUN.carrier, label: CARRIER }, STUDY_RUNS[4]],
};

/* ── none_resolved ────────────────────────────────────────────────────── */

const CONSOLIDATE = "Consolidate inbound shipments";

export const none_resolved: DecisionBriefData = {
  ...recommend,
  outcome: "none_resolved",
  headline: "No strategy shows a measurable effect at 30 replications",
  reason:
    "Every paired interval spans zero. A difference of the size seen would take about 110 replications to resolve.",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [
    baselineArm(BASE_VALUE),
    referenceArm(NO_RESPONSE, REF_VALUE, IMPACT),
    stockArm(),
    strategyArm(EXPEDITE, "not_resolved", fig("0.9168", 0.9168, RUN.expedite), paired("+0.0064 ± 0.0125", 0.0064, 0.0125), fig("65,000", 65000)),
    strategyArm(CONSOLIDATE, "not_resolved", fig("0.9073", 0.9073, RUN.consolidate), paired("-0.0031 ± 0.0142", -0.0031, 0.0142), fig("12,000", 12000)),
  ],
  next_steps: [
    { id: "more-reps", label: "Run again with 110 replications", kind: "send", message: "Run the same study again with 110 replications.", primary: true },
    labStep(RUN.reference),
  ],
  method: steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", "no strategy's interval excludes zero"),
  details: [
    kpiTable([ROW_BASELINE, ROW_REFERENCE, ROW_STOCK, [EXPEDITE, "0.9168", "0.9077", "2,850", "1,290"], [CONSOLIDATE, "0.9073", "0.8984", "3,010", "1,420"]]),
    deltaTable([DROW_STOCK, [EXPEDITE, "+0.0064 ± 0.0125", "+0.0065 ± 0.0129", "-90 ± 258", "-86 ± 211"], [CONSOLIDATE, "-0.0031 ± 0.0142", "-0.0028 ± 0.0146", "+70 ± 270", "+44 ± 223"]]),
  ],
  runs: [STUDY_RUNS[0], STUDY_RUNS[1], STUDY_RUNS[4], STUDY_RUNS[3], { id: RUN.consolidate, label: CONSOLIDATE }],
};

/* ── none_helps ───────────────────────────────────────────────────────── */

const SINGLE = "Move S1's volume to the cheaper single source";

export const none_helps: DecisionBriefData = {
  ...recommend,
  outcome: "none_helps",
  headline: "No strategy helps: each one compared makes fill rate worse",
  reason: "Both paired intervals exclude zero on the harmful side, so neither response is better than doing nothing.",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [
    baselineArm(BASE_VALUE),
    referenceArm(NO_RESPONSE, REF_VALUE, IMPACT),
    strategyArm(CONSOLIDATE, "worsens", fig("0.889", 0.889, RUN.consolidate), paired("-0.0214 ± 0.0102", -0.0214, 0.0102), fig("12,000", 12000)),
    strategyArm(SINGLE, "worsens", fig("0.8731", 0.8731, RUN.singlesource), paired("-0.0373 ± 0.0127", -0.0373, 0.0127), fig("8,000", 8000)),
  ],
  next_steps: [labStep(RUN.reference)],
  method: steps("2026Q4 baseline is in force and the project still matches it", "3 of 3 finished", "every strategy worsens the KPI"),
  method_summary: "3 runs · 7 steps",
  details: [
    kpiTable([ROW_BASELINE, ROW_REFERENCE, [CONSOLIDATE, "0.889", "0.8803", "3,250", "1,655"], [SINGLE, "0.8731", "0.8642", "3,610", "1,902"]]),
    deltaTable([[CONSOLIDATE, "-0.0214 ± 0.0102", "-0.0209 ± 0.0106", "+310 ± 188", "+279 ± 161"], [SINGLE, "-0.0373 ± 0.0127", "-0.037 ± 0.0131", "+670 ± 229", "+526 ± 187"]]),
  ],
  runs: [STUDY_RUNS[0], STUDY_RUNS[1], { id: RUN.consolidate, label: CONSOLIDATE }, { id: RUN.singlesource, label: SINGLE }],
};

/* ── none_needed (a target the outage alone still meets) ──────────────── */

export const none_needed: DecisionBriefData = {
  ...recommend,
  question: { disruption: OUTAGE, kpi: FILL_RATE, target: { text: "≥ 0.9", raw: 0.9, op: ">=" } },
  outcome: "none_needed",
  headline: "No response is needed: the outage alone keeps fill rate at 0.9104, above the target of 0.9",
  reason: "The target is met with no response, so no strategy is compared on cost.",
  rule: "Cheapest that meets the target: stops here when the disruption with no response already meets it.",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [
    baselineArm(BASE_VALUE, true),
    referenceArm(NO_RESPONSE, REF_VALUE, IMPACT, true),
    dualArm({ meets_target: true }),
    expediteArm({ meets_target: true }),
    stockArm({ meets_target: true }),
  ],
  next_steps: [labStep(RUN.reference)],
  method: steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", "the target is already met with no response"),
};

/* ── none_meets_target ────────────────────────────────────────────────── */

const SERVICE = { key: "service_level", label: "Service level", lower_is_better: false };
const SERVICE_BASE = fig("0.9655", 0.9655, RUN.baseline);
const SERVICE_REF = fig("0.9012", 0.9012, RUN.reference);

export const none_meets_target: DecisionBriefData = {
  ...recommend,
  persona: { id: "inventory-strategist", name: "Inventory Strategist" },
  question: { disruption: OUTAGE, kpi: SERVICE, target: { text: "≥ 0.96", raw: 0.96, op: ">=" } },
  outcome: "none_meets_target",
  headline: "No strategy that measurably helps meets the target of 0.96",
  reason: "Two strategies measurably help; the better one reaches a service level of 0.9548, short of 0.96.",
  rule: "Cheapest that meets the target: among the strategies that measurably help and whose mean meets the target, the one with the lowest stated cost cap.",
  figures: [
    { label: "Baseline", ...SERVICE_BASE },
    { label: "With the outage", ...SERVICE_REF },
  ],
  arms: [
    baselineArm(SERVICE_BASE, true),
    referenceArm(NO_RESPONSE, SERVICE_REF, paired("-0.0643 ± 0.0102", -0.0643, 0.0102), false),
    strategyArm(DUAL, "helps", fig("0.9548", 0.9548, RUN.dual), paired("+0.0536 ± 0.0112", 0.0536, 0.0112), fig("40,000", 40000), { meets_target: false }),
    strategyArm(EXPEDITE, "helps", fig("0.9302", 0.9302, RUN.expedite), paired("+0.029 ± 0.0141", 0.029, 0.0141), fig("65,000", 65000), { meets_target: false }),
    strategyArm(STOCK, "not_resolved", fig("0.9093", 0.9093, RUN.stock), paired("+0.0081 ± 0.0135", 0.0081, 0.0135), fig("22,000", 22000), { meets_target: false }),
  ],
  next_steps: [labStep(RUN.dual)],
  method: [
    { id: "understand", label: "Understood the question", detail: "S1 down in weeks 22–25; keep service level at or above 0.96", status: "done" },
    ...steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", "no strategy that helps meets the target").slice(1, 5),
    { id: "compare", label: "Compared on service level", detail: "paired 95% intervals over 30 replications", status: "done" },
    { id: "rule", label: "Applied the decision rule", detail: "no strategy that helps meets the target", status: "done" },
  ],
};

/* ── incomplete (one arm failed at the worker) ────────────────────────── */

export const incomplete: DecisionBriefData = {
  ...recommend,
  outcome: "incomplete",
  headline: "The study is incomplete: 1 of 4 runs failed",
  reason:
    "Expedite inbound freight failed at the worker. The finished arms are shown; no strategy is named over a partial study.",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [baselineArm(BASE_VALUE), referenceArm(NO_RESPONSE, REF_VALUE, IMPACT), dualArm(), failedArm(EXPEDITE, fig("65,000", 65000)), stockArm()],
  next_steps: [
    { id: "retry", label: "Retry the failed run", kind: "send", message: "Retry the failed arm: Expedite inbound freight.", primary: true },
    labStep(RUN.reference),
  ],
  method: [
    ...steps("2026Q4 baseline is in force and the project still matches it", "", null).slice(0, 4),
    { id: "run", label: "Ran the arms on one seed", detail: "3 of 4 finished; Expedite inbound freight failed", status: "failed" },
    { id: "compare", label: "Compared on fill rate", detail: "the finished arms only", status: "done" },
    { id: "rule", label: "Applied the decision rule", detail: "not applied to a partial study", status: "skipped" },
  ],
  assumptions: [COSTS_ARE_CAPS, BASELINE_REUSED, "The decision rule was not applied: one arm of the study has no result."],
  details: [kpiTable([ROW_BASELINE, ROW_REFERENCE, ROW_DUAL, ROW_STOCK]), deltaTable([DROW_DUAL, DROW_STOCK])],
  runs: STUDY_RUNS,
};

/* ── impact_only (a what-if: no strategies compared) ──────────────────── */

export const impact_only: DecisionBriefData = {
  ...recommend,
  skill: "whatif",
  outcome: "impact_only",
  headline: "S1 down for 4 weeks costs 0.0608 of fill rate",
  reason:
    "Fill rate falls from 0.9712 to 0.9104 with the outage, and the paired 95% interval of the difference excludes zero.",
  rule: "",
  figures: [
    { label: "Baseline", ...BASE_VALUE },
    { label: "With the outage", ...REF_VALUE },
  ],
  arms: [baselineArm(BASE_VALUE), referenceArm(NO_RESPONSE, REF_VALUE, IMPACT)],
  next_steps: [
    { id: "strategies", label: "Compare mitigation strategies", kind: "send", message: "Which mitigation strategies would help with this outage?", primary: true },
    labStep(RUN.reference),
  ],
  method: [
    ...steps("2026Q4 baseline is in force and the project still matches it", "", null).slice(0, 4),
    { id: "run", label: "Ran the outage on the model's seed", detail: "1 of 1 finished", status: "done" },
    { id: "compare", label: "Compared with the baseline on fill rate", detail: "paired 95% interval over 30 replications", status: "done" },
  ],
  method_summary: "1 run · 6 steps",
  assumptions: [BASELINE_REUSED, "No response was simulated: this is the impact of the outage alone."],
  details: [kpiTable([ROW_BASELINE, ROW_REFERENCE])],
  runs: [STUDY_RUNS[0], STUDY_RUNS[1]],
};

/* ── recommend, exploratory (no Validated Model) ──────────────────────── */

export const recommendExploratory: DecisionBriefData = {
  ...recommend,
  persona: { id: "simulation-modeler", name: "Simulation Modeler" },
  trust: {
    mode: "exploratory",
    text: "EXPLORATORY — not a validated result",
    model_name: null,
    replications: 30,
    deviations: [],
  },
  method: [
    { id: "understand", label: "Understood the question", detail: "S1 down in weeks 22–25; the KPI asked about is fill rate", status: "done" },
    { id: "model", label: "Looked for a Validated Model", detail: "none in force; run as exploratory at your request", status: "done" },
    { id: "cache", label: "Looked for finished runs", detail: "none found", status: "done" },
    { id: "card", label: "Asked for one approval", detail: "approved, labelled exploratory", status: "done" },
    { id: "run", label: "Ran the arms on one seed", detail: "5 of 5 finished", status: "done" },
    { id: "compare", label: "Compared on fill rate", detail: "paired 95% intervals over 30 replications", status: "done" },
    { id: "rule", label: "Applied the decision rule", detail: "cheapest that measurably helps", status: "done" },
  ],
  method_summary: "5 runs · 7 steps",
  assumptions: [
    "No Validated Model is in force: these runs follow no validated protocol, and the result is exploratory.",
    COSTS_ARE_CAPS,
    ONLY_PLAYBOOKS,
  ],
  runs: [{ id: RUN.baseline, label: "No disruption" }, ...STUDY_RUNS.slice(1)],
};

/* ── recommend, with protocol deviations ──────────────────────────────── */

export const recommendWithDeviations: DecisionBriefData = {
  ...recommend,
  trust: {
    ...MODEL_TRUST,
    replications: 10,
    deviations: ["10 replications instead of the protocol's 30", "Horizon extended from 52 to 60 weeks"],
  },
  reason:
    "It recovers 0.0519 of the 0.0611 of fill rate the outage costs, at the lowest stated cost of the strategies that measurably help.",
  figures: [
    { label: "Baseline", ...fig("0.9706", 0.9706, RUN.baseline) },
    { label: "With the outage", ...fig("0.9095", 0.9095, RUN.reference) },
    { label: "With the recommended strategy", ...fig("0.9614", 0.9614, RUN.dual) },
  ],
  arms: [
    baselineArm(fig("0.9706", 0.9706, RUN.baseline)),
    referenceArm(NO_RESPONSE, fig("0.9095", 0.9095, RUN.reference), paired("-0.0611 ± 0.0172", -0.0611, 0.0172, 10)),
    strategyArm(DUAL, "helps", fig("0.9614", 0.9614, RUN.dual), paired("+0.0519 ± 0.0204", 0.0519, 0.0204, 10), fig("40,000", 40000), { recommended: true }),
    strategyArm(EXPEDITE, "helps", fig("0.9388", 0.9388, RUN.expedite), paired("+0.0293 ± 0.0261", 0.0293, 0.0261, 10), fig("65,000", 65000)),
    strategyArm(STOCK, "not_resolved", fig("0.9171", 0.9171, RUN.stock), paired("+0.0076 ± 0.0248", 0.0076, 0.0248, 10), fig("22,000", 22000)),
  ],
  method: [
    { id: "understand", label: "Understood the question", detail: "S1 down in weeks 22–25; 10 replications and a 60-week horizon were asked for", status: "done" },
    { id: "model", label: "Found the Validated Model", detail: "2026Q4 baseline is in force; two protocol deviations were requested", status: "done" },
    { id: "cache", label: "Looked for finished runs", detail: "none usable: the model's evidence run covers 52 weeks", status: "done" },
    { id: "card", label: "Asked for one approval", detail: "approved, with both deviations shown", status: "done" },
    { id: "run", label: "Ran the arms on one seed", detail: "5 of 5 finished", status: "done" },
    { id: "compare", label: "Compared on fill rate", detail: "paired 95% intervals over 10 replications", status: "done" },
    { id: "rule", label: "Applied the decision rule", detail: "cheapest that measurably helps", status: "done" },
  ],
  method_summary: "5 runs · 7 steps",
  assumptions: [
    COSTS_ARE_CAPS,
    "With 10 replications the intervals are wider than the protocol's 30 would give.",
    "The baseline was run again, because the model's evidence run does not cover a 60-week horizon.",
    ONLY_PLAYBOOKS,
  ],
  details: [
    kpiTable([
      ["No disruption", "0.9706", "0.9649", "1,301", "420"],
      [NO_RESPONSE, "0.9095", "0.9003", "2,962", "1,391"],
      [DUAL, "0.9614", "0.9535", "1,846", "548"],
      [EXPEDITE, "0.9388", "0.9299", "2,318", "870"],
      [STOCK, "0.9171", "0.9078", "2,835", "1,262"],
    ]),
    deltaTable([
      [DUAL, "+0.0519 ± 0.0204", "+0.0532 ± 0.0211", "-1,116 ± 441", "-843 ± 356"],
      [EXPEDITE, "+0.0293 ± 0.0261", "+0.0296 ± 0.0266", "-644 ± 470", "-521 ± 383"],
      [STOCK, "+0.0076 ± 0.0248", "+0.0075 ± 0.0254", "-127 ± 492", "-129 ± 402"],
    ]),
  ],
  runs: [{ id: RUN.baseline, label: "No disruption" }, ...STUDY_RUNS.slice(1)],
};

/* ── recommend, the full card: six arms with long playbook names ──────── */

const LONG_DUAL = "Dual-source the two single-sourced electronic components from the second qualified supplier (S7, Rotterdam)";
const LONG_EXPEDITE = "Expedite inbound ocean freight by air for the first three weeks of the outage";
const LONG_REROUTE = "Re-route production of the affected product family to the Leipzig plant";
const LONG_STOCK = "Raise safety stock on S1's critical parts from 2 to 4 weeks of cover";
const LONG_PREBUILD = "Pre-build finished goods ahead of the outage window (weeks 18–21)";

export const recommendSixArms: DecisionBriefData = {
  ...recommend,
  persona: { id: "logistics-planner", name: "Logistics Planner" },
  headline: "Recommend: Dual-source the two single-sourced electronic components from the second qualified supplier (S7, Rotterdam)",
  reason:
    "It recovers 0.0523 of the 0.0608 of fill rate the outage costs, at the lowest stated cost of the strategies that measurably help and state a cost.",
  arms: [
    baselineArm(BASE_VALUE),
    referenceArm(NO_RESPONSE, REF_VALUE, IMPACT),
    strategyArm(LONG_DUAL, "helps", fig("0.9627", 0.9627, RUN.dual), paired("+0.0523 ± 0.0108", 0.0523, 0.0108), fig("40,000", 40000), { recommended: true }),
    strategyArm(LONG_REROUTE, "helps", fig("0.9515", 0.9515, RUN.reroute), paired("+0.0411 ± 0.0122", 0.0411, 0.0122), null),
    strategyArm(LONG_EXPEDITE, "helps", fig("0.9391", 0.9391, RUN.expedite), paired("+0.0287 ± 0.0139", 0.0287, 0.0139), fig("65,000", 65000)),
    strategyArm(LONG_STOCK, "not_resolved", fig("0.9186", 0.9186, RUN.stock), paired("+0.0082 ± 0.0131", 0.0082, 0.0131), fig("22,000", 22000)),
    strategyArm(LONG_PREBUILD, "worsens", fig("0.8928", 0.8928, RUN.prebuild), paired("-0.0176 ± 0.0109", -0.0176, 0.0109), fig("18,000", 18000)),
  ],
  method: steps("2026Q4 baseline is in force and the project still matches it", "6 of 6 finished", "cheapest that measurably helps"),
  method_summary: "6 runs · 7 steps",
  assumptions: [
    COSTS_ARE_CAPS,
    BASELINE_REUSED,
    "Re-route production to the Leipzig plant also helps; it states no cost, so it is not compared on cost.",
    "The project has 7 recovery playbooks and a card holds six arms, so 5 were compared. Not compared: Air-freight the full outage volume; Substitute the alternate material M-204.",
  ],
  details: [
    kpiTable([
      ROW_BASELINE,
      ROW_REFERENCE,
      [LONG_DUAL, "0.9627", "0.9548", "1,820", "534"],
      [LONG_REROUTE, "0.9515", "0.9431", "2,040", "668"],
      [LONG_EXPEDITE, "0.9391", "0.9302", "2,300", "861"],
      [LONG_STOCK, "0.9186", "0.9093", "2,810", "1,243"],
      [LONG_PREBUILD, "0.8928", "0.8841", "3,180", "1,610"],
    ]),
    deltaTable([
      [LONG_DUAL, "+0.0523 ± 0.0108", "+0.0536 ± 0.0112", "-1,120 ± 236", "-842 ± 190"],
      [LONG_REROUTE, "+0.0411 ± 0.0122", "+0.0419 ± 0.0126", "-900 ± 243", "-708 ± 196"],
      [LONG_EXPEDITE, "+0.0287 ± 0.0139", "+0.029 ± 0.0141", "-640 ± 251", "-515 ± 204"],
      [LONG_STOCK, "+0.0082 ± 0.0131", "+0.0081 ± 0.0135", "-130 ± 262", "-133 ± 215"],
      [LONG_PREBUILD, "-0.0176 ± 0.0109", "-0.0171 ± 0.0113", "+240 ± 201", "+234 ± 170"],
    ]),
  ],
  runs: [
    STUDY_RUNS[0],
    STUDY_RUNS[1],
    { id: RUN.dual, label: LONG_DUAL },
    { id: RUN.reroute, label: LONG_REROUTE },
    { id: RUN.expedite, label: LONG_EXPEDITE },
    { id: RUN.stock, label: LONG_STOCK },
    { id: RUN.prebuild, label: LONG_PREBUILD },
  ],
};

/* ── recommend, on a KPI where lower is better (backlog) ──────────────── */

const BACKLOG = { key: "backlog", label: "Backlog", lower_is_better: true };

export const recommendLowerIsBetter: DecisionBriefData = {
  ...recommend,
  persona: { id: "inventory-strategist", name: "Inventory Strategist" },
  question: { disruption: OUTAGE, kpi: BACKLOG, target: null },
  reason:
    "It removes 1,120 of the 1,656 units of backlog the outage adds, at the lowest stated cost of the strategies that measurably help.",
  figures: [
    { label: "Baseline", ...fig("1,284", 1284, RUN.baseline) },
    { label: "With the outage", ...fig("2,940", 2940, RUN.reference) },
    { label: "With the recommended strategy", ...fig("1,820", 1820, RUN.dual) },
  ],
  arms: [
    baselineArm(fig("1,284", 1284, RUN.baseline)),
    referenceArm(NO_RESPONSE, fig("2,940", 2940, RUN.reference), paired("+1,656 ± 212", 1656, 212)),
    strategyArm(DUAL, "helps", fig("1,820", 1820, RUN.dual), paired("-1,120 ± 236", -1120, 236), fig("40,000", 40000), { recommended: true }),
    strategyArm(EXPEDITE, "helps", fig("2,300", 2300, RUN.expedite), paired("-640 ± 251", -640, 251), fig("65,000", 65000)),
    strategyArm(CONSOLIDATE, "worsens", fig("3,250", 3250, RUN.consolidate), paired("+310 ± 188", 310, 188), fig("12,000", 12000)),
  ],
  method: [
    { id: "understand", label: "Understood the question", detail: "S1 down in weeks 22–25; the KPI asked about is backlog", status: "done" },
    ...steps("2026Q4 baseline is in force and the project still matches it", "4 of 4 finished", null).slice(1, 5),
    { id: "compare", label: "Compared on backlog", detail: "paired 95% intervals over 30 replications; lower is better", status: "done" },
    { id: "rule", label: "Applied the decision rule", detail: "cheapest that measurably helps", status: "done" },
  ],
  details: [
    kpiTable([ROW_BASELINE, ROW_REFERENCE, ROW_DUAL, ROW_EXPEDITE, [CONSOLIDATE, "0.889", "0.8803", "3,250", "1,655"]]),
    deltaTable([DROW_DUAL, DROW_EXPEDITE, [CONSOLIDATE, "-0.0214 ± 0.0102", "-0.0209 ± 0.0106", "+310 ± 188", "+279 ± 161"]]),
  ],
  runs: [STUDY_RUNS[0], STUDY_RUNS[1], STUDY_RUNS[2], STUDY_RUNS[3], { id: RUN.consolidate, label: CONSOLIDATE }],
};

/* ── the set, in the order the gallery shows it ───────────────────────── */

export const BRIEF_FIXTURES = {
  recommend,
  tie,
  none_resolved,
  none_helps,
  none_needed,
  none_meets_target,
  incomplete,
  impact_only,
  recommendExploratory,
  recommendWithDeviations,
  recommendSixArms,
  recommendLowerIsBetter,
} satisfies Record<string, DecisionBriefData>;

export type BriefFixtureName = keyof typeof BRIEF_FIXTURES;

/** The eight rule outcomes, each by the fixture that carries its name. */
export const OUTCOME_FIXTURES: Array<[DecisionBriefData["outcome"], DecisionBriefData]> = [
  ["recommend", recommend],
  ["tie", tie],
  ["none_resolved", none_resolved],
  ["none_helps", none_helps],
  ["none_needed", none_needed],
  ["none_meets_target", none_meets_target],
  ["incomplete", incomplete],
  ["impact_only", impact_only],
];
