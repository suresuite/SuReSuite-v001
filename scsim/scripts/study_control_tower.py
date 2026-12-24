# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Study: the resilience control tower (P-X.2 roster v2) — one world, four acts.

REGENERATES ``docs/research/control-tower.md`` and, from the same arrays, the data
the demonstration reads (docs/demo/plan.md, WP D1):

* ``control-tower.json`` — every table of the page as data, plus the weekly series
  the story screen draws (orders filled, the key customer's service, backlog,
  the disrupted supplier's capacity) per ladder arm;
* ``control-tower-trace.json`` — the decision trace of ONE replication of the full
  control tower, the one closest to the arm's average, for the weeks that matter,
  in the shape ``normalizeTrace`` (src/lib/sim/decisionTrace.ts) reads.

Every number on the page and in those files comes from this script, and ``--check``
fails when ANY committed file differs from what the script produces now
(transparency commitment T5).

Design (docs/design/multi-agent-coordination.md §11):

* **One company, one bad quarter, on the demo project.** The world is the
  platform's demo project (scripts/demo_project/dataset.json, the control-unit
  assembly) under its own policies. The microcontroller's main supplier (Kestrel)
  goes down for sixteen weeks; a rival buyer surges at the other source (Orrin)
  the same week; the key account (the assembly customer) nearly doubles its
  orders four weeks later. A tier-2 signal (the fictional firm of
  docs/demo/news-article.md, assumed to feed Kestrel) and the key account's own
  forecast give warning.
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
import json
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
from scsim.core.engine import (  # noqa: E402
    compile_scenario, resolve_warmup, run_replication, run_scenario,
)
from scsim.core.phases import PhaseId  # noqa: E402
from scsim.disruption.injector import resolve_events  # noqa: E402
from scsim.entities.disruption import DemandShock  # noqa: E402
from scsim.entities.enums import DemandModel, EffectType, TraceVerbosity, WarmupMethod  # noqa: E402
from scsim.stress.nexus import run_nexus_battery  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
import control_tower_llm as LLM  # noqa: E402

PAGE = ROOT / "docs" / "research" / "control-tower.md"
DATA = ROOT / "docs" / "research" / "control-tower.json"
TRACE = ROOT / "docs" / "research" / "control-tower-trace.json"
# What the Control Tower page plays: per customer and per supplier, week by week.
BY_WEEK = ROOT / "docs" / "research" / "control-tower-weeks.json"
# The weeks the recorded conversation keeps: from the first planning week to a
# few weeks after the outage ends. The whole run is 80 weeks and ~300 kB.
TRACE_WEEKS = (10, 52)
HORIZON, WARMUP, WINDOW = 80, 10, 65
REPS = 12
SEED = 2027
ONSET, WEEKS = 30, 16
SURGE_AT, SURGE_WEEKS = 34, 12
BUDGET = 5000.0
BUDGETS = (2500.0, 5000.0, 10000.0)

OFF = dict(negotiation=False, eta_calibration=False, risk_sensing=False)

# ── The world: the platform's demo project ──────────────────────────────────────
# The network is not written here. It is scripts/demo_project/dataset.json (the
# control-unit assembly the demo project holds), mapped by the same two calls a run
# in the Simulation Lab makes (sim_worker.local.project_data_from_snapshots →
# scsim.io.from_project_data), under the policy snapshot the platform builds for it (PLATFORM). The study
# adds only the quarter's events and the roles its firms play in them.
DATASET = ROOT / "scripts" / "demo_project" / "dataset.json"
PLATFORM = ROOT / "scripts" / "control_tower_project" / "platform.json"
TABLES = ("suppliers", "materials", "products", "bom_multi_level", "inbound", "outbound")
SUP_A = "S-MCU"                     # Kestrel Microsystems: 70 % of the microcontroller
SUP_B = "S-MCU2"                    # Orrin Semiconductor: the other 30 %, and the alternative
KEY_CUSTOMER = "C-ASSEMBLY"         # the key account
PRODUCT = "P-CONTROL"
# The one thing the study adds to the project's rows: who the customers are and that the
# key account is served first. The demo project's files name its customers only on lanes.
CUSTOMERS = [{"customer_id": "C-ASSEMBLY", "name": "Assembly customer (key account)", "priority_weight": 3},
             {"customer_id": "C-SERVICE", "name": "Service customer", "priority_weight": 1}]
UPSTREAM = "T2-X"                   # the firm of the warning (docs/demo/news-article.md); that it feeds Kestrel is the study's assumption

