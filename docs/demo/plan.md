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
| 2 | The route is **`/demo/control-tower`**, not `/demo`. | `/demo` is taken: it is the public entry that starts the read-only guest session (`src/pages/DemoEntry.tsx`). Replacing it would break the guest demo. |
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

Updated at the end of each work package; see the end of this page.
