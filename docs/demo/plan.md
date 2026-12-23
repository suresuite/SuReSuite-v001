# The demo build: plan

> AUTHORED. The working plan for the AAMAS 2027 demonstration build (G23, P-X.2, WP D1–D5).
> The story is `docs/demo/storyline.md`; every number is the study's
> (`docs/research/control-tower.md`). This page says what is built, in what order, what was
> decided and why, and what is still open. It is updated at the end of every work package.

## 1. What is being built

A story screen inside the product, a 4-minute video recorded from it, and the paper's
figures and claims, all reading one data file the study writes.

```
scsim/scripts/study_control_tower.py
   ├─ docs/research/control-tower.md          (the page, as before)
   ├─ docs/research/control-tower.json        (every table as data)
   ├─ docs/research/control-tower-trace.json  (one run's conversation, weeks that matter)
   └─ docs/research/control-tower-replay.json (the demo project run through the platform's mapper)
            │
            ▼
src/lib/sim/demoStory.ts  ── typed loader ──┬─ src/pages/DemoStory.tsx  (the story screen)
                                            ├─ scripts/demo/record-demo.mjs  (video, stills, captions)
                                            └─ scripts/demo/paper-figures.mjs (SVG figures)
docs/demo/storyline.md, docs/demo/claims.md, docs/demo/video-script.md
   └─ each number checked against the JSON by a test
```

## 2. The screens

One route, five sections top to bottom (storyline §8):

1. **The threat.** The company as a small picture (five suppliers, one plant, three
   customers, K marked), the quarter's timeline (weeks 15–50), and "Without help": three
   numbers and the weekly line of orders filled.
2. **The four acts and the rule.** One card each: when, one sentence, the number it bought,
   two or three of the agents' own messages from the recorded run, and a button that opens
   the full conversation for that act (`ConversationView`, opened on that act). A play
   control walks the weeks.
3. **The result.** The ladder as horizontal bars with 95 % intervals, and the headline.
4. **The sceptic's questions.** Same money, different target; the false alarm; why trust it.
5. **How it works, and run it yourself.** Collapsed: the roster, the link to the real
   settings, and "Replay this quarter".

A footer on every view: engine version, seed, replications, and what the study cannot show.

## 3. Decisions, with reasons

| # | Decision | Why |
|---|---|---|
| 1 | The work sits on top of `claude/elegant-mccarthy-0x21ax` (pull request 463), fast-forwarded into this branch. | The storyline, the study, the agents and the demo UI exist only there; `main` has none of them. |
| 2 | The route is **`/resilience-story`** (first built as `/demo/control-tower`, which now redirects), not `/demo`. | `/demo` is taken: it is the public entry that starts the read-only guest session (`src/pages/DemoEntry.tsx`). Replacing it would break the guest demo. |
| 3 | The story screen is **public** (no sign-in) and reads only the committed study files. | A reviewer or a conference visitor must be able to open it; it shows no project data. "Replay" needs a signed-in user and says so. |
| 4 | The recorded conversation is **one replication, the one closest to the average** of the 12, chosen by a fixed rule in the study script. | The storyline's numbers are means; a conversation is one run. The screen says which run it is. |
| 5 | The weekly lines are **means over the 12 replications**; the key customer's weekly service is recorded by a read-only observer in the study script. | No engine change: nothing under `scsim/scsim/` moves, so no engine version, wheel, release report or digest moves (`engine-ledger`). |
| 6 | "Replay" **cannot reproduce the study's numbers exactly, and the screen says why.** | Measured in WP D3: a platform project differs from the study in exactly four ways. It holds no rival buyer (the mapper refuses it as an assumption about the outside world), the platform measures 52 weeks where the study measures 65, it notices a disruption the week it starts where the study waits one week, and a 100 % scenario event is read as a delay, so the replay's outage is 99.9 %. With those four applied to the study the two agree replication by replication, for all seven arms (`sim-worker/tests/test_control_tower_project.py`). What a replay shows is published as `docs/research/control-tower-replay.json`; one consequence is that testing plans first changes nothing in a replay. |
| 7 | The demo project is a **new folder**, `scripts/control_tower_project/`, built like `scripts/demo_project/` (a Python builder writes `dataset.json` and the CSVs; a test holds them equal). | The existing example projects are other networks; extending one would change the fixtures of a dozen tests. |
| 8 | Project creation and the CSV landing call are **extracted** from `DataManager.tsx` and `UploadWizard.tsx` into small modules that those pages then use. | Replay needs both and the brief forbids a second path. |
| 9 | Video files are written to `demo-video/` (gitignored); the script, recorder, captions and stills are committed. | Brief §WP D4. |
| 10 | Paper figures are SVG, written by a Node script from the same JSON, with `--check`. | No new dependency; the same loader values as the screen. |

