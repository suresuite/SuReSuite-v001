# SC Resilience Control Tower: use cases and design plan

Status: AUTHORED. Plan, not yet built. It replaces the six-step guided story of
`control-tower-page.md` (CT5 to CT7) once the author accepts it. The storyline
(`docs/demo/storyline.md`) and the video script follow this plan when it is built.

Serves: Phase D / G23 / §5.5 P-X.2 of `next-gen-platform-design.md`.

## 1. What the page is for

A planner or a manager opens the page and must see, in five seconds, what a
team of agents does for the supply chain and whether it is worth a closer look.
The reader knows what a multi-agent system is. The page shows how this one
works, lets the reader change its rules, runs it on the project's data, and
ends in a recommendation the reader can act on.

Three use cases, each a decision the company really faces:

1. **Prepare and react.** A limited budget is invested before any trouble.
   When a supplier stops, the agents know what to do.
2. **Sense, assess, monitor.** A warning from deep in the network is traced,
   sized and watched until it is over.
3. **Plan a normal week.** With no trouble at all, the agents plan every week
   on the latest data, where the usual process plans once a month.

## 2. The five-second rule

Every screen has a top band that answers three things without scrolling or
clicking: the situation (grey), what the agents do (ink), and one number. The
rest of the screen is for the reader who decides to stay. Nothing in the top
band needs a legend.

## 3. Page map

```
/control-tower                     Overview (the cockpit)
/control-tower?case=prepare-react  Use case 1
/control-tower?case=sense          Use case 2
/control-tower?case=plan           Use case 3
```

"Your company" and "How it works" stay as they are until the use cases are
accepted, then take the same look.

## 4. Overview page

Three bands, top to bottom.

**A. Cockpit KPIs.** Four tiles, each the usual plan against the agents:
orders delivered, net revenue, cost of resilience, open risks (suppliers
warned or stopped this week). One line under the tiles names the project, the
dataset version, the engine version, and whether the figures are a live run or
a replay.

**B. Use cases.** Three cards side by side (stacked on a phone). Each card:
an icon, the name, a promise of at most eight words, a small picture, one
number, and "Open". A card is a link; the whole card is the target.

| Card | Promise | Small picture | Number |
|---|---|---|---|
| Prepare and react | Invest a small budget, respond the same week | Budget bar and a delivery line holding through an outage | Orders delivered, usual plan against agents |
| Sense, assess, monitor | See trouble two tiers away, weeks ahead | Signal path with the warned supplier marked | Weeks of notice |
| Plan a normal week | A new plan every week, not every month | Monthly ladder beside a weekly loop | Fill rate, monthly against weekly |

**C. The agent team.** One row of the agents, each an icon, a name and a
three-word job. Clicking an agent opens its card (§6). The row is the same
component the use cases use.

## 5. Use-case page: the common frame

Every use case has the same blocks in the same places, numbered, so the reader
learns the layout once.

```
[ Top band: situation · what the agents do · one number ]

(1) Scenario      what happens, on this project      (inputs)
(2) The agents    who talks to whom, and their rules (click an agent)
(3) Run           data, baseline, engine, Run, log
(4) Result        the use case's own picture
(5) Recommendation and actions
```

**(1) Scenario.** The inputs that describe the situation, taken from the
project: its suppliers, materials and customers fill the pickers. Defaults come
from the project's stress test where one exists. The inputs differ per use
case (§7 to §9).

**(2) The agents.** A horizontal row: outside parties (suppliers, customers)
with a hairline border, our agents solid, each with its icon and job. Numbered
messages run between them in order. Only the agents this use case needs are
shown; the others are one click away ("All agents"). This block comes before
any result: the mechanism first.

**(3) Run.** One bar: dataset version, baseline, engine version, number of
runs, and the Run button. Run uses the scenario of (1) and the agent settings
of (2). While it runs: progress by week. After it: the log, week by week, who
said what to whom and what was decided, with a filter by agent and a download.
A replay is labelled "Replayed from the study, not a live run" on the bar
itself.

**(4) Result.** The use case's own picture (§7 to §9), always the baseline
against the agents, with the numbers of this run.

**(5) Recommendation and actions.** Two or three lines in plain words: what to
do, why, what it costs. Three actions:

- **Adopt for the next cycle**: saves the agent settings and the scenario as
  the project's coordination settings for the next planning cycle.
- **Draft a message**: a short message to the people the recommendation
  touches (a supplier, a customer, finance), to copy. Nothing is sent.
- **Stakeholder report**: a one-page report of the run, with its
  reproducibility record, to download.

## 6. The agent card

Opens from any agent box, as a side panel (a full-screen sheet on a phone).

- **Job**: one sentence.
- **Rules**: what the agent does, as three to five plain sentences, each tied
  to the setting that governs it.
