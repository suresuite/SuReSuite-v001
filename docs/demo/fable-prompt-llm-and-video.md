# Prompt: the LLM agents, then the 4-minute video

> AUTHORED. A self-contained brief for a fresh Claude session (Claude Fable) in
> `suresuite/SuReSuite-v001`. Copy everything below the line. It runs in three phases and
> **stops for the author's review after phase 1**. `docs/demo/fable-prompt.md` is the
> wider brief this one draws on; where the two differ, this one wins.

---

You are finishing SuReSuite's multi-agent demonstration for AAMAS 2027 (Demonstrations
track: 4-page paper due 27 Dec 2026, video of at most 5 minutes, live demo 5–7 May 2027).
Two jobs, in this order:

1. **The LLM agents**: the agents that need judgement get an LLM, and the simulator
   tests whatever they propose.
2. **The 4-minute video**, made with the existing pipeline in `scripts/demo_video/`, under
   the rules the media author (Ngan Ho) wrote there.

Between them is a **review gate**: when phase 1 is done, stop and hand the author a review
pack (phase 2). Do not start the video until the author has replied.

Work meticulously. No placeholders, no invented numbers, no text presented as an LLM's
output that an LLM did not produce. Verify every step yourself before calling it done.

## 0. Read first, in this order

1. `CLAUDE.md`: the repository's rules, gate names, commit convention and what
   `npm run lint` covers. All of it binds you.
2. `docs/demo/storyline.md`: **the story, and the authority for what the demo says.** §5b
   ("think slow, act fast") defines the two kinds of agents and the table of what the paper
   claims, shows and leaves for later. Never attribute a rule-based number to an LLM.
3. `docs/research/control-tower.md`: the study behind every number
   (`scsim/scripts/study_control_tower.py`, `--check` gated in `scsim-tests.yml`).
4. `docs/design/multi-agent-coordination.md` §11: roster v2, acts, levers, the rehearsal
   harness, known limits.
5. `docs/demo/fable-prompt.md`: the wider brief (WP D1–D7). This prompt carries D6, D7
   and D4 in full, and the parts of D1 and D2 the video needs.
6. **The LLM side of the app:**
   - `supabase/functions/project-ai-chat/`: `agentTurn.ts` lists the eight LLM agents.
     `providers.ts` is the ONLY LLM client (OpenAI by default, Gemini, DeepSeek,
     self-hosted). Also read `sentinelTools.ts`, `cartographerTools.ts`,
     `configuratorTools.ts`, `reportTools.ts`, the `eval/` folder and `router.ts`.
   - `supabase/functions/agent-apply/`: the only writer of an approved proposal. It
     refuses anything that is not approved.
   - `supabase/functions/_shared/decisionBrief.ts`.
7. **The rule-based agents:** `scsim/scsim/agents/`,
   `scsim/scsim/policies/p_x2_coordinated_planning.py` (the rehearsal harness, and
   `test_a_rehearsal_never_reads_the_realized_future`) and
   `scsim/scsim/io/registry_export.py` (the only source of settings schemas).
8. **The video pipeline:**
   - `scripts/demo_video/README.md`, all of it, **twice**. Every rule there was an earlier
     mistake the author corrected. The terminology table is binding.
   - One finished video end to end: `scripts/demo_video/simulation_lab/script.md` and its
     `shots.mjs`.
   - Then `build.mjs`, `lib.mjs`, `scriptfile.mjs` and `common.mjs`.
   - `scripts/demo_project/README.md`: the fictional project the videos are recorded on.
9. **The demo UI that already exists:**
   - `src/components/sim/AgentConversation.tsx` and `src/lib/sim/conversationText.ts`:
     the agents' conversation as plain sentences, by act and week.
   - `CoordinationPanel.tsx` and `ControlTowerBlock.tsx`.
   - `src/pages/SimulationLab.tsx`: `ladderArms` and `buildLadder`.
   - `src/pages/DemoEntry.tsx` and `src/lib/demo/demoSession.ts`: **`/demo` is the
     visitor demo session**, so do not reuse that route.

Then write `docs/demo/plan.md`: what you will build, in what order, your estimate per
step, and every open question with your recommended answer. Commit it before building.

---

## Phase 1: the LLM agents

The principle (`storyline.md` §5b) is that an agent uses an LLM only where the input is
messy or the choice is a judgement call, made rarely and with a lot at stake. Everything
that is arithmetic, weekly or part of the world stays rule-based.