## 4. Work packages

| WP | What | Verified by |
|---|---|---|
| D1 | The study writes JSON, one trace and the weekly series; the loader; the storyline check | study `--check`; `demoStory.test.ts`; `storylineNumbers.test.ts` |
| D2 | The story screen | screenshots at 1440×900 and iPhone 13; `demoStoryPage.test.tsx`; `audit:ui`; bundle audit |
| D3 | The demo project, the mapping test, "Replay this quarter" | `test_control_tower_project.py`; `demoReplay.test.ts` |
| D4 | The video script, the recorder, captions, stills | the recorder's own timing check; word counts |
| D5 | The paper's figures and the claims page | `paper-figures.mjs --check`; `demoClaims.test.ts` |

## 5. The video script

In `docs/demo/video-script.md` (WP D4): ten beats, 3:50–4:00, voice-over written in full with
a word count per beat (about 150 words a minute).

## 6. Open questions

1. **The route name** (decision 2). If `/demo` should become the story and the guest entry
   move, that is a one-line change in `src/App.tsx` plus the guest session's links.
2. **The voice.** The script and captions are written; nobody has recorded the voice-over.
   The recorder produces a silent video with captions.
3. **The live database.** This session cannot reach it, so "Replay" is tested against
   stubs and through the platform's Python pipeline, not against production. The demo
   project must be loaded once by a signed-in user (one click) before the conference.

## 7. Status

Written 2026-12-22, after WP D5. All five work packages are committed and pushed on
`claude/gracious-einstein-t50tui` and listed in `docs/design/multi-agent-coordination.md` §11.

### What was built

| WP | What exists now |
|---|---|
| D1 | `scsim/scripts/study_control_tower.py` writes `docs/research/control-tower.json`, one recorded run (`control-tower-trace.json`, run 4 of 12) and the weekly series, with `--check`. `src/lib/sim/demoStory.ts` is the only reader. |
| D2 | The story screen (then `/demo/control-tower`, now `/resilience-story`): the threat, the four steps and the rule with play controls, the result ladder, the sceptic's questions, set-up last. No number is typed into the page. |
| D3 | `scripts/control_tower_project/` (the study's network as seven CSV files, policies and a scenario), "Replay this quarter" on the screen (creates the project, loads it through `ingest-file`, runs the lab's seven plans through `create_simulation_run`), and `docs/research/control-tower-replay.json`: what a replay gives. |
| D4 | `docs/demo/video-script.md` (ten beats, 4:00, 542 words), `scripts/demo/record-demo.mjs` (`npm run demo:record`), `docs/demo/video-captions.srt` (60 cues), `docs/demo/stills/beat-01…10.png`. The video goes to `demo-video/` (not in git); `docs/demo/README.md` says how. |
| D5 | `scripts/demo/paper-figures.mjs` (three SVG figures in `docs/demo/figures/`, `--check`, `--pdf`), `docs/demo/claims.md` (116 rows: every number the video and the paper state, with its path), `scripts/demo/claims.mjs`. |

### What was verified, and how

