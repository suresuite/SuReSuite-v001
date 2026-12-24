# What 23 accepted AAMAS 2026 demo papers do — and what this paper took from them

> AUTHORED. A reading of the 23 Demonstration Track papers from AAMAS 2026 (Paphos)
> that the author supplied, made to decide how `main.tex` presents SuReSuite. The PDFs
> are not committed (they are other people's papers); the IDs are their DOI suffixes
> (`10.65109/<ID>`).

## What they have in common

Counts are from the extracted text (headings, captions, links); the two marked *by eye*
are from page thumbnails.

| Feature | How many of 23 | Ours |
|---|---|---|
| 2 pages of content + references (the 2026 format; 2027 adds a setup page) | 23 | yes, plus page 4 setup |
| A video link (most often the last line of the abstract) | 19 | yes, in the abstract |
| At least one **real screenshot** of the running system | most (by eye) | **added (Fig. 1)** |
| An architecture diagram | most (by eye) | yes (Fig. 2) |
| A section headed *Demonstration* or *Use case* | 7 | yes |
| A table | 5 | yes (Table 1) |
| Figures per paper | 0–4, median 2 | 3 + 1 table |
| Words on pages 1–2 | 1 060–1 830, median ≈ 1 400 | ≈ 1 350 |

## The three lessons applied

1. **Show the running system, not only a diagram.** The strongest papers (KiMO WTIF5096,
   ArgLLM-App NWEK7590, LightAutoDS-Tab QBKY1209, LexiCoord PPHI2901, SimRetail SMUK4801)
   each carry an unedited screen. Ours had none. The teaser (Fig. 1) is now the
   resilience page's overview: the three use cases, each with the agents against the
   usual plan (regeneration steps in `README.md`).
2. **Evaluation is a supporting act.** Most accepted demos have little or none. The
   ladder table and most numbers left the paper; Table 1 now compares the usual plan
   with the agents in words, one row per use case, and the full numbers stay in the
   study.
3. **Position against the nearest demo.** Mohammad & Chen (VKYZ9649, NEC) demonstrate
   negotiation agents for procurement; the Maritime Shipping Competition (YCVT1762) and
   SimRetail (SMUK4801) are the other supply-chain-adjacent demos. The introduction now
   cites VKYZ9649 beside SCML: they negotiate one function, SuReSuite coordinates the
   departments of one firm through a whole disruption.

## The structure this paper uses, and why

The accepted papers almost all run **Introduction → System/Architecture → the
techniques → the demonstration or use case**, and their introductions are prose:
problem, gap, what is demonstrated, contributions. None opens with labelled run-ins
such as *Application domain.* — the call's list is a checklist of what to cover, not
headings. So:

1. **Introduction**: the problem with citations, the four weaknesses of traditional
   planning (late deep-tier signals, plans fixed for the cycle, departments deciding
   separately, resilience investments by spend rather than by structural position),
   the gap (a platform with a clear problem-solving path under pressure, a trusted data
   baseline and strong data governance), and three contributions, each with its purpose.
2. **Use Cases**, early: the three planning problems under pressure (supplier
   disruption, disruption signal, business as usual) and what the agents do against
   traditional planning, so the reader knows what the system solves before reading how.
3. **System Architecture**: Fig. 2 and the technology.
4. **Multi-Agent System**: roles, protocols, and acting before, during, and after a
   disruption.
5. **LLMs in the Loop**: the advisors, the assistant, and the study's LLM result.

Page 3 is references; page 4, *Demonstration Setup*, says what we need and how a
visitor drives the ten minutes. The platform URL is given there rather than in the
abstract, because the proceedings outlive a web address.

## Considered and not done

- **A conclusion section.** 13 of 23 have one; on our page budget it would cost the
  limits sentence or the screenshot, and the abstract already states the result.
- **A detailed screenshot of the agents' messages.** A week-30 message sequence was tried
  first; the author preferred the overview of the three use cases, which shows more of
  the demo in the same space.
