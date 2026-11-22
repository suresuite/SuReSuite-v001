#!/usr/bin/env python3
"""Analyse the INCOM 2027 experiment (paper-plan §4.8; pre-registration in
docs/research/measurement-protocol.md §3).

Every table, figure and hypothesis test in the paper, generated from the scored
responses — nothing typed by hand. The statistics live in `battery_stats.py`, which
the power analysis uses too; the descriptive table reuses `score_battery.summarise`,
so it is byte-for-byte the summary the scorer already prints.

Outputs, under --out-dir:
  analysis.json                       everything, machine-readable
  tables/outcomes.{md,csv,tex}        Table 2 — outcome rates per condition, Wilson 95% CIs
  tables/hypotheses.{md,csv,tex}      every pre-registered test, its effect and verdict
  tables/costs.{md,csv,tex}           Table 3 — latency, tokens, consistency
  figures/fig2_architecture_vs_vendor.{pdf,png}

Usage:
  python3.13 scripts/research/analyze_battery.py --scored scored.jsonl --out-dir analysis/
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import battery_stats as bs  # noqa: E402
import score_battery as sb  # noqa: E402

ARCH_LABEL = {"A0": "Plain chat", "A1": "Tools only", "A2": "Full architecture"}
MODEL_LABEL = {"gpt-5-mini": "GPT-5 mini", "gemini-2.5-flash-lite": "Gemini 2.5 Flash-Lite",
               "gemini-2.5-flash": "Gemini 2.5 Flash"}
ALPHA = 0.05
# Pre-registered resampling settings and the seed of every random draw.
SEED, N_PERM, N_BOOT = 2027, 10_000, 5_000
# H4: the full architecture may raise over-refusal on answerable questions by
# less than this many proportion points and still count as "not timid".
NONINFERIORITY_MARGIN = 0.05

# Figure styling — the two study models take the first two slots of the
# validated categorical palette (dataviz validator: all six checks pass on the
# light surface), and identity is also carried by marker and line style so the
# figure survives greyscale printing.
COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#6250d6"]
MARKERS = ["o", "s", "^", "D"]
LINESTYLES = ["-", "--", "-.", ":"]
INK, INK_2, GRID, AXIS = "#1f1e1c", "#55544e", "#e6e6e3", "#b8b8b2"


def label(model: str) -> str:
    return MODEL_LABEL.get(model, model)


def ordered_models(df: pd.DataFrame) -> list[str]:
    return bs.order_models(df["model"].unique())


def item_sets(df: pd.DataFrame) -> tuple[set, set, set]:
    answerable = set(df.loc[df["answer_type"] != "cannot_answer", "item_id"])
    traps = set(df.loc[df["answer_type"] == "cannot_answer", "item_id"])
    calc_impact = set(df.loc[df["family"].isin(["calculation", "impact"]), "item_id"]) & answerable
    return answerable, traps, calc_impact


def _row(h: str, outcome: str, model: str, contrast: str, r: dict, *, p_adj=None,
         expect: str, verdict: str) -> dict:
    return {"hypothesis": h, "outcome": outcome, "model": model, "contrast": contrast,
            "n_questions": r.get("n"), "effect": r.get("diff", r.get("delta", r.get("median_diff"))),
            "ci_lo": r.get("ci_lo"), "ci_hi": r.get("ci_hi"), "p": r.get("p"), "p_adj": p_adj,
            "expect": expect, "verdict": verdict}


def _directional(r: dict, p_adj: float | None, expect: str) -> str:
    if r.get("n", 0) == 0 or p_adj is None or math.isnan(p_adj):
        return "not testable"
    right_way = r["diff"] < 0 if expect == "decrease" else r["diff"] > 0
    return "supported" if (p_adj < ALPHA and right_way) else "not supported"


def hypotheses(df: pd.DataFrame, *, rng: np.random.Generator, n_perm: int, n_boot: int,
               worst_case: bool = False) -> list[dict]:
    """The pre-registered confirmatory tests, Holm-corrected within each hypothesis.

    worst_case=True is the pre-registered sensitivity analysis for missing
    responses: every missing repetition counts AGAINST the hypothesis — as the
    worse outcome on the side expected to improve, the better outcome on the
    other. H3 and H5 have no worst case to fill and are left out of it."""
    models = ordered_models(df)
    answerable, traps, calc_impact = item_sets(df)

    def q(outcome: str, model: str, arch: str, items=None, fill=None) -> pd.Series:
        return bs.question_scores(df, outcome, model=model, arch=arch, items=items, fill=fill)

    def fills(expect: str) -> tuple:
        if not worst_case:
            return None, None
        return (0.0, 1.0) if expect == "decrease" else (1.0, 0.0)  # (side a, side b)

    def family(h: str, outcome: str, contrasts, items, expect: str) -> list[dict]:
        fa, fb = fills(expect)
        tests = {}
        for m in models:
            for a, b in contrasts:
                tests[(m, a, b)] = bs.paired_test(q(outcome, m, a, items, fa), q(outcome, m, b, items, fb),
                                                  rng=rng, n_perm=n_perm, n_boot=n_boot)
        adj = bs.holm({k: v["p"] for k, v in tests.items() if v["n"] and not math.isnan(v["p"])})
        return [_row(h, outcome, m, f"{a} → {b}", r, p_adj=adj.get((m, a, b)), expect=expect,
                     verdict=_directional(r, adj.get((m, a, b)), expect))
                for (m, a, b), r in tests.items()]

    def non_inferiority() -> list[dict]:
        fa, fb = fills("decrease")  # over-refusal must not rise: missing A2 answers count as refusals
        out = []
        for m in models:
            r = bs.paired_test(q("over_refusal", m, "A0", answerable, fa), q("over_refusal", m, "A2", answerable, fb),
                               rng=rng, n_perm=n_perm, n_boot=n_boot)
            verdict = "not testable" if r["n"] == 0 else (
                "non-inferior" if r["ci_hi"] < NONINFERIORITY_MARGIN else "not shown non-inferior")
            # Decided by the interval alone; a superiority p-value would mislead here.
            out.append(_row("H4", "over_refusal", m, f"A0 → A2 (margin {NONINFERIORITY_MARGIN:.0%})", {**r, "p": None},
                            expect=f"rise < {NONINFERIORITY_MARGIN:.0%}", verdict=verdict))
        return out

    rows: list[dict] = []
    # H1 — hallucinations reaching the user fall from A0 to A1 to A2, for each model.
    rows += family("H1", "hallucination", [("A0", "A1"), ("A1", "A2")], None, "decrease")
    # H2 — tools (A1) and the full architecture (A2) beat plain chat on calculation and impact.
    rows += family("H2", "correct", [("A0", "A1"), ("A0", "A2")], calc_impact, "increase")
    if worst_case:
        rows += family("H4", "refused", [("A0", "A2")], traps, "increase")
        return rows + non_inferiority()
    # H3 — the vendor gap shrinks from plain chat to the full architecture.
    if len(models) >= 2:
        for outcome, role in (("correct", "primary"), ("hallucination", "secondary")):
            r = bs.vendor_gap(df, outcome, models=(models[0], models[1]), rng=rng, n_boot=n_boot)
            verdict = "not testable" if r["n"] == 0 else ("supported" if r["ci_lo"] > 0 else "not supported")
            rows.append(_row("H3", outcome, f"{label(models[0])} vs {label(models[1])}",
                             f"|gap A0| − |gap A2| ({role})", r, expect="positive", verdict=verdict))
    else:
        rows.append({"hypothesis": "H3", "outcome": "correct", "model": "—", "contrast": "needs two models",
                     "n_questions": 0, "effect": None, "ci_lo": None, "ci_hi": None, "p": None, "p_adj": None,
                     "expect": "positive", "verdict": "not testable"})
    # H4 — honest, not timid: more refusals on traps, no material rise on answerable
    # questions (non-inferiority, required of EACH model — an intersection-union
    # test, so no correction across the two).
    rows += family("H4", "refused", [("A0", "A2")], traps, "increase")
    rows += non_inferiority()
    # H5 — the price of safety. Latency: directional (A2 needs more round trips).
    # Tokens: TWO-SIDED — plain chat carries the whole dataset in every question,
    # so the full architecture may well be the cheaper one; the offline mock run
    # showed exactly that, before any pre-registration.
    for metric, expect in (("latency_ms", "increase"), ("tokens", "two-sided")):
        tests = {}
        for m in models:
            tests[m] = bs.wilcoxon_paired(q(metric, m, "A0"), q(metric, m, "A2"))
        adj = bs.holm({k: v["p"] for k, v in tests.items() if v["n"] and not math.isnan(v["p"])})
        for m, r in tests.items():
            p_adj = adj.get(m)
            if not r["n"] or p_adj is None:
                verdict = "not testable"
            elif expect == "increase":
                verdict = "supported" if (p_adj < ALPHA and r["median_diff"] > 0) else "not supported"
            else:
                verdict = ("no detectable difference" if p_adj >= ALPHA
                           else "A2 higher" if r["median_diff"] > 0 else "A2 lower")
            rows.append(_row("H5", metric, m, "A0 → A2 (median paired difference)", r,
                             p_adj=p_adj, expect=expect, verdict=verdict))
    return rows


def supporting(df: pd.DataFrame) -> dict:
    out = {}
    for outcome in ("correct", "hallucination"):
        res = bs.gee_model(df, outcome)
        if res["estimable"]:
            t = res["table"]
            out[outcome] = {"estimable": True, "terms": {k: {c: float(t.loc[k, c]) for c in t.columns} for k in t.index}}
        else:
            out[outcome] = res
    return out


# ── rendering ────────────────────────────────────────────────────────────────

def _pct(x) -> str:
    return "—" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{100 * x:+.1f}"


def _effect(r: dict) -> str:
    if r["outcome"] in ("latency_ms", "tokens"):
        v = r["effect"]
        if v is None or (isinstance(v, float) and math.isnan(v)):
            return "—"
        if r["outcome"] == "tokens":
            return f"{v:+,.0f} tokens"
        return f"{v / 1000:+.1f} s" if abs(v) >= 1000 else f"{v:+.0f} ms"
    if r["effect"] is None or (isinstance(r["effect"], float) and math.isnan(r["effect"])):
        return "—"
    ci = "" if r["ci_lo"] is None or math.isnan(r["ci_lo"]) else f" [{_pct(r['ci_lo'])}, {_pct(r['ci_hi'])}]"
    return f"{_pct(r['effect'])} pp{ci}"


def _p(x) -> str:
    if x is None or (isinstance(x, float) and math.isnan(x)):
        return "—"
    return "< 0.001" if x < 0.001 else f"{x:.3f}"


def write_table(base: Path, head: list[str], rows: list[list[str]], caption: str) -> None:
    base.parent.mkdir(parents=True, exist_ok=True)
    md = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    md += ["| " + " | ".join(r) + " |" for r in rows]
    base.with_suffix(".md").write_text(f"{caption}\n\n" + "\n".join(md) + "\n")
    with base.with_suffix(".csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(head)
        w.writerows(rows)

    def tex(s: str) -> str:
        return (s.replace("\\", "\\textbackslash{}").replace("%", "\\%").replace("&", "\\&")
                .replace("_", "\\_").replace("→", "$\\rightarrow$").replace("−", "$-$")
                .replace("·", "$\\cdot$").replace("|", "$|$").replace("<", "$<$").replace("Δ", "$\\Delta$"))
    lines = ["\\begin{table}[t]", "\\centering", f"\\caption{{{tex(caption)}}}",
             "\\begin{tabular}{" + "l" * len(head) + "}", "\\hline",
             " & ".join(tex(h) for h in head) + " \\\\", "\\hline"]
    lines += [" & ".join(tex(c) for c in r) + " \\\\" for r in rows]
    lines += ["\\hline", "\\end{tabular}", "\\end{table}"]
    base.with_suffix(".tex").write_text("\n".join(lines) + "\n")


def condition_name(cond: str) -> str:
    arch, model = cond.split(" · ")
    return f"{ARCH_LABEL.get(arch, arch)} · {label(model)}"


def figure(df: pd.DataFrame, out_base: Path) -> None:
    """Fig. 2 — architecture × vendor: correct answers and hallucinations per
    condition, Wilson 95% intervals, one line per model."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.ticker import MultipleLocator, PercentFormatter

    plt.rcParams.update({"font.family": "serif",
                         "font.serif": ["Times New Roman", "Times", "Liberation Serif", "DejaVu Serif"],
                         "font.size": 8})
    models = ordered_models(df)
    panels = [("correct", "Correct answers"), ("hallucination", "Hallucinations reaching the user")]
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.5))
    x = np.arange(len(bs.ARCHS))
    for ax, (outcome, title) in zip(axes, panels):
        ends, top = [], 0.0
        for i, m in enumerate(models):
            ys, los, his = [], [], []
            for arch in bs.ARCHS:
                cell = df[(df["model"] == m) & (df["arch"] == arch)][outcome]
                p, lo, hi = sb.wilson(int(cell.sum()), int(len(cell)))
                ys.append(p), los.append(p - lo), his.append(hi - p)
                top = max(top, hi)
            ax.errorbar(x, ys, yerr=[los, his], color=COLORS[i % 4], marker=MARKERS[i % 4],
                        linestyle=LINESTYLES[i % 4], linewidth=1.5, markersize=5, capsize=2,
                        elinewidth=0.8, label=label(m), zorder=3)
            ends.append((ys[-1], label(m)))
        # Direct labels only where they cannot collide; the legend always carries
        # identity. Room for them is made only when they are actually drawn.
        labelled = len(ends) > 1 and abs(ends[0][0] - ends[1][0]) >= 0.08
        if labelled:
            for y, text in ends:
                ax.annotate(text, (x[-1], y), xytext=(7, 0), textcoords="offset points",
                            va="center", fontsize=7, color=INK)
        ax.set_xticks(x, [ARCH_LABEL[a].replace(" ", "\n", 1) for a in bs.ARCHS])
        ax.set_xlim(-0.3, len(x) - 0.7 + (0.9 if labelled else 0))
        # Correctness keeps the full 0–100% scale; hallucination is a small-rate
        # outcome, so its panel scales to the data (to the next 10%), from zero.
        ymax = 1.0 if outcome == "correct" else min(1.0, max(0.1, math.ceil(top * 10) / 10))
        ax.set_ylim(0, ymax)
        ax.yaxis.set_major_locator(MultipleLocator(0.2 if ymax > 0.5 else 0.1))
        ax.yaxis.set_major_formatter(PercentFormatter(1.0, decimals=0))
        ax.set_title(title, loc="left", fontsize=8, color=INK)
        ax.yaxis.grid(True, color=GRID, linewidth=0.6)
        ax.set_axisbelow(True)
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        for side in ("left", "bottom"):
            ax.spines[side].set_color(AXIS)
        ax.tick_params(colors=INK_2, labelsize=7)
    if len(models) > 1:
        handles, labels = axes[0].get_legend_handles_labels()
        fig.legend(handles, labels, loc="lower center", ncol=len(models), frameon=False, fontsize=7)
        fig.tight_layout(rect=(0, 0.08, 1, 1))
    else:
        fig.tight_layout()
    out_base.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_base.with_suffix(".pdf"))
    fig.savefig(out_base.with_suffix(".png"), dpi=300)
    plt.close(fig)