- **Numbers.** `storylineNumbers.test.ts` holds the storyline to the study's JSON; `demoClaims.test.ts`
  resolves each of the 116 claims against its path, checks that each video sentence is in the script word
  for word, and that no number in the voice-over lacks a row. It was mutation-checked: moving one value by
  one, editing a sentence, and a selector that matches nothing each fail it.
- **Five numbers by hand**, from the JSON's raw fields with a calculator rather than through the loader:
  334,070 − 250,257 = 83,813 (the headline); 83,813 / 250,257 = 33.5 %, shown as "+33 %"; 99.8 − 73.7 = 26.1
  points, shown as 26; 89,378 − 795 = 88,583, the study's own lost-sales difference; 97.3 − 94.1 = 3.2
  points for the same €1,000. All five agree with the screen, the script and the figures.
- **The two-minute test.** Read from the screen alone: (1) a manufacturer with three products, five
  suppliers and three customers faces a quarter in which Supplier A stops for 16 weeks, a rival takes the
  backup's spare capacity and customer K orders 80 % more; (2) with its usual plan it fills 73.7 % of
  orders, loses €89,378 and serves K 72.3 %; (3) with agents it prepares where the stress test points,
  hears both warnings eight weeks early, bids for the backup, adds overtime and moves smaller customers'
  orders, and tests each weekly plan first; (4) it then fills 99.8 %, K gets 99.9 %, and net revenue is
  €83,813 higher; (5) it is not more money: the same €1,000 aimed by the stress test fills 97.3 % against
  94.1 %, and a false alarm costs nothing. That is storyline §1 and §5.
- **The screen.** Screenshots of every section at 1440×900 and on an iPhone 13 were read after D2 and D3;
  no horizontal overflow. While recording, the conversation's stage tabs were found clipped at desktop
  width and fixed (`AgentConversation.tsx`), and the rule's dialog now carries the story's own title.
- **The video.** Recorded twice by the one command. The second take is 240.0 s against a 240 s script,
  the worst beat started 0.01 s off its timecode, and the only request refused was the app's own call to
  its database host. Twenty frames across the first take and twelve across the second were read with the
  captions burned in; after the first, six actions were moved so the screen changes on the sentence that
  names it. Each beat's voice fits at 120–146 words a minute.
- **Replay.** `sim-worker/tests/test_control_tower_project.py` (15 tests) shows the platform's mapping of
  the demo project gives the study's scenario once the four declared differences are applied, replication
  by replication. The upload files pass the real validators; the browser path is tested with the database
  stubbed.
- **Gates at the last push:** `npx vitest run` 2,925 of 2,925 in 247 files;
  `cd scsim && pytest -q` 665 passed; `sim-worker` tests 215 passed (at WP D3; no Python changed since);
  study `--check`, `build_dataset.py --check`, `replay.py --check`, `script.mjs --check`,
  `paper-figures.mjs --check` and `claims.mjs --check` pass; typecheck holds its baseline of 15 with nothing
  new; `check:docs`, the notebook check and the bundle audit pass. Three failures remain and all three were
  on `main` before this work: `audit:ui` at `src/components/MapView.tsx:781`, `contract:check` R12 at
  `MapView.tsx:355`, and eslint's standing 410 problems (none in a file this work added or changed).

### What is open

1. **The voice-over is not recorded.** The video is silent, with captions. Script and timing are ready.
2. **Replay has not been run against the live database**: no cloud session can reach it. Its parts are
   tested (above); the first real run should be watched by someone signed in.
3. **A replay does not equal the study, by design of the platform, and the screen says so**: no rival
   buyer, 52 measured weeks, the disruption noticed in the week it starts, a 100 % outage read as a delay.
   In a replay "test before acting" changes nothing (the last two plans are identical).
4. **Two facts differ from the brief's draft table.** In the recorded run customer R1 waits four weeks,
   not three; and finance's "no" is in Prepare (safety stock for mC), not in Respond. The script follows
   the record.
5. **The route** was `/demo/control-tower`; since §8 it is `/resilience-story`, and the old address redirects.
6. **Stills are not byte-compared in CI** (fonts and antialiasing differ between machines); the script,
   the captions, the figures and the claims are.