RIVAL = [{"supplier_id": SUP_B, "surge_with": SUP_A, "extra_units_per_week": 200,
          "max_premium_pct": 40}]
SIGNAL = [{"target_id": UPSTREAM, "sensed_week": ONSET - 8, "status": "verified",
           "duration_estimate_weeks": WEEKS - 2, "onset_delay_weeks": 8}]
EXPOSURE = [{"upstream_id": UPSTREAM, "supplier_id": SUP_A, "confidence": "verified"}]
DEMAND_SIGNAL = [{"product_id": PRODUCT, "customer_id": KEY_CUSTOMER, "sensed_week": SURGE_AT - 8,
                  "start_week": SURGE_AT, "duration_weeks": SURGE_WEEKS, "factor_estimate": 1.7}]
KEY = [KEY_CUSTOMER]
# The LLM strategist (docs/demo/storyline.md §5b): the two moments it judges at, and
# the replication whose situation it is briefed on (the one the trace shows).
MOMENTS = (ONSET - 8, SURGE_AT - 8)
LLM_REPLICATION = 6

_MAPPED: dict = {}


def _mapped():
    """The demo project as the engine receives it: (network, the project's policies, names)."""
    if not _MAPPED:
        sys.path.insert(0, str(ROOT / "sim-worker"))
        from scsim.io import from_project_data
        from sim_worker.local import project_data_from_snapshots

        ds = json.loads(DATASET.read_text(encoding="utf-8"))
        data = project_data_from_snapshots(
            {"schema_version": 2, "inputs": {**{k: ds[k] for k in TABLES}, "customers": CUSTOMERS}},
            # The policies /policies shows for this project (its defaults, the key account served
            # first, unmet demand lost): the snapshot the platform itself builds, so the study
            # and a run in the Lab read the same policy values.
            json.loads(PLATFORM.read_text(encoding="utf-8"))["policy"],
            {"horizon_days": HORIZON * 7, "replications": REPS, "seed": SEED},
            ds["project"]["model"])
        sc = from_project_data(data).scenario
        names = {x["supplier_id"]: x["name"] for x in ds["suppliers"]}
        names.update({x["material_id"]: x["name"] for x in ds["materials"]})
        names.update({x["product_id"]: x["name"] for x in ds["products"]})
        names.update({x["customer_id"]: x["name"] for x in CUSTOMERS})
        _MAPPED.update(network=sc.network, policies=dict(sc.policies), names=names, project=ds["project"]["name"])
    return _MAPPED


def _short(key: str, name: str) -> str:
    """A supplier by its first word (Kestrel); a customer without its bracket; anything else as named."""
    if key in {x["customer_id"] for x in CUSTOMERS}:
        return name.split(" (")[0]
    if key.startswith("S-"):
        return name.split(" ")[0]
    return name.split(" (")[0]


def network() -> Network:
    """The demo project's network. The microcontroller is the part with two sources:
    Kestrel (SUP_A) ships 70 % of it and Orrin (SUP_B) the rest."""
    return _mapped()["network"].model_copy(deep=True)


def outage() -> DisruptionEvent:
    return DisruptionEvent(target_id=SUP_A, start=ONSET, duration=WEEKS,
                           effect_type=EffectType.CAPACITY_REDUCTION, capacity_factor=0.0)


def surge() -> DemandShock:
    return DemandShock(product_id=PRODUCT, customer_id=KEY_CUSTOMER, start_week=SURGE_AT,
                       duration_weeks=SURGE_WEEKS, factor=1.8)


# A world: (key, description, events, shocks, rival, supply signal, demand signal)
WORLDS = [
    ("perfect storm",
     f"Kestrel's capacity is zero for weeks {ONSET}–{ONSET + WEEKS - 1}, a rival buyer moves "
     f"{RIVAL[0]['extra_units_per_week']} units/week to Orrin when Kestrel goes down, and the key account "
     f"orders 1.8× its control units for weeks {SURGE_AT}–{SURGE_AT + SURGE_WEEKS - 1}; "
     f"a tier-2 signal is sensed in week {ONSET - 8} and the key account's forecast in week {SURGE_AT - 8}",
     True, True, True, True, True),
    ("supply only", "The outage, the rival and the tier-2 signal; the key account's demand is normal",
     True, False, True, True, False),
    ("demand only", "The key account's surge and its forecast; no supplier is disrupted", False, True, False, False, True),
    ("false alarm", "Both warnings arrive and nothing happens", False, False, False, True, True),
    ("calm", "No event, no warning", False, False, False, False, False),
]