| Agent | Kind | When it runs |
|---|---|---|
| Risk manager | **LLM** | When a warning arrives: how serious, how likely, how long, which of our suppliers |
| Planning lead | **LLM** | At trigger moments (a warning, a demand change, a rule conflict): sets the strategy |
| Escalation to the director | **LLM** | When the rules conflict: writes options for a person to decide |
| Procurement, production, logistics, sales, finance | Rules | Every week |
| Suppliers, customers, the rival buyer | Rules | They are the world, the same in every run |

**The rule that makes it safe: the LLM proposes, the simulator disposes.**
- An LLM chooses from a fixed menu of settings. It never writes a quantity.
- Every strategy is tested in the simulator before use. If it scores worse than the
  rule-based default, the default stays, and the run says so.
- Every LLM answer is recorded and replayed, so a run can be repeated exactly.

### 1A. The LLM strategist (planning lead and risk manager): a study arm

No engine change. The strategy is chosen before the run and enters as P-X.2 settings,
which the engine already reads.

- **Trigger moments:** week 22 (the tier-2 warning is sensed) and week 26 (K's forecast
  arrives).
- **The situation brief at each moment** holds only what the FIRM knows then: the warning
  as sensed, the exposure map, the stress-test ranking, the budget, the key customer and
  the confirmed orders. It never holds the world's truth. Reuse the rehearsal harness's
  belief state; the honesty rule is the one
  `test_a_rehearsal_never_reads_the_realized_future` enforces, and you write the matching
  test for the brief.
- **The risk manager's part** reads the warning text and returns, in a schema, a severity,
  a likelihood, a duration range, the exposed suppliers, and its reasoning in two or three
  plain sentences.
- **The planning lead's part** returns P-X.2 settings from a menu GENERATED from
  `registry_export.py` (never a hand-written parallel schema): which levers, the
  preparedness ranking and budget split, the key-customer priority, overtime before or
  after push-outs, and how cautious to be. It also returns its reasoning. Output that fails
  the schema is rejected, the default is used, and that is recorded.
- **Record, then replay.** A person runs `study_control_tower.py --record-llm` once, with
  an API key, through the same providers the app uses. It writes
  `docs/research/control-tower-llm-decisions.json`, one entry per call, containing:
  - the brief and the prompt, with a hash of both;
  - the model id;
  - the raw answer and the parsed result;
  - a timestamp.

  Normal runs and `--check` read only the recording. **CI never calls an LLM and holds
  no key.** A changed brief or prompt without a re-recording fails `--check`.
- **Arms:** `+ LLM strategist` against the full rule-based control tower, on the same 12
  paired replications and seed, in the perfect storm AND the false alarm (where judgement
  can cost money). Report:
  - fill rate, K's fill rate, lost sales and net revenue, with the paired deltas;
  - whether the simulator rejected any LLM strategy.

  Publish it whichever way it comes out. If the LLM's strategy is worse, the finding is
  "the guardrail caught it". Add it to `control-tower.md`/`.json` and update
  `storyline.md` §5b's table.
- **If you cannot record** (no key in your session), build everything, write a small
  fixture recording clearly labelled `"fixture": true`, and make every screen, document and
  table say "example, not a recorded model answer" until the author records it. Never let
  a fixture pass as a result.

### 1B. The LLM agents at the edges

1. **The Sentinel moment.**
   - Commit a fixed, clearly fictional news article under `docs/demo/` about a strike at a
     firm two tiers above Supplier A.
   - The Disruption Sentinel drafts the alert with its evidence and the Cartographer shows
     it reaches Supplier A. A person approves, and "plan with agents" turns the alert into
     the risk warning. This is built (X2.1/X2.2): reuse it and test it end to end.
2. **"Why?" from the conversation.**
   - Add a read-only chat tool, `get_agent_conversation`, filtered by run, week, agent or
     act, over the existing decision-trace read RPC. Today no chat tool reads
     `run_decision_traces`.
   - Answers must cite the messages they rely on.
   - Register the tool with the right agents in `agentTurn.ts`, and add an eval fixture
     and a routing golden line, following the existing tools.
   - The function must reach production: contract rule R17 checks it.
3. **Escalation.** When the rule-based finance agent rejects an action that protects the
   key customer, the escalation agent drafts a short recommendation with two or three
   options for the director, as a proposal a person approves through `agent-apply`.
4. **The run brief.** The Report Builder drafts a one-page decision brief from a run's
   results and its conversation (`decisionBrief.ts`), as an approvable proposal.
