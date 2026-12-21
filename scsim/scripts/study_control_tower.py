# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Study: the resilience control tower (P-X.2 roster v2) — one world, four acts.

REGENERATES ``docs/research/control-tower.md``. Every number on that page comes
from this script, and ``--check`` fails when the committed page differs from what
the script produces now (transparency commitment T5).

Design (docs/design/multi-agent-coordination.md §11):

* **One company, one bad quarter.** Three products share one material (mA) whose
  primary supplier (A) goes down for sixteen weeks; a rival buyer surges at the
  alternative (B) the same week; the key account (K) doubles its orders of P2
  four weeks later. A tier-2 signal and K's own forecast give warning.
* **A ladder, not a menu.** Each arm adds one act to the one above it, so every
  paired Δ is the value of that act alone: ``static`` → ``central weekly`` →
  ``v1 agents`` (sense, negotiate, calibrate) → ``+ prepare`` (Act 1: nexus-
  prioritised buffers and reservations, funded from a fixed budget) →
  ``+ internal levers`` (overtime) → ``+ revenue management`` (push-out, pull-in,
  early confirmation with the key account) → ``+ rehearsal`` (every weekly plan
  rehearsed in a belief copy of the run before it is committed).
* **The simulator is the harness.** Act 1's ranking is the platform's own nexus
  battery (``scsim.stress.nexus``) run on the calm world — not a hand-made list —
  and the rehearsal uses the engine itself on what the firm believes.
* **Common random numbers.** Every arm sees the same demand draws, the same
  disruption and the same customers. ± is the 95 % Student-t half-width; Δ is
  the PAIRED difference, ``*`` when its interval excludes zero.

Run from the repository root or ``scsim/``::

    python scsim/scripts/study_control_tower.py          # rewrite the page
    python scsim/scripts/study_control_tower.py --check  # drift gate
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
    Customer,
    CustomerLink,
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
from scsim.entities.disruption import DemandShock  # noqa: E402
from scsim.entities.enums import DemandModel, EffectType, WarmupMethod  # noqa: E402
from scsim.stress.nexus import run_nexus_battery  # noqa: E402

PAGE = ROOT / "docs" / "research" / "control-tower.md"
HORIZON, WARMUP, WINDOW = 80, 10, 65
REPS = 12
SEED = 2027
ONSET, WEEKS = 30, 16
SURGE_AT, SURGE_WEEKS = 34, 12
BUDGET = 1000.0
BUDGETS = (500.0, 1000.0, 2000.0)

THIN = {"coverage_weeks": {"nominal": 3, "alert": 3, "crisis": 3}}
OFF = dict(negotiation=False, eta_calibration=False, risk_sensing=False)
RIVAL = [{"supplier_id": "B", "surge_with": "A", "extra_units_per_week": 120,
          "max_premium_pct": 40}]
SIGNAL = [{"target_id": "T2-X", "sensed_week": ONSET - 8, "status": "verified",
           "duration_estimate_weeks": WEEKS - 2, "onset_delay_weeks": 8}]
EXPOSURE = [{"upstream_id": "T2-X", "supplier_id": "A", "confidence": "verified"}]
DEMAND_SIGNAL = [{"product_id": "P2", "customer_id": "K", "sensed_week": SURGE_AT - 8,
                  "start_week": SURGE_AT, "duration_weeks": SURGE_WEEKS, "factor_estimate": 1.7}]
KEY = ["K"]
# Every arm serves the key account first when supply is short (P-C.2), and
# fulfils per customer row (P-C.1) so key-account service is measurable.
CUSTOMER_POLICIES = {
    "customer_allocation": {"rule": "priority", "priority_weights": {"K": 3.0, "R1": 1.0, "R2": 1.0}},
    "unmet_demand_handling": {"rule": "lost_sales", "row_overrides": {"K::P2": {}}},
}