def settings() -> SimulationSettings:
    return SimulationSettings(project_seed=SEED, horizon=HORIZON, model_seeds=REPS,
                              warmup_method=WarmupMethod.MANUAL, warmup_end=WARMUP,
                              analysis_window=WINDOW, detection_lag_weeks=1)


def scenario(world: tuple, cp: Optional[dict]) -> Scenario:
    _, _, has_outage, has_surge, rival, sig, dsig = world
    pol: dict = dict(_mapped()["policies"])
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


class _Observer:
    """Reads, at the end of every week of every replication, what the engine
    already holds: the key customer's served and demanded value, and Supplier
    the disrupted supplier's capacity factor. It is appended to the last phase of a compiled
    scenario's dispatch, writes nothing, draws nothing, and ignores a
    rehearsal's belief copy (which runs through the same dispatch)."""

    def __init__(self, compiled) -> None:
        m = compiled.model
        self.model = m
        self.T = m.settings.horizon
        cust = [rid.split("::", 1)[0] for rid in m.row_ids]
        self.key = np.array([c in KEY for c in cust])
        self.price = m.unit_price[m.row_prod]
        self.sup_a = list(m.sup_ids).index(SUP_A)
        # For the replay file: which customer each demand row belongs to, and
        # which supplier each order line goes to.
        self.customers = sorted(set(cust))
        self.row_cust = np.array([self.customers.index(c) for c in cust])
        self.sup_ids = list(m.sup_ids)
        self.link_sup = np.asarray(m.link_sup)
        self.cust_served: list[np.ndarray] = []
        self.cust_demanded: list[np.ndarray] = []
        self.sup_ordered: list[np.ndarray] = []
        self.real = None
        self.served: list[np.ndarray] = []
        self.demanded: list[np.ndarray] = []
        self.cap_a: list[np.ndarray] = []
        last = compiled.dispatch[PhaseId.PH99]
        last.append((10 ** 6, last[-1][1], self))

    def __call__(self, ctx) -> None:
        if ctx.week == 0 and ctx is not self.real and not self._is_copy(ctx):
            self.real = ctx
            for store in (self.served, self.demanded, self.cap_a):
                store.append(np.zeros(self.T))
            for store in (self.cust_served, self.cust_demanded):
                store.append(np.zeros((len(self.customers), self.T)))
            self.sup_ordered.append(np.zeros((len(self.sup_ids), self.T)))
        if ctx is not self.real or ctx.served_new_rows is None:
            return
        k, w = self.key, ctx.week
        self.served[-1][w] = float((ctx.served_new_rows[k] * self.price[k]).sum())
        self.demanded[-1][w] = float((np.maximum(ctx.demand_rows[k], 0.0) * self.price[k]).sum())
        self.cap_a[-1][w] = float(self.model.sup_capacity[self.sup_a] * ctx.cap_factor[self.sup_a])
        np.add.at(self.cust_served[-1][:, w], self.row_cust, ctx.served_new_rows * self.price)
        np.add.at(self.cust_demanded[-1][:, w], self.row_cust, np.maximum(ctx.demand_rows, 0.0) * self.price)
        np.add.at(self.sup_ordered[-1][:, w], self.link_sup, ctx.purchase_orders)

    @staticmethod
    def _is_copy(ctx) -> bool:
        st = ctx.policy_state.get("coordinated_planning") or {}
        return bool(st.get("in_rehearsal"))


def run(world: tuple, cp: Optional[dict], weekly: bool = False) -> dict[str, np.ndarray]:
    sc = scenario(world, cp)
    compiled = compile_scenario(sc) if weekly else None
    obs = _Observer(compiled) if weekly else None
    res = run_scenario(sc, compiled=compiled)
    out = {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in KEYS}
    # Net revenue after resilience: revenue less every resilience cost except
    # lost sales, which revenue already lacks.
    out["net"] = out["revenue"] - (out["cost_of_resilience"] - out["lost_sales_value"])
    if obs is not None:
        served, demanded = np.array(obs.served), np.array(obs.demanded)
        assert served.shape == res.fr_series.shape, (served.shape, res.fr_series.shape)
        w = slice(WARMUP, WARMUP + WINDOW)
        out["key_fill_observed"] = served[:, w].sum(axis=1) / demanded[:, w].sum(axis=1)
        # The observer and P-X.2's own key-account KPI must agree wherever both exist.
        both = ~np.isnan(out["cp_key_fill_rate"])
        assert np.allclose(out["key_fill_observed"][both], out["cp_key_fill_rate"][both]), "observer drift"
        out["_weekly"] = {
            "fill": res.fr_series, "backlog": res.extra_series["backlog_units"],
            "key_served": served, "key_demanded": demanded, "cap_a": np.array(obs.cap_a),
        }
        out["_replay"] = {
            "customers": obs.customers, "suppliers": obs.sup_ids,
            "cust_served": np.array(obs.cust_served), "cust_demanded": np.array(obs.cust_demanded),
            "sup_ordered": np.array(obs.sup_ordered),
        }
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
    # The half-width as printed: one that rounds to zero is not shown (the JSON holds the same rounding).
    return f"{m:,.{d}f}" if round(h, d) == 0.0 else f"{m:,.{d}f} ± {h:,.{d}f}"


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


