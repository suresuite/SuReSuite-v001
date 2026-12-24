import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DecisionTrace } from "@/lib/sim/decisionTrace";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { messageWeeks, weekExchange, type Stop } from "@/lib/sim/towerSteps";
import { AgentRow } from "./AgentRow";
import { Chip, Micro } from "./CaseParts";
import { TONE } from "./tone";

/**
 * Every message the agents sent in the run (the recorded one unless a trace is given), one week at a time. The
 * phases above show the few messages that decide; this shows all of them.
 */
export function EveryMessage({ from, to, start, marks = {}, onAgent, trace = recordedTrace, stop }: {
  trace?: DecisionTrace; stop?: Stop | null;
  from: number; to: number; start: number; marks?: Record<number, string>; onAgent: (id: string) => void;
}) {
  const weeks = useMemo(() => messageWeeks(trace).filter((w) => w.week >= from && w.week <= to), [trace, from, to]);
  const [week, setWeek] = useState(weeks.some((w) => w.week === start) ? start : weeks[0]?.week ?? from);
  const [open, setOpen] = useState(true);
  const ex = useMemo(() => (stop === undefined ? weekExchange(trace, week) : weekExchange(trace, week, stop)), [trace, week, stop]);
  const total = weeks.reduce((s, w) => s + w.messages, 0);
  const i = weeks.findIndex((w) => w.week === week);
  const most = Math.max(1, ...weeks.map((w) => w.messages));
  const B = "min-h-11 md:h-9 md:min-h-0";
  const step = (d: number) => { const next = weeks[i + d]; if (next) setWeek(next.week); };
  return (
    <section className="flex flex-col gap-3 border-t border-[var(--hair-divider)] pt-4" data-testid="every-message" data-week={week} data-total={total}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="text-[13px] font-semibold">Every message</span>
          <Chip tone={TONE.agents}>{`${total} in weeks ${from}\u2013${to}`}</Chip>
        </span>
        <Button variant="outline" className={B} onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="every-toggle">{open ? "Hide" : "Show all"}</Button>
      </div>
      {open && (
        <>
          <div className="flex items-end gap-2">
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 md:h-9 md:w-9" disabled={i <= 0} onClick={() => step(-1)} aria-label="Earlier week"><ChevronLeft className="h-4 w-4" aria-hidden /></Button>
            <div className="flex h-11 min-w-0 flex-1 items-end gap-px" role="group" aria-label="Weeks, by number of messages">
              {weeks.map((w) => (
                <button key={w.week} type="button" onClick={() => setWeek(w.week)} data-week-bar={w.week} aria-label={`Week ${w.week}: ${w.messages} messages`} aria-pressed={w.week === week}
                  className="flex h-full min-w-0 flex-1 items-end focus-visible:outline focus-visible:outline-2">
                  <span className={cn("w-full rounded-t-[1px]", w.week === week ? "" : marks[w.week] ? "bg-[var(--brand-red)]" : "bg-foreground/25")}
                    style={{ height: `${(w.messages / most) * 100}%`, ...(w.week === week ? { background: TONE.agents } : {}) }} />
                </button>
              ))}
            </div>
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 md:h-9 md:w-9" disabled={i >= weeks.length - 1} onClick={() => step(1)} aria-label="Later week"><ChevronRight className="h-4 w-4" aria-hidden /></Button>
          </div>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[15px] font-semibold tabular-nums">{`Week ${week}`}</span>
            {marks[week] && <span className="text-[13px] font-medium text-[var(--brand-red)]">{marks[week]}</span>}
            <Micro>{`${ex.lines.length} messages \u00b7 ${ex.lanes.length} parties`}</Micro>
          </p>
          <div className="md:overflow-x-auto"><div className={cn(ex.lanes.length > 8 && "md:min-w-[1040px]")}>
            <AgentRow dense key={week} lanes={ex.lanes.map((l) => l.id)} lines={ex.lines} notes={Object.fromEntries(ex.lanes.filter((l) => l.note).map((l) => [l.id, l.note as string]))} onAgent={onAgent} />
          </div></div>
        </>
      )}
    </section>
  );
}
