# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""P-X.2 coordinated_planning — the multi-agent planning layer.

Design: docs/design/multi-agent-coordination.md. Each test pins one claim the
design makes, so the document and the engine cannot drift apart.
"""
from __future__ import annotations

import numpy as np
import pytest

from scsim import BomLine, DisruptionEvent, Material, Network, Product, Scenario, Supplier, SupplierLink
from scsim.agents.roster import OrchestratorAgent, run_auction
from scsim.core.engine import CompileError, compile_scenario, run_replication, run_scenario
from scsim.entities.enums import DemandModel, EffectType, TraceVerbosity
from scsim.policies.registry import check_portfolio, get_entry

from .conftest import make_settings

THIN = {"coverage_weeks": {"nominal": 3, "alert": 3, "crisis": 3}}
OFF = dict(negotiation=False, eta_calibration=False, risk_sensing=False)
CENTRAL = dict(mode="central", **OFF)
IBP = dict(CENTRAL, cycle_weeks=4, plan_latency_weeks=4)
OUTAGE_A = DisruptionEvent(target_id="A", start=30, duration=16,
                           effect_type=EffectType.CAPACITY_REDUCTION, capacity_factor=0.0)
RIVAL_AT_B = [{"supplier_id": "B", "surge_with": "A", "extra_units_per_week": 120,
               "max_premium_pct": 10}]
SIGNAL = [{"target_id": "T2-X", "sensed_week": 22, "status": "verified",
           "duration_estimate_weeks": 14, "onset_delay_weeks": 8}]
MAP = [{"upstream_id": "T2-X", "supplier_id": "A", "confidence": "verified"}]


def network() -> Network:
    """Two products share mA (A primary, B alternative); P1 also needs mB from B,
    P2 needs mQ from Q (10-week lead time). B's spare is what A's outage fights over."""
    return Network(
        suppliers=[Supplier(id="A", capacity_per_week=150), Supplier(id="B", capacity_per_week=200),
                   Supplier(id="Q", capacity_per_week=80)],
        materials=[Material(id="mA", cost=2.0), Material(id="mB", cost=3.0), Material(id="mQ", cost=5.0)],
        products=[
            Product(id="P1", unit_price=20.0, demand_mode=60.0,
                    demand_model=DemandModel.DETERMINISTIC, production_capacity=200),
            Product(id="P2", unit_price=40.0, demand_mode=40.0,
                    demand_model=DemandModel.DETERMINISTIC, production_capacity=200),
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
        ],
    )


def scenario(cp=None, events=(), extra=None, **settings) -> Scenario:
    policies = {"inventory_control": THIN}
    if cp is not None:
        policies["coordinated_planning"] = cp
    policies.update(extra or {})
    kw = dict(horizon=80, warmup_end=10, analysis_window=65, detection_lag_weeks=1)
    kw.update(settings)
    return Scenario(name="cp", network=network(), settings=make_settings(**kw),
                    events=list(events), policies=policies)


def fr(cp=None, events=(), extra=None, **settings) -> float:
    return run_scenario(scenario(cp, events, extra, **settings), debug=True).aggregates["fill_rate"]["mean"]


def agg(cp=None, events=(), **settings) -> dict:
    return run_scenario(scenario(cp, events, **settings), debug=True).aggregates


# ── registration and contracts ────────────────────────────────────────────

def test_registered_as_implemented_cross_cutting():
    entry = get_entry("coordinated_planning")
    assert entry.catalog_ref == "P-X.2"
    assert entry.status.value == "implemented"
    assert entry.stage.value == "cross"
    compile_scenario(scenario({}))  # every hook passes the §9.2 load-time contract


def test_conflicting_rerouting_is_refused():
    with pytest.raises(CompileError, match="conflicting_rerouting"):
        compile_scenario(scenario({}, extra={"backup_supplier": {}}))


def test_unknown_supplier_is_refused():
    with pytest.raises(CompileError, match="unknown_supplier"):
        compile_scenario(scenario({"exposure_map": [{"upstream_id": "X", "supplier_id": "nope"}]}))


def test_signal_with_no_exposure_is_a_warning():
    issues = check_portfolio(scenario({"risk_signals": [dict(SIGNAL[0], target_id="ghost")]}))
    assert any(i.code == "signal_without_exposure" and i.severity == "warning" for i in issues)


# ── neutrality and honesty ────────────────────────────────────────────────

def test_no_disruption_means_no_action():
    a = agg({})
    assert a["fill_rate"]["mean"] == pytest.approx(fr())
    assert a["cp_alt_confirmed"]["mean"] == 0
    assert a["cost_of_resilience"]["mean"] == pytest.approx(0.0)


def test_recording_the_conversation_changes_nothing():
    """The message log rides the decision-trace channel, which is behaviour-neutral."""
    plain = run_scenario(scenario({"competing_buyers": RIVAL_AT_B}, [OUTAGE_A], model_seeds=1),
                         debug=True)
    traced = run_scenario(scenario({"competing_buyers": RIVAL_AT_B}, [OUTAGE_A], model_seeds=1,
                                   trace_verbosity=TraceVerbosity.FULL_DEBUG), debug=True)
    for k in ("fill_rate", "lost_sales_value", "cost_of_resilience", "cp_alt_confirmed"):
        assert traced.aggregates[k]["mean"] == pytest.approx(plain.aggregates[k]["mean"])
    recs = traced.decision_trace["records"]
    kinds = {r["rationale"] for r in recs}
    assert {"plan_formed", "msg_cfp", "msg_propose", "msg_confirm", "alt_confirmed"} <= kinds
    assert all(r["policy"] == "coordinated_planning" for r in recs)


def test_process_alone_adds_nothing_when_unconstrained():
    """The INCOM finding, as an invariant: with the same information and no
    binding budget, one planner and the agent roster decide identically."""
    assert fr(dict(mode="mas", **OFF), [OUTAGE_A]) == pytest.approx(fr(CENTRAL, [OUTAGE_A]))


def test_the_agents_never_read_future_demand(monkeypatch):
    """Gate `plan-from-demand`: scrambling every demand draw after the planning
    week does not move the plan the agents form."""
    compiled = compile_scenario(scenario({"competing_buyers": RIVAL_AT_B}, [OUTAGE_A],
                                         model_seeds=1))
    real = OrchestratorAgent.plan
    checked = []

    def spy(self, ctx):
        plan = real(self, ctx)
        if ctx.week == 33:
            rng = np.random.default_rng(7)
            ctx.demand_schedule[:, 34:] = rng.uniform(0, 1e4, ctx.demand_schedule[:, 34:].shape)
            again = real(self, ctx)
            checked.append([(d.mat, d.link, d.units_per_week, d.bid_pct) for d in plan.sourcing]
                           == [(d.mat, d.link, d.units_per_week, d.bid_pct) for d in again.sourcing])
        return plan

    monkeypatch.setattr(OrchestratorAgent, "plan", spy)
    run_replication(compiled, 0, 0, [e for e in compiled_events(compiled)], debug=True)
    assert checked == [True]


def compiled_events(compiled):
    from scsim.disruption.injector import resolve_events
    return resolve_events(compiled.model, compiled.model.settings.warmup_end, 0)


def test_world_draws_are_common_random_numbers():
    """Supplier biases and report noise do not depend on what the firm decides."""
    def biases(cp):
        compiled = compile_scenario(scenario(cp, [OUTAGE_A], model_seeds=1))
        ctx = run_replication(compiled, 0, 0, compiled_events(compiled), debug=True)
        return [a.bias for a in ctx.policy_state["coordinated_planning"]["suppliers"]]
    assert biases({}) == biases(IBP)


# ── the mechanisms, each against its own counterfactual ───────────────────

def test_weekly_beats_monthly_and_both_beat_static():
    static, ibp, weekly = fr(None, [OUTAGE_A]), fr(IBP, [OUTAGE_A]), fr(CENTRAL, [OUTAGE_A])
    assert static < ibp < weekly


def test_negotiation_wins_contested_capacity():
    """A rival buyer surges at B when A is down. Without the protocol the firm
    orders at list price and is served after the rival; with it, the supply agent
    learns the market premium and outbids where the material's margin carries it."""
    base = dict(risk_sensing=False, eta_calibration=False, competing_buyers=RIVAL_AT_B)
    without = agg(dict(base, negotiation=False), [OUTAGE_A])
    with_ = agg(dict(base, negotiation=True), [OUTAGE_A])
    assert with_["cp_alt_confirmed"]["mean"] > without["cp_alt_confirmed"]["mean"]
    assert with_["fill_rate"]["mean"] > without["fill_rate"]["mean"]