def compute_budget(scores: dict[str, float]) -> list[dict]:
    world = WORLDS[0]
    out = []
    for b in BUDGETS:
        base = dict(mode="mas", managers=True, prep_budget=b, nexus_scores=scores)
        out.append({"budget": b, "nexus": run(world, dict(base, prep_ranking="nexus")),
                    "volume": run(world, dict(base, prep_ranking="volume"))})
    return out


def section_budget(rows: list[dict]) -> list[str]:
    lines = ["## Same euros, different targets: nexus against volume", "",
             "Act 1 alone (v1 agents + preparedness), perfect storm. `volume` funds the "
             "materials with the largest spend (rate × cost) first — the usual ABC habit; "
             "`nexus` funds what the battery says the company cannot lose.", "",
             "| Budget (€) | Fill (nexus) | Fill (volume) | Δ fill | Lost sales (nexus) | "
             "Lost sales (volume) | Δ net revenue |", "|---|---|---|---|---|---|---|"]
    for row in rows:
        b, n, v = row["budget"], row["nexus"], row["volume"]
        lines.append(f"| {b:,.0f} | {fmt(n['fill_rate'], 3)} | {fmt(v['fill_rate'], 3)} | "
                     f"{diff(n['fill_rate'], v['fill_rate'], 3)} | {fmt(n['lost_sales_value'], 0)} | "
                     f"{fmt(v['lost_sales_value'], 0)} | {diff(n['net'], v['net'], 0)} |")
    return lines + [""]


WORLD_ARMS = ("static", "v1 agents", "control tower")


def compute_worlds(scores: dict[str, float], storm: dict[str, dict]) -> list[dict]:
    """The perfect storm's three arms are the ladder's own runs (same scenario,
    same seeds), so they are reused rather than run twice."""
    arms = ladder(scores)
    pick = {"static": arms[0], "v1 agents": arms[2], "control tower": arms[-1]}
    out = []
    for i, world in enumerate(WORLDS):
        out.append({"world": world, "runs": {
            k: (storm[label] if i == 0 else run(world, cp)) for k, (label, cp) in pick.items()}})
    return out


def section_worlds(rows: list[dict]) -> list[str]:
    lines = ["## Does it hold outside the storm?", "",
             "The full control tower against the v1 agents and `static` in four more worlds. "
             "A false alarm and a calm quarter are where preparation and caution cost money.", "",
             "| World | Fill: static | Fill: v1 agents | Fill: control tower | "
             "Net revenue: v1 agents | Net revenue: control tower | Δ net revenue (tower − v1) |",
             "|---|---|---|---|---|---|---|"]
    for row in rows:
        world, r = row["world"], row["runs"]
        lines.append(f"| {world[0]} | {fmt(r['static']['fill_rate'], 3)} | "
                     f"{fmt(r['v1 agents']['fill_rate'], 3)} | {fmt(r['control tower']['fill_rate'], 3)} | "
                     f"{fmt(r['v1 agents']['net'], 0)} | {fmt(r['control tower']['net'], 0)} | "
                     f"{diff(r['control tower']['net'], r['v1 agents']['net'], 0)} |")
    lines += ["", "| World | What happens |", "|---|---|"]
    lines += [f"| {w[0]} | {w[1]} |" for w in WORLDS]
    return lines + [""]


