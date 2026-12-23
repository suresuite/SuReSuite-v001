# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""The agent roster of P-X.2 coordinated planning.

Design: docs/design/multi-agent-coordination.md §3 (roster), §4 (protocols),
§6 (information model).

TWO SIDES, AND THE LINE BETWEEN THEM IS THE POINT.

* World-side agents hold PRIVATE information the focal firm cannot read:
  :class:`SupplierAgent` (true capacity this week, the true remaining length
  of its own disruption, its own reporting bias) and :class:`CompetitorBuyer`
  (another manufacturer bidding for the same spare capacity). They are the
  only code in this package that reads the physical disruption state
  (``ctx.cap_factor``, ``ctx.events``).
* Firm-side agents plan from what the firm KNOWS: the post-detection event
  view (``ctx.events_visible()``), its own stock, pipeline and open orders, the
  plan's projected demand, what suppliers REPORT, and external risk signals.
  :class:`RiskAgent`, :class:`MappingAgent`, :class:`SupplyAgent`,
  :class:`FulfillmentAgent`, :class:`FinanceAgent`, :class:`OrchestratorAgent`.

Nothing on the firm side reads a realized future demand draw (gate
``plan-from-demand``): demand enters only as the PH-10 forecast.

RANDOMNESS. Every world-side draw is made once, at setup, from the policy's own
keyed stream, in a fixed amount that does not depend on any decision — so two
arms of an experiment that both run this policy see the same supplier biases
and report noise (common random numbers), whatever they decide.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Optional

import numpy as np

from scsim.agents.messages import MessageBus, Performative
from scsim.agents.plan import SourcingDirective, WeeklyPlan

if TYPE_CHECKING:  # pragma: no cover
    from scsim.core.context import CompiledModel, SimContext

SIGNAL_STATUS_WEIGHT = {"verified": 1.0, "corroborated": 0.6, "provisional": 0.3}
EDGE_CONFIDENCE_WEIGHT = {"verified": 1.0, "provisional": 0.5}

ORCHESTRATOR = "orchestrator"
RISK = "risk"
MAPPING = "mapping"
SUPPLY = "supply"
FULFILLMENT = "fulfillment"
FINANCE = "finance"
PLANNER = "central_planner"


def supplier_name(model: "CompiledModel", s: int) -> str:
    return f"supplier:{model.sup_ids[s]}"


# ---------------------------------------------------------------------------
# Shared, firm-visible economics
# ---------------------------------------------------------------------------

def product_margins(model: "CompiledModel") -> np.ndarray:
    """Unit margin per product: price − BOM material cost (firm-known data)."""
    mat_cost_per_unit = np.asarray(model.bom @ model.mat_cost).ravel()
    return model.unit_price - mat_cost_per_unit


def material_values(model: "CompiledModel", margins: np.ndarray) -> np.ndarray:
    """Margin protected by one unit of each material: the best consumer's unit
    margin per unit of the material it needs (0 for an unused material)."""
    out = np.zeros(model.n_mats)
    csc = model.bom_csc
    for m in range(model.n_mats):
        lo, hi = csc.indptr[m], csc.indptr[m + 1]
        if hi > lo:
            prods, rates = csc.indices[lo:hi], csc.data[lo:hi]
            out[m] = float(np.max(np.maximum(margins[prods], 0.0) / rates))
    return out


# ---------------------------------------------------------------------------
# World side
# ---------------------------------------------------------------------------

