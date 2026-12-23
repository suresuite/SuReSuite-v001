import { ArrowRight, CalendarClock, Radar, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { arm, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { strategist } from "@/lib/sim/demoJudgements";
import { RESOLVED_SETTINGS, settingMeaning } from "@/lib/sim/coordination";
import { formatMoney } from "@/lib/sim/money";
import { TOWER_AGENTS } from "@/lib/sim/towerAgents";
import { PREPARE_REACT, RECORDED_SETTINGS, TOWER_CASES, type CaseId, type TowerCase } from "@/lib/sim/towerCases";
import { KX, MonoChip, StatusDot } from "@/components/intelligence/piUi";
import { AgentBox } from "./AgentRow";
import { Micro } from "./CaseParts";

const e = study.events;
const tower = arm("tower");
const usual = arm("static");
const CASE_ICON: Record<CaseId, LucideIcon> = { "prepare-react": ShieldCheck, sense: Radar, plan: CalendarClock };
const OK_TEXT = "text-[#0e7f88]";
const CARD = "rounded-sm border border-[var(--hair-border)] bg-card";
const pts = (x: number) => `+${(x * 100).toFixed(1)} points`;
const pm = (st: { mean: number; half_width: number }) => `${pct(st.mean)} \u00b1 ${(st.half_width * 100).toFixed(1)} pts`;
const setting = (key: string): string => {
  const def = RESOLVED_SETTINGS.find((x) => x.key === key);
  const v = Object.prototype.hasOwnProperty.call(RECORDED_SETTINGS, key) ? RECORDED_SETTINGS[key] : def?.default;
  return settingMeaning(key, v) ?? String(v);
};

/**
 * The simulation baseline, line for line as the Simulation Lab states a Validated
 * Model (`validatedModelLines`). A line the study cannot fill says why instead of
 * showing a value: the study builds its network in code, so no project versions exist.
 */
const NO_PROJECT = "not recorded \u2014 the study builds its network in code, not from a project";
const window_ = study.measured_weeks.to - study.measured_weeks.from + 1;
const BASELINE: { label: string; value: string | null; reason?: string }[] = [
  { label: "Data (simulation inputs)", value: null, reason: NO_PROJECT },
  { label: "Snapshot", value: null, reason: NO_PROJECT },
  { label: "Policy", value: null, reason: NO_PROJECT },
  { label: "Engine", value: `scsim-${study.engine_version}` },
  { label: "Run", value: `${study.replications} replications \u00b7 root seed ${study.seed} \u00b7 CRN on` },
  { label: "Steady state from", value: `week ${study.measured_weeks.from}` },
  { label: "Horizon", value: `${study.horizon_weeks} weeks` },
  { label: "Analysis window", value: `${window_} weeks` },
  { label: "Validated", value: null, reason: "not validated in Run & Validate \u2014 a study run, not a project model" },
  { label: "Evidence", value: `${pm(tower.fill)} with agents \u00b7 ${pm(usual.fill)} usual plan \u00b7 ${study.generated_by}` },
];

const RULES: { title: string; tone: React.CSSProperties; rows: [string, string][] }[] = [
  { title: "Guardrails on every agent", tone: { borderColor: "#f3e2ad", background: "rgba(224,147,11,.06)", color: "#9a6206" }, rows: [
    ["Preparation", setting("prep_budget")],
    ["Price", `${setting("max_bid_pct")}; only a tested plan may raise it`],
    ["Bargaining", `At most ${setting("max_rounds")}`],
    ["Alerts", setting("alert_threshold")],
    ["Plans tested", `${tower.activity?.rehearsals.toFixed(1)} per run in the simulator, ${tower.activity?.plans_switched.toFixed(1)} changed`],
  ] },
  { title: "Generative AI, kept in bounds", tone: { borderColor: "#ece5fb", background: "rgba(124,58,237,.05)", color: "#7c3aed" }, rows: [
    ["Where", "Risk and Planning lead only"],
    ["May do", `Judge a warning; pick from a menu of ${strategist.menu.length} settings`],
    ["May not", "Set a quantity, a price or an order"],
    ["Checked", "Validated, then tested in the simulator; rules kept if worse"],
    ["Recorded", "Prompt and answer stored with the run"],
  ] },
];

const OUTCOME: Record<CaseId, [string, string]> = {
  "prepare-react": [`${pct(PREPARE_REACT.usual)} \u2192 ${pct(PREPARE_REACT.agents)}`, "orders delivered"],
  sense: [`${e.outage.from_week - e.supply_warning.week} weeks`, "of notice before the stop"],
  plan: ["Every week", "a new plan, on this week\u2019s data"],
};

function Kpi({ label, usual: u, agents, delta }: { label: string; usual: string; agents: string; delta: string }) {
  return (
    <div className={cn(CARD, "flex flex-col gap-1 p-4")} data-kpi>
      <Micro>{label}</Micro>
      <span className="text-[28px] font-semibold leading-tight tabular-nums tracking-tight">{agents}</span>
      <span className="text-xs text-muted-foreground">Usual plan <span className="font-semibold tabular-nums text-[var(--brand-red)]">{u}</span></span>
      <span className={cn("mt-2 flex items-center gap-1.5 border-t border-[var(--hair-divider)] pt-2 text-xs font-semibold tabular-nums", OK_TEXT)}><StatusDot ok />{delta}</span>
    </div>
  );
}

/** One decision: the question, what the agents do in each stage, and what it gives. */
function Decision({ c }: { c: TowerCase }) {
  const Icon = CASE_ICON[c.id];
  return (
    <li data-case-card={c.id} className={cn(CARD, "flex flex-col")}>
      <div className="flex flex-col gap-1.5 p-4">
        <span className="flex items-center gap-2"><Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden /><Micro>{`Use case ${c.n}`}</Micro>
          <MonoChip color={c.built ? "#0f8a94" : "#9a6206"} className="ml-auto text-[10px] uppercase tracking-[0.12em]">{c.built ? "Ready" : "In progress"}</MonoChip></span>
        <span className="text-lg font-semibold tracking-tight">{c.name}</span>
        <p className="text-[13px] leading-snug text-muted-foreground" data-question>{c.question}</p>
      </div>
      <ol className="flex flex-1 flex-col gap-2.5 border-t border-[var(--hair-divider)] p-4">
        {c.stages.map((st, i) => (
          <li key={st.name} data-stage={st.name} className="flex items-baseline gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center self-center rounded-sm font-mono text-[10px] font-semibold" style={{ background: "rgba(20,184,196,.12)", color: "#0f8a94" }} aria-hidden>{i + 1}</span>
            <span className="w-16 shrink-0 text-sm font-semibold">{st.name}</span>
            <span className="text-[13px] leading-snug text-muted-foreground">{st.does}</span>
          </li>
        ))}
      </ol>
      <div className="flex items-end justify-between gap-3 border-t border-[var(--hair-divider)] p-4">
        <span className="flex flex-col"><span className="whitespace-nowrap text-[24px] font-semibold leading-tight tabular-nums tracking-tight">{OUTCOME[c.id][0]}</span>
          <span className="text-xs text-muted-foreground">{OUTCOME[c.id][1]}</span></span>
        {c.built && <Link to={`/control-tower?case=${c.id}`} className="flex min-h-11 items-center gap-1 rounded-sm bg-foreground px-4 text-[13px] font-medium text-background hover:opacity-90 md:h-9 md:min-h-0">Open<ArrowRight className="h-4 w-4" aria-hidden /></Link>}
      </div>
    </li>
  );
}

/** The cockpit: the quarter's figures, the three decisions, the team, and what the figures rest on. */
export default function Overview({ onAgent }: { onAgent: (id: string) => void }) {
  const H = cn(KX, "flex items-center gap-2 text-[11px] text-foreground");
  return (
    <div className="flex flex-col gap-8" data-screen="overview">
      <section aria-labelledby="cockpit" className="flex flex-col gap-3">
        <h2 id="cockpit" className="text-xl font-semibold tracking-tight md:text-[26px]"><span className="text-muted-foreground">One quarter, one supplier outage.</span> A team of agents plans it.</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Orders delivered" agents={pct(headline.tower.fill)} usual={pct(headline.usual.fill)} delta={pts(headline.fillGain.mean)} />
          <Kpi label="Net revenue" agents={formatMoney(tower.net_revenue.mean)} usual={formatMoney(usual.net_revenue.mean)} delta={signedMoney(headline.gain.mean)} />
          <Kpi label="Cost of the disruption" agents={formatMoney(tower.cost_of_resilience.mean)} usual={formatMoney(usual.cost_of_resilience.mean)} delta={`${formatMoney(tower.lost_sales.mean)} of it lost sales`} />
          <Kpi label="Notice before the stop" agents={`${e.outage.from_week - e.supply_warning.week} weeks`} usual="None" delta={`Warned in week ${e.supply_warning.week}, stop in week ${e.outage.from_week}`} />
        </div>
      </section>

      <section aria-labelledby="cases" data-section="cases" className="flex flex-col gap-3">
        <h3 id="cases" className={H}>Decisions the agents support<MonoChip>{TOWER_CASES.length}</MonoChip></h3>
        <ul className="grid gap-3 md:grid-cols-3">{TOWER_CASES.map((c) => <Decision key={c.id} c={c} />)}</ul>
      </section>

      <section aria-labelledby="team" data-section="team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="team" className={H}>The agent team<MonoChip>{TOWER_AGENTS.length}</MonoChip></h3>
          <span className="text-xs text-muted-foreground">Click an agent for its rules and settings</span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7" data-testid="team">
          {TOWER_AGENTS.map((a) => <AgentBox key={a.id} id={a.id} onOpen={onAgent} mind={a.judgement ? "Rules or AI" : "Rules"} />)}
        </div>
      </section>

      <section aria-labelledby="trust" data-section="trust" className="flex flex-col gap-3">
        <h3 id="trust" className={H}>Why you can trust the plan</h3>
        <div data-trust data-testid="baseline" className={cn(CARD, "flex flex-col overflow-hidden")}>
          <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2" style={{ borderColor: "#e2f4f6", background: "rgba(20,184,196,.05)" }}>
            <StatusDot ok />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#0f8a94]">Simulation baseline</span>
            <span className="text-xs text-muted-foreground">Study model, not a project{"\u2019"}s Validated Model</span>
            <Link to="/simulation-lab" className="ml-auto flex min-h-11 items-center gap-1 text-xs font-medium underline-offset-2 hover:underline md:min-h-0">Open the Simulation Lab<ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
          </div>
          <dl className="flex flex-col divide-y divide-[var(--hair-divider)]">
            {BASELINE.map((l) => (
              <div key={l.label} className="grid gap-x-4 px-4 py-1.5 md:grid-cols-[13rem_1fr]">
                <dt className="text-xs text-muted-foreground">{l.label}</dt>
                <dd className="font-mono text-[12px] leading-relaxed">{l.value ?? <span className="text-muted-foreground">{l.reason}</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {RULES.map((t) => (
            <div key={t.title} data-trust className={cn(CARD, "flex flex-col overflow-hidden")}>
              <span className="border-b px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.2em]" style={t.tone}>{t.title}</span>
              <dl className="flex flex-col divide-y divide-[var(--hair-divider)]">
                {t.rows.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 px-4 py-1.5 text-[13px]">
                    <dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="About these figures" data-section="replay" className="flex flex-col gap-2">
        <div data-provenance className={cn(CARD, "flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4")}>
          <MonoChip color="#9a6206" className="w-fit shrink-0 text-[10px] uppercase tracking-[0.16em]">Replay</MonoChip>
          <p className="text-[13px] font-medium leading-snug">
            Replayed from the study, not a live run.{" "}
            <span className="font-normal text-muted-foreground">A small invented network: the figures show how the agents work, not what a real company saves.</span>
          </p>
          <dl className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 md:ml-auto">
            {([["Runs", `${study.replications} averaged`], ["Seed", String(study.seed)], ["Engine", `scsim ${study.engine_version}`], ["Decisions", `run ${recordedRun.replication} of ${recordedRun.ofReplications}`]] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col"><dt><Micro>{k}</Micro></dt><dd className="text-[13px] tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </div>
        <Link to="/control-tower?step=problem" className="flex min-h-11 items-center gap-1 self-start text-[13px] font-medium underline-offset-2 hover:underline md:min-h-0">
          The quarter, step by step<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}