5. **On screen.** In the conversation view, an LLM agent's messages are marked as such
   ("judgement" next to the agent's name, plain text, no robot icon). Each one opens its
   recorded reasoning and says "tested in the simulator before use" with the result of
   that test.

### Phase 1 rules

- Use `providers.ts` only; do not add an LLM client. The model id goes into every
  recording, and into the paper.
- The study's existing numbers must not move: the rule-based arms are byte-identical
  before and after (`--check`).
- Gates before every push: `npm run lint`, `npx vitest run` (full), `npm run
  contract:check`, `cd scsim && pytest -q`, the study's `--check`, and the chat eval
  tests. Known failures that are main's, as of 2026-12-22:
  - `audit:ui` at `src/components/MapView.tsx:781`;
  - contract R12 at `MapView.tsx:355`.

  Never weaken a gate or skip a test.
- Commit convention: `Phase D / G23 / §5.5 P-X.2: WP D6|D7 — <title>`. Push when each part
  is done. No pull request unless asked. No model identifiers in commits.

---

## Phase 2: the review gate (stop here)

When phase 1 is done, build a **review pack** and stop. The author wants to review all
the demo UI and the storyline before any video work.

Deliver `docs/demo/review-pack.md` with:

1. **Screenshots**, desktop (1440×900) and phone (iPhone 13), of every screen the demo
   will show:
   - the agents' settings;
   - the conversation with LLM and rule-based messages;
   - the Sentinel flow;
   - the "why?" answer;
   - the escalation;
   - the run brief;
   - the comparison.

   Each comes with one line on what it shows and anything you think is still unclear.
2. **The storyline as it now stands**, with a diff against the last version and the
   LLM strategist's real result, or "not recorded yet".
3. **The video plan**:
   - the chapter structure, the first 30 seconds word for word, and the "where are we"
     indicator (all from phase 3 below);
   - the shot list as a table (`build.mjs <video> table` style): Screen | Box | Voice |
     Chapter | seconds.
4. **Open decisions**, each with your recommendation. At least:
   - **Which project the video is recorded on.** Either (a) a second fictional project
     matching the study (3 products, 5 suppliers, 3 customers: K, R1, R2), generated like
     `scripts/demo_project/` (recommended: the paper, the screen and the video then share
     one set of numbers), or (b) the existing Control Unit project, which has 1 product
     and 2 customers, so the study would be re-run and every number in the storyline
     would change.
   - Whether to add an AI voice.
   - Anything else you found.

Then end your turn, saying the review pack is ready, and ask for the author's
decisions. Apply their corrections before phase 3, and add each correction that is a
general rule to `scripts/demo_video/README.md`.

---

## Phase 3: the 4-minute video

### 3.1 Who is watching

**Assume the viewer knows nothing about supply chains**: an AAMAS reviewer who studies
agents, or a manager from another field. Every term is explained the first time it
appears, in words a 15-year-old would follow:

| Term | Say it like this |
|---|---|
| Supplier | A company that sells us the parts we build our products from |
| Supply chain | The chain of companies from raw material to the customer |
| Key customer | The customer the company can least afford to disappoint |
| Fill rate | The share of orders delivered on time |
| Safety stock | Extra parts kept in reserve in case deliveries stop |
| Lost sales | Orders we could not deliver, and the money they would have brought |
| Disruption | Something that stops a supplier delivering: a strike, a flood, a fire |

Use the author's terminology table in `scripts/demo_video/README.md` everywhere it
applies. Where it gives a supply chain term, the voice explains it once, in the words
above, and then uses the term.

### 3.2 The first 30 seconds: the big picture and the use case

These 30 seconds must answer four questions for someone with no background: **what is a
supply chain, what goes wrong, what does it cost, and what will this video show?** No
software on screen until second 20.

| Time | Screen | Voice (draft; refine it, then keep it under 2.4 words per second) |
|---|---|---|
| 0:00–0:05 | Cover (`Layout: cover`, the existing credits). Question: *"What does a company do when its supply chain breaks?"* | *"What does a company do when its supply chain breaks?"* |
| 0:05–0:14 | A simple animated picture, drawn by the pipeline as a card: parts flow from five suppliers into one factory and out to three customers. One customer is marked as the key customer. | *"Every product is made from parts bought from other companies, its suppliers. When one supplier stops, the factory stops, and customers wait."* |
| 0:14–0:22 | The same picture: one supplier turns red, and the key customer's orders jump. | *"This company is about to have a bad quarter: its main supplier will stop for four months, and its most important customer will order much more."* |
| 0:22–0:30 | The use-case card: **Who:** the supply chain manager. **Problem:** warnings arrive late, money goes to the wrong parts, departments act alone. **This video:** a team of software agents that sees it coming, plans together, and tests every plan first. | *"Without help it loses a quarter of its orders. Here is how a team of software agents, some that reason and some that calculate, keeps almost every order delivered."* |

Rules for the opening:
- It stands alone: someone who watches only these 30 seconds can say what the problem is
  and what the agents do.
- The picture is the same network the rest of the video uses (the same names, K marked),
  so the viewer meets it once and recognises it later.
- Build the network picture and the use-case card as new card layouts in `lib.mjs`
  (extend the existing card code, keeping its fonts, colours and the README's cover
  rules). They are drawn by the pipeline, not filmed from a page.

### 3.3 "Where are we": the big picture stays on screen

From second 30 to the closing slide, the viewer must always see **where they are in the
story** and **what the agents are trying to do**.

- **The chapter tracker**, in the top-right corner: a slim row of the chapters, with the
  current one filled and the others outlined:

  `The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover · The result`

  Under it, during the four acts, the week: *"Week 22 of the quarter"*.
- **The goal line**, once at the start of each chapter for 3 seconds, as a small subtitle
  under the tracker: the chapter's purpose in one sentence a newcomer understands. For
  example: *"Prepare: protect the parts we cannot afford to lose, before anything
  happens."*
- **The score**, in the top-left corner from the first act on: the fill rate as it climbs,
  *"Orders delivered on time: 73.7 % → 93.0 % → 97.3 % → 98.8 % → 99.8 %"*. Only the
  current value is large; it changes at the moment the chapter's result is shown, and every
  value comes from the study JSON.
- **The agent badge**, when an agent speaks: the agent's job title and its kind, in plain
  words ("Risk manager · reasons with an LLM" or "Finance · follows fixed rules"), beside
  the message, never as a robot icon.

How to build it:
- Add `**Chapter:**` and `**Week:**` lines to the `script.md` format and parse them in
  `scriptfile.mjs`.
- Draw the tracker, goal line, score and badge in `lib.mjs` as overlays that persist
  across a shot, with the README's styling, never as a new visual language.
- A shot without a chapter (cover, opening, closing) draws none of them.
- **The overlays obey every README rule.** They never cover what a box explains, the
  caption area at the bottom stays free, and nothing overlaps a highlight rectangle or an
  arrow. Check every shot's frame. If an overlay would cover the app's own header, move
  it, or reserve the space by scaling the page, and write down which you chose.
- **The story screen in the app shows the same chapter tracker**, so the video and the
  live demo look the same. If the story screen (`/resilience-story`, `fable-prompt.md`
  WP D2) does not exist yet, build it now, with its numbers read from the study JSON
  (WP D1), before recording any shot that needs it.

### 3.4 The chapters after the opening (target 3:30, total 3:50–4:00)

| Time | Chapter | Screen | What the voice says |
|---|---|---|---|
| 0:30–0:55 | The problem | Timeline of the quarter; "without help" numbers; the falling fill line | What the usual plan loses: 73.7 % of orders delivered, €89,378 lost, and the key customer short. Explain fill rate here. |
| 0:55–1:25 | 1 Prepare | Stress-test ranking; finance funding mA and Supplier A first | The simulator finds what the company cannot afford to lose; €1,000 goes there first, not to the biggest spend. Explain safety stock. |
| 1:25–2:00 | 2 Sense | The news article; the Sentinel's alert; the risk manager's judgement (LLM badge); K's confirmed orders | An LLM agent reads the news and judges it; it is tied to Supplier A; the key customer confirms its orders 8 weeks early. |
| 2:00–2:45 | 3 Respond | The planning lead's strategy (LLM badge) and its simulator test; procurement beats the rival to Supplier B; overtime; finance says yes and no; "why?" in the chat with a cited answer | The LLM sets the strategy and the simulator tests it; the rule-based managers do the arithmetic; anyone can ask why. |
| 2:45–3:10 | 4 Recover | A smaller customer agrees to wait 3 weeks so K is served; escalation drafts options for the director | When there is not enough for everyone, the key customer comes first, and a person decides the hard calls. |
| 3:10–3:40 | The result | The stepwise comparison; the headline | Each capability's value; +€83,813 and 99.8 % of orders delivered, after every cost. The LLM strategist's real result, or "not recorded" if it was not. |
| 3:40–3:55 | The result | Two sceptic's answers; the three-layer picture | Same money, better target; no cost in a false alarm; the LLM thinks, the rules act, the simulator checks. |
| 3:55–4:00 | Closing | The closing slide (`Layout: slide`, existing credits and contact) | Thank you, and where to try it. |

### 3.5 Making it with the pipeline (Ngan's process)

- **One folder, `scripts/demo_video/control_tower/`**, holding `script.md` (every word:
  `### P01 · Title` shots with `Voice`, `Box`, `Card`, `Screen`, `Needs`, and now
  `Chapter` and `Week`) and `shots.mjs` (the actions). Then:
  - `build.mjs control_tower list` shows the shots with voice lengths at 2.4 words per
    second;
  - `record <ids|all>` records them;
  - `assemble` joins them;
  - `voice`, `table` and `thumbnail` give the voice script, the script as a table and the
    cover picture.
- **Follow every rule in `scripts/demo_video/README.md`**, including:
  - one rectangle per target, and the pale yellow box with bold names;
  - the pointer never on a highlight, and every shot starting where the last pointer
    ended;
  - explanation, then its demo, at once;
  - digits, never number words; a hyphen, never an em dash;
  - every scenario change as a visible click, and anything clicked put back in a
    `finally`;
  - the cover and closing layouts with the existing credits;
  - the recording may be longer than the voice, never shorter.

  If a rule has to change, change the README in the same commit and say why.
- **Captions.** Add an `srt` command to `build.mjs` that writes
  `out/control_tower/control_tower.srt` from `timing.csv` and the voices. Many reviewers
  watch muted.
- **The voice.** Ngan recorded earlier videos' voices in a separate tool and joined them
  in CapCut, because AI pacing sounded off. Deliver `voice_script.txt` and `timing.csv`
  for that. An AI voice is optional, only if the author chose it at the review gate. If
  so, make it a separate `build.mjs` command that never blocks `assemble`, and expect
  several rounds on its pacing.
- **Who records.** The recording needs the running app, the live database and a super
  user (`DEMO_USER`/`DEMO_PASS` as environment variables: never in a file, chat or
  commit), in the GUEST organization. A cloud session cannot reach the database, so the
  author records on their own machine.
  - Your job is to make the script and shots complete, `list` clean, and every selector
    checked against the page source.
  - Verify the cards and overlays on a local preview with screenshots.
  - Mark every shot you could not run as **UNTESTED**, as the other scripts do.
- Commit `script.md`, `shots.mjs` and the pipeline changes only. `out/` and every video
  file stay uncommitted.

### 3.6 Verify the video before handing it over

1. **The cold-viewer test.** Read the first 30 seconds' voice and look at their cards as
   if you knew nothing about supply chains. Can you answer: what is a supply chain, what
   goes wrong, what it costs, what the agents do? If not, fix the opening.
2. **The "where are we" test.** Pick any 5 random seconds after 0:30. From the frame alone,
   you must be able to tell the chapter, the week (in the acts), and the current fill
   rate.
3. **Rules.** Render `table` and check every shot against the README rules and the
   terminology table.
4. **Numbers.** Every number in a voice, box or overlay matches `control-tower.json`. Add a
   test that parses `script.md` and fails on a mismatch, so the video can never drift from
   the study.
5. **Timing.** `list` totals 3:50–4:00, and no shot's recording is shorter than its voice.
6. After the author records: watch it end to end, compare the timing per shot, and turn
   each correction into a README rule.

## Definition of done

- **Phase 1:**
  - The LLM strategist arm, the Sentinel moment, "why?", escalation and the run brief are
    built, tested and gated.
  - The study's rule-based numbers are unchanged.
  - LLM results are either recorded or visibly labelled as an example.
- **Phase 2:** the review pack was delivered and the author's decisions were applied.
- **Phase 3:**
  - `scripts/demo_video/control_tower/` is complete under the pipeline's rules.
  - The first 30 seconds explain the big picture to a newcomer.
  - The chapter tracker, goal line, score and agent badges are on every shot after 0:30.
  - `list` is clean, and `srt` writes captions.
  - The author can record and assemble the video with the pipeline's commands.
- **Throughout:** all gates are green or at the documented baseline, every part is
  committed and pushed, and `docs/demo/plan.md` ends with what was built, how it was
  verified, and what is still open.

Start with §0.