LIMITS = [
    "One project: the platform's demo project (one product, ten materials, eleven suppliers, "
    "two customers), every firm fictional. The quarter's events are the study's: the outage, "
    "the rival buyer, the surge and both warnings are assumptions, not data of the project.",
    "The rival buyer exists only inside P-X.2's auction, so `static` never meets it.",
    "Customer flexibility (how much of an order a customer lets move) is a world "
    "assumption of P-X.2 (`customer_pushout_flex_mean`, `customer_pullin_flex_mean`, "
    "`customer_flex_sd`), drawn once per replication.",
    "The rehearsal sees the firm's belief, not the world: calibrated ETAs, the sensed "
    "duration estimate, the forecast with confirmed orders where the key account has confirmed them, and "
    "central lead times. `test_a_rehearsal_never_reads_the_realized_future` holds it to that "
    "in the week it checks (33).",
    "One week is an exception, found while building the LLM strategist: in the first week the "
    f"outage is visible (week {ONSET + 1}) the rehearsal runs before the supplier's first report "
    "is held, and falls back to the outage's true end. Its scores that week therefore use a "
    "date the firm does not have yet. The other weeks tried (22, 26, 32, 33, 36) do not. Not "
    "fixed in this engine version (`docs/design/multi-agent-coordination.md`, D6).",
    "Discounts and fees book onto the existing cost lines (push-out and pull-in onto "
    "backorder penalty, confirmation onto monitoring, reservations onto multi-sourcing "
    "premium), so they appear inside cost of resilience.",
]


def compute() -> dict:
    """Every run the page and the data files are built from, once."""
    scores, rows = nexus_ranking()
    arms = ladder(scores)
    runs = {label: run(WORLDS[0], cp, weekly=True) for label, cp in arms}
    d = {"scores": scores, "nexus_rows": rows, "arms": arms, "runs": runs,
         "budget": compute_budget(scores), "worlds": compute_worlds(scores, runs)}
    rep_now = representative(runs[arms[-1][0]])
    assert rep_now == LLM_REPLICATION, f"representative replication is {rep_now}: " "the strategist is briefed on the traced replication"
    d["llm"] = LLM.compute(sys.modules[__name__], d)
    # The baseline the Lab would validate: the usual plan with no event, week by week.
    d["baseline_run"] = run(WORLDS[-1], None, weekly=True)
    return d


def build_page(d: dict) -> str:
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
        "**Key-account fill** is the key account's value-weighted fill rate; `—` where no agent tracks it.",
        "",
    ]
    body = (section_nexus(d["nexus_rows"]) + section_ladder(d["runs"], d["arms"])
            + section_budget(d["budget"]) + section_worlds(d["worlds"])
            + LLM.section(sys.modules[__name__], d["llm"]))
    tail = ["## Limits of this study", ""] + [f"- {x}" for x in LIMITS] + [""]
    return "\n".join(head + body + tail)


# ── the same arrays as data (docs/demo/plan.md, WP D1) ───────────────────────

# Stable keys for the ladder's arms: the page's labels are prose and may be reworded.
ARM_KEYS = ("static", "central", "agents_v1", "prepare", "internal", "revenue", "tower")
ACTIVITY = {"reserved_units_drawn": "cp_reserved_used", "overtime_units": "cp_overtime",
            "pushed_out_units": "cp_pushed_out", "pulled_in_units": "cp_pulled_in",
            "confirmed_early_units": "cp_confirmed", "rehearsals": "cp_rehearsals",
            "plans_switched": "cp_rehearsal_switches"}


def stat(x: np.ndarray, d: int) -> Optional[dict]:
    """Mean and 95 % half-width, rounded to the digits the page prints."""
    m, h = mean_ci(x)
    if np.isnan(m):
        return None
    return {"mean": round(m, d) + 0.0, "half_width": round(h, d) + 0.0}


def delta(a: np.ndarray, b: np.ndarray, d: int) -> Optional[dict]:
    """A paired difference, with the page's own rule for `*` and `identical`."""
    m, h = mean_ci(a - b)
    if np.isnan(m):
        return None
    return {"mean": round(m, d) + 0.0, "half_width": round(h, d) + 0.0,
            "identical": bool(h == 0.0 and m == 0.0),
            "significant": bool(not (h == 0.0 or abs(m) <= h))}


def _series(x: np.ndarray, d: int) -> list[float]:
    return [round(float(v), d) + 0.0 for v in x]


def weekly(r: dict) -> dict:
    """Weekly means over the replications. The key customer's line is a ratio of
    sums, so a week in which it ordered nothing in one replication does not skew it."""
    w = r["_weekly"]
    dem = w["key_demanded"].sum(axis=0)
    key = np.divide(w["key_served"].sum(axis=0), dem, out=np.ones_like(dem), where=dem > 0)
    return {"fill": _series(w["fill"].mean(axis=0), 4), "key_fill": _series(key, 4),
            "backlog_units": _series(w["backlog"].mean(axis=0), 1)}


