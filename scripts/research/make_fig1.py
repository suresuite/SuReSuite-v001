#!/usr/bin/env python3
"""Fig. 1 of the INCOM 2027 paper — the "proposer, not authority" architecture.

Three layers, one band each: the AI model proposes; software is the authority on
facts (read tools that look up and calculate, and the pre-send checker); the planner
is the authority on changes. Tags on the boxes tie the figure to Table 1: the read
tools are what A1 adds to plain chat, the checker what A2 adds to A1.

Drawn to the IFAC-PapersOnLine page: 7.0 in wide (both columns), serif type to match
the template, and readable in greyscale — colour marks only the checker, and every
box carries its words.

Usage:
  python3.13 scripts/research/make_fig1.py            # → docs/research/incom-2027/figures/
"""
from __future__ import annotations

import argparse
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "docs" / "research" / "incom-2027" / "figures" / "fig1_architecture"

INK, QUIET, EDGE, BAND = "#1f1e1c", "#55544e", "#8a8984", "#f3f3f1"
ACCENT = "#2a78d6"  # the first slot of the validated palette that Fig. 2 uses
W, H = 700, 245     # canvas in hundredths of an inch: the figure is 7.00 × 2.45 in


def draw(out_base: Path = OUT) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.patches import FancyBboxPatch

    plt.rcParams.update({"font.family": "serif",
                         "font.serif": ["Times New Roman", "Times", "Liberation Serif", "DejaVu Serif"]})
    fig = plt.figure(figsize=(W / 100, H / 100))
    ax = fig.add_axes((0, 0, 1, 1))
    ax.set_xlim(0, W)
    ax.set_ylim(0, H)
    ax.axis("off")

    def band(y0: float, y1: float, number: str, name: str, role: str) -> None:
        ax.add_patch(FancyBboxPatch((4, y0), W - 8, y1 - y0, boxstyle="round,pad=0,rounding_size=6",
                                    facecolor=BAND, edgecolor="none", zorder=0))
        mid = (y0 + y1) / 2
        ax.text(14, mid + 6, f"{number}  {name}", fontsize=8.5, fontweight="bold", color=INK, va="center")
        ax.text(14 + 12.5, mid - 7, role, fontsize=7.5, fontstyle="italic", color=QUIET, va="center")

    def box(x0: float, y0: float, x1: float, y1: float, title: str, *lines: str,
            accent: bool = False, tag: str | None = None) -> None:
        ax.add_patch(FancyBboxPatch((x0, y0), x1 - x0, y1 - y0, boxstyle="round,pad=0,rounding_size=5",
                                    facecolor="white", edgecolor=ACCENT if accent else EDGE,
                                    linewidth=1.3 if accent else 0.8, zorder=2))
        n = 1 + len(lines)
        top = (y0 + y1) / 2 + (n - 1) * 5.5
        ax.text((x0 + x1) / 2, top, title, fontsize=7.5, fontweight="bold", color=INK,
                ha="center", va="center", zorder=3)
        for i, line in enumerate(lines, 1):
            ax.text((x0 + x1) / 2, top - 11 * i, line, fontsize=7, color=INK, ha="center", va="center", zorder=3)
        if tag:
            ax.text(x1 - 5, y1 - 2.5, tag, fontsize=6.5, fontstyle="italic", color=ACCENT if accent else QUIET,
                    ha="right", va="top", zorder=3)

    def arrow(*points: tuple[float, float]) -> None:
        xs, ys = zip(*points)
        ax.plot(xs[:-1], ys[:-1], color=QUIET, linewidth=0.8, solid_capstyle="butt", zorder=1)
        ax.annotate("", xy=points[-1], xytext=points[-2], zorder=1,
                    arrowprops=dict(arrowstyle="-|>,head_length=0.35,head_width=0.18", color=QUIET,
                                    linewidth=0.8, shrinkA=0, shrinkB=0))

    def label(x: float, y: float, text: str, ha: str = "left") -> None:
        ax.text(x, y, text, fontsize=6.5, fontstyle="italic", color=QUIET, ha=ha, va="center", zorder=3)

    band(165, 240, "1", "AI model", "proposes")
    band(85, 160, "2", "Software", "authority on facts")
    band(5, 80, "3", "Planner", "authority on changes")

    box(180, 182, 340, 223, "Draft the answer", "interprets, chooses tools, drafts")
    box(540, 182, 690, 223, "Propose a change", "to data or plans; never applies it")
    box(210, 102, 340, 143, "Read tools", "look up and calculate", tag="A1, A2")
    box(380, 99, 530, 146, "Pre-send checker", "every id and number backed?",
        "else one retry, then a refusal", accent=True, tag="A2")
    box(180, 18, 690, 60, "Reads the answer; approves or rejects each proposed change",
        "an approved change is recomputed before it is applied")

    arrow((195, 60), (195, 182))                 # the question, up to the model
    label(190, 122, "question", ha="right")
    arrow((250, 182), (250, 143))                # tool calls
    label(246, 163, "calls", ha="right")
    arrow((300, 143), (300, 182))                # results
    label(304, 163, "results")
    arrow((340, 205), (455, 205), (455, 146))    # the draft, to the checker
    label(397, 211, "draft", ha="center")
    arrow((455, 99), (455, 60))                  # what reaches the planner
    label(461, 70, "answer, or an honest refusal")
    arrow((615, 182), (615, 60))                 # a proposed change
    label(621, 122, "proposal")

    out_base.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_base.with_suffix(".pdf"))
    fig.savefig(out_base.with_suffix(".png"), dpi=300)
    plt.close(fig)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", type=Path, default=OUT, help="output path without extension")
    args = ap.parse_args()
    draw(args.out)
    print(f"✓ {args.out.with_suffix('.pdf')} and .png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
