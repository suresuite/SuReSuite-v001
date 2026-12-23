import { ArrowRight, BadgeCheck, Database, FlaskConical, MessagesSquare, ScrollText } from "lucide-react";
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
import { STORY_COLORS } from "@/components/demo/story/storyTheme";

const BLUE = STORY_COLORS.agents;
const RED = STORY_COLORS.trouble;
const GREY = STORY_COLORS.usual;

const e = study.events;
const tower = arm("tower");

const usual = arm("static");
const pts = (x: number) => `+${(x * 100).toFixed(1)} points`;

/** Orders delivered by week, usual plan against the agents: the recorded series. */
function Spark({ from = 24, to = 50, w = 220, h = 44, labels = false }: { from?: number; to?: number; w?: number; h?: number; labels?: boolean }) {
  const x = (k: number) => 2 + ((k - from) / (to - from)) * (w - 4);
  const y = (f: number) => 3 + (1 - f) * (h - 6);
  const path = (f: number[]) => Array.from({ length: to - from + 1 }, (_, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(f[from + i]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Orders delivered by week: the usual plan falls to zero during the outage; with the agents deliveries hold.">
      <rect x={x(e.outage.from_week)} y={0} width={x(e.outage.to_week + 1) - x(e.outage.from_week)} height={h} fill={RED} opacity={0.07} rx={2} />
      <path d={`${path(tower.weekly.fill)} L${x(to)},${h} L${x(from)},${h} Z`} fill={BLUE} opacity={0.1} />
      <path d={path(usual.weekly.fill)} fill="none" stroke={GREY} strokeWidth={1.5} strokeDasharray="3 3" />
      <path d={path(tower.weekly.fill)} fill="none" stroke={BLUE} strokeWidth={2} />
      {labels && <text x={x(e.outage.from_week) + 4} y={h - 5} fontSize={8.5} fontWeight={600} fill={RED}>{`Supplier ${e.outage.supplier} stopped`}</text>}
    </svg>
  );
}

/** Two bars on one scale: the usual plan above, the agents below. */
function Pair({ a, b, good }: { a: number; b: number; good: "high" | "low" }) {
  const max = Math.max(a, b);
  return (
    <div className="flex flex-col gap-1" aria-hidden>
      <span className="h-1.5 rounded-full" style={{ width: `${(a / max) * 100}%`, minWidth: 4, background: good === "low" ? RED : GREY }} />
      <span className="h-1.5 rounded-full" style={{ width: `${(b / max) * 100}%`, minWidth: 4, background: BLUE }} />
    </div>
  );
}

function Kpi({ label, usual: u, agents, delta, children }: { label: string; usual: string; agents: string; delta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-[var(--hair-border)] bg-card p-4 shadow-[var(--shadow-xs)]" data-kpi>
      <div className="flex items-start justify-between gap-2">
        <Micro>{label}</Micro>
        <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums" style={{ background: `${BLUE}14`, color: BLUE }}>{delta}</span>
      </div>
      <span className="text-[28px] font-semibold leading-none tabular-nums tracking-tight">{agents}</span>
      <div className="mt-auto flex flex-col gap-2 pt-1">{children}
        <span className="text-xs text-muted-foreground">Usual plan <span className="font-semibold tabular-nums text-foreground">{u}</span></span>
      </div>
    </div>
  );
}

const SUP_Y: Record<string, number> = { A: 38, B: 80, C: 122, D: 164, E: 206 };
const CUS_Y: Record<string, number> = { K: 56, R1: 122, R2: 188 };

/** The demo network as it stands in the outage: one supplier stopped, the backup carrying its part. */
function ChainPicture() {
  const out = e.outage.supplier;
  const backup = e.rival.supplier;
  return (
    <svg viewBox="0 0 520 250" className="h-auto w-full" role="img" data-testid="chain-picture"
      aria-label={`The demo network: ${study.network.suppliers.length} suppliers, one factory, ${study.network.customers.length} customers. Supplier ${out} is stopped; Supplier ${backup} is the backup the agents booked.`}>
      <text x={48} y={12} textAnchor="middle" fontSize={9.5} letterSpacing={1} className="fill-muted-foreground">SUPPLIERS</text>
      <text x={260} y={12} textAnchor="middle" fontSize={9.5} letterSpacing={1} className="fill-muted-foreground">OUR FACTORY</text>
      <text x={472} y={12} textAnchor="middle" fontSize={9.5} letterSpacing={1} className="fill-muted-foreground">CUSTOMERS</text>
      {study.network.suppliers.map((sup) => {
        const y = SUP_Y[sup.id];
        const stop = sup.id === out;
        const bk = sup.id === backup;
        return (
          <g key={sup.id}>
            <path d={`M86,${y} C150,${y} 150,122 196,122`} fill="none" stroke={stop ? RED : bk ? BLUE : "#d4d4d4"} strokeWidth={stop ? 1.5 : bk ? 3 : 1.5} strokeDasharray={stop ? "4 4" : undefined}
              className={bk ? "motion-safe:animate-pulse" : undefined} />
            <rect x={10} y={y - 17} width={76} height={34} rx={6} fill={stop ? "#fbeced" : bk ? "#e9f2fd" : "#fff"} stroke={stop ? RED : bk ? BLUE : "#d4d4d4"} />
            <text x={48} y={stop || bk ? y - 1 : y + 4} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={stop ? RED : bk ? BLUE : "#171717"}>{`Supplier ${sup.id}`}</text>
            {stop && <text x={48} y={y + 11} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={RED}>{`STOPPED ${e.outage.weeks} WKS`}</text>}
            {bk && <text x={48} y={y + 11} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={BLUE}>BACKUP</text>}
          </g>
        );
      })}
      {study.network.customers.map((c) => (
        <g key={c.id}>
          <path d={`M324,122 C380,122 380,${CUS_Y[c.id]} 426,${CUS_Y[c.id]}`} fill="none" stroke={BLUE} strokeWidth={c.key ? 3 : 2} opacity={0.85} />
          <rect x={426} y={CUS_Y[c.id] - 15} width={88} height={30} rx={6} fill="#fff" stroke="#d4d4d4" />
          <text x={470} y={CUS_Y[c.id] + 4} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#171717">{c.key ? "Key customer" : `Customer ${c.id}`}</text>
        </g>
      ))}
      <rect x={196} y={74} width={128} height={96} rx={10} fill={BLUE} />
      <text x={260} y={100} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{`${TOWER_AGENTS.length} agents plan`}</text>
      <text x={260} y={116} textAnchor="middle" fontSize={10} fill="#fff" opacity={0.85}>{`${study.network.products.length} products, every week`}</text>
      {TOWER_AGENTS.map((a, i) => <circle key={a.id} cx={212 + i * 16} cy={142} r={5} fill="#fff" opacity={a.judgement ? 1 : 0.55} />)}
      <text x={260} y={236} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">{`${pct(headline.tower.fill)} of orders still delivered`}</text>
    </svg>
  );
}

/** A small picture of what each decision is about, drawn from the study's events. */
function CasePicture({ id }: { id: CaseId }) {
  if (id === "prepare-react") return <Spark />;
  if (id === "sense") {
    const a = e.supply_warning.week, b = e.outage.from_week, x = (k: number) => 10 + ((k - 18) / 18) * 200;
    return (
      <svg viewBox="0 0 220 44" className="h-auto w-full" role="img" aria-label={`Warning in week ${a}, stop in week ${b}`}>
        <line x1={10} x2={210} y1={30} y2={30} stroke="#d4d4d4" strokeWidth={1.5} />
        <line x1={x(a)} x2={x(b)} y1={30} y2={30} stroke={BLUE} strokeWidth={3} />
        <circle cx={x(a)} cy={30} r={5} fill={BLUE} /><circle cx={x(b)} cy={30} r={5} fill={RED} />
        <text x={x(a)} y={14} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={BLUE}>{`Warning \u00b7 wk ${a}`}</text>
        <text x={x(b)} y={14} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={RED}>{`Stop \u00b7 wk ${b}`}</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 220 44" className="h-auto w-full" role="img" aria-label="A plan every week against a plan every month">
      <text x={0} y={13} fontSize={9.5} fontWeight={600} fill={BLUE}>Agents</text>
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={46 + i * 14.5} y={5} width={11} height={11} rx={2.5} fill={BLUE} />)}
      <text x={0} y={36} fontSize={9.5} fontWeight={600} fill={GREY}>Monthly</text>
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={46 + i * 14.5} y={28} width={11} height={11} rx={2.5} fill={i % 4 === 0 ? GREY : "#e5e5e5"} />)}
    </svg>
  );
}