def network() -> Network:
    """mA is the nexus: every product needs it, A supplies it, B is the costlier
    alternative and also supplies P1/P2's mB. P2 runs near its plant capacity, so
    a surge cannot be met from the week it lands."""
    nd = DemandModel.NORMAL
    return Network(
        suppliers=[Supplier(id="A", capacity_per_week=160), Supplier(id="B", capacity_per_week=220),
                   Supplier(id="C", capacity_per_week=120), Supplier(id="D", capacity_per_week=200),
                   Supplier(id="E", capacity_per_week=90)],
        materials=[Material(id="mA", cost=1.5), Material(id="mB", cost=3.0),
                   Material(id="mC", cost=8.0), Material(id="mD", cost=2.0)],
        products=[
            Product(id="P1", unit_price=30.0, demand_mode=60, demand_cv=0.15, demand_model=nd,
                    production_capacity=110),
            Product(id="P2", unit_price=45.0, demand_mode=40, demand_cv=0.15, demand_model=nd,
                    production_capacity=46),
            Product(id="P3", unit_price=60.0, demand_mode=25, demand_cv=0.15, demand_model=nd,
                    production_capacity=45),
        ],
        bom=[BomLine(product_id="P1", material_id="mA", rate=1),
             BomLine(product_id="P1", material_id="mB", rate=1),
             BomLine(product_id="P1", material_id="mD", rate=1),
             BomLine(product_id="P2", material_id="mA", rate=1),
             BomLine(product_id="P2", material_id="mB", rate=1),
             BomLine(product_id="P3", material_id="mA", rate=1),
             BomLine(product_id="P3", material_id="mC", rate=1)],
        supplier_links=[
            SupplierLink(supplier_id="A", material_id="mA", cost=1.5, lead_time_weeks=2),
            SupplierLink(supplier_id="B", material_id="mA", cost=1.9, lead_time_weeks=3),
            SupplierLink(supplier_id="B", material_id="mB", cost=3.0, lead_time_weeks=2),
            SupplierLink(supplier_id="C", material_id="mC", cost=8.0, lead_time_weeks=3),
            SupplierLink(supplier_id="E", material_id="mC", cost=9.0, lead_time_weeks=3),
            SupplierLink(supplier_id="D", material_id="mD", cost=2.0, lead_time_weeks=6),
        ],
        customers=[Customer(id="K", priority=3), Customer(id="R1"), Customer(id="R2")],
        customer_links=[CustomerLink(customer_id="K", product_id="P1", share=0.3),
                        CustomerLink(customer_id="R1", product_id="P1", share=0.4),
                        CustomerLink(customer_id="R2", product_id="P1", share=0.3),
                        CustomerLink(customer_id="K", product_id="P2", share=0.5),
                        CustomerLink(customer_id="R1", product_id="P2", share=0.5),
                        CustomerLink(customer_id="K", product_id="P3", share=0.6),
                        CustomerLink(customer_id="R2", product_id="P3", share=0.4)],
    )


def outage() -> DisruptionEvent:
    return DisruptionEvent(target_id="A", start=ONSET, duration=WEEKS,
                           effect_type=EffectType.CAPACITY_REDUCTION, capacity_factor=0.0)


def surge() -> DemandShock:
    return DemandShock(product_id="P2", customer_id="K", start_week=SURGE_AT,
                       duration_weeks=SURGE_WEEKS, factor=1.8)


# A world: (key, description, events, shocks, rival, supply signal, demand signal)
WORLDS = [
    ("perfect storm",
     f"A's capacity is zero for weeks {ONSET}–{ONSET + WEEKS - 1}, a rival buyer moves 120 units/week "
     f"to B when A goes down, and K orders 1.8× its P2 for weeks {SURGE_AT}–{SURGE_AT + SURGE_WEEKS - 1}; "
     f"a tier-2 signal is sensed in week {ONSET - 8} and K's forecast in week {SURGE_AT - 8}",
     True, True, True, True, True),
    ("supply only", "The outage, the rival and the tier-2 signal; K's demand is normal",
     True, False, True, True, False),
    ("demand only", "K's surge and its forecast; no supplier is disrupted", False, True, False, False, True),
    ("false alarm", "Both warnings arrive and nothing happens", False, False, False, True, True),
    ("calm", "No event, no warning", False, False, False, False, False),
]


def settings() -> SimulationSettings:
    return SimulationSettings(project_seed=SEED, horizon=HORIZON, model_seeds=REPS,
                              warmup_method=WarmupMethod.MANUAL, warmup_end=WARMUP,
                              analysis_window=WINDOW, detection_lag_weeks=1)


