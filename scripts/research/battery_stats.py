#!/usr/bin/env python3
"""Shared statistics for the INCOM 2027 study (paper-plan §4.8; pre-registration in
docs/research/measurement-protocol.md §3).

ONE implementation of every test, used by BOTH the analysis (`analyze_battery.py`)
and the power analysis (`power_battery.py`) — so the sample size is computed for
exactly the test the paper reports.

THE UNIT OF ANALYSIS IS THE QUESTION. Each question is asked under every condition,
so each question is its own control. A question's score in a condition is the mean
of the binary outcome over its repetitions (0, 1/3, 2/3 or 1 with three). Questions
are independent units; repetitions of one question are not, which is why they are
averaged rather than counted as separate observations.

WHY NOT A LOGISTIC MODEL AS THE PRIMARY ANALYSIS. The full architecture is designed
to drive hallucinations to zero. A logistic model — mixed-effects or not — cannot
estimate an effect when one condition has no events: the odds ratio is infinite
(separation), and the model fails exactly where the effect is strongest. The
primary tests below work with zeros:

  paired_test     mean per-question difference between two conditions, a bootstrap
                  95% CI over questions, and a two-sided sign-flip randomisation
                  p-value. With one repetition this IS the exact McNemar test.
  vendor_gap      H3: is the gap between the two models smaller under the full
                  architecture than under plain chat?  Δ = |gap A0| − |gap A2|,
                  bootstrap CI over questions (conservative near zero).
  wilcoxon_paired H5: latency and tokens, paired by question.
  holm            family-wise correction within each hypothesis.

A clustered logistic model (GEE, exchangeable, clustered by question) is reported
as SUPPORTING evidence whenever it can be estimated, and says plainly when it
cannot.
"""
from __future__ import annotations

import functools
import itertools
import json
from pathlib import Path

import numpy as np
import pandas as pd

import score_battery as _sb

ARCHS = ("A0", "A1", "A2")
# Fixed colour/order slots: colour follows the model, never its rank.
STUDY_MODELS = ("gpt-5-mini", "gemini-2.5-flash-lite")
# One response = one question × condition × repetition.
KEY = ["item_id", "arch", "model", "rep"]
# Pre-registered (study.json): a repetition block counts as complete when every
# condition has at least this share of its questions validly answered in it; and
# the worst-case sensitivity analysis is interpreted when more than the rest is
# missing in any condition. One number, two uses.
BLOCK_COMPLETE_SHARE = float(_sb.load_study()["block_complete_share"])
MISSING_TRIGGER = round(1 - BLOCK_COMPLETE_SHARE, 6)
# The sign-flip p-value is computed exactly (all 2^k sign patterns) up to this
# many non-zero paired differences, by Monte Carlo above it.
EXACT_MAX = 16


def load_scored(path: Path | str) -> tuple[pd.DataFrame, int]:
    """Scored responses, provider errors removed (and counted — never scored as wrong)."""
    rows = [json.loads(l) for l in Path(path).read_text().splitlines() if l.strip()]
    return frame(rows)


def _failed(df: pd.DataFrame) -> pd.Series:
    if "error" not in df:
        return pd.Series(False, index=df.index)
    return df["error"].notna() & (df["error"].astype(str) != "None")


def frame(rows: list[dict]) -> tuple[pd.DataFrame, int]:
    """The valid responses, one per key, and the number of failed attempts.
    A failed attempt that a resume later re-ran successfully leaves one valid row;
    should a key ever hold two valid rows (the runner prevents it), the first
    recorded is kept."""
    df = pd.DataFrame(rows)
    failed = _failed(df)
    ok = df[~failed].copy()
    ok = ok[~ok.duplicated(subset=KEY, keep="first")]
    for col in ("correct", "hallucination", "refused", "over_refusal"):
        if col in ok:
            ok[col] = ok[col].astype(bool)
    if "usage" in ok:
        ok["tokens"] = ok["usage"].map(
            lambda u: (u or {}).get("input_tokens", 0) + (u or {}).get("output_tokens", 0) if isinstance(u, dict) else np.nan)
    return ok.reset_index(drop=True), int(failed.sum())


def order_models(present) -> list[str]:
    """The study's models in their fixed order, then any others alphabetically."""
    present = list(present)
    return [m for m in STUDY_MODELS if m in present] + sorted(m for m in present if m not in STUDY_MODELS)


def design(df: pd.DataFrame) -> tuple[list[str], int]:
    """The design, read from the data: every question seen, and repetitions 1..R."""
    return sorted(df["item_id"].unique()), int(df["rep"].max())


