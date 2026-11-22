#!/usr/bin/env python3
"""Power analysis for the INCOM 2027 study (paper-plan §4.8, work-plan step 7).

Turns the pilot into a sample-size decision. The battery's question counts are
fixed (200 questions; 100 calculation + impact; 40 trap questions that must be
declined), so the free choice is the number of REPETITIONS — and, if even three
are not enough, whether the battery must grow. This script answers that by
simulation, using the SAME test the analysis reports (`battery_stats.paired_test`),
so the power is the power of the test the paper actually runs.

Simulation model: each question has a latent difficulty u ~ N(0, sd²) on the logit
scale, SHARED by every condition — that is what makes the design paired. A
condition's rate fixes its intercept so the marginal rate equals the target.

Two kinds of effect are evaluated:
  * the pre-registered SMALLEST EFFECTS OF INTEREST (SESOI) — the decision rule
    uses these, because a pilot of 20 questions estimates rates poorly;
  * the PILOT's observed rates, when --pilot is given — informative only.

THE DECISION RULE: the smallest repetition count at which EVERY smallest effect
of interest (H1, H2, H3, H4) reaches 80% power, at the Holm worst case (α divided
by the family size), at EVERY question-heterogeneity level in --sd. The
heterogeneity is the one input nobody can measure well in advance, so the
decision is required to hold across the whole plausible range rather than at a
guessed value: sd = 0 (questions all alike, the pairing helps nothing — the
least favourable case) up to sd = 2 (strongly varying difficulty).

Usage:
  python3.13 scripts/research/power_battery.py                       # SESOI only
  python3.13 scripts/research/power_battery.py --pilot scored.jsonl  # plus the pilot's rates
  python3.13 scripts/research/power_battery.py --sims 2000 \\
      --out docs/research/incom-2027/power-analysis.md               # the committed record
"""
from __future__ import annotations

import argparse
import functools
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import battery_stats as bs  # noqa: E402

ALPHA = 0.05
TARGET_POWER = 0.80
DEFAULT_SDS = "0,0.5,1,2"
# The battery: question counts per test (make_battery.py, seed 2027).
N_ALL, N_CALC_IMPACT, N_TRAPS = 200, 100, 40
# Pre-registered smallest effects of interest: (hypothesis, outcome, rate_a, rate_b,
# questions, Holm family size, description).
def sesoi() -> list[tuple]:
    return [
        ("H1", "hallucination", 0.20, 0.03, N_ALL, 4, "hallucination 20% → 3%"),
        ("H2", "correct", 0.45, 0.85, N_CALC_IMPACT, 4, "correct 45% → 85% (calculation + impact)"),
        ("H4", "refused", 0.30, 0.85, N_TRAPS, 2, "trap refusal 30% → 85%"),
    ]


SESOI = sesoi()


def use_question_set(path: Path) -> None:
    """Size every test to a question subset (make_subset.py) instead of all 200."""
    global N_ALL, N_CALC_IMPACT, N_TRAPS, SESOI
    battery = {i["id"]: i for i in json.loads((bs_battery_dir() / "battery.json").read_text())["items"]}
    ids = json.loads(path.read_text())["items"]
    N_ALL = len(ids)
    N_CALC_IMPACT = sum(battery[i]["family"] in ("calculation", "impact") for i in ids)
    N_TRAPS = sum(battery[i]["answer_type"] == "cannot_answer" for i in ids)
    SESOI = sesoi()


def bs_battery_dir() -> Path:
    return Path(__file__).resolve().parents[2] / "supabase" / "functions" / "project-ai-chat" / "eval" / "fixtures" / "battery" / "seed-2027"
# H3's smallest effect of interest: a 30-point vendor gap in correctness under
# plain chat (75% vs 45%) that the full architecture closes (85% vs 85%).
# Since the simplified design (100 questions, 1 repetition; §3.12) the effects
# above are the LARGE effects that design can detect at 80% power, not the
# smaller ones a planner might already care about — the paper says so. Tested
# by the bootstrap CI's lower bound, i.e. one-sided at 0.025; it is one test (the
# hallucination gap is secondary), so no Holm division.
H3_SESOI = {("A0", "m1"): 0.75, ("A0", "m2"): 0.45, ("A2", "m1"): 0.85, ("A2", "m2"): 0.85}


def expit(x):
    return 1.0 / (1.0 + np.exp(-x))


@functools.lru_cache(maxsize=None)
def intercept(rate: float, sd: float) -> float:
    """The logit intercept b with E[expit(b + sd·Z)] = rate, by Gauss–Hermite quadrature."""
    from scipy.optimize import brentq

    if rate <= 0:
        return -np.inf
    if rate >= 1:
        return np.inf
    nodes, weights = np.polynomial.hermite_e.hermegauss(60)
    weights = weights / weights.sum()
    return float(brentq(lambda b: float(np.sum(weights * expit(b + sd * nodes))) - rate, -40, 40))