7. **This branch is stacked on the branch of pull request 463**; no pull request was opened for it.

---

## 8. The second brief: the LLM agents, the review gate, then the video

Written 2026-12-22, before building. The brief is `docs/demo/fable-prompt-llm-and-video.md`; the storyline
gained §5b ("think slow, act fast"), a fourth sceptic's question, and the video's two rules (§8). Where that
brief and §1–§7 above differ, the brief wins. §7 stays as the record of D1–D5.

### 8.1 What changes in what is already built

| Built in D1–D5 | Now |
|---|---|
| Route `/demo/control-tower`, page `DemoStory.tsx` | `/resilience-story`, `ResilienceStory.tsx`; the old address redirects; listed in the visitor session's pages. **Done with this plan.** |
| `scripts/demo/record-demo.mjs`, `docs/demo/video-script.md`, `video-captions.srt`, `stills/` | **Superseded in phase 3** by `scripts/demo_video/control_tower/` (the existing pipeline, the media author's rules). They stay until phase 3 lands and are removed in the commit that replaces them, so the branch always has one working video path. Reused: the caption splitter (for `build.mjs srt`) and the claims test (for the pipeline's numbers test). |
| `docs/demo/claims.md` (116 rows) | Kept. The video rows are rewritten when the new `script.md` exists; the paper and replay rows stand. |
| Story screen | Gains the chapter tracker (the same one the video draws), the two kinds of agents (§5b), the two "thinking" moments, and the fourth question with the three-layer picture. |
| Study, replay, figures | Unchanged. The seven rule-based arms must stay byte-identical (`--check`). |

### 8.2 What the reading found (it shapes the design)

1. **No LLM can be called from this session**: no provider key, and the providers' hosts are outside the
   network policy. So the strategist ships with a **fixture recording** (`"fixture": true`), and every
   screen, table and document that shows it says "example, not a recorded model answer". The author
   records once with `--record-llm`.
2. **`providers.ts` runs on Deno, the study on Python.** `--record-llm` therefore calls a small Deno script
   beside the chat function that imports `providers.ts` (the precedent is `eval/run_model_eval.ts`); no
   second LLM client is written.
3. **P-X.2 has no setting for three things the brief's menu names.** "Overtime before or after push-outs"
   is fixed in code (push-outs are asked only for what overtime cannot cover; each lever can only be on or
   off). "How cautious" exists only as the rehearsal's three built-in candidates; the nearest settings are
   `safety_weeks`, `max_bid_pct`, `weekly_budget` and `alert_threshold`. "Key-customer priority" is the
   `key_customers` list; the serving weight belongs to another policy. With no engine change, the menu
   offers what exists and the brief to the LLM says so.
4. **A risk signal has no severity, no numeric probability and no range.** The risk manager's likelihood
   maps to the signal's three statuses, its duration range to one number by a stated rule (the midpoint),
   its exposed suppliers to the exposure map. Severity is shown, not used: the engine treats a signalled
   outage as total.
5. **Preparation is decided once, in week 10**, before either trigger moment. A strategy set in week 22 or
   26 cannot move it. The strategist's menu therefore holds only what can still change; Act 1 stays
   rule-based and keeps its measured value.
6. **Settings can change mid-run without an engine change**, by a hook the study script inserts into the
   compiled run's own dispatch list (tried: a no-op schedule reproduces the tower exactly).
7. **The rehearsal leaks the true end of the outage in its first visible week (31)**: the committed honesty
   test checks week 33 only. Weeks 22 and 26 are clean, so the strategist's brief is unaffected, and the
   brief's own honesty test scrambles more than the committed one does. The leak is an engine finding; it
   is written up as a known limit in the design doc and not fixed here (a fix moves frozen digests and
   needs the full engine-ledger chain).
8. **Four of the app's eight LLM agents are switched off in production**, among them the Disruption
   Sentinel, the Network Cartographer and the Report Builder. Switching one on needs a green paid live
   evaluation or an owner's override. This work tests them offline and changes no flag.
