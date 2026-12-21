# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Rehearsal in the twin — multi-agent-coordination.md §11.5.

At a planning week where something is wrong (a visible disruption, an active
supply or demand signal, belief demand above capacity), the S&OP lead plays each
candidate plan forward ``rehearsal_horizon_weeks`` in a BELIEF COPY of the
simulation and commits the one with the best margin net of cost.

THE BELIEF COPY is the context copied at that moment with the world replaced by
what the firm knows:

* events — each visible disruption ends when the risk manager believes (its
  calibrated ETA); an alerted supplier fails when and for as long as its signal
  says; nothing the firm has not detected exists;
* demand — every week after this one is the firm's belief (forecast, demand
  signals, a key customer's confirmed orders), never the drawn schedule;
* lead times — future draws are replaced by their central value;
* other agents — suppliers report truthfully about the belief world; a rival
  buyer exists only if the firm has been told of it (with negotiation on,
  every supplier quote states the contested units and the market premium);
  every customer has the mean flexibility.

THE WINDOW covers what the firm believes is coming: at least
``rehearsal_horizon_weeks``, stretched to the end of the latest believed
disruption plus the longest supply lead time (capped at 26 weeks), so a buffer
bought now is judged against the outage it is for.

A rehearsal therefore reads nothing a plan may not read (the honesty test
perturbs the true future and the decisions do not move), and it writes nothing
outside the copy (a test compares the real context before and after).
"""
from __future__ import annotations

import copy
from dataclasses import replace
from typing import TYPE_CHECKING, Any

import numpy as np

from scsim.core.phases import PhaseId
from scsim.entities.enums import EffectType, LeadTimeDist, OverflowRule, RampProfile

if TYPE_CHECKING:  # pragma: no cover
    from scsim.core.context import SimContext

#: Candidate plans: name → parameter overrides on top of the policy's own.
DEFAULT_CANDIDATES: dict[str, dict[str, Any]] = {
    "as_planned": {},
    "cautious": {"weekly_budget": 0.0, "pushout": False, "pullin": False, "overtime": False},
    "aggressive": {"safety_weeks_factor": 2.0, "overtime": True, "max_bid_factor": 1.5},
}


def candidate_params(p, overrides: dict[str, Any]):
    upd = dict(overrides)
    f = upd.pop("safety_weeks_factor", None)
    if f is not None:
        upd["safety_weeks"] = min(26.0, p.safety_weeks * f)
    f = upd.pop("max_bid_factor", None)
    if f is not None:
        upd["max_bid_pct"] = min(200.0, p.max_bid_pct * f)
    return p.model_copy(update=upd)


def _neutral_variates(ctx: "SimContext", t: int) -> None:
    """Replace future lead-time draws by their central value: the firm knows
    the distribution, not the draw."""
    m = ctx.model
    lt = getattr(ctx, "lt_variates", None)
    if lt is not None:
        for k in range(lt.shape[0]):
            dist = m.link_lt_dist[k]
            if dist == LeadTimeDist.LOGNORMAL:
                lt[k, t:] = 0.0
            elif dist == LeadTimeDist.GAMMA:
                cv = float(m.link_lt_cv[k]) if hasattr(m, "link_lt_cv") else 0.0
                lt[k, t:] = 1.0 / (cv * cv) if cv > 0 else lt[k, t:]
            else:
                lt[k, t:] = 0.5
    pv = getattr(ctx, "prod_lt_variates", None)
    if pv is not None:
        for j in range(pv.shape[0]):
            dist = m.prod_lt_dist[j]
            if dist == LeadTimeDist.LOGNORMAL:
                pv[j, t:] = 0.0
            elif dist == LeadTimeDist.GAMMA:
                cv = float(m.prod_lt_cv[j])
                pv[j, t:] = 1.0 / (cv * cv) if cv > 0 else pv[j, t:]
            else:
                pv[j, t:] = 0.5


def belief_events(ctx: "SimContext", st: dict, p) -> list:
    """The disruptions as the firm believes them this week."""
    t = ctx.week
    orch = st["orch"]
    risk = orch.risk
    out = []
    for e in ctx.events_visible():
        if e.is_plant or e.is_material:
            out.append(e)
            continue
        s = e.supplier_idx
        mem = risk.memory[s]
        if mem.first_report is not None:
            elapsed = t - (mem.first_week or t)
            believed = max(1, int(round(mem.first_report * risk.inflation(s) - elapsed)))
            end = t + believed if p.eta_calibration else t + max(1, int(mem.first_report - elapsed))
        else:
            end = max(e.end, t + 1)
        out.append(replace(e, end=int(end), ramp_weeks=0))
    if p.risk_sensing:
        seen = {e.supplier_idx for e in out}
        from scsim.agents.roster import EDGE_CONFIDENCE_WEIGHT, SIGNAL_STATUS_WEIGHT  # noqa: F401
        for sig in risk.signals:
            ttl = sig.ttl_weeks if sig.ttl_weeks is not None else sig.duration_estimate_weeks + 4
            if not (sig.sensed_week <= t < sig.sensed_week + ttl):
                continue
            for s, w_edge in orch.mapping.resolve(sig.target_id):
                prob = SIGNAL_STATUS_WEIGHT[sig.status] * w_edge
                if prob < p.alert_threshold or s in seen:
                    continue
                start = int(round(sig.sensed_week + sig.onset_delay_weeks))
                end = start + max(1, int(round(sig.duration_estimate_weeks)))
                if end <= t:
                    continue
                out.append(_outage(s, max(start, 0), end))
                seen.add(s)
    return out


def _outage(s: int, start: int, end: int):
    from scsim.core.context import ResolvedEvent
    return ResolvedEvent(supplier_idx=s, effect=EffectType.CAPACITY_REDUCTION, start=start, end=end,
                         capacity_factor=0.0, overflow_rule=OverflowRule.QUEUE,
                         onset_profile=RampProfile.STEP, recovery_profile=RampProfile.STEP,
                         ramp_weeks=0)


def belief_copy(ctx: "SimContext", policy_id: str, p) -> "SimContext":
    """A copy of ``ctx`` whose world is the firm's belief (module docstring)."""
    m = ctx.model
    memo = {id(m): m}
    dec = ctx.decisions
    memo[id(dec)] = None
    twin = copy.deepcopy(ctx, memo)
    from scsim.core.decisions import DecisionLog
    twin.decisions = DecisionLog(enabled=False)
    twin._active_hook = None   # the copy runs outside the hook that made it
    st = twin.policy_state[policy_id]
    st["in_rehearsal"] = True
    t = ctx.week
    T = m.settings.horizon
    # Events: what the firm believes.
    twin.events = belief_events(ctx, ctx.policy_state[policy_id], p)
    from scsim.core.engine import apply_disruption_state
    apply_disruption_state(m, twin)
    # Demand: belief from next week on.
    H = twin.demand_schedule.shape[1] - (t + 1)
    if H > 0:
        belief = st["belief"].rows(ctx, t + 1, H)
        twin._materialize_rows()
        twin.demand_schedule_rows[:, t + 1:] = belief
        twin.demand_schedule = np.asarray(m.row_to_prod @ twin.demand_schedule_rows)
        if "orig_rows" in st and st["orig_rows"] is not None:
            o = st["orig_rows"]
            w = min(o.shape[1], t + 1 + belief.shape[1])
            o[:, t + 1:w] = belief[:, : w - (t + 1)]
    _neutral_variates(twin, t + 1)
    # Other agents: truthful suppliers, no known rival, mean customers.
    for sup in st["suppliers"]:
        sup.bias = 0.0
        sup.noise = np.zeros_like(sup.noise)
    if not p.negotiation:
        st["competitors"] = []
        st["orch"].competitors = []
    for c in st.get("customers", []):
        c.pushout_flex = float(p.customer_pushout_flex_mean)
        c.pullin_flex = float(p.customer_pullin_flex_mean)
    del T
    return twin


