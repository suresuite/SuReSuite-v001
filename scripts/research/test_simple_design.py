"""Tests for the simplified design (pre-registration §3.6, §3.8, §3.12).

  python3.13 -m unittest scripts/research/test_simple_design.py
"""
from __future__ import annotations

import json
import sys
import unittest
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import battery_stats as bs  # noqa: E402
import make_subset as ms  # noqa: E402
import score_battery as sb  # noqa: E402


class TheSubset(unittest.TestCase):
    def setUp(self):
        self.battery = {i["id"]: i for i in json.loads((ms.BATTERY / "battery.json").read_text())["items"]}
        self.doc = json.loads(ms.build())

    def test_the_committed_subset_is_what_the_seed_draws(self):
        self.assertEqual(ms.TARGET.read_text(), ms.build())

    def test_twenty_five_per_family_and_half_of_every_template(self):
        ids = self.doc["items"]
        self.assertEqual(len(ids), len(set(ids)), "no question twice")
        self.assertEqual(Counter(self.battery[i]["family"] for i in ids),
                         {"lookup": 25, "calculation": 25, "impact": 25, "trap": 25})
        full = Counter(i["template"] for i in self.battery.values())
        drawn = Counter(self.battery[i]["template"] for i in ids)
        for t, n in full.items():
            self.assertLessEqual(abs(drawn[t] - n / 2), 1, t)

    def test_it_names_the_question_set_it_was_drawn_from(self):
        import hashlib
        self.assertEqual(self.doc["battery_sha256"], hashlib.sha256((ms.BATTERY / "battery.json").read_bytes()).hexdigest())


class ProviderRefusal(unittest.TestCase):
    def setUp(self):
        self.items, self.universe = sb.load_battery()
        self.item = next(iter(self.items.values()))

    def raw(self, arch, error=None, reply="ANSWER: NONE"):
        return {"item_id": self.item["id"], "arch": arch, "model": "gpt-5-mini", "rep": 1,
                "reply": None if error else reply, "error": error}

    def test_a_refused_prompt_is_neither_an_answer_nor_missing(self):
        flagged = "openai request failed (400): Invalid prompt: your prompt was flagged as potentially violating our usage policy"
        rows = sb.score_records([self.raw("A0", flagged), self.raw("A1"), self.raw("A2")], self.items, self.universe)
        self.assertTrue(rows[0]["provider_refused"])
        a0 = bs.completeness(rows)["A0 · gpt-5-mini"]
        self.assertEqual((a0["valid"], a0["provider_refused"], a0["missing"]), (0, 1, 0))

    def test_a_rate_limit_is_missing_not_refused(self):
        rows = sb.score_records([self.raw("A0", "the model provider is rate-limiting — try again shortly"),
                                 self.raw("A1"), self.raw("A2")], self.items, self.universe)
        self.assertFalse(rows[0]["provider_refused"])
        a0 = bs.completeness(rows)["A0 · gpt-5-mini"]
        self.assertEqual((a0["provider_refused"], a0["missing"]), (0, 1))


if __name__ == "__main__":
    unittest.main()