- **Settings**: the parameters of those rules as fields, with units and the
  allowed range. They are the existing coordination settings
  (`src/lib/sim/coordination.ts`), grouped by the agent that owns them. A
  changed value is marked until the next run.
- **How it decides**: a switch between "follows fixed rules" and "reasons
  with an LLM", shown only for the agents where the product supports it (Risk
  manager, Planning lead, escalation: `agentKinds.ts`). The card says what the
  LLM may and may not decide (a strategy from a fixed menu, never a quantity)
  and which provider the project has configured. LLM work goes through
  `providers.ts` and `agent-apply` only.
- **In this run**: the agent's last messages, linking into the log.

Agents, icons and settings (icons from the app's existing line-icon set):

| Agent | Icon | Job | Main settings |
|---|---|---|---|
| Planning lead | compass | Forms the plan | How often a plan is made, rounds to resolve conflicts, rules or LLM |
| Risk manager | shield | Watches for trouble | How likely a risk must be before reacting, stretch of a first recovery estimate, rules or LLM |
| Network analyst | network | Knows the network | Exposure map, ranking basis |
| Procurement | cart | Buys the parts | Most to pay above cost, rounds of bidding, weeks of safety stock, share booked as backup |
| Production | factory | Runs the factory | Overtime allowed, overtime capacity and cost |
| Sales | handshake | Talks to customers | Ask customers to wait, weeks later, discount, early confirmation |
| Finance | coins | Guards the budget | Preparation budget, spending cap per plan |
| Supplier, Customer | truck, building | The outside world | Read-only: capacity, lead time, flexibility |

## 7. Use case 1: Prepare and react

**Top band.** "Supplier <S> stops in week <W>. The budget was spent where it
matters, and the agents respond the same week." Number: orders delivered,
usual plan against agents.

**(1) Scenario inputs** (the user's, from the project):

- which supplier stops (picker of the project's suppliers; default: the
  stress test's first-ranked supplier),
- the week it stops and for how many weeks,
- the preparation budget,
- optional: a rival buyer at the backup supplier (units a week).

**(2) The agents, in two phases side by side**, joined by an arrow that says
how many weeks lie between them.

*Prepare (a calm week).* The question: where does a limited budget do the most
good?
Network analyst (ranks the weak points) → Procurement (asks for stock and
backup capacity) → Finance (approves in order until the budget is spent,
refuses the rest) → backup supplier (holds the capacity).

*React (the week the supplier stops).* The question: what do we do now?
Stopped supplier (no capacity) → backup supplier (spare units, the rival's
bid) → Procurement (books, up to its price limit) → Finance (approves the
spend) → Planning lead (sets the plan).

**(4) Result.**

- *Prepare*: the weak points ranked by what their failure would cost, beside
  the budget bar: funded items fill it in order, refused items stand outside
  it in red with the reason.
- *React*: the chain with the stopped supplier marked and the order flow
  moving to the backup; below it, orders delivered each week through the
  outage, usual plan against agents.
- One line on what each phase adds: reacting alone, then preparing first.

**(5) Recommendation.** For example: keep the backup booking at the backup
supplier, hold the stock of the first-ranked part, review the budget if the
refused items matter. Actions as in §5.

## 8. Use case 2: Sense, assess, monitor

**Top band.** "A warning two tiers away, <N> weeks before the stop. The agents
trace it, size it and keep watching." Number: weeks of notice, against none.

**(1) Scenario inputs:**

- the signal: which upstream firm or supplier, the week it is heard, how sure
  (the existing risk-signal fields),
- the expected outage (weeks) and when it starts,
- the exposure map (which supplier buys from which upstream firm), read from
  the project, editable.

**(2) The agents.** Network analyst (traces the signal to our suppliers) →
Risk manager (how serious, how likely, how long) → Planning lead (asks for a
plan) → Procurement (stocks up, books backup).
Then, every week until it is over: supplier report → Risk manager
(re-estimates) → Planning lead.

**(4) Result.** Three aligned strips over the same weeks:

- *Sense*: the path of the signal through the tiers to our plant and the
  customers it touches.
- *Assess*: the estimate of weeks left, week by week, with the source of each
  estimate (signal, then supplier report).
- *Monitor*: a status band (calm, warned, stopped, recovered) for the agents,
  and beneath it the usual plan, which learns only when the supplier stops.

**(5) Recommendation.** For example: stock up on the exposed part now, book
the backup, ask the supplier for a weekly report; which customers to warn.

## 9. Use case 3: Plan a normal week

The idea is the paper's (Nguyen and Ivanov, INCOM 2027): the same planning
model and data, planned by a monthly sequential review (IBP) or by agents
every week. The gain comes from acting earlier on newer data.

**Top band.** "No trouble this week. The agents still replan it, on this
week's data." Number: fill rate, monthly planning against weekly agents.

**(1) Scenario inputs:**

- the planning cycle to compare against (monthly by default),
- the weeks to look at,
- how much customers change their schedules (from the project where known).

**(2) The agents.** The weekly round as a loop:
Planning lead (reads this week's data) → Fulfilment side (forecast, orders at
risk, priorities) → Supply side (capacity check, order early, reschedule) →
conflicts resolved in at most three rounds → approval (an extra cost only
where the margin it protects is higher) → plan in force next week.
In this product the fulfilment side is Sales and Production, the supply side
is Procurement, approval is Finance.

**(4) Result.**

- Two ladders side by side, as in the paper's Fig. 1: the monthly review
  (demand review, supply review, reconciliation, executive review, plan in
  force four weeks later) and the weekly round (plan in force next week), each
  marked with the age of the data it plans on.
- One block per week: a plan made, and a mark where the agents also moved an
  order, ordered early or added overtime.
- Fill rate per week: plain MRP, monthly planning, weekly agents.

**(5) Recommendation.** For example: which levers the weekly round used and
would keep (order early at one supplier, a customer push-out), and what a
planner should still review and approve.

## 10. Look and feel

- **Grouping.** One white card per numbered block. Inside a card: a small
  uppercase label, then the content. Related things share a card; unrelated
  things never do.
- **Spacing.** A 24 px grid between cards, 16 px inside. One headline size,
  one number size (the StatCard value), one label style.
- **Icons.** One line icon per agent, the same everywhere, 16 px beside the
  name. No avatars, no robots, no emoji.
- **Colour.** The app's own: ink, grey, hairlines, and red only for trouble
  and refusals.
- **Motion.** Messages appear in order once; with reduced motion, all at once.
- **Phone.** One column: top band, then the blocks in order; the agent row
  becomes a numbered list; the agent card is a full-screen sheet.

## 11. Data and honesty

- **A run is real or it is labelled.** Signed in, with the agents pull request
  merged, Run dispatches through `create_simulation_run` on the project's data
  and the page shows that run. Otherwise the page replays the recorded study
  and says so on the run bar.
- **Changed inputs need a real run.** A replay shows the study's own scenario
  and settings. When the user changes the supplier, the week or a rule, the
  page says the figures shown are still the recorded ones until a run is made.
  It never redraws a result the engine did not compute.
- **Numbers from one source**, each with a test, as today.
- **Use case 3's comparison** needs a monthly-cycle run on the same network.
  Until it exists on the demo network, the page cites the paper's figures as
  the paper's, with its network named.

## 12. Build order

1. Overview page, the agent row with icons, the agent card (read-only rules
   and settings).
2. Use case 1 complete, on replayed data: scenario inputs, both phases, run
   bar and log, result, recommendation with the three actions as drafts.
3. Use case 2.
4. Use case 3, with the monthly-cycle study run.
5. Editable settings saved to the scenario; rules or LLM switch; live Run.
6. "Your company" and the Lab panel in the same look; storyline and video
   script rewritten to the three use cases.

Each step ends with screenshots (desktop and phone), the text-budget test, and
the gates.

## 13. Open points

- Whether the engine can run a monthly planning cycle on the demo network as
  it stands, or needs engine work (which would mean an engine version bump).
- Which LLM provider and model the project uses for the judgement agents.
- Whether "Adopt for the next cycle" writes the project's default settings or
  a named scenario.

## 14. Built so far

### WP CT9: the overview, the agent card and use case 1 (replayed)

Build steps 1 and 2.

- `/control-tower` opens on the cockpit: four figures (agents large, usual plan
  beneath), the three use-case cards, and the team of seven as buttons. Use
  cases 2 and 3 are marked "In progress" and are not links.
- `?case=prepare-react` is use case 1 with the five blocks. The picture of the
  agents is the horizontal row the author liked, now in HTML with one icon per
  agent: solid boxes are ours and open the agent card; outlined boxes are
  suppliers. Both phases use it, joined by "20 weeks later".
- The agent card (a side sheet) shows the job, the rules, and the engine's own
  settings with each value in words. Settings can be edited and the two
  LLM-capable agents offer "Fixed rules" or "Generative AI". **Neither is saved
  or run yet** (step 5): a change turns on the notice that the figures shown
  are still the recorded ones.
- The Run block names data, baseline, engine and runs. Its button says
  "Replay run", never "Run": no live run exists on this page yet. The log is the
  recorded run's lines for the preparation week and the first weeks of the
  outage, with an agent filter and a JSON download.
- The three actions are drafts: "Adopt for next cycle" opens "Your company",
  "Draft a message" opens an editable text with Copy, "Stakeholder report"
  downloads a Markdown file that carries engine, seed and run. Nothing is sent
  or written.
- The six-step story of CT6 stays reachable at `?step=` ("The quarter, step by
  step"); it is no longer the default view.

Data: `towerCases.ts` (cases, the recorded scenario, weak points in the
agents' own ranking, funded and refused preparation, what each phase adds, the
log) and `towerAgents.ts` (icon, job, rules, owned settings). Tests in
`controlTowerPage.test.tsx` hold each figure to the study or the trace.

Not done in this package: scenario inputs do not start a run; settings are not
saved; "Your company" is not restyled; the storyline and the video script
still describe the six-step story.

### WP CT10: agent box, replay strip, "Why you can trust the plan"

After the author's review of CT9.

- The agent box reads top to bottom: icon in its own tile, name, job. On the
  overview a fourth line says how it decides ("Rules" or "Rules or AI"). On a
  phone the box stays one row, icon left, so seven agents fit in two columns.
- The note under the figures is a strip: a "Replay" tag, one sentence on what
  the figures are, and runs, seed, engine and run as labelled values.
- A new section under the team, four cards: simulation engine, tools,
  guardrails, traceable. Each point is a fact of the product (plans tested in
  scsim on what the company knows that week; quantities computed, not written
  by a language model; finance's budget rule; bid and round limits; the fixed
  menu for generative AI; the weekly log; seed and engine version).

### WP CT11: the overview after the author's second review

- **Decisions.** Each use case is a full-width row read left to right: the
  planner's question, then one box per stage (name, when, what the agents do,
  which agents), then what it gives. "Prepare and react" now says what Prepare
  is and what React is. This replaces the three narrow cards of CT9.
- **Agents.** Light cards instead of ink boxes: a round outlined icon, name,
  job, and a dot for how it decides (filled where generative AI is an option).
  Ours carry an ink rule on top; suppliers and customers are dashed outlines.
- **Why you can trust the plan.** Four tables of checkable values, read from
  the study and the engine's registry: the simulation baseline (engine and
  version, baseline, network, horizon, runs and seed), the measured result
  with its half-widths, the guardrails with their values, and what generative
  AI may and may not do.
- **Replay note.** Moved to the foot of the page as small print.

Generative AI as built today: only the Risk manager and the Planning lead can
use it; the Planning lead picks from a menu of settings and never sets a
quantity; an answer is validated against a schema and tested in the simulator,
and the rules stay if it scores worse; prompt and answer are recorded and runs
replay the recording. **No model has been recorded yet**: the stored answers
are hand-written examples (`llm_strategist.fixture` is true), so the page
describes the design and shows no AI answer as a result.

### WP CT12: colour and pictures

The author found CT11 boring. The page keeps the app's type and spacing and
adds the one accent the story already uses for "with the agents"
(`STORY_COLORS.agents`, the validated chart blue), red for trouble, grey for
the usual plan.

- **Hero.** One statement, the headline figure in blue, and a picture of the
  demo network in the outage: the stopped supplier in red, the booked backup
  and the flows to customers in blue, the seven agents in the factory.
- **Figures.** Each tile has its change as a chip and a small picture: the
  weekly deliveries of both plans, or two bars on one scale.
- **Decisions.** Stages are numbered steps on a line, each with its agents as
  named chips; the outcome sits in a panel with a small picture from the
  study's events.
- **Agents.** Icon tiles in the accent; the Planning lead is the filled card.
- **Trust.** A five-step strip (data, agents propose, simulator tests, finance
  approves, logged) above the four tables.
- Use case 1 takes the same accent for the agents' side of every picture.

Every picture is drawn from the study's series or events; none is decoration
with invented values.

### WP CT13 — back to the monochrome design (the author's choice)

The author chose the WP CT10 look (black, white and grey; red only for trouble; dark
agent boxes) and rejected the coloured versions of WP CT11 and CT12. Rule from now on:
**no accent colour, no per-agent or per-use-case hues, no decorative pictures.**

- Use case 1 and the agent boxes are the WP CT10 components again, unchanged.
- The overview keeps the CT10 layout and gains three things inside it: each decision
  card states its question and what the agents do in each stage; the trust section is
  the simulation baseline in the Simulation Lab's form (data, baseline policy, scenario,
  protocol, engine, seed, evidence, source) plus the guardrail and generative-AI
  tables; the replay strip moved to the end.
- Each KPI tile has one line of detail under it, from the study.

### WP CT14 — the Lab's baseline lines, short decision cards, the app's status colours

- **Simulation baseline** now carries the Simulation Lab's own lines (`validatedModelLines`):
  Data, Snapshot, Policy, Engine, Run, Steady state from, Horizon, Analysis window,
  Validated, Evidence. The study builds its network in code, so the three version lines
  and "Validated" say "not recorded" with the reason instead of an invented value.
- **Decision cards**: a question of at most 11 words and one line of at most 8 words per stage.
- **Colour** is the app's existing status language only (`piUi.tsx`): teal for ready and
  gains, amber for pending and not recorded, red for the usual plan, ink table headers.
  No hue per agent or per use case (WP CT13's rule stands).

### WP CT15 — Project Intelligence's visual language

The author pointed at the Project Intelligence page as the reference for colour and
taste. The tower now uses that page's own atoms (`src/components/intelligence/piUi.tsx`):
mono upper-case kickers with a count chip for section heads, `MonoChip` for status,
white agent cards with the icon on a 12 % tinted square in a layer colour, and the
soft teal / amber / purple bands of the "My files" and "Project memory" panels for the
baseline, guardrail and generative-AI headers. The black agent boxes and black table
headers are gone. This replaces WP CT13's "no colour" rule: colour is allowed where
it is one of that page's tints, and nowhere else.

### WP CT16 — readable type, stronger tints, a baseline of real values only

The author's answers: the colours and type were the problem, and the baseline should
show only real values. Headings, table titles and chips are plain sans at a readable
size (no spaced capital mono labels); the tints are stronger; the baseline card lists
only what the study has (Engine, Run, Steady state from, Horizon, Analysis window,
Evidence) and no line for a project version or a validation it does not have.

### WP CT17 — reverted to the monochrome design, one picture per decision

The author asked to revert WP CT14–CT16 to the WP CT13 look ("black-and-white plus
edits") and to add taste only where needed. Kept from the later packages: the short
stage lines, and a baseline card with only the values the study has. Added: one small
picture per decision card, drawn from the study (deliveries through the outage; the
warning-to-stop timeline; weekly against monthly planning). Ink, grey, and red for
trouble only.

## 15. Plan to make everything ready

| Step | What | When |
|---|---|---|
| CT18 | Use case 1: cut the text, let the pictures carry it | 23 Dec |
| CT19 | Use case 2 "Sense, assess, monitor": own page with its own pictures (the warning traced through the network, the risk estimate by week), replayed data | 24 Dec |
| CT20 | Use case 3 "Plan a normal week": own page (weekly agent planning against a monthly cycle) | 24 Dec |
| CT21 | Phone check of every screen; "Your company" and "How it works" brought to the same look; screenshots and README | 25 Dec, morning |
| Video | Storyline, script and recording on the three use cases | 25 Dec, when the author says |

Deferred until after the deadline, and why: saving agent settings to a scenario with a
live run (needs the merge and a signed-in project); recorded generative-AI answers
(needs the author's choice of provider; until then the page shows none).

Open decision for CT20: the weekly-against-monthly figures are the paper's unless a
monthly-cycle run on the demo network is added; the page will say whose they are.

### WP CT18 — highlight colour for what matters, (i) for the rest

On the monochrome base, three highlight colours from Project Intelligence's palette,
each with one meaning (`TONE` in `tone.ts`): teal for the agents and their
results, amber for what waits (in progress, replay), purple for what an AI may do. Red
stays for trouble. Text is cut again: stage timing and agents, the ranking legend, the
result sentence, the replay detail and the guardrail and AI small print moved behind
an (i) (`Info`, a click popover so it works by touch). Two facts stay visible on
purpose: that the network is invented, and the net-revenue gain.

### WP CT19 — use cases 2 and 3 built, each with its own pictures

Both pages keep the five blocks of use case 1 (scenario, how the agents work, run,
result, recommendation and actions) and share its parts (`TopBand`, `Phase`, `Figure`,
`Actions` in `CaseParts.tsx`). Every figure is the study's or the recorded run's.

- **Use case 2, Sense, assess, monitor** (`CaseSense.tsx`). The warning's path through
  the study's network (firm two tiers up, supplier, part, products); the recorded
  messages of the warning week and of the first week of the stop; Risk's weekly
  estimate of the return week against the week the supplier was really back; the
  study's "false alarm" world for what a wrong warning costs in deliveries.
- **Use case 3, Plan a normal week** (`CasePlan.tsx`). The recorded messages of one
  calm week; the three plans the Planning lead tested that week and the one it kept;
  for every calm week, what the best other plan earns over the standing plan and
  whether the agents switched. Headline from the study's "calm" world, with the
  "demand only" world beside it.

Decision taken for use case 3 (the open point of §15): no figure of the paper is
shown. The study has no monthly-cycle run, and the page says so behind its (i); the
overview card's weekly-against-monthly picture, which was an illustration and not a
result, is replaced by the recorded plan tests.

§15 now stands at: CT18 and the two pages done; next the phone pass of every screen
and "Your company" / "How it works" in the same look.

### WP CT20 — "Your company" in the same look

The blue accent, pills and round corners of "Your company" give way to the page's own:
teal for what is chosen, square corners, white cards on the grey ground. No behaviour
changed. "How it works" (the long story) keeps its own layout for now.

### WP CT21 — the live step: save the page's inputs to a scenario, run in the Lab

Both pull requests are merged and deployed, so a use case can now leave the replay.
Each page's Run block ends in "Your own data" (`LiveGate` → `LiveRun`):

- It **saves** to a scenario of the open project, through the Lab's own `update`: the
  agent settings set on the page into `recovery_overrides.coordination` (control tower
  on, engine keys only, `towerLive.ts`), and for use case 1 the supplier stop into
  `disruption_schedule` (whole engine weeks, full outage, at one of the project's own
  suppliers). Every other override and every other event is kept.
- It does **not dispatch**. "Run in the Lab" opens the Lab, which holds the one
  dispatch client with its gates, capacity and reuse prompt (`dispatch.ts`). A second
  dispatch path on this page would be a fork of that.
- A visitor sees a sign-in line; the demo session reads and cannot save.
- "Adopt for next cycle" now leads to this step.
- The page's own figures stay the replay's and say so; a live run's results are read
  in the Lab.

Still open: the rules-or-AI choice on an agent card is not saved, because the engine
has no setting for it yet and no provider is chosen; real generative-AI answers wait
on that choice and its key.

### WP CT22 — the generative-AI answers are a model's, recorded

The Risk manager's reading of the warning and the Planning lead's two strategy
choices are now recorded answers of an OpenAI model (the model id is in
`docs/research/control-tower-llm-decisions.json` and in the study), not the
hand-made example. They were recorded once by `record-llm-strategist.yml`, through
`providers.ts`, with the provider key the repository holds; every other run replays
the recording and calls no model. The pages read the study, so the "example" label
is gone because the study no longer says it is one.

OpenAI had retired both snapshots the model registry named; a snapshot the account
serves was added to the registry and the picker, and is now the app's default model
(owner decision, 2026-12-23). A user whose account carries an explicit model
allow-list needs the new model granted; everyone else has it.

WP CT21 and WP CT22 reached main in pull request 465 (2026-12-23).

### WP CT23 — every message, week by week

The phases of a use case show the few messages that decide (about a dozen in all).
The recorded run holds 566 messages between 14 parties, so most of what the agents
say to each other was not on screen: sales and the customers, production and
finance, the order desk and the suppliers.

Each use case's "How the agents work" block now ends in **Every message**: a strip
of the weeks (bar height = messages that week, the events marked), and for the
chosen week every recorded message in the order it was sent, between every party
that spoke (`weekExchange`, `messageWeeks`). Nothing is picked or summarised; the
lines are the run's records in plain words, and a test fails if a message kind
shows its code instead of words.

### WP CT24 — the product's own header, and a lean account notice

The Control Tower drew its own header bar. It now wears `<PageHeader>` like every
other page: title, the view switch, the project select (`HDR_PROJECT_SELECT`, for a
signed-in user) and "Open the Lab". On a phone the view switch moves to its own row
so the title and the project keep the bar.

The password-expiry notice was a full alert above every header. It is now one lean
amber line with a small pulsing light, directly **under** the header, on every page
that has a `<PageHeader>`; `PageLayout` shows it at the top only where a page has
no such header (`HeaderNoticeContext`).

### WP CT25 — no view switch in the header

The Overview / Your company / How it works switch is removed (owner decision,
2026-12-23). The header is title, project select and the Lab link. The two older
views are still served at `?view=company` (linked from the Lab's agent panel) and
`?view=story` (two old addresses redirect to it); the page itself no longer links to them.

### WP CT26 — the paper is the frame: names, the three planning systems, its results

Reference: Nguyen & Ivanov, "Coordinating Supply Chain Planning: From Sequential to
Orchestrated Multi-Agent Planning" (IFAC INCOM 2027). Where the application and the
paper disagree, the paper decides (owner instruction). The application goes further
than the paper (more use cases, a risk agent, generative AI) and says where it does.

- **Names.** Orchestrator agent, Supply agent, Fulfillment agent, Approval agent, as in
  the paper; the agents the paper does not have take the same form (Risk agent, Network
  agent, Production agent). The firm's order execution is "Weekly execution". This is
  the display map only (`decisionTrace.ts`); the engine's ids are unchanged.
- **The comparison.** The overview opens with the paper's question, "Monthly planning
  or weekly agents?": MRP, monthly IBP and the weekly multi-agent system, the two
  planning processes step by step (the paper's Fig. 1), the weekly value fill rate
  without disruption and for a 16-week disruption at suppliers A, B, C and Q, and the
  paper's Table 2 with the gain over monthly IBP.
- **Source.** `docs/research/planning-systems.json`, built by
  `scripts/planning_systems/build.py` from the stored results of the paper's own
  repository; the file names the repository and commit. Nothing is simulated here, and
  a test holds the page to the paper's printed figures.
- **Two studies on one page.** The paper's study (Willems chain 10) comes first; the
  control-tower study on the demo network follows under "Beyond the paper".

- **One planning week.** The paper's message order (its Fig. 2) as five numbered steps,
  with the three-round limit and the paper's stated limits behind an (i).

Still to do against the paper: the use cases re-cut to its four supplier cases, and the agent cards listing the paper's
rules and tools.

### WP CT27 — the paper's question on the demo project, with our own engine

Owner decision: no new dataset. The paper's comparison runs on the demo project (the
control-unit assembly) with the platform's engine, and the paper's own study stays one
click away as the reference.

- **Study.** `scripts/planning_systems/study_demo_project.py` runs MRP, monthly IBP,
  weekly IBP and the weekly agents through `sim_worker.local.run_from_snapshots`, the
  run path the Simulation Lab uses: the demo project's input tables unchanged, the
  planning system as `recovery_overrides.coordination`, outages of 4, 8, 12 and 16
  weeks from week 31, 32 or 33, ten replications, common random numbers. 392 runs,
  about seven minutes; `--check` is the drift gate (run by hand, not in CI).
- **Supplier cases, from the project's own lanes.** Main source with an alternative
  (Kestrel), second source (Orrin), single source (Dorado), single source with a long
  lead time (Lumora).
- **Policies.** Two versions, the ones `scripts/seed_demo_runs.mjs` saves in the
  project: "Baseline policies" and "Safety stock 28 days". The page switches between
  them.
- **Finding.** Same order as the paper under both policy versions: MRP below monthly
  IBP below the weekly cycle, and weekly IBP equal to the agents. Safety stock lifts
  every system. Without a disruption the systems do not differ on this project, because
  its demand has no customer schedule changes; the page says so.
- **Page.** "Monthly planning or weekly agents?" opens on "Demo project · our engine";
  "Paper · INCOM 2027" shows the paper's stored results.
- **In the live project.** `scripts/seed_demo_runs.mjs` gains the same scenarios (see
  its header); it needs the owner's API key, so the owner runs it.

### WP CT28 — every use case on the project's own data

Each use case keeps its five blocks and gains one block of real data at the end of
"Result", read from the same study file as WP CT27 (now 408 runs, about two minutes on
four cores).

- **Use case 1 · Prepare and react.** A matrix: prepare (the project's two policy
  versions, with the stock each holds) against react (MRP, monthly IBP, weekly agents),
  for any of the four supplier cases and any outage length. Each cell is the fill rate
  and the lost sales. Preparing and reacting both pay; together they pay most.
- **Use case 2 · Sense, assess, monitor.** The same 16-week outage with no warning and
  with 4, 8 and 12 weeks' notice, for three suppliers and for one tier-2 firm of the
  project's deep-tier graph (Aurelia Wafer Foundry, which feeds both microcontroller
  sources and the sensor supplier). A warning pays once it is longer than the lead
  time; a shorter one does not, and the page shows that too.
- **Use case 3 · Plan a normal week.** In a calm quarter the two policy versions deliver
  the same and differ in the stock they hold; the table shows what the extra stock buys
  at each outage length.

The older figures in blocks 1 to 5 still come from the control-tower study on its
invented network; moving that study onto the demo project is the remaining step.

## WP CT29: the three use cases run on the demo project's data

**What changed.** The control-tower study no longer has a network of its own. `scsim/scripts/study_control_tower.py`
builds its network from `scripts/demo_project/dataset.json` through the Lab's mapper and reads its policies from
the policy snapshot the platform builds (`scripts/control_tower_project/platform.json`). Blocks 1 to 5 of every use
case, the guided story, the replay project, the video script and `docs/demo/claims.md` now state that study.

| Role in the quarter | Before | Now |
|---|---|---|
| Supplier that stops (weeks 30 to 45) | Supplier A | Kestrel Microsystems (`S-MCU`), 70 % of the microcontroller |
| Backup, contested by a rival (200 units a week) | Supplier B | Orrin Semiconductor (`S-MCU2`) |
| Key account, orders 80 % more (weeks 34 to 45) | Customer K | Assembly customer (`C-ASSEMBLY`) |
| Firm of the warning | T2-X | T2-X (unchanged; that it feeds Kestrel is the study's assumption) |
| Preparation budget | 1,000 | 5,000 |

**What the data says, including where the agents do not pay.**

- Orders delivered: usual plan 75.8 %, central weekly 92.2 %, v1 agents 92.4 %, with overtime and early deliveries
  97.1 %, with customers moving orders 100.0 %. Net revenue +119,896 over the usual plan.
- **Preparing alone adds no delivery here and costs 3,183.** The stress test ranks the single-sourced small parts
  (product label, gasket, plastic shell) above the dual-sourced microcontroller, and the budget covers every part,
  so the ranking decides nothing. The screen shows 92.4 % beside 92.4 %.
- **In a calm quarter the tower costs 7,338** (advance stock) and delivers the same 100.0 %; a false alarm costs
  6,883; with a supply outage alone the v1 agents already deliver 100.0 %.
- The agents do not buy the week Kestrel stops. They stock up on the warning (weeks 22 to 27), run on that stock,
  and from week 37 book at Orrin what the rival leaves. The "React" picture shows week 37 and says so.
- No plan is tested in a calm week: the engine tests only when something looks wrong. Use case 3 shows the 31
  tested weeks (22 to 52) and the 2 in which the plan changed.

**Names.** `control-tower.json` carries `names` (id to name and short name). `firm()` and `named()` in
`src/lib/sim/demoStory.ts` turn an id or a sentence with ids into the project's names; the tower's pictures,
logs and drafts use them. A live run of another project keeps its ids.

**Replay project.** `scripts/control_tower_project/` is generated from the demo project's rows; a replay differs
from the study in the same four declared ways, held by `sim-worker/tests/test_control_tower_project.py`.

**AI answers.** `control-tower-llm-decisions.json` is a new recording on this network (`"fixture": false`,
requested through `.github/record-llm-request`). The Risk agent reads the news as verified, 8 weeks ahead, 10 to 18
weeks long, reaching Kestrel. The Orchestrator agent keeps the plan in week 22 and proposes a longer early-delivery
window in week 26; the simulator's test turns that down in 11 of 12 runs. The strategist changes nothing
measurable, and the screens and the storyline say so.

**Not done.** `scripts/demo_video/control_tower/shots.mjs` still drives the old shots (old texts, no R5); it is
updated with the recording of the video. The Sentinel moment's `sentinel.json` keeps its own ids.

## WP CT30: the planning-systems section leaves the overview

The owner did not ask for the "Monthly planning or weekly agents?" section on top of the overview, nor for its
"Demo project / Paper" switch. The section is off the overview: the page opens with the control tower again. The
switch is gone from the component, which is kept (and tested) but shown on no screen until the owner says where
it belongs. Each use case still shows its own block of the same demo-project data in its Result.

The same package answers two more owner remarks. (1) A card's number must show a change: use case 2 states the
lost sales of the same outage without a warning and with the study's notice (`planning-systems-demo.json`,
`sensing`), and use case 3 states orders delivered when the key account orders more and no supplier stops (the
study's "demand only" world), instead of "8 weeks" and "100 % → 100 %". (2) "Why you can trust the plan" states
the validated model as the Simulation Lab does: the demo project's data and policies by content hash, and the
Lab's own tests (`validationStats`: KS and Welch t) of the usual plan's steady-state weekly fill against the
project's observed year (`scripts/demo_project/empirical/`). The study records the inputs (`baseline` in
`control-tower.json`); the page computes the tests (`src/lib/sim/towerBaseline.ts`).

## WP CT31: a live run of the demo project

The owner asked for a real demo instead of a replay. "Run live" in each use case computes the demo project
now, by the real engine in the visitor's browser (`pyodideEngine`, the engine the Policies page runs), with no
account and no database: the project's data, policies and scenario (`scripts/control_tower_project`) with the
page's inputs applied (`towerLiveRun.liveRows`). Three runs: the usual plan, the agents' plan, and one logged
replication for the decision log. The panel is labelled Live with its engine, runs, seed and seconds; with
the recorded inputs it says whether every KPI equals the published run (`control-tower-replay.json`), which it
does. The rest of each page still shows the recorded run and says so.

The first live run found an engine defect: serving by priority with unmet demand lost stopped with a type error
on a 32-bit build, which is what the browser runs. Fixed in `scsim/scsim/core/allocation.py` as an amendment to
0.8.3 (no result moved); wheels, release report and the notebooks' demo recording regenerated.

Known difference, stated on the screen by the two labels: a live run is the platform's path and reports the
usual plan at 70.7 % delivered, the study's page figures report 75.8 % (the differences listed in
`scripts/control_tower_project/scenario.json`).

## WP CT32: a use-case page redraws from its live run

After "Run live", the page draws from that run and says so (`towerRunView.frameOf`): the agent exchanges, every
message, the log, the charts, the figures, the recommendation, the draft message and the report. Before a live
run, and on the overview and the guided story, the recorded run is shown and labelled Recorded.

- Use case 1 runs the page's stop and budget. Its two bottom figures become the run's usual plan and agents
  (the study's "reacting alone / preparing first" are ladder arms a live run does not compute).
- Use case 2 applies the warning week and the stop week (`LivePlan.demo.warning`) and runs one more arm, the
  agents without risk sensing. Its top number in a live run is lost sales of the usual plan against the agents;
  the extra arm is a figure beside it. With the demo scenario's inputs that arm loses no more than the warned
  agents, and the page says so rather than keep the recorded claim.
- Use case 3 runs the world its title names: no supplier stops and the key customer orders more
  (`LivePlan.demo.noStop`).
- The comparison block under each result ("by planning system and policy") stays a separate recorded study.
- Not applied: the rival-buyer field of use case 1, which the platform scenario cannot carry.
- If the inputs change after a run, the page says "Your inputs changed since this run. Run again."
