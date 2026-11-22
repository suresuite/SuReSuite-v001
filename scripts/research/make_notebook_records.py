#!/usr/bin/env python3
"""The records the INCOM 2027 notebook opens in cache mode, before any live run.

Two offline stand-ins, each recorded by the real runner with its mock model — a
model that answers correctly but slips one invented id into every answerable
reply, so the record has something for the scorer and the checker to find:

  control-unit   the worked example: 14 questions × 3 architectures
  study-mock     the experiment's network: 24 of its 200 questions × 3 architectures

Each folder gets raw.jsonl, cassette.jsonl (the recorded provider responses) and a
manifest with the SHA-256 of both and a plain statement of what the record is.
They are replaced, folder for folder, by the live recordings the workflow
publishes (results/<run>/ on the incom-results branch). Timestamps make the
recordings differ run to run, so there is no --check: the manifest's hashes,
the chains and the replay are what hold them.

Usage:  python3.13 scripts/research/make_notebook_records.py [--deno PATH] [--only NAME ...]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
EVAL = REPO / "supabase" / "functions" / "project-ai-chat" / "eval"
OUT = REPO / "docs" / "research" / "incom-2027" / "notebook" / "record"
RECORDS = {
    "control-unit": {"args": ["--testbed=control-unit"],
                     "what": "the Control Unit worked example, all 14 questions"},
    "study-mock": {"args": ["--limit=24"],
                   "what": "the experiment's synthetic network (seed 2027), 24 of its 200 questions"},
}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--deno", default=shutil.which("deno") or "deno")
    ap.add_argument("--only", action="append", choices=list(RECORDS),
                    help="re-record only this folder (repeatable); the others are left as they are")
    args = ap.parse_args()
    for name, spec in RECORDS.items():
        if args.only and name not in args.only:
            continue
        folder = OUT / name
        folder.mkdir(parents=True, exist_ok=True)
        for f in ("raw.jsonl", "cassette.jsonl"):
            (folder / f).unlink(missing_ok=True)
        subprocess.run([args.deno, "run", "--allow-env", "--allow-read", "--allow-write", "--allow-net",
                        "run_battery.ts", "--mock=planted", "--reps=1", *spec["args"],
                        f"--out={folder / 'raw.jsonl'}", "--cache=record", f"--cassette={folder / 'cassette.jsonl'}"],
                       cwd=EVAL, check=True, capture_output=True)
        manifest = {
            "record": name,
            "what": spec["what"],
            "model": "OFFLINE MOCK — not a language model. A stand-in that answers every question correctly and "
                     "slips one invented id into each answerable reply, until the live recording replaces it.",
            "runner": "supabase/functions/project-ai-chat/eval/run_battery.ts --mock=planted --reps=1 "
                      + " ".join(spec["args"]),
            "files": {f: hashlib.sha256((folder / f).read_bytes()).hexdigest() for f in ("raw.jsonl", "cassette.jsonl")},
        }
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        lines = sum(1 for _ in (folder / "raw.jsonl").open())
        print(f"✓ {name}: {lines} answers, {sum(1 for _ in (folder / 'cassette.jsonl').open())} recorded responses")
    return 0


if __name__ == "__main__":
    sys.exit(main())
