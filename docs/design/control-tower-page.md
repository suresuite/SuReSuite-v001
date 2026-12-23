# The SC Resilience Control Tower page: design

**Status: AUTHORED. WP CT1 built (23 December 2026): the page, its nav entry, the replay, the result and the conversation entry. CT2 and CT3 are not built.**
Serves blueprint gap G23, §5.5 P-X.2. Companion to `docs/design/multi-agent-coordination.md` (what the agents do) and `docs/demo/storyline.md` (the story). The numbers on every screen come from the study's files (`docs/research/control-tower.json`, its recorded run, and `control-tower-weeks.json`); this page writes none.

The author accepted the six recommendations below on 23 December. The two directions were drawn as wireframes on a development-only route, which was removed once the choice was made; their screenshots stay here as the record.

## What CT1 built

- **`/control-tower`**, public, lazy-loaded; nav entry "Control Tower" after Simulation Lab. `/resilience-story` and `/demo/control-tower` lead to its "How it works" view, which is the story screen unchanged.
- **The replay** (`src/components/tower/TwinReplay.tsx`): two copies of the company, a play button and a week slider, the chapter strip, a score that counts the quarter so far, the agents' decisions as labels that open the recorded conversation at that week, and "What did each ability add?".
- **The result**: one before-and-after number, net revenue, the key customer, three decisions, and "Compare step by step" behind one click.
- **`docs/research/control-tower-weeks.json`**, a new file written by the study script: per plan and week, the share of each customer's orders delivered, the units ordered from each supplier, and the score so far. The existing report, data file and recorded run are byte-identical; no engine source changed. A test holds the score's last week equal to each plan's published result.
- **Tests** (`controlTowerPage.test.tsx`): the text budget of question 5 counted from the rendered page, the page's numbers against the study, that the page writes nothing, the routes.
- **Screens**: `demo-screenshots/control-tower/`, retaken by `node scripts/demo/tower-shots.mjs`.

Changed from the wireframe: the score counts the quarter so far instead of one week; every customer has its own line; a supplier's line is the average of four weeks of orders, because orders come in batches; on a phone the decisions are a list under the picture.

## What CT2 built

- **"Your company"**, the page's second view (`src/components/tower/YourCompany.tsx`): what is happening (three tiles), the scenario, and the three decisions: key customer, preparation budget, and which steps the agents may take. One primary button, "Save the plan".
- **The same fields as the Lab** (`src/lib/sim/towerBrief.ts`): the decisions are read and written only through `coordination.ts`. A test holds "every step on" equal to the Lab's "Turn everything on", and that everything else a scenario stores is kept.
- **Prefill**: with no key customer stored, the customer that orders most is offered; it is saved only on "Save".
- **A screen for every state**: signed out, no project, loading, no scenario, no customers, ready, demo session (reads, cannot save), agents off, save failed. Each missing-data state is one line and one link to where it is fixed.

Not in CT2, and why:
- **Running from the page.** "Run in Lab" links to the Lab, which owns dispatch. Dispatching from here could not be tried without the database, so it is not offered.
- **The alert tile and prefill from the stress test or a Sentinel alert.** They read stores this session cannot reach to check; the Lab's panel still loads the stress test's ranking.
- **A user's own finished run in the replay picture.** It needs the run's weekly series in the study file's shape.
- **Fine-tune on the page.** The link opens the Lab's panel, which CT3 brings in line.

## What CT3 built

The Lab's own agents panel (`CoordinationPanel.tsx`), brought in line with the page. Nothing was removed.

- **One structure.** The levers are grouped `1 Prepare · 2 Sense · 3 Respond · 4 Recover · Test first`, each heading with a count ("3 of 3 on"). The planning rhythm and the limits stay under "More settings".
- **Every number with its unit.** Under each number box the panel says what the value means: "+25 % capacity with overtime", "Book 50 % of weekly need at the backup supplier", "5 % of the part's cost, each week", "Test each plan 10 weeks ahead". One function, `settingMeaning` in `coordination.ts`, and a test that no number setting lacks one.
- **Shorter.** The numbers behind a lever sit in a "Fine-tune" line per step that states them in words and opens to the boxes. With everything on, the panel at 900 px wide went from 2,791 px to 1,961 px tall.
- **Words.** The catalogue code is out of the heading ("8 settings changed" stays). The map reads "is upstream of supplier" in place of "supplies".
- **One system.** The panel links to the page ("See one quarter played", "Three decisions only"); the page links to the Lab ("Fine-tune", "Run in Lab"). Both write the same fields.

Not in CT3: the conversation's and the results dashboard's own layouts are unchanged, and the control-tower block's buttons were left as they are (one is primary).

## CT4: the screens redrawn for the eye