class SupplierAgent:
    """One supplier. Private: true effective capacity, the true remaining length
    of its own disruption, and how optimistically it reports that length."""

    def __init__(self, s: int, model: "CompiledModel", bias: float, noise: np.ndarray):
        self.s = s
        self.name = supplier_name(model, s)
        self.model = model
        self.bias = float(bias)        # share by which its ETA understates the truth
        self.noise = noise             # per-week report noise, weeks (pre-drawn)

    # -- private truth -----------------------------------------------------
    def effective_capacity(self, ctx: "SimContext") -> float:
        """Capacity available THIS week (0 while a lead-time block holds its
        deliveries: shipping into a block lands at its end, which is no help)."""
        if ctx.lt_block_end[self.s] > ctx.week:
            return 0.0
        return float(self.model.sup_capacity[self.s] * ctx.cap_factor[self.s])

    def true_remaining(self, ctx: "SimContext") -> Optional[int]:
        """Weeks until this supplier's own active disruption has cleared."""
        rem = None
        t = ctx.week
        for e in ctx.events:
            if e.is_plant or e.is_material or e.supplier_idx != self.s:
                continue
            if e.start <= t < e.end + e.ramp_weeks:
                r = int(e.end + e.ramp_weeks - t)
                rem = r if rem is None else max(rem, r)
        return rem

    def is_physically_disrupted(self, ctx: "SimContext") -> bool:
        return self.true_remaining(ctx) is not None

    def own_load(self, ctx: "SimContext", include_this_week_orders: bool) -> float:
        links = self.model.links_of_sup[self.s]
        load = float(ctx.queue[links].sum())
        if include_this_week_orders:
            load += float(ctx.purchase_orders[links].sum())
        return load

    # -- speech ------------------------------------------------------------
    def report_eta(self, ctx: "SimContext") -> Optional[int]:
        """The remaining-disruption estimate it TELLS the firm: biased and noisy."""
        true = self.true_remaining(ctx)
        if true is None:
            return None
        noisy = true * (1.0 - self.bias) + float(self.noise[min(ctx.week, len(self.noise) - 1)])
        return max(1, int(round(noisy)))

    def spare_estimate(self, ctx: "SimContext", expected_base_load: float) -> float:
        cap = self.effective_capacity(ctx)
        if np.isinf(cap):
            return float("inf")
        return max(0.0, cap - self.own_load(ctx, False) - expected_base_load)


@dataclass
class CompetitorBuyer:
    """Another manufacturer that bids for a supplier's spare capacity when its
    own source is down (world-side; the focal firm sees only its bids)."""

    supplier: int
    surge_with: Optional[int]
    extra_units_per_week: float
    max_premium_pct: float
    name: str

    def demand(self, ctx: "SimContext", suppliers: list[SupplierAgent]) -> float:
        if self.surge_with is None:
            return self.extra_units_per_week
        return (self.extra_units_per_week
                if suppliers[self.surge_with].is_physically_disrupted(ctx) else 0.0)


def run_auction(
    capacity: float,
    focal_requests: list[tuple[int, float, float]],
    competitor_bids: list[tuple[str, float, float]],
) -> dict[int, float]:
    """Allocate ``capacity`` among bids, highest premium first.

    ``focal_requests``: (request id, units, bid %); ``competitor_bids``: (name,
    units, bid %). On equal premium a competitor — a standing customer of the
    supplier — is served first. Returns confirmed units per focal request id.
    """
    bids: list[tuple[float, int, Any, float]] = []
    for name, units, pct in competitor_bids:
        bids.append((pct, 0, name, units))
    for rid, units, pct in focal_requests:
        bids.append((pct, 1, rid, units))
    bids.sort(key=lambda b: (-b[0], b[1]))
    remaining = capacity
    out: dict[int, float] = {rid: 0.0 for rid, _, _ in focal_requests}
    for pct, focal, key, units in bids:
        take = units if np.isinf(remaining) else max(0.0, min(units, remaining))
        if not np.isinf(remaining):
            remaining -= take
        if focal:
            out[key] += take
    return out


# ---------------------------------------------------------------------------
# Firm side
# ---------------------------------------------------------------------------

@dataclass
class Assessment:
    """The firm's belief about one supplier this week."""

    status: str                 # "ok" | "alerted" | "disrupted"
    remaining: float = 0.0      # weeks until it ships again (calibrated where enabled)
    probability: float = 0.0
    reported: Optional[int] = None
    source: str = ""


