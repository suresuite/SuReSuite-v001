# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Roster v2 — the control tower's managers (multi-agent-coordination.md §11).

The v1 roster (``roster.py``) plans SUPPLY: which material to protect, which
alternative to claim, how far to trust a supplier. This module adds the
managers a company runs the rest of its response with, and the customers they
talk to:

* World side — :class:`CustomerAgent`: private flexibility, how much of an order
  it lets move later (push-out) or earlier (pull-in), drawn once per customer
  and replication from the policy's own stream (common random numbers). It
  reads its OWN orders, which only the world may read.
* Firm side —
  :class:`DemandBelief` (what the firm believes customers will order: the
  forecast, a demand signal's adjustment, a key customer's confirmed orders);
  :class:`SalesManager` (push-out, pull-in, early confirmation);
  :class:`ProductionManager` (overtime when output is capacity-bound and the
  margin pays for it);
  :class:`PreparednessPlanner` (Act 1: a limited budget divided between buffers
  and reserved capacity, in nexus order or by spend volume).

The managers write only through the contracts P-X.2 declares; every message is
on the bus and so on the decision trace.

COST LINES. A new cost component would add a ``cost_<name>`` KPI to every run
of every project, so the managers book onto existing lines, each the nearest in
meaning: push-out and pull-in compensation → ``backorder_penalty`` (a delay
compensation, the P-C.1 line); early-confirmation fees → ``monitoring`` (a
standing visibility cost, the P-S.4 line); reserved capacity → the standing
``multi_sourcing_premium`` (P-S.2's pay-always line); preparedness buffers →
``ss_holding``; overtime → ``overtime``.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Optional

import numpy as np

from scsim.agents.messages import MessageBus, Performative
from scsim.core.mechanics import greedy_feasible

if TYPE_CHECKING:  # pragma: no cover
    from scsim.core.context import CompiledModel, SimContext

SALES = "sales"
PRODUCTION = "production"
LOGISTICS = "logistics"
PROCUREMENT = "procurement"
NETWORK_ANALYST = "network_analyst"

DEMAND_SIGNAL_WEIGHT = {"verified": 1.0, "corroborated": 0.6, "provisional": 0.3}


def customer_name(model: "CompiledModel", c: int) -> str:
    return f"customer:{model.cust_ids[c]}" if c >= 0 else "customer:market"


# ---------------------------------------------------------------------------
# World side
# ---------------------------------------------------------------------------

@dataclass
class CustomerAgent:
    """One customer. Private: how much of each week's order it will let move.

    ``pushout_flex``: the share of an order it accepts to receive later;
    ``pullin_flex``: the share of a future order it accepts to receive now.
    Both apply to the order AS PLACED (``orig``), so a moved order cannot be
    moved again beyond what the customer agreed to once."""

    c: int
    name: str
    pushout_flex: float
    pullin_flex: float

    def accept_pushout(self, orig_units: float, already_moved: float, asked: float) -> float:
        room = max(0.0, self.pushout_flex * orig_units - already_moved)
        return float(max(0.0, min(asked, room)))

    def accept_pullin(self, orig_units: float, already_moved: float, asked: float) -> float:
        room = max(0.0, self.pullin_flex * orig_units - already_moved)
        return float(max(0.0, min(asked, room)))


# ---------------------------------------------------------------------------
# Firm side — what the firm believes customers will order
# ---------------------------------------------------------------------------

class DemandBelief:
    """Per customer row, weeks ``t0 … t0+H−1``: the forecast (the plan's own
    centre), adjusted by any active demand signal, replaced by the confirmed
    orders of a key customer inside its confirmation horizon.

    Only a confirmation reads the world's schedule, and only what the customer
    TOLD the firm: rows of confirming customers, weeks inside the horizon. No
    other path reads a realized future demand (gate ``plan-from-demand``)."""

    def __init__(self, model: "CompiledModel", p):
        self.model = model
        self.p = p
        key = set(p.key_customers)
        self.key_rows = np.array([model.row_cust[r] >= 0 and model.cust_ids[model.row_cust[r]] in key
                                  for r in range(model.n_rows)], dtype=bool)
        self.signals = list(p.demand_signals)

    def rows(self, ctx: "SimContext", t0: int, H: int) -> np.ndarray:
        m = self.model
        fc = np.maximum(ctx.forecast, 0.0)[m.row_prod] * m.row_share
        out = np.repeat(fc[:, None], H, axis=1)
        t = ctx.week
        if self.p.risk_sensing:
            for sig in self.signals:
                if sig.sensed_week > t:
                    continue
                j = m.prod_index.get(sig.product_id)
                if j is None:
                    continue
                sel = m.row_prod == j
                if sig.customer_id is not None:
                    c = m.cust_index.get(sig.customer_id)
                    sel = sel & (m.row_cust == (c if c is not None else -2))
                w = DEMAND_SIGNAL_WEIGHT[sig.status]
                f = 1.0 + (sig.factor_estimate - 1.0) * w
                for h in range(H):
                    if sig.start_week <= t0 + h < sig.start_week + sig.duration_weeks:
                        out[sel, h] *= f
        if self.p.early_confirmation and self.key_rows.any():
            hz = int(self.p.confirmation_horizon_weeks)
            sched = ctx.demand_schedule_rows
            for h in range(H):
                tau = t0 + h
                if tau - t > hz or tau >= ctx.demand_schedule.shape[1]:
                    break
                if sched is not None:
                    true = sched[:, tau]
                else:
                    true = ctx.demand_schedule[:, tau][m.row_prod] * m.row_share
                out[self.key_rows, h] = true[self.key_rows]
        return out

    def products(self, ctx: "SimContext", t0: int, H: int) -> np.ndarray:
        return np.asarray(self.model.row_to_prod @ self.rows(ctx, t0, H))


# ---------------------------------------------------------------------------
# Firm side — managers
# ---------------------------------------------------------------------------

def feasible_output(model: "CompiledModel", ctx: "SimContext", want: np.ndarray,
                    capacity: Optional[np.ndarray] = None) -> np.ndarray:
    """What the plant can build this week from the materials it holds, within
    capacity — the production manager's projection (greedy, product order)."""
    cap = model.capacity if capacity is None else capacity
    q, _ = greedy_feasible(model, np.minimum(np.maximum(want, 0.0), cap), ctx.on_hand)
    return q


class SalesManager:
    """Revenue management: push-out, pull-in and early confirmation.

    PUSH-OUT (L6) — this week's orders the plant cannot serve are offered a date
    ``pushout_weeks`` later, lowest-priority customers first (key accounts are
    asked last). A customer accepts up to its private flexibility; accepted
    units re-enter its orders later instead of becoming lost sales. Finance
    gate: the discount must be below the unit margin.

    PULL-IN (L8) — when the firm believes demand over the next
    ``pullin_weeks`` exceeds what it can build, and this week's capacity and
    materials are spare, customers are asked to take future orders now.

    EARLY CONFIRMATION (L9) — key customers are paid ``confirmation_fee_pct``
    of the revenue they confirm each week; in exchange the firm's belief uses
    their orders over ``confirmation_horizon_weeks`` (``DemandBelief``)."""

    def __init__(self, model: "CompiledModel", p, customers: list[CustomerAgent],
                 belief: DemandBelief, margins: np.ndarray, bus: MessageBus, names: dict):
        self.model = model
        self.p = p
        self.customers = customers
        self.belief = belief
        self.margins = margins
        self.bus = bus
        self.names = names
        R = model.n_rows
        self.moved_out: dict[tuple[int, int], float] = {}
        self.moved_in: dict[tuple[int, int], float] = {}
        # Push out the least important first; protect key accounts.
        prio = model.row_cust_priority + np.where(belief.key_rows, 1e6, 0.0)
        self.order = np.argsort(prio, kind="stable")
        self.pushed_out = 0.0
        self.pulled_in = 0.0
        self.confirmed_units = 0.0
        self._row_n = R

    def _cust(self, r: int) -> Optional[CustomerAgent]:
        c = int(self.model.row_cust[r])
        return self.customers[c] if c >= 0 else None

    def orig(self, st: dict, ctx: "SimContext", r: int, t: int) -> float:
        o = st["orig_rows"]
        return float(o[r, t]) if t < o.shape[1] else 0.0

    def act(self, ctx: "SimContext", st: dict, capacity: np.ndarray) -> None:
        p = self.p
        m = self.model
        t = ctx.week
        T = m.settings.horizon
        bus = self.bus
        me = self.names["sales"]
        price = m.unit_price
        want = np.maximum(ctx.demand + ctx.backlog, 0.0)
        fg = np.where(m.mts_mask, ctx.fg_on_hand, 0.0)
        supply = fg + feasible_output(m, ctx, np.maximum(want - fg, 0.0), capacity)
        short = np.maximum(want - supply, 0.0)
        if p.pushout and short.sum() > 1e-6 and t + p.pushout_weeks < T:
            to = t + int(p.pushout_weeks)
            for r in self.order:
                r = int(r)
                j = int(m.row_prod[r])
                if short[j] <= 1e-6:
                    continue
                disc = price[j] * p.pushout_discount_pct / 100.0
                if self.margins[j] <= disc:
                    continue
                cust = self._cust(r)
                if cust is None:
                    continue
                asked = min(short[j], float(ctx.demand_rows[r]))
                if asked <= 1e-6:
                    continue
                bus.send(me, cust.name, Performative.CFP, "pushout",
                         {"product": m.prod_ids[j], "units": round(asked, 3), "weeks": int(p.pushout_weeks)})
                ok = cust.accept_pushout(self.orig(st, ctx, r, t), self.moved_out.get((r, t), 0.0), asked)
                if ok <= 1e-6:
                    bus.send(cust.name, me, Performative.REFUSE, "pushout",
                             {"product": m.prod_ids[j], "units": round(asked, 3)})
                    continue
                moved = ctx.reschedule_demand(r, t, to, ok)
                if moved <= 0:
                    continue
                self.moved_out[(r, t)] = self.moved_out.get((r, t), 0.0) + moved
                short[j] -= moved
                self.pushed_out += moved
                st["series_v2"]["pushed_out"][t] += moved
                ctx.cost.add("backorder_penalty", moved * disc)
                bus.send(cust.name, me, Performative.ACCEPT, "pushout",
                         {"product": m.prod_ids[j], "units": round(moved, 3), "to_week": to})
        if p.pullin and t + 1 < T:
            H = int(p.pullin_weeks)
            ahead = self.belief.products(ctx, t + 1, H)       # [P × H]
            cap_ahead = capacity[:, None]
            future_short = np.maximum(ahead - cap_ahead, 0.0).sum(axis=1)
            spare = np.maximum(feasible_output(m, ctx, want + future_short, capacity) - want, 0.0)
            for j in np.flatnonzero((future_short > 1e-6) & (spare > 1e-6)):
                j = int(j)
                disc = price[j] * p.pullin_discount_pct / 100.0
                if self.margins[j] <= disc:
                    continue
                room = min(spare[j], future_short[j])
                lo, hi = int(m.row_ptr[j]), int(m.row_ptr[j + 1])
                for h in range(1, H + 1):
                    if room <= 1e-6 or t + h >= T:
                        break
                    for r in range(lo, hi):
                        if room <= 1e-6:
                            break
                        cust = self._cust(r)
                        if cust is None:
                            continue
                        src = t + h
                        cur = float(ctx.demand_schedule_rows[r, src]) if ctx.demand_schedule_rows is not None \
                            else float(ctx.demand_schedule[j, src] * m.row_share[r])
                        asked = min(room, cur)
                        if asked <= 1e-6:
                            continue
                        bus.send(me, cust.name, Performative.CFP, "pullin",
                                 {"product": m.prod_ids[j], "units": round(asked, 3), "from_week": src})
                        ok = cust.accept_pullin(self.orig(st, ctx, r, src),
                                                self.moved_in.get((r, src), 0.0), asked)
                        if ok <= 1e-6:
                            bus.send(cust.name, me, Performative.REFUSE, "pullin",
                                     {"product": m.prod_ids[j], "units": round(asked, 3)})
                            continue
                        moved = ctx.reschedule_demand(r, src, t, ok)
                        if moved <= 0:
                            continue
                        self.moved_in[(r, src)] = self.moved_in.get((r, src), 0.0) + moved
                        room -= moved
                        self.pulled_in += moved
                        st["series_v2"]["pulled_in"][t] += moved
                        ctx.cost.add("backorder_penalty", moved * disc)
                        bus.send(cust.name, me, Performative.ACCEPT, "pullin",
                                 {"product": m.prod_ids[j], "units": round(moved, 3), "from_week": src})
        if p.early_confirmation and self.belief.key_rows.any():
            hz = int(p.confirmation_horizon_weeks)
            nxt = min(t + hz, ctx.demand_schedule.shape[1] - 1)
            # The newest week entering the horizon is the order confirmed this
            # week; the fee is a share of its revenue.
            if ctx.demand_schedule_rows is not None:
                conf = ctx.demand_schedule_rows[self.belief.key_rows, nxt]
            else:
                conf = (ctx.demand_schedule[:, nxt][m.row_prod] * m.row_share)[self.belief.key_rows]
            units = float(np.maximum(conf, 0.0).sum())
            rev = float((np.maximum(conf, 0.0) * m.row_price[self.belief.key_rows]).sum())
            if units > 0:
                self.confirmed_units += units
                st["series_v2"]["confirmed"][t] += units
                ctx.cost.add("monitoring", rev * p.confirmation_fee_pct / 100.0)
                if t % 4 == 0:
                    bus.send("customers:key", me, Performative.INFORM, "confirmation",
                             {"weeks_ahead": hz, "units": round(units, 3)})


class ProductionManager:
    """Short-term capacity (L10): when the plant's kit-feasible output is bound
    by capacity rather than materials, and the margin of the extra units pays
    the premium, grant ``overtime_factor`` × capacity for the week (P-P.5's
    mechanics and cost line). Defers to P-P.5 when the portfolio has it."""

    def __init__(self, model: "CompiledModel", p, margins: np.ndarray, bus: MessageBus, names: dict):
        self.model = model
        self.p = p
        self.margins = margins
        self.bus = bus
        self.names = names
        self.granted: Optional[np.ndarray] = None
        self.overtime_units = 0.0

    def decide(self, ctx: "SimContext") -> Optional[np.ndarray]:
        m = self.model
        p = self.p
        want = np.maximum(ctx.demand + ctx.backlog - np.where(m.mts_mask, ctx.fg_on_hand, 0.0), 0.0)
        base = feasible_output(m, ctx, want)
        cap_ot = m.capacity * p.overtime_factor
        more = feasible_output(m, ctx, want, cap_ot)
        extra = np.maximum(more - base, 0.0)
        if extra.sum() <= 1e-9:
            return None
        prem = m.unit_price * p.overtime_premium_pct / 100.0
        pays = extra * (self.margins - prem) > 1e-9
        if not pays.any():
            return None
        head = np.where(pays, m.capacity * (p.overtime_factor - 1.0), 0.0)
        self.bus.send(self.names["production"], self.names["finance"], Performative.REQUEST, "overtime",
                      {"extra_units": round(float(extra[pays].sum()), 3)})
        return head


@dataclass
class PrepAction:
    kind: str          # "buffer" | "reserve"
    mat: int
    link: int
    units: float       # buffer units (stock) or reserved units per week
    cost: float        # estimated cost to the end of the horizon
    score: float


@dataclass
class PrepPlan:
    week: int
    buffers: np.ndarray                       # extra stock per material
    reserved: dict[int, float] = field(default_factory=dict)   # link → units/week
    actions: list[PrepAction] = field(default_factory=list)
    spend_estimate: float = 0.0


class PreparednessPlanner:
    """Act 1 — before anything happens, a limited budget is divided between
    candidate protections, in the order the ranking says:

    * ``nexus``: the network analyst's ranking — each material's (or its primary
      supplier's) score from the platform's nexus battery (Δ lost sales when it
      fails alone), passed in as ``nexus_scores``;
    * ``volume``: weekly spend on the material (the ABC habit);
    * ``none``: no preparedness.

    For each material in that order, the procurement manager prices a buffer
    (``prep_buffer_weeks`` of cover, held to the end of the horizon) and a
    reservation at its best alternative source (``prep_reserve_share`` of its
    weekly need, a standing fee whether used or not); finance funds them while
    the budget lasts."""

    def __init__(self, model: "CompiledModel", p, bus: MessageBus, names: dict):
        self.model = model
        self.p = p
        self.bus = bus
        self.names = names

    def scores(self, rate: np.ndarray) -> np.ndarray:
        m = self.model
        p = self.p
        if p.prep_ranking == "volume":
            return rate * m.mat_cost
        sc = np.zeros(m.n_mats)
        ns = p.nexus_scores
        for i, mid in enumerate(m.mat_ids):
            s0 = m.sup_ids[int(m.link_sup[int(m.primary_link[i])])]
            sc[i] = max(float(ns.get(mid, 0.0)), float(ns.get(s0, 0.0)))
        return sc

    def plan(self, ctx: "SimContext", rate: np.ndarray) -> PrepPlan:
        m = self.model
        p = self.p
        t = ctx.week
        weeks_left = max(1, m.settings.horizon - t)
        out = PrepPlan(week=t, buffers=np.zeros(m.n_mats))
        if p.prep_ranking == "none" or not p.prep_budget:
            return out
        sc = self.scores(rate)
        order = [int(i) for i in np.argsort(-sc, kind="stable") if sc[i] > 0 and rate[i] > 1e-9]
        budget = float(p.prep_budget)
        spent = 0.0
        me = self.names["analyst"]
        self.bus.send(me, self.names["orch"], Performative.INFORM, "prep_ranking",
                      {"basis": p.prep_ranking,
                       "order": [m.mat_ids[i] for i in order[:8]]})
        for i in order:
            cands: list[PrepAction] = []
            units = rate[i] * p.prep_buffer_weeks
            if units > 0:
                cands.append(PrepAction("buffer", i, int(m.primary_link[i]), units,
                                        float(m.mat_holding_weekly[i] * units * weeks_left), sc[i]))
            alts = [int(k) for k in m.links_of_mat[i][1:]]
            if alts and p.prep_reserve_share > 0:
                k = min(alts, key=lambda k: (m.link_lt[k], m.link_cost[k]))
                r_units = rate[i] * p.prep_reserve_share
                fee = m.mat_cost[i] * p.reserve_fee_pct / 100.0 * r_units * weeks_left
                cands.append(PrepAction("reserve", i, k, r_units, float(fee), sc[i]))
            for a in cands:
                if spent + a.cost > budget + 1e-9:
                    self.bus.send(self.names["finance"], self.names["procurement"], Performative.REJECT,
                                  "prep", {"action": a.kind, "material": m.mat_ids[i],
                                           "reason": "over preparedness budget"})
                    continue
                spent += a.cost
                out.actions.append(a)
                if a.kind == "buffer":
                    out.buffers[i] += a.units
                else:
                    out.reserved[a.link] = out.reserved.get(a.link, 0.0) + a.units
                self.bus.send(self.names["finance"], self.names["procurement"], Performative.ACCEPT,
                              "prep", {"action": a.kind, "material": m.mat_ids[i],
                                       "units": round(a.units, 3), "cost": round(a.cost, 2)})
        out.spend_estimate = spent
        return out