def draw(rate: float, u: np.ndarray, reps: int, sd: float, rng: np.random.Generator) -> np.ndarray:
    """Per-question mean over `reps` Bernoulli draws at expit(b + u), where b makes
    the marginal rate equal `rate` under question heterogeneity `sd`."""
    b = intercept(rate, sd)
    p = expit(b + u) if np.isfinite(b) else np.full(len(u), 0.0 if rate <= 0 else 1.0)
    return (rng.random((len(u), reps)) < p[:, None]).mean(axis=1)


def power_paired(rate_a: float, rate_b: float, *, n_items: int, reps: int, sd: float,
                 n_sims: int, alpha: float, rng: np.random.Generator, n_perm: int = 2_000) -> float:
    """Share of simulated studies in which the paired test rejects at `alpha`."""
    hits = 0
    for _ in range(n_sims):
        u = rng.normal(0.0, sd, n_items)
        a, b = draw(rate_a, u, reps, sd, rng), draw(rate_b, u, reps, sd, rng)
        r = bs.paired_test(pd.Series(a), pd.Series(b), rng=rng, n_perm=n_perm, n_boot=0)
        hits += r["p"] < alpha
    return hits / n_sims


def power_vendor_gap(rates: dict[tuple[str, str], float], *, models: tuple[str, str], n_items: int, reps: int,
                     sd: float, n_sims: int, rng: np.random.Generator, n_boot: int = 1_000) -> float:
    """H3: share of simulated studies whose bootstrap CI for Δ = |gap A0| − |gap A2| lies above 0."""
    hits = 0
    for _ in range(n_sims):
        u = rng.normal(0.0, sd, n_items)
        rows = []
        for (arch, model), rate in rates.items():
            for i, v in enumerate(draw(rate, u, reps, sd, rng)):
                rows.append({"item_id": f"Q{i:03d}", "arch": arch, "model": model, "correct": v})
        r = bs.vendor_gap(pd.DataFrame(rows), "correct", models=models, rng=rng, n_boot=n_boot)
        hits += r["ci_lo"] > 0
    return hits / n_sims


def pilot_contrasts(path: Path) -> list[tuple]:
    """The pilot's observed rates for every pre-registered paired contrast."""
    df, _ = bs.load_scored(path)
    if "answer_type" not in df or "correct" not in df:
        raise SystemExit(f"{path}: --pilot needs the SCORED responses (score_battery.py --out), not the raw ones")
    answerable = set(df.loc[df["answer_type"] != "cannot_answer", "item_id"])
    traps = set(df.loc[df["answer_type"] == "cannot_answer", "item_id"])
    calc_impact = set(df.loc[df["family"].isin(["calculation", "impact"]), "item_id"]) & answerable
    out = []
    for model in sorted(df["model"].unique()):
        def rate(outcome, arch, items=None):
            sel = df[(df["model"] == model) & (df["arch"] == arch)]
            if items is not None:
                sel = sel[sel["item_id"].isin(items)]
            return float(sel[outcome].mean()) if len(sel) else float("nan")
        out += [
            ("H1", "hallucination", rate("hallucination", "A0"), rate("hallucination", "A1"), N_ALL, 4,
             f"pilot {model}: hallucination A0 → A1"),
            ("H1", "hallucination", rate("hallucination", "A1"), rate("hallucination", "A2"), N_ALL, 4,
             f"pilot {model}: hallucination A1 → A2"),
            ("H2", "correct", rate("correct", "A0", calc_impact), rate("correct", "A1", calc_impact), N_CALC_IMPACT, 4,
             f"pilot {model}: correct A0 → A1"),
            ("H2", "correct", rate("correct", "A0", calc_impact), rate("correct", "A2", calc_impact), N_CALC_IMPACT, 4,
             f"pilot {model}: correct A0 → A2"),
            ("H4", "refused", rate("refused", "A0", traps), rate("refused", "A2", traps), N_TRAPS, 2,
             f"pilot {model}: trap refusal A0 → A2"),
        ]
    return [c for c in out if not (np.isnan(c[2]) or np.isnan(c[3]))]


def run(contrasts: list[tuple], *, reps_grid: list[int], sd: float, n_sims: int, seed: int) -> list[dict]:
    rng = np.random.default_rng(seed)
    results = []
    for h, outcome, ra, rb, n_items, family, text in contrasts:
        row = {"hypothesis": h, "contrast": text, "rates": f"{ra:.0%} → {rb:.0%}", "questions": n_items,
               "alpha": f"{ALPHA / family:.4f}", "power": {}}
        for reps in reps_grid:
            row["power"][reps] = power_paired(ra, rb, n_items=n_items, reps=reps, sd=sd, n_sims=n_sims,
                                              alpha=ALPHA / family, rng=rng)
        results.append(row)
    return results


def h3_row(*, reps_grid: list[int], sd: float, n_sims: int, seed: int) -> dict:
    rng = np.random.default_rng(seed)
    return {"hypothesis": "H3", "contrast": "vendor gap in correctness 30 pp → 0", "rates": "75%/45% → 85%/85%",
            "questions": N_ALL, "alpha": "0.025 (one-sided)",
            "power": {reps: power_vendor_gap(H3_SESOI, models=("m1", "m2"), n_items=N_ALL, reps=reps, sd=sd,
                                             n_sims=n_sims, rng=rng) for reps in reps_grid}}