@dataclass
class _EtaMemory:
    first_week: Optional[int] = None
    first_report: Optional[int] = None
    event_inflation: float = 1.0
    history: list[float] = field(default_factory=list)


class MappingAgent:
    """Resolves a risk signal's target to the focal firm's tier-1 suppliers
    through the deep-tier map (the Network Cartographer's artifact, B8)."""

    def __init__(self, model: "CompiledModel", exposure_map: list):
        self.model = model
        self.edges: dict[str, list[tuple[int, float]]] = {}
        for e in exposure_map:
            s = model.sup_index.get(e.supplier_id)
            if s is None:
                continue
            self.edges.setdefault(e.upstream_id, []).append(
                (s, EDGE_CONFIDENCE_WEIGHT[e.confidence]))

    def resolve(self, target_id: str) -> list[tuple[int, float]]:
        s = self.model.sup_index.get(target_id)
        if s is not None:
            return [(s, 1.0)]
        return list(self.edges.get(target_id, []))


class RiskAgent:
    """Fuses what suppliers report with external signals into one assessment
    per supplier, and learns how far each supplier's ETAs understate the truth
    (the Disruption Sentinel's role inside the plan, B9)."""

    def __init__(self, model: "CompiledModel", p, mapping: MappingAgent):
        self.model = model
        self.p = p
        self.mapping = mapping
        # The signals as this replication schedules them (P-X.2 setup clamps a
        # signal sensed before the first measured week to it).
        self.signals = list(p.risk_signals)
        self.memory = [_EtaMemory() for _ in range(model.n_sups)]
        self.prior = float(p.eta_prior_inflation)
        self.abs_errors: list[float] = []
        self.alerts_raised = 0
        self._alerted: set[int] = set()

    def inflation(self, s: int) -> float:
        mem = self.memory[s]
        learned = (self.prior + sum(mem.history)) / (1 + len(mem.history))
        return max(learned, mem.event_inflation)

    def observe_report(self, s: int, week: int, reported: int) -> float:
        mem = self.memory[s]
        if mem.first_week is None:
            mem.first_week, mem.first_report, mem.event_inflation = week, reported, 1.0
        else:
            implied = (week - mem.first_week) + reported
            mem.event_inflation = max(mem.event_inflation, implied / max(1, mem.first_report))
        return reported * self.inflation(s) if self.p.eta_calibration else float(reported)

    def close_event(self, s: int, week: int) -> None:
        """The supplier shipped again: what its first report should have said is
        now known, and becomes history for its next disruption."""
        mem = self.memory[s]
        if mem.first_week is not None and mem.first_report:
            mem.history.append((week - mem.first_week) / mem.first_report)
        mem.first_week, mem.first_report, mem.event_inflation = None, None, 1.0

    def assess(self, ctx: "SimContext", suppliers: list[SupplierAgent],
               bus: MessageBus, me: str) -> list[Assessment]:
        model = self.model
        t = ctx.week
        visible = ctx.visible_disrupted_suppliers()
        out = [Assessment("ok") for _ in range(model.n_sups)]
        for s in range(model.n_sups):
            if visible[s]:
                reported = suppliers[s].report_eta(ctx)
                if reported is None:
                    # Visible but physically over (recovery tail): it ships again.
                    continue
                bus.send(suppliers[s].name, me, Performative.INFORM, "eta",
                         {"remaining_weeks": reported})
                belief = self.observe_report(s, t, reported)
                true = suppliers[s].true_remaining(ctx)
                if true is not None:
                    self.abs_errors.append(abs(belief - true))
                out[s] = Assessment("disrupted", belief, 1.0, reported, "supplier_report")
            elif self.memory[s].first_week is not None:
                self.close_event(s, t)
        if self.p.risk_sensing:
            for sig in self.signals:
                ttl = sig.ttl_weeks if sig.ttl_weeks is not None else sig.duration_estimate_weeks + 4
                if not (sig.sensed_week <= t < sig.sensed_week + ttl):
                    continue
                w_status = SIGNAL_STATUS_WEIGHT[sig.status]
                exposed = self.mapping.resolve(sig.target_id)
                bus.send(getattr(self, "mapping_name", MAPPING), me, Performative.INFORM, "exposure",
                         {"signal": sig.target_id, "exposed_suppliers": len(exposed)})
                for s, w_edge in exposed:
                    prob = w_status * w_edge
                    if out[s].status == "disrupted" or prob < self.p.alert_threshold:
                        continue
                    elapsed = t - sig.sensed_week
                    remaining = max(1.0, sig.duration_estimate_weeks + sig.onset_delay_weeks - elapsed)
                    if prob * remaining > out[s].probability * out[s].remaining:
                        out[s] = Assessment("alerted", remaining, prob, None, f"signal:{sig.target_id}")
                    if s not in self._alerted:
                        self._alerted.add(s)
                        self.alerts_raised += 1
        for s, a in enumerate(out):
            if a.status != "ok":
                bus.send(me, ORCHESTRATOR, Performative.INFORM, "assessment",
                         {"supplier": model.sup_ids[s], "status": a.status,
                          "remaining_weeks": round(a.remaining, 2),
                          "probability": round(a.probability, 2), "source": a.source})
        return out


