# The SC Resilience Control Tower page: design

**Status: AUTHORED. Checkpoint WP CT0 (23 December 2026): two directions drawn, one recommended, nothing built into the product yet.**
Serves blueprint gap G23, §5.5 P-X.2. Companion to `docs/design/multi-agent-coordination.md` (what the agents do) and `docs/demo/storyline.md` (the story). The numbers on every screen come from `docs/research/control-tower.json` and its recorded run; this page writes none.

The wireframes are a development-only route, `/dev/control-tower-directions` (`?d=a`, `?d=b`, `?d=b&s=result`), built from real components and the study's data. It is not in a production build. `node scripts/demo/tower-direction-shots.mjs` retakes the screenshots below from a local dev server.

## What is wrong today (checked in the source and on screen)

| Finding | Where |
|---|---|
| The agents are a box at the bottom of the "Recovery playbook" card on one Lab stage | `DisruptionRecoveryPane.tsx` hosts `CoordinationPanel` |
| The panel with everything on is 5,880 px tall on a 1,792 px wide screen | `demo-screenshots/2b-agents-panel-everything-on.png` |
| Numbers with no unit or meaning: "Maximum with overtime 1.25", "Backup capacity to book 0.5", "Booking fee 5", "Look ahead 10" | labels in `coordination.ts` |
| A catalogue code as a heading ("P-X.2 · 8 changed"); a map that reads "supplies A" | `CoordinationPanel.tsx` |
| Four buttons that all look primary | `ControlTowerBlock.tsx` |
| The conversation needs an inspection run and the empty state does not say so | `AgentConversation.tsx` |
| Settings by agent, conversation by week, results by metric: three orders for one story | panel, conversation, `ResultsDashboard` |

## Two directions

### A. "Same storm, two outcomes" (the replay)

One picture of the company, twice: the usual plan on the left, the agents on the right. A play button runs the quarter. Lines thin and turn red where orders are late; the agents' decisions appear as short labels at the place and week they were taken. One scoreboard above both. Below: "What did each ability add?" swaps the right-hand copy for any step of the ladder.

![A, desktop, week 31](control-tower-page/a-replay-week-31-desktop.png)
![A, desktop, the whole quarter](control-tower-page/a-replay-result-desktop.png)
![A, phone, week 31](control-tower-page/a-replay-week-31-phone.png)
![A, phone, the whole quarter](control-tower-page/a-replay-result-phone.png)

### B. "The brief" (goal first, then the result)

Pick what is happening from five tiles, answer three questions, press one button. The result screen leads with one before-and-after number, then three decisions, then the ladder.

![B, desktop, start](control-tower-page/b-brief-start-desktop.png)
![B, desktop, result](control-tower-page/b-brief-result-desktop.png)
![B, phone, start](control-tower-page/b-brief-start-phone.png)
![B, phone, result](control-tower-page/b-brief-result-phone.png)

### The choice: A is the page, B is how you make it yours

| | A, replay | B, brief |
|---|---|---|
| A newcomer with the sound off | Sees the left side go red and the right side hold. Passes. | Sees a form, then a number. Must read to know what happened. |
| Words on the first screen | about 60 | about 45, but all of them must be read |
| "Where are we" | The chapter strip moves with the week | A stepper with nothing behind it |
| Works with no account | Yes, entirely from the study | The form writes nothing without a project |
| The video | Every shot of acts 1 to 4 is this one picture | Needs the story screen as well |
| A user's own project | Needs a run first | Its strength: three decisions and go |

**Recommended: A as the page everyone lands on, with B's three-decision brief as the one way to set up a run of your own.** The replay explains; the brief acts. B alone is a tidier form in front of the same result tables, and it does not fix "the use case is invisible".

What the wireframe taught, and what the build changes:
- Week 31 on the left reads 99.7 %, because the usual plan lives off stock for the first weeks of the outage. True, and confusing. The scoreboard will count the quarter so far (orders delivered since the trouble began), not one week.
- The three customer lines use two series only (all orders, the key customer). R1 and R2 are not told apart yet. See decision 2.
- Labels pile up by week 45. The build shows the newest label per place and lists the rest under the picture.
- On a phone the chapter names over the slider collide; there they become the tracker's single line.

## The thirteen questions

**1. Use cases.** Five, as tiles: *A supplier is in trouble · A customer wants more · Get ready before trouble · An alert came in · See how it works*. Options: one generic flow; a tile per agent; a tile per situation. Chosen: per situation, because a manager arrives with a situation. The video's use case is the first two together, shown through "See how it works".