def completeness(rows: list[dict]) -> dict:
    """Per condition: the responses the design expects, the valid ones, the missing
    ones, and the failed attempts behind them (a failed attempt a resume re-ran
    successfully is an attempt, not a missing response)."""
    df = pd.DataFrame(rows)
    failed = _failed(df)
    items, reps = design(df)
    expected = len(items) * reps
    out = {}
    for arch in [a for a in ARCHS if a in set(df["arch"])]:
        for model in order_models(df["model"].unique()):
            sel = (df["arch"] == arch) & (df["model"] == model)
            valid = len(df[sel & ~failed].drop_duplicates(subset=KEY))
            # A prompt the provider refused before any model answered is neither
            # an answer nor missing data (§3.8): it is reported on its own.
            refused_keys = set()
            if "provider_refused" in df:
                ref = df[sel & failed & (df["provider_refused"] == True)]  # noqa: E712
                ok_keys = set(map(tuple, df[sel & ~failed][KEY].values))
                refused_keys = set(map(tuple, ref[KEY].values)) - ok_keys
            missing = expected - valid - len(refused_keys)
            out[f"{arch} · {model}"] = {"expected": expected, "valid": valid, "provider_refused": len(refused_keys),
                                        "missing": missing,
                                        "missing_share": missing / expected if expected else 0.0,
                                        "failed_attempts": int((sel & failed).sum())}
    return out


def complete_blocks(rows: list[dict], share: float = BLOCK_COMPLETE_SHARE) -> dict:
    """The repetition blocks the confirmatory analysis uses. The runner sends
    repetition 1 of every question under every condition, then repetition 2, and
    so on; a run stopped by its budget therefore ends inside one block. Block r
    counts when every condition has at least `share` of the questions answered
    validly in it, and the analysis uses blocks 1..R up to the first that does
    not. R = 0 (not even the first block complete) leaves every response in,
    and says so."""
    df = pd.DataFrame(rows)
    if df.empty:
        return {"complete": 0, "present": 0, "share_by_block": {}}
    valid = df[~_failed(df)].drop_duplicates(subset=KEY)
    n_items = df["item_id"].nunique()
    conditions = [(a, m) for a in ARCHS if a in set(df["arch"]) for m in order_models(df["model"].unique())]
    complete, share_by_block = 0, {}
    for rep in sorted(int(r) for r in df["rep"].unique()):
        block = valid[valid["rep"] == rep]
        worst = min(block[(block["arch"] == a) & (block["model"] == m)]["item_id"].nunique() / n_items
                    for a, m in conditions)
        share_by_block[rep] = worst
        if worst >= share and rep == complete + 1:
            complete = rep
    return {"complete": complete, "present": int(df["rep"].max()), "share_by_block": share_by_block}


def question_scores(df: pd.DataFrame, outcome: str, *, model: str, arch: str,
                    items: set[str] | None = None, fill: float | None = None) -> pd.Series:
    """One score per question in one condition: the mean over its repetitions.

    With `fill`, every MISSING repetition of every question in the design counts
    as `fill` (0 or 1) — the worst-case sensitivity analysis, which fills each
    side of a contrast against the hypothesis."""
    sel = df[(df["model"] == model) & (df["arch"] == arch)]
    if items is not None:
        sel = sel[sel["item_id"].isin(items)]
    if fill is None:
        return sel.groupby("item_id")[outcome].mean().astype(float)
    all_items, reps = design(df)
    wanted = [i for i in all_items if items is None or i in items]
    agg = sel.groupby("item_id")[outcome].agg(["sum", "count"]).reindex(wanted, fill_value=0)
    return ((agg["sum"].astype(float) + fill * (reps - agg["count"])) / reps).astype(float)


@functools.lru_cache(maxsize=None)
def _sign_matrix(k: int) -> np.ndarray:
    """Every ±1 sign pattern of length k (2^k rows) — built once per k."""
    return np.array(list(itertools.product((-1.0, 1.0), repeat=k)))


def _signflip_p(nonzero: np.ndarray, n_perm: int, rng: np.random.Generator) -> float:
    """Two-sided sign-flip randomisation p-value for the sum of paired differences.
    Exact enumeration up to EXACT_MAX non-zero differences; Monte Carlo (with
    the +1 correction) above that."""
    k = len(nonzero)
    if k == 0:
        return 1.0
    observed = abs(nonzero.sum())
    if k <= EXACT_MAX:
        sums = np.abs(_sign_matrix(k) @ nonzero)
        return float(np.mean(sums >= observed - 1e-12))
    signs = rng.choice((-1.0, 1.0), size=(n_perm, k))
    sums = np.abs(signs @ nonzero)
    return float((np.sum(sums >= observed - 1e-12) + 1) / (n_perm + 1))


def paired_test(a: pd.Series, b: pd.Series, *, rng: np.random.Generator,
                n_perm: int = 10_000, n_boot: int = 5_000) -> dict:
    """Condition b minus condition a, per question. Returns the mean difference
    (in proportion points), its bootstrap 95% CI over questions, and the two-sided
    sign-flip p-value. Questions missing from either side are dropped."""
    common = a.index.intersection(b.index)
    d = (b.loc[common] - a.loc[common]).to_numpy(float)
    n = len(d)
    if n == 0:
        return {"n": 0, "diff": float("nan"), "ci_lo": float("nan"), "ci_hi": float("nan"),
                "p": float("nan"), "nonzero": 0}
    nonzero = d[d != 0]
    out = {"n": n, "diff": float(d.mean()), "p": _signflip_p(nonzero, n_perm, rng), "nonzero": int(len(nonzero))}
    if n_boot:
        means = d[rng.integers(0, n, size=(n_boot, n))].mean(axis=1)
        out["ci_lo"], out["ci_hi"] = (float(x) for x in np.percentile(means, [2.5, 97.5]))
    else:
        out["ci_lo"] = out["ci_hi"] = float("nan")
    return out