def scenario(world: tuple, cp: Optional[dict]) -> Scenario:
    _, _, has_outage, has_surge, rival, sig, dsig = world
    pol: dict = {"inventory_control": THIN, **CUSTOMER_POLICIES}
    if cp is not None:
        c = dict(cp, key_customers=KEY)
        if rival:
            c["competing_buyers"] = RIVAL
        if sig:
            c["risk_signals"] = SIGNAL
            c["exposure_map"] = EXPOSURE
        if dsig and c.pop("_demand_signals", False):
            c["demand_signals"] = DEMAND_SIGNAL
        c.pop("_demand_signals", None)
        pol["coordinated_planning"] = c
    return Scenario(name="control-tower", network=network(), settings=settings(),
                    events=[outage()] if has_outage else [],
                    demand_shocks=[surge()] if has_surge else [], policies=pol)


def nexus_ranking() -> tuple[dict[str, float], list]:
    """Act 1's input: the platform's own nexus battery on the calm world."""
    base = scenario(WORLDS[-1], None)
    base = base.model_copy(update={"settings": base.settings.model_copy(update={"model_seeds": 4})})
    nb = run_nexus_battery(base)
    scores = {r.target.id: max(0.0, float(r.average_eur)) for r in nb.rows}
    return scores, list(nb.rows)


def ladder(scores: dict[str, float], budget: float = BUDGET) -> list[tuple[str, Optional[dict]]]:
    v1 = dict(mode="mas")
    prep = dict(v1, managers=True, prep_ranking="nexus", prep_budget=budget, nexus_scores=scores)
    internal = dict(prep, overtime=True)
    revenue = dict(internal, pushout=True, pullin=True, early_confirmation=True, _demand_signals=True)
    return [
        ("static", None),
        ("central weekly", dict(mode="central", **OFF)),
        ("v1 agents", v1),
        ("+ prepare (Act 1)", prep),
        ("+ internal levers", internal),
        ("+ revenue management", revenue),
        ("+ rehearsal (control tower)", dict(revenue, rehearsal=True)),
    ]


KEYS = ("fill_rate", "lost_sales_value", "cost_of_resilience", "revenue", "cp_key_fill_rate",
        "cp_reserved_used", "cp_overtime", "cp_pushed_out", "cp_pulled_in", "cp_confirmed",
        "cp_rehearsals", "cp_rehearsal_switches", "cp_prep_spend_estimate")


def run(world: tuple, cp: Optional[dict]) -> dict[str, np.ndarray]:
    res = run_scenario(scenario(world, cp))
    out = {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in KEYS}
    # Net revenue after resilience: revenue less every resilience cost except
    # lost sales, which revenue already lacks.
    out["net"] = out["revenue"] - (out["cost_of_resilience"] - out["lost_sales_value"])
    return out


def mean_ci(x: np.ndarray) -> tuple[float, float]:
    x = x[~np.isnan(x)]
    if len(x) == 0:
        return float("nan"), 0.0
    m = float(np.mean(x))
    if len(x) < 2 or float(np.std(x, ddof=1)) == 0.0:
        return m, 0.0
    return m, float(stats.t.ppf(0.975, len(x) - 1) * np.std(x, ddof=1) / np.sqrt(len(x)))


def fmt(x: np.ndarray, d: int) -> str:
    m, h = mean_ci(x)
    if np.isnan(m):
        return "—"
    return f"{m:,.{d}f}" if h == 0.0 else f"{m:,.{d}f} ± {h:,.{d}f}"


def diff(a: np.ndarray, b: np.ndarray, d: int) -> str:
    m, h = mean_ci(a - b)
    if np.isnan(m):
        return "—"
    if h == 0.0 and m == 0.0:
        return "identical"
    sig = "" if h == 0.0 or abs(m) <= h else " *"
    return f"{m:+,.{d}f} ± {h:,.{d}f}{sig}"


def opt(x: np.ndarray, d: int) -> str:
    x = x[~np.isnan(x)]
    return "—" if len(x) == 0 else f"{float(np.mean(x)):,.{d}f}"


def section_nexus(rows: list) -> list[str]:
    top = sorted(rows, key=lambda r: -float(r.average_eur))[:6]
    lines = ["## Act 1's input: the platform's nexus battery", "",
             "Before anything happens, the network analyst asks the simulator which single "
             "supplier or material loss would cost most (`scsim.stress.nexus`, calm world, "
             "4 replications). The preparedness planner funds protection in this order.", "",
             "| Rank | Target | Kind | Average loss (€) |", "|---|---|---|---|"]
    for i, r in enumerate(top, 1):
        lines.append(f"| {i} | {r.target.id} | {r.target.kind} | {float(r.average_eur):,.0f} |")
    return lines + [""]


