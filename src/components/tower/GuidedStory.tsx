import { useMemo, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { study } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { moments, weekState } from "@/lib/sim/towerReplay";
import { TOWER_STEPS, stepExchange, stepFacts, type TowerStep } from "@/lib/sim/towerSteps";
import type { Act } from "@/lib/sim/decisionTrace";
import { STORY_COLORS, STORY_WEEKS } from "@/components/demo/story/storyTheme";
import { AgentExchange } from "./AgentExchange";

const e = study.events;
const SPAN = STORY_WEEKS.to - STORY_WEEKS.from;
const WEEKS: number[] = Array.from({ length: SPAN + 1 }, (_, i) => STORY_WEEKS.from + i);
const xOf = (w: number) => ((Math.min(Math.max(w, STORY_WEEKS.from), STORY_WEEKS.to) - STORY_WEEKS.from) / SPAN) * 100;

/** Where the step sits in the quarter: both plans' weekly deliveries, and a marker at this week. */
function QuarterStrip({ week }: { week: number }) {
  const path = (key: "static" | "tower") => WEEKS.map((w, i) => `${i ? "L" : "M"}${xOf(w).toFixed(2)},${(100 - weekState(key, w).fill * 100).toFixed(2)}`).join(" ");
  return (
    <div className="relative h-9" data-testid="quarter-strip">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img"
        aria-label={`Orders delivered each week, weeks ${STORY_WEEKS.from} to ${STORY_WEEKS.to}; this screen is week ${week}.`}>
        <rect x={xOf(e.outage.from_week)} y={-12} width={xOf(e.outage.to_week + 1) - xOf(e.outage.from_week)} height={124} fill={STORY_COLORS.trouble} opacity={0.08} />
        <path d={path("static")} fill="none" stroke={STORY_COLORS.usual} strokeWidth={1.5} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        <path d={path("tower")} fill="none" className="stroke-foreground" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        <line x1={xOf(week)} x2={xOf(week)} y1={-14} y2={114} stroke={STORY_COLORS.trouble} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** One of the three parts every step is read in: what happens, the agents, what changes. */
function Part({ n, title, children, className }: { n: number; title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)} data-part={n}>
      <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[var(--hair-rule)] text-[10px] tabular-nums text-foreground">{n}</span>
        {title}
      </span>
      {children}
    </div>
  );
}

const Then = () => <ChevronRight className="mt-9 hidden h-5 w-5 shrink-0 text-[var(--hair-rule)] md:block" aria-hidden />;

interface Props {
  step: TowerStep;
  onStep: (id: TowerStep["id"]) => void;
  onOpen: (act: Act, week: number) => void;
}

/** One step of the quarter on one screen: the signal, the agents' exchange, the decision and its effect. */
export default function GuidedStory({ step, onStep, onOpen }: Props) {
  const at = TOWER_STEPS.findIndex((s) => s.id === step.id);
  const prev = TOWER_STEPS[at - 1];
  const next = TOWER_STEPS[at + 1];
  const week = step.week ?? STORY_WEEKS.to;
  const exchange = useMemo(() => stepExchange(step.id, recordedTrace), [step.id]);
  const facts = useMemo(() => stepFacts(step.id, recordedTrace), [step.id]);
  // The decision of a step: its recorded moment, or the last message of the exchange where that says more.
  const decision = useMemo(() => {
    const m = moments(recordedTrace).find((x) => step.acts.includes(x.act));
    const last = exchange.lines[exchange.lines.length - 1];
    if (step.id === "sense" && last && m) return { act: m.act, week: last.message.week, text: messageSentence(last.message) };
    return m ? { act: m.act, week: m.week, text: m.entry.kind === "message" ? messageSentence(m.entry) : outcomeSentence(m.entry) } : null;
  }, [step.acts, step.id, exchange]);
  const agents = step.arm !== "static";
  return (
    <section data-screen="quarter" data-step={step.id} aria-labelledby="step-title"
      className="flex flex-col gap-5 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:gap-6 md:p-6">
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground" data-testid="step-kicker">
          {`${step.label} \u00b7 Week ${week}`}
        </span>
        <div className="text-xl font-semibold leading-snug tracking-tight md:text-[26px]">
          <h2 id="step-title" className="inline text-[length:inherit] font-semibold text-muted-foreground">{step.headline}</h2>{" "}
          <p className="inline text-foreground" data-testid="step-answer" style={agents ? undefined : { color: STORY_COLORS.trouble }}>{step.answer}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5 border-t border-[var(--hair-divider)] pt-5 md:flex-row md:gap-4">
        <Part n={1} title="What happens" className="md:w-[168px] md:shrink-0">
          <div className="flex flex-col gap-1">
            <span className="text-base font-semibold leading-snug">{facts.signal}</span>
            <span className="text-[13px] leading-snug text-muted-foreground">{facts.detail}</span>
          </div>
        </Part>
        <Then />
        <Part n={2} title={agents ? "The agents talk" : "Usual plan: nobody talks"} className="md:flex-1">
          <AgentExchange exchange={exchange} empty="No messages. Every order follows a fixed rule." />
        </Part>
        <Then />
        <Part n={3} title={agents ? "They decide" : "Nothing changes"} className="md:w-[232px] md:shrink-0">
          {decision && (
            <button type="button" data-decision={decision.act} onClick={() => onOpen(decision.act, decision.week)}
              className="group flex min-h-11 flex-col gap-1.5 rounded-sm bg-foreground p-3 text-left text-background">
              <span className="text-sm font-medium leading-snug">{decision.text}</span>
              <span className="flex items-center gap-1 text-[11px] opacity-70 group-hover:opacity-100">Conversation<ArrowRight className="h-3 w-3" aria-hidden /></span>
            </button>
          )}
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-1">
            {facts.effects.map((f) => (
              <div key={f.label} className="flex flex-col border-l-2 pl-3" data-effect={f.tone}
                style={{ borderColor: f.tone === "trouble" ? STORY_COLORS.trouble : f.tone === "good" ? "hsl(var(--foreground))" : "var(--hair-rule)" }}>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{f.label}</dt>
                <dd className="text-[26px] font-semibold leading-tight tabular-nums" style={f.tone === "trouble" ? { color: STORY_COLORS.trouble } : undefined}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </Part>
      </div>

      <div className="flex flex-col gap-1 border-t border-[var(--hair-divider)] pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span className="font-medium uppercase tracking-wide">Orders delivered each week</span>
          <span className="ml-auto flex items-center gap-1.5"><span className="w-4 border-t border-dashed" style={{ borderColor: STORY_COLORS.usual }} aria-hidden />Usual plan</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-foreground" aria-hidden />With the agents</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-4" style={{ background: "#bf233022" }} aria-hidden />{`Supplier ${e.outage.supplier} stopped`}</span>
        </div>
        <QuarterStrip week={week} />
      </div>

      <div className="flex items-center gap-2">
        {prev && (
          <Button variant="outline" className="min-h-11 md:h-9 md:min-h-0" onClick={() => onStep(prev.id)} data-testid="step-back">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />Back
          </Button>
        )}
        {next && (
          <Button className="ml-auto min-h-11 flex-1 justify-between md:h-9 md:min-h-0 md:flex-none md:min-w-52" onClick={() => onStep(next.id)} data-testid="step-next">
            {`Next: ${next.label.replace(/^\d /, "")}`}<ArrowRight className="ml-3 h-4 w-4" aria-hidden />
          </Button>
        )}
      </div>
    </section>
  );
}
