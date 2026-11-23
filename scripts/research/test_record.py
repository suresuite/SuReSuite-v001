#!/usr/bin/env python3
"""Tests for the study's record (record_tools.py) and for the complete-blocks rule.

fixtures/chained/ was written by the real runner (run_battery.ts, offline mock):
raw.jsonl and cassette.jsonl by a recording run, replay.jsonl by a replay of it.
So these tests also hold the TypeScript writer and the Python verifier to the
same chain rule.

Run:  python3.13 -m unittest scripts/research/test_record.py
"""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import analyze_battery as ab  # noqa: E402
import battery_stats as bs  # noqa: E402
import record_tools as rt  # noqa: E402
import score_battery as sb  # noqa: E402

CHAINED = HERE / "fixtures" / "chained"


class TheChain(unittest.TestCase):
    def test_the_runners_record_verifies(self):
        result = rt.verify([CHAINED / "raw.jsonl", CHAINED / "cassette.jsonl"])
        self.assertTrue(result["intact"], result["problems"])
        self.assertEqual([c["lines"] for c in result["chains"]], [6, 14])

    def test_an_edited_line_breaks_the_chain_after_it(self):
        lines = (CHAINED / "raw.jsonl").read_text().splitlines()
        rec = json.loads(lines[2])
        rec["reply"] = "ANSWER: something else"
        lines[2] = json.dumps(rec, ensure_ascii=False)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "raw.jsonl"
            p.write_text("\n".join(lines) + "\n")
            problems = rt.verify_chain(p)["problems"]
            self.assertEqual(problems, ["line 4: the chain is broken here — prev_sha256 does not match line 3"])

    def test_a_dropped_line_is_found(self):
        lines = (CHAINED / "raw.jsonl").read_text().splitlines()
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "raw.jsonl"
            p.write_text("\n".join(lines[:1] + lines[2:]) + "\n")
            self.assertEqual(len(rt.verify_chain(p)["problems"]), 1)

    def test_an_unchained_file_is_named_as_such(self):
        problems = rt.verify_chain(HERE / "fixtures" / "mock_planted.raw.jsonl")["problems"]
        self.assertIn("not a chained record", problems[0])

    def test_a_manifest_catches_a_changed_file(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            shutil.copy(CHAINED / "raw.jsonl", folder / "raw.jsonl")
            (folder / "manifest.json").write_text(json.dumps({"files": {"raw.jsonl": rt.sha256_file(folder / "raw.jsonl")}}))
            self.assertTrue(rt.verify([folder])["intact"])
            with (folder / "raw.jsonl").open("a") as f:
                f.write("\n")
            self.assertIn("raw.jsonl: changed since the manifest was written", rt.verify([folder])["problems"])


class TheReplay(unittest.TestCase):
    def test_the_replay_reproduces_the_live_record(self):
        result = rt.replay_check(CHAINED / "raw.jsonl", CHAINED / "replay.jsonl")
        self.assertTrue(result["reproduced"])
        self.assertEqual((result["compared"], result["identical"]), (6, 6))

    def test_a_different_reply_is_a_difference(self):
        lines = (CHAINED / "replay.jsonl").read_text().splitlines()
        rec = json.loads(lines[0])
        rec["reply"] = rec["reply"] + " (edited)"
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "replay.jsonl"
            p.write_text("\n".join([json.dumps(rec)] + lines[1:]) + "\n")
            result = rt.replay_check(CHAINED / "raw.jsonl", p)
            self.assertFalse(result["reproduced"])
            self.assertEqual(result["differences"][0]["fields"], ["reply"])


class Spend(unittest.TestCase):
    def test_spend_counts_answers_and_retried_failures_per_provider(self):
        rows = [{"model": "gpt-5-mini", "cost_usd": 0.002, "runner_retry": {"cost_usd": 0.001}},
                {"model": "gpt-5-mini", "cost_usd": 0.003, "runner_retry": None},
                {"model": "gemini-2.5-flash", "cost_usd": 0.004}]
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "raw.jsonl"
            p.write_text("".join(json.dumps(r) + "\n" for r in rows))
            totals = rt.spend([p])
            self.assertAlmostEqual(totals["openai"], 0.006)
            self.assertAlmostEqual(totals["gemini"], 0.004)


class CompleteBlocks(unittest.TestCase):
    def rows(self) -> list[dict]:
        items, universe = sb.load_battery()
        raw = [json.loads(l) for l in (HERE / "fixtures" / "mock_planted.raw.jsonl").read_text().splitlines() if l.strip()]
        one = sb.score_records(raw, items, universe)
        # Repetition 2 exists for every condition but is cut short under A2 (a budget stop).
        two = [{**r, "rep": 2} for r in one if not (r["arch"] == "A2" and r["item_id"] > "L")]
        return one + two

    def test_a_partial_block_is_reported_and_left_out(self):
        rows = self.rows()
        blocks = bs.complete_blocks(rows)
        self.assertEqual((blocks["complete"], blocks["present"]), (1, 2))
        self.assertLess(blocks["share_by_block"][2], bs.BLOCK_COMPLETE_SHARE)
        result = ab.analyse(rows, n_perm=2_000, n_boot=200)
        self.assertEqual(result["repetition_blocks"]["complete"], 1)
        self.assertGreater(result["repetition_blocks"]["excluded_responses"], 0)
        self.assertEqual(result["responses"], 72)  # repetition 1 only

    def test_the_threshold_is_the_studys(self):
        self.assertEqual(bs.BLOCK_COMPLETE_SHARE, sb.load_study()["block_complete_share"])
        self.assertAlmostEqual(bs.MISSING_TRIGGER, 1 - bs.BLOCK_COMPLETE_SHARE)


if __name__ == "__main__":
    unittest.main()