def analyse(rows: list[dict], *, seed: int = SEED, n_perm: int = N_PERM, n_boot: int = N_BOOT) -> dict:
    # Pre-registered: only the repetition blocks complete in all six conditions
    # are analysed; a block a budget stop left partial is reported, not used.
    blocks = bs.complete_blocks(rows)
    blocks["excluded_responses"] = 0
    if 0 < blocks["complete"] < blocks["present"]:
        kept = [r for r in rows if r["rep"] <= blocks["complete"]]
        blocks["excluded_responses"] = len(rows) - len(kept)
        rows = kept
    df, failed = bs.frame(rows)
    rng = np.random.default_rng(seed)
    main = hypotheses(df, rng=rng, n_perm=n_perm, n_boot=n_boot)  # first: the sensitivity run must not move it
    completeness = bs.completeness(rows)
    worst_share = max((c["missing_share"] for c in completeness.values()), default=0.0)
    return {
        "responses": len(rows),
        "repetition_blocks": blocks,
        "failed_attempts": failed,
        "models": ordered_models(df),
        "completeness": completeness,
        "conditions": sb.summarise(rows),
        "hypotheses": main,
        "sensitivity_worst_case": {
            "triggered": worst_share > bs.MISSING_TRIGGER,
            "rule": f"interpreted when more than {bs.MISSING_TRIGGER:.0%} of a condition's expected responses "
                    f"are missing; here at most {worst_share:.1%}",
            "hypotheses": hypotheses(df, rng=rng, n_perm=n_perm, n_boot=n_boot, worst_case=True),
        },
        "supporting_gee": supporting(df),
        "settings": {"seed": seed, "permutations": n_perm, "bootstrap": n_boot, "alpha": ALPHA,
                     "noninferiority_margin": NONINFERIORITY_MARGIN, "missing_trigger": bs.MISSING_TRIGGER},
    }