9. **Decision traces exist only for one-replication inspection runs** computed by a worker. "Why?" can
   only answer about such a run, and says so otherwise. One chat skill still tells users traces "aren't
   recorded yet"; that is stale and is corrected with the tool.
10. **"Why?" is already designed** as the explainer agent (`docs/design/ai-agents.md` §5.5), with a tool
    named `get_decision_traces`. The brief's name, `get_agent_conversation`, is used, and the design doc
    is updated in the same commit.
11. **The chat's test suite runs on Deno**, which this container does not have; it installs from npm.

### 8.3 Order, and an estimate for each step

Estimates are working time in this session; "risk" is what could make a step slip.

| # | Step | WP | Estimate | Risk |
|---|---|---|---|---|
| 1 | This plan; the route | D6 | done with this commit | none |
| 2 | **The situation brief**: what the firm knows at weeks 22 and 26, read through a hook from the run itself; the honesty test | D6 | 1.5 h | low |
| 3 | **The menu**, generated from `registry_export.py`: an allow-list of setting names, their types and ranges taken from the registry; schema validation; rejection falls back to the default and is recorded | D6 | 1 h | low |
| 4 | **Record and replay**: `--record-llm`, the Deno caller, `control-tower-llm-decisions.json` with hashes; `--check` fails on a changed brief or prompt; the fixture | D6 | 1.5 h | the Deno caller cannot be run against a provider here |
| 5 | **The arm**: the strategy applied at weeks 22 and 26, tested first on the firm's own beliefs against the rule-based default (kept when it scores worse); perfect storm and false alarm; 12 paired runs; results in `control-tower.md`/`.json`, labelled as an example while the recording is a fixture | D6 | 2 h | run time (about 25 s per rehearsed arm) |
| 6 | **On screen**: "judgement" beside an LLM agent's name in the conversation, its recorded reasoning, "tested in the simulator before use" with the result; the story screen's §5b section, tracker and fourth question | D7 | 2 h | low |
| 7 | **"Why?"**: `get_agent_conversation`, its fixtures, routing lines, cited answers | D7 | 2.5 h | the chat harness pins tool lists in six places |
| 8 | **The Sentinel moment**: the fictional article, an end-to-end offline test from article to risk warning | D7 | 1.5 h | the agents are off in production |
| 9 | **The run brief** with the conversation, through the Report Builder | D7 | 1.5 h | as 8 |
| 10 | **Escalation**: a draft with two or three options when finance refuses an action that protects the key customer | D7 | 2.5 h | needs a new proposal kind: a migration, which deploys only on merge |
| 11 | **The review pack** (`docs/demo/review-pack.md`), then stop | phase 2 | 1.5 h | screens that need the live database can only be shown from fixtures |
| 12 | The video in the pipeline | phase 3 | after the author's reply | the author records |

If time forces a cut it is taken from the end of phase 1 (10, then 9), never from 2–6: the storyline's §5b
table already says what is "shown if it lands".

### 8.4 Open questions, each with a recommendation

1. **One strategy for all twelve runs, or one per run?** A brief differs slightly between runs (stock,
   confirmed orders). *Recommended:* one recorded decision per trigger moment, made on the brief of the
   same recorded run the conversation shows (run 4), applied to all twelve. Two calls to record instead of
   twenty-four, one reasoning to show, and the paired comparison stays clean. The simulator's test still
   runs in every run.
2. **Should the strategist also set the preparation?** It would need a third moment (week 10) that the
   brief does not name. *Recommended:* no; keep Act 1 rule-based (finding 5).
3. **Which model records?** *Recommended:* the app's default; the id is written into every recording and
   into the paper by the recording itself, never typed.
4. **Fix the week-31 leak in the engine?** *Recommended:* not before the deadline; state it as a limit.
5. **Switch the Sentinel, Cartographer and Report Builder on in production for the live demo?** That is
   the owner's decision and costs a paid evaluation. *Recommended:* decide at the review gate; the video
   can be recorded on a deployment where the owner has enabled them.
