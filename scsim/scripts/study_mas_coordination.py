# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Study: multi-agent coordinated planning (P-X.2) against sequential and central planning.

REGENERATES ``docs/research/mas-coordination.md``. Every number on that page comes
from this script, and ``--check`` fails when the committed page differs from what
the script produces now (transparency commitment T5).

Design (docs/design/multi-agent-coordination.md §8):

* **One world, several planners.** Every arm runs the SAME replications: the same
  project seed, so the same demand draws and the same disruption (common random
  numbers). Confidence intervals are on the PAIRED difference, Student's t, 95 %.
* **Arms.** ``static`` (no coordination), ``backup`` (P-S.1 backup supplier),
  ``IBP`` (P-X.2 central mode, monthly cycle, 4-week latency), ``central weekly``
  (central mode, weekly cycle), ``MAS core`` (agents, every capability off — equal
  to central weekly by construction, the INCOM finding), then one capability at a
  time (``+calibration``, ``+negotiation``, ``+sensing``) and ``MAS full``.
* **Scenarios.** A capacity outage at the primary of a shared material, with and
  without a rival buyer surging at the alternative supplier; a lead-time block at
  the primary; the outage again with a verified tier-2 signal sensed eight weeks
  before onset; and a false alarm (the signal, no event).
* **Fairness limit, stated.** A rival buyer exists only inside P-X.2's auction, so
  the ``backup`` arm never meets it: compare ``backup`` only in rows with no rival.

Run from the repository root or ``scsim/``::

    python scsim/scripts/study_mas_coordination.py          # rewrite the page
    python scsim/scripts/study_mas_coordination.py --check  # drift gate
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Optional

import numpy as np
from scipy import stats

ROOT = Path(__file__).resolve().parents[2]

from scsim import (  # noqa: E402
    ENGINE_VERSION,
    BomLine,
    DisruptionEvent,
    Material,
    Network,
    Product,
    Scenario,
    SimulationSettings,
    Supplier,
    SupplierLink,
)
from scsim.core.engine import run_scenario  # noqa: E402
from scsim.entities.enums import DemandModel, EffectType, WarmupMethod  # noqa: E402

PAGE = ROOT / "docs" / "research" / "mas-coordination.md"
HORIZON, WARMUP, WINDOW = 80, 10, 65
REPS = 12
SEED = 2027
ONSET, WEEKS = 30, 16

THIN = {"coverage_weeks": {"nominal": 3, "alert": 3, "crisis": 3}}
OFF = dict(negotiation=False, eta_calibration=False, risk_sensing=False)
RIVAL = [{"supplier_id": "B", "surge_with": "A", "extra_units_per_week": 120,
          "max_premium_pct": 10}]
SIGNAL = [{"target_id": "T2-X", "sensed_week": ONSET - 8, "status": "verified",
           "duration_estimate_weeks": WEEKS, "onset_delay_weeks": 8}]
EXPOSURE = [{"upstream_id": "T2-X", "supplier_id": "A", "confidence": "verified"}]

# (label, coordinated_planning params or None, use P-S.1)
ARMS: list[tuple[str, Optional[dict], bool]] = [
    ("static", None, False),
    ("backup (P-S.1)", None, True),
    ("IBP (monthly, central)", dict(mode="central", cycle_weeks=4, plan_latency_weeks=4, **OFF), False),
    ("central weekly", dict(mode="central", **OFF), False),
    ("MAS core", dict(mode="mas", **OFF), False),
    ("MAS +calibration", dict(mode="mas", **dict(OFF, eta_calibration=True)), False),
    ("MAS +negotiation", dict(mode="mas", **dict(OFF, negotiation=True)), False),
    ("MAS +sensing", dict(mode="mas", **dict(OFF, risk_sensing=True)), False),
    ("MAS full", dict(mode="mas"), False),
]
BASELINE = "central weekly"


