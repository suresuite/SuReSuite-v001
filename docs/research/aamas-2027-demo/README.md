# AAMAS 2027 demonstration paper (draft)

> AUTHORED. The draft of the AAMAS 2027 demonstration paper, *SuReSuite: A Multi-Agent
> Platform for Supply Chain Resilience* (the P-X.2 agent team). Due 27 December 2026 (AoE) on OpenReview, with a video of at
> most 5 minutes whose link goes on page 1. The storyline it follows is
> `docs/demo/storyline.md`.

| File | What it is |
|---|---|
| `main.tex`, `refs.bib` | The paper. Pages 1–2 the system, page 3 references, page 4 the demonstration setup (what we need, then how we run it), as the call asks. |
| `figures/ss-style.tex` | The house figure style, copied verbatim from our INCOM 2027 paper so the two papers read as one body of work; additions sit below a marked line. |
| `figures/screen-overview.png` | No longer in the paper (the teaser was replaced by Table 1, the three use cases); kept for the video and poster. |
| `figures/fig-architecture.tex` | Fig. 1, the platform, in TikZ. It holds no data. |
| `figures/fig-storm.tex` | The storm chart, no longer in the paper (the use cases replaced it); kept for the A0 poster. |
| `make_figures.py` | Writes `numbers.tex` (used by the paper), `table-ladder.tex` and `figures/storm.dat` from the published study (`docs/research/control-tower.json` and its decision trace). **No number in the paper or its figures is typed by hand.** |
| `numbers.tex`, `table-ladder.tex`, `figures/storm.dat` | Generated. Re-run the script; do not edit. |
| `reference-demos.md` | What 23 accepted AAMAS 2026 demos do, and what this paper took from them. |
| `vocabulary.md` | The authors' vocabulary, from their own papers; every text for this paper uses it. |
| `aamas.cls`, `by.pdf`, `by.eps`, `ACM-Reference-Format.bst` | The official AAMAS 2027 kit, unmodified. |
| `aamas2027-demo-draft.pdf` | The compiled draft, for reading. |

Build:

```bash
python3 docs/research/aamas-2027-demo/make_figures.py
cd docs/research/aamas-2027-demo && latexmk main.tex
```

## Before submission

Dates (AoE): submission **27 Dec 2026**, notification 27 Jan 2027, camera-ready
11 Feb 2027, demonstrations 5–7 May 2027. One author must attend in person.

- **Template.** Built on the official AAMAS 2027 kit (`aamas.cls` v2.19, `by.pdf`/`by.eps`,
  `ACM-Reference-Format.bst`), committed here unmodified. The preamble matches the
  kit's `AAMAS_2027_sample.tex` exactly except the track (`Demonstration Track`) and
  the OpenReview ID. Do not edit the kit files; the call forbids layout changes.
- **OpenReview ID.** `\acmSubmissionID` is a placeholder until the paper is registered.
- **Video link.** `\videourl` in `main.tex` is a placeholder. `\demourl` is the live
  platform, https://www.suresuite.de/control-tower; check it loads before submitting.
  The video (at most 5 minutes) should show: the concept and its users, the main
  features, the agent-based methods, and the system in action.
- **Names.** Demo papers are not double-blind; names and affiliations stay.
- **Co-author.** Prof. Ivanov is listed pending his agreement.
- **Supervisor endorsement.** `supervisor-note.tex` is a DRAFT in Prof. Ivanov's voice
  for him to edit and sign; its [brackets] are facts only he can confirm. It is appended
  after page 4 for a student project; remove the `\input` line in `main.tex` otherwise.
- **Page 4, Demonstration Setup.** What we need first (a large screen and internet,
  both essential; a power outlet optional; no table, no poster), then the ten-minute,
  three-step plan the visitor drives. **Figure 3 is a placeholder**: replace it with a
  real screenshot of Project Intelligence answering a question about the agents' run
  (`figures/screen-intelligence.png`). Rehearse the two questions on page 4 against the
  live project before Hanoi.
- **INCOM citation.** `nguyen2027incom` is cited as a manuscript; update it once
  it has a venue status.

## How the figures were designed

Fig. 2 (and the poster's storm chart) use the INCOM paper's visual language, with the same meaning for each
mark: **grey card = an AI model, white card with an ink border = deterministic code,
black card = a person, blue = the check every proposal must pass, red = a refusal or
a disruption**, light bands for layers, uppercase small-caps headers, blue badges.

- **Fig. 1, the teaser** is the system itself: the resilience page's three use cases,
  each with its question, the agents' steps, and the agents against the usual plan.
  It is a screenshot, not a drawing, so a reviewer sees the running demo before reading
  a word. To regenerate: run the app (`npx vite`), open `/control-tower` in a
  1180 px-wide window at 3x scale, and crop the three use-case cards. The page reads
  only the committed study files, so it needs no database.
- **Table 1** compares the usual plan with the agents in words, one row per use case
  plus one for judgement calls (where the LLM advisors sit). The demo track judges the
  demonstration, so the paper keeps numbers to the few a visitor needs; the full ladder
  stays in `table-ladder.tex` and the study.
- **Fig. 2, the platform** is SuReSuite itself: the user (e.g., supply chain planner,
  manager) and the LLM assistant above the platform, and inside it three bands: LLM
  advisors (grey) with the blue simulation check; the agent team, where a purple AI
  badge marks the two agents (risk sensor, planning lead) that consult an LLM in the
  agentic AI option; and the simulation engine and platform governance (suppliers,
  focal plant, customers; physical, information and financial flows; sourcing,
  production, inventory control, and demand management and forecast policies;
  role-based access for user, data owner, modeller). A weekly planning cycle joins the
  team and the engine: state and disruption signals up, orders and plans down. The
  platform UI (`src/lib/sim/towerAgents.ts`) still names the agents Risk, Sales and
  Finance.
- The line palette (blue `#2563EB`, greys `#6B6B6B` and `#A3A3A3`, red `#DC2626`)
  was checked with the dataviz palette validator for colour-vision separation and
  contrast. The light grey sits below 3:1 contrast, so it carries a direct label.
