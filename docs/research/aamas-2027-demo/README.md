# AAMAS 2027 demonstration paper (draft)

> AUTHORED. The draft of the AAMAS 2027 demonstration paper, *SuReSuite: A Multi-Agent
> Platform for Supply Chain Resilience* (the P-X.2 agent team). Due 27 December 2026 (AoE) on OpenReview, with a video of at
> most 5 minutes whose link goes on page 1. The storyline it follows is
> `docs/demo/storyline.md`.

| File | What it is |
|---|---|
| `main.tex`, `refs.bib` | The paper. Pages 1–2 the system, page 3 references, page 4 setup, as the call asks. |
| `figures/ss-style.tex` | The house figure style, copied verbatim from our INCOM 2027 paper so the two papers read as one body of work; additions sit below a marked line. |
| `figures/fig-storm.tex`, `figures/fig-architecture.tex` | The two figures, in TikZ/pgfplots. They hold no data. |
| `make_figures.py` | Writes `numbers.tex`, `table-ladder.tex` and `figures/storm.dat` from the published study (`docs/research/control-tower.json` and its decision trace). **No number in the paper or its figures is typed by hand.** |
| `numbers.tex`, `table-ladder.tex`, `figures/storm.dat` | Generated. Re-run the script; do not edit. |
| `latexmkrc`, `kit-standin/` | Build path and the local stand-ins for the official kit (see below). |
| `aamas2027-demo-draft.pdf` | The compiled draft, for reading. |

Build:

```bash
python3 docs/research/aamas-2027-demo/make_figures.py
cd docs/research/aamas-2027-demo && latexmk main.tex   # latexmkrc sets the search path
```

## Before submission

Dates (AoE): submission **27 Dec 2026**, notification 27 Jan 2027, camera-ready
11 Feb 2027, demonstrations 5–7 May 2027. One author must attend in person.

- **Template.** `main.tex` follows the official AAMAS 2027 template (`aamas` class,
  `sigconf`, the IFAAMAS copyright block, `\submissionType{Demonstration Track}`,
  `\balance`). The kit's own files are not in this repository: `kit-standin/` holds a
  local stand-in `aamas.cls` (acmart plus the two things it lacks) and a placeholder
  `by.png`, only so the draft compiles here. **Put the kit's `aamas.cls` and `by.png`
  next to `main.tex` before the final build**; `latexmkrc` searches this folder first,
  so they replace the stand-ins with no other change.
- **OpenReview ID.** `\acmSubmissionID` is a placeholder until the paper is registered.
- **Video and page links.** `\videourl` and `\demourl` in `main.tex` are placeholders.
  The video (at most 5 minutes) should show: the concept and its users, the main
  features, the agent-based methods, and the system in action.
- **Names.** Demo papers are not double-blind; names and affiliations stay.
- **Co-author.** Prof. Ivanov is listed pending his agreement.
- **Supervisor endorsement.** `supervisor-note.tex` is a DRAFT in Prof. Ivanov's voice
  for him to edit and sign; its [brackets] are facts only he can confirm. It is appended
  after page 4 for a student project; remove the `\input` line in `main.tex` otherwise.
- **Setup page.** Page 4 lists what we ask of the organisers; check it against what
  we can bring to Hanoi.
- **INCOM citation.** `nguyen2027incom` is cited as a manuscript; update it once
  it has a venue status.

## How the figures were designed

Both figures use the INCOM paper's visual language, with the same meaning for each
mark: **grey card = an AI model, white card with an ink border = deterministic code,
black card = a person, blue = the check every proposal must pass, red = a refusal or
a disruption**, light bands for layers, uppercase small-caps headers, blue badges.

- **Fig. 1, the teaser** answers the one question a visitor has: what happens to
  deliveries when the storm hits, with and without the agents. Blue is the SuReSuite
  agents; the two baselines are grey, and the usual plan is also dashed. Every line is
  labelled where it sits alone, so nothing depends on colour. The act strip on top
  tells the story in four words; the blue badges tie four moments on the line to the
  decisions in the side panel. The moments are read from the decision trace, and the
  script stops if a re-run moves them.
- **Fig. 2, the platform** is SuReSuite itself: the planner above it, and inside the
  platform frame three bands read top to bottom: optional LLM advisors (grey), the
  rule-based agent team (white), the simulation engine. The only path into the
  simulated supply chain is through the agent team, and the only path from an LLM to
  the team is through the blue simulator check.
- The line palette (blue `#2563EB`, greys `#6B6B6B` and `#A3A3A3`, red `#DC2626`)
  was checked with the dataviz palette validator for colour-vision separation and
  contrast. The light grey sits below 3:1 contrast, so it carries a direct label.
