#!/usr/bin/env python3
"""Build the INCOM 2027 report notebook from its source.

The notebook is written as a plain Python file in "percent" cell format
(docs/research/incom-2027/notebook/incom2027_report.py) — reviewable as text,
diffable, and the one source. This builds the .ipynb beside it, without outputs,
so the committed notebook is exactly what the source produces.

  `# %%`               starts a code cell
  `# %% [markdown]`    starts a markdown cell; its lines drop their leading "# "

Usage:
  python3.13 scripts/research/build_notebook.py           # write the .ipynb
  python3.13 scripts/research/build_notebook.py --check   # exit 1 if it drifted
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SOURCE = REPO / "docs" / "research" / "incom-2027" / "notebook" / "incom2027_report.py"
TARGET = SOURCE.with_suffix(".ipynb")


def cells(source: str) -> list[dict]:
    out, kind, buf = [], None, []

    def flush():
        text = "\n".join(buf).strip("\n")
        if kind and text:
            lines = text.split("\n")
            if kind == "markdown":
                lines = [l[2:] if l.startswith("# ") else l.lstrip("#") for l in lines]
            body = [l + "\n" for l in lines[:-1]] + [lines[-1]]
            cell = {"cell_type": kind, "metadata": {}, "source": body}
            if kind == "code":
                cell.update(execution_count=None, outputs=[])
            out.append(cell)

    for line in source.split("\n"):
        if line.startswith("# %%"):
            flush()
            kind, buf = ("markdown" if "[markdown]" in line else "code"), []
        else:
            buf.append(line)
    flush()
    return out


def build() -> str:
    nb = {
        "cells": cells(SOURCE.read_text()),
        "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
                     "language_info": {"name": "python"}},
        "nbformat": 4,
        "nbformat_minor": 5,
    }
    for i, c in enumerate(nb["cells"]):
        c["id"] = f"cell-{i:02d}"
    return json.dumps(nb, indent=1, ensure_ascii=False) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    text = build()
    if args.check:
        if not TARGET.exists() or TARGET.read_text() != text:
            print(f"✗ {TARGET.name} drifted from its source — run build_notebook.py and commit")
            return 1
        print(f"✓ {TARGET.name} matches its source")
        return 0
    TARGET.write_text(text)
    print(f"✓ wrote {TARGET.relative_to(REPO)} ({len(json.loads(text)['cells'])} cells)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