6. **Which project the video is recorded on.** *Recommended:* the study's own network, which already
   exists as `scripts/control_tower_project/` and loads with "Replay this quarter" (option (a) of the
   brief). The seed scripts cannot load it as it is; the replay button can. A replay's numbers are not the
   study's (four declared differences), so a shot must not mix the two.
7. **An AI voice?** *Recommended:* no, as for the earlier videos.
8. **The older recorder** (`scripts/demo/record-demo.mjs`): *Recommended:* remove it when phase 3 lands.

### 8.5 Status at the review gate (2026-12-23)

**Built**

| Part | What | Where |
|---|---|---|
| D6 | The LLM strategist arm: brief, menu from the registry, record and replay, the simulator's test | `scsim/scripts/control_tower_llm.py`, `study_control_tower.py`, `docs/research/control-tower-llm-decisions.json` (a fixture, labelled) |
| D7.1 | The Sentinel moment, end to end, from three fictional reports | `eval/demo_sentinel_moment_test.ts`, `docs/demo/news-article.md` |
| D7.2 | "Why?": the `get_agent_conversation` chat tool, and the explain skill using it | `project-ai-chat/traceTools.ts`, `skills/explain.ts` |
| D7.3, D7.4 | The escalation and the run brief, as two Report Builder templates | `_shared/reportTemplates.ts`, `project-ai-chat/reportTools.ts` |
| D7.5 | On screen: the "reasons with an LLM" mark, the reasoning and the simulator's test; a proposal card that describes an alert or a report | `AgentConversation.tsx`, `src/lib/chat/proposalFacts.ts`, `ProposalCardView.tsx` |
| Phase 2 | The review pack, with screenshots from a local build and a harness | `docs/demo/review-pack.md`, `scripts/demo/review-shots.mjs`, `scripts/demo/review-harness/` |

**Verified, and how**

- `cd scsim && pytest -q`: 688 passed. The study's `--check` passes; the rule-based arms are byte-identical.
- The chat's offline suite (Deno): 1,721 passed, 0 failed (1,691 before D7).
- `npx vitest run`: 2,942 of 2,942 in 249 files.
- `npm run lint`: check:docs, typecheck (15 held) and notebooks pass; `audit:ui` and eslint are at their documented baselines (`MapView.tsx:781`; 410 problems, 294 errors).
- `npm run contract:check`: one failure, the documented R12 at `MapView.tsx:355`. R17 passes.
- The bundle audit is clean.
- Screens: 26 screenshots read back after the last change.

**Not verified, because it cannot be here**

- No model was called: this session has no key and cannot reach a provider.
- Nothing ran against the live database, and no edge function was deployed from this branch.
- The Sentinel, the Cartographer and the Report Builder are off in production, so their paths are tested offline only.

**Open**: the twelve decisions in `docs/demo/review-pack.md` section 4. Phase 3 (the video) has not started and waits for the author's reply.

### 8.6 Phase 3: the video (2026-12-23)

The author's reply to the review pack was "Accept recommendations": all 12 of its section 4.

**What the 12 decisions became**

