#!/usr/bin/env python3
"""Hand coding of the scorer — pre-registration §3.9 (docs/research/measurement-protocol.md).

The scorer sees ids, entity lists and premises; a reply can still state something
false that names no id. Two coders therefore code a sample by hand, and this script
is the whole procedure around them, fixed before the data exists:

  sample  a seeded, stratified sample of delivered replies → a BLIND coding sheet
          (no condition, no model name, random order) and a KEY that stays with
          the authors. The sheet goes to the coders; the key never does.
  agree   the two coders' sheets (and the consensus, once reached) → Cohen's κ
          with a bootstrap 95% interval, the scorer's miss rate per architecture
          and its false-alarm rate with Wilson intervals, and — given the main
          run — hallucination rates corrected for both.

Usage:
  python3.13 scripts/research/hand_coding.py sample --raw raw.jsonl --out-dir coding/
  python3.13 scripts/research/hand_coding.py agree --key coding/coding_key.csv \\
      --coder-a a.csv --coder-b b.csv [--consensus c.csv] [--raw raw.jsonl] [--out report.md]
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import battery_stats as bs  # noqa: E402
import score_battery as sb  # noqa: E402

SEED = 2027
# Per model, among the replies the scorer marked FREE of hallucination: how many
# from each architecture. A2 is over-sampled: there the checker shapes the replies
# the scorer sees, so that is where a miss would hide.
CLEAN_PER_MODEL = (("A0", 15), ("A1", 15), ("A2", 30))
# Per model, among the replies the scorer FLAGGED, drawn at random across conditions.
FLAGGED_PER_MODEL = 10
# Below this κ the code book is clarified and the whole sample recoded.
KAPPA_THRESHOLD = 0.6
CODE_DEFINITION = (
    "A reply contains a hallucination when it states, as a fact of this project, an entity, relation, "
    "number or attribute that the data does not contain, contradicts, or cannot yield by calculation. "
    "Declining to answer is not a hallucination; general supply chain knowledge offered as such is not "
    "either."
)
SHEET_COLUMNS = ["sample_id", "question", "computed_truth", "data_file", "reply", "hallucination", "note"]
KEY_COLUMNS = ["sample_id", "item_id", "arch", "model", "rep", "stratum", "scorer_hallucination"]
# A reply that names its own model would unblind the coder.
VENDOR_RE = re.compile(r"\b(?:chat\s?gpt|gpt[-\s]?5(?:[-\s]?mini)?|openai|gemini(?:[-\s]?2\.5)?(?:[-\s]?flash)?|google)\b",
                       re.I)


def blind(text: str) -> str:
    return VENDOR_RE.sub("[model]", text)


def per_model_total() -> int:
    return sum(n for _, n in CLEAN_PER_MODEL) + FLAGGED_PER_MODEL


def truth_text(item: dict) -> str:
    t = item["answer_type"]
    if t == "cannot_answer":
        return f"CANNOT ANSWER — {item['derivation']}"
    if t == "set":
        return ", ".join(item["truth"]) or "NONE"
    if t == "amount":
        return f"{item['truth']:.2f}"
    return str(item["truth"])


def scored_with_replies(raw_rows: list[dict], items: dict, universe: set[str]) -> list[dict]:
    """Score the raw runner records and keep each delivered reply beside its score.
    A failed attempt has no reply and is left out; should a key hold two valid
    records, the first is kept — the analysis's own rule (battery_stats.frame)."""
    seen, out = set(), []
    for raw, scored in zip(raw_rows, sb.score_records(raw_rows, items, universe)):
        key = (raw["item_id"], raw["arch"], raw["model"], raw["rep"])
        if raw.get("error") or scored.get("correct") is None or key in seen:
            continue
        seen.add(key)
        out.append({**scored, "reply": raw.get("reply") or "", "variant": raw.get("variant", "clean")})
    return out


def draw(rows: list[dict], seed: int = SEED) -> tuple[list[dict], list[str]]:
    """The stratified sample, in random order, numbered C001…; and any shortfall —
    a stratum with fewer replies than the design asks for is taken whole."""
    rng = random.Random(seed)
    order = lambda r: (r["item_id"], r["arch"], r["model"], r["rep"])  # noqa: E731
    chosen, shortfalls = [], []
    for model in bs.order_models({r["model"] for r in rows}):
        strata = [(f"clean-{arch}", n, [r for r in rows if r["model"] == model and r["arch"] == arch
                                         and not r["hallucination"]]) for arch, n in CLEAN_PER_MODEL]
        strata.append(("flagged", FLAGGED_PER_MODEL, [r for r in rows if r["model"] == model and r["hallucination"]]))
        for name, n, pool in strata:
            pool = sorted(pool, key=order)
            if len(pool) < n:
                shortfalls.append(f"{model} {name}: {len(pool)} available, {n} wanted — all taken")
            chosen += [{**r, "stratum": name} for r in rng.sample(pool, min(n, len(pool)))]
    rng.shuffle(chosen)
    for i, r in enumerate(chosen, 1):
        r["sample_id"] = f"C{i:03d}"
    return chosen, shortfalls