def network() -> Network:
    """Two products share mA (A primary, B alternative). P1 also needs mB from B,
    P2 needs mQ from Q (10-week lead time). Demand is triangular, so replications
    differ; B's spare capacity is what A's disruption makes everyone fight over."""
    tri = DemandModel.TRIANGULAR
    return Network(
        suppliers=[Supplier(id="A", capacity_per_week=150), Supplier(id="B", capacity_per_week=200),
                   Supplier(id="Q", capacity_per_week=80)],
        materials=[Material(id="mA", cost=2.0), Material(id="mB", cost=3.0),
                   Material(id="mQ", cost=5.0)],
        products=[
            Product(id="P1", unit_price=20.0, demand_model=tri, demand_mode=60.0,
                    demand_min=45.0, demand_max=75.0, production_capacity=200),
            Product(id="P2", unit_price=40.0, demand_model=tri, demand_mode=40.0,
                    demand_min=30.0, demand_max=50.0, production_capacity=200),
        ],
        bom=[BomLine(product_id="P1", material_id="mA", rate=1),
             BomLine(product_id="P1", material_id="mB", rate=1),
             BomLine(product_id="P2", material_id="mA", rate=1),
             BomLine(product_id="P2", material_id="mQ", rate=1)],
        supplier_links=[
            SupplierLink(supplier_id="A", material_id="mA", cost=2.0, lead_time_weeks=2),
            SupplierLink(supplier_id="B", material_id="mA", cost=2.4, lead_time_weeks=3),
            SupplierLink(supplier_id="B", material_id="mB", cost=3.0, lead_time_weeks=2),
            SupplierLink(supplier_id="Q", material_id="mQ", cost=5.0, lead_time_weeks=10),
        ])


def outage() -> DisruptionEvent:
    return DisruptionEvent(target_id="A", start=ONSET, duration=WEEKS,
                           effect_type=EffectType.CAPACITY_REDUCTION, capacity_factor=0.0)


def lt_block() -> DisruptionEvent:
    return DisruptionEvent(target_id="A", start=ONSET, duration=WEEKS)


# (key, description, events, rival, signal)
SCENARIOS = [
    ("outage+rival", f"A's capacity is zero for weeks {ONSET}–{ONSET + WEEKS - 1}; a rival "
                     "buyer moves 120 units/week of its demand to B when A goes down",
     [outage()], True, False),
    ("outage", f"A's capacity is zero for weeks {ONSET}–{ONSET + WEEKS - 1}; no rival",
     [outage()], False, False),
    ("lt-block", f"A's lead time is blocked for weeks {ONSET}–{ONSET + WEEKS - 1} "
                 "(orders already placed with A wait); no rival", [lt_block()], False, False),
    ("signal+rival", "The outage+rival world, and a verified tier-2 signal (T2-X, mapped to A) "
                     f"is sensed in week {ONSET - 8}, eight weeks before onset", [outage()], True, True),
    ("false alarm", "The same verified signal, and no event", [], False, True),
]


def scenario(events, rival: bool, signal: bool, arm: Optional[dict], backup: bool) -> Scenario:
    pol: dict = {"inventory_control": THIN}
    if backup:
        pol["backup_supplier"] = {}
    if arm is not None:
        cp = dict(arm)
        if rival:
            cp["competing_buyers"] = RIVAL
        if signal:
            cp["risk_signals"] = SIGNAL
            cp["exposure_map"] = EXPOSURE
        pol["coordinated_planning"] = cp
    settings = SimulationSettings(project_seed=SEED, horizon=HORIZON, model_seeds=REPS,
                                  warmup_method=WarmupMethod.MANUAL, warmup_end=WARMUP,
                                  analysis_window=WINDOW, detection_lag_weeks=1)
    return Scenario(name="mas-study", network=network(), settings=settings,
                    events=events, policies=pol)


def run_arm(events, rival, signal, arm, backup) -> dict[str, np.ndarray]:
    res = run_scenario(scenario(events, rival, signal, arm, backup))
    keys = ("fill_rate", "lost_sales_value", "cost_of_resilience")
    out = {k: np.array([float(r[k]) for r in res.kpis]) for k in keys}
    for k in ("cp_alt_confirmed", "cp_buffer_confirmed", "cp_alerts_raised",
              "cp_eta_abs_error_weeks"):
        out[k] = np.array([float(r.get(k, np.nan)) for r in res.kpis])
    return out


def mean_ci(x: np.ndarray) -> tuple[float, float]:
    m = float(np.mean(x))
    if len(x) < 2 or float(np.std(x, ddof=1)) == 0.0:
        return m, 0.0
    return m, float(stats.t.ppf(0.975, len(x) - 1) * np.std(x, ddof=1) / np.sqrt(len(x)))


def fmt(m: float, h: float, d: int) -> str:
    return f"{m:.{d}f}" if h == 0.0 else f"{m:.{d}f} ± {h:.{d}f}"


def diff(a: np.ndarray, b: np.ndarray, d: int) -> str:
    m, h = mean_ci(a - b)
    if h == 0.0 and m == 0.0:
        return "identical"
    sig = "" if h == 0.0 or abs(m) <= h else " *"
    return f"{m:+.{d}f} ± {h:.{d}f}{sig}"


