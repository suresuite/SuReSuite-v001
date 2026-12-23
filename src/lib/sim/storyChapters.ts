// The chapter tracker: where the viewer is in the story (docs/demo/storyline.md §8).
// The story screen and the video draw the same six chapters, in this order, with
// these words; the video's copy is the `**Tracker:**` line of
// `scripts/demo_video/control_tower/script.md`, and `demoClaims.test.ts` fails when
// the two differ.

import { STORY_ACTS } from "@/lib/sim/demoStoryActs";

export type ChapterId = "problem" | "prepare" | "sense" | "respond" | "recover" | "result";

export const CHAPTERS: { id: ChapterId; label: string }[] = [
  { id: "problem", label: "The problem" },
  { id: "prepare", label: "1 Prepare" },
  { id: "sense", label: "2 Sense" },
  { id: "respond", label: "3 Respond" },
  { id: "recover", label: "4 Recover" },
  { id: "result", label: "The result" },
];

/** The tracker's one line of text, as the storyline writes it. */
export const CHAPTER_LINE = CHAPTERS.map((c) => c.label).join(" \u00b7 ");

const STEPS = STORY_ACTS.filter((a) => a.number !== null);

/** The step a week belongs to; before the first step it is still the problem. */
export function stepAtWeek(week: number): ChapterId {
  let at: ChapterId = "problem";
  for (const a of STEPS) if (week >= a.weeks.from) at = a.act as ChapterId;
  return at;
}

/** The first week of a step, for a tracker item that jumps there. */
export function firstWeekOf(id: ChapterId): number | null {
  return STEPS.find((a) => a.act === id)?.weeks.from ?? null;
}

export type StorySection = "threat" | "acts" | "result" | "questions" | "setup";

/**
 * Which chapter is lit. In the four steps the play control's week decides; with
 * nothing playing the whole quarter is on screen, so all four steps are lit.
 */
export function chaptersLit(section: StorySection, week: number | null): ChapterId[] {
  if (section === "threat") return ["problem"];
  if (section !== "acts") return ["result"];
  if (week === null) return ["prepare", "sense", "respond", "recover"];
  return [stepAtWeek(week)];
}
