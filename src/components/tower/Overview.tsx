import { ArrowRight, CalendarClock, Radar, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { arm, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { strategist } from "@/lib/sim/demoJudgements";
import { RESOLVED_SETTINGS, settingMeaning } from "@/lib/sim/coordination";
import { formatMoney } from "@/lib/sim/money";
import { TOWER_AGENTS, partyFace } from "@/lib/sim/towerAgents";
import { PREPARE_REACT, RECORDED_SETTINGS, TOWER_CASES, type CaseId, type TowerCase } from "@/lib/sim/towerCases";
import { AgentBox } from "./AgentRow";
import { Micro } from "./CaseParts";

const e = study.events;
const tower = arm("tower");
const usual = arm("static");
const CASE_ICON: Record<CaseId, LucideIcon> = { "prepare-react": ShieldCheck, sense: Radar, plan: CalendarClock };
const CARD = "rounded-sm border border-[var(--hair-border)] bg-card";
const pts = (x: number) => `+${(x * 100).toFixed(1)} points`;
const pm = (st: { mean: number; half_width: number }) => `${pct(st.mean)} \u00b1 ${(st.half_width * 100).toFixed(1)} pts`;
const setting = (key: string): string => {
  const def = RESOLVED_SETTINGS.find((x) => x.key === key);
  const v = Object.prototype.hasOwnProperty.call(RECORDED_SETTINGS, key) ? RECORDED_SETTINGS[key] : def?.default;
  return settingMeaning(key, v) ?? String(v);
};

/**
 * The simulation baseline, in the Simulation Lab's words (`validatedModelLines`),
 * and only the lines the study has: it builds its network in code, so it has no
 * project data, snapshot or policy version and no validation to show.
 */
const window_ = study.measured_weeks.to - study.measured_weeks.from + 1;
const BASELINE: [string, string][] = [
  ["Engine", `scsim-${study.engine_version}`],
  ["Run", `${study.replications} replications \u00b7 root seed ${study.seed} \u00b7 CRN on`],
  ["Steady state from", `week ${study.measured_weeks.from}`],
  ["Horizon", `${study.horizon_weeks} weeks`],
  ["Analysis window", `${window_} weeks`],
  ["Evidence", `${pm(tower.fill)} with agents \u00b7 ${pm(usual.fill)} usual plan \u00b7 ${study.generated_by}`],
];

const RULES: { title: string; rows: [string, string][] }[] = [
  { title: "Guardrails on every agent", rows: [
    ["Preparation", setting("prep_budget")],
    ["Price", `${setting("max_bid_pct")}; only a tested plan may raise it`],
    ["Bargaining", `At most ${setting("max_rounds")}`],
    ["Alerts", setting("alert_threshold")],
    ["Plans tested", `${tower.activity?.rehearsals.toFixed(1)} per run in the simulator, ${tower.activity?.plans_switched.toFixed(1)} changed`],
  ] },
  { title: "Generative AI, kept in bounds", rows: [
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
      <span className="mt-2 border-t border-[var(--hair-divider)] pt-2 text-xs font-medium tabular-nums">{delta}</span>
    </div>
  );
}

const INK = "#171717", GREY = "#a3a3a3", RED = "#bf2330";

/** One small picture per decision, drawn from the study: ink for the agents, grey for the usual plan, red for trouble. */
function CasePicture({ id }: { id: CaseId }) {
  if (id === "prepare-react") {
    const from = 24, to = 50, w = 240, h = 56, base = 44;
    const x = (k: number) => 2 + ((k - from) / (to - from)) * (w - 4);
    const y = (f: number) => 3 + (1 - f) * (base - 6);
    const path = (f: number[]) => Array.from({ length: to - from + 1 }, (_, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(f[from + i]).toFixed(1)}`).join(" ");
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img"
        aria-label={`Orders delivered by week. Supplier ${e.outage.supplier} is stopped in weeks ${e.outage.from_week} to ${e.outage.to_week}: the usual plan falls to zero, the agents keep delivering.`}>
        <rect x={x(e.outage.from_week)} y={0} width={x(e.outage.to_week + 1) - x(e.outage.from_week)} height={base} fill={RED} opacity={0.08} />
        <path d={path(usual.weekly.fill)} fill="none" stroke={GREY} strokeWidth={1.5} strokeDasharray="3 3" />
        <path d={path(tower.weekly.fill)} fill="none" stroke={INK} strokeWidth={2} />
        <text x={x(e.outage.from_week)} y={h - 1} fontSize={8.5} fill={RED}>{`Supplier ${e.outage.supplier} stopped, wk ${e.outage.from_week}\u2013${e.outage.to_week}`}</text>
      </svg>
    );
  }
  if (id === "sense") {
    const a = e.supply_warning.week, b = e.outage.from_week, x = (k: number) => 16 + ((k - 18) / 16) * 208;
    return (
      <svg viewBox="0 0 240 56" className="h-auto w-full" role="img" aria-label={`Warning in week ${a}, supplier stops in week ${b}`}>
        <line x1={4} x2={236} y1={20} y2={20} stroke="#d4d4d4" strokeWidth={2} strokeLinecap="round" />
        <line x1={x(a)} x2={x(b)} y1={20} y2={20} stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <circle cx={x(a)} cy={20} r={6} fill={INK} /><circle cx={x(b)} cy={20} r={6} fill={RED} />
        <text x={x(a)} y={46} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={INK}>{`Warning, wk ${a}`}</text>
        <text x={x(b)} y={46} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={RED}>{`Stop, wk ${b}`}</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 56" className="h-auto w-full" role="img" aria-label="Twelve weeks: the agents plan in every week, a monthly cycle in three of them">
      <text x={0} y={18} fontSize={9.5} fontWeight={600} fill={INK}>Agents</text>
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={50 + i * 15.6} y={8} width={12} height={12} rx={2} fill={INK} />)}
      <text x={0} y={44} fontSize={9.5} fontWeight={600} fill="#737373">Monthly</text>
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={50 + i * 15.6} y={34} width={12} height={12} rx={2} fill={i % 4 === 0 ? GREY : "#e5e5e5"} />)}
    </svg>
  );
}

/** One decision: the question, what the agents do in each stage, and what it gives. */
function Decision({ c }: { c: TowerCase }) {
  const Icon = CASE_ICON[c.id];
  return (
    <li data-case-card={c.id} className={cn(CARD, "flex flex-col")}>
      <div className="flex flex-col gap-1.5 p-4">
        <span className="flex items-center gap-2"><Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden /><Micro>{`Use case ${c.n}`}</Micro>
          {!c.built && <span className="ml-auto rounded-sm border border-[var(--hair-rule)] px-1.5 py-0.5 text-[11px] text-muted-foreground">In progress</span>}</span>
        <span className="text-lg font-semibold tracking-tight">{c.name}</span>
        <p className="text-[13px] leading-snug text-muted-foreground" data-question>{c.question}</p>
      </div>
      <ol className="flex flex-1 flex-col gap-3 border-t border-[var(--hair-divider)] p-4">
        {c.stages.map((s, i) => (
          <li key={s.name} data-stage={s.name} className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background" aria-hidden>{i + 1}</span>
            <span className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-baseline gap-x-2"><span className="text-sm font-semibold">{s.name}</span><Micro>{s.when}</Micro></span>
              <span className="text-[13px] leading-snug">{s.does}</span>
              <span className="text-xs text-muted-foreground">{s.agents.map((a) => partyFace(a).label).join(" \u00b7 ")}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="border-t border-[var(--hair-divider)] px-4 pt-3" data-picture><CasePicture id={c.id} /></div>
      <div className="flex items-end justify-between gap-3 px-4 pb-4 pt-2">
        <span className="flex flex-col"><span className="whitespace-nowrap text-[24px] font-semibold leading-tight tabular-nums tracking-tight">{OUTCOME[c.id][0]}</span>
          <span className="text-xs text-muted-foreground">{OUTCOME[c.id][1]}</span></span>
        {c.built && <Link to={`/control-tower?case=${c.id}`} className="flex min-h-11 items-center gap-1 rounded-sm bg-foreground px-4 text-[13px] font-medium text-background hover:opacity-90 md:h-9 md:min-h-0">Open<ArrowRight className="h-4 w-4" aria-hidden /></Link>}
      </div>
    </li>
  );
}

/** The cockpit: the quarter's figures, the three decisions, the team, and what the figures rest on. */
export default function Overview({ onAgent }: { onAgent: (id: string) => void }) {
  const H = "text-sm font-semibold";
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
        <h3 id="cases" className={H}>Decisions the agents support</h3>
        <ul className="grid gap-3 md:grid-cols-3">{TOWER_CASES.map((c) => <Decision key={c.id} c={c} />)}</ul>
      </section>

      <section aria-labelledby="team" data-section="team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="team" className={H}>The agent team</h3>
          <span className="text-xs text-muted-foreground">Click an agent for its rules and settings</span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-7" data-testid="team">
          {TOWER_AGENTS.map((a) => <AgentBox key={a.id} id={a.id} onOpen={onAgent} mind={a.judgement ? "Rules or AI" : "Rules"} />)}
        </div>
      </section>

      <section aria-labelledby="trust" data-section="trust" className="flex flex-col gap-3">
        <h3 id="trust" className={H}>Why you can trust the plan</h3>
        <div data-trust data-testid="baseline" className={cn(CARD, "flex flex-col")}>
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--hair-divider)] bg-[#fafafa] px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-foreground" aria-hidden />
            <span className="text-[13px] font-semibold">Simulation baseline</span>
            <Link to="/simulation-lab" className="ml-auto flex min-h-11 items-center gap-1 text-xs font-medium underline-offset-2 hover:underline md:min-h-0">Open the Simulation Lab<ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
          </div>
          <dl className="flex flex-col divide-y divide-[var(--hair-divider)]">
            {BASELINE.map(([k, v]) => (
              <div key={k} className="grid gap-x-4 px-4 py-1.5 md:grid-cols-[13rem_1fr]">
                <dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-mono text-[12px] leading-relaxed">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {RULES.map((t) => (
            <div key={t.title} data-trust className={cn(CARD, "flex flex-col")}>
              <span className="border-b border-[var(--hair-divider)] bg-[#fafafa] px-4 py-2 text-[13px] font-semibold">{t.title}</span>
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
          <span className="w-fit shrink-0 rounded-[3px] bg-foreground px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-background">Replay</span>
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
