#!/usr/bin/env python3
"""The INCOM 2027 record — verify it, replay-check it, and count what it spent.

The runner (run_battery.ts) writes every raw record and every recorded provider
response as a CHAINED JSON line: each line carries `prev_sha256`, the SHA-256 of
the line before it (64 zeros for the first). A line edited, dropped, inserted or
reordered after the fact breaks the chain at that point. The run manifest lists
the SHA-256 of every published file, and is itself published from a GitHub
Actions run, which timestamps it. This script checks all of it.

  verify   the chain of each chained file, and every file hash a manifest lists
  replay   compare a live record with its replay from the cassette: the same
           questions, replies, tool calls, checker outcomes, tokens and provider
           evidence — so the delivered answers are shown to follow from the
           code and the recorded model outputs alone
  spend    what earlier runs spent, per provider, for the runner's --spent-usd

Usage:
  python3.13 scripts/research/record_tools.py verify results/main-1
  python3.13 scripts/research/record_tools.py replay --live raw.jsonl --replay replay.jsonl --out replay_check.json
  python3.13 scripts/research/record_tools.py spend --results results --exclude main-1
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

GENESIS = "0" * 64
CHAINED = ("raw.jsonl", "cassette.jsonl")
# What a replay must reproduce. Not compared: timing, run ids, chain links, and
# the runner's own retry after a network failure, which a replay never meets.
REPLAYED_FIELDS = ("reply", "tool_calls", "tool_result_ids", "verifier", "usage", "provider_responses", "error")


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _lines(path: Path) -> list[str]:
    return [l for l in path.read_text(encoding="utf-8").split("\n") if l.strip()]


def verify_chain(path: Path) -> dict:
    """The chain of one file: how many lines, the head hash, and any broken link."""
    prev, problems = GENESIS, []
    lines = _lines(path)
    for i, line in enumerate(lines, 1):
        got = json.loads(line).get("prev_sha256")
        if got is None:
            problems.append(f"line {i}: no prev_sha256 — this file is not a chained record")
            break
        if got != prev:
            problems.append(f"line {i}: the chain is broken here — prev_sha256 does not match line {i - 1}")
        prev = sha256_text(line)
    return {"file": path.name, "lines": len(lines), "head_sha256": prev, "problems": problems}


def verify_manifest(folder: Path) -> list[str]:
    """Every file the manifest lists, against the hash it lists."""
    manifest = folder / "manifest.json"
    if not manifest.exists():
        return []
    files = json.loads(manifest.read_text()).get("files", {})
    problems = []
    for name, digest in files.items():
        path = folder / name
        if not path.exists():
            problems.append(f"{name}: listed in the manifest, missing from the folder")
        elif sha256_file(path) != digest:
            problems.append(f"{name}: changed since the manifest was written")
    return problems


def verify(paths: list[Path]) -> dict:
    chains, problems = [], []
    for p in paths:
        if p.is_dir():
            for name in CHAINED:
                if (p / name).exists():
                    chains.append(verify_chain(p / name))
            problems += verify_manifest(p)
        else:
            chains.append(verify_chain(p))
    problems += [f"{c['file']}: {x}" for c in chains for x in c["problems"]]
    return {"chains": chains, "problems": problems, "intact": not problems}


def _first_valid(path: Path) -> dict[str, dict]:
    out = {}
    for line in _lines(path):
        r = json.loads(line)
        key = f"{r['item_id']}|{r['arch']}|{r['model']}|{r['rep']}"
        if not r.get("error") and key not in out:
            out[key] = r
    return out


def replay_check(live: Path, replay: Path) -> dict:
    a, b = _first_valid(live), _first_valid(replay)
    differences = []
    for key in sorted(set(a) & set(b)):
        fields = [f for f in REPLAYED_FIELDS if a[key].get(f) != b[key].get(f)]
        if fields:
            differences.append({"key": key, "fields": fields})
    missing = sorted(set(a) - set(b))
    result = {"live": len(a), "replayed": len(b), "compared": len(set(a) & set(b)),
              "identical": len(set(a) & set(b)) - len(differences), "missing_in_replay": missing,
              "extra_in_replay": sorted(set(b) - set(a)), "differences": differences}
    result["reproduced"] = not differences and not missing and not result["extra_in_replay"]
    return result


def provider_of(model: str) -> str:
    return "openai" if model.startswith("gpt-") else "gemini" if model.startswith("gemini-") else "local"


def spend(raw_files: list[Path]) -> dict[str, float]:
    totals: dict[str, float] = {}
    for path in raw_files:
        for line in _lines(path):
            r = json.loads(line)
            usd = (r.get("cost_usd") or 0) + ((r.get("runner_retry") or {}).get("cost_usd") or 0)
            totals[provider_of(r["model"])] = totals.get(provider_of(r["model"]), 0.0) + usd
    return totals


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("verify")
    v.add_argument("paths", nargs="+", type=Path)
    r = sub.add_parser("replay")
    r.add_argument("--live", type=Path, required=True)
    r.add_argument("--replay", type=Path, required=True)
    r.add_argument("--out", type=Path)
    s = sub.add_parser("spend")
    s.add_argument("--results", type=Path, required=True, help="the folder holding one folder per run")
    s.add_argument("--exclude", default="", help="a run name not to count (the run being resumed)")
    args = ap.parse_args()

    if args.cmd == "verify":
        result = verify(args.paths)
        for c in result["chains"]:
            print(f"{'✓' if not c['problems'] else '✗'} {c['file']}: {c['lines']} chained lines, head {c['head_sha256'][:16]}…")
        for p in result["problems"]:
            print(f"✗ {p}")
        print("✓ the record is intact" if result["intact"] else "✗ the record is NOT intact")
        return 0 if result["intact"] else 1
    if args.cmd == "replay":
        result = replay_check(args.live, args.replay)
        if args.out:
            args.out.write_text(json.dumps(result, indent=2) + "\n")
        print(f"{'✓' if result['reproduced'] else '✗'} replay: {result['identical']} of {result['live']} answers "
              f"reproduced exactly; {len(result['differences'])} differ, {len(result['missing_in_replay'])} missing")
        return 0 if result["reproduced"] else 1
    raws = [p / "raw.jsonl" for p in sorted(args.results.glob("*"))
            if p.is_dir() and p.name != args.exclude and (p / "raw.jsonl").exists()]
    totals = spend(raws)
    print(",".join(f"{k}={v:.6f}" for k, v in sorted(totals.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
