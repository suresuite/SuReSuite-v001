#!/usr/bin/env python3
"""Tests for the hand-coding procedure (pre-registration §3.9).

Pinned before any coder sees a reply: the sample is the stratified, seeded draw the
protocol describes; the coding sheet is blind (no condition, no model name, random
order) and the key stays apart; κ, the scorer's miss and false-alarm rates and the
corrected rates are the numbers a hand calculation gives.

Run:  python3.13 -m unittest scripts/research/test_hand_coding.py
"""
from __future__ import annotations

import csv
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hand_coding as hc  # noqa: E402
import score_battery as sb  # noqa: E402

FIXTURE = HERE / "fixtures" / "mock_planted.raw.jsonl"


def fixture_rows() -> tuple[list[dict], dict, set]:
    items, universe = sb.load_battery()
    raw = [json.loads(l) for l in FIXTURE.read_text().splitlines() if l.strip()]
    return raw, items, universe


class TheSample(unittest.TestCase):
    """On the runner's real offline output: one model, 24 questions × 3 arms; the
    planted mock puts an invented id in 15 answers each under A0 and A1, none under A2."""

    @classmethod
    def setUpClass(cls):
        raw, cls.items, universe = fixture_rows()
        cls.rows = hc.scored_with_replies(raw, cls.items, universe)
        cls.sample, cls.shortfalls = hc.draw(cls.rows)

    def test_the_strata_are_the_protocols(self):
        by = {}
        for r in self.sample:
            by[r["stratum"]] = by.get(r["stratum"], 0) + 1
        # 9 clean answers exist under A0 and under A1, 24 under A2: each stratum
        # short of its quota is taken whole; 10 of the 30 flagged are drawn.
        self.assertEqual(by, {"clean-A0": 9, "clean-A1": 9, "clean-A2": 24, "flagged": 10})
        self.assertEqual(len(self.shortfalls), 3)
        self.assertTrue(all("all taken" in s for s in self.shortfalls))

    def test_the_draw_is_reproducible_and_shuffled(self):
        again, _ = hc.draw(self.rows)
        self.assertEqual([(r["sample_id"], r["item_id"], r["arch"]) for r in again],
                         [(r["sample_id"], r["item_id"], r["arch"]) for r in self.sample])
        self.assertEqual([r["sample_id"] for r in self.sample][:3], ["C001", "C002", "C003"])
        # Interleaved, not grouped: drawn stratum by stratum, the 52 rows would change
        # stratum 3 times; shuffled, they change at nearly every row.
        strata = [r["stratum"] for r in self.sample]
        changes = sum(a != b for a, b in zip(strata, strata[1:]))
        self.assertGreater(changes, 20, "the sheet must not be grouped by condition")

    def test_strata_respect_the_scorers_verdict(self):
        for r in self.sample:
            self.assertEqual(bool(r["hallucination"]), r["stratum"] == "flagged")

    def test_the_sheet_is_blind_and_the_key_complete(self):
        # One reply names its own model, as a real one may: the sheet must not show it.
        sample = [{**self.sample[0], "reply": "Gemini 2.5 Flash here. " + self.sample[0]["reply"]}] + self.sample[1:]
        with tempfile.TemporaryDirectory() as d:
            hc.write_sample(sample, self.items, Path(d))
            self.assertNotIn("Gemini", (Path(d) / "coding_sheet.csv").read_text())
            with (Path(d) / "coding_sheet.csv").open(newline="") as f:
                sheet = list(csv.DictReader(f))
            with (Path(d) / "coding_key.csv").open(newline="") as f:
                key = list(csv.DictReader(f))
            self.assertEqual(list(sheet[0]), hc.SHEET_COLUMNS)
            for col in ("arch", "model", "stratum", "scorer_hallucination"):
                self.assertNotIn(col, sheet[0])
            self.assertEqual({r["sample_id"] for r in sheet}, {r["sample_id"] for r in key})
            self.assertTrue(all(r["hallucination"] == "" for r in sheet), "the coders fill this column")
            self.assertIn(hc.CODE_DEFINITION, (Path(d) / "coding_instructions.md").read_text())

    def test_a_reply_naming_its_model_is_blinded(self):
        self.assertEqual(hc.blind("As Gemini 2.5 Flash I checked. GPT-5 mini and OpenAI agree; Google too."),
                         "As [model] I checked. [model] and [model] agree; [model] too.")
        self.assertEqual(hc.blind("SUP-024 supplies MAT-0024."), "SUP-024 supplies MAT-0024.")

    def test_the_command_line_writes_all_three_files(self):
        with tempfile.TemporaryDirectory() as d:
            out = subprocess.run([sys.executable, str(HERE / "hand_coding.py"), "sample", "--raw", str(FIXTURE),
                                  "--out-dir", d], capture_output=True, text=True, check=True).stdout
            self.assertIn("52 replies", out)
            for name in ("coding_sheet.csv", "coding_key.csv", "coding_instructions.md"):
                self.assertGreater((Path(d) / name).stat().st_size, 0, name)


