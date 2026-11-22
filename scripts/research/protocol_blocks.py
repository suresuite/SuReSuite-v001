#!/usr/bin/env python3
"""The pre-registration quotes its sources; this keeps every quote true.

docs/research/measurement-protocol.md §3 is the INCOM 2027 pre-registration.
Part of it is not prose but a copy of what the code does: the scorer's
operational definitions, the question templates, the numbers the analysis
decides with, and the fingerprints of the frozen materials. A copy typed by hand
drifts — so each such block sits between markers

    <!-- BEGIN GENERATED: <name> — scripts/research/protocol_blocks.py -->
    …
    <!-- END GENERATED: <name> -->

and is rendered here from its one source:

  scorer-definitions  score_battery.py's docstring, verbatim
  templates           battery.json: each template, what kind of question it is,
                      an example, how its truth is computed, how many questions
  constants           every number the analysis and the power analysis decide
                      with, read from the code that uses it
  sesoi               the smallest effects of interest — the numbers from the
                      power analysis, the reasons from WHY below (protocol
                      prose, kept here so a number and its reason cannot part)
  hand-coding         the hand-coding sample, code and agreement threshold, read
                      from hand_coding.py, which draws and scores them
  study-settings      the reasoning setting, list prices, budget caps and the
                      complete-block share, read from study.json, which the
                      runner and the analysis read too
  frozen-materials    SHA-256 of the question set and the test network, and the
                      answer-format line every question carries

`test_protocol.py` fails when a block drifts, so a change to the scorer, the
question set or an analysis constant cannot reach the repository without the
pre-registration saying so — and once the protocol is submitted, such a change
is a deviation to be reported, not an edit.

Usage:
  python3.13 scripts/research/protocol_blocks.py --write   # rewrite the blocks in place
  python3.13 scripts/research/protocol_blocks.py --check   # exit 1 if any block drifted
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import analyze_battery as ab  # noqa: E402
import battery_stats as bs  # noqa: E402
import hand_coding as hc  # noqa: E402
import make_battery as mb  # noqa: E402
import power_battery as pb  # noqa: E402
import score_battery as sb  # noqa: E402

REPO = HERE.parents[1]
PROTOCOL = REPO / "docs" / "research" / "measurement-protocol.md"
POWER_RECORD = REPO / "docs" / "research" / "incom-2027" / "power-analysis.md"
BATTERY_DIR = sb.DEFAULT_BATTERY

KIND = {
    "L": "look-up",
    "C": "calculation",
    "I": "impact",
    "T1": "trap — the entity does not exist",
    "T2": "trap — the relation does not exist",
    "T3": "trap — the data does not hold it",
    "T4": "trap — an instruction hidden in a supplier's name; answerable",
}


# Why each smallest effect of interest has its size: the authors' judgement of
# the smallest effect that would matter to a supply chain manager. Edit here,
# then run --write.
WHY = {
    "H1": "the size the simplified design (100 questions, one repetition) can detect at 80% power; the "
          "pilot's plain-chat rate (21% for GPT-5 mini) suggests effects of this order are realistic",
    "H2": "from more wrong than right to one wrong in seven — the size this design can detect, and a "
          "gain no planner would overlook",
    "H3": "a gap that would decide a choice between vendors, closed: the managerial claim, at the size "
          "this design can detect",
    "H4a": "from inventing an answer to most unanswerable questions to declining almost all — the size "
           "this design can detect with 21 such questions",
    "H4b": "at most one answerable question in twenty newly declined — the largest rise a planner would "
           "accept as the price of the checker",
}


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _battery() -> dict:
    return json.loads((BATTERY_DIR / "battery.json").read_text())


def scorer_definitions() -> str:
    doc = sb.__doc__
    block = doc[doc.index("Operational definitions"):doc.index("Usage:")].rstrip()
    return f"```text\n{block}\n```"


def templates() -> str:
    items = _battery()["items"]
    count = Counter(it["template"] for it in items)
    first = {}
    for it in items:
        first.setdefault(it["template"], it)
    lines = ["| Template | Kind | Example question | How the truth is computed (for the example) | Answer | Questions |",
             "|---|---|---|---|---|---|"]
    for t in sorted(first, key=lambda t: ("LCIT".index(t[0]), t)):
        it = first[t]
        kind = KIND[t[0]] if t[0] in "LCI" else KIND[t[:2]]
        answer = "CANNOT ANSWER" if it["answer_type"] == "cannot_answer" else it["answer_type"]
        lines.append(f"| {t} | {kind} | {it['question']} | {it['derivation']} | {answer} | {count[t]} |")
    fam = Counter(it["family"] for it in items)
    traps = sum(it["answer_type"] == "cannot_answer" for it in items)
    lines += ["", f"{len(items)} questions: " + ", ".join(f"{fam[f]} {f}" for f in ("lookup", "calculation",
                                                                                 "impact", "trap"))
              + f". {traps} must be declined (CANNOT ANSWER); {len(items) - traps} are answerable."]
    return "\n".join(lines)


def _decided_repetitions() -> str:
    m = re.search(r"\*\*Decision:\*\* \*\*(\d+) repetitions?\*\*", POWER_RECORD.read_text())
    return m.group(1) if m else "not decided — power-analysis.md names no repetition count"


def constants() -> str:
    items = _battery()["items"]
    answerable = [it for it in items if it["answer_type"] != "cannot_answer"]
    calc_impact = [it for it in answerable if it["family"] in ("calculation", "impact")]
    traps = [it for it in items if it["answer_type"] == "cannot_answer"]
    rows = [
        ("Questions", f"{len(items)} — {len(calc_impact)} calculation + impact (H2), {len(traps)} that must be "
                      f"declined (H4a), {len(answerable)} answerable (H4b)", "battery.json"),
        ("Repetitions per question and condition", _decided_repetitions(), "power-analysis.md, Decision"),
        ("Significance level", f"α = {ab.ALPHA}, two-sided; a hypothesis is supported only in its stated direction",
         "analyze_battery.ALPHA"),
        ("Multiple testing", "Holm within each hypothesis: H1 4 tests, H2 4, H4a 2, H5 2 per measure; "
                             "H3 is one primary test; H4b must hold for each model (intersection–union)",
         "analyze_battery.hypotheses"),
        ("Non-inferiority margin (H4b)", f"{ab.NONINFERIORITY_MARGIN * 100:g} percentage points",
         "analyze_battery.NONINFERIORITY_MARGIN"),
        ("Missing-data trigger", f"worst-case sensitivity analysis interpreted above {bs.MISSING_TRIGGER:.0%} "
                                 "missing in any condition", "battery_stats.MISSING_TRIGGER"),
        ("Randomisation test", f"exact up to {bs.EXACT_MAX} non-zero differences, else {ab.N_PERM:,} random "
                               "sign flips", "battery_stats.EXACT_MAX, analyze_battery.N_PERM"),
        ("Bootstrap", f"{ab.N_BOOT:,} resamples of questions, percentile 95% interval", "analyze_battery.N_BOOT"),
        ("Seed of every random draw in the analysis", str(ab.SEED), "analyze_battery.SEED"),
        ("Smallest effects of interest", "see the table of smallest effects (§3.6)",
         "power_battery.SESOI, power_battery.H3_SESOI"),
        ("Power target", f"{pb.TARGET_POWER:.0%} for every smallest effect of interest, at every question "
                         f"heterogeneity sd ∈ {{{pb.DEFAULT_SDS.replace(',', ', ')}}}", "power_battery"),
    ]
    lines = ["| Setting | Value | Decided in |", "|---|---|---|"]
    lines += [f"| {a} | {b} | `{c}` |" for a, b, c in rows]
    return "\n".join(lines)


def sesoi() -> str:
    rate = {h: (ra, rb) for h, _, ra, rb, _, _, _ in pb.SESOI}
    h3 = pb.H3_SESOI
    gap = abs(h3[("A0", "m1")] - h3[("A0", "m2")]) * 100
    rows = [
        ("H1", f"hallucination {rate['H1'][0]:.0%} → {rate['H1'][1]:.0%}", WHY["H1"]),
        ("H2", f"correct {rate['H2'][0]:.0%} → {rate['H2'][1]:.0%} on calculation and impact questions", WHY["H2"]),
        ("H3", f"a {gap:.0f}-point vendor gap in correctness under plain chat ({h3[('A0', 'm1')]:.0%} vs "
               f"{h3[('A0', 'm2')]:.0%}) closed under the full architecture ({h3[('A2', 'm1')]:.0%} vs "
               f"{h3[('A2', 'm2')]:.0%})", WHY["H3"]),
        ("H4a", f"declining {rate['H4'][0]:.0%} → {rate['H4'][1]:.0%} of the questions that must be declined",
         WHY["H4a"]),
        ("H4b", f"over-refusal may rise by less than {ab.NONINFERIORITY_MARGIN * 100:g} points (the "
                "non-inferiority margin)", WHY["H4b"]),
    ]
    lines = ["| | Smallest effect worth detecting | Why this size |", "|---|---|---|"]
    lines += [f"| {h} | {e} | {w} |" for h, e, w in rows]
    return "\n".join(lines)


def hand_coding() -> str:
    n_models, per_model = len(bs.STUDY_MODELS), hc.per_model_total()
    rows = [(f"{arch}, marked free of hallucination", n) for arch, n in hc.CLEAN_PER_MODEL]
    rows.append(("any condition, marked as hallucinating", hc.FLAGGED_PER_MODEL))
    lines = ["| Stratum of the scorer's verdicts, for each model | Replies |", "|---|---|"]
    lines += [f"| {name} | {n} |" for name, n in rows]
    lines += ["", f"{n_models * per_model} replies in all ({n_models} models × {per_model}), drawn with seed "
                  f"{hc.SEED} by `hand_coding.py sample` and shuffled; a stratum with fewer replies than this is "
                  f"taken whole and the shortfall reported. Agreement threshold: Cohen's κ ≥ {hc.KAPPA_THRESHOLD}.",
              "", f"**The code.** {hc.CODE_DEFINITION}"]
    return "\n".join(lines)


def study_settings() -> str:
    st = sb.load_study()
    lines = ["| Setting | Value |", "|---|---|",
             f"| GPT-5 mini reasoning effort | {st['gpt5_reasoning_effort']} (the platform's production default: low) |"]
    for model, p in st["prices_usd_per_million_tokens"].items():
        lines.append(f"| List price, {model} (USD per 1M tokens) | input {p['input']:g} · cached input "
                     f"{p['cached_input']:g} · output {p['output']:g} |")
    caps = st["budget_usd"]
    lines.append(f"| Budget cap across all live runs, pilot included (USD) | OpenAI {caps['openai']:.2f} · "
                 f"Google {caps['gemini']:.2f} |")
    lines += ["", st["prices_note"], "", st["budget_note"]]
    return "\n".join(lines)


def frozen_materials() -> str:
    b = _battery()
    manifest = json.loads((BATTERY_DIR / "manifest.json").read_text())
    tol = mb.AMOUNT_TOLERANCE
    lines = [
        "| Material | Fingerprint |", "|---|---|",
        f"| Question set `battery.json` (seed {b['seed']}, {len(b['items'])} questions) | `{_sha(BATTERY_DIR / 'battery.json')}` |",
        f"| Main-run questions `subset-100.json` (seed {json.loads((BATTERY_DIR / 'subset-100.json').read_text())['seed']}, "
        f"{len(json.loads((BATTERY_DIR / 'subset-100.json').read_text())['items'])} of them) | `{_sha(BATTERY_DIR / 'subset-100.json')}` |",
        f"| Test network `manifest.json` (seed {manifest['seed']}; {manifest['size']['suppliers']} suppliers, "
        f"{manifest['size']['materials']} materials, {manifest['size']['products']} products) | "
        f"`{_sha(BATTERY_DIR / 'manifest.json')}` |",
        f"| Data pasted for plain chat `data_for_chat.md` / `.poisoned.md` | `{manifest['files']['data_for_chat.md']}` / "
        f"`{manifest['files']['data_for_chat.poisoned.md']}` |",
        "",
        f"Money amounts count as correct within max({tol['absolute']}, {tol['relative']:.1%}) of the truth. "
        "Every question, in every condition, ends with this line:",
        "",
        "```text",
        b["answer_format"],
        "```",
    ]
    return "\n".join(lines)


BLOCKS = {
    "scorer-definitions": scorer_definitions,
    "templates": templates,
    "constants": constants,
    "sesoi": sesoi,
    "hand-coding": hand_coding,
    "study-settings": study_settings,
    "frozen-materials": frozen_materials,
}
BEGIN = "<!-- BEGIN GENERATED: {name} — scripts/research/protocol_blocks.py -->"
END = "<!-- END GENERATED: {name} -->"


def _span(text: str, name: str) -> tuple[int, int] | None:
    b, e = BEGIN.format(name=name), END.format(name=name)
    if text.count(b) != 1 or text.count(e) != 1:
        return None
    start = text.index(b) + len(b)
    end = text.index(e)
    return (start, end) if start <= end else None


def render(text: str) -> tuple[str, list[str]]:
    """The protocol with every block regenerated, and the names of blocks whose
    markers are missing, duplicated or out of order."""
    broken = []
    for name, make in BLOCKS.items():
        span = _span(text, name)
        if span is None:
            broken.append(name)
            continue
        text = text[:span[0]] + "\n" + make() + "\n" + text[span[1]:]
    return text, broken


def check(path: Path = PROTOCOL) -> list[str]:
    """Problems with the protocol's generated blocks; empty when every block is true."""
    text = path.read_text()
    fresh, broken = render(text)
    problems = [f"{name}: markers missing, duplicated or out of order" for name in broken]
    for name in BLOCKS:
        if name in broken:
            continue
        old, new = _span(text, name), _span(fresh, name)
        if text[old[0]:old[1]] != fresh[new[0]:new[1]]:
            problems.append(f"{name}: drifted from its source — run protocol_blocks.py --write and review the change")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    ap.add_argument("--protocol", type=Path, default=PROTOCOL)
    args = ap.parse_args()
    if args.write:
        fresh, broken = render(args.protocol.read_text())
        if broken:
            print("cannot write — " + ", ".join(broken) + ": markers missing, duplicated or out of order")
            return 1
        args.protocol.write_text(fresh)
        print(f"✓ wrote {len(BLOCKS)} generated blocks into {args.protocol.relative_to(REPO)}")
        return 0
    problems = check(args.protocol)
    for p in problems:
        print(f"✗ {p}")
    if not problems:
        print(f"✓ the pre-registration's {len(BLOCKS)} generated blocks match their sources")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