def recommend(by_sd: dict[float, list[dict]], reps_grid: list[int]) -> tuple[int | None, str]:
    """The smallest repetition count at which every row reaches the target power at
    every heterogeneity level — or None, naming the weakest contrast."""
    rows = [(sd, r) for sd, rs in by_sd.items() for r in rs]
    levels = ", ".join(f"{sd:g}" for sd in by_sd)
    for reps in reps_grid:
        if all(r["power"][reps] >= TARGET_POWER for _, r in rows):
            sd, weakest = min(rows, key=lambda t: t[1]["power"][reps])
            return reps, (f"**{reps} repetition{'s' if reps != 1 else ''}** — the smallest count at which every smallest effect of "
                          f"interest reaches ≥{TARGET_POWER:.0%} power at the Holm worst case, at every question "
                          f"heterogeneity tested (sd = {levels}). Weakest: {weakest['hypothesis']} · "
                          f"{weakest['contrast']} at sd = {sd:g} ({weakest['power'][reps]:.0%}).")
    last = reps_grid[-1]
    sd, weakest = min(rows, key=lambda t: t[1]["power"][last])
    return None, (f"No repetition count up to {last} reaches {TARGET_POWER:.0%} for every smallest effect of "
                  f"interest at every heterogeneity tested; the weakest is {weakest['hypothesis']} · "
                  f"{weakest['contrast']} at sd = {sd:g} ({weakest['power'][last]:.0%}). Grow that family's "
                  "questions or revise the smallest effect of interest — and say so in the pre-registration.")


def render(rows: list[dict], reps_grid: list[int], title: str) -> str:
    head = ("| Contrast | Rates | Questions | α (Holm worst) | "
            + " | ".join(f"{r} rep{'s' if r != 1 else ''}" for r in reps_grid) + " |")
    lines = [f"### {title}", "", head, "|" + "---|" * (4 + len(reps_grid))]
    for r in rows:
        lines.append(f"| {r['hypothesis']} · {r['contrast']} | {r['rates']} | {r['questions']} | {r['alpha']} | "
                     + " | ".join(f"{r['power'][k]:.0%}" for k in reps_grid) + " |")
    return "\n".join(lines) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pilot", type=Path, help="the pilot's scored.jsonl")
    ap.add_argument("--reps", default="1,2,3")
    ap.add_argument("--sd", default=DEFAULT_SDS,
                    help="question heterogeneity on the logit scale, a comma list; the decision must hold at each")
    ap.add_argument("--sims", type=int, default=400)
    ap.add_argument("--seed", type=int, default=2027)
    ap.add_argument("--out", type=Path, help="write the report (markdown) here")
    ap.add_argument("--questions", type=Path, default=bs_battery_dir() / "subset-100.json",
                    help="the question set (make_subset.py); the study's main run asks subset-100")
    args = ap.parse_args()
    if args.questions:
        use_question_set(args.questions)
    reps_grid = [int(x) for x in args.reps.split(",")]
    sds = [float(x) for x in args.sd.split(",")]

    by_sd = {}
    for sd in sds:
        by_sd[sd] = run(SESOI, reps_grid=reps_grid, sd=sd, n_sims=args.sims, seed=args.seed)
        by_sd[sd].append(h3_row(reps_grid=reps_grid, sd=sd, n_sims=max(100, args.sims // 2), seed=args.seed + 2))
    _, decision = recommend(by_sd, reps_grid)
    report = ["# Power analysis — INCOM 2027\n",
              "*Generated by `scripts/research/power_battery.py "
              + " ".join(f"--{k} {v}" for k, v in (("reps", args.reps), ("sd", args.sd), ("sims", args.sims),
                                                   ("seed", args.seed)))
              + f" --questions {args.questions.name}"
              + "` — do not edit by hand.*\n",
              f"{args.sims} simulated studies per cell ({max(100, args.sims // 2)} for H3); target power "
              f"{TARGET_POWER:.0%}; α = {ALPHA}, Holm-corrected within each hypothesis (worst case shown). "
              f"Questions are fixed by the question set ({N_ALL}; {N_CALC_IMPACT} calculation + impact; {N_TRAPS} "
              "traps that must be declined), so the free choice is the number of repetitions.\n",
              f"**Decision:** {decision}\n"]
    for sd, rows in by_sd.items():
        report.append(render(rows, reps_grid, f"Smallest effects of interest — question heterogeneity sd = {sd:g}"))
    if args.pilot:
        sd = min(sds)
        pilot = run(pilot_contrasts(args.pilot), reps_grid=reps_grid, sd=sd, n_sims=args.sims, seed=args.seed + 1)
        report.append(render(pilot, reps_grid,
                             f"At the pilot's observed rates, sd = {sd:g} (informative only — 20 questions)"))
    text = "\n".join(report)
    if args.out:
        args.out.write_text(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