const OUTCOME: Record<CaseId, { value: string; label: string }> = {
  "prepare-react": { value: pts(headline.fillGain.mean), label: "orders delivered" },
  sense: { value: `${e.outage.from_week - e.supply_warning.week} weeks`, label: "of notice before the stop" },
  plan: { value: "4 \u00d7", label: "as many plans as a monthly cycle" },
};

/** One decision: the question, then what the agents do stage by stage, then what it gives. */
function Decision({ c }: { c: TowerCase }) {
  const out = OUTCOME[c.id];
  return (
    <li data-case-card={c.id} className="grid gap-4 overflow-hidden rounded-md border border-[var(--hair-border)] bg-card p-4 shadow-[var(--shadow-xs)] md:grid-cols-[14rem_1fr_13rem] md:gap-6 md:p-5">
      <div className="flex flex-col gap-2">
        <span className="w-fit rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide" style={{ background: `${BLUE}14`, color: BLUE }}>{`Use case ${c.n}`}</span>
        <span className="text-lg font-semibold leading-tight tracking-tight">{c.name}</span>
        <p className="text-[13px] leading-snug text-muted-foreground" data-question>{c.question}</p>
      </div>
      <ol className="relative grid gap-3 md:auto-cols-fr md:grid-flow-col">
        {c.stages.map((s, i) => (
          <li key={s.name} data-stage={s.name} className="relative flex flex-col gap-1.5 md:pt-9">
            <span className="hidden md:block">
              {i < c.stages.length - 1 && <span className="absolute left-7 right-[-0.75rem] top-3.5 h-0.5" style={{ background: `${BLUE}40` }} aria-hidden />}
              <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: BLUE }} aria-hidden>{i + 1}</span>
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2"><span className="text-[15px] font-semibold">{s.name}</span><Micro>{s.when}</Micro></span>
            <span className="text-[13px] leading-snug">{s.does}</span>
            <span className="mt-auto flex flex-wrap items-center gap-1 pt-1.5" aria-label={`Agents: ${s.agents.map((a) => partyFace(a).label).join(", ")}`}>
              {s.agents.map((a) => {
                const Icon = AGENT_ICONS[partyFace(a).icon];
                return <span key={a} className="flex items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2 text-[11px] font-medium" style={{ background: `${BLUE}14`, color: BLUE }}><Icon className="h-3 w-3" strokeWidth={2} aria-hidden />{partyFace(a).label}</span>;
              })}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 rounded-md bg-[hsl(var(--surface-sunken))] p-3">
        <span className="flex flex-col"><span className="whitespace-nowrap text-2xl font-semibold leading-tight tabular-nums tracking-tight" style={{ color: BLUE }}>{out.value}</span>
          <span className="text-xs text-muted-foreground">{out.label}</span></span>
        <CasePicture id={c.id} />
        {c.built
          ? <Link to={`/control-tower?case=${c.id}`} style={{ background: BLUE }} className="mt-auto flex min-h-11 items-center justify-center gap-1 rounded-md px-3 text-[13px] font-semibold text-white hover:opacity-90 md:h-9 md:min-h-0">Open<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          : <span className="mt-auto w-fit rounded-full border border-[var(--hair-rule)] bg-card px-2 py-0.5 text-[11px] text-muted-foreground">In progress</span>}
      </div>
    </li>
  );
}

/** How a plan is made safe, left to right: nothing reaches the company untested. */
const PIPELINE: { icon: typeof Database; name: string; note: string }[] = [
  { icon: Database, name: "Your data", note: "One dataset version" },
  { icon: MessagesSquare, name: "Agents propose", note: "Rules, or AI from a menu" },
  { icon: FlaskConical, name: "Simulator tests", note: `scsim ${study.engine_version}` },
  { icon: BadgeCheck, name: "Finance approves", note: "Within the budget" },
  { icon: ScrollText, name: "Logged", note: "Every message, by week" },
];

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
  const lead = TOWER_AGENTS.find((a) => a.id === "orchestrator")!;
  return (
    <div className="flex flex-col gap-8" data-screen="overview">
      <section aria-labelledby="cockpit" className="flex flex-col gap-3">
        <div className="grid items-center gap-6 rounded-md border border-[var(--hair-border)] bg-card p-5 shadow-[var(--shadow-xs)] md:grid-cols-[1fr_1.15fr] md:p-7" data-testid="hero">
          <div className="flex flex-col gap-4">
            <span className="w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide" style={{ background: `${BLUE}14`, color: BLUE }}>Multi-agent planning</span>
            <h2 id="cockpit" className="text-2xl font-semibold leading-tight tracking-tight md:text-[34px]">A supplier stops for {e.outage.weeks} weeks. <span style={{ color: BLUE }}>The agents keep delivering.</span></h2>
            <div className="flex items-end gap-4">
              <span className="text-5xl font-semibold leading-none tabular-nums tracking-tight md:text-[64px]" style={{ color: BLUE }}>{pct(headline.tower.fill)}</span>
              <span className="flex flex-col pb-1 text-[13px] text-muted-foreground"><span>orders delivered</span><span>usual plan <span className="font-semibold tabular-nums" style={{ color: RED }}>{pct(headline.usual.fill)}</span></span></span>
            </div>
            <Link to="/control-tower?case=prepare-react" style={{ background: BLUE }} className="flex min-h-11 w-fit items-center gap-1.5 rounded-md px-4 text-sm font-semibold text-white hover:opacity-90 md:h-10 md:min-h-0">See how<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
          <ChainPicture />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Orders delivered" agents={pct(headline.tower.fill)} usual={pct(headline.usual.fill)} delta={pts(headline.fillGain.mean)}><Spark h={30} /></Kpi>
          <Kpi label="Net revenue" agents={formatMoney(tower.net_revenue.mean)} usual={formatMoney(usual.net_revenue.mean)} delta={signedMoney(headline.gain.mean)}><Pair a={usual.net_revenue.mean} b={tower.net_revenue.mean} good="high" /></Kpi>
          <Kpi label="Cost of the disruption" agents={formatMoney(tower.cost_of_resilience.mean)} usual={formatMoney(usual.cost_of_resilience.mean)} delta={`\u2212${formatMoney(usual.cost_of_resilience.mean - tower.cost_of_resilience.mean)}`}><Pair a={usual.cost_of_resilience.mean} b={tower.cost_of_resilience.mean} good="low" /></Kpi>
          <Kpi label="Notice before the stop" agents={`${e.outage.from_week - e.supply_warning.week} weeks`} usual="None" delta={`Week ${e.supply_warning.week}`}><Pair a={0} b={1} good="high" /></Kpi>
        </div>
      </section>

      <section aria-labelledby="cases" data-section="cases" className="flex flex-col gap-3">
        <h3 id="cases" className="text-lg font-semibold tracking-tight">Three decisions the agents support</h3>
        <ul className="flex flex-col gap-3">{TOWER_CASES.map((c) => <Decision key={c.id} c={c} />)}</ul>
      </section>

      <section aria-labelledby="team" data-section="team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 id="team" className="text-lg font-semibold tracking-tight">The agent team</h3>
          <span className="text-xs text-muted-foreground">Click an agent for its rules and settings</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-7" data-testid="team">
          {TOWER_AGENTS.map((a) => <AgentBox key={a.id} id={a.id} onOpen={onAgent} lead={a.id === lead.id} mind={a.judgement ? "Rules or AI" : "Rules"} />)}
        </div>
      </section>

      <section aria-labelledby="trust" data-section="trust" className="flex flex-col gap-3">
        <h3 id="trust" className="text-lg font-semibold tracking-tight">Why you can trust the plan</h3>
        <ol className="grid grid-cols-2 gap-2 rounded-md border border-[var(--hair-border)] bg-card p-4 shadow-[var(--shadow-xs)] md:grid-cols-5 md:gap-0" data-testid="pipeline">
          {PIPELINE.map((p, i) => (
            <li key={p.name} className="relative flex items-center gap-3 md:px-3">
              {i > 0 && <span className="absolute -left-1 top-1/2 hidden h-0.5 w-3 -translate-y-1/2 md:block" style={{ background: `${BLUE}40` }} aria-hidden />}
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: `${BLUE}14`, color: BLUE }}><p.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden /></span>
              <span className="flex min-w-0 flex-col"><span className="text-[13px] font-semibold leading-tight">{p.name}</span><span className="text-[11.5px] leading-snug text-muted-foreground">{p.note}</span></span>
            </li>
          ))}
        </ol>
        <div className="grid gap-3 md:grid-cols-2">
          {TRUST.map((t) => (
            <div key={t.title} data-trust className="flex flex-col rounded-md border border-[var(--hair-border)] bg-card shadow-[var(--shadow-xs)]">
              <span className="flex items-center gap-2 border-b border-[var(--hair-divider)] px-4 py-2.5 text-sm font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: BLUE }} aria-hidden />{t.title}</span>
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