def network_data() -> dict:
    n = network()
    return {
        "suppliers": [{"id": x.id, "capacity_per_week": x.capacity_per_week} for x in n.suppliers],
        "materials": [{"id": x.id, "cost": x.cost} for x in n.materials],
        "products": [{"id": x.id, "unit_price": x.unit_price, "demand_per_week": x.demand_mode,
                      "demand_cv": x.demand_cv, "capacity_per_week": x.production_capacity}
                     for x in n.products],
        "bom": [{"product": x.product_id, "material": x.material_id, "rate": x.rate} for x in n.bom],
        "supply": [{"supplier": x.supplier_id, "material": x.material_id, "cost": x.cost,
                    "lead_time_weeks": x.lead_time_weeks} for x in n.supplier_links],
        "customers": [{"id": x.id, "key": x.id in KEY} for x in n.customers],
        "sales": [{"customer": x.customer_id, "product": x.product_id, "share": x.share}
                  for x in n.customer_links],
    }


def _sha(obj) -> str:
    import hashlib
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def baseline_data(r: dict) -> dict:
    """What the simulation baseline is made of: the project data and policies the engine read
    (by content hash), and the usual plan's steady-state weekly fill with no event, every
    replication pooled, as the Simulation Lab's Validation step pools it."""
    ds = json.loads(DATASET.read_text(encoding="utf-8"))
    inputs = {**{k: ds[k] for k in TABLES}, "customers": CUSTOMERS}
    policy = json.loads(PLATFORM.read_text(encoding="utf-8"))["policy"]
    fill = r["_weekly"]["fill"][:, WARMUP:WARMUP + WINDOW]
    return {
        "data": {"file": str(DATASET.relative_to(ROOT)), "sha256": _sha(inputs),
                 "rows": {k: len(v) for k, v in inputs.items()}},
        "policy": {"file": str(PLATFORM.relative_to(ROOT)), "sha256": _sha(policy)},
        "observed": "scripts/demo_project/empirical/fill_rate_pct.csv",
        "weekly_fill": [round(float(v), 4) + 0.0 for v in fill.ravel()],
    }


def build_data(d: dict) -> dict:
    arms, runs = d["arms"], d["runs"]
    ladder_rows, prev = [], None
    for key, (label, _) in zip(ARM_KEYS, arms):
        r = runs[label]
        on = not np.isnan(r["cp_rehearsals"]).all()
        ladder_rows.append({
            "key": key, "label": label,
            "fill": stat(r["fill_rate"], 3),
            "key_fill": stat(r["cp_key_fill_rate"], 3),
            # The same measure read by this script's observer, so the arm with no
            # agents has one too (the page prints `—` there: no agent tracks it).
            "key_fill_observed": stat(r["key_fill_observed"], 3),
            "lost_sales": stat(r["lost_sales_value"], 0),
            "cost_of_resilience": stat(r["cost_of_resilience"], 0),
            "net_revenue": stat(r["net"], 0),
            "d_fill": None if prev is None else delta(r["fill_rate"], prev["fill_rate"], 3),
            "d_net_revenue": None if prev is None else delta(r["net"], prev["net"], 0),
            "activity": ({k: round(float(np.mean(r[c])), 1) + 0.0 for k, c in ACTIVITY.items()}
                         if on else None),
            "weekly": weekly(r),
        })
        prev = r
    first, v1, last = runs[arms[0][0]], runs[arms[2][0]], runs[arms[-1][0]]
    top = sorted(d["nexus_rows"], key=lambda r: -float(r.average_eur))[:6]
    return {
        "generated_by": "scsim/scripts/study_control_tower.py",
        "engine_version": ENGINE_VERSION, "seed": SEED, "replications": REPS,
        "horizon_weeks": HORIZON, "measured_weeks": {"from": WARMUP, "to": WARMUP + WINDOW - 1},
        "preparedness_budget": BUDGET,
        "events": {
            "supply_warning": {"week": ONSET - 8, "upstream": SIGNAL[0]["target_id"], "supplier": SUP_A},
            "demand_forecast": {"week": SURGE_AT - 8, "customer": KEY_CUSTOMER, "product": PRODUCT,
                                "weeks_ahead": 8},
            "outage": {"supplier": SUP_A, "from_week": ONSET, "to_week": ONSET + WEEKS - 1,
                       "weeks": WEEKS},
            "rival": {"supplier": SUP_B, "units_per_week": RIVAL[0]["extra_units_per_week"],
                      "from_week": ONSET, "to_week": ONSET + WEEKS - 1},
            "surge": {"customer": KEY_CUSTOMER, "product": PRODUCT, "from_week": SURGE_AT,
                      "to_week": SURGE_AT + SURGE_WEEKS - 1, "factor": surge().factor},
        },
        "network": network_data(),
        "project": _mapped()["project"],
        "baseline": baseline_data(d["baseline_run"]),
        # What each id is called: the project's own names, and a short form for a sentence.
        "names": {k: {"name": v, "short": _short(k, v)} for k, v in sorted(_mapped()["names"].items())},
        "supplier_a_capacity": _series(first["_weekly"]["cap_a"].mean(axis=0), 1),
        "nexus": [{"rank": i, "target": r.target.id, "kind": r.target.kind,
                   "average_loss": round(float(r.average_eur), 0) + 0.0}
                  for i, r in enumerate(top, 1)],
        "ladder": ladder_rows,
        "end_to_end": {
            "vs_static": {"fill": delta(last["fill_rate"], first["fill_rate"], 3),
                          "net_revenue": delta(last["net"], first["net"], 0),
                          "lost_sales": delta(last["lost_sales_value"], first["lost_sales_value"], 0)},
            "vs_agents_v1": {"fill": delta(last["fill_rate"], v1["fill_rate"], 3),
                             "net_revenue": delta(last["net"], v1["net"], 0),
                             "lost_sales": delta(last["lost_sales_value"], v1["lost_sales_value"], 0)},
        },
        "budgets": [{
            "budget": row["budget"],
            "nexus": {"fill": stat(row["nexus"]["fill_rate"], 3),
                      "lost_sales": stat(row["nexus"]["lost_sales_value"], 0)},
            "volume": {"fill": stat(row["volume"]["fill_rate"], 3),
                       "lost_sales": stat(row["volume"]["lost_sales_value"], 0)},
            "d_fill": delta(row["nexus"]["fill_rate"], row["volume"]["fill_rate"], 3),
            "d_net_revenue": delta(row["nexus"]["net"], row["volume"]["net"], 0),
        } for row in d["budget"]],
        "worlds": [{
            "key": row["world"][0], "description": row["world"][1],
            "fill": {k.replace(" ", "_"): stat(row["runs"][k]["fill_rate"], 3) for k in WORLD_ARMS},
            "net_revenue": {k.replace(" ", "_"): stat(row["runs"][k]["net"], 0)
                            for k in WORLD_ARMS[1:]},
            "d_net_revenue": delta(row["runs"]["control tower"]["net"],
                                   row["runs"]["v1 agents"]["net"], 0),
        } for row in d["worlds"]],
        "llm_strategist": LLM.build_data(sys.modules[__name__], d["llm"]),
        "limits": LIMITS,
    }


