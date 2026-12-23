# AAMAS 2027 demonstration paper (draft)

> AUTHORED. The draft of the AAMAS 2027 demonstration paper on the SC Resilience
> Control Tower (P-X.2). Due 27 December 2026 (AoE) on OpenReview, with a video of at
> most 5 minutes whose link goes on page 1. The storyline it follows is
> `docs/demo/storyline.md`.

| File | What it is |
|---|---|
| `main.tex`, `refs.bib` | The paper. Pages 1–2 the system, page 3 references, page 4 setup, as the call asks. |
| `make_figures.py` | Writes both figures, `numbers.tex` and `table-ladder.tex` from the published study (`docs/research/control-tower.json` and its decision trace). **No number in the paper is typed by hand.** |
| `numbers.tex`, `table-ladder.tex`, `figures/` | Generated. Re-run the script; do not edit. |
| `aamas2027-demo-draft.pdf` | The compiled draft, for reading. |

Build:

```bash
python3 docs/research/aamas-2027-demo/make_figures.py
cd docs/research/aamas-2027-demo && latexmk -pdf main.tex
```

## Before submission

- **Template.** The draft uses the stock `acmart` class (`sigconf`). Swap in the official
  AAMAS 2027 kit and change nothing else; the call forbids layout changes.
- **Video and page links.** `\videourl` and `\demourl` in `main.tex` are placeholders.
- **Anonymity.** The call says AAMAS reviewing is double-blind; confirm whether the
  demo track is too. If so, use the class's anonymous option and an unlisted video
  with no names.
- **Co-author.** Prof. Ivanov is listed pending his agreement.
- **Supervisor note.** Only if submitted as a student paper: one page, appended, not counted.
- **INCOM citation.** `nguyen2027incom` is cited as a manuscript; update it once
  it has a venue status.

## How the figures were designed

- **Fig. 1, the teaser** answers the one question a visitor has: what happens to
  deliveries when the storm hits, with and without the agents. One accent colour (teal)
  for the Control Tower and greys for the two baselines; the usual plan is also dashed,
  and every line is labelled where it sits alone, so nothing depends on colour. The act
  strip on top tells the story in four words; the numbered circles tie four moments on
  the line to the decisions in the side panel. The moments are read from the decision
  trace, and the script stops if a re-run moves them.
- **Fig. 2, the architecture** has three layers read top to bottom: think slow (violet,
  LLM), act fast (teal, rules), the world (grey). The only paths into the world go
  through the rule-based team, and the only path from an LLM to the team goes through
  the simulator gate: that is the argument of the paper, drawn.
- The palette (teal `#0c6f75`, violet `#6a4ce2`, grey `#8f8f8f`) was checked with
  the dataviz palette validator for colour-vision separation and contrast; the figures
  use Libertinus Sans, the companion of the paper's Libertine.
