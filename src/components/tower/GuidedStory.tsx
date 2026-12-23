import { useMemo } from "react";
import { ArrowLeft, ArrowRight, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { money, study } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { moments, scoreSoFar, weekState } from "@/lib/sim/towerReplay";
import { TOWER_STEPS, networkState, type TowerStep } from "@/lib/sim/towerSteps";
import type { Act } from "@/lib/sim/decisionTrace";
import { STORY_COLORS, STORY_WEEKS } from "@/components/demo/story/storyTheme";
import { NetworkSchematic } from "./NetworkSchematic";

const e = study.events;
const whole = (x: number) => `${(x * 100).toFixed(0)} %`;
const SPAN = STORY_WEEKS.to - STORY_WEEKS.from;
const WEEKS: number[] = Array.from({ length: SPAN + 1 }, (_, i) => STORY_WEEKS.from + i);
const xOf = (w: number) => ((Math.min(Math.max(w, STORY_WEEKS.from), STORY_WEEKS.to) - STORY_WEEKS.from) / SPAN) * 100;

/** Where the step sits in the quarter: both plans' weekly deliveries, and a marker at this week. */
function QuarterStrip({ week }: { week: number }) {
  const path = (key: "static" | "tower") => WEEKS.map((w, i) => `${i ? "L" : "M"}${xOf(w).toFixed(2)},${(100 - weekState(key, w).fill * 100).toFixed(2)}`).join(" ");
  return (
    <div className="relative h-12" data-testid="quarter-strip">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img"
        aria-label={`Orders delivered each week, weeks ${STORY_WEEKS.from} to ${STORY_WEEKS.to}; this screen is week ${week}.`}>
        <rect x={xOf(e.outage.from_week)} y={-12} width={xOf(e.outage.to_week + 1) - xOf(e.outage.from_week)} height={124} fill={STORY_COLORS.trouble} opacity={0.08} />
        <path d={path("static")} fill="none" stroke={STORY_COLORS.usual} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />
        <path d={path("tower")} fill="none" stroke={STORY_COLORS.agents} strokeWidth={2.25} vectorEffect="non-scaling-stroke" />
        <line x1={xOf(week)} x2={xOf(week)} y1={-12} y2={112} stroke="#0f1b2d" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: "usual" | "agents" | "trouble" }) {
  const color = tone === "agents" ? STORY_COLORS.agents : tone === "trouble" ? STORY_COLORS.trouble : undefined;
  return (
    <div className="flex min-w-0 flex-col border-l-2 pl-3" style={{ borderColor: color ?? STORY_COLORS.usual }} data-kpi={tone === "agents" ? "agents" : "usual"}>
      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-3xl font-semibold leading-tight tabular-nums tracking-tight" style={{ color }}>{value}</span>
      <span className="truncate text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

interface Props {
  step: TowerStep;
  onStep: (id: TowerStep["id"]) => void;
  onOpen: (act: Act, week: number) => void;
}

/** One step of the quarter on one screen: what happened, what was done, the network that week. */
export default function GuidedStory({ step, onStep, onOpen }: Props) {
  const at = TOWER_STEPS.findIndex((s) => s.id === step.id);
  const prev = TOWER_STEPS[at - 1];
  const next = TOWER_STEPS[at + 1];
  const week = step.week ?? STORY_WEEKS.to;
  const state = useMemo(() => networkState(step.arm, week, recordedTrace), [step.arm, week]);
  const decisions = useMemo(() => moments(recordedTrace).filter((m) => step.acts.includes(m.act)).slice(0, 2), [step.acts]);
  const usual = weekState("static", week).fill;
  const agents = weekState("tower", week).fill;
  return (
    <section data-screen="quarter" data-step={step.id} aria-labelledby="step-title"
      className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] md:gap-10">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground" data-testid="step-kicker">
            {`${step.label} \u00b7 Week ${week}`}
          </span>
          <div className="text-3xl font-semibold leading-[1.08] tracking-tight md:text-[44px]">
            <h2 id="step-title" className="inline">{step.headline}</h2>{" "}
            <p className="inline" data-testid="step-answer" style={{ color: step.arm === "static" ? STORY_COLORS.trouble : STORY_COLORS.agents }}>{step.answer}</p>
          </div>
        </div>

        {decisions.length > 0 && (
          <div className="flex flex-col" data-testid="step-decisions">
            <span className="border-b border-border pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Recorded decisions</span>
            {decisions.map((m) => (
              <button key={`${m.week}-${m.label}`} type="button" data-decision={m.act} onClick={() => onOpen(m.act, m.week)}
                className="group flex min-h-11 items-start gap-3 border-b border-border py-2.5 text-left text-sm hover:bg-muted/50">
                <span className="w-14 shrink-0 pt-px text-xs tabular-nums text-muted-foreground">{`Week ${m.week}`}</span>
                <span className="min-w-0 flex-1">{m.entry.kind === "message" ? messageSentence(m.entry) : outcomeSentence(m.entry)}</span>
                <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Kpi label="Usual plan" tone={usual < 0.95 ? "trouble" : "usual"} value={whole(usual)} sub={`${money(scoreSoFar("static", week).notDelivered)} lost`} />
          <Kpi label="With the agents" tone="agents" value={whole(agents)} sub={`${money(scoreSoFar("tower", week).notDelivered)} lost`} />
        </div>

        <div className="mt-auto flex items-center gap-2 pt-2">
          {prev && (
            <Button variant="outline" className="min-h-11 rounded-md" onClick={() => onStep(prev.id)} data-testid="step-back">
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />Back
            </Button>
          )}
          {next && (
            <Button className="min-h-11 flex-1 justify-between rounded-md md:flex-none md:min-w-56" onClick={() => onStep(next.id)} data-testid="step-next">
              {`Next: ${next.label.replace(/^\d /, "")}`}<ArrowRight className="ml-3 h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col rounded-md border border-border bg-[#f6f8fa]">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{`Network \u00b7 week ${week}`}</span>
          <span className={cn("rounded-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white")}
            style={{ background: step.arm === "static" ? "#55606e" : STORY_COLORS.agents }} data-testid="plan-tag">
            {step.arm === "static" ? "Usual plan" : "With the agents"}
          </span>
        </div>
        <div className="p-4 md:p-5"><NetworkSchematic state={state} agents={step.arm !== "static"} delivered={step.arm === "static" ? usual : agents} week={week} /></div>
        <div className="flex flex-col gap-1 border-t border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span className="font-medium uppercase tracking-wider">Orders delivered each week</span>
            <span className="ml-auto flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: STORY_COLORS.usual }} aria-hidden />Usual plan</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: STORY_COLORS.agents }} aria-hidden />With the agents</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-4" style={{ background: "#bf233022" }} aria-hidden />{`Supplier ${e.outage.supplier} stopped`}</span>
          </div>
          <QuarterStrip week={week} />
        </div>
      </div>
    </section>
  );
}