def representative(r: dict) -> int:
    """The replication closest to the arm's average: smallest sum of standardised
    distances in fill rate and net revenue; ties go to the earlier replication."""
    z = np.zeros(len(r["fill_rate"]))
    for k in ("fill_rate", "net"):
        sd = float(np.std(r[k], ddof=1))
        if sd > 0:
            z += np.abs(r[k] - np.mean(r[k])) / sd
    return int(np.argmin(z))


def build_trace(d: dict) -> dict:
    """One replication of the full control tower with the decision log on.
    Recording is behaviour-neutral (scsim/core/decisions.py); the assert below
    holds this run to the same weekly fill as that replication of the study."""
    label, cp = d["arms"][-1]
    r = d["runs"][label]
    rep = representative(r)
    sc = scenario(WORLDS[0], cp)
    sc = sc.model_copy(update={"settings": sc.settings.model_copy(
        update={"trace_verbosity": TraceVerbosity.FULL_DEBUG})})
    compiled = compile_scenario(sc)
    t_w = (compiled.warmup or resolve_warmup(compiled)).adopted_week
    ctx = run_replication(compiled, rep, 0, resolve_events(compiled.model, t_w, 0, {}),
                          warmup_week=t_w)
    assert np.allclose(ctx.trace.fill_rate, r["_weekly"]["fill"][rep]), "trace run differs from the study's"
    log = ctx.decisions.export()
    lo, hi = TRACE_WEEKS
    weeks: dict[int, list] = {}
    for rec in log["records"]:
        if lo <= rec["week"] <= hi:
            weeks.setdefault(rec["week"], []).append(rec)
    kept = sum(len(v) for v in weeks.values())
    w = r["_weekly"]
    dem = w["key_demanded"][rep]
    key = np.divide(w["key_served"][rep], dem, out=np.ones_like(dem), where=dem > 0)
    return {
        "run_id": f"control-tower-study-replication-{rep + 1}",
        "generated_by": "scsim/scripts/study_control_tower.py",
        "engine_version": ENGINE_VERSION, "seed": SEED,
        "arm": ARM_KEYS[-1], "replication": rep + 1, "of_replications": REPS,
        "chosen_by": "closest to the arm's average fill rate and net revenue",
        "weeks_kept": {"from": lo, "to": hi}, "records_in_run": len(log["records"]),
        "this_replication": {
            "fill": round(float(r["fill_rate"][rep]), 3), "key_fill": round(float(r["cp_key_fill_rate"][rep]), 3),
            "lost_sales": round(float(r["lost_sales_value"][rep]), 0),
            "net_revenue": round(float(r["net"][rep]), 0),
            "weekly": {"fill": _series(w["fill"][rep], 4), "key_fill": _series(key, 4),
                       "backlog_units": _series(w["backlog"][rep], 1)},
        },
        "record_count": kept, "dropped": int(log["dropped"]), "expired": False,
        "weeks": [{"week": k, "records": weeks[k]} for k in sorted(weeks)],
    }


