# AAMAS 2027 demonstration paper (draft)

> AUTHORED. The draft of the AAMAS 2027 demonstration paper, *SuReSuite: A Supply Chain
> Resilience Co-simulation Suite with Planning Agents and Controlled LLMs* (the P-X.2 agent team). Due 27 December 2026 (AoE) on OpenReview, with a video of at
> most 5 minutes whose link goes on page 1. The storyline it follows is
> `docs/demo/storyline.md`.

| File | What it is |
|---|---|
| `main.tex`, `refs.bib` | The paper. Pages 1–2 the system, page 3 references, page 4 the demonstration setup (what we need, then how we run it), as the call asks. |
| `figures/ss-style.tex` | The house figure style, copied verbatim from our INCOM 2027 paper so the two papers read as one body of work; additions sit below a marked line. |
| `figures/screen-overview.png` | No longer in the paper (the teaser was replaced by Table 1, the three use cases); kept for the video and poster. |
| `figures/fig-architecture.tex` | Fig. 1, the platform, in TikZ. It holds no data. |
| `figures/fig-storm.tex` | The storm chart, no longer in the paper (the use cases replaced it); shows the study's first network and is out of date: redraw it before any use. |
| `make_figures.py` | Writes `numbers.tex` (the record behind the wording of the paper, which prints no result figures) and `table-ladder.tex` from the files the Control Tower page reads: `docs/research/control-tower.json`, its decision trace, and `planning-systems-demo.json` (the value of a disruption signal). **No number in the paper or its figures is typed by hand.** |
| `numbers.tex`, `table-ladder.tex` | Generated. Re-run the script when the study changes, then read the text again: the wording depends on the results. |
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
- **Video link.** `\videolink` in `main.tex` is empty; the abstract prints the link once it is set. `\demourl` is the live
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

Fig. 1 uses the INCOM paper's visual language, with the same meaning for each
mark: **grey card = an AI model, white card with an ink border = deterministic code,
black card = a person, blue = the check every proposal must pass, red = a refusal or
a disruption**, light bands for layers, uppercase small-caps headers, blue badges.

- **Table 1** describes the three use cases: the planning problem, what the agents do,
  traditional planning, and the result. Every step of the study stays in
  `table-ladder.tex`.
- **Fig. 1, the platform** shows the four components of the System Architecture section, under
  the same names: data and governance; simulation engine (with the digital shadow);
  multi-agent system (seven planning agents); LLM advisors (with the simulation check).
  The multi-agent system is the core: its band alone has an amber tint and outline.
  The user and the LLM assistant stand above the platform. Blue marks a test in the
  digital shadow; a purple AI badge marks the two agents (risk sensor, planning lead) that
  consult an LLM advisor. The risk advisor's estimate goes to the risk sensor directly;
  only the planning advisor's proposal passes the simulation check.
- **Numbers.** The paper prints no result figures (author's decision). "Significantly" is used
  only where `control-tower.json` marks the paired difference `significant`.
- The line palette (blue `#2563EB`, greys `#6B6B6B` and `#A3A3A3`, red `#DC2626`)
  was checked with the dataviz palette validator for colour-vision separation and
  contrast. The light grey sits below 3:1 contrast, so it carries a direct label.
