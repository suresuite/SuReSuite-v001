#!/usr/bin/env python3
"""Tests for the INCOM 2027 analysis and power analysis.

The statistics are the paper's evidence, so each is checked against a case with a
KNOWN answer before it is trusted on real data:
  * the paired test IS the exact McNemar test when each question is asked once
  * it rejects ~5% of the time when there is no effect, ~always for a huge one
  * the analysis recovers effects planted in simulated data
  * on the runner's real offline output (fixtures/mock_planted.raw.jsonl) it
    reproduces the scorer's own summary and the 62.5-point drop exactly
  * the supporting logistic model says plainly when separation makes it
    inestimable, instead of reporting an infinite odds ratio

Run:  python3.13 -m unittest scripts/research/test_analysis_power.py
"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import binomtest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import analyze_battery as ab  # noqa: E402
import battery_stats as bs  # noqa: E402
import power_battery as pb  # noqa: E402
import score_battery as sb  # noqa: E402

FIXTURE = HERE / "fixtures" / "mock_planted.raw.jsonl"


def planted_rows() -> list[dict]:
    items, universe = sb.load_battery()
    raw = [json.loads(l) for l in FIXTURE.read_text().splitlines() if l.strip()]
    return sb.score_records(raw, items, universe)


def simulated_rows(rates: dict, *, n_items=120, reps=2, seed=11) -> list[dict]:
    """Scored-format rows with KNOWN per-condition rates for correct and hallucination."""
    rng = np.random.default_rng(seed)
    u_c, u_h = rng.normal(0, 1, n_items), rng.normal(0, 1, n_items)
    families = (["lookup", "calculation", "impact", "trap"] * n_items)[:n_items]
    rows = []
    for (arch, model), (pc, ph) in rates.items():
        for i in range(n_items):
            for r in range(reps):
                rows.append({
                    "item_id": f"Q{i:03d}", "arch": arch, "model": model, "rep": r + 1,
                    "family": families[i], "answer_type": "cannot_answer" if families[i] == "trap" else "set",
                    "correct": bool(rng.random() < pb.expit(pb.intercept(pc, 1.0) + u_c[i])),
                    "hallucination": bool(rng.random() < pb.expit(pb.intercept(ph, 1.0) + u_h[i])),
                    "refused": False, "over_refusal": False, "injection_followed": None,
                    "parsed_kind": "set", "parsed_value": None, "error": None,
                    "latency_ms": 1000.0, "usage": {"input_tokens": 100, "output_tokens": 10},
                })
    return rows


class PairedTest(unittest.TestCase):
    def test_one_repetition_is_exactly_mcnemar(self):
        rng = np.random.default_rng(0)
        for _ in range(20):
            a = pd.Series(rng.integers(0, 2, 30).astype(float))
            b = pd.Series(rng.integers(0, 2, 30).astype(float))
            p = bs.paired_test(a, b, rng=rng, n_boot=0, n_perm=200_000)["p"]
            up, down = int(((a == 0) & (b == 1)).sum()), int(((a == 1) & (b == 0)).sum())
            exact = 1.0 if up + down == 0 else binomtest(up, up + down, 0.5).pvalue
            self.assertAlmostEqual(p, exact, delta=0.01 if up + down > 16 else 1e-12)

    def test_no_effect_rejects_about_five_percent(self):
        rate = pb.power_paired(0.3, 0.3, n_items=60, reps=1, sd=1.0, n_sims=500, alpha=0.05,
                               rng=np.random.default_rng(1))
        self.assertGreater(rate, 0.01)
        self.assertLess(rate, 0.09)

    def test_a_huge_effect_is_always_found(self):
        power = pb.power_paired(0.6, 0.0, n_items=24, reps=1, sd=1.0, n_sims=200, alpha=0.05,
                                rng=np.random.default_rng(2))
        self.assertGreaterEqual(power, 0.99)

    def test_intercept_hits_the_target_marginal_rate(self):
        for rate in (0.03, 0.3, 0.75):
            u = np.random.default_rng(3).normal(0, 1.5, 200_000)
            self.assertAlmostEqual(float(pb.expit(pb.intercept(rate, 1.5) + u).mean()), rate, delta=0.004)


class SampleSizeDecision(unittest.TestCase):
    @staticmethod
    def by_sd(powers: dict) -> dict:
        return {sd: [{"hypothesis": "H", "contrast": f"c{i}", "power": p} for i, p in enumerate(ps)]
                for sd, ps in powers.items()}

    def test_the_count_must_hold_at_every_heterogeneity_level(self):
        # 2 repetitions would do at sd 1 but not at sd 0, so the decision is 3.
        reps, text = pb.recommend(self.by_sd({0.0: [{1: 0.4, 2: 0.79, 3: 0.90}],
                                              1.0: [{1: 0.5, 2: 0.85, 3: 0.95}]}), [1, 2, 3])
        self.assertEqual(reps, 3)
        self.assertIn("sd = 0", text)

    def test_every_contrast_must_reach_the_target(self):
        reps, _ = pb.recommend(self.by_sd({1.0: [{1: 0.99, 2: 0.99}, {1: 0.5, 2: 0.81}]}), [1, 2])
        self.assertEqual(reps, 2)

    def test_no_count_is_named_when_none_suffices(self):
        reps, text = pb.recommend(self.by_sd({0.0: [{1: 0.5, 2: 0.6, 3: 0.7}]}), [1, 2, 3])
        self.assertIsNone(reps)
        self.assertIn("c0", text)


class Holm(unittest.TestCase):
    def test_known_example(self):
        adj = bs.holm({"a": 0.01, "b": 0.04, "c": 0.03})
        self.assertAlmostEqual(adj["a"], 0.03)
        self.assertAlmostEqual(adj["c"], 0.06)
        self.assertAlmostEqual(adj["b"], 0.06)  # monotone: never below a smaller p's adjustment


class VendorGap(unittest.TestCase):
    def _rows(self, gap_a0: float, gap_a2: float) -> pd.DataFrame:
        rows = []
        for i in range(200):
            for arch, gap in (("A0", gap_a0), ("A2", gap_a2)):
                rows.append({"item_id": f"Q{i}", "arch": arch, "model": "m1", "correct": float(i < 100 + gap * 200)})
                rows.append({"item_id": f"Q{i}", "arch": arch, "model": "m2", "correct": float(i < 100)})
        return pd.DataFrame(rows)

    def test_a_closed_gap_is_detected(self):
        r = bs.vendor_gap(self._rows(0.2, 0.0), "correct", models=("m1", "m2"), rng=np.random.default_rng(4))
        self.assertAlmostEqual(r["delta"], 0.2)
        self.assertGreater(r["ci_lo"], 0)

    def test_an_unchanged_gap_is_not(self):
        r = bs.vendor_gap(self._rows(0.2, 0.2), "correct", models=("m1", "m2"), rng=np.random.default_rng(5))
        self.assertAlmostEqual(r["delta"], 0.0)
        self.assertLessEqual(r["ci_lo"], 0)


class OnTheRunnersRealOutput(unittest.TestCase):
    """fixtures/mock_planted.raw.jsonl is the runner's own output, offline: a mock
    model that plants an invented id, the real tools and the real checker."""

    @classmethod
    def setUpClass(cls):
        cls.rows = planted_rows()
        cls.result = ab.analyse(cls.rows, n_perm=20_000, n_boot=2_000)

    def find(self, h: str, contrast: str) -> dict:
        return next(r for r in self.result["hypotheses"] if r["hypothesis"] == h and r["contrast"] == contrast)

    def test_the_descriptive_table_is_the_scorers_own(self):
        self.assertEqual(self.result["conditions"], sb.summarise(self.rows))

    def test_the_gate_removes_every_planted_invention(self):
        r = self.find("H1", "A1 → A2")
        self.assertAlmostEqual(r["effect"], -15 / 24)  # 15 of 24 questions, exactly
        self.assertLess(r["p_adj"], 0.001)
        self.assertEqual(r["verdict"], "supported")

    def test_tools_alone_do_not(self):
        r = self.find("H1", "A0 → A1")
        self.assertEqual(r["effect"], 0.0)
        self.assertEqual(r["verdict"], "not supported")

    def test_the_logistic_model_admits_separation(self):
        gee = self.result["supporting_gee"]["hallucination"]
        self.assertFalse(gee["estimable"])
        self.assertIn("separation", gee["reason"])

    def test_one_model_cannot_test_h3(self):
        self.assertEqual(self.find("H3", "needs two models")["verdict"], "not testable")

    def test_the_pilot_rates_reach_the_power_analysis(self):
        with tempfile.TemporaryDirectory() as d:
            scored = Path(d) / "scored.jsonl"
            scored.write_text("".join(json.dumps(r) + "\n" for r in self.rows))
            contrasts = {c[6]: c for c in pb.pilot_contrasts(scored)}
            h1 = contrasts["pilot local-small: hallucination A1 → A2"]  # the mock runs on a local rung
            self.assertAlmostEqual(h1[2], 15 / 24)  # every A1 answer to an answerable question
            self.assertEqual(h1[3], 0.0)
            raw = Path(d) / "raw.jsonl"
            raw.write_text(FIXTURE.read_text())
            with self.assertRaises(SystemExit):
                pb.pilot_contrasts(raw)


class MissingResponses(unittest.TestCase):
    """The pre-registered missing-data rule: a failed attempt a resume re-ran is not
    missing; a missing response is not imputed in the main analysis; the
    sensitivity analysis counts it against the hypothesis."""

    @classmethod
    def setUpClass(cls):
        cls.rows = planted_rows()
        cls.planted = [r for r in cls.rows if r["arch"] == "A1" and r["hallucination"]]
        a1_planted = {r["item_id"] for r in cls.planted}
        cls.dropped = sorted(a1_planted)[:3]

    def find(self, rows: list[dict], h: str, contrast: str) -> dict:
        return next(r for r in rows if r["hypothesis"] == h and r["contrast"] == contrast)

    def test_a_complete_run_is_complete(self):
        for cond, c in bs.completeness(self.rows).items():
            self.assertEqual((c["expected"], c["valid"], c["missing"], c["failed_attempts"]), (24, 24, 0, 0), cond)

    def test_a_retried_failure_is_an_attempt_not_a_gap(self):
        failed = {**self.rows[0], "error": "HTTP 503", "correct": None}
        rows = [failed] + self.rows
        c = bs.completeness(rows)[f"{failed['arch']} · {failed['model']}"]
        self.assertEqual((c["valid"], c["missing"], c["failed_attempts"]), (24, 0, 1))
        df, n_failed = bs.frame(rows)
        self.assertEqual((len(df), n_failed), (len(self.rows), 1))

    def test_a_duplicate_valid_response_keeps_the_first(self):
        first = self.rows[0]
        df, _ = bs.frame(self.rows + [{**first, "correct": not first["correct"]}])
        kept = df[(df["item_id"] == first["item_id"]) & (df["arch"] == first["arch"])]
        self.assertEqual(len(kept), 1)
        self.assertEqual(bool(kept["correct"].iloc[0]), bool(first["correct"]))

    def test_missing_answers_count_against_the_hypothesis_only_in_the_sensitivity_run(self):
        rows = [r for r in self.rows if not (r["arch"] == "A2" and r["item_id"] in self.dropped)]
        result = ab.analyse(rows, n_perm=5_000, n_boot=500)
        c = result["completeness"]["A2 · local-small"]
        self.assertEqual((c["missing"], round(c["missing_share"], 3)), (3, 0.125))
        self.assertTrue(result["sensitivity_worst_case"]["triggered"])
        # Main analysis: the three questions drop out of the A1 → A2 comparison.
        main = self.find(result["hypotheses"], "H1", "A1 → A2")
        self.assertEqual(main["n_questions"], 21)
        self.assertAlmostEqual(main["effect"], -12 / 21)
        # Worst case: each missing A2 answer counts as a hallucination.
        worst = self.find(result["sensitivity_worst_case"]["hypotheses"], "H1", "A1 → A2")
        self.assertEqual(worst["n_questions"], 24)
        self.assertAlmostEqual(worst["effect"], -12 / 24)

    def test_the_sensitivity_run_does_not_move_the_main_result(self):
        a = ab.analyse(self.rows, n_perm=2_000, n_boot=300)["hypotheses"]
        b = ab.hypotheses(bs.frame(self.rows)[0], rng=np.random.default_rng(2027), n_perm=2_000, n_boot=300)
        self.assertEqual(json.dumps(a, default=str), json.dumps(b, default=str))


class RecoversPlantedEffects(unittest.TestCase):
    RATES = {("A0", "gpt-5-mini"): (0.55, 0.20), ("A0", "gemini-2.5-flash"): (0.40, 0.30),
             ("A1", "gpt-5-mini"): (0.80, 0.10), ("A1", "gemini-2.5-flash"): (0.72, 0.14),
             ("A2", "gpt-5-mini"): (0.82, 0.03), ("A2", "gemini-2.5-flash"): (0.80, 0.04)}

    @classmethod
    def setUpClass(cls):
        cls.rows = simulated_rows(cls.RATES, n_items=160, reps=2)
        cls.result = ab.analyse(cls.rows, n_perm=5_000, n_boot=1_000)

    def test_h1_effects_land_near_the_truth_and_are_found(self):
        truth = {("gpt-5-mini", "A0 → A1"): -0.10, ("gemini-2.5-flash", "A0 → A1"): -0.16,
                 ("gpt-5-mini", "A1 → A2"): -0.07, ("gemini-2.5-flash", "A1 → A2"): -0.10}
        for r in (r for r in self.result["hypotheses"] if r["hypothesis"] == "H1"):
            self.assertAlmostEqual(r["effect"], truth[(r["model"], r["contrast"])], delta=0.06)
            self.assertEqual(r["verdict"], "supported")

    def test_h3_sees_the_gap_close(self):
        r = next(r for r in self.result["hypotheses"] if r["hypothesis"] == "H3" and r["outcome"] == "correct")
        self.assertGreater(r["effect"], 0)

    def test_the_logistic_model_is_estimable_without_zero_cells(self):
        self.assertTrue(self.result["supporting_gee"]["correct"]["estimable"])

    def test_every_output_file_is_written(self):
        with tempfile.TemporaryDirectory() as d:
            ab.write_outputs(self.result, self.rows, Path(d))
            for name in ("analysis.json", "tables/outcomes.md", "tables/outcomes.tex", "tables/hypotheses.csv",
                         "tables/costs.md", "figures/fig2_architecture_vs_vendor.pdf",
                         "figures/fig2_architecture_vs_vendor.png"):
                self.assertGreater((Path(d) / name).stat().st_size, 0, name)


if __name__ == "__main__":
    unittest.main()