def opt(x: np.ndarray, d: int) -> str:
    x = x[~np.isnan(x)]
    return "—" if len(x) == 0 else f"{float(np.mean(x)):.{d}f}"


def section(key, desc, events, rival, signal) -> list[str]:
    runs = {label: run_arm(events, rival, signal, arm, backup) for label, arm, backup in ARMS}
    base = runs[BASELINE]
    lines = [f"### {key}", "", desc + ".", "",
             "| Arm | Fill rate | Lost sales value | Cost of resilience | Δ fill rate vs "
             f"{BASELINE} | alt units confirmed | buffer units | alerts | ETA error (wk) |",
             "|---|---|---|---|---|---|---|---|---|"]
    for label, _, _ in ARMS:
        r = runs[label]
        note = " †" if label.startswith("backup") and rival else ""
        lines.append(
            f"| {label}{note} | {fmt(*mean_ci(r['fill_rate']), 3)} | "
            f"{fmt(*mean_ci(r['lost_sales_value']), 0)} | {fmt(*mean_ci(r['cost_of_resilience']), 0)} | "
            f"{'—' if label == BASELINE else diff(r['fill_rate'], base['fill_rate'], 3)} | "
            f"{opt(r['cp_alt_confirmed'], 0)} | {opt(r['cp_buffer_confirmed'], 0)} | "
            f"{opt(r['cp_alerts_raised'], 0)} | {opt(r['cp_eta_abs_error_weeks'], 2)} |")
    if rival:
        lines += ["", "† the rival buyer exists only inside P-X.2's auction, so this arm never "
                      "meets it: not a fair comparison in this row."]
    lines.append("")
    return lines


def build_page() -> str:
    head = [
        "<!-- GENERATED by scsim/scripts/study_mas_coordination.py — do not edit; "
        "rerun the script (--check fails on drift). -->",
        "",
        "# Multi-agent coordinated planning (P-X.2): results",
        "",
        f"> Engine `{ENGINE_VERSION}` · {REPS} CRN replications per arm · horizon {HORIZON} weeks, "
        f"measured weeks {WARMUP}–{WARMUP + WINDOW - 1} · seed {SEED}. Design and limits: "
        "`docs/design/multi-agent-coordination.md`.",
        "",
        "Every arm sees the same demand draws and the same disruption. ± is the 95 % "
        "Student-t half-width over replications; the Δ column is the PAIRED difference "
        f"against `{BASELINE}`, and `*` marks an interval that excludes zero. `identical` "
        "means every replication was equal bit for bit.",
        "",
        "**How to read it.** `MAS core` against `central weekly` isolates the "
        "architecture: with the same information and no budget, distributing the "
        "arithmetic changes nothing (the INCOM finding). What moves results is what "
        "the agents *know* and *do* that a central planner on public data cannot: "
        "negotiating for contested capacity (`+negotiation`), discounting optimistic "
        "supplier ETAs (`+calibration`), and acting on a sensed upstream risk before it "
        "reaches tier 1 (`+sensing`).",
        "",
        "## Results",
        "",
    ]
    body: list[str] = []
    for sc in SCENARIOS:
        body += section(*sc)
    tail = [
        "## Limits of this study",
        "",
        "- One stylised network (two products, three suppliers). It shows mechanisms, "
        "not magnitudes for a real chain.",
        "- The rival buyer is modelled only inside P-X.2 (design §9). The `backup` arm "
        "is comparable only in rows without one.",
        "- Customer push-outs and supplier surge capacity are not levers yet (design §7).",
        "- Supplier ETA bias and noise are world assumptions of P-X.2 "
        "(`supplier_eta_bias_mean`, `supplier_eta_bias_sd`, `supplier_eta_noise_sd`), "
        "drawn once per replication from the policy's own random stream.",
        "",
    ]
    return "\n".join(head + body + tail)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true",
                    help="fail if the committed page differs from what this script produces")
    args = ap.parse_args()
    page = build_page()
    if args.check:
        current = PAGE.read_text() if PAGE.exists() else ""
        if current != page:
            print(f"✗ {PAGE.relative_to(ROOT)} is stale — run scsim/scripts/study_mas_coordination.py")
            return 1
        print(f"✓ {PAGE.relative_to(ROOT)} matches the engine")
        return 0
    PAGE.parent.mkdir(parents=True, exist_ok=True)
    PAGE.write_text(page)
    print(f"wrote {PAGE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