The author's reading of CT1 to CT3: hard to read, hard to find a detail, nothing guides the eye, dull. The cause was a flat page: nine rows of equal weight, two near-identical pictures, and a score counted since week 10 that read 98.9 % against 100.0 % in the worst week. What changed:

- **One focal picture.** A chart of the orders delivered each week under both plans, with the outage drawn behind it. The usual plan falls from 100 % to 0 % for fourteen weeks and the agents' line stays level, which the cumulative score hid. The chart is also the control: drag it to move through the quarter.
- **A headline for the week.** A large play button, the week, and one sentence from the study's events ("Supplier A is stopped. Customer K orders more.").
- **Where we are** is a stepper with a connecting line: done, current, to come.
- **Two cards, each with its own number.** The number is this week's deliveries while playing, the whole quarter otherwise; the agents' card carries the accent. Each customer shows its share delivered.
- **Decisions are numbered.** The same number on the chart, on the map and in the list under the agents' picture; text labels no longer sit on top of the nodes. They appear as the quarter plays.
- **The result** opens on one filled block for the headline number; each decision row carries its step.
- **Your company** is three numbered cards and a "Your plan" summary that holds the one primary button.

## CT5: a guided story, drawn as an industrial application

The author judged CT4 no better: too much on one screen, pictures that do not explain, a plain look, no path to follow. Three mock-ups of one step were drawn; the author chose the scene ("option A") and asked for a professional, industrial design. CT5 replaces the replay screen of CT1 and CT4.

- **One step a screen.** The problem, 1 Prepare, 2 Sense, 3 Respond, 4 Recover, the result. Each has its own address (`?step=`), a progress rail on top, and one primary button: Next.
- **One message.** A headline of at most six words says what happens; the line after it, in the accent, says what is done. Both read their numbers from the study (`towerSteps.ts`).
- **The network as a process schematic** (`NetworkSchematic.tsx`): a status card per supplier and customer with a status bar and word (Stopped, Warning, Backup booked, Backup in use, Running, No orders), units ordered a week, share delivered; right-angled flow lines whose weight is what they carry. On a phone the same week is a status list.
- **The problem is drawn under the usual plan; every other step with the agents.** The panel says which.
- **Recorded decisions** of the step, in the recorded run's own words, each opening the conversation.
- **Where the step sits**: a thin strip of both plans' weekly deliveries with the outage shaded and a marker at this week.
- **Look**: a dark bar, 4 px radii, uppercase micro-labels, tabular numbers, one accent.

Removed with the replay: the play button, the week slider and "Compare with" on the picture. The ladder stays under "Compare step by step" on the result.

## CT6: each step shows the agents, in the product's own design language

The author's verdict on CT5: the right track, but not clear enough, and the picture was not in the design system. The aim set: a visitor sees the multi-agent idea within five seconds of each step, and knows who the agents are and how they reach a better decision.

- **Every step reads in the same three parts**, left to right: 1 What happens, 2 The agents talk, 3 They decide. The grammar never changes, so the second screen is read faster than the first.
- **The picture is the agents' exchange** (`AgentExchange.tsx`): one lane per party (suppliers, our agents, customers), one numbered arrow per recorded message, at most four. A refusal is red and dashed. On a phone it is a numbered list. This replaces the network schematic of CT5, which showed the supply chain and left the agents invisible.
- **The problem uses the same picture with no arrows**: "Usual plan: nobody talks". The contrast with the next screens is the concept.
- **Every line is a recorded message** of run 4 of 12, shortened by `shortLine`; a test holds each line to a record in the trace and to eight words.
- **Part 3** is the decision in the run's own sentence (it opens the conversation) and the effect: both plans in the same week, or what the step bought.
- **Design system**: the app's canvas, white cards, hairlines, one 4 px radius, ink for the agents, grey for the usual plan, brand red for trouble only, the app's header and 11 px micro-labels. The blue accent, the dark navy bar and the hard-coded surface colours of CT5 are gone.

### CT6, second pass

- **Two parts, not three.** "What happens" repeated the headline, so it went; its detail is one line under the headline. The picture took the width, and its text is a third larger.
- **Every agent says what it is for** in three words under its name (Guards the budget, Buys the parts, Watches for trouble). The picture now shows why several agents are needed: each has its own job.
- **Each step names its mechanism** as the title of the picture: agree within a budget, pass the warning on, bid for spare capacity, ask a customer to wait.
- **The messages appear in order**, half a second apart, then the decision. With reduced motion everything is shown at once.

Deferred, and why:
- **The video brief, the video script and storyline §8** still name the story screen. The author asked to leave the video until 25 December. The video's start address redirects to the story view, which keeps its sections and its recorder handle; that it still records has not been tried.
- **The Lab's own screenshots** in `demo-screenshots/` are kept until CT3 changes the panel they show.
- **States of a user's own run** (in progress, failed, no conversation) belong to CT2; CT1 shows replayed data only and says so.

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