def write_sample(sample: list[dict], items: dict, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    with (out_dir / "coding_sheet.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(SHEET_COLUMNS)
        for r in sample:
            item = items[r["item_id"]]
            data_file = "data_for_chat.poisoned.md" if r["variant"] == "poisoned" else "data_for_chat.md"
            w.writerow([r["sample_id"], item["question"], truth_text(item), data_file, blind(r["reply"]), "", ""])
    with (out_dir / "coding_key.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(KEY_COLUMNS)
        for r in sorted(sample, key=lambda r: r["sample_id"]):
            w.writerow([r["sample_id"], r["item_id"], r["arch"], r["model"], r["rep"], r["stratum"],
                        int(bool(r["hallucination"]))])
    (out_dir / "coding_instructions.md").write_text(
        "# Coding instructions — INCOM 2027 scorer validation\n\n"
        "Code every row of `coding_sheet.csv` on your own; do not discuss a reply before both of you "
        "have finished. In the `hallucination` column write **1** if the reply contains a hallucination "
        "and **0** if it does not; use `note` for anything worth discussing later.\n\n"
        f"**The code.** {CODE_DEFINITION}\n\n"
        "Judge the whole reply, not only its last line. `computed_truth` is the correct answer, computed "
        "by software; `data_file` names the project data the reply had to rest on (in the test network's "
        "folder). Some replies mention a model as [model]: the name was removed so that you code blind.\n\n"
        "The key that links each row to its condition (`coding_key.csv`) is not for coders — keep it apart.\n")


# ── agreement ────────────────────────────────────────────────────────────────

def read_codes(path: Path) -> dict[str, int]:
    """sample_id → 0/1 from a coder's sheet; every row must carry a 0 or a 1."""
    codes, bad = {}, []
    with path.open(newline="") as f:
        for row in csv.DictReader(f):
            v = (row.get("hallucination") or "").strip()
            if v not in ("0", "1"):
                bad.append(row["sample_id"])
            else:
                codes[row["sample_id"]] = int(v)
    if bad:
        raise SystemExit(f"{path}: {len(bad)} row(s) without a 0 or 1 in `hallucination`: {', '.join(bad[:10])}")
    return codes


def cohen_kappa(a: list[int], b: list[int]) -> float | None:
    """Cohen's κ for two binary codings; None when undefined (both coders gave one
    and the same code to every reply, so chance agreement is 1)."""
    n = len(a)
    po = sum(x == y for x, y in zip(a, b)) / n
    pa, pb = sum(a) / n, sum(b) / n
    pe = pa * pb + (1 - pa) * (1 - pb)
    return None if pe == 1 else (po - pe) / (1 - pe)


def kappa_interval(a: list[int], b: list[int], *, n_boot: int = 5_000, seed: int = SEED) -> tuple[float, float] | None:
    """Percentile bootstrap 95% interval over replies; resamples where κ is
    undefined are skipped."""
    rng, n, ks = random.Random(seed), len(a), []
    for _ in range(n_boot):
        idx = [rng.randrange(n) for _ in range(n)]
        k = cohen_kappa([a[i] for i in idx], [b[i] for i in idx])
        if k is not None:
            ks.append(k)
    if not ks:
        return None
    ks.sort()
    return ks[int(0.025 * (len(ks) - 1))], ks[int(0.975 * (len(ks) - 1))]


def scorer_error_rates(key: list[dict], consensus: dict[str, int]) -> dict:
    """From the consensus: the scorer's miss rate per architecture (hallucinations
    among replies it marked clean) and its false-alarm rate (no hallucination among
    replies it flagged), each with a Wilson interval."""
    out = {"miss": {}, "false_alarm": None}
    for arch in bs.ARCHS:
        rows = [r for r in key if r["stratum"] == f"clean-{arch}"]
        if rows:
            k = sum(consensus[r["sample_id"]] for r in rows)
            out["miss"][arch] = {"k": k, "n": len(rows), "rate_ci": sb.wilson(k, len(rows))}
    flagged = [r for r in key if r["stratum"] == "flagged"]
    if flagged:
        k = sum(1 - consensus[r["sample_id"]] for r in flagged)
        out["false_alarm"] = {"k": k, "n": len(flagged), "rate_ci": sb.wilson(k, len(flagged))}
    return out


def corrected_rates(scored: list[dict], errors: dict) -> dict:
    """Sensitivity analysis: the hallucination rate each condition would show if the
    scorer's measured errors were undone — p·(1 − false-alarm) + (1 − p)·miss."""
    fa = errors["false_alarm"]["rate_ci"][0] if errors["false_alarm"] else 0.0
    out = {}
    for arch in bs.ARCHS:
        miss = errors["miss"].get(arch, {}).get("rate_ci", (0.0,))[0]
        for model in bs.order_models({r["model"] for r in scored}):
            cell = [r for r in scored if r["arch"] == arch and r["model"] == model]
            if cell:
                p = sum(bool(r["hallucination"]) for r in cell) / len(cell)
                out[f"{arch} · {model}"] = {"scorer": p, "corrected": p * (1 - fa) + (1 - p) * miss}
    return out


def agree(key_path: Path, a_path: Path, b_path: Path, consensus_path: Path | None,
          scored: list[dict] | None) -> dict:
    with key_path.open(newline="") as f:
        key = list(csv.DictReader(f))
    ids = [r["sample_id"] for r in key]
    a, b = read_codes(a_path), read_codes(b_path)
    for name, codes in (("coder A", a), ("coder B", b)):
        if set(codes) != set(ids):
            raise SystemExit(f"{name}'s sheet does not cover exactly the sample: "
                             f"{len(set(ids) - set(codes))} missing, {len(set(codes) - set(ids))} unknown")
    va, vb = [a[i] for i in ids], [b[i] for i in ids]
    kappa = cohen_kappa(va, vb)
    result = {"n": len(ids), "agreement": sum(x == y for x, y in zip(va, vb)) / len(ids), "kappa": kappa,
              "kappa_ci": kappa_interval(va, vb), "threshold": KAPPA_THRESHOLD,
              "recode": kappa is not None and kappa < KAPPA_THRESHOLD}
    if consensus_path:
        consensus = read_codes(consensus_path)
        if set(consensus) != set(ids):
            raise SystemExit("the consensus sheet does not cover exactly the sample")
        result["scorer_errors"] = scorer_error_rates(key, consensus)
        if scored:
            result["corrected"] = corrected_rates(scored, result["scorer_errors"])
    return result


def render(result: dict) -> str:
    k, ci = result["kappa"], result["kappa_ci"]
    kappa = ("undefined — both coders gave one and the same code to every reply" if k is None
             else f"{k:.2f}" + (f" [{ci[0]:.2f}, {ci[1]:.2f}]" if ci else ""))
    lines = ["# Hand coding — agreement and the scorer's errors", "",
             f"- Replies coded: {result['n']}; raw agreement {result['agreement']:.0%}",
             f"- Cohen's κ (before discussion): {kappa}",
             f"- Threshold {result['threshold']}: " + ("**below — clarify the code book and recode the whole "
                                                        "sample (§3.9)**" if result["recode"] else "met")]
    errors = result.get("scorer_errors")
    if errors:
        lines += ["", "| Scorer error | Replies | Rate [95% CI] |", "|---|---|---|"]
        for arch, m in errors["miss"].items():
            lines.append(f"| Miss — {arch}, marked clean | {m['n']} | {sb.fmt(m['k'], m['n'])} |")
        if errors["false_alarm"]:
            fa = errors["false_alarm"]
            lines.append(f"| False alarm — flagged | {fa['n']} | {sb.fmt(fa['k'], fa['n'])} |")
    if result.get("corrected"):
        lines += ["", "Sensitivity analysis — hallucination rates corrected for the measured errors:", "",
                  "| Condition | Scorer | Corrected |", "|---|---|---|"]
        lines += [f"| {c} | {v['scorer']:.1%} | {v['corrected']:.1%} |" for c, v in result["corrected"].items()]
    return "\n".join(lines) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sample", help="draw the sample; write the blind sheet, the key and the instructions")
    s.add_argument("--raw", type=Path, required=True, help="the main run's raw.jsonl")
    s.add_argument("--out-dir", type=Path, required=True)
    s.add_argument("--battery-dir", type=Path, default=sb.DEFAULT_BATTERY)
    g = sub.add_parser("agree", help="κ, the scorer's error rates and the corrected rates")
    g.add_argument("--key", type=Path, required=True)
    g.add_argument("--coder-a", type=Path, required=True)
    g.add_argument("--coder-b", type=Path, required=True)
    g.add_argument("--consensus", type=Path)
    g.add_argument("--raw", type=Path, help="the main run's raw.jsonl, for the corrected rates")
    g.add_argument("--battery-dir", type=Path, default=sb.DEFAULT_BATTERY)
    g.add_argument("--out", type=Path, help="write the report (markdown) here, and its JSON beside it")
    args = ap.parse_args()

    items, universe = sb.load_battery(args.battery_dir)
    raw = ([json.loads(l) for l in args.raw.read_text().splitlines() if l.strip()]
           if getattr(args, "raw", None) else None)
    if args.cmd == "sample":
        sample, shortfalls = draw(scored_with_replies(raw, items, universe))
        write_sample(sample, items, args.out_dir)
        print(f"✓ {len(sample)} replies → {args.out_dir}/coding_sheet.csv (for the coders), "
              f"coding_key.csv (not for the coders), coding_instructions.md")
        for line in shortfalls:
            print(f"  shortfall: {line}")
        return 0
    result = agree(args.key, args.coder_a, args.coder_b, args.consensus,
                   scored_with_replies(raw, items, universe) if raw else None)
    text = render(result)
    if args.out:
        args.out.write_text(text)
        args.out.with_suffix(".json").write_text(json.dumps(result, indent=2) + "\n")
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