**2. Page shape.** First visit: the replay of the invented company, playing from the study, with one button, "Play the quarter". Returning with a finished run: the same picture drawn from that run, opened on the result. Options were a dashboard of cards, or a wizard. Chosen: one picture that is both the explanation and the result, so there is one thing to learn.

**3. What changes per use case.** The tile sets which trouble is put on the map (a stopped supplier, a customer surge, neither, or the alert's own supplier and weeks), which of the three decisions is asked first, and which chapters the agents may act in ("Get ready" asks only about Prepare). The picture, the chapter strip and the result stay the same.

**4. Adapting to the project.** Key customer from the customers table (largest demand first). The supplier from the stress test's ranking when one exists. A new Sentinel alert becomes the first tile, already filled in. Missing data is said where it matters and links to where it is fixed: "No customers yet. Add them in Project Manager." Never a blank panel, never a default passed off as the project's own.

**5. Text budget.** Headings at most 6 words. One helper line per screen, at most 12 words. Buttons at most 3 words. At most 90 words visible on any screen before a click, the provenance line excluded. A test counts them from the rendered page.

**6. Where are we.** The six chapters, `The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover · The result`, in one strip that is also the timeline's scale and the video's tracker. Settings, labels on the map, the conversation and the result table are all grouped by the same four steps.

**7. The result, and uncertainty.** One number first: orders delivered on time, before and after. Then money kept and the key customer. Then three decisions, each opening the conversation at that week. Uncertainty is said in words where it changes the reading ("too small to be sure") and as ± only in "Compare step by step". The replay says whether it shows an average or one run, and its seed.

**8. Two kinds of agents.** No avatars or robot icons. Each speaker carries a plain tag, "reasons with an LLM" or "follows fixed rules", from `agentKinds.ts`. A judgement shown as an example says so.

**9. Experts.** "Fine-tune" opens every setting, grouped by the four steps, with units in the label ("+25 % capacity with overtime", "Book 50 % of weekly need at the backup supplier", "Test each plan 10 weeks ahead"). The Lab's own panel stays, gets the same labels and grouping, and each links to the other.

**10. One system with the Lab.** The page writes the same scenario fields the Lab writes (`recovery_overrides.coordination`, `recovery_overrides.demand_shocks`) through the same functions, and dispatches through `create_simulation_run`. A test holds the two writers equal.

**11. The newcomer story.** It becomes "See how it works" on this page. `/resilience-story` redirects here. It reads from the study, needs no account, and the visitor demo session can open it and cannot write.

**12. Name and navigation.** Page title "SC Resilience Control Tower"; nav label "Control Tower", directly after Simulation Lab; route `/control-tower`. Options were a tab inside the Lab (still hidden) or a home-page card (not a home). The Lab's agents box gains a link here.

**13. Not built, on purpose.** "Try it" (drag a storm onto a supplier) waits for the merge, because it needs a live run. No chat on this page; the chat bubble stays where it is. No second network drawing for large projects: above about a dozen suppliers the picture groups them, and that grouping is CT2.

## Decisions for the author

| # | Decision | Recommendation |
|---|---|---|
| 1 | Direction | A as the page, B's three decisions as "Set up your own" |
| 2 | Extend the study to write weekly flow per supplier lane and deliveries per customer | Yes, into a new file beside the report, so the existing report and its `--check` stay byte-identical and no engine source changes. Until then no line is drawn thicker than a series the study holds |
| 3 | `/resilience-story` | Redirect to `/control-tower`; its sections move into the page |
| 4 | Nav label and place | "Control Tower", after Simulation Lab, visible to every signed-in role that can open the Lab |
| 5 | The replay's source | Lines and scoreboard: the average of the study's 12 runs. Labels: the one recorded run. Both said under the picture |
| 6 | The video | Re-record acts 1 to 4 on this page; the story, numbers and narration do not change, only what is on screen |

## Build order (for the video first)

- **CT1, by the evening of 25 December.** Route and nav entry; the replay with the running scoreboard, chapter strip, labels that open the conversation; the result; "What did each ability add?"; replayed-data labels; phone layout; text-budget test; new screenshots; video brief and storyline §8 updated.
- **CT2.** The five tiles, the three decisions, prefill from the project, missing-data states, Fine-tune, a signed-in user's own finished run in the same picture.
- **CT3.** The Lab's agents panel: same four steps, units, words and one-line summaries. Nothing removed.

Needs the merge of the agents pull request to work live: dispatching a run from the page, the conversation of a user's own run, "Try it". Everything in CT1 works without it.
