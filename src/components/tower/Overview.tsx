import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { RESOLVED_SETTINGS, settingMeaning } from "@/lib/sim/coordination";
import { ARM_WORDS, arm, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { strategist } from "@/lib/sim/demoJudgements";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { formatMoney } from "@/lib/sim/money";
import { TOWER_AGENTS, partyFace } from "@/lib/sim/towerAgents";
import { PREPARE_REACT, RECORDED_SETTINGS, TOWER_CASES, type CaseId, type TowerCase } from "@/lib/sim/towerCases";
import { AgentBox } from "./AgentRow";
import { AGENT_ICONS } from "./agentIcons";
import { Micro } from "./CaseParts";

const e = study.events;
const tower = arm("tower");

function Kpi({ label, usual, agents }: { label: string; usual: string; agents: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-sm border border-[var(--hair-border)] bg-card p-4" data-kpi>
      <Micro>{label}</Micro>
      <span className="text-[26px] font-semibold leading-tight tabular-nums">{agents}</span>
      <span className="text-xs text-muted-foreground">Usual plan <span className="font-semibold tabular-nums text-[var(--brand-red)]">{usual}</span></span>
    </div>
  );
}

const OUTCOME: Record<CaseId, { value: string; label: string }> = {
  "prepare-react": { value: `${pct(PREPARE_REACT.usual)} \u2192 ${pct(PREPARE_REACT.agents)}`, label: "orders delivered" },
  sense: { value: `${e.outage.from_week - e.supply_warning.week} weeks`, label: "of notice before the stop" },
  plan: { value: "Weekly", label: "a new plan, on this week\u2019s data" },
};

/** One decision: the question, then what the agents do stage by stage, then what it gives. */
function Decision({ c }: { c: TowerCase }) {
  const out = OUTCOME[c.id];
  return (
    <li data-case-card={c.id} className="grid gap-4 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:grid-cols-[15rem_1fr_11rem] md:gap-6 md:p-5">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-xs font-bold tabular-nums text-background" aria-hidden>{c.n}</span>
          <span className="text-base font-semibold leading-tight">{c.name}</span>
        </span>
        <p className="text-[13px] leading-snug text-muted-foreground" data-question>{c.question}</p>
      </div>
      <ol className="grid gap-2 md:auto-cols-fr md:grid-flow-col">
        {c.stages.map((s, i) => (
          <li key={s.name} data-stage={s.name} className="relative flex flex-col gap-1.5 rounded-sm bg-[hsl(var(--surface-sunken))] p-3">
            {i > 0 && <ChevronRight className="absolute -left-[13px] top-1/2 hidden h-4 w-4 -translate-y-1/2 text-muted-foreground md:block" aria-hidden />}
            <span className="flex flex-wrap items-baseline gap-x-2"><span className="text-sm font-semibold">{s.name}</span><Micro>{s.when}</Micro></span>
            <span className="text-[13px] leading-snug">{s.does}</span>
            <span className="mt-auto flex items-center gap-1 pt-1" aria-label={`Agents: ${s.agents.map((a) => partyFace(a).label).join(", ")}`}>
              {s.agents.map((a) => {
                const Icon = AGENT_ICONS[partyFace(a).icon];
                return <span key={a} title={partyFace(a).label} className="flex h-6 w-6 items-center justify-center rounded-full border border-foreground bg-card"><Icon className="h-3 w-3" strokeWidth={1.75} aria-hidden /></span>;
              })}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 md:items-end md:text-right">
        <span className="flex flex-col"><span className="whitespace-nowrap text-xl font-semibold leading-tight tabular-nums">{out.value}</span>
          <span className="text-xs text-muted-foreground">{out.label}</span></span>
        {c.built
          ? <Link to={`/control-tower?case=${c.id}`} className="mt-auto flex min-h-11 items-center justify-center gap-1 rounded-sm bg-foreground px-3 text-[13px] font-medium text-background hover:opacity-90 md:h-8 md:min-h-0">Open<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          : <span className="mt-auto w-fit rounded-sm border border-[var(--hair-rule)] px-2 py-1 text-[11px] text-muted-foreground">In progress</span>}
      </div>
    </li>
  );
}

const setting = (key: string): string => {
  const def = RESOLVED_SETTINGS.find((s) => s.key === key);
  const v = Object.prototype.hasOwnProperty.call(RECORDED_SETTINGS, key) ? RECORDED_SETTINGS[key] : def?.default;
  return settingMeaning(key, v) ?? String(v);
};
const pm = (half: number) => `\u00b1 ${(half * 100).toFixed(1)} points`;

/** What the figures rest on and what holds the agents in bounds, as values a reader can check. */
const TRUST: { title: string; rows: [string, string][] }[] = [
  { title: "Simulation baseline", rows: [
    ["Engine", `scsim ${study.engine_version}, our own; every build archived`],
    ["Baseline", `${ARM_WORDS.static.name}: nobody changes it when trouble comes`],
    ["Network", `${study.network.products.length} products, ${study.network.materials.length} parts, ${study.network.suppliers.length} suppliers, ${study.network.customers.length} customers`],
    ["Horizon", `${study.horizon_weeks} weeks, weeks ${study.measured_weeks.from}\u2013${study.measured_weeks.to} measured`],
    ["Runs", `${study.replications} paired runs per plan, seed ${study.seed}`],
  ] },
  { title: "Measured result", rows: [
    ["Orders delivered", `${pct(tower.fill.mean)} ${pm(tower.fill.half_width)}`],
    ["Usual plan", `${pct(arm("static").fill.mean)} ${pm(arm("static").fill.half_width)}`],
    ["Net revenue gain", `${signedMoney(headline.gain.mean)} \u00b1 ${formatMoney(headline.gain.half_width)}`],
    ["Plans tested", `${tower.activity?.rehearsals.toFixed(0)} per run in the simulator, ${tower.activity?.plans_switched.toFixed(0)} changed`],
    ["Same inputs", "Same data, seed and engine give the same result"],
  ] },
  { title: "Guardrails", rows: [
    ["Preparation", setting("prep_budget")],
    ["Price", `${setting("max_bid_pct")}; only a tested plan may raise it`],
    ["Bargaining", `At most ${setting("max_rounds")}`],
    ["Alerts", setting("alert_threshold")],
    ["Approval", "Finance refuses anything over budget"],
  ] },
  { title: "Generative AI, kept in bounds", rows: [
    ["Where", "Risk and Planning lead only"],
    ["May do", `Judge a warning; pick from a menu of ${strategist.menu.length} settings`],
    ["May not", "Set a quantity, a price or an order"],
    ["Checked", "Answer validated, then tested in the simulator; rules kept if worse"],
    ["Recorded", "Prompt and answer stored with the run"],
  ] },
];

/** The cockpit: the quarter's figures, the decisions, the team, and what the figures rest on. */
export default function Overview({ onAgent }: { onAgent: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-8" data-screen="overview">
      <section aria-labelledby="cockpit" className="flex flex-col gap-3">
        <h2 id="cockpit" className="text-xl font-semibold tracking-tight md:text-[26px]"><span className="text-muted-foreground">One quarter, one supplier outage.</span> A team of agents plans it.</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Orders delivered" agents={pct(headline.tower.fill)} usual={pct(headline.usual.fill)} />
          <Kpi label="Net revenue" agents={formatMoney(tower.net_revenue.mean)} usual={formatMoney(arm("static").net_revenue.mean)} />
          <Kpi label="Cost of the disruption" agents={formatMoney(tower.cost_of_resilience.mean)} usual={formatMoney(arm("static").cost_of_resilience.mean)} />
          <Kpi label="Notice before the stop" agents={`${e.outage.from_week - e.supply_warning.week} weeks`} usual="None" />
        </div>
      </section>

      <section aria-labelledby="cases" data-section="cases" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="cases" className="text-base font-semibold">Three decisions the agents support</h3>
          <span className="text-xs text-muted-foreground">The question, what the agents do, what it gives</span>
        </div>
        <ul className="flex flex-col gap-3">{TOWER_CASES.map((c) => <Decision key={c.id} c={c} />)}</ul>
      </section>

      <section aria-labelledby="team" data-section="team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="team" className="text-base font-semibold">The agent team</h3>
          <span className="text-xs text-muted-foreground">Click an agent for its rules and settings</span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7" data-testid="team">
          {TOWER_AGENTS.map((a) => <AgentBox key={a.id} id={a.id} onOpen={onAgent} mind={a.judgement ? "Rules or AI" : "Rules"} />)}
        </div>
      </section>

      <section aria-labelledby="trust" data-section="trust" className="flex flex-col gap-3">
        <h3 id="trust" className="text-base font-semibold">Why you can trust the plan</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {TRUST.map((t) => (
            <div key={t.title} data-trust className="flex flex-col rounded-sm border border-[var(--hair-border)] bg-card">
              <span className="border-b border-[var(--hair-divider)] px-4 py-2.5 text-sm font-semibold">{t.title}</span>
              <dl className="flex flex-col divide-y divide-[var(--hair-divider)]">
                {t.rows.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-2 text-[13px]">
                    <dt className="text-muted-foreground">{k}</dt><dd className={cn("tabular-nums")}>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="About these figures" data-section="replay" className="flex flex-col gap-2 border-t border-[var(--hair-rule)] pt-4">
        <p className="text-xs leading-relaxed text-muted-foreground" data-provenance>
          Replayed from the study, not a live run: averages of {study.replications} runs, seed {study.seed}, engine scsim {study.engine_version}; decisions from run {recordedRun.replication} of {recordedRun.ofReplications}.
          {" "}A small invented network: the figures show how the agents work, not what a real company saves.
        </p>
        <Link to="/control-tower?step=problem" className="flex min-h-11 items-center gap-1 self-start text-[13px] font-medium underline-offset-2 hover:underline md:min-h-0">
          The quarter, step by step<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}
