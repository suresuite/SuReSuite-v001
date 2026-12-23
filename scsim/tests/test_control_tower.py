# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
"""Roster v2 — the control tower (multi-agent-coordination.md §11).

Each lever against its own counterfactual, the guardrails (no leak from a
rehearsal, no read of the realized future), and the world's common random
numbers."""
from __future__ import annotations

import copy

import numpy as np
import pytest

from scsim import (BomLine, Customer, CustomerLink, DisruptionEvent, Material, Network, Product,
                   Scenario, Supplier, SupplierLink)
from scsim.agents import rehearsal as R
from scsim.core.engine import compile_scenario, run_replication, run_scenario
from scsim.entities.disruption import DemandShock
from scsim.entities.enums import DemandModel, EffectType
from scsim.policies.registry import check_portfolio

from .conftest import make_settings

OUTAGE_A = DisruptionEvent(target_id="A", start=30, duration=16,
                           effect_type=EffectType.CAPACITY_REDUCTION, capacity_factor=0.0)
SURGE_K = DemandShock(product_id="P2", customer_id="K", start_week=34, duration_weeks=12, factor=1.8)
RIVAL = [{"supplier_id": "B", "surge_with": "A", "extra_units_per_week": 120, "max_premium_pct": 40}]
SIGNAL = [{"target_id": "T2-X", "sensed_week": 22, "status": "verified",
           "duration_estimate_weeks": 14, "onset_delay_weeks": 8}]
MAP = [{"upstream_id": "T2-X", "supplier_id": "A", "confidence": "verified"}]
DSIG = [{"product_id": "P2", "customer_id": "K", "sensed_week": 26, "start_week": 34,
         "duration_weeks": 12, "factor_estimate": 1.7}]
THIN = {"coverage_weeks": {"nominal": 3, "alert": 3, "crisis": 3}}
V1 = dict(risk_signals=SIGNAL, exposure_map=MAP, competing_buyers=RIVAL)
NEXUS = {"A": 17_500.0, "mA": 17_500.0, "B": 10_600.0, "mB": 10_600.0, "C": 4_900.0, "mC": 4_900.0}