def build_weeks(d: dict) -> dict:
    """What the Control Tower page replays, per arm and week, as means over the
    replications: the share of each customer's orders delivered (a ratio of sums,
    by value), the units ordered from each supplier, and the score so far (orders
    delivered and sales not delivered since the first measured week). Read by the
    same observer as the key customer's line; nothing here feeds the report."""
    arms_out = []
    w0 = WARMUP
    for key, (label, _) in zip(ARM_KEYS, d["arms"]):
        r = d["runs"][label]
        rp = r["_replay"]
        served, demanded = rp["cust_served"], rp["cust_demanded"]          # rep × customer × week
        dem = demanded.sum(axis=0)
        fill = np.divide(served.sum(axis=0), dem, out=np.ones_like(dem), where=dem > 0)
        s_all, d_all = served.sum(axis=1), demanded.sum(axis=1)             # rep × week
        s_cum = np.cumsum(s_all[:, w0:], axis=1)
        d_cum = np.cumsum(d_all[:, w0:], axis=1)
        so_far = np.divide(s_cum, d_cum, out=np.ones_like(d_cum), where=d_cum > 0).mean(axis=0)
        missed = (d_cum - s_cum).mean(axis=0)
        pad = [1.0] * w0
        arms_out.append({
            "key": key,
            "customer_fill": {c: _series(fill[i], 4) for i, c in enumerate(rp["customers"])},
            "supplier_ordered_units": {s: _series(rp["sup_ordered"].mean(axis=0)[i], 1)
                                       for i, s in enumerate(rp["suppliers"])},
            "fill_so_far": pad + _series(so_far, 4),
            "not_delivered_so_far": [0.0] * w0 + _series(missed, 0),
        })
    return {
        "generated_by": "scsim/scripts/study_control_tower.py",
        "engine_version": ENGINE_VERSION, "seed": SEED, "replications": REPS,
        "horizon_weeks": HORIZON, "counted_from_week": w0,
        "what": "weekly means over the replications; orders are valued at their price",
        "arms": arms_out,
    }


def dump(obj: dict) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"


def build_all() -> dict[Path, str]:
    d = compute()
    return {PAGE: build_page(d), DATA: dump(build_data(d)), TRACE: dump(build_trace(d)),
            BY_WEEK: dump(build_weeks(d))}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true",
                    help="fail if a committed file differs from what this script produces")
    ap.add_argument("--record-llm", action="store_true",
                    help="ask a language model for the strategist's three answers and record them "
                         "(needs Deno and a provider key; never run by CI)")
    ap.add_argument("--llm-model", default=None, help="with --record-llm: a model id the platform knows")
    ap.add_argument("--write-llm-fixture", action="store_true",
                    help="write the hand-made EXAMPLE recording (labelled as a fixture everywhere)")
    args = ap.parse_args()
    if args.record_llm or args.write_llm_fixture:
        scores, _ = nexus_ranking()
        rec = LLM.build_recording(sys.modules[__name__], scores, live=args.record_llm, model_id=args.llm_model)
        LLM.DECISIONS.write_text(json.dumps(rec, ensure_ascii=False, indent=1) + "\n")
        print(f"wrote {LLM.DECISIONS.relative_to(ROOT)} ({'recorded' if args.record_llm else 'EXAMPLE fixture'})")
    files = build_all()
    if args.check:
        stale = [p for p, text in files.items() if not p.exists() or p.read_text() != text]
        for p in stale:
            print(f"✗ {p.relative_to(ROOT)} is stale — run scsim/scripts/study_control_tower.py")
        if stale:
            return 1
        for p in files:
            print(f"✓ {p.relative_to(ROOT)} matches the engine")
        return 0
    for p, text in files.items():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
        print(f"wrote {p.relative_to(ROOT)} ({len(text) / 1024:.0f} kB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