class FulfillmentAgent:
    """Demand side: which products to protect first (margin) and which are at
    risk because a material they need runs out."""

    def __init__(self, model: "CompiledModel", margins: np.ndarray):
        self.model = model
        self.margins = margins
        self.priority = np.argsort(-margins, kind="stable")

    def priorities(self, bus: MessageBus, me: str, receiver: str) -> np.ndarray:
        bus.send(me, receiver, Performative.INFORM, "priorities",
                 {"first": self.model.prod_ids[int(self.priority[0])] if len(self.priority) else "",
                  "products": int(len(self.priority))})
        return self.priority


@dataclass
class Proposal:
    """One costly action awaiting approval."""

    directive: Optional[SourcingDirective]
    kind: str                    # alt | buffer | expedite_ship | expedite_transit
    mat: int
    cost: float                  # estimated premium for the plan period
    value: float                 # estimated margin protected
    note: str = ""


class SupplyAgent:
    """Material side: what each material is short of until its source ships
    again, and where the shortfall can be sourced."""

    def __init__(self, model: "CompiledModel", p, values: np.ndarray):
        self.model = model
        self.p = p
        self.values = values

    def demand_rate(self, ctx: "SimContext") -> np.ndarray:
        return np.asarray(self.model.bom.T @ np.maximum(ctx.forecast, 0.0)).ravel()

    def gap(self, ctx: "SimContext", m: int, horizon: float, rate: np.ndarray) -> float:
        """Units of material ``m`` short over the next ``horizon`` weeks."""
        model = self.model
        t = ctx.week
        H = max(1, int(np.ceil(horizon)))
        backlog_mat = float(np.asarray(model.bom.T @ ctx.backlog).ravel()[m])
        need = rate[m] * (H + self.p.safety_weeks) + backlog_mat
        arriving = float(ctx.pipeline_arrivals_between(t + 1, t + H + 1)[m])
        alt_queue = 0.0
        for k in model.links_of_mat[m][1:]:
            alt_queue += float(ctx.queue[k])
        return max(0.0, need - float(ctx.on_hand[m]) - arriving - alt_queue)

    def cover_weeks(self, ctx: "SimContext", m: int, rate: np.ndarray, within: int) -> float:
        t = ctx.week
        have = float(ctx.on_hand[m] + ctx.pipeline_arrivals_between(t + 1, t + within + 1)[m])
        return have / rate[m] if rate[m] > 1e-9 else float("inf")

    def plan_sourcing(
        self, ctx: "SimContext", assessments: list[Assessment], suppliers: list[SupplierAgent],
        competitors: list[CompetitorBuyer], bus: MessageBus, me: str, round_: int,
        bid_cap_pct: Optional[float],
    ) -> list[Proposal]:
        model = self.model
        p = self.p
        rate = self.demand_rate(ctx)
        proposals: list[Proposal] = []
        quotes: dict[int, dict] = {}
        spare_left: dict[int, float] = {}
        # Highest-value materials first: they get contended spare capacity first.
        for m in np.argsort(-self.values, kind="stable"):
            m = int(m)
            if rate[m] <= 1e-9:
                continue
            k0 = int(model.primary_link[m])
            s0 = int(model.link_sup[k0])
            a = assessments[s0]
            if a.status == "ok":
                continue
            horizon = a.remaining + float(model.link_lt[k0])
            short = self.gap(ctx, m, horizon, rate) * (a.probability if a.status == "alerted" else 1.0)
            if short <= 1e-6:
                continue
            # A buffer on the primary first, while an alerted source still ships.
            if a.status == "alerted":
                q = self._contract(ctx, s0, short, rate, suppliers, competitors, quotes,
                                   spare_left, bus, me, m, k0, bid_cap_pct)
                if q is not None:
                    units, bid = q
                    hold = model.mat_holding_weekly[m] * units * (a.remaining + model.link_lt[k0])
                    d = SourcingDirective("buffer", m, k0, k0, units / p.cycle_weeks, bid,
                                          a.remaining, "risk alert: build cover while it ships")
                    proposals.append(Proposal(d, "buffer", m,
                                              hold + units * model.mat_cost[m] * bid / 100.0,
                                              units * self.values[m] * a.probability))
                    short -= units
            created: list[Proposal] = []
            for k in model.links_of_mat[m][1:]:
                if short <= 1e-6:
                    break
                k = int(k)
                s = int(model.link_sup[k])
                if assessments[s].status != "ok":
                    continue
                if model.link_lt[k] >= horizon:
                    continue  # would land after the primary is back: no help
                q = self._contract(ctx, s, short, rate, suppliers, competitors, quotes,
                                   spare_left, bus, me, m, k, bid_cap_pct)
                if q is None:
                    continue
                units, bid = q
                list_premium = max(0.0, float(model.link_cost[k] - model.link_cost[k0]))
                unit_cost = list_premium + model.mat_cost[m] * bid / 100.0
                d = SourcingDirective("alt", m, k, k0, units / p.cycle_weeks, bid,
                                      a.remaining, f"{a.status} primary {model.sup_ids[s0]}")
                pr = Proposal(d, "alt", m, units * unit_cost, units * self.values[m])
                proposals.append(pr)
                created.append(pr)
                short -= units
            if short > 1e-6 and created:
                # The quotes are estimates (a supplier cannot know the firm's own
                # orders next week): ask the preferred source for the rest too —
                # execution confirms only what it truly has spare.
                pr = created[0]
                unit_cost = pr.cost / max(pr.directive.units_per_week * p.cycle_weeks, 1e-9)
                pr.directive.units_per_week += short / p.cycle_weeks
                pr.cost += short * unit_cost
                pr.value += short * self.values[m]
        return proposals

    def _contract(self, ctx, s, short, rate, suppliers, competitors, quotes, spare_left,
                  bus, me, m, k, bid_cap_pct) -> Optional[tuple[float, float]]:
        """Contract Net with supplier ``s`` for up to ``short`` units (or, without
        negotiation, the firm's own estimate from public capacity data)."""
        model = self.model
        p = self.p
        if s not in quotes:
            if p.negotiation:
                bus.send(me, suppliers[s].name, Performative.CFP, "spare_capacity",
                         {"material": model.mat_ids[m], "units": round(short, 3)})
                # The supplier knows its own capacity and order book, not the
                # firm's next orders: its estimate nets out only what it holds.
                spare = suppliers[s].spare_estimate(ctx, 0.0)
                market = 0.0
                contested = 0.0
                for c in competitors:
                    if c.supplier == s:
                        units = c.demand(ctx, suppliers)
                        if units > 0:
                            contested += units
                            market = max(market, c.max_premium_pct)
                quotes[s] = {"spare": spare, "market_pct": market, "contested": contested}
                bus.send(suppliers[s].name, me, Performative.PROPOSE, "spare_capacity",
                         {"spare_units": spare if np.isfinite(spare) else -1.0,
                          "contested_units": round(contested, 3),
                          "market_premium_pct": market})
            else:
                # No protocol: nobody is asked, so nothing is known about spare
                # capacity or rival buyers. The planner orders the whole shortfall
                # from its preferred alternative at list price; the supplier
                # confirms at execution what it has left after its standing buyers.
                quotes[s] = {"spare": float("inf"), "market_pct": 0.0, "contested": 0.0}
            spare_left[s] = quotes[s]["spare"]
        q = quotes[s]
        if p.negotiation and q["contested"] > 0 and "bid" not in q:
            # Decided once per supplier, by its most valuable material (the loop
            # runs in value order): outbid the market where that value carries
            # the premium, else cede the contested units to the competitors.
            want = min(q["market_pct"] + 1.0, p.max_bid_pct)
            if bid_cap_pct is not None:
                want = min(want, bid_cap_pct)
            if want > q["market_pct"] and self.values[m] > model.mat_cost[m] * want / 100.0:
                q["bid"] = want
            else:
                q["bid"] = 0.0
                if np.isfinite(spare_left[s]):
                    spare_left[s] = max(0.0, spare_left[s] - q["contested"])
        bid = float(q.get("bid", 0.0))
        if bid > 0 and self.values[m] <= model.mat_cost[m] * bid / 100.0:
            return None  # this material cannot carry the supplier's winning premium
        avail = spare_left[s]
        if avail <= 1e-6:
            return None
        units = min(short, avail) if np.isfinite(avail) else short
        if units <= 1e-6:
            return None
        if np.isfinite(spare_left[s]):
            spare_left[s] -= units
        if p.negotiation:
            bus.send(me, suppliers[s].name, Performative.ACCEPT, "spare_capacity",
                     {"material": model.mat_ids[m], "units": round(units, 3), "bid_pct": bid})
        return units, bid

    def plan_expediting(self, ctx: "SimContext", assessments: list[Assessment]) -> list[Proposal]:
        model = self.model
        p = self.p
        rate = self.demand_rate(ctx)
        out: list[Proposal] = []
        elt = p.expedite_lead_time_weeks
        for m in range(model.n_mats):
            if rate[m] <= 1e-9 or self.values[m] <= 0:
                continue
            k0 = int(model.primary_link[m])
            unit_prem = model.mat_cost[m] * p.expedite_premium_pct / 100.0
            if self.values[m] <= unit_prem:
                continue
            lt = int(model.link_lt[k0])
            s0 = int(model.link_sup[k0])
            if lt > elt and assessments[s0].status == "ok" and ctx.queue[k0] > 0:
                if self.cover_weeks(ctx, m, rate, elt) < lt:
                    units = float(ctx.queue[k0])
                    out.append(Proposal(None, "expedite_ship", m, units * unit_prem,
                                        units * self.values[m]))
            landing = float(ctx.pipeline_arrivals_between(ctx.week + 1, ctx.week + 2)[m])
            if float(ctx.on_hand[m]) + landing < rate[m]:
                units = rate[m] - float(ctx.on_hand[m]) - landing
                out.append(Proposal(None, "expedite_transit", m, units * unit_prem,
                                    units * self.values[m]))
        return out


