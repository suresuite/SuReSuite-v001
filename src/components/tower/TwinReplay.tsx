import { useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ARM_WORDS, arm, money, pct, signedMoney, study, type ArmKey } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import {
  STEP_NAMES, backupUnits, nowLine, customerFill, moments, scoreSoFar, supplierOrders, weekState, type Moment, type Place,
} from "@/lib/sim/towerReplay";
import type { Act } from "@/lib/sim/decisionTrace";
import { STORY_COLORS, STORY_WEEKS } from "@/components/demo/story/storyTheme";
import type { Playback } from "@/components/demo/story/usePlayback";

const e = study.events;
const STEPS: ArmKey[] = ["central", "agents_v1", "prepare", "internal", "revenue", "tower"];
/** A customer counts as served late in a week below this share of its orders. */
const LATE = 0.95;

const H = 290;
const rowY = (i: number, n: number) => 40 + (i * (H - 96)) / Math.max(1, n - 1);

/** A decision with its number, the same on the chart, the map and the list. */
type Pin = Moment & { n: number };

interface MapProps { armKey: ArmKey; week: number; agents: boolean; shown: Pin[]; onOpen?: (m: Moment) => void }

/** One copy of the company in one week. Thick lines carry more; red is late or stopped. */
function WeekMap({ armKey, week, agents, shown, onOpen }: MapProps) {
  const s = weekState(armKey, week);
  const suppliers = study.network.suppliers;
  const customers = study.network.customers;
  const backup = armKey === "tower" ? backupUnits(recordedTrace, week) : 0;
  const ok = agents ? STORY_COLORS.agents : STORY_COLORS.usual;
  const at = (place: Place): { x: number; y: number } => {
    if (place === "plant") return { x: 210, y: H / 2 + 46 };
    const [kind, id] = place.split(":");
    if (kind === "supplier") return { x: 82, y: rowY(suppliers.findIndex((x) => x.id === id), suppliers.length) + 4 };
    return { x: 334, y: rowY(customers.findIndex((x) => x.id === id), customers.length) + 4 };
  };
  const late = customers.filter((c) => customerFill(armKey, c.id, week) < LATE).map((c) => c.id);
  const label = `Week ${week}. ${s.down ? `Supplier ${s.down} is stopped. ` : ""}`
    + (late.length ? `Served late: customer ${late.join(", ")}.` : "Every customer is served.");
  return (
    <svg viewBox={`0 0 420 ${H}`} role="img" aria-label={label} className="mx-auto h-auto max-h-[280px] w-full">
      {suppliers.map((sup, i) => {
        const stopped = s.down === sup.id;
        const boosted = sup.id === e.rival.supplier && backup > 0;
        const ordered = supplierOrders(armKey, sup.id, week);
        return (
          <line key={sup.id} x1={76} y1={rowY(i, suppliers.length)} x2={166} y2={H / 2}
            stroke={stopped ? STORY_COLORS.trouble : boosted ? STORY_COLORS.agents : "#c4c4c4"}
            strokeWidth={stopped ? 1 : Math.min(7, Math.max(0.75, 2.5 * ordered))}
            strokeDasharray={stopped ? "3 5" : undefined} />
        );
      })}
      {customers.map((c, i) => {
        const f = customerFill(armKey, c.id, week);
        return (
          <line key={c.id} x1={254} y1={H / 2} x2={340} y2={rowY(i, customers.length)}
            stroke={f < LATE ? STORY_COLORS.trouble : ok}
            strokeWidth={Math.max(1, (c.key && s.surge ? 6.5 : 4.5) * f)}
            strokeDasharray={f < 0.05 ? "3 5" : undefined} />
        );
      })}
      {suppliers.map((sup, i) => {
        const y = rowY(i, suppliers.length);
        const stopped = s.down === sup.id;
        return (
          <g key={sup.id}>
            <rect x={8} y={y - 13} width={68} height={26} rx={4} fill={stopped ? "#fbe9eb" : "#fff"}
              stroke={stopped ? STORY_COLORS.trouble : "#9a9a9a"} strokeWidth={stopped ? 2 : 1} />
            <text x={42} y={y + 4} textAnchor="middle" fontSize={11} fill="#171717">{`Supplier ${sup.id}`}</text>
            {stopped && <text x={8} y={y - 18} fontSize={9} fill={STORY_COLORS.trouble} fontWeight={600}>stopped</text>}
          </g>
        );
      })}
      <rect x={166} y={H / 2 - 30} width={88} height={60} rx={4} fill="#171717" />
      <text x={210} y={H / 2 + 4} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={600}>Factory</text>
      {customers.map((c, i) => {
        const y = rowY(i, customers.length);
        const isLate = customerFill(armKey, c.id, week) < LATE;
        return (
          <g key={c.id}>
            <rect x={340} y={y - 13} width={72} height={26} rx={4} fill={isLate ? "#fbe9eb" : "#fff"}
              stroke={isLate ? STORY_COLORS.trouble : "#171717"} strokeWidth={c.key ? 2.5 : 1} />
            <text x={376} y={y + 4} textAnchor="middle" fontSize={11} fill="#171717" fontWeight={c.key ? 700 : 400}>
              {`Customer ${c.id}`}
            </text>
            <text x={412} y={y + 27} textAnchor="end" fontSize={10} fontWeight={600} data-served={c.id}
              fill={isLate ? STORY_COLORS.trouble : "#6b6b6b"}>
              {`${whole0(customerFill(armKey, c.id, week))} delivered`}
            </text>
            {c.key && (
              <text x={412} y={y - 18} textAnchor="end" fontSize={9} fill={s.surge ? STORY_COLORS.trouble : "#171717"}
                fontWeight={s.surge ? 600 : 400}>
                {s.surge ? "key customer, ordering more" : "key customer"}
              </text>
            )}
          </g>
        );
      })}
      {shown.map((m) => {
        const p = at(m.place);
        const n = shown.filter((x) => x.place === m.place && x.week < m.week).length;
        const cx = m.place.startsWith("customer") ? p.x - 4 - n * 17 : m.place === "plant" ? p.x : p.x + 4 + n * 17;
        return (
          <g key={`${m.place}-${m.week}`} role="button" tabIndex={0} className="cursor-pointer" data-moment={m.week}
            aria-label={`Week ${m.week}: ${m.label}. Open the conversation.`}
            onClick={() => onOpen?.(m)}
            onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onOpen?.(m); } }}>
            <circle cx={cx} cy={p.y - 4} r={8} fill={STORY_COLORS.agents} stroke="#fff" strokeWidth={1.5} />
            <text x={cx} y={p.y - 0.5} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#fff">{m.n}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** A share as a whole percentage: the chart and the map have no room for a decimal. */
const whole0 = (x: number) => `${(x * 100).toFixed(0)} %`;

const SPAN = STORY_WEEKS.to - STORY_WEEKS.from;
const xOf = (week: number) => ((week - STORY_WEEKS.from) / SPAN) * 100;
const WEEKS: number[] = Array.from({ length: SPAN + 1 }, (_, i) => STORY_WEEKS.from + i);

interface ChartProps { right: ArmKey; week: number | null; shown: Pin[]; onSeek: (w: number) => void; onOpen: (m: Pin) => void }

/**
 * The quarter as one picture, and the control that moves through it: the share
 * of orders delivered each week under both plans, with the trouble drawn behind.
 */
function QuarterChart({ right, week, shown, onSeek, onOpen }: ChartProps) {
  const series = (key: ArmKey) => WEEKS.map((w) => weekState(key, w).fill);
  const path = (ys: number[]) => ys.map((y, i) => `${i === 0 ? "M" : "L"}${xOf(WEEKS[i]).toFixed(2)},${(100 - y * 100).toFixed(2)}`).join(" ");
  const usual = series("static");
  const agents = series(right);
  const at = week ?? STORY_WEEKS.to;
  const i = at - STORY_WEEKS.from;
  const band = (from: number, to: number) => ({ left: `${xOf(Math.max(from, STORY_WEEKS.from))}%`, width: `${xOf(Math.min(to, STORY_WEEKS.to)) - xOf(Math.max(from, STORY_WEEKS.from))}%` });
  const tip = (v: number, tone: "usual" | "agents", name: string) => (
    <span className="absolute z-10 -translate-y-1/2 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white"
      data-tip={tone}
      style={{ top: `${100 - v * 100}%`, background: tone === "agents" ? STORY_COLORS.agents : "#5f5f5f",
        ...(xOf(at) > 80 ? { right: `calc(${100 - xOf(at)}% + 8px)` } : { left: `calc(${xOf(at)}% + 8px)` }) }}>
      {`${name} ${whole0(v)}`}
    </span>
  );
  // Two tips on one spot would cover each other: keep them a line apart.
  const close = Math.abs(usual[i] - agents[i]) < 0.16;
  return (
    <div className="flex flex-col gap-1 pl-9" data-testid="quarter-chart">
      <div className="relative h-6 text-[11px] font-medium" aria-hidden>
        <span className="absolute inset-y-0 flex items-center truncate rounded-sm px-1.5 text-white" style={{ ...band(e.outage.from_week, e.outage.to_week + 1), background: STORY_COLORS.trouble }}>
          {`Supplier ${e.outage.supplier} stopped`}
        </span>
        <span className="absolute inset-y-0 hidden items-center whitespace-nowrap border-l-2 pl-1.5 md:flex" style={{ left: `${xOf(e.supply_warning.week)}%`, borderColor: STORY_COLORS.trouble, color: STORY_COLORS.trouble }}>
          Warning
        </span>
      </div>
      <div className="relative h-28 md:h-36">
        <div className="absolute inset-y-0 rounded-sm" aria-hidden style={{ ...band(e.outage.from_week, e.outage.to_week + 1), background: "#bf23300f" }} />
        <span className="absolute -left-9 top-0 -translate-y-1/2 text-[10px] text-muted-foreground" aria-hidden>100 %</span>
        <span className="absolute -left-9 bottom-0 translate-y-1/2 text-[10px] text-muted-foreground" aria-hidden>0 %</span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img"
          aria-label={`Orders delivered each week, weeks ${STORY_WEEKS.from} to ${STORY_WEEKS.to}. Usual plan falls to ${whole0(Math.min(...usual))}; with the agents the lowest week is ${whole0(Math.min(...agents))}.`}>
          <line x1={0} x2={100} y1={0} y2={0} stroke="#e4e4e4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <line x1={0} x2={100} y1={100} y2={100} stroke="#e4e4e4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={`${path(usual)} L100,100 L0,100 Z`} fill={STORY_COLORS.usual} opacity={0.1} />
          <path d={path(usual)} fill="none" stroke={STORY_COLORS.usual} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <path d={path(agents)} fill="none" stroke={STORY_COLORS.agents} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {week !== null && <rect x={xOf(at)} y={0} width={100 - xOf(at)} height={100} fill="#fff" opacity={0.72} />}
          {week !== null && <line x1={xOf(at)} x2={xOf(at)} y1={-4} y2={100} stroke="#171717" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
        </svg>
        {week !== null && (
          <>
            {tip(agents[i], "agents", "Agents")}
            <span className={cn("contents", close && "[&>span]:mt-6")}>{tip(usual[i], "usual", "Usual")}</span>
          </>
        )}
        {week === null && (
          <>
            <span className="absolute left-1 top-1.5 text-[11px] font-semibold" style={{ color: STORY_COLORS.agents }}>With the agents</span>
            <span className="absolute bottom-1.5 text-[11px] font-semibold text-[#5f5f5f]" style={{ left: `calc(${xOf(e.outage.from_week + 4)}% + 4px)` }}>Usual plan</span>
          </>
        )}
        <input type="range" aria-label="Week of the quarter" className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          min={STORY_WEEKS.from} max={STORY_WEEKS.to} value={at} onChange={(ev) => onSeek(Number(ev.target.value))} />
      </div>
      <div className={cn("relative hidden h-7", shown.length > 0 && "md:block")}>
                {shown.map((m, k) => {
          const w = Math.max(m.week, STORY_WEEKS.from);
          const same = shown.slice(0, k).filter((x) => Math.max(x.week, STORY_WEEKS.from) === w).length;
          return (
            <button key={m.n} type="button" title={`Week ${m.week}: ${m.label}`} data-dot={m.week}
              aria-label={`Week ${m.week}: ${m.label}. Open the conversation.`} onClick={() => onOpen(m)}
              className="absolute top-0.5 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-2 ring-background"
              style={{ left: `calc(${xOf(w)}% + ${same * 22}px)`, background: STORY_COLORS.agents }}>
              {m.n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Score({ title, label, value, sub, tone }: { title: string; label: string; value: string; sub: string; tone: "usual" | "agents" }) {
  return (
    <div className="flex min-w-0 items-end justify-between gap-3 px-3 pb-1 pt-3 md:px-4" data-score={tone}>
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" aria-hidden style={{ background: tone === "agents" ? STORY_COLORS.agents : STORY_COLORS.usual }} />
          {title}
        </span>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="text-3xl font-semibold leading-none tabular-nums tracking-tight md:text-4xl"
          style={{ color: tone === "agents" ? STORY_COLORS.agents : undefined }}>{value}</span>
        <span className="text-[11px] text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

interface Props {
  pb: Playback;
  /** Open the recorded conversation at a decision. */
  onOpen: (act: Act, week: number) => void;
}

/**
 * "Same storm, two outcomes": one company, one quarter, lived with its usual
 * plan and with the agents, played week by week (docs/design/control-tower-page.md).
 */
export default function TwinReplay({ pb, onOpen }: Props) {
  const [right, setRight] = useState<ArmKey>("tower");
  const [side, setSide] = useState<"usual" | "agents">("agents");
  const all: Pin[] = useMemo(() => moments(recordedTrace).map((m, k) => ({ ...m, n: k + 1 })), []);
  const whole = pb.week === null;
  const week = pb.week ?? STORY_WEEKS.to;
  // With nothing playing the picture shows the hardest stretch, and says which week it is.
  const drawn = pb.week ?? e.surge.from_week + 4;
  // Decisions appear as the quarter plays; the result below names the three that mattered.
  const shown = right === "tower" && !whole ? all.filter((m) => m.week <= week) : [];
  const rightName = right === "tower" ? "With the agents" : ARM_WORDS[right].name;
  const score = (key: ArmKey) => {
    if (whole) return { value: pct(arm(key).fill.mean), label: "whole quarter", sub: `${money(arm(key).lost_sales.mean)} of sales lost` };
    return { value: whole0(weekState(key, week).fill), label: "delivered this week", sub: `${money(scoreSoFar(key, week).notDelivered)} not delivered so far` };
  };
  const u = score("static");
  const a = score(right);
  const step = arm(right);
  return (
    <div className="flex flex-col gap-5" data-testid="twin-replay">
      <div className="flex flex-col gap-3 rounded-lg border border-border p-3 md:p-5">
        <div className="flex items-center gap-3 md:gap-4">
          <Button className="h-12 w-12 shrink-0 rounded-full p-0 md:h-14 md:w-14" data-testid="play-quarter"
            aria-label={pb.playing ? "Pause" : pb.reducedMotion ? "Start at the first week" : "Play the quarter"}
            onClick={pb.playing ? pb.pause : pb.play}>
            {pb.playing ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="ml-0.5 h-5 w-5" aria-hidden />}
          </Button>
          <div className="flex min-w-0 flex-col" aria-live="polite">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground" data-testid="now-week">
              {whole ? `Weeks ${STORY_WEEKS.from}\u2013${STORY_WEEKS.to}` : `Week ${week}`}
            </span>
            <span className="text-lg font-semibold leading-snug tracking-tight md:text-2xl" data-testid="now-line">{nowLine(pb.week)}</span>
          </div>
        </div>
        <QuarterChart right={right} week={pb.week} shown={shown} onSeek={pb.seek} onOpen={(m) => onOpen(m.act, m.week)} />
      </div>

      <div role="group" aria-label="Which plan to look at" className="flex gap-1 md:hidden">
        {(["usual", "agents"] as const).map((k) => (
          <Button key={k} size="sm" variant={side === k ? "default" : "outline"} aria-pressed={side === k}
            className="min-h-11 flex-1" onClick={() => setSide(k)}>
            {k === "usual" ? "Usual plan" : "With agents"}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <div className={cn("rounded-lg border border-border bg-muted/30", side !== "usual" && "hidden md:block")}>
          <Score tone="usual" title="Usual plan" {...u} />
          <div className="px-2 pb-2"><WeekMap armKey="static" week={drawn} agents={false} shown={[]} /></div>
        </div>
        <div className={cn("rounded-lg border-2", side !== "agents" && "hidden md:block")} style={{ borderColor: STORY_COLORS.agents }}>
          <Score tone="agents" title={rightName} {...a} />
          <div className="px-2 pb-2"><WeekMap armKey={right} week={drawn} agents shown={shown} onOpen={(m) => onOpen(m.act, m.week)} /></div>
          {shown.length > 0 && (
            <ol className="flex flex-wrap gap-1.5 border-t border-border px-3 py-2.5 md:px-4" aria-label="What the agents did so far">
              {shown.map((m) => (
                <li key={m.n}>
                  <button type="button" data-decision={m.act} onClick={() => onOpen(m.act, m.week)}
                    className="flex min-h-11 items-center gap-1.5 rounded-full border border-border py-1 pl-1 pr-2.5 text-xs hover:bg-muted md:min-h-0">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white" aria-hidden style={{ background: STORY_COLORS.agents }}>{m.n}</span>
                    {m.label}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <section className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4" aria-labelledby="steps-title">
        <h2 id="steps-title" className="shrink-0 text-sm font-medium text-muted-foreground">Compare with</h2>
        <div role="group" aria-label="The plan on the right" className="flex flex-wrap gap-1">
          {STEPS.map((k) => (
            <button key={k} type="button" aria-pressed={right === k} onClick={() => setRight(k)}
              className={cn("min-h-11 rounded-full border px-3 text-sm md:min-h-0 md:py-1",
                right === k ? "border-transparent font-medium text-white" : "border-border text-muted-foreground hover:text-foreground")}
              style={right === k ? { background: STORY_COLORS.agents } : undefined}>
              {STEP_NAMES[k]}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground md:ml-auto" data-testid="step-line">
          <span className="font-medium tabular-nums text-foreground">{pct(step.fill.mean)}</span>
          {step.d_net_revenue && (
            <span className="tabular-nums">{` \u00b7 ${step.d_net_revenue.significant ? signedMoney(step.d_net_revenue.mean) : "too small to be sure"}`}</span>
          )}
        </p>
      </section>
    </div>
  );
}
