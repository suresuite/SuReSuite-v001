import { useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ARM_WORDS, arm, money, pct, study, type ArmKey } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { CHAPTERS, stepAtWeek } from "@/lib/sim/storyChapters";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { backupUnits, moments, weekState, type Moment, type Place } from "@/lib/sim/towerReplay";
import { STORY_COLORS, STORY_WEEKS } from "@/components/demo/story/storyTheme";
import { usePlayback } from "@/components/demo/story/usePlayback";

const e = study.events;
const STEPS: ArmKey[] = ["static", "central", "agents_v1", "prepare", "internal", "revenue", "tower"];
const LATE = 0.95; // a week counts as "late" below this share

const H = 290;
const rowY = (i: number, n: number) => 40 + (i * (H - 96)) / Math.max(1, n - 1);

/** One copy of the company in one week: thick lines move goods, red is late or stopped. */
function WeekMap({ armKey, week, agents, shown }: { armKey: ArmKey; week: number; agents: boolean; shown: Moment[] }) {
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
  return (
    <svg viewBox={`0 0 420 ${H}`} role="img" className="h-auto w-full"
      aria-label={`Week ${week}: ${pct(s.fill)} of all orders delivered, ${pct(s.keyFill)} of customer ${e.surge.customer}\u2019s.`}>
      {suppliers.map((sup, i) => {
        const stopped = s.down === sup.id;
        const boosted = sup.id === e.rival.supplier && backup > 0;
        return (
          <line key={sup.id} x1={76} y1={rowY(i, suppliers.length)} x2={166} y2={H / 2}
            stroke={stopped ? STORY_COLORS.trouble : boosted ? STORY_COLORS.agents : "#c4c4c4"}
            strokeWidth={stopped ? 1 : boosted ? 5 : 2.5} strokeDasharray={stopped ? "3 5" : undefined} />
        );
      })}
      {customers.map((c, i) => {
        const f = c.key ? s.keyFill : s.fill;
        const late = f < LATE;
        return (
          <line key={c.id} x1={254} y1={H / 2} x2={340} y2={rowY(i, customers.length)}
            stroke={late ? STORY_COLORS.trouble : ok} strokeWidth={Math.max(1, (c.key && s.surge ? 6 : 4) * f)}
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
        const f = c.key ? s.keyFill : s.fill;
        const late = f < LATE;
        return (
          <g key={c.id}>
            <rect x={340} y={y - 13} width={72} height={26} rx={4} fill={late ? "#fbe9eb" : "#fff"}
              stroke={late ? STORY_COLORS.trouble : "#171717"} strokeWidth={c.key ? 2.5 : 1} />
            <text x={376} y={y + 4} textAnchor="middle" fontSize={11} fill="#171717" fontWeight={c.key ? 700 : 400}>
              {`Customer ${c.id}`}
            </text>
            {c.key && (
              <text x={376} y={y - 18} textAnchor="middle" fontSize={9} fill={s.surge ? STORY_COLORS.trouble : "#171717"}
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
          <g key={`${m.place}-${m.week}`}>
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
    <div className="flex flex-col gap-0.5 border-l-4 pl-3" style={{ borderColor: tone === "agents" ? STORY_COLORS.agents : STORY_COLORS.usual }}>
      <span className="text-sm font-medium">{title}</span>
      <span className="text-4xl font-semibold tabular-nums tracking-tight md:text-5xl">{value}</span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

/**
 * "Same storm, two outcomes": the same company and the same quarter, once with
 * its usual plan and once with the agents, played week by week.
 */
export default function TwinReplay() {
  const pb = usePlayback(900);
  const [right, setRight] = useState<ArmKey>("tower");
  const [side, setSide] = useState<"usual" | "agents">("agents");
  const all = useMemo(() => moments(recordedTrace), []);
  const week = pb.week ?? STORY_WEEKS.to;
  const done = pb.week === null || pb.week >= STORY_WEEKS.to;
  const chapter = pb.week === null ? "result" : stepAtWeek(week);
  const shown = right === "tower" ? all.filter((m) => m.week <= week) : [];
  const usual = arm("static");
  const withAgents = arm(right);
  const u = weekState("static", week);
  const a = weekState(right, week);
  const rightName = right === "tower" ? "With the agents" : ARM_WORDS[right].name;
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-wrap items-center gap-1 text-sm" aria-label="Where you are in the quarter">
        {CHAPTERS.map((c) => (
          <li key={c.id} aria-current={c.id === chapter ? "step" : undefined}
            className={cn("rounded px-2 py-1", c.id === chapter ? "bg-foreground font-medium text-background" : "border border-border text-muted-foreground")}>
            {c.label}
          </li>
        ))}
        <li className="pl-2 tabular-nums text-muted-foreground">{pb.week === null ? "The whole quarter" : `Week ${week}`}</li>
      </ol>

      <div className="grid grid-cols-2 gap-4 md:gap-10">
        <Score tone="usual" title="Usual plan"
          value={done ? pct(usual.fill.mean) : pct(u.fill)}
          sub={done ? `orders delivered on time \u00b7 ${money(usual.lost_sales.mean)} of sales lost` : "of this week\u2019s orders delivered"} />
        <Score tone="agents" title={rightName}
          value={done ? pct(withAgents.fill.mean) : pct(a.fill)}
          sub={done ? `orders delivered on time \u00b7 ${money(withAgents.lost_sales.mean)} of sales lost` : "of this week\u2019s orders delivered"} />
      </div>

      <div role="group" aria-label="Which plan to look at" className="flex gap-1 md:hidden">
        {(["usual", "agents"] as const).map((k) => (
          <Button key={k} size="sm" variant={side === k ? "default" : "outline"} className="min-h-11 flex-1" onClick={() => setSide(k)}>
            {k === "usual" ? "Usual plan" : "With the agents"}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 md:gap-10">
        <div className={cn("rounded-lg border border-border p-2", side !== "usual" && "hidden md:block")}>
          <WeekMap armKey="static" week={week} agents={false} shown={[]} />
        </div>
        <div className={cn("rounded-lg border border-border p-2", side !== "agents" && "hidden md:block")}>
          <WeekMap armKey={right} week={week} agents shown={shown} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button className="min-h-11 shrink-0" onClick={pb.playing ? pb.pause : pb.play}>
          {pb.playing ? <Pause className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
          {pb.playing ? "Pause" : "Play the quarter"}
        </Button>
        <div className="relative min-w-0 flex-1">
          <div className="mb-1 flex h-5 text-[11px] text-muted-foreground" aria-hidden>
            {STORY_ACTS.filter((x) => x.number !== null).map((x) => {
              const span = STORY_WEEKS.to - STORY_WEEKS.from;
              const from = Math.max(x.weeks.from, STORY_WEEKS.from);
              return (
                <span key={x.act} className="absolute truncate border-l border-border pl-1"
                  style={{ left: `${((from - STORY_WEEKS.from) / span) * 100}%` }}>{x.title}</span>
              );
            })}
          </div>
          <input type="range" aria-label="Week of the quarter" className="h-11 w-full"
            min={STORY_WEEKS.from} max={STORY_WEEKS.to} value={week}
            onChange={(ev) => pb.seek(Number(ev.target.value))} />
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <p className="text-sm font-medium">What did each ability add?</p>
        <div role="group" aria-label="The plan on the right" className="flex flex-wrap gap-1">
          {STEPS.slice(1).map((k) => (
            <Button key={k} size="sm" variant={right === k ? "default" : "outline"} className="min-h-11 md:min-h-9" onClick={() => setRight(k)}>
              {`${ARM_WORDS[k].name} \u00b7 ${pct(arm(k).fill.mean)}`}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Replayed from the study, not a live run: weekly averages of {study.replications} runs, seed {study.seed}; the labels on the map are
        one recorded run. A small invented company.
      </p>
    </div>
  );
}
