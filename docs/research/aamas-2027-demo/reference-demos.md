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
| At least one **real screenshot** of the running system | most (by eye) | **added (Fig. 3)** |
| An architecture diagram | most (by eye) | yes (Fig. 2) |
| A section headed *Demonstration* or *Use case* | 7 | yes |
| A table | 5 | yes (Table 1) |
| Figures per paper | 0–4, median 2 | 3 + 1 table |
| Words on pages 1–2 | 1 060–1 830, median ≈ 1 400 | ≈ 1 350 |

## The three lessons applied

1. **Show the running system, not only a diagram.** The strongest papers (KiMO WTIF5096,
   ArgLLM-App NWEK7590, LightAutoDS-Tab QBKY1209, LexiCoord PPHI2901, SimRetail SMUK4801)
   each carry an unedited screen. Ours had none. Fig. 3 is the resilience page in week 30,
   rendered from the committed study files (`/control-tower?case=prepare-react`, 1000 px
   window, 3× scale): procurement asks the stopped supplier, then Supplier B, books against
   the rival's bid, and finance approves — messages 7–13 of the recorded trace. To
   regenerate it: run the app, open that URL at a 1000 px viewport, and crop the
   *Week 30* header, the agent cards and messages 7–13.
2. **Evaluation is a supporting act.** Most accepted demos have little or none; ours is a
   strength but must not crowd the demo. Text that repeated Table 1's numbers was cut to
   make room for the screenshot; the table keeps them.
3. **Position against the nearest demo.** Mohammad & Chen (VKYZ9649, NEC) demonstrate
   negotiation agents for procurement; the Maritime Shipping Competition (YCVT1762) and
   SimRetail (SMUK4801) are the other supply-chain-adjacent demos. The introduction now
   cites VKYZ9649 beside SCML: they negotiate one function, SuReSuite coordinates the
   departments of one firm through a whole disruption.

## Considered and not done

- **A conclusion section.** 13 of 23 have one; on our page budget it would cost the
  limits sentence or the screenshot, and the abstract already states the result.
- **A screenshot as Fig. 1.** Several papers open with one (CraftUtopia PUIJ7087, HAMMR
  BHTF7700). The storm chart stays as the teaser because it carries the result *and* the
  four acts; the screenshot proves the page is real one page later.