def network() -> Network:
    """Three products share mA (A primary, B alternative — the nexus); P1 and P2
    share mB at B; P3 needs the expensive mC (C, alternative E); P1 needs mD
    (D, six-week lead time). K is the key account."""
    dm = DemandModel.DETERMINISTIC
    return Network(
        suppliers=[Supplier(id="A", capacity_per_week=160), Supplier(id="B", capacity_per_week=220),
                   Supplier(id="C", capacity_per_week=120), Supplier(id="D", capacity_per_week=200),
                   Supplier(id="E", capacity_per_week=90)],
        materials=[Material(id="mA", cost=1.5), Material(id="mB", cost=3.0),
                   Material(id="mC", cost=8.0), Material(id="mD", cost=2.0)],
        products=[Product(id="P1", unit_price=30.0, demand_mode=60, demand_model=dm, production_capacity=110),
                  Product(id="P2", unit_price=45.0, demand_mode=40, demand_model=dm, production_capacity=46),
                  Product(id="P3", unit_price=60.0, demand_mode=25, demand_model=dm, production_capacity=45)],
        bom=[BomLine(product_id="P1", material_id="mA", rate=1), BomLine(product_id="P1", material_id="mB", rate=1),
             BomLine(product_id="P1", material_id="mD", rate=1),
             BomLine(product_id="P2", material_id="mA", rate=1), BomLine(product_id="P2", material_id="mB", rate=1),
             BomLine(product_id="P3", material_id="mA", rate=1), BomLine(product_id="P3", material_id="mC", rate=1)],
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


def scenario(cp=None, events=(OUTAGE_A,), shocks=(SURGE_K,), extra=None, **settings) -> Scenario:
    policies = {"inventory_control": THIN}
    if cp is not None:
        policies["coordinated_planning"] = cp
    policies.update(extra or {})
    kw = dict(horizon=80, warmup_end=10, analysis_window=65, detection_lag_weeks=1, model_seeds=2)
    kw.update(settings)
    return Scenario(name="ct", network=network(), settings=make_settings(**kw),
                    events=list(events), demand_shocks=list(shocks), policies=policies)


def agg(cp=None, **kw) -> dict:
    return run_scenario(scenario(cp, **kw), debug=True).aggregates


def mean(a: dict, k: str) -> float:
    return a[k]["mean"]


def replicate(cp, **kw):
    compiled = compile_scenario(scenario(cp, **kw))
    from scsim.disruption.injector import resolve_events
    ev = resolve_events(compiled.model, compiled.model.settings.warmup_end, 0)
    return compiled, ev


# ── neutrality ────────────────────────────────────────────────────────────

def test_roster_v2_names_change_no_number():
    a, b = agg(V1), agg(dict(V1, managers=True))
    for k in ("fill_rate", "lost_sales_value", "cost_of_resilience"):
        assert mean(a, k) == mean(b, k)


def test_v2_levers_off_report_no_v2_kpis():
    assert "cp_pushed_out" not in agg(V1)
    assert "cp_pushed_out" in agg(dict(V1, pushout=True))


def test_customer_flexibility_is_common_random_numbers():
    def flex(cp):
        compiled, ev = replicate(cp, model_seeds=1)
        ctx = run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
        return [(c.pushout_flex, c.pullin_flex) for c in ctx.policy_state["coordinated_planning"]["customers"]]
    assert flex(V1) == flex(dict(V1, pushout=True, pullin=True, mode="central"))


def test_unknown_customer_or_product_is_refused():
    from scsim.core.engine import CompileError
    with pytest.raises(CompileError, match="unknown_customer"):
        compile_scenario(scenario(dict(key_customers=["ghost"])))
    with pytest.raises(CompileError, match="unknown_product"):
        compile_scenario(scenario(dict(demand_signals=[dict(DSIG[0], product_id="nope")])))


def test_nexus_ranking_without_scores_warns():
    issues = check_portfolio(scenario(dict(prep_ranking="nexus", prep_budget=500)))
    assert any(i.code == "nexus_scores_missing" for i in issues)


# ── the levers ────────────────────────────────────────────────────────────

def test_pushout_turns_lost_sales_into_later_orders_and_conserves_demand():
    off, on = agg(V1), agg(dict(V1, pushout=True))
    assert mean(on, "cp_pushed_out") > 0
    assert mean(on, "lost_sales_value") < mean(off, "lost_sales_value")
    compiled, ev = replicate(dict(V1, pushout=True), model_seeds=1)
    ctx = run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
    st = ctx.policy_state["coordinated_planning"]
    # Conserving: the schedule's total over the horizon and the tail is unchanged
    # (what leaves a week arrives in another).
    assert ctx.demand_schedule.sum() == pytest.approx(st["orig_rows"].sum())
    # No customer moved more of an order than its flexibility allowed.
    sales = st["sales"]
    for (r, t), moved in sales.moved_out.items():
        cust = st["customers"][int(ctx.model.row_cust[r])]
        assert moved <= cust.pushout_flex * st["orig_rows"][r, t] + 1e-9


def test_key_accounts_are_asked_last():
    compiled, ev = replicate(dict(V1, pushout=True, key_customers=["K"]), model_seeds=1)
    ctx = run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
    sales = ctx.policy_state["coordinated_planning"]["sales"]
    order = [ctx.model.row_ids[int(r)] for r in sales.order]
    k_first = min(i for i, rid in enumerate(order) if rid.startswith("K::"))
    others_last = max(i for i, rid in enumerate(order) if not rid.startswith("K::"))
    assert k_first > others_last


def test_pullin_needs_a_belief_of_demand_above_capacity():
    quiet = agg(dict(V1, pullin=True), events=(), shocks=())
    assert mean(quiet, "cp_pulled_in") == 0.0
    warned = agg(dict(V1, pullin=True, demand_signals=DSIG))
    assert mean(warned, "cp_pulled_in") > 0


def test_early_confirmation_shows_the_key_customers_true_orders_and_costs():
    compiled, ev = replicate(dict(V1, early_confirmation=True, key_customers=["K"]), model_seeds=1)
    ctx = run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
    st = ctx.policy_state["coordinated_planning"]
    ctx.week = 30
    b = st["belief"].rows(ctx, 31, 6)
    m = ctx.model
    key = st["belief"].key_rows
    true = (ctx.demand_schedule_rows if ctx.demand_schedule_rows is not None
            else ctx.demand_schedule[m.row_prod] * m.row_share[:, None])[:, 31:37]
    np.testing.assert_allclose(b[key], true[key])
    on = agg(dict(V1, early_confirmation=True, key_customers=["K"]))
    assert mean(on, "cost_monitoring") > 0 and mean(on, "cp_confirmed") > 0


def test_overtime_is_granted_only_when_it_pays_and_defers_to_pp5():
    on = agg(dict(V1, overtime=True))
    assert mean(on, "cp_overtime") > 0 and mean(on, "cost_overtime") > 0
    dear = agg(dict(V1, overtime=True, overtime_premium_pct=200))
    assert mean(dear, "cp_overtime") == 0.0
    issues = check_portfolio(scenario(dict(overtime=True), extra={"short_term_capacity": {}}))
    assert any(i.code == "overtime_deferred" for i in issues)


def test_nexus_and_volume_fund_different_protections_under_a_tight_budget():
    def funded(rank):
        compiled, ev = replicate(dict(V1, prep_ranking=rank, prep_budget=500, nexus_scores=NEXUS),
                                 model_seeds=1)
        ctx = run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
        plan = ctx.policy_state["coordinated_planning"]["prep_plan"]
        return {(a.kind, ctx.model.mat_ids[a.mat]) for a in plan.actions}, plan.spend_estimate
    nexus, spend_n = funded("nexus")
    volume, spend_v = funded("volume")
    # The nexus planner protects the shared material at its own supplier first;
    # the volume planner spends the same euros on the costliest flow.
    assert ("buffer", "mA") in nexus and ("buffer", "mA") not in volume
    assert spend_n <= 500 + 1e-6 and spend_v <= 500 + 1e-6


def test_nexus_preparedness_beats_volume_at_the_same_budget():
    """Same euros, different targets: volume buys stock of the costliest flow
    and protects nothing the outage touches."""
    for budget in (500, 1000):
        cp = dict(V1, managers=True, prep_budget=budget, nexus_scores=NEXUS)
        nexus = agg(dict(cp, prep_ranking="nexus"))
        volume = agg(dict(cp, prep_ranking="volume"))
        assert mean(nexus, "fill_rate") > mean(volume, "fill_rate") + 0.02
        assert mean(nexus, "lost_sales_value") < mean(volume, "lost_sales_value")


def test_reserved_capacity_is_served_before_a_rival_outbids():
    cp = dict(V1, prep_ranking="nexus", prep_budget=1000, nexus_scores=NEXUS)
    with_res, without = agg(cp), agg(V1)
    assert mean(with_res, "cp_reserved_used") > 0
    assert mean(with_res, "cost_multi_sourcing_premium") > mean(without, "cost_multi_sourcing_premium")
    assert mean(with_res, "lost_sales_value") < mean(without, "lost_sales_value")


# ── the harness: rehearsal in the twin ────────────────────────────────────

FULL = dict(V1, managers=True, overtime=True, pushout=True, pullin=True, early_confirmation=True,
            key_customers=["K"], demand_signals=DSIG, prep_ranking="nexus", prep_budget=1000,
            nexus_scores=NEXUS)


def test_rehearsing_one_candidate_changes_nothing(monkeypatch):
    """The belief copy writes nothing into the real run."""
    monkeypatch.setattr(R, "DEFAULT_CANDIDATES", {"as_planned": {}})
    a, b = agg(FULL), agg(dict(FULL, rehearsal=True))
    for k in ("fill_rate", "lost_sales_value", "cost_of_resilience"):
        assert mean(a, k) == mean(b, k)
    assert mean(b, "cp_rehearsals") > 0


def test_a_rehearsal_leaves_the_real_context_untouched():
    compiled, ev = replicate(dict(FULL, rehearsal=True), model_seeds=1)
    seen = []
    real = R.rehearse

    def spy(plugin, ctx, st, sp):
        if ctx.week == 32 and not seen:
            before = (ctx.on_hand.copy(), ctx.queue.copy(), ctx.pipeline.copy(),
                      ctx.demand_schedule.copy(), ctx.cost.weekly.copy(), ctx.trace.revenue_value.copy())
            out = real(plugin, ctx, st, sp)
            after = (ctx.on_hand, ctx.queue, ctx.pipeline, ctx.demand_schedule, ctx.cost.weekly,
                     ctx.trace.revenue_value)
            seen.append(all(np.array_equal(x, y) for x, y in zip(before, after)))
            return out
        return real(plugin, ctx, st, sp)

    R.rehearse = spy
    try:
        run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
    finally:
        R.rehearse = real
    assert seen == [True]


def test_a_rehearsal_never_reads_the_realized_future():
    """Scramble everything the firm cannot know — the drawn demand beyond the
    key customers' confirmation horizon and the true length of every event —
    and the rehearsal scores and commits exactly the same."""
    compiled, ev = replicate(dict(FULL, rehearsal=True), model_seeds=1)
    checked = []
    real = R.rehearse

    def spy(plugin, ctx, st, sp):
        out = real(plugin, ctx, st, sp)
        if ctx.week == 33 and not checked:
            t = ctx.week
            hz = plugin.params.confirmation_horizon_weeks
            key = st["belief"].key_rows
            saved = (ctx.demand_schedule.copy(),
                     None if ctx.demand_schedule_rows is None else ctx.demand_schedule_rows.copy(),
                     list(ctx.events))
            ctx._materialize_rows()
            rng = np.random.default_rng(11)
            rows = ctx.demand_schedule_rows
            rows[~key, t + 1:] = rng.uniform(0, 500, rows[~key, t + 1:].shape)
            rows[key, t + hz + 1:] = rng.uniform(0, 500, rows[key, t + hz + 1:].shape)
            ctx.demand_schedule = np.asarray(ctx.model.row_to_prod @ rows)
            from dataclasses import replace
            ctx.events = [replace(e, end=e.end + 9) for e in ctx.events]
            again = real(plugin, ctx, st, sp)
            ctx.demand_schedule, ctx.demand_schedule_rows, ctx.events = saved
            checked.append(out == again)
        return out

    R.rehearse = spy
    try:
        run_replication(compiled, 0, 0, ev, debug=True, warmup_week=10)
    finally:
        R.rehearse = real
    assert checked == [True]


def test_the_connected_ladder_improves_at_every_step():
    """The study's claim in miniature: each act adds service on this world."""
    steps = [V1,
             dict(V1, managers=True, prep_ranking="nexus", prep_budget=1000, nexus_scores=NEXUS),
             FULL,
             dict(FULL, rehearsal=True)]
    fills = [mean(agg(cp), "fill_rate") for cp in steps]
    assert fills == sorted(fills) and fills[-1] > fills[0] + 0.03
    assert mean(agg(None), "fill_rate") < fills[0]
