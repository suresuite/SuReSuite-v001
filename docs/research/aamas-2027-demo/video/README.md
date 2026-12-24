# Demonstration video

The video has seven parts. `script.md` is what the presenter says; it is generated, so
edit `slides.json` (parts 1, 2, 6, 7) or `storyboard.mjs` (the use cases).

| File | What it does |
|---|---|
| `film.mjs`, `storyboard.mjs` | Film the Control Tower page, one clip per use case |
| `make_script.py` | Writes `script.md` with the times of the clips |
| `make_images.py` | The photo and the logos for the slides (`architecture.png` is Fig. 1 of the paper) |
| `make_deck.cjs`, `add_clips.py` | Build the PowerPoint: speaker notes and the clips |

Use cases 1 and 2 are replays of the run in the paper. Use case 3 is a live run in the
browser with the waiting time sped up; the clip says so on screen. The live setup covers a
shorter period than the study, so its fill rate for traditional planning is 90.6% and not 92.3%.
The recorder only moves, highlights, and hides parts of the page until their turn. It never
changes a number or a message. The clips and the PowerPoint are not in the repository.