def test_calibration_shrinks_eta_error():
    biased = dict(risk_sensing=False, supplier_eta_bias_mean=0.4, supplier_eta_bias_sd=0.0)
    raw = agg(dict(biased, eta_calibration=False), [OUTAGE_A])["cp_eta_abs_error_weeks"]["mean"]
    cal = agg(dict(biased, eta_calibration=True), [OUTAGE_A])["cp_eta_abs_error_weeks"]["mean"]
    assert cal < raw


def test_risk_signal_through_the_map_builds_cover_before_the_outage():
    with_sig = dict(competing_buyers=RIVAL_AT_B, risk_signals=SIGNAL, exposure_map=MAP)
    sensed = agg(with_sig, [OUTAGE_A])
    blind = agg(dict(with_sig, risk_sensing=False), [OUTAGE_A])
    assert sensed["cp_alerts_raised"]["mean"] == 1
    assert sensed["cp_buffer_confirmed"]["mean"] > 0
    assert sensed["fill_rate"]["mean"] > blind["fill_rate"]["mean"]


def test_provisional_signal_raises_no_alert():
    weak = [dict(SIGNAL[0], status="provisional")]
    a = agg(dict(risk_signals=weak, exposure_map=MAP), [OUTAGE_A])
    assert a["cp_alerts_raised"]["mean"] == 0
    assert a["cp_buffer_confirmed"]["mean"] == 0


