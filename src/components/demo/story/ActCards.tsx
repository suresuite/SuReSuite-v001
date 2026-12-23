import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EntryRow } from "@/components/sim/AgentConversation";
import type { Act, DecisionTrace } from "@/lib/sim/decisionTrace";
import { STORY_ACTS, pickEntries, type StoryAct } from "@/lib/sim/demoStoryActs";
import { STORY_COLORS } from "./storyTheme";

interface CardProps {
  act: StoryAct;
  trace: DecisionTrace;
  /** The play control's week; null when nothing is playing (everything is shown). */
  week: number | null;
  lit: boolean;
  onOpen: (act: Act, week: number) => void;
}

/** One act: when, what happened, what it bought, and the agents' own words. */
export function ActCard({ act, trace, week, lit, onOpen }: CardProps) {
  const picked = pickEntries(trace, act);
  const shown = week === null ? picked : picked.filter((p) => p.week <= week);
  const waiting = week !== null && week < act.weeks.from && shown.length === 0;
  return (
    <article
      data-act={act.act}
      data-lit={lit ? "true" : "false"}
      className={cn(
        "flex flex-col gap-3 rounded-md border bg-card p-4 transition-colors motion-reduce:transition-none",
        lit ? "border-foreground" : "border-border",
        waiting && "opacity-60",
      )}
      style={lit ? { boxShadow: `inset 3px 0 0 ${STORY_COLORS.agents}` } : undefined}
    >
      <header className="flex flex-col gap-0.5">
        <p className="text-xs text-muted-foreground">
          {act.number !== null ? `Step ${act.number} \u00b7 ` : ""}{act.when}
        </p>
        <h3 className="text-base font-semibold">{act.title}</h3>
      </header>
      <p className="text-sm leading-relaxed">{act.sentence}</p>
      <p className="flex flex-wrap items-baseline gap-x-2 border-l-2 pl-3" style={{ borderColor: STORY_COLORS.agents }}>
        <span className="text-xl font-semibold tabular-nums">{act.bought.value}</span>
        <span className="text-xs text-muted-foreground">{act.bought.label}</span>
      </p>
      <div className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground">
          {waiting ? "Not yet: this starts later in the quarter." : "What the agents said, from the recorded run:"}
        </p>
        {shown.length > 0 && (
          <ol className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
            {shown.map((p, i) => (
              <li key={i} className="list-none">
                <ol className="m-0 p-0">
                  <EntryRow e={p.entry} showAct={false} />
                </ol>
                <p className="px-3 pb-1.5 text-[11px] text-muted-foreground">Week {p.week}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="mt-auto">
        <Button type="button" variant="outline" size="sm" className="min-h-11 md:min-h-0"
          aria-label={`Read the whole conversation for ${act.title}`}
          onClick={() => onOpen(act.act, picked[0]?.week ?? act.weeks.from)}>
          Read the whole conversation
        </Button>
      </div>
    </article>
  );
}

export function ActCards(props: Omit<CardProps, "act" | "lit"> & { litAct: Act | null }) {
  const { litAct, ...rest } = props;
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
      {STORY_ACTS.map((a) => (
        <ActCard key={a.act} act={a} lit={litAct === a.act || (a.number === null && litAct !== null && rest.week !== null && rest.week >= a.weeks.from)} {...rest} />
      ))}
    </div>
  );
}