def section_ladder(runs: dict[str, dict], arms: list) -> list[str]:
    lines = ["## The ladder: each act on top of the last (perfect storm)", "",
             f"{WORLDS[0][1]}. Preparedness budget €{BUDGET:,.0f}.", "",
             "| Arm | Fill rate | Key-account fill | Lost sales (€) | Cost of resilience (€) | "
             "Net revenue (€) | Δ fill vs step above | Δ net revenue vs step above |",
             "|---|---|---|---|---|---|---|---|"]
    prev = None
    for label, _ in arms:
        r = runs[label]
        lines.append(
            f"| {label} | {fmt(r['fill_rate'], 3)} | {fmt(r['cp_key_fill_rate'], 3)} | "
            f"{fmt(r['lost_sales_value'], 0)} | {fmt(r['cost_of_resilience'], 0)} | {fmt(r['net'], 0)} | "
            f"{'—' if prev is None else diff(r['fill_rate'], prev['fill_rate'], 3)} | "
            f"{'—' if prev is None else diff(r['net'], prev['net'], 0)} |")
        prev = r
    first, last = runs[arms[0][0]], runs[arms[-1][0]]
    v1 = runs["v1 agents"]
    lines += ["",
              f"**End to end.** The control tower against `static`: fill {diff(last['fill_rate'], first['fill_rate'], 3)}, "
              f"net revenue {diff(last['net'], first['net'], 0)} €. Against the v1 agents (INCOM-style "
              f"coordination with sensing): fill {diff(last['fill_rate'], v1['fill_rate'], 3)}, "
              f"lost sales {diff(last['lost_sales_value'], v1['lost_sales_value'], 0)} €.", "",
              "What the agents did, per replication (mean):", "",
              "| Arm | Reserved units drawn | Overtime units | Pushed out | Pulled in | "
              "Confirmed early | Rehearsals | Plans switched by rehearsal |",
              "|---|---|---|---|---|---|---|---|"]
    for label, _ in arms[3:]:
        r = runs[label]
        lines.append(f"| {label} | {opt(r['cp_reserved_used'], 0)} | {opt(r['cp_overtime'], 0)} | "
                     f"{opt(r['cp_pushed_out'], 0)} | {opt(r['cp_pulled_in'], 0)} | "
                     f"{opt(r['cp_confirmed'], 0)} | {opt(r['cp_rehearsals'], 1)} | "
                     f"{opt(r['cp_rehearsal_switches'], 1)} |")
    return lines + [""]


def section_budget(scores: dict[str, float]) -> list[str]:
    world = WORLDS[0]
    lines = ["## Same euros, different targets: nexus against volume", "",
             "Act 1 alone (v1 agents + preparedness), perfect storm. `volume` funds the "
             "materials with the largest spend (rate × cost) first — the usual ABC habit; "
             "`nexus` funds what the battery says the company cannot lose.", "",
             "| Budget (€) | Fill (nexus) | Fill (volume) | Δ fill | Lost sales (nexus) | "
             "Lost sales (volume) | Δ net revenue |", "|---|---|---|---|---|---|---|"]
    for b in BUDGETS:
        base = dict(mode="mas", managers=True, prep_budget=b, nexus_scores=scores)
        n = run(world, dict(base, prep_ranking="nexus"))
        v = run(world, dict(base, prep_ranking="volume"))
        lines.append(f"| {b:,.0f} | {fmt(n['fill_rate'], 3)} | {fmt(v['fill_rate'], 3)} | "
                     f"{diff(n['fill_rate'], v['fill_rate'], 3)} | {fmt(n['lost_sales_value'], 0)} | "
                     f"{fmt(v['lost_sales_value'], 0)} | {diff(n['net'], v['net'], 0)} |")
    return lines + [""]