class FinanceAgent:
    """Approval: an extra cost passes only where the margin it protects is
    higher, and the plan's spend stays inside the weekly budget (if any)."""

    def __init__(self, p):
        self.p = p

    def review(self, proposals: list[Proposal], bus: MessageBus, me: str,
               receiver: str) -> tuple[list[Proposal], list[Proposal]]:
        budget = (self.p.weekly_budget * self.p.cycle_weeks
                  if self.p.weekly_budget is not None else float("inf"))
        approved, rejected = [], []
        spent = 0.0
        ranked = sorted(proposals, key=lambda x: -(x.value - x.cost) / max(x.cost, 1e-9))
        for pr in ranked:
            if pr.value <= pr.cost:
                pr.note = "cost exceeds protected margin"
                rejected.append(pr)
            elif spent + pr.cost > budget + 1e-9:
                pr.note = "over budget"
                rejected.append(pr)
            else:
                spent += pr.cost
                approved.append(pr)
        bus.send(me, receiver, Performative.ACCEPT if approved else Performative.INFORM,
                 "approval", {"approved": len(approved), "rejected": len(rejected),
                              "spend": round(spent, 2)})
        for pr in rejected:
            bus.send(me, receiver, Performative.REJECT, "approval",
                     {"action": pr.kind, "material": int(pr.mat), "reason": pr.note})
        return approved, rejected