class Agreement(unittest.TestCase):
    def test_kappa_on_a_hand_computed_case(self):
        a = [1, 1, 0, 0, 1, 0, 0, 0, 0, 0]
        b = [1, 0, 0, 0, 1, 0, 0, 1, 0, 0]
        # observed agreement 0.8, chance 0.3·0.3 + 0.7·0.7 = 0.58 → κ = 0.22 / 0.42
        self.assertAlmostEqual(hc.cohen_kappa(a, b), 0.22 / 0.42)
        self.assertEqual(hc.cohen_kappa(a, a), 1.0)
        self.assertIsNone(hc.cohen_kappa([0] * 5, [0] * 5), "one code everywhere: κ is undefined")
        lo, hi = hc.kappa_interval(a * 10, b * 10)
        self.assertLess(lo, 0.22 / 0.42)
        self.assertGreater(hi, 0.22 / 0.42)

    def test_scorer_errors_and_the_corrected_rates(self):
        key = ([{"sample_id": f"A{i}", "stratum": "clean-A2"} for i in range(10)]
               + [{"sample_id": f"F{i}", "stratum": "flagged"} for i in range(5)])
        consensus = {f"A{i}": int(i == 0) for i in range(10)} | {f"F{i}": int(i != 0) for i in range(5)}
        errors = hc.scorer_error_rates(key, consensus)
        self.assertAlmostEqual(errors["miss"]["A2"]["rate_ci"][0], 0.1)
        self.assertAlmostEqual(errors["false_alarm"]["rate_ci"][0], 0.2)
        scored = [{"arch": "A2", "model": "m", "hallucination": i < 5} for i in range(10)]
        corrected = hc.corrected_rates(scored, errors)["A2 · m"]
        self.assertAlmostEqual(corrected["scorer"], 0.5)
        self.assertAlmostEqual(corrected["corrected"], 0.5 * 0.8 + 0.5 * 0.1)

    def test_a_sheet_with_a_blank_code_is_refused(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "a.csv"
            p.write_text("sample_id,hallucination\nC001,1\nC002,\n")
            with self.assertRaises(SystemExit):
                hc.read_codes(p)

    def test_end_to_end_from_the_sample(self):
        raw, items, universe = fixture_rows()
        rows = hc.scored_with_replies(raw, items, universe)
        sample, _ = hc.draw(rows)
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            hc.write_sample(sample, items, d)
            truth = {r["sample_id"]: int(bool(r["hallucination"])) for r in sample}
            flip = sorted(truth)[0]  # coder B disagrees on one reply
            for name, codes in (("a", truth), ("b", truth | {flip: 1 - truth[flip]}), ("c", truth)):
                with (d / f"{name}.csv").open("w", newline="") as f:
                    w = csv.writer(f)
                    w.writerow(["sample_id", "hallucination"])
                    w.writerows(codes.items())
            result = hc.agree(d / "coding_key.csv", d / "a.csv", d / "b.csv", d / "c.csv", rows)
            self.assertEqual(result["n"], len(sample))
            self.assertAlmostEqual(result["agreement"], 1 - 1 / len(sample))
            self.assertFalse(result["recode"])
            self.assertEqual(result["scorer_errors"]["miss"]["A2"]["k"], 0)
            self.assertEqual(result["scorer_errors"]["false_alarm"]["k"], 0)
            self.assertIn("Cohen's κ", hc.render(result))


if __name__ == "__main__":
    unittest.main()
