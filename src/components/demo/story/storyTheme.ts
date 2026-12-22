// The story screen's three colours (docs/demo/plan.md WP D2): one accent for
// "with the agents", a neutral for "the usual plan", and the app's own red for
// the trouble. The accent is the first slot of the validated chart palette; the
// neutral is a context grey, told apart from it by a dashed line and a direct
// label as well as by colour.
export const STORY_COLORS = {
  agents: "#257de0",
  usual: "#8a8a8a",
  trouble: "#bf2330",
} as const;

/** The weeks the story shows: a few before the first warning to a few after the outage. */
export const STORY_WEEKS = { from: 15, to: 50 } as const;

export function weekRange(): number[] {
  const out: number[] = [];
  for (let w = STORY_WEEKS.from; w <= STORY_WEEKS.to; w += 1) out.push(w);
  return out;
}