| # | Decision | Done |
|---|---|---|
| 1 | Record on the study's network, through "Replay this quarter" | `shots.mjs` names the project; study numbers (the story screen) and replay numbers (the product) are never in one shot |
| 2 | No AI voice | none; `voice_script.txt` is the text to read |
| 3 | The author records the LLM answers | **open**: no model is named and nothing is recorded. Shots S2B and R1 film the screen's "Example" label and say it again in their boxes; E2 says "not recorded yet" |
| 4 | The Sentinel, the Cartographer and the Report Builder on for the recording | the author's to set on the deployment; `script.md` lists it |
| 5 | Say who raises the alert and who judges it | S2 "The Sentinel agent drafts an alert, and a person approves it", S2B "The risk manager ... judges how serious this is and how long it lasts" |
| 6 | A registered "fictional, for demonstration" source | `demo-report-1..3` (registry version 3), refused unless the deployment sets `DEMO_SOURCES_ENABLED`; the alert's title and card say fictional. **Not as asked in one respect**: it is switched per deployment, not per project, because a project has no "fictional" marker and adding one is a migration |
| 7 | The week-31 rehearsal leak | **open**, after the video; the limit stays stated |
| 8 | The escalation stays in Recover and says week 10 | V2's voice and box say week 10 |
| 9 | Reword the planning lead's cell in storyline §5b | done: the 11 settings of the menu |
| 10 | Keep the judgements beside the rule-based run | kept |
| 11 | Delete the old recorder | `scripts/demo/record-demo.mjs`, `script.mjs`, `video-script.md`, `video-captions.srt`, `stills/`, `demoVideoScript.test.ts` and the two npm scripts are gone |
| 12 | Delete the review screenshots | gone; `review-pack.md` keeps the table and the command that retakes them |

**Built**

- `scripts/demo_video/control_tower/script.md` (22 shots, 425 words of voice, 238 s planned) and `shots.mjs`.
- In the pipeline (`lib.mjs`, `build.mjs`, `scriptfile.mjs`): the story band (chapter tracker, week, score), the
  goal line, agent badges, the `network` and `rows` cards, planned lengths in `list`, a video that starts at an
  address, a video's own project, and the `srt` command. The README has the rules ("A video told in chapters"),
  including where the band goes and why.
- `docs/demo/claims.md`: 79 video rows (141 in all) against the new script; `demoClaims.test.ts` is the numbers
  test, and also holds the tracker to the product's, the score to the study's ladder, one goal per chapter, the
  badge words to the product's, digits and not number words, and 3:50 to 4:00 with no shot shorter than its voice.

**Verified, and how**

- **Recorded here, on a local production build with no database: 18 of 22 shots**, 3:12, each within 0.4 s of its
  planned length (`timing.csv`) and none shorter than its voice. Frames of every one were read back after the
  last change: band, goal line, score changes, badges, boxes, outlines.
- *Cold-viewer test of the first 30 seconds* (4 cards, no software): a supply chain is drawn and named; supplier,
  key customer and the factory are labelled; the problem is stated with its two numbers (16 weeks, 80 % more) and
  the outcome (a quarter of orders lost). Software first appears at 0:31.
- *Where-are-we test*: every shot from 0:31 to the closing slide carries the tracker and, from the first result,
  the score; the acts carry the week. Each chapter's first shot shows its goal for 3 seconds.
- *Numbers test*: `demoClaims.test.ts`, 155 checks, with two mutations that must fail.
- *Rules*: `build.mjs control_tower list` and `table` run clean (no warning: no em dash, every chapter in the
  tracker, no length under its voice).
- `npx vitest run`: 2,964 passed. Chat suite (Deno): 1,722 passed. `cd scsim && pytest -q`: 688 passed; the
  study's `--check` passes. `npm run lint` and `npm run contract:check` are at their documented baselines
  (`MapView.tsx:781`, eslint 410 problems / 294 errors, R12 at `MapView.tsx:355`).

**Not verified, because it cannot be here**

- **Shots A1, S2, R4 and V2 are UNTESTED.** They need the signed-in product, the database and, for S2 and V2, a
  language model. Their selectors were read from the page source, not tried. So is the band on a product page
  (the page is moved down by the band's height).
- The on-screen-script version of the video (`control_tower_script.mp4`) was not rendered.
- The captions (`control_tower.srt`) are timed from the planned lengths until all 22 shots exist.

**Open**

1. The author records A1, S2, R4, V2 (the steps are at the head of `script.md`), then `assemble`.
2. A model is named and `--record-llm` is run; then S2B, R1 and E2 change their words (and the `llm` rows of
   `claims.md` are checked against the recording by themselves).
3. The week-31 rehearsal leak (decision 7).
4. A per-project "fictional" marker, if the per-deployment switch is not enough (decision 6).