def score(twin: "SimContext", t0: int, t1: int) -> float:
    """Margin net of cost over ``[t0, t1)``: revenue minus every cost line except
    lost sales (already the revenue that did not happen)."""
    from scsim.core.context import COST_INDEX
    tr = twin.trace
    rev = float(tr.revenue_value[t0:t1].sum())
    w = twin.cost.weekly[:, t0:t1].copy()
    w[COST_INDEX["lost_sales"], :] = 0.0
    return rev - float(w.sum())


def rehearse(plugin, ctx: "SimContext", st: dict, set_params) -> tuple[str, dict[str, float]]:
    """Play every candidate forward in a belief copy; return the best name and
    every candidate's score. ``set_params(state, params)`` installs a parameter
    set on the agents of a (copied) policy state."""
    from scsim.core.engine import continue_weeks
    p0 = plugin.params
    t = ctx.week
    m = ctx.model
    ends = [e.end for e in belief_events(ctx, st, p0)]
    reach = (max(ends) - t + int(m.link_lt.max()) + 2) if ends else 0
    H = int(min(26, max(int(p0.rehearsal_horizon_weeks), reach)))
    t1 = min(t + H, m.settings.horizon)
    scores: dict[str, float] = {}
    for name, ov in DEFAULT_CANDIDATES.items():
        pc = candidate_params(p0, ov)
        twin = belief_copy(ctx, plugin.id, pc)
        tst = twin.policy_state[plugin.id]
        set_params(tst, pc)
        plugin.params = pc
        try:
            plan = tst["orch"].plan(twin)
            tst["plans"].append(plan)
            continue_weeks(twin, PhaseId.PH20, 70, t1)
        finally:
            plugin.params = p0
        scores[name] = score(twin, t, t1)
    best = max(scores, key=lambda k: (scores[k], k == "as_planned"))
    return best, scores
