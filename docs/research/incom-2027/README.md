# Start here — the INCOM 2027 paper and the SuReSuite work for euroFMX

Everything from this line of work lives in three places:

| Place | What it holds |
|---|---|
| **`main`** of `suresuite/SuReSuite-v001`, once PR #454 is merged (until then, branch `claude/t4-2-t4-4-hwr-scope-mn0pid`) | The paper, the pre-registration, the experiment's code and the platform changes. |
| **Branch `incom-results`** of the same repository | Every live run's record, written by the experiment's workflow: `results/<run>/`. |
| **Private repository `suresuite/suresuite-v2`** | The euroFMX grant record (HWR Berlin): `docs/handover.md` and the person-month model in `pm-model/`. It is kept out of this repository on purpose. |

The paths below are relative to the repository root.

## 1. The IFAC INCOM 2027 paper

*Does the Architecture Matter More Than the Model?* by Phu Nguyen and Dmitry Ivanov.
Marco Forgione is acknowledged; euroFMX (GA 101299128), WP4 / T4.2 is credited.

| What | Where | State |
|---|---|---|
| Manuscript, §1–§4 | `docs/research/incom-2027/draft.md` | Written for the current design; results in [brackets] until the main run. |
| Fig. 1, the three layers | `docs/research/incom-2027/figures/fig1_architecture.pdf` | Drawn by `scripts/research/make_fig1.py`. |
| Pre-registration (the authority on the design) | `docs/research/measurement-protocol.md` §3 | Change log in §3.12, one dated row per decision. |
| Power analysis | `docs/research/incom-2027/power-analysis.md` | Generated: 100 questions × 1 repetition, at least 87% power for the large effects. |
| Paper plan and work plan | `docs/research/incom-2027/paper-plan.md` | §4 is the original design; its banner points to what changed. |
| Design summary for Prof. Ivanov's sign-off | Claude Doc, https://claude.ai/artifact/PRhV6njwKXLKnQm4gBPvV3 | Private until you share it. |
| Reproducible report | `docs/research/incom-2027/notebook/` | Opens any run, checks it and rebuilds the tables; see its README. |
| Live results | branch `incom-results`, `results/pilot-1/`, `results/pilot-2/` | Main run after the OSF registration. |

**The design as run:**
- 100 questions × 3 architectures × 2 models, one answer each: 600 answers.
- The models are GPT-5 mini and Gemini 3.5 Flash-Lite. Gemini runs on Google's free tier.
- The study detects large effects only, and says so.

## 2. The experiment's apparatus

| Part | Where |
|---|---|
| Synthetic network, question set, the 100-question subset | `scripts/research/make_testbed.py`, `make_battery.py`, `make_subset.py` → `supabase/functions/project-ai-chat/eval/fixtures/battery/seed-2027/` |
| Study settings: prices, caps, reasoning effort | `supabase/functions/project-ai-chat/eval/fixtures/battery/study.json` |
| Runner: three architectures, record and replay, cost meter, pacing, quota stop | `supabase/functions/project-ai-chat/eval/run_battery.ts`, tests in `run_battery_test.ts` |
| Scorer, statistics, analysis, power | `scripts/research/score_battery.py`, `battery_stats.py`, `analyze_battery.py`, `power_battery.py` |
| The record's checks | `scripts/research/record_tools.py` (verify, replay, spend) |
| Hand coding, after the main run | `scripts/research/hand_coding.py` |
| Live runs | `.github/workflows/incom-battery.yml`. On `main`: Actions → *INCOM 2027 experiment (live models)* → *Run workflow*. On another branch: by editing `.github/incom-battery-request`. A merge never starts a run. |
| Worked example on the Control Unit tutorial network | `scripts/research/make_demo.py` → `fixtures/battery/control-unit/` |

## 3. SuReSuite improvements that came out of this work

These are changes to the platform itself. They reach users when PR #454 is merged, which deploys the AI chat function and one migration.

| Improvement | Where | Why |
|---|---|---|
| Self-hosted model rungs (`local-small/mid/large`) for data sovereignty | `supabase/functions/project-ai-chat/providers.ts`, `docs/design/ai-agents.md` §29 | T4.2 partner's point: a partner's data never has to leave their server. |
| The pre-send checker learns word-code ids (S-BOARD) | `supabase/functions/project-ai-chat/verifier.ts`, `docs/design/ai-agents.md` §22.3 | It caught invented ids only when they contained a digit; found on the Control Unit demo. |
| The spend tool no longer cuts its ranking silently at 50 rows | `supabase/functions/project-ai-chat/tools.ts` (`get_procurement_spend`) | A supplier ranked 51st looked like one with no spend. |
| GPT-5 reasoning effort as an option | `providers.ts` (`reasoningEffort`) | The product default stays *low*. |
| Gemini 3 models get a thinking level instead of a zero budget | `providers.ts` (`geminiThinkingConfig`) | Gemini 3 rejects the old setting; Gemini 2.5 requests are unchanged. |
| Gemini 3 models get tool results in a user turn | `providers.ts` (`geminiToolResultRole`) | Found by pilot-2: Gemini 3 rejects the old role *function*, so no tool answer worked. Gemini 2.5 requests are unchanged. |
| Proposal, not built: an AI-evaluation API | `docs/research/incom-2027/notebook/README.md` | Lets an organisation measure the assistant on its own network. It needs a row in the blueprint before any code is written. |

## 4. euroFMX (HWR Berlin)

The grant record lives only in the private repository `suresuite/suresuite-v2`:
- `docs/handover.md`: person-months, contracts and the cost check, plus the standing conventions;
- `pm-model/`: the allocation workbook and its builder.

This repository holds a one-line pointer to it in `CLAUDE.md` and nothing more.

## 5. The discussion itself

- **The conversation:** the Claude Code session https://claude.ai/code/session_01PGLddS6Ni599vHuYmBVwUV.
- **Every decision, with its reason:** the commit messages (PR #454 lists them all) and the change log in `measurement-protocol.md` §3.12.

## 6. Open items

| Who | What |
|---|---|
| Phu | Merge PR #454. `main` is already red from PR #453 (one stale line reference to `MapView.tsx`); the merge neither causes nor fixes that. |
| Both | Pilot-3, after the merge: a short re-run of Gemini's tool arms with the role fix, as §3.6 requires. It starts with *Run workflow* on `main`, at a cost of cents. |
| Phu | Share the design doc with Prof. Ivanov and get his sign-off. |
| Phu | Review the question templates (§3.4) and name the second coder. |
| Both | OSF registration (Claude prepares the text), then the main run of 600 answers. |