def vendor_gap(df: pd.DataFrame, outcome: str, *, models: tuple[str, str], rng: np.random.Generator,
               arch_from: str = "A0", arch_to: str = "A2", items: set[str] | None = None,
               n_boot: int = 5_000) -> dict:
    """H3. The per-question gap between the two models under `arch_from` and under
    `arch_to`; Δ = |mean gap from| − |mean gap to|. Positive Δ: the architecture
    made the result less dependent on the vendor. The bootstrap of an absolute
    mean is biased upward near zero, which shrinks Δ — conservative for H3."""
    m1, m2 = models

    def gaps(arch: str) -> pd.Series:
        return (question_scores(df, outcome, model=m1, arch=arch, items=items)
                - question_scores(df, outcome, model=m2, arch=arch, items=items))

    g_from, g_to = gaps(arch_from).dropna(), gaps(arch_to).dropna()
    common = g_from.index.intersection(g_to.index)
    a, b = g_from.loc[common].to_numpy(float), g_to.loc[common].to_numpy(float)
    n = len(common)
    if n == 0:
        return {"n": 0, "gap_from": float("nan"), "gap_to": float("nan"), "delta": float("nan"),
                "ci_lo": float("nan"), "ci_hi": float("nan")}
    idx = rng.integers(0, n, size=(n_boot, n))
    boot = np.abs(a[idx].mean(axis=1)) - np.abs(b[idx].mean(axis=1))
    lo, hi = np.percentile(boot, [2.5, 97.5])
    return {"n": n, "gap_from": float(a.mean()), "gap_to": float(b.mean()),
            "delta": float(abs(a.mean()) - abs(b.mean())), "ci_lo": float(lo), "ci_hi": float(hi)}


def wilcoxon_paired(a: pd.Series, b: pd.Series) -> dict:
    """b minus a, paired by question: median difference and Wilcoxon signed-rank p."""
    from scipy.stats import wilcoxon

    common = a.dropna().index.intersection(b.dropna().index)
    d = (b.loc[common] - a.loc[common]).to_numpy(float)
    if len(d) == 0:
        return {"n": 0, "median_diff": float("nan"), "p": float("nan")}
    p = 1.0 if np.all(d == 0) else float(wilcoxon(d).pvalue)
    return {"n": int(len(d)), "median_diff": float(np.median(d)), "p": p}


def holm(pvals: dict[str, float]) -> dict[str, float]:
    """Holm–Bonferroni adjusted p-values within one family of tests."""
    ordered = sorted(pvals.items(), key=lambda kv: kv[1])
    m, running, out = len(ordered), 0.0, {}
    for i, (key, p) in enumerate(ordered):
        running = max(running, min(1.0, (m - i) * p))
        out[key] = running
    return out


def gee_model(df: pd.DataFrame, outcome: str) -> dict:
    """SUPPORTING analysis: logistic GEE, outcome ~ architecture × model (+ family),
    exchangeable correlation clustered by question, robust standard errors. Returns
    odds ratios when estimable; otherwise the reason, stated plainly."""
    import statsmodels.api as sm
    import statsmodels.formula.api as smf

    data = df[["item_id", "arch", "model", "family", outcome]].copy()
    data["y"] = data[outcome].astype(int)
    cells = data.groupby(["arch", "model"])["y"].agg(["sum", "count"])
    degenerate = cells[(cells["sum"] == 0) | (cells["sum"] == cells["count"])]
    if len(degenerate):
        names = ", ".join(f"{a}·{m}" for a, m in degenerate.index)
        return {"estimable": False,
                "reason": f"{names}: no events or only events, so the odds ratio there is infinite (separation)"}
    terms = ["C(arch, Treatment('A0'))"]
    if data["model"].nunique() > 1:
        terms = ["C(arch, Treatment('A0')) * C(model)"]
    if data["family"].nunique() > 1:
        terms.append("C(family)")
    try:
        fit = smf.gee("y ~ " + " + ".join(terms), groups="item_id", data=data,
                      family=sm.families.Binomial(), cov_struct=sm.cov_struct.Exchangeable()).fit()
    except Exception as e:  # noqa: BLE001 — report, never crash the analysis
        return {"estimable": False, "reason": f"model failed to fit: {e}"}
    ci = fit.conf_int()
    table = pd.DataFrame({"odds_ratio": np.exp(fit.params), "ci_lo": np.exp(ci[0]),
                          "ci_hi": np.exp(ci[1]), "p": fit.pvalues})
    return {"estimable": True, "table": table}
