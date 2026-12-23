# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""`recovery.coordination` → P-X.2 (blueprint G23; multi-agent-coordination.md §10 X2.1–X2.2).

The platform carries the coordinating agents in the scenario's recovery playbook:
settings, the Disruption Sentinel's risk signals and the Network Cartographer's
exposure map. What these hold:

* off unless `coordination.enabled` is true, and off while recovery is off;
* settings are validated against P-X.2's own model, one at a time, and a refused
  value is dropped with its reason rather than failing the run;
* signals convert days to weeks on the event rule; edges to an unknown supplier
  are skipped and said (P-X.2 would refuse the run);
* the backup supplier policy is not added beside the agents, and that is said;
* a "day 1" signal, like a "day 1" event, lands on the first measured week, and
  the shift is counted (`cp_signals_shifted`).
"""
from __future__ import annotations

from scsim.core.engine import run_scenario
from scsim.io.project_map import (
    BomArc,
    MaterialRow,
    OutboundArc,
    ProductRow,
    ProjectData,
    ScenarioSettings,
    SupplierRow,
    SupplyArc,
    from_project_data,
)

KW = dict(replications=2, horizon_days=560, warmup_mode="manual", warmup_days=70)


def _base(recovery: dict | None, **scenario_kw) -> ProjectData:
    """s1 (primary, 2 weeks) and s2 (alternative, 3 weeks, capacity 200) → m1 → p1."""
    d = ProjectData(
        suppliers=[SupplierRow(id="s1", capacity_per_week=150.0),
                   SupplierRow(id="s2", capacity_per_week=200.0)],
        materials=[MaterialRow(id="m1", cost=2.0)],
        products=[ProductRow(id="p1", sell_price=20.0, demand_mean=100.0,
                             production_capacity=200.0)],
        supply_arcs=[
            SupplyArc(supplier_id="s1", material_id="m1", unit_price=2.0,
                      lead_time=2, lead_time_unit="week"),
            SupplyArc(supplier_id="s2", material_id="m1", unit_price=2.4,
                      lead_time=3, lead_time_unit="week"),
        ],
        bom=[BomArc(product_id="p1", material_id="m1", consumption_rate=1.0)],
        outbound=[OutboundArc(product_id="p1", customer_id="c1", unit_price=20.0,
                              volume=100.0, time_unit="week")],
        scenario=ScenarioSettings(**scenario_kw),
    )
    if recovery is not None:
        d.policies = {"default": {"recovery": recovery}}
    return d


def _warn(res, field: str) -> list[str]:
    return [m.reason for m in res.warnings if m.field == field]


SIGNAL = {"target": "supplier:s1", "sensed_day": 7, "status": "verified",
          "duration_days": 84, "event_type": "fire"}


def test_off_unless_enabled_and_off_while_recovery_is_off():
    assert "coordinated_planning" not in from_project_data(_base({})).scenario.policies
    assert "coordinated_planning" not in from_project_data(
        _base({"coordination": {"mode": "mas"}})).scenario.policies
    res = from_project_data(_base({"enabled": False, "coordination": {"enabled": True}}))
    assert "coordinated_planning" not in res.scenario.policies
    assert any("switched off" in m for m in _warn(res, "enabled"))


def test_settings_signals_and_edges_reach_p_x2():
    res = from_project_data(_base({"coordination": {
        "enabled": True, "mode": "central", "cycle_weeks": 4, "plan_latency_weeks": 4,
        "risk_signals": [SIGNAL, {"target_id": "Upstream GmbH", "sensed_week": 3,
                                  "onset_delay_days": 56, "status": "corroborated"}],
        "exposure_map": [{"upstream_id": "Upstream GmbH", "supplier_id": "supplier:s1",
                          "confidence": "provisional"}],
        "provenance": {"alert": "a1"},
    }}))
    p = res.scenario.policies["coordinated_planning"]
    assert (p["mode"], p["cycle_weeks"], p["plan_latency_weeks"]) == ("central", 4, 4)
    s0, s1 = p["risk_signals"]
    assert (s0["target_id"], s0["sensed_week"], s0["duration_estimate_weeks"]) == ("s1", 1, 12.0)
    assert (s1["sensed_week"], s1["onset_delay_weeks"], s1["status"]) == (3, 8.0, "corroborated")
    assert p["exposure_map"] == [{"upstream_id": "Upstream GmbH", "supplier_id": "s1",
                                  "confidence": "provisional"}]
    assert any("2 risk signal(s), 1 exposure edge(s)" in m for m in _warn(res, "enabled"))


def test_a_refused_setting_is_dropped_with_its_reason():
    res = from_project_data(_base({"coordination": {
        "enabled": True, "cycle_weeks": 99, "mode": "swarm", "max_bid_pct": 20,
        "supplier_eta_bias_mean": 0.5, "colour": "blue"}}))
    p = res.scenario.policies["coordinated_planning"]
    assert p == {"max_bid_pct": 20}
    assert _warn(res, "cycle_weeks") and _warn(res, "mode")
    assert any("world assumption" in m for m in _warn(res, "supplier_eta_bias_mean"))
    assert any("not a coordinated_planning setting" in m for m in _warn(res, "colour"))


def test_bad_signals_and_foreign_edges_are_skipped_and_said():
    res = from_project_data(_base({"coordination": {
        "enabled": True,
        "risk_signals": ["s1", {"target": "s1", "status": "rumour"}, SIGNAL],
        "exposure_map": [{"upstream_id": "X", "supplier_id": "s9"}, {"upstream_id": "", "supplier_id": "s2"}],
    }}))
    p = res.scenario.policies["coordinated_planning"]
    assert len(p["risk_signals"]) == 1 and "exposure_map" not in p
    assert len(_warn(res, "risk_signals")) == 2
    assert any("'s9'" in m for m in _warn(res, "supplier_id"))
    assert len(_warn(res, "exposure_map")) == 1


def test_the_backup_supplier_is_not_added_beside_the_agents():
    rec = {"response": ["dual_source_activate"]}
    assert "backup_supplier" in from_project_data(_base(rec)).scenario.policies
    res = from_project_data(_base({**rec, "coordination": {"enabled": True}}))
    assert "backup_supplier" not in res.scenario.policies
    assert "coordinated_planning" in res.scenario.policies
    assert any("rerouted twice" in m for m in _warn(res, "backup_supplier"))


def _run(recovery: dict, schedule: list[dict]) -> dict:
    d = _base(recovery, **KW)
    d.scenario.disruption_schedule = schedule
    return run_scenario(from_project_data(d).scenario).aggregates


DAY1_OUTAGE = [{"target": "supplier:s1", "start_day": 1, "duration_days": 84, "magnitude_pct": 100}]


def test_a_day_one_signal_lands_on_the_first_measured_week_and_is_counted():
    agg = _run({"coordination": {"enabled": True, "risk_signals": [dict(SIGNAL, sensed_day=1)]}},
               DAY1_OUTAGE)
    assert agg["cp_signals_shifted"]["mean"] == 1.0
    agg = _run({"coordination": {"enabled": True, "risk_signals": [dict(SIGNAL, sensed_day=140)]}},
               DAY1_OUTAGE)
    assert agg["cp_signals_shifted"]["mean"] == 0.0


def test_a_mapped_deep_tier_signal_buys_its_onset_delay():
    """The Cartographer's edge turns a signal on a firm the project does not buy from
    into an alert on s1 before s1 stops: the agents buffer, and lose fewer sales than
    the same agents without the signal."""
    outage = [{"target": "supplier:s1", "start_week": 18, "duration_weeks": 12, "magnitude_pct": 100}]
    upstream = {"target_id": "Upstream GmbH", "sensed_day": 1, "onset_delay_days": 56,
                "duration_days": 84, "status": "verified"}
    edge = {"upstream_id": "Upstream GmbH", "supplier_id": "s1", "confidence": "verified"}
    blind = _run({"coordination": {"enabled": True}}, outage)
    sensed = _run({"coordination": {"enabled": True, "risk_signals": [upstream],
                                    "exposure_map": [edge]}}, outage)
    assert sensed["cp_alerts_raised"]["mean"] == 1.0
    assert sensed["cp_buffer_confirmed"]["mean"] > 0.0
    assert sensed["lost_sales_value"]["mean"] < blind["lost_sales_value"]["mean"]
    unmapped = _run({"coordination": {"enabled": True, "risk_signals": [upstream]}}, outage)
    assert unmapped["cp_alerts_raised"]["mean"] == 0.0


def test_roster_v2_inputs_reach_p_x2_and_unknown_ids_are_skipped():
    """§11: key accounts, demand signals and the nexus ranking are inputs; an id
    the project does not have is skipped and said; customer flexibility is a world
    assumption and refused."""
    coord = {"enabled": True, "managers": True, "pushout": True, "early_confirmation": True,
             "key_customers": ["customer:c1", "ghost"],
             "demand_signals": [
                 {"product_id": "p1", "customer_id": "c1", "sensed_week": 12, "start_week": 20,
                  "duration_weeks": 6, "factor_estimate": 1.5},
                 {"product_id": "nope", "sensed_week": 12, "start_week": 20,
                  "duration_weeks": 6, "factor_estimate": 1.5}],
             "nexus_scores": {"material:m1": 900, "s1": "x"},
             "customer_pushout_flex_mean": 0.9}
    res = from_project_data(_base({"coordination": coord}, **KW))
    cp = res.scenario.policies["coordinated_planning"]
    assert cp["key_customers"] == ["c1"] and cp["managers"] is True
    assert [s["product_id"] for s in cp["demand_signals"]] == ["p1"]
    assert cp["nexus_scores"] == {"m1": 900.0}
    assert "customer_pushout_flex_mean" not in cp
    assert any("ghost" in m for m in _warn(res, "key_customers"))
    assert any("nope" in m for m in _warn(res, "product_id"))
    assert any("world assumption" in m for m in _warn(res, "customer_pushout_flex_mean"))
    assert run_scenario(res.scenario).aggregates["cp_confirmed"]["n"] == 2


def test_demand_shocks_reach_the_world_whether_or_not_the_agents_are_on():
    """§11.3: `recovery.demand_shocks` is the world, not a lever — it applies with
    recovery off and with no agents; an unknown product or a customer that does
    not buy it is skipped and said."""
    shocks = [{"product_id": "product:p1", "customer_id": "c1", "start_week": 20,
               "duration_weeks": 6, "factor": 1.5},
              {"product_id": "p1", "start_day": 210, "duration_days": 28, "factor": 0.5},
              {"product_id": "nope", "start_week": 20, "duration_weeks": 6, "factor": 2},
              {"product_id": "p1", "customer_id": "ghost", "start_week": 20,
               "duration_weeks": 6, "factor": 2}]
    res = from_project_data(_base({"enabled": False, "demand_shocks": shocks}, **KW))
    got = [(d.product_id, d.customer_id, d.start_week, d.duration_weeks, d.factor)
           for d in res.scenario.demand_shocks]
    assert got == [("p1", "c1", 20, 6, 1.5), ("p1", None, 30, 4, 0.5)]
    assert "coordinated_planning" not in res.scenario.policies
    assert any("nope" in m for m in _warn(res, "product_id"))
    assert any("ghost" in m for m in _warn(res, "customer_id"))
    assert from_project_data(_base({}, **KW)).scenario.demand_shocks == []
    # The surge reaches realized demand: more demand value than without it.
    base = run_scenario(from_project_data(_base({}, **KW)).scenario).aggregates
    up = run_scenario(from_project_data(
        _base({"demand_shocks": shocks[:1]}, **KW)).scenario).aggregates
    assert up["demand_value"]["mean"] > base["demand_value"]["mean"]
