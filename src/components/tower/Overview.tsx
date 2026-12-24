import { ArrowRight, CalendarClock, Radar, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { arm, headline, pct, signedMoney, study, firm } from "@/lib/sim/demoStory";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { strategist } from "@/lib/sim/demoJudgements";
import { RESOLVED_SETTINGS, settingMeaning } from "@/lib/sim/coordination";
import { formatMoney } from "@/lib/sim/money";
import { TOWER_AGENTS, partyFace } from "@/lib/sim/towerAgents";
import { TOWER_BASELINE } from "@/lib/sim/towerBaseline";
import { PLAN, PREPARE_REACT, SENSE, RECORDED_SETTINGS, TOWER_CASES, planTests, type CaseId, type TowerCase } from "@/lib/sim/towerCases";
import { AgentBox } from "./AgentRow";
import { Chip, Info, Micro } from "./CaseParts";
import NetworkMap from "./NetworkMap";
import { TONE } from "./tone";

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
 * every line computed: the demo project's data and policies by content hash, and the
 * Lab's own validation tests against the project's observed year.
 */
const window_ = study.measured_weeks.to - study.measured_weeks.from + 1;
const vb = TOWER_BASELINE;
const BASELINE: [string, string][] = [
  ["Data (simulation inputs)", `${study.project} \u00b7 ${vb.data.rows.suppliers} suppliers, ${vb.data.rows.materials} materials, ${vb.data.rows.customers} customers \u00b7 ${vb.dataHash}`],
  ["Policy", `the project\u2019s policies, key account first \u00b7 ${vb.policyHash}`],
  ["Engine", `scsim-${study.engine_version}`],
  ["Run", `${study.replications} replications \u00b7 root seed ${study.seed} \u00b7 CRN on`],
  ["Steady state from", `week ${study.measured_weeks.from}`],
  ["Horizon", `${study.horizon_weeks} weeks`],
  ["Analysis window", `${window_} weeks`],
  ["Validated", `${vb.pass ? "passed" : "not passed"} \u00b7 fill rate against ${vb.observedWeeks} observed weeks \u00b7 KS D ${vb.ks.d.toFixed(3)} (p ${vb.ks.p.toFixed(3)}) \u00b7 Welch t ${vb.t.t.toFixed(2)} (p ${vb.t.p.toFixed(3)}) \u00b7 statistical basis`],
  ["Evidence", `${pm(tower.fill)} with agents \u00b7 ${pm(usual.fill)} traditional planning \u00b7 ${study.generated_by}`],
];

const RULES: { title: string; tone: string; more: string; rows: [string, string][] }[] = [
  { title: "Guardrails", tone: TONE.pending,
    more: `Only a plan tested in the digital shadow may raise the price limit. Of the plans tested, ${tower.activity?.plans_switched.toFixed(1)} per run changed what the company did.`,
    rows: [
      ["Budget", setting("prep_budget")],
      ["Price", setting("max_bid_pct")],
      ["Bargaining", setting("max_rounds")],
      ["Alerts", setting("alert_threshold")],
      ["Plans tested", `${tower.activity?.rehearsals.toFixed(1)} per run`],
    ] },
  { title: "Generative AI", tone: TONE.ai,
    more: "An answer is checked against a schema, then tested in the digital shadow; if it does worse than the rules, the rules stay. Prompt and answer are stored with the run. No model is recorded yet, so the page shows no AI answer.",
    rows: [
      ["Where", "Risk sensor and planning lead only"],
      ["May", `Pick from a menu of ${strategist.menu.length} settings`],
      ["May not", "Set a quantity, a price or an order"],
    ] },
];

const OUTCOME: Record<CaseId, [string, string]> = {
  "prepare-react": [`${pct(PREPARE_REACT.usual)} \u2192 ${pct(PREPARE_REACT.agents)}`, "fill rate"],
  sense: [`${formatMoney(SENSE.unwarned.lost_sales)} \u2192 ${formatMoney(SENSE.warned.lost_sales)}`, `lost sales with ${SENSE.notice} weeks\u2019 notice`],
  plan: [`${pct(PLAN.demandOnly.static.mean)} \u2192 ${pct(PLAN.demandOnly.control_tower.mean)}`, "fill rate, demand rise"],
};

function Kpi({ label, usual: u, agents, delta }: { label: string; usual: string; agents: string; delta: string }) {
  return (
    <div className={cn(CARD, "flex flex-col gap-1 p-4")} data-kpi>
      <Micro>{label}</Micro>
      <span className="text-[28px] font-semibold leading-tight tabular-nums tracking-tight">{agents}</span>
      <span className="text-xs text-muted-foreground">Traditional planning <span className="font-semibold tabular-nums text-[var(--brand-red)]">{u}</span></span>
      <span className="mt-2 border-t border-[var(--hair-divider)] pt-2 text-xs font-semibold tabular-nums" style={{ color: TONE.agents }}>{delta}</span>
    </div>
  );
}

const INK = TONE.agents, GREY = "#a3a3a3", RED = "#bf2330";

/** One small picture per decision, drawn from the study: ink for the agents, grey for the usual plan, red for trouble. */
function CasePicture({ id }: { id: CaseId }) {
  if (id === "prepare-react") {
    const from = 24, to = 50, w = 240, h = 56, base = 44;
    const x = (k: number) => 2 + ((k - from) / (to - from)) * (w - 4);
    const y = (f: number) => 3 + (1 - f) * (base - 6);
    const path = (f: number[]) => Array.from({ length: to - from + 1 }, (_, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(f[from + i]).toFixed(1)}`).join(" ");
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img"
        aria-label={`Fill rate by week. ${firm(e.outage.supplier)} is disrupted in weeks ${e.outage.from_week} to ${e.outage.to_week}: traditional planning falls to zero, the agents keep delivering.`}>
        <rect x={x(e.outage.from_week)} y={0} width={x(e.outage.to_week + 1) - x(e.outage.from_week)} height={base} fill={RED} opacity={0.08} />
        <path d={path(usual.weekly.fill)} fill="none" stroke={GREY} strokeWidth={1.5} strokeDasharray="3 3" />
        <path d={path(tower.weekly.fill)} fill="none" stroke={INK} strokeWidth={2} />
        <text x={x(e.outage.from_week)} y={h - 1} fontSize={8.5} fill={RED}>{`${firm(e.outage.supplier)} disrupted, wk ${e.outage.from_week}\u2013${e.outage.to_week}`}</text>
      </svg>
    );
  }
  if (id === "sense") {
    const a = e.supply_warning.week, b = e.outage.from_week, x = (k: number) => 16 + ((k - 18) / 16) * 208;
    return (
      <svg viewBox="0 0 240 56" className="h-auto w-full" role="img" aria-label={`Signal in week ${a}, supplier is disrupted in week ${b}`}>
        <line x1={4} x2={236} y1={20} y2={20} stroke="#d4d4d4" strokeWidth={2} strokeLinecap="round" />
        <line x1={x(a)} x2={x(b)} y1={20} y2={20} stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <circle cx={x(a)} cy={20} r={6} fill={INK} /><circle cx={x(b)} cy={20} r={6} fill={RED} />
        <text x={x(a)} y={46} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={INK}>{`Signal, wk ${a}`}</text>
        <text x={x(b)} y={46} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={RED}>{`Disruption, wk ${b}`}</text>
      </svg>
    );
  }
  // Every plan test of the run. The engine tests only once something looks wrong, so none falls in a calm week.
  const calm = planTests(recordedTrace);
  const bw = 236 / calm.length;
  return (
    <svg viewBox="0 0 240 56" className="h-auto w-full" role="img"
      aria-label={`Plan tests in ${calm.length} weeks after the signal: the agents changed the plan in ${calm.filter((t) => t.kept !== "as_planned").length}.`}>
      {calm.map((t, i) => <rect key={t.week} x={2 + i * bw + 1} y={6} width={Math.max(2, bw - 2)} height={26} rx={1} fill={t.kept !== "as_planned" ? INK : "#e5e5e5"} />)}
      <text x={2} y={48} fontSize={9.5} fontWeight={600} fill={INK}>{`Plan changed in ${calm.filter((t) => t.kept !== "as_planned").length} of ${calm.length} tested weeks`}</text>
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
          <Chip tone={c.built ? TONE.agents : TONE.pending} className="ml-auto">{c.built ? "Ready" : "In progress"}</Chip></span>
        <span className="text-lg font-semibold tracking-tight">{c.name}</span>
        <p className="text-[13px] leading-snug text-muted-foreground" data-question>{c.question}</p>
      </div>
      <ol className="flex flex-1 flex-col gap-2 border-t border-[var(--hair-divider)] p-4">
        {c.stages.map((st, i) => (
          <li key={st.name} data-stage={st.name} className="flex items-center gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background" aria-hidden>{i + 1}</span>
            <span className="w-[4.5rem] shrink-0 text-sm font-semibold">{st.name}</span>
            <span className="flex-1 text-[13px] leading-snug text-muted-foreground">{st.does}</span>
            <Info label={st.name}><b>{st.when}.</b> {st.agents.map((x) => partyFace(x).label).join(", ")}.</Info>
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
        <h2 id="cockpit" className="text-xl font-semibold tracking-tight md:text-[26px]"><span className="text-muted-foreground">One supplier disruption.</span> A team of agents plans it.</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Fill rate" agents={pct(headline.tower.fill)} usual={pct(headline.usual.fill)} delta={pts(headline.fillGain.mean)} />
          <Kpi label="Net revenue" agents={formatMoney(tower.net_revenue.mean)} usual={formatMoney(usual.net_revenue.mean)} delta={signedMoney(headline.gain.mean)} />
          <Kpi label="Cost of the disruption" agents={formatMoney(tower.cost_of_resilience.mean)} usual={formatMoney(usual.cost_of_resilience.mean)} delta={`${formatMoney(tower.lost_sales.mean)} of it lost sales`} />
          <Kpi label="Lost sales" agents={formatMoney(tower.lost_sales.mean)} usual={formatMoney(usual.lost_sales.mean)} delta={`Signal ${SENSE.notice} weeks before the disruption`} />
        </div>
      </section>

      <NetworkMap />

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
            <span className="h-2 w-2 rounded-full" style={{ background: TONE.agents }} aria-hidden />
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
              <span className="flex items-center gap-2 border-b border-[var(--hair-divider)] bg-[#fafafa] px-4 py-2 text-[13px] font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: t.tone }} aria-hidden />{t.title}<Info label={t.title}>{t.more}</Info></span>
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
          <Chip tone={TONE.pending} className="shrink-0">Recorded</Chip>
          <p className="flex items-center gap-1 text-[13px] font-medium leading-snug">Recorded run. Each use case runs it live. The demo project: an invented company.<Info label="the recorded run">Run live in a use case computes the demo project now, by the real engine in your browser. The figures show how the agents work, not what a real company saves.</Info></p>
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
