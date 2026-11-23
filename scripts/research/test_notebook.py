"""Tests for the INCOM 2027 report notebook and its worked example.

  python3.13 -m unittest scripts/research/test_notebook.py

1. The committed .ipynb is exactly what its percent-format source builds.
2. A project read through the SuReSuite API is compared with the tutorial data
   in the fields the questions are computed from, and only those: equal when
   they are equal, and named, field for field, when they are not.
3. The whole notebook executes in cache mode with no key and no network, checks
   both bundled records, and (where Deno is installed) replays them exactly.
"""
from __future__ import annotations

import copy
import shutil
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_notebook as bn  # noqa: E402
import make_demo as md  # noqa: E402

try:
    import nbformat
    from nbclient import NotebookClient
    import ipykernel  # noqa: F401
    HAVE_JUPYTER = True
except ImportError:
    HAVE_JUPYTER = False


def api_snapshot() -> dict:
    """The tutorial data shaped as the /v1 API returns a dataset version: an
    `inputs` block holding what a run reads (no display names, the lane and
    bill-of-materials tables under their snapshot names, numbers as JSON)."""
    t = md.read_tables()
    return {"schema_version": 2, "inputs": {
        "suppliers": [{"supplier_id": r["supplier_id"], "capacity_per_week": 150, "reliability_score": 1}
                      for r in t["suppliers"]],
        "materials": [{"material_id": r["material_id"], "cost": 1, "moq": 1} for r in t["materials"]],
        "products": [{"product_id": r["product_id"], "sell_price": 60} for r in t["products"]],
        "inbound": [{"plant_name": "Plant", "lead_time_unit": "week", **r} for r in t["inbound_logistics"]],
        "bom": [dict(r) for r in t["bom"]],
        "customers": [],
    }}


class Build(unittest.TestCase):
    def test_the_committed_notebook_is_what_its_source_builds(self):
        self.assertTrue(bn.TARGET.exists(), "run build_notebook.py and commit the .ipynb")
        self.assertEqual(bn.TARGET.read_text(), bn.build(), "run build_notebook.py and commit the .ipynb")

    def test_markdown_cells_lose_their_comment_marks_and_code_cells_keep_theirs(self):
        cells = bn.cells("# %% [markdown]\n# # Title\n#\n# text\n\n# %%\n# a comment\nx = 1\n")
        self.assertEqual([c["cell_type"] for c in cells], ["markdown", "code"])
        self.assertEqual("".join(cells[0]["source"]), "# Title\n\ntext")
        self.assertEqual("".join(cells[1]["source"]), "# a comment\nx = 1")


class PlatformComparison(unittest.TestCase):
    def setUp(self):
        self.tutorial = md.read_tables()

    def test_the_tutorial_read_through_the_api_matches(self):
        self.assertEqual(md.differences(self.tutorial, md.tables_from_snapshot(api_snapshot())), [])

    def test_numbers_returned_as_text_still_match(self):
        snap = api_snapshot()
        for r in snap["inputs"]["inbound"]:
            r["unit_price"], r["volume"] = f"{r['unit_price']}.0", str(r["volume"])
        self.assertEqual(md.differences(self.tutorial, md.tables_from_snapshot(snap)), [])

    def test_a_changed_price_is_named(self):
        snap = api_snapshot()
        snap["inputs"]["inbound"][0]["unit_price"] = 21
        gaps = md.differences(self.tutorial, md.tables_from_snapshot(snap))
        self.assertEqual(len(gaps), 1)
        self.assertIn("inbound_logistics", gaps[0])
        self.assertIn("missing", gaps[0])
        self.assertIn("not in the tutorial", gaps[0])

    def test_an_extra_supplier_and_a_missing_bom_row_are_named(self):
        snap = api_snapshot()
        snap["inputs"]["suppliers"].append({"supplier_id": "S-NEW"})
        snap["inputs"]["bom"].pop()
        gaps = md.differences(self.tutorial, md.tables_from_snapshot(snap))
        self.assertEqual([g.split(" ")[0] for g in gaps], ["suppliers", "bom"])
        self.assertIn("S-NEW", gaps[0])

    def test_fields_no_question_reads_are_not_compared(self):
        snap = api_snapshot()
        snap["inputs"]["suppliers"][0]["capacity_per_week"] = 999
        snap["inputs"]["inbound"][0]["plant_name"] = "Elsewhere"
        self.assertEqual(md.differences(self.tutorial, md.tables_from_snapshot(snap)), [])

    def test_an_empty_project_is_not_the_tutorial(self):
        gaps = md.differences(self.tutorial, md.tables_from_snapshot({"inputs": {}}))
        self.assertEqual(len(gaps), len(md.QUESTION_FIELDS))

    def test_a_snapshot_without_an_inputs_block_is_read_as_one(self):
        flat = copy.deepcopy(api_snapshot()["inputs"])
        self.assertEqual(md.differences(self.tutorial, md.tables_from_snapshot(flat)), [])


@unittest.skipUnless(HAVE_JUPYTER, "needs nbformat, nbclient and ipykernel (scripts/research/requirements.txt)")
class Executes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        nb = nbformat.reads(bn.build(), as_version=4)
        NotebookClient(nb, timeout=600, kernel_name="python3",
                       resources={"metadata": {"path": str(bn.TARGET.parent)}}).execute()
        cls.cells = [c for c in nb.cells if c.cell_type == "code"]
        cls.text = "\n".join(cls._text(o) for c in cls.cells for o in c.get("outputs", []))

    @staticmethod
    def _text(o) -> str:
        if o.output_type == "stream":
            return o.text
        if o.output_type == "error":
            return f"ERROR {o.ename}: {o.evalue}"
        data = o.get("data", {})
        return data.get("text/markdown") or data.get("text/plain") or ""

    def test_every_cell_runs(self):
        errors = [o for c in self.cells for o in c.get("outputs", []) if o.output_type == "error"]
        self.assertEqual(errors, [], "\n".join(f"{o.ename}: {o.evalue}" for o in errors))

    def test_it_runs_in_cache_mode_and_checks_both_records(self):
        self.assertIn("mode: cache", self.text)
        self.assertEqual(self.text.count("the record is intact"), 2)
        self.assertNotIn("NOT INTACT", self.text)

    def test_the_full_architecture_stops_the_invented_word_code(self):
        # The bundled worked example: the mock invents M-CHIP in every answerable
        # reply; tools alone deliver it, the checker (which learns word-code ids
        # since 22 Nov 2026) asks for a corrected reply each time.
        self.assertIn("**11 of 14** plain-chat answers, **11 of 14** with tools only, and **0 of 14** "
                      "with the full architecture, whose checker asked for a corrected reply 11 times", self.text)

    def test_it_rebuilds_the_papers_tables_and_figure(self):
        report = bn.TARGET.parent / "_work" / "report" / "study-mock"
        for f in ("tables/outcomes.csv", "tables/hypotheses.csv", "figures/fig2_architecture_vs_vendor.png"):
            self.assertTrue((report / f).is_file(), f)
        self.assertIn("72 responses", self.text)

    @unittest.skipUnless(shutil.which("deno"), "the replay needs Deno")
    def test_both_records_replay_exactly(self):
        self.assertIn("42 of 42 answers came out exactly as recorded", self.text)
        self.assertIn("72 of 72 answers came out exactly as recorded", self.text)
        self.assertNotIn("NOT reproduced", self.text)


if __name__ == "__main__":
    unittest.main()
