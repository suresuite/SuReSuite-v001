# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
"""Demand shocks and customer reschedules — multi-agent-coordination.md §11.3."""
from __future__ import annotations

import numpy as np
import pytest

from scsim import Customer, CustomerLink, Material, Network, Product, Scenario, Supplier, SupplierLink, BomLine
from scsim.core.context import SimContext
from scsim.core.engine import compile_scenario, run_scenario
from scsim.stats.seeds import world_streams
from scsim.entities.disruption import DemandShock
from scsim.entities.enums import DemandModel

from .conftest import make_settings


def network(stochastic: bool = True) -> Network:
    dm = DemandModel.NORMAL if stochastic else DemandModel.DETERMINISTIC
    return Network(
        suppliers=[Supplier(id="S")],
        materials=[Material(id="m", cost=1.0)],
        products=[Product(id="P1", unit_price=10.0, demand_mode=50.0, demand_cv=(0.15 if stochastic else None), demand_model=dm,
                          production_capacity=500),
                  Product(id="P2", unit_price=10.0, demand_mode=30.0, demand_cv=(0.15 if stochastic else None), demand_model=dm,
                          production_capacity=500)],
        bom=[BomLine(product_id="P1", material_id="m", rate=1), BomLine(product_id="P2", material_id="m", rate=1)],
        supplier_links=[SupplierLink(supplier_id="S", material_id="m", cost=1.0, lead_time_weeks=1)],
        customers=[Customer(id="K"), Customer(id="R")],
        customer_links=[CustomerLink(customer_id="K", product_id="P1", share=0.4),
                        CustomerLink(customer_id="R", product_id="P1", share=0.6),
                        CustomerLink(customer_id="R", product_id="P2", share=1.0)],
    )


def scenario(shocks=(), stochastic=True) -> Scenario:
    return Scenario(name="ds", network=network(stochastic), settings=make_settings(),
                    demand_shocks=list(shocks))


def context(sc: Scenario) -> SimContext:
    compiled = compile_scenario(sc)
    return SimContext(compiled.model, world_streams(sc.settings.project_seed, 0, 0), [], keep_matrices=False)


def test_no_shock_schedule_and_results_are_unchanged():
    base = context(scenario())
    assert base.demand_schedule_rows is None  # no materialization, the old path
    # Byte identity of every existing scenario is the frozen digests'
    # (test_golden_digests.py); here: the shock list being empty is the old path.
    assert compile_scenario(scenario()).model.demand_shocks == []


def test_a_product_shock_multiplies_its_window_only():
    base = context(scenario())
    shocked = context(scenario([DemandShock(product_id="P1", start_week=20, duration_weeks=5, factor=1.5)]))
    np.testing.assert_allclose(shocked.demand_schedule[0, 20:25], base.demand_schedule[0, 20:25] * 1.5)
    np.testing.assert_allclose(shocked.demand_schedule[0, :20], base.demand_schedule[0, :20])
    np.testing.assert_allclose(shocked.demand_schedule[0, 25:], base.demand_schedule[0, 25:])
    np.testing.assert_allclose(shocked.demand_schedule[1], base.demand_schedule[1])


def test_a_customer_shock_moves_only_that_row():
    sc = scenario([DemandShock(product_id="P1", customer_id="K", start_week=20, duration_weeks=3, factor=2.0)])
    base, shocked = context(scenario()), context(sc)
    m = shocked.model
    k = m.row_ids.index("K::P1")
    r = m.row_ids.index("R::P1")
    p1 = base.demand_schedule[0]
    np.testing.assert_allclose(shocked.demand_schedule_rows[k, 20:23], p1[20:23] * 0.4 * 2.0)
    np.testing.assert_allclose(shocked.demand_schedule_rows[r, 20:23], p1[20:23] * 0.6)
    np.testing.assert_allclose(shocked.demand_schedule[0, 20:23], p1[20:23] * 1.4)


def test_a_shock_moves_no_random_number():
    """Same world draws with and without a shock: outside the window the realized
    demand is identical, so arms compare under common random numbers."""
    sh = [DemandShock(product_id="P2", start_week=30, duration_weeks=10, factor=0.0)]
    a = context(scenario()).demand_schedule
    b = context(scenario(sh)).demand_schedule
    np.testing.assert_allclose(b[:, :30], a[:, :30])
    assert (b[1, 30:40] == 0).all()


def test_a_shock_reaches_the_realized_demand():
    sh = [DemandShock(product_id="P1", start_week=20, duration_weeks=20, factor=1.6)]
    a = run_scenario(scenario(stochastic=False)).aggregates
    b = run_scenario(scenario(sh, stochastic=False)).aggregates
    assert b["demand_value"]["mean"] > a["demand_value"]["mean"]


@pytest.mark.parametrize("bad, match", [
    (dict(product_id="nope"), "unknown product"),
    (dict(product_id="P2", customer_id="K"), "does not buy"),
    (dict(product_id="P1", customer_id="ghost"), "unknown customer"),
])
def test_a_shock_naming_nothing_is_refused(bad, match):
    sh = DemandShock(**dict(dict(start_week=10, duration_weeks=2, factor=1.2), **bad))
    with pytest.raises(Exception, match=match):
        compile_scenario(scenario([sh]))


def test_reschedule_conserves_and_updates_the_current_week():
    ctx = context(scenario())
    m = ctx.model
    k = m.row_ids.index("K::P1")
    total = ctx.demand_schedule.sum()
    ctx.week = 12
    ctx.demand = ctx.demand_schedule[:, 12].copy()
    ctx.demand_rows = ctx.demand[m.row_prod] * m.row_share
    before_now, before_later = ctx.demand_rows[k], ctx.demand_schedule_rows if ctx.demand_schedule_rows is not None else None
    moved = ctx.reschedule_demand(k, 12, 15, 5.0)
    assert moved == pytest.approx(5.0)
    assert ctx.demand_schedule.sum() == pytest.approx(total)
    assert ctx.demand_rows[k] == pytest.approx(before_now - 5.0)
    assert ctx.demand_rescheduled == pytest.approx(5.0)
    # Never below zero: asking for more than the row ordered moves what it ordered.
    left = ctx.demand_schedule_rows[k, 12]
    assert ctx.reschedule_demand(k, 12, 16, 1e9) == pytest.approx(left)
    assert ctx.demand_schedule_rows[k, 12] == pytest.approx(0.0)
    del before_later
