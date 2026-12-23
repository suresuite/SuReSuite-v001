#!/usr/bin/env python3
"""What "Replay this quarter" should show: the seven ladder arms of the demo
project, run through the platform's own path.

    python3 scripts/control_tower_project/replay.py            # write the file
    python3 scripts/control_tower_project/replay.py --check    # fail if out of date

Each arm is `platform.json`'s coordination settings (the lab's `ladderArms` over
`scenario.json`) on `dataset.json` under `platform.json`'s policy snapshot, mapped
by `sim_worker.local.project_data_from_snapshots` → `scsim.io.from_project_data`,
the same two calls a worker run makes, and run by scsim. The result is
docs/research/control-tower-replay.json: per arm, the numbers a finished replay
shows, each with its 95 % interval, plus how the replay differs from the study.

Needs scsim and sim-worker importable (pip install -e scsim -e sim-worker).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "scsim" / "scripts"))
sys.path.insert(0, str(ROOT / "sim-worker"))

import study_control_tower as study  # noqa: E402
from scsim import ENGINE_VERSION  # noqa: E402
from scsim.core.engine import run_scenario  # noqa: E402
from scsim.io import from_project_data  # noqa: E402
from sim_worker.local import project_data_from_snapshots, run_from_snapshots  # noqa: E402

OUT = ROOT / "docs" / "research" / "control-tower-replay.json"
TABLES = ("suppliers", "materials", "products", "customers", "bom", "inbound", "outbound")


def load(name: str) -> dict:
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def scenario_row(coordination: dict) -> dict:
    """The scenario row of one arm, as the Replay button stores it."""
    row = {k: v for k, v in load("scenario.json").items() if k not in ("_about", "differences_from_study")}
    row["recovery_overrides"] = dict(row["recovery_overrides"], coordination=coordination)
    return row


def mapped(coordination: dict):
    """One arm through the platform's mapper: (Scenario, warnings)."""
    plat, data = load("platform.json"), load("dataset.json")
    tables = {k: data[k] for k in TABLES}
    res = from_project_data(project_data_from_snapshots(
        {"schema_version": 3, "inputs": tables}, plat["policy"], scenario_row(coordination)))
    return res.scenario, res.warnings


ROW_KPIS = ("fill_rate", "revenue", "lost_sales_value", "cost_of_resilience")


def run_row(coordination: dict) -> dict:
    """What the finished run's row holds for one arm: the worker's own shaping
    (`sim_worker.run_shape.build_run_update`) of the same computation."""
    plat, data = load("platform.json"), load("dataset.json")
    out = run_from_snapshots({"schema_version": 3, "inputs": {k: data[k] for k in TABLES}},
                             plat["policy"], scenario_row(coordination))
    u = out["run_update"]
    return {"aggregate_kpis": {k: u["aggregate_kpis"][k] for k in ROW_KPIS},
            "ci_half_widths": {k: u["ci_half_widths"][k] for k in ROW_KPIS},
            "rep_count_done": u["rep_count_done"]}


def kpis(sc) -> dict[str, np.ndarray]:
    res = run_scenario(sc)
    out = {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in study.KEYS}
    out["net"] = out["revenue"] - (out["cost_of_resilience"] - out["lost_sales_value"])
    return out


def build() -> dict:
    plat = load("platform.json")
    runs = {a["key"]: kpis(mapped(a["coordination"])[0]) for a in plat["arms"]}
    base = runs["static"]
    arms, prev = [], None
    for a in plat["arms"]:
        r = runs[a["key"]]
        arms.append({
            "key": a["key"], "suffix": a["suffix"],
            "fill": study.stat(r["fill_rate"], 4),
            "key_fill": study.stat(r["cp_key_fill_rate"], 4),
            "lost_sales": study.stat(r["lost_sales_value"], 0),
            "revenue": study.stat(r["revenue"], 0),
            "cost_of_resilience": study.stat(r["cost_of_resilience"], 0),
            "net": study.stat(r["net"], 0),
            "net_vs_static": None if a["key"] == "static" else study.delta(r["net"], base["net"], 0),
            "net_vs_previous": None if prev is None else study.delta(r["net"], prev["net"], 0),
            "fill_vs_previous": None if prev is None else study.delta(r["fill_rate"], prev["fill_rate"], 4),
            "plans_tested": study.stat(r["cp_rehearsals"], 1),
            "plans_switched": study.stat(r["cp_rehearsal_switches"], 1),
            "run_row": run_row(a["coordination"]),
        })
        prev = r
    scenario = load("scenario.json")
    return {
        "generated_by": "scripts/control_tower_project/replay.py",
        "engine_version": ENGINE_VERSION,
        "seed": scenario["seed"],
        "replications": scenario["replications"],
        "measured_weeks": 52,
        "differences_from_study": scenario["differences_from_study"],
        "arms": arms,
    }


def main() -> int:
    text = json.dumps(build(), ensure_ascii=False, indent=1, allow_nan=False) + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            print(f"✗ {OUT.relative_to(ROOT)} is stale — run scripts/control_tower_project/replay.py")
            return 1
        print(f"✓ {OUT.relative_to(ROOT)} matches the engine")
        return 0
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