def section_worlds(scores: dict[str, float]) -> list[str]:
    arms = ladder(scores)
    pick = {"static": arms[0][1], "v1 agents": arms[2][1], "control tower": arms[-1][1]}
    lines = ["## Does it hold outside the storm?", "",
             "The full control tower against the v1 agents and `static` in four more worlds. "
             "A false alarm and a calm quarter are where preparation and caution cost money.", "",
             "| World | Fill: static | Fill: v1 agents | Fill: control tower | "
             "Net revenue: v1 agents | Net revenue: control tower | Δ net revenue (tower − v1) |",
             "|---|---|---|---|---|---|---|"]
    for world in WORLDS:
        r = {k: run(world, cp) for k, cp in pick.items()}
        lines.append(f"| {world[0]} | {fmt(r['static']['fill_rate'], 3)} | "
                     f"{fmt(r['v1 agents']['fill_rate'], 3)} | {fmt(r['control tower']['fill_rate'], 3)} | "
                     f"{fmt(r['v1 agents']['net'], 0)} | {fmt(r['control tower']['net'], 0)} | "
                     f"{diff(r['control tower']['net'], r['v1 agents']['net'], 0)} |")
    lines += ["", "| World | What happens |", "|---|---|"]
    lines += [f"| {w[0]} | {w[1]} |" for w in WORLDS]
    return lines + [""]


def build_page() -> str:
    scores, rows = nexus_ranking()
    arms = ladder(scores)
    runs = {label: run(WORLDS[0], cp) for label, cp in arms}
    head = [
        "<!-- GENERATED by scsim/scripts/study_control_tower.py — do not edit; "
        "rerun the script (--check fails on drift). -->",
        "",
        "# The resilience control tower (P-X.2 roster v2): results",
        "",
        f"> Engine `{ENGINE_VERSION}` · {REPS} CRN replications per arm · horizon {HORIZON} weeks, "
        f"measured weeks {WARMUP}–{WARMUP + WINDOW - 1} · seed {SEED}. Design and limits: "
        "`docs/design/multi-agent-coordination.md` §11.",
        "",
        "One company, one bad quarter, four acts: **Prepare** (fund protection for the nexus "
        "before anything happens), **Sense** (a tier-2 signal and the key account's forecast), "
        "**Respond** (procurement, production, logistics and sales managers negotiate the "
        "weekly plan), **Recover** (push-outs, pull-ins and early confirmation move demand to "
        "where supply is). Every weekly plan can be rehearsed first in a copy of the run built "
        "from what the firm believes — the simulator as harness and guardrail.",
        "",
        "Every arm sees the same demand draws, the same disruption and the same customers. "
        "± is the 95 % Student-t half-width over replications; Δ is the PAIRED difference and "
        "`*` marks an interval that excludes zero. **Net revenue** is revenue less every "
        "resilience cost except lost sales (which revenue already lacks): buffers, "
        "reservation fees, premiums, expediting, overtime, discounts and confirmation fees. "
        "**Key-account fill** is K's value-weighted fill rate; `—` where no agent tracks it.",
        "",
    ]
    body = section_nexus(rows) + section_ladder(runs, arms) + section_budget(scores) + section_worlds(scores)
    tail = [
        "## Limits of this study",
        "",
        "- One stylised network (three products, five suppliers, three customers). It shows "
        "mechanisms, not magnitudes for a real chain.",
        "- The rival buyer exists only inside P-X.2's auction, so `static` never meets it.",
        "- Customer flexibility (how much of an order a customer lets move) is a world "
        "assumption of P-X.2 (`customer_pushout_flex_mean`, `customer_pullin_flex_mean`, "
        "`customer_flex_sd`), drawn once per replication.",
        "- The rehearsal sees the firm's belief, not the world: calibrated ETAs, the sensed "
        "duration estimate, the forecast with confirmed orders where K has confirmed them, and "
        "central lead times. `test_a_rehearsal_never_reads_the_realized_future` holds it to that.",
        "- Discounts and fees book onto the existing cost lines (push-out and pull-in onto "
        "backorder penalty, confirmation onto monitoring, reservations onto multi-sourcing "
        "premium), so they appear inside cost of resilience.",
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
            print(f"✗ {PAGE.relative_to(ROOT)} is stale — run scsim/scripts/study_control_tower.py")
            return 1
        print(f"✓ {PAGE.relative_to(ROOT)} matches the engine")
        return 0
    PAGE.parent.mkdir(parents=True, exist_ok=True)
    PAGE.write_text(page)
    print(f"wrote {PAGE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
