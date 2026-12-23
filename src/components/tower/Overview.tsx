import { ArrowRight, CalendarClock, Cpu, FileSearch, Lock, Radar, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { arm, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { formatMoney } from "@/lib/sim/money";
import { TOWER_AGENTS } from "@/lib/sim/towerAgents";
import { PREPARE_REACT, TOWER_CASES, type CaseId } from "@/lib/sim/towerCases";
import { AgentBox } from "./AgentRow";
import { Micro } from "./CaseParts";

const e = study.events;
const CASE_ICON: Record<CaseId, LucideIcon> = { "prepare-react": ShieldCheck, sense: Radar, plan: CalendarClock };

/** How the plan is kept right: what the agents compute with, and what they may not do. */
const TRUST: { icon: LucideIcon; title: string; points: string[] }[] = [
  { icon: Cpu, title: "Simulation engine", points: [
    "Every plan is tested in our engine, scsim, first.",
    "A test uses only what the company knows that week.",
    "Each engine build is versioned and archived."] },
  { icon: Wrench, title: "Tools, not guesses", points: [
    "Agents call tools: network stress test, risk estimate, plan test.",
    "Quantities and costs are computed, never written by a language model."] },
  { icon: Lock, title: "Guardrails", points: [
    "Finance approves a spend only within the budget.",
    "Bids and rounds have fixed limits.",
    "Generative AI may only pick from a fixed menu."] },
  { icon: FileSearch, title: "Traceable", points: [
    "Every message and decision is logged by week.",
    "Same data, seed and engine give the same result."] },
];

function Kpi({ label, usual, agents, bad }: { label: string; usual: string; agents: string; bad?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-sm border border-[var(--hair-border)] bg-card p-4" data-kpi>
      <Micro>{label}</Micro>
      <span className="text-[26px] font-semibold leading-tight tabular-nums">{agents}</span>
      <span className="text-xs text-muted-foreground">Usual plan <span className={cn("font-semibold tabular-nums", bad && "text-[var(--brand-red)]")}>{usual}</span></span>
    </div>
  );
}

/** The cockpit: the quarter's figures, the three use cases, and the team that makes the decisions. */
export default function Overview({ onAgent }: { onAgent: (id: string) => void }) {
  const number: Record<CaseId, [string, string]> = {
    "prepare-react": [`${pct(PREPARE_REACT.usual)} \u2192 ${pct(PREPARE_REACT.agents)}`, "orders delivered"],
    sense: [`${e.outage.from_week - e.supply_warning.week} weeks`, "of notice before the stop"],
    plan: ["Every week", "a new plan, on this week\u2019s data"],
  };
  return (
    <div className="flex flex-col gap-6" data-screen="overview">
      <section aria-labelledby="cockpit" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="cockpit" className="text-xl font-semibold tracking-tight md:text-[26px]"><span className="text-muted-foreground">One quarter, one supplier outage.</span> A team of agents plans it.</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Orders delivered" agents={pct(headline.tower.fill)} usual={pct(headline.usual.fill)} bad />
          <Kpi label="Net revenue" agents={formatMoney(arm("tower").net_revenue.mean)} usual={formatMoney(arm("static").net_revenue.mean)} bad />
          <Kpi label="Cost of the disruption" agents={formatMoney(arm("tower").cost_of_resilience.mean)} usual={formatMoney(arm("static").cost_of_resilience.mean)} bad />
          <Kpi label="Notice before the stop" agents={`${e.outage.from_week - e.supply_warning.week} weeks`} usual="None" bad />
        </div>
        <div data-provenance className="flex flex-col gap-2 rounded-sm border border-[var(--hair-border)] bg-card px-4 py-3 md:flex-row md:items-center md:gap-4">
          <span className="w-fit shrink-0 rounded-[3px] bg-foreground px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-background">Replay</span>
          <p className="text-[13px] font-medium leading-snug text-foreground">
            Replayed from the study, not a live run.{" "}
            <span className="font-normal text-muted-foreground">A small invented network: the figures show how the agents work, not what a real company saves.</span>
          </p>
          <dl className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 md:ml-auto">
            {([["Runs", `${study.replications} averaged`], ["Seed", String(study.seed)], ["Engine", `scsim ${study.engine_version}`], ["Decisions", `run ${recordedRun.replication} of ${recordedRun.ofReplications}`]] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col"><dt><Micro>{k}</Micro></dt><dd className="text-[13px] tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="cases" className="flex flex-col gap-3">
        <h3 id="cases" className="text-sm font-semibold">Decisions the agents support</h3>
        <ul className="grid gap-3 md:grid-cols-3">
          {TOWER_CASES.map((c) => {
            const Icon = CASE_ICON[c.id];
            const inner = (
              <>
                <span className="flex items-center gap-2"><Icon className="h-4 w-4" aria-hidden /><Micro>{`Use case ${c.n}`}</Micro>
                  {!c.built && <span className="ml-auto rounded-sm border border-[var(--hair-rule)] px-1.5 py-0.5 text-[11px] text-muted-foreground">In progress</span>}</span>
                <span className="text-base font-semibold">{c.name}</span>
                <span className="text-[13px] text-muted-foreground">{c.promise}</span>
                <span className="mt-auto flex flex-col pt-3"><span className="text-[26px] font-semibold leading-tight tabular-nums">{number[c.id][0]}</span>
                  <span className="text-xs text-muted-foreground">{number[c.id][1]}</span></span>
                {c.built && <span className="flex items-center gap-1 text-[13px] font-medium">Open<ArrowRight className="h-4 w-4" aria-hidden /></span>}
              </>
            );
            const box = "flex h-full min-h-44 flex-col gap-1.5 rounded-sm border border-[var(--hair-border)] bg-card p-4";
            return (
              <li key={c.id} data-case-card={c.id}>
                {c.built ? <Link to={`/control-tower?case=${c.id}`} className={cn(box, "hover:border-foreground")}>{inner}</Link> : <div className={cn(box, "opacity-70")}>{inner}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="team" className="text-sm font-semibold">The agent team</h3>
          <span className="text-xs text-muted-foreground">Click an agent for its rules and settings</span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7" data-testid="team">
          {TOWER_AGENTS.map((a) => <AgentBox key={a.id} id={a.id} onOpen={onAgent} mind={a.judgement ? "Rules or AI" : "Rules"} />)}
        </div>
      </section>

      <section aria-labelledby="trust" data-section="trust" className="flex flex-col gap-3">
        <h3 id="trust" className="text-sm font-semibold">Why you can trust the plan</h3>
        <ul className="grid gap-3 md:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.title} className="flex flex-col gap-2 rounded-sm border border-[var(--hair-border)] bg-card p-4" data-trust>
              <span className="flex items-center gap-2"><t.icon className="h-4 w-4" strokeWidth={1.75} aria-hidden /><span className="text-sm font-semibold">{t.title}</span></span>
              <ul className="flex flex-col gap-1.5 text-[13px] leading-snug text-muted-foreground">
                {t.points.map((p) => <li key={p} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-foreground" aria-hidden />{p}</li>)}
              </ul>
            </li>
          ))}
        </ul>
        <Link to="/control-tower?step=problem" className="flex min-h-11 items-center gap-1 self-start text-[13px] font-medium underline-offset-2 hover:underline md:min-h-0">
          The quarter, step by step<ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}
