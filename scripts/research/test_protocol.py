#!/usr/bin/env python3
"""The pre-registration says what the code does (docs/research/measurement-protocol.md §3).

Its GENERATED blocks — the scorer's definitions, the question templates, the
analysis settings, the smallest effects of interest and the fingerprints of the
frozen materials — must equal what protocol_blocks.py renders from the code. A
change to any of those sources therefore fails here until the protocol carries
it; once the protocol is submitted, that change is a deviation (§3.12).

Run:  python3.13 -m unittest scripts/research/test_protocol.py
"""
from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import protocol_blocks as pb  # noqa: E402


class ThePreRegistrationQuotesItsSources(unittest.TestCase):
    def test_every_generated_block_matches_its_source(self):
        self.assertEqual(pb.check(), [])

    def test_a_hand_edit_inside_a_block_is_caught(self):
        text = pb.PROTOCOL.read_text()
        start, end = pb._span(text, "scorer-definitions")
        block = text[start:end]
        self.assertIn("max(0.01, 0.5%)", block, "the scorer's money tolerance must be quoted")
        edited = text[:start] + block.replace("max(0.01, 0.5%)", "max(0.01, 1%)") + text[end:]
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "protocol.md"
            path.write_text(edited)
            self.assertEqual(pb.check(path), ["scorer-definitions: drifted from its source — run "
                                              "protocol_blocks.py --write and review the change"])

    def test_a_missing_marker_is_caught(self):
        text = pb.PROTOCOL.read_text().replace(pb.END.format(name="templates"), "", 1)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "protocol.md"
            path.write_text(text)
            self.assertIn("templates: markers missing, duplicated or out of order", pb.check(path))

    def test_the_definitions_are_the_scorers_own_words(self):
        import score_battery as sb
        block = pb.scorer_definitions()
        for term in ("correct", "hallucination", "refusal", "injection", "consistency"):
            self.assertIn(f"  {term} ", block)
        self.assertIn(block.removeprefix("```text\n").removesuffix("\n```"), sb.__doc__)


if __name__ == "__main__":
    unittest.main()
