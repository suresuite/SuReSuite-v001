import { cn } from "@/lib/utils";
import { CHAPTERS, firstWeekOf, type ChapterId } from "@/lib/sim/storyChapters";

interface Props {
  lit: ChapterId[];
  /** The play control's week, shown beside the steps while one is lit. */
  week: number | null;
  onStep: (week: number) => void;
}

const HREF: Record<ChapterId, string> = {
  problem: "#threat", prepare: "#acts", sense: "#acts", respond: "#acts", recover: "#acts", result: "#result",
};

/**
 * Where the viewer is: the story's six chapters, the current one marked
 * (docs/demo/storyline.md §8). The video draws the same line in its corner.
 * On a phone only the current chapter is written out; the links stay reachable
 * from the sections themselves.
 */
export function ChapterTracker({ lit, week, onStep }: Props) {
  const one = lit.length === 1 ? CHAPTERS.find((c) => c.id === lit[0]) : null;
  const weekText = week !== null && lit.length === 1 && firstWeekOf(lit[0]) !== null ? `Week ${week}` : null;
  return (
    <nav aria-label="Where you are in the story" data-testid="chapter-tracker" className="flex min-w-0 items-center gap-2 text-sm">
      <p className="truncate md:hidden" aria-live="polite">
        <span className="font-medium">{one ? one.label : "Steps 1 to 4"}</span>
        {weekText && <span className="text-muted-foreground">{` \u00b7 ${weekText}`}</span>}
      </p>
      <ol className="hidden items-center gap-0.5 md:flex">
        {CHAPTERS.map((c) => {
          const on = lit.includes(c.id);
          const first = firstWeekOf(c.id);
          return (
            <li key={c.id}>
              <a href={HREF[c.id]} aria-current={on ? "step" : undefined} data-chapter={c.id}
                onClick={() => { if (first !== null) onStep(first); }}
                className={cn("block whitespace-nowrap rounded px-2 py-1",
                  on ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground")}>
                {c.label}
              </a>
            </li>
          );
        })}
        {weekText && <li className="pl-2 tabular-nums text-muted-foreground" aria-live="polite">{weekText}</li>}
      </ol>
    </nav>
  );
}