def test_a_false_alarm_costs_and_says_so():
    """A verified signal with no outage behind it: cover is bought, and the cost
    of resilience shows it — never hidden, never a service gain."""
    a = agg(dict(risk_signals=SIGNAL, exposure_map=MAP))
    assert a["cp_buffer_confirmed"]["mean"] > 0
    assert a["cost_of_resilience"]["mean"] > 0
    assert a["fill_rate"]["mean"] == pytest.approx(fr())


def test_budget_binds_and_the_finance_agent_says_no():
    a = agg(dict(weekly_budget=1.0, competing_buyers=RIVAL_AT_B, risk_sensing=False), [OUTAGE_A])
    assert a["cp_actions_rejected"]["mean"] > 0


def test_suppliers_never_confirm_more_than_they_have():
    """Execution is the supplier agents' word: confirmed units at B never exceed
    B's capacity net of what it already owes the firm that week."""
    res = run_scenario(scenario({"competing_buyers": RIVAL_AT_B}, [OUTAGE_A], model_seeds=1,
                                trace_verbosity=TraceVerbosity.FULL_DEBUG), debug=True)
    by_week: dict[int, float] = {}
    for r in res.decision_trace["records"]:
        if r["rationale"] == "alt_confirmed" and r["inputs"]["supplier"] == "B":
            by_week[r["week"]] = by_week.get(r["week"], 0.0) + r["decision"]["confirmed"]
    assert by_week and max(by_week.values()) <= 200.0 + 1e-6


def test_plan_comes_into_force_after_its_latency():
    res = run_scenario(scenario(IBP, [OUTAGE_A], model_seeds=1,
                                trace_verbosity=TraceVerbosity.FULL_DEBUG), debug=True)
    formed = [r for r in res.decision_trace["records"] if r["rationale"] == "plan_formed"]
    assert all(r["inputs"]["effective_from"] == r["week"] + 4 for r in formed)
    assert all(r["inputs"]["effective_to"] - r["inputs"]["effective_from"] == 4 for r in formed)
    assert [r["week"] for r in formed][:3] == [0, 4, 8]


def test_auction_serves_highest_premium_and_standing_buyers_on_ties():
    out = run_auction(100.0, [(0, 80.0, 5.0), (1, 50.0, 0.0)], [("rival", 60.0, 5.0)])
    assert out == {0: 40.0, 1: 0.0}            # rival wins the 5 % tie, firm gets the rest
    out = run_auction(100.0, [(0, 80.0, 11.0)], [("rival", 60.0, 10.0)])
    assert out == {0: 80.0}
    assert run_auction(float("inf"), [(0, 5.0, 0.0)], []) == {0: 5.0}