class OrchestratorAgent:
    """Runs the weekly cycle: reads the week's data, asks the risk, supply and
    fulfillment agents, resolves conflicts in up to ``max_rounds`` rounds,
    repairs the plan so it builds complete kits, and sends it to approval.

    In ``central`` mode the same steps run as ONE planner in one pass: no
    supplier is asked anything, so it plans from public data and face-value
    reports. The agents' arithmetic is shared, so the two modes differ exactly
    in process and information, never in the formulas."""

    def __init__(self, model: "CompiledModel", p, suppliers: list[SupplierAgent],
                 competitors: list[CompetitorBuyer], bus: MessageBus):
        self.model = model
        self.p = p
        self.suppliers = suppliers
        self.competitors = competitors
        self.bus = bus
        self.margins = product_margins(model)
        self.values = material_values(model, self.margins)
        self.mapping = MappingAgent(model, p.exposure_map)
        self.risk = RiskAgent(model, p, self.mapping)
        if getattr(p, "managers", False) and p.mode == "mas":
            self.risk.mapping_name = "network_analyst"
        self.supply = SupplyAgent(model, p, self.values)
        self.fulfillment = FulfillmentAgent(model, self.margins)
        self.finance = FinanceAgent(p)
        self.rejected_total = 0
        self.kit_blocked_total = 0
        central = p.mode == "central"
        # Roster v2 (multi-agent-coordination.md §11.2) names the managers a
        # company has; v1 keeps its own names, so a v1 trace is unchanged.
        v2 = bool(getattr(p, "managers", False))
        self.names = {
            "orch": PLANNER if central else ORCHESTRATOR,
            "risk": PLANNER if central else RISK,
            "supply": PLANNER if central else ("procurement" if v2 else SUPPLY),
            "fulfillment": PLANNER if central else ("production" if v2 else FULFILLMENT),
            "finance": PLANNER if central else FINANCE,
            "logistics": PLANNER if central else ("logistics" if v2 else SUPPLY),
            "production": PLANNER if central else ("production" if v2 else FULFILLMENT),
            "sales": PLANNER if central else ("sales" if v2 else FULFILLMENT),
            "procurement": PLANNER if central else ("procurement" if v2 else SUPPLY),
            "analyst": PLANNER if central else ("network_analyst" if v2 else MAPPING),
        }

    def plan(self, ctx: "SimContext") -> WeeklyPlan:
        p = self.p
        bus = self.bus
        n = self.names
        t = ctx.week
        bus.week, bus.round = t, 0
        plan = WeeklyPlan(formed=t, effective_from=t + p.plan_latency_weeks,
                          effective_to=t + p.plan_latency_weeks + p.cycle_weeks)
        if p.mode == "mas":
            bus.send(n["orch"], n["risk"], Performative.REQUEST, "assessment", {"week": t})
        assessments = self.risk.assess(ctx, self.suppliers, bus, n["risk"])
        if p.kit_allocation:
            plan.priority_order = self.fulfillment.priorities(bus, n["fulfillment"], n["orch"])
        rounds = p.max_rounds if p.mode == "mas" else 1
        bid_cap: Optional[float] = None
        approved: list[Proposal] = []
        for r in range(1, rounds + 1):
            bus.round = r
            if p.mode == "mas":
                bus.send(n["orch"], n["supply"], Performative.REQUEST, "proposal",
                         {"round": r, "bid_cap_pct": bid_cap if bid_cap is not None else -1.0})
            props = self.supply.plan_sourcing(ctx, assessments, self.suppliers, self.competitors,
                                              bus, n["supply"], r, bid_cap)
            if p.expediting:
                exp = self.supply.plan_expediting(ctx, assessments)
                if exp and n["logistics"] != n["supply"] and p.mode == "mas":
                    bus.send(n["logistics"], n["orch"], Performative.PROPOSE, "expedite",
                             {"actions": len(exp)})
                props += exp
            props = self._repair_kits(ctx, props, assessments)
            if p.mode == "mas":
                bus.send(n["supply"], n["orch"], Performative.PROPOSE, "proposal",
                         {"actions": len(props)})
            approved, rejected = self.finance.review(props, bus, n["finance"], n["orch"])
            if not any(pr.note == "over budget" for pr in rejected) or r == rounds:
                self.rejected_total += len(rejected)
                break
            # Conflict: the budget binds. Next round, bid lower for capacity so
            # more of the shortfall fits — the supply agent re-proposes.
            bid_cap = 0.0 if bid_cap is None else bid_cap
        for pr in approved:
            if pr.directive is not None:
                plan.sourcing.append(pr.directive)
                if pr.kind == "alt" and p.reschedule_open_orders:
                    plan.cancel_primary_mats.add(pr.mat)
            elif pr.kind == "expedite_ship":
                plan.expedite_ship_mats.add(pr.mat)
            elif pr.kind == "expedite_transit":
                plan.expedite_transit_mats.add(pr.mat)
        bus.send(n["orch"], "execution", Performative.INFORM, "plan",
                 {"effective_from": plan.effective_from, "effective_to": plan.effective_to,
                  "sourcing": len(plan.sourcing), "expedite": len(plan.expedite_ship_mats)
                  + len(plan.expedite_transit_mats)})
        return plan

    def _repair_kits(self, ctx: "SimContext", props: list[Proposal],
                     assessments: list[Assessment]) -> list[Proposal]:
        """Drop extra supply for a material none of whose products can be built:
        every consumer also needs a material that is short with no source this
        plan provides (the BOM-peer lesson — paying for half a kit buys nothing)."""
        model = self.model
        rate = self.supply.demand_rate(ctx)
        sourced = {pr.mat for pr in props if pr.kind in ("alt", "buffer")}
        dead = set()
        for m in range(model.n_mats):
            k0 = int(model.primary_link[m])
            a = assessments[int(model.link_sup[k0])]
            if a.status != "disrupted" or m in sourced:
                continue
            horizon = a.remaining + float(model.link_lt[k0])
            if self.supply.gap(ctx, m, horizon, rate) > 0 and \
                    self.supply.cover_weeks(ctx, m, rate, int(horizon)) < 1.0:
                dead.add(m)
        if not dead:
            return props
        csc = model.bom_csc
        blocked_prod = set()
        for m in dead:
            blocked_prod.update(int(j) for j in csc.indices[csc.indptr[m]:csc.indptr[m + 1]])
        out = []
        for pr in props:
            if pr.kind in ("alt", "buffer"):
                consumers = csc.indices[csc.indptr[pr.mat]:csc.indptr[pr.mat + 1]]
                if len(consumers) and all(int(j) in blocked_prod for j in consumers):
                    self.kit_blocked_total += 1
                    self.bus.send(self.names["orch"], self.names["supply"], Performative.REJECT,
                                  "kit_repair", {"material": model.mat_ids[pr.mat],
                                                 "reason": "every consumer blocked by a peer"})
                    continue
            out.append(pr)
        return out