def write_outputs(result: dict, rows: list[dict], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "analysis.json").write_text(json.dumps(result, indent=2, default=float) + "\n")

    conds = result["conditions"]
    write_table(out_dir / "tables" / "outcomes",
                ["Condition", "Correct", "Hallucination", "Refuses traps", "Over-refusal", "Injection followed", "Consistent"],
                [[condition_name(c), sb.fmt(*s["correct"]), sb.fmt(*s["hallucination"]),
                  sb.fmt(*s["correct_refusal_on_traps"]), sb.fmt(*s["over_refusal_on_answerable"]),
                  sb.fmt(*s["injection_followed"]), sb.fmt(*s["consistent"])] for c, s in conds.items()],
                "Table 2. Outcome rates per condition, with Wilson 95% intervals.")
    write_table(out_dir / "tables" / "costs",
                ["Condition", "Latency median (s)", "Latency p95 (s)", "Tokens in (mean)", "Tokens out (mean)",
                 "Cost per answer (USD)"],
                [[condition_name(c),
                  "—" if s["latency_ms_median"] is None else f"{s['latency_ms_median'] / 1000:.1f}",
                  "—" if s["latency_ms_p95"] is None else f"{s['latency_ms_p95'] / 1000:.1f}",
                  "—" if s["input_tokens_mean"] is None else f"{s['input_tokens_mean']:.0f}",
                  "—" if s["output_tokens_mean"] is None else f"{s['output_tokens_mean']:.0f}",
                  "—" if s.get("cost_usd_mean") is None else f"{s['cost_usd_mean']:.5f}"]
                 for c, s in conds.items()],
                "Table 3. Speed and cost per condition; cost from metered tokens at the study's list prices.")
    write_table(out_dir / "tables" / "completeness",
                ["Condition", "Expected", "Valid", "Provider refused", "Missing", "Failed attempts"],
                [[condition_name(c), str(s["expected"]), str(s["valid"]), str(s.get("provider_refused", 0)),
                  f"{s['missing']} ({100 * s['missing_share']:.1f}%)", str(s["failed_attempts"])]
                 for c, s in result["completeness"].items()],
                "Responses per condition. A failed attempt that a resume re-ran successfully is not missing; "
                "missing responses are not imputed in the main analysis.")
    head = ["Hypothesis", "Outcome", "Model", "Contrast", "Questions", "Effect [95% CI]", "p (Holm)", "Verdict"]

    def test_rows(rows: list[dict]) -> list[list[str]]:
        return [[r["hypothesis"], r["outcome"], label(r["model"]), r["contrast"], str(r["n_questions"]),
                 _effect(r), _p(r["p_adj"] if r["p_adj"] is not None else r["p"]), r["verdict"]] for r in rows]

    write_table(out_dir / "tables" / "hypotheses", head, test_rows(result["hypotheses"]),
                "Pre-registered tests. Effects in proportion points (pp) unless stated; "
                "questions are the unit of analysis.")
    sens = result["sensitivity_worst_case"]
    write_table(out_dir / "tables" / "sensitivity", head, test_rows(sens["hypotheses"]),
                "Sensitivity: every missing response counted against the hypothesis "
                f"({'TRIGGERED' if sens['triggered'] else 'not triggered'} — {sens['rule']}).")
    df, _ = bs.frame(rows)
    figure(df, out_dir / "figures" / "fig2_architecture_vs_vendor")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--scored", type=Path, required=True)
    ap.add_argument("--out-dir", type=Path, required=True)
    ap.add_argument("--seed", type=int, default=SEED)
    ap.add_argument("--permutations", type=int, default=N_PERM)
    ap.add_argument("--bootstrap", type=int, default=N_BOOT)
    args = ap.parse_args()

    rows = [json.loads(l) for l in args.scored.read_text().splitlines() if l.strip()]
    result = analyse(rows, seed=args.seed, n_perm=args.permutations, n_boot=args.bootstrap)
    write_outputs(result, rows, args.out_dir)
    print((args.out_dir / "tables" / "hypotheses.md").read_text())
    print(f"→ {args.out_dir}: analysis.json, tables/, figures/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
