import { useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ARM_WORDS, arm, money, pct, signedMoney, study, type ArmKey } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import {
  STEP_NAMES, backupUnits, customerFill, moments, scoreSoFar, supplierOrders, weekState, type Moment, type Place,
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

interface MapProps { armKey: ArmKey; week: number; agents: boolean; shown: Moment[]; onOpen?: (m: Moment) => void }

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
    if (kind === "supplier") return { x: 8, y: rowY(suppliers.findIndex((x) => x.id === id), suppliers.length) + 26 };
    return { x: 412, y: rowY(customers.findIndex((x) => x.id === id), customers.length) + 26 };
  };
  const latest = new Map<Place, Moment>();
  for (const m of shown) latest.set(m.place, m);
  const late = customers.filter((c) => customerFill(armKey, c.id, week) < LATE).map((c) => c.id);
  const label = `Week ${week}. ${s.down ? `Supplier ${s.down} is stopped. ` : ""}`
    + (late.length ? `Served late: customer ${late.join(", ")}.` : "Every customer is served.");
  return (
    <svg viewBox={`0 0 420 ${H}`} role="img" aria-label={label} className="h-auto w-full">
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
            {stopped && <text x={82} y={y - 6} fontSize={9} fill={STORY_COLORS.trouble} fontWeight={600}>stopped</text>}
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
            {c.key && (
              <text x={412} y={y - 18} textAnchor="end" fontSize={9} fill={s.surge ? STORY_COLORS.trouble : "#171717"}
                fontWeight={s.surge ? 600 : 400}>
                {s.surge ? "key customer, ordering more" : "key customer"}
              </text>
            )}
          </g>
        );
      })}
      {[...latest.values()].map((m) => {
        const p = at(m.place);
        const w = m.label.length * 5 + 42;
        const x = m.place.startsWith("customer") ? p.x - w : m.place === "plant" ? p.x - w / 2 : p.x;
        return (
          <g key={`${m.place}-${m.week}`} role="button" tabIndex={0} className="cursor-pointer" data-moment={m.week}
            aria-label={`Week ${m.week}: ${m.label}. Open the conversation.`}
            onClick={() => onOpen?.(m)}
            onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onOpen?.(m); } }}>
            <rect x={x} y={p.y - 11} width={w} height={16} rx={3} fill={STORY_COLORS.agents} />
            <text x={x + 5} y={p.y + 0.5} fontSize={9.5} fill="#fff">{`wk ${m.week} \u00b7 ${m.label}`}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Score({ title, value, sub, tone }: { title: string; value: string; sub: string; tone: "usual" | "agents" }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-l-4 pl-3" data-score={tone}
      style={{ borderColor: tone === "agents" ? STORY_COLORS.agents : STORY_COLORS.usual }}>
      <span className="text-sm font-medium">{title}</span>
      <span className="text-4xl font-semibold tabular-nums tracking-tight md:text-5xl">{value}</span>
      <span className="text-xs text-muted-foreground">{sub}</span>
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
  const all = useMemo(() => moments(recordedTrace), []);
  const whole = pb.week === null;
  const week = pb.week ?? STORY_WEEKS.to;
  const shown = right === "tower" ? all.filter((m) => m.week <= week) : [];
  const rightName = right === "tower" ? "With the agents" : ARM_WORDS[right].name;
  const score = (key: ArmKey) => {
    if (whole) return { value: pct(arm(key).fill.mean), sub: `${money(arm(key).lost_sales.mean)} of sales lost` };
    const sf = scoreSoFar(key, week);
    return { value: pct(sf.fill), sub: `${money(sf.notDelivered)} not delivered` };
  };
  const u = score("static");
  const a = score(right);
  const step = arm(right);
  return (
    <div className="flex flex-col gap-4" data-testid="twin-replay">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {whole ? "Orders delivered on time, whole quarter" : "Orders delivered on time, so far"}
      </p>
      <div className="grid grid-cols-2 gap-4 md:gap-10">
        <Score tone="usual" title="Usual plan" value={u.value} sub={u.sub} />
        <Score tone="agents" title={rightName} value={a.value} sub={a.sub} />
      </div>

      <div role="group" aria-label="Which plan to look at" className="flex gap-1 md:hidden">
        {(["usual", "agents"] as const).map((k) => (
          <Button key={k} size="sm" variant={side === k ? "default" : "outline"} aria-pressed={side === k}
            className="min-h-11 flex-1" onClick={() => setSide(k)}>
            {k === "usual" ? "Usual plan" : "With agents"}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 md:gap-10">
        <div className={cn("rounded-lg border border-border p-2", side !== "usual" && "hidden md:block")}>
          <WeekMap armKey="static" week={week} agents={false} shown={[]} />
        </div>
        <div className={cn("rounded-lg border border-border p-2", side !== "agents" && "hidden md:block")}>
          <WeekMap armKey={right} week={week} agents shown={shown} onOpen={(m) => onOpen(m.act, m.week)} />
        </div>
      </div>

      <div className="flex items-end gap-3">
        <Button className="min-h-11 shrink-0" data-testid="play-quarter"
          aria-label={pb.playing ? "Pause" : pb.reducedMotion ? "Start at the first week" : "Play the quarter"}
          onClick={pb.playing ? pb.pause : pb.play}>
          {pb.playing ? <Pause className="mr-1.5 h-4 w-4" aria-hidden /> : <Play className="mr-1.5 h-4 w-4" aria-hidden />}
          {pb.playing ? "Pause" : "Play the quarter"}
        </Button>
        <div className="relative min-w-0 flex-1">
          <div className="relative hidden h-5 text-[11px] text-muted-foreground md:block" aria-hidden>
            {STORY_ACTS.filter((x) => x.number !== null).map((x) => {
              const span = STORY_WEEKS.to - STORY_WEEKS.from;
              const from = Math.max(x.weeks.from, STORY_WEEKS.from);
              return (
                <span key={x.act} className="absolute border-l border-border pl-1"
                  style={{ left: `${((from - STORY_WEEKS.from) / span) * 100}%` }}>{x.title}</span>
              );
            })}
          </div>
          <input type="range" aria-label="Week of the quarter" className="h-11 w-full accent-foreground"
            min={STORY_WEEKS.from} max={STORY_WEEKS.to} value={week}
            onChange={(ev) => pb.seek(Number(ev.target.value))} />
        </div>
      </div>

      {!whole && shown.length > 0 && (
        <ol className="flex flex-col divide-y divide-border rounded-lg border border-border md:hidden" aria-label="What the agents did so far">
          {shown.map((m) => (
            <li key={`${m.week}-${m.label}`}>
              <button type="button" data-decision={m.act} className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm"
                onClick={() => onOpen(m.act, m.week)}>
                <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{`wk ${m.week}`}</span>
                <span className="min-w-0 flex-1">{m.label}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <section className="flex flex-col gap-2 border-t border-border pt-4" aria-labelledby="steps-title">
        <h2 id="steps-title" className="text-sm font-medium">What did each ability add?</h2>
        <div role="group" aria-label="The plan on the right" className="flex flex-wrap gap-1">
          {STEPS.map((k) => (
            <Button key={k} size="sm" variant={right === k ? "default" : "outline"} aria-pressed={right === k}
              className="min-h-11 md:min-h-9" onClick={() => setRight(k)}>
              {STEP_NAMES[k]}
            </Button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground" data-testid="step-line">
          <span className="font-medium tabular-nums text-foreground">{pct(step.fill.mean)}</span>
          {step.d_net_revenue && (
            <span className="tabular-nums">{` \u00b7 ${step.d_net_revenue.significant ? signedMoney(step.d_net_revenue.mean) : "too small to be sure"}`}</span>
          )}
        </p>
      </section>
    </div>
  );
}
