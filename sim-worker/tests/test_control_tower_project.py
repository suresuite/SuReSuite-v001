"""The control-tower demo project runs the study's quarter, and differs from the
study in exactly the ways the screen says.

`scripts/control_tower_project` is the study's network (scsim/scripts/
study_control_tower.py) written as a platform project: upload files, policy edits
and a scenario row. "Replay this quarter" on /demo/control-tower lands it and runs
the lab's seven ladder arms. This test holds three things:

  1. the project's files are current with the study script;
  2. each arm, mapped the way a worker run maps it, is the study's scenario for
     that arm with the DECLARED differences applied and nothing else — compared
     on results, replication by replication, to the last digit;
  3. the published replay numbers (docs/research/control-tower-replay.json) are
     what that path produces.

A difference nobody declared fails (2), and the screen's list is read from the
same file the test reads (`scenario.json` → `differences_from_study`).
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "scripts" / "control_tower_project"
sys.path.insert(0, str(PROJECT))
sys.path.insert(0, str(ROOT / "scsim" / "scripts"))

import replay  # noqa: E402
import study_control_tower as study  # noqa: E402
from scsim.core.engine import run_scenario  # noqa: E402

PLATFORM = replay.load("platform.json")
SCENARIO = replay.load("scenario.json")
SCORES = SCENARIO["recovery_overrides"]["coordination"]["nexus_scores"]
STUDY_ARMS = study.ladder(SCORES)
ARMS = list(zip(PLATFORM["arms"], STUDY_ARMS))
REPS = 4  # identity is per replication under common random numbers; four is enough to show it
KPIS = ("fill_rate", "lost_sales_value", "revenue", "cost_of_resilience", "cp_key_fill_rate",
        "cp_overtime", "cp_pushed_out", "cp_pulled_in", "cp_rehearsals", "cp_prep_spend_estimate")


def few(sc):
    return sc.model_copy(update={"settings": sc.settings.model_copy(update={"model_seeds": REPS})})


def results(sc) -> dict[str, np.ndarray]:
    res = run_scenario(few(sc))
    return {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in KPIS}


def study_with_declared_differences(platform_arm: dict, cp):
    """The study's scenario for one arm, changed in the declared ways only."""
    st = study.scenario(study.WORLDS[0], cp)
    # window: the platform measures 52 weeks · detection: it notices the same week
    settings = st.settings.model_copy(update={"analysis_window": 52, "detection_lag_weeks": 0})
    # outage: 99.9 % instead of 100 %
    pct = SCENARIO["disruption_schedule"][0]["magnitude_pct"]
    events = [e.model_copy(update={"capacity_factor": (100.0 - pct) / 100.0}) for e in st.events]
    policies = dict(st.policies)
    if "coordinated_planning" in policies:
        c = dict(policies["coordinated_planning"])
        c.pop("competing_buyers")  # rival: a project cannot hold one
        # the lab's ladder keeps the scenario's customer forecast in every agent arm;
        # the study adds it with the customer levers. Shown below to change nothing.
        if platform_arm["coordination"].get("demand_signals") and platform_arm["coordination"]["enabled"]:
            c["demand_signals"] = study.DEMAND_SIGNAL
        policies["coordinated_planning"] = c
    return st.model_copy(update={"settings": settings, "events": events, "policies": policies})


def test_the_declared_differences_are_the_four_on_screen():
    assert [d["key"] for d in SCENARIO["differences_from_study"]] == ["rival", "window", "detection", "outage"]
    for d in SCENARIO["differences_from_study"]:
        assert d["study"] and d["replay"] and d["words"]


def test_the_project_files_are_current_with_the_study():
    out = subprocess.run([sys.executable, str(PROJECT / "build_dataset.py"), "--check"],
                         capture_output=True, text=True)
    assert out.returncode == 0, out.stdout + out.stderr


def test_the_ladder_is_the_studys_seven_arms_in_order():
    assert [a["key"] for a in PLATFORM["arms"]] == list(study.ARM_KEYS)
    assert len(STUDY_ARMS) == len(PLATFORM["arms"])


@pytest.mark.parametrize("platform_arm,study_arm", ARMS, ids=[a["key"] for a in PLATFORM["arms"]])
def test_an_arm_is_the_studys_with_the_declared_differences_only(platform_arm, study_arm):
    mapped, warnings = replay.mapped(platform_arm["coordination"])
    assert not [w for w in warnings if w.level == "error"]
    got = results(mapped)
    want = results(study_with_declared_differences(platform_arm, study_arm[1]))
    for k in KPIS:
        assert np.array_equal(got[k], want[k], equal_nan=True), (platform_arm["key"], k, got[k], want[k])


@pytest.mark.parametrize("key", ["agents_v1", "prepare", "internal"])
def test_carrying_the_customer_forecast_early_changes_nothing(key):
    """In these arms no agent can act on the customer's forecast, so the ladder's
    keeping it (where the study leaves it out) is not a fifth difference."""
    platform_arm, study_arm = next(p for p in ARMS if p[0]["key"] == key)
    with_signal = study_with_declared_differences(platform_arm, study_arm[1])
    c = dict(with_signal.policies["coordinated_planning"])
    c.pop("demand_signals")
    without = with_signal.model_copy(update={"policies": dict(with_signal.policies, coordinated_planning=c)})
    a, b = results(with_signal), results(without)
    for k in KPIS:
        assert np.array_equal(a[k], b[k], equal_nan=True), (key, k)


def test_the_mapped_scenario_has_the_studys_structure():
    mapped, _ = replay.mapped(PLATFORM["arms"][-1]["coordination"])
    st = study.scenario(study.WORLDS[0], STUDY_ARMS[-1][1])
    net, ref = mapped.network, st.network
    assert [s.id for s in net.suppliers] == [s.id for s in ref.suppliers]
    assert [(s.id, s.capacity_per_week) for s in net.suppliers] == [(s.id, s.capacity_per_week) for s in ref.suppliers]
    assert [(m.id, m.cost) for m in net.materials] == [(m.id, m.cost) for m in ref.materials]
    assert ([(p.id, p.unit_price, p.demand_mode, p.demand_cv, p.demand_model, p.production_capacity) for p in net.products]
            == [(p.id, p.unit_price, p.demand_mode, p.demand_cv, p.demand_model, p.production_capacity) for p in ref.products])
    assert ([(b.product_id, b.material_id, b.rate) for b in net.bom] == [(b.product_id, b.material_id, b.rate) for b in ref.bom])
    assert ([(l.supplier_id, l.material_id, l.cost, l.lead_time_weeks) for l in net.supplier_links]
            == [(l.supplier_id, l.material_id, l.cost, l.lead_time_weeks) for l in ref.supplier_links])
    assert (mapped.settings.project_seed, mapped.settings.horizon, mapped.settings.model_seeds,
            mapped.settings.warmup_end) == (study.SEED, study.HORIZON, study.REPS, study.WARMUP)
    assert [(e.target_id, e.start, e.duration) for e in mapped.events] == [(e.target_id, e.start, e.duration) for e in st.events]
    assert ([(d.product_id, d.customer_id, d.start_week, d.duration_weeks, d.factor) for d in mapped.demand_shocks]
            == [(d.product_id, d.customer_id, d.start_week, d.duration_weeks, d.factor) for d in st.demand_shocks])


def test_the_published_replay_numbers_are_current():
    out = subprocess.run([sys.executable, str(PROJECT / "replay.py"), "--check"], capture_output=True, text=True)
    assert out.returncode == 0, out.stdout + out.stderr
