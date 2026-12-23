# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""P-X.2 coordinated_planning — CROSS-CUTTING, multi-agent supply chain planning. ✅

Design: docs/design/multi-agent-coordination.md (authoritative).

Context: a planning PROCESS, not a single rule. Every ``cycle_weeks`` an
orchestrator agent asks a risk agent (supplier ETA reports, calibrated; external
risk signals resolved through the deep-tier map), a supply agent (shortfall per
material until its source ships again; Contract Net with supplier agents for
their spare capacity, against competing buyers), a fulfillment agent (which
products to protect first) and a finance agent (approve a cost only where the
margin it protects is higher, inside the budget). The plan they agree comes
into force ``plan_latency_weeks`` later. ``mode: central`` runs the same
arithmetic as ONE planner in one pass that asks no supplier anything — the
integrated-business-planning baseline — so the modes differ only in process and
information.

Levers (each through a write contract declared below; no engine change):
  L1 alternative-source orders, confirmed by the supplier agent within its true
     spare capacity (PH-80);
  L2 withdrawing open orders stuck at a disrupted primary as the alternative
     covers them (PH-80, ``state.queue``);
  L3 pre-emptive buffer orders on a still-shipping source under a risk alert (PH-80);
  L4 expedited lead time for what ships this week from a long-lead source (PH-80/90);
  L5 premium pull-forward of in-transit units (PH-90);
  L6 scarce materials to the highest-margin products first (PH-40).

Off (not in the portfolio) ⇒ the engine runs exactly as before.
"""
from __future__ import annotations

from typing import ClassVar, Literal, Optional

import numpy as np
from pydantic import BaseModel, ConfigDict, Field

from scsim.agents.managers import (
    CustomerAgent,
    DemandBelief,
    PreparednessPlanner,
    ProductionManager,
    SalesManager,
    customer_name,
)
from scsim.agents.messages import MESSAGE_RATIONALES, MessageBus, Performative
from scsim.agents.plan import WeeklyPlan
from scsim.agents.roster import (
    CompetitorBuyer,
    OrchestratorAgent,
    SupplierAgent,
    run_auction,
)
from scsim.core.context import SimContext
from scsim.core.mechanics import greedy_feasible
from scsim.core.phases import (
    DEMAND,
    DEMAND_ROWS,
    FIRM_KNOWLEDGE,
    FORECAST,
    INVENTORY_LEVELS,
    MATERIAL_DEMAND,
    OVERTIME_CAPACITY,
    PRODUCTION_PLAN,
    PURCHASE_ORDERS,
    ST_BACKLOG,
    ST_COST_LEDGER,
    ST_FG_ON_HAND,
    ST_ON_HAND,
    ST_PIPELINE,
    ST_QUEUE,
    Hook,
    PhaseId,
)
from scsim.entities.enums import ConstraintTag, PolicyStatus, Stage, StrategyClass
from scsim.entities.scenario import Scenario
from scsim.policies.base import (
    DataRequirement,
    FeasibilityIssue,
    FeasibilityResult,
    PolicyParams,
    PolicyPlugin,
)
from scsim.policies.registry import register_plugin


class RiskSignal(BaseModel):
    """An external disruption signal (the Disruption Sentinel's ``risk_alert``,
    B9): information only. The physical disruption, if any, is a scenario event."""

    model_config = ConfigDict(extra="forbid")

    target_id: str = Field(..., min_length=1, json_schema_extra={
        "unit": "id", "notes": "A tier-1 supplier id, or a deep-tier entity the exposure map names."})
    sensed_week: int = Field(..., ge=0, json_schema_extra={
        "unit": "week", "notes": "Week the signal reaches the firm."})
    status: Literal["verified", "corroborated", "provisional"] = Field(
        "verified", json_schema_extra={
            "unit": "enum", "notes": "Corroboration (ai-agents.md §18.3): weights 1.0 / 0.6 / 0.3."})
    duration_estimate_weeks: float = Field(8.0, gt=0, le=104, json_schema_extra={
        "unit": "weeks", "notes": "Expected outage length at the exposed tier-1 supplier."})
    onset_delay_weeks: float = Field(0.0, ge=0, le=52, json_schema_extra={
        "unit": "weeks", "notes": "Expected weeks from sensing until the tier-1 supplier stops "
                                  "(propagation through the deep tier)."})
    ttl_weeks: Optional[int] = Field(None, ge=1, le=104, json_schema_extra={
        "unit": "weeks", "notes": "How long the signal stays active; None = duration + 4."})
    event_type: str = Field("outage", json_schema_extra={"unit": "label", "notes": "Sentinel vocabulary."})


class ExposureEdge(BaseModel):
    """One deep-tier map edge (the Network Cartographer's ``network_map_diff``, B8)."""

    model_config = ConfigDict(extra="forbid")

    upstream_id: str = Field(..., min_length=1, json_schema_extra={"unit": "id"})
    supplier_id: str = Field(..., min_length=1, json_schema_extra={
        "unit": "id", "notes": "The project's tier-1 supplier the upstream entity supplies."})
    confidence: Literal["verified", "provisional"] = Field(
        "verified", json_schema_extra={"unit": "enum", "notes": "Weights 1.0 / 0.5."})


class CompetingBuyer(BaseModel):
    """Another manufacturer that seeks a supplier's spare capacity (world-side)."""

    model_config = ConfigDict(extra="forbid")

    supplier_id: str = Field(..., min_length=1, json_schema_extra={"unit": "id"})
    surge_with: Optional[str] = Field(None, json_schema_extra={
        "unit": "id", "notes": "Seeks capacity only while THIS supplier is down (its own source); "
                               "None = every week."})
    extra_units_per_week: float = Field(..., gt=0, json_schema_extra={"unit": "units/wk"})
    max_premium_pct: float = Field(10.0, ge=0, le=200, json_schema_extra={
        "unit": "% of c_m", "notes": "Its bid over list price."})


class DemandSignal(BaseModel):
    """An external DEMAND signal (a market report, a customer's warning): what
    the firm hears about a coming change in orders. Information only — the
    change itself, if any, is a scenario demand shock (§11.3)."""

    model_config = ConfigDict(extra="forbid")

    product_id: str = Field(..., min_length=1, json_schema_extra={"unit": "id"})
    customer_id: Optional[str] = Field(None, json_schema_extra={
        "unit": "id", "notes": "None = every customer of the product."})
    sensed_week: int = Field(..., ge=0, json_schema_extra={"unit": "week"})
    start_week: int = Field(..., ge=0, json_schema_extra={
        "unit": "week", "notes": "Week the change is expected to start."})
    duration_weeks: int = Field(..., ge=1, le=104, json_schema_extra={"unit": "weeks"})
    factor_estimate: float = Field(..., ge=0, le=5, json_schema_extra={
        "unit": "ratio", "notes": "1.4 = a 40 % surge expected."})
    status: Literal["verified", "corroborated", "provisional"] = Field(
        "verified", json_schema_extra={"unit": "enum", "notes": "Weights 1.0 / 0.6 / 0.3."})


class CoordinatedPlanningParams(PolicyParams):
    mode: Literal["mas", "central"] = Field(
        "mas", json_schema_extra={"unit": "enum", "scope": "G",
                                  "notes": "mas = orchestrated agents with protocols; central = one "
                                           "planner, one pass, public data only (IBP baseline)."})
    cycle_weeks: int = Field(1, ge=1, le=13, json_schema_extra={
        "unit": "weeks", "scope": "G", "notes": "Planning cadence. IBP: 4."})
    plan_latency_weeks: int = Field(1, ge=0, le=13, json_schema_extra={
        "unit": "weeks", "scope": "G",
        "notes": "Weeks from forming a plan to its first week in force. IBP: 4."})
    first_plan_week: int = Field(0, ge=0, le=52, json_schema_extra={
        "unit": "week", "scope": "G", "notes": "Phase of the planning cycle."})
    max_rounds: int = Field(3, ge=1, le=5, json_schema_extra={
        "unit": "count", "scope": "G", "notes": "Conflict-resolution rounds per cycle (mas)."})
    negotiation: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Contract Net with supplier agents for spare capacity, bidding against competing buyers."})
    eta_calibration: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "The risk agent learns how far each supplier's ETA understates the truth."})
    risk_sensing: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G", "notes": "Act on external risk signals via the exposure map."})
    kit_allocation: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G", "notes": "Scarce materials to the highest-margin products first (L6)."})
    expediting: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G", "notes": "Expedite shipments and in-transit units (L4, L5)."})
    reschedule_open_orders: bool = Field(True, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Withdraw orders stuck at a disrupted primary as the alternative covers them (L2)."})
    safety_weeks: float = Field(2.0, ge=0, le=26, json_schema_extra={
        "unit": "weeks", "scope": "G", "notes": "Cover added to a shortfall estimate."})
    expedite_lead_time_weeks: int = Field(4, ge=1, le=26, json_schema_extra={
        "unit": "weeks", "scope": "G", "notes": "Lead time of an expedited shipment."})
    expedite_premium_pct: float = Field(25.0, ge=0, le=200, json_schema_extra={
        "unit": "% of c_m", "scope": "G"})
    max_bid_pct: float = Field(30.0, ge=0, le=200, json_schema_extra={
        "unit": "% of c_m", "scope": "G", "notes": "Highest premium the supply agent bids."})
    weekly_budget: Optional[float] = Field(None, ge=0, json_schema_extra={
        "unit": "€/wk", "scope": "G", "notes": "Finance agent's cap on premiums; None = unlimited."})
    alert_threshold: float = Field(0.5, ge=0, le=1, json_schema_extra={
        "unit": "probability", "scope": "G", "notes": "Least signal weight × edge confidence acted on."})
    eta_prior_inflation: float = Field(1.0, ge=1.0, le=5.0, json_schema_extra={
        "unit": "ratio", "scope": "G", "notes": "Prior: true duration / first reported ETA."})
    supplier_eta_bias_mean: float = Field(0.2, ge=0, le=0.9, json_schema_extra={
        "unit": "share", "scope": "S",
        "notes": "WORLD assumption — hold equal across compared arms: mean share by which "
                 "suppliers' ETAs understate the remaining outage."})
    supplier_eta_bias_sd: float = Field(0.1, ge=0, le=0.5, json_schema_extra={
        "unit": "share", "scope": "S", "notes": "WORLD assumption: spread of that bias."})
    supplier_eta_noise_sd: float = Field(0.5, ge=0, le=10, json_schema_extra={
        "unit": "weeks", "scope": "S", "notes": "WORLD assumption: weekly report noise."})
    risk_signals: list[RiskSignal] = Field(default_factory=list, json_schema_extra={
        "unit": "list", "scope": "S", "notes": "External signals (Disruption Sentinel, B9)."})
    exposure_map: list[ExposureEdge] = Field(default_factory=list, json_schema_extra={
        "unit": "list", "scope": "S", "notes": "Deep-tier map (Network Cartographer, B8)."})
    competing_buyers: list[CompetingBuyer] = Field(default_factory=list, json_schema_extra={
        "unit": "list", "scope": "S", "notes": "WORLD assumption: other buyers of spare capacity."})
    # ── Roster v2 — the control tower (multi-agent-coordination.md §11) ──────
    managers: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Roster v2: procurement, production, logistics, sales and network-analyst "
                 "managers speak in their own names (v1 names otherwise)."})
    overtime: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Production manager adds overtime when output is capacity-bound and the margin pays (L10)."})
    overtime_factor: float = Field(1.25, ge=1.0, le=3.0, json_schema_extra={
        "unit": "× capacity", "scope": "G"})
    overtime_premium_pct: float = Field(15.0, ge=0, le=200, json_schema_extra={
        "unit": "% of price", "scope": "G", "notes": "Premium per overtime unit (P-P.5's convention)."})
    pushout: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Sales manager offers customers a later date for orders the week cannot serve (L6)."})
    pushout_weeks: int = Field(4, ge=1, le=26, json_schema_extra={"unit": "weeks", "scope": "G"})
    pushout_discount_pct: float = Field(5.0, ge=0, le=100, json_schema_extra={
        "unit": "% of price", "scope": "G", "notes": "Compensation per pushed-out unit."})
    pullin: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Sales manager asks customers to take future orders now when demand ahead exceeds "
                 "capacity and this week is spare (L8)."})
    pullin_weeks: int = Field(4, ge=1, le=13, json_schema_extra={"unit": "weeks", "scope": "G"})
    pullin_discount_pct: float = Field(3.0, ge=0, le=100, json_schema_extra={
        "unit": "% of price", "scope": "G"})
    early_confirmation: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "Key customers are paid to confirm their orders ahead; the firm plans from them (L9)."})
    confirmation_horizon_weeks: int = Field(8, ge=1, le=26, json_schema_extra={
        "unit": "weeks", "scope": "G"})
    confirmation_fee_pct: float = Field(1.0, ge=0, le=20, json_schema_extra={
        "unit": "% of revenue", "scope": "G"})
    key_customers: list[str] = Field(default_factory=list, json_schema_extra={
        "unit": "list", "scope": "S", "notes": "Customer ids treated as key accounts."})
    demand_signals: list[DemandSignal] = Field(default_factory=list, json_schema_extra={
        "unit": "list", "scope": "S", "notes": "External demand signals."})
    customer_pushout_flex_mean: float = Field(0.5, ge=0, le=1, json_schema_extra={
        "unit": "share", "scope": "S",
        "notes": "WORLD assumption: mean share of an order a customer lets move later."})
    customer_pullin_flex_mean: float = Field(0.3, ge=0, le=1, json_schema_extra={
        "unit": "share", "scope": "S",
        "notes": "WORLD assumption: mean share of a future order a customer takes early."})
    customer_flex_sd: float = Field(0.15, ge=0, le=0.5, json_schema_extra={
        "unit": "share", "scope": "S", "notes": "WORLD assumption: spread across customers."})
    prep_ranking: Literal["none", "nexus", "volume"] = Field("none", json_schema_extra={
        "unit": "enum", "scope": "G",
        "notes": "Act 1: how the preparedness budget is divided — nexus scores or spend volume."})
    prep_budget: float = Field(0.0, ge=0, json_schema_extra={
        "unit": "€", "scope": "G", "notes": "Preparedness budget to the end of the horizon."})
    prep_week: Optional[int] = Field(None, ge=0, json_schema_extra={
        "unit": "week", "scope": "G", "notes": "When preparedness is decided; None = the warm-up's end."})
    prep_buffer_weeks: float = Field(4.0, ge=0, le=26, json_schema_extra={
        "unit": "weeks", "scope": "G", "notes": "Cover a funded buffer adds."})
    prep_reserve_share: float = Field(0.5, ge=0, le=2, json_schema_extra={
        "unit": "× weekly need", "scope": "G", "notes": "Capacity a funded reservation holds."})
    reserve_fee_pct: float = Field(5.0, ge=0, le=100, json_schema_extra={
        "unit": "% of c_m per unit·week", "scope": "G"})
    nexus_scores: dict[str, float] = Field(default_factory=dict, json_schema_extra={
        "unit": "map", "scope": "S",
        "notes": "Supplier or material id → nexus score (Δ lost sales, the platform's nexus battery)."})
    rehearsal: bool = Field(False, json_schema_extra={
        "unit": "bool", "scope": "G",
        "notes": "S&OP lead plays candidate plans forward in a belief copy of the simulation and "
                 "commits the best (§11.5)."})
    rehearsal_horizon_weeks: int = Field(10, ge=2, le=26, json_schema_extra={
        "unit": "weeks", "scope": "G"})


@register_plugin
class CoordinatedPlanning(PolicyPlugin):
    id: ClassVar[str] = "coordinated_planning"
    catalog_ref: ClassVar[str] = "P-X.2"
    stage: ClassVar[Stage] = Stage.CROSS
    strategy_class: ClassVar[StrategyClass] = StrategyClass.META
    constraint_targeted: ClassVar[ConstraintTag] = ConstraintTag.RESPONSE_TIME
    requires_predeployment: ClassVar[bool] = False
    status: ClassVar[PolicyStatus] = PolicyStatus.IMPLEMENTED
    summary: ClassVar[str] = (
        "Multi-agent coordinated planning: orchestrator, risk, mapping, supply, fulfillment and "
        "finance agents replan every cycle, negotiate spare capacity with supplier agents against "
        "competing buyers, calibrate optimistic supplier ETAs and act on deep-tier risk signals. "
        "mode=central runs the same levers as one planner on public data (the IBP baseline)."
    )
    Params: ClassVar[type[PolicyParams]] = CoordinatedPlanningParams
    rationale_codes: ClassVar[dict[str, str]] = {
        **MESSAGE_RATIONALES,
        "plan_formed": "A planning cycle ran and produced the plan named in the decision.",
        "alt_confirmed": "An alternative source confirmed units within its spare capacity.",
        "alt_refused": "An alternative source refused units it had no spare capacity for.",
        "buffer_confirmed": "A still-shipping source confirmed a buffer order raised by a risk alert.",
        "buffer_refused": "A source refused a buffer order (no spare capacity, or already down).",
        "stuck_orders_withdrawn": "Orders waiting at a disrupted primary were withdrawn as the alternative covered them.",
        "expedited_shipment": "This week's shipment on a long-lead link was expedited.",
        "expedited_in_transit": "In-transit units were pulled forward at a premium.",
        "kit_priority_applied": "Scarce materials went to the highest-margin products first.",
        "orders_pushed_out": "Customers accepted a later date for orders the week could not serve.",
        "orders_pulled_in": "Customers took future orders early, using this week's spare output.",
        "overtime_granted": "The production manager added overtime capacity for the week.",
        "prep_funded": "Act 1: the preparedness budget funded buffers and reserved capacity in ranking order.",
        "reserved_capacity_used": "Reserved capacity at an alternative source was called before any rival bid.",
        "plan_rehearsed": "The S&OP lead played candidate plans forward in the twin and committed the best.",
    }
    data_requirements: ClassVar[tuple[DataRequirement, ...]] = (
        DataRequirement(
            field="products.sell_price", level="recommended",
            reason="Agents value an action by the product margin it protects (price − BOM cost); "
                   "a missing price makes every premium look unprofitable.",
        ),
        DataRequirement(
            field="inbound_logistics.unit_price", level="recommended",
            reason="The alternative-source premium is the price difference to the primary.",
        ),
    )

    @property
    def hooks(self) -> list[Hook]:
        return [
            Hook(phase=PhaseId.PH10, priority=60,
                 reads={DEMAND, DEMAND_ROWS, FORECAST, ST_ON_HAND, ST_BACKLOG, ST_FG_ON_HAND},
                 writes={DEMAND, DEMAND_ROWS, ST_COST_LEDGER},
                 resolution="Sales manager (roster v2): customers accept push-outs and pull-ins; "
                            "the realized orders move, conserved, through the world's reschedule."),
            Hook(phase=PhaseId.PH40, priority=45,
                 reads={DEMAND, ST_ON_HAND, ST_BACKLOG, ST_FG_ON_HAND},
                 writes={OVERTIME_CAPACITY},
                 resolution="Production manager's overtime, after short_term_capacity (40) and "
                            "before the default plan (50); defers to P-P.5 when present."),
            Hook(phase=PhaseId.PH70, priority=65,
                 reads={MATERIAL_DEMAND, INVENTORY_LEVELS},
                 writes={INVENTORY_LEVELS, ST_COST_LEDGER},
                 resolution="Act 1 preparedness buffers on top of inventory_control (50) and "
                            "safety_stock (60)."),
            Hook(phase=PhaseId.PH20, priority=70,
                 reads={FIRM_KNOWLEDGE, FORECAST, ST_ON_HAND, ST_PIPELINE, ST_QUEUE, ST_BACKLOG}),
            Hook(phase=PhaseId.PH40, priority=70,
                 reads={PRODUCTION_PLAN, DEMAND, ST_ON_HAND},
                 writes={PRODUCTION_PLAN},
                 resolution="Re-sequences the plan so scarce materials go to the highest-margin "
                            "products first; defers to material_allocation (priority 60) when present."),
            Hook(phase=PhaseId.PH80, priority=70,
                 reads={PURCHASE_ORDERS, FIRM_KNOWLEDGE, ST_ON_HAND, ST_PIPELINE, ST_QUEUE},
                 writes={PURCHASE_ORDERS, ST_QUEUE, ST_COST_LEDGER},
                 resolution="Adds supplier-confirmed alternative and buffer orders on top of the "
                            "orders released by inventory_control (50) and sourcing policies (55–60)."),
            Hook(phase=PhaseId.PH90, priority=15, reads={ST_QUEUE}),
            Hook(phase=PhaseId.PH90, priority=25, reads={ST_QUEUE}, writes={ST_COST_LEDGER}),
            Hook(phase=PhaseId.PH90, priority=45,
                 reads={FIRM_KNOWLEDGE, ST_ON_HAND, ST_BACKLOG, ST_PIPELINE},
                 writes={ST_PIPELINE, ST_COST_LEDGER},
                 resolution="Pulls in-transit units forward after shipping (20) and after "
                            "expedited_shipments (40), before landing (90)."),
        ]

    # ------------------------------------------------------------ feasibility

    def feasibility(self, scenario: Scenario) -> FeasibilityResult:
        p: CoordinatedPlanningParams = self.params
        net = scenario.network
        sups = {s.id for s in net.suppliers}
        issues: list[FeasibilityIssue] = []
        if "backup_supplier" in scenario.policies:
            issues.append(FeasibilityIssue(
                "error", "conflicting_rerouting",
                "coordinated_planning sources alternatives itself; backup_supplier would reroute "
                "the same orders a second time — enable one of them"))
        unknown = sorted(
            {b.supplier_id for b in p.competing_buyers if b.supplier_id not in sups}
            | {b.surge_with for b in p.competing_buyers if b.surge_with and b.surge_with not in sups}
            | {e.supplier_id for e in p.exposure_map if e.supplier_id not in sups})
        if unknown:
            issues.append(FeasibilityIssue(
                "error", "unknown_supplier",
                f"coordinated_planning names unknown supplier(s): {unknown[:5]}"))
        mapped = {e.upstream_id for e in p.exposure_map}
        orphan = [s.target_id for s in p.risk_signals if s.target_id not in sups | mapped]
        if orphan:
            issues.append(FeasibilityIssue(
                "warning", "signal_without_exposure",
                f"{len(orphan)} risk signal(s) name an entity neither a supplier nor in the "
                f"exposure map ({orphan[:3]}); they can raise no alert"))
        if p.kit_allocation and "material_allocation" in scenario.policies:
            issues.append(FeasibilityIssue(
                "warning", "kit_allocation_deferred",
                "material_allocation shapes the production plan; coordinated_planning's "
                "margin priority (L6) defers to it"))
        if p.expediting and "expedited_shipments" in scenario.policies:
            issues.append(FeasibilityIssue(
                "warning", "transit_expedite_deferred",
                "expedited_shipments pulls in-transit units; coordinated_planning's in-transit "
                "expedite (L5) defers to it (shipment expedite L4 still runs)"))
        if p.negotiation and all(s.capacity_per_week is None for s in net.suppliers):
            issues.append(FeasibilityIssue(
                "warning", "unlimited_capacity",
                "every supplier has unlimited capacity: there is no spare capacity to negotiate"))
        custs = {c.id for c in net.customers}
        unknown_c = sorted({c for c in p.key_customers if c not in custs}
                           | {d.customer_id for d in p.demand_signals
                              if d.customer_id is not None and d.customer_id not in custs})
        if unknown_c:
            issues.append(FeasibilityIssue(
                "error", "unknown_customer",
                f"coordinated_planning names unknown customer(s): {unknown_c[:5]}"))
        prods = {pr.id for pr in net.products}
        unknown_p = sorted({d.product_id for d in p.demand_signals if d.product_id not in prods})
        if unknown_p:
            issues.append(FeasibilityIssue(
                "error", "unknown_product",
                f"coordinated_planning names unknown product(s): {unknown_p[:5]}"))
        if (p.pushout or p.pullin) and not net.customer_links:
            issues.append(FeasibilityIssue(
                "warning", "no_customers",
                "push-out and pull-in negotiate with customers; the network has no customer links, "
                "so there is nobody to ask"))
        if p.overtime and "short_term_capacity" in scenario.policies:
            issues.append(FeasibilityIssue(
                "warning", "overtime_deferred",
                "short_term_capacity grants overtime; coordinated_planning's overtime (L10) defers to it"))
        if p.prep_ranking == "nexus" and p.prep_budget > 0 and not p.nexus_scores:
            issues.append(FeasibilityIssue(
                "warning", "nexus_scores_missing",
                "preparedness ranks by nexus but no nexus_scores were given: nothing is funded "
                "(run the nexus battery and pass its scores)"))
        if p.early_confirmation and not p.key_customers:
            issues.append(FeasibilityIssue(
                "warning", "no_key_customers",
                "early confirmation is asked of key customers and none is named"))
        if any(i.severity == "error" for i in issues):
            return FeasibilityResult(False, tuple(issues))
        return FeasibilityResult(True, tuple(issues))

    # ---------------------------------------------------------------- runtime

    def setup(self, ctx: SimContext) -> None:
        m = ctx.model
        p: CoordinatedPlanningParams = self.params
        T = m.settings.horizon
        # World-side draws, once, in a fixed amount (common random numbers).
        rng = ctx.rng(self.id)
        biases = np.clip(rng.normal(p.supplier_eta_bias_mean, p.supplier_eta_bias_sd, m.n_sups), 0.0, 0.9)
        noise = rng.normal(0.0, p.supplier_eta_noise_sd, (m.n_sups, T))
        suppliers = [SupplierAgent(s, m, biases[s], noise[s]) for s in range(m.n_sups)]
        competitors = [
            CompetitorBuyer(m.sup_index[b.supplier_id],
                            m.sup_index[b.surge_with] if b.surge_with else None,
                            b.extra_units_per_week, b.max_premium_pct, f"buyer:{i}")
            for i, b in enumerate(p.competing_buyers)
        ]
        # Roster v2 world draws, AFTER v1's and always (common random numbers
        # between a v1 and a v2 arm): each customer's private flexibility.
        flex = np.clip(rng.normal([p.customer_pushout_flex_mean, p.customer_pullin_flex_mean],
                                  p.customer_flex_sd, (max(m.n_custs, 1), 2)), 0.0, 1.0)
        customers = [CustomerAgent(c, customer_name(m, c), float(flex[c, 0]), float(flex[c, 1]))
                     for c in range(m.n_custs)]
        bus = MessageBus(keep=ctx.decisions.enabled)
        orch = OrchestratorAgent(m, p, suppliers, competitors, bus)
        belief = DemandBelief(m, p)
        sales = SalesManager(m, p, customers, belief, orch.margins, bus, orch.names)
        production = ProductionManager(m, p, orch.margins, bus, orch.names)
        prep = PreparednessPlanner(m, p, bus, orch.names)
        orig_rows = None
        if p.pushout or p.pullin:
            orig_rows = (ctx.demand_schedule_rows.copy() if ctx.demand_schedule_rows is not None
                         else ctx.demand_schedule[m.row_prod] * m.row_share[:, None])
        # A signal sensed before the first measured week moves to it, as the
        # injector moves a fixed event start (a platform scenario's "day 1"
        # event and "day 1" signal land on the same week). Counted, never
        # silent: `cp_signals_shifted`.
        t_w = ctx.warmup_week
        shifted = 0
        if t_w is not None:
            resolved = []
            for sig in p.risk_signals:
                if sig.sensed_week < t_w:
                    sig = sig.model_copy(update={"sensed_week": int(t_w)})
                    shifted += 1
                resolved.append(sig)
            orch.risk.signals = resolved
        ctx.policy_state[self.id] = {
            "suppliers": suppliers,
            "competitors": competitors,
            "bus": bus,
            "orch": orch,
            "customers": customers,
            "belief": belief,
            "sales": sales,
            "production": production,
            "prep": prep,
            "prep_plan": None,
            "orig_rows": orig_rows,
            "overtime_granted": None,
            "rehearsals": 0,
            "rehearsal_switches": 0,
            "in_rehearsal": False,
            "has_pp5": "short_term_capacity" in m.scenario.policies,
            "signals_shifted": shifted,
            "plans": [],
            "expedite_links": [],
            "queue_before": None,
            "has_p9": "material_allocation" in m.scenario.policies,
            "has_pt2": "expedited_shipments" in m.scenario.policies,
            "series": {k: np.zeros(T) for k in (
                "alt_confirmed", "alt_refused", "buffer_confirmed", "withdrawn",
                "expedited", "plans", "messages")},
            # Roster v2 counters, reported only when a v2 lever is on (a v1
            # run's KPI set is unchanged).
            "series_v2": {k: np.zeros(T) for k in (
                "pushed_out", "pulled_in", "confirmed", "overtime", "reserved_used")},
            # Key-account service, value-weighted: [served, demanded] per week.
            # Measurable only when fulfillment runs per customer row (P-C.1).
            "key_service": np.zeros((2, T)),
        }

    def _plan_in_force(self, st: dict, week: int) -> Optional[WeeklyPlan]:
        live = [pl for pl in st["plans"] if pl.in_force(week)]
        return max(live, key=lambda pl: pl.formed) if live else None

    def _flush(self, ctx: SimContext, st: dict) -> None:
        bus: MessageBus = st["bus"]
        st["series"]["messages"][ctx.week] = bus.total() - st.get("_msg_seen", 0)
        st["_msg_seen"] = bus.total()
        for msg in bus.drain():
            self.decide(ctx, rationale=f"msg_{msg.performative.value}", node_kind="agent",
                        node=msg.sender,
                        inputs={"receiver": msg.receiver, "subject": msg.subject,
                                "round": msg.round},
                        decision=msg.content)

    def on_phase(self, phase: PhaseId, ctx: SimContext) -> None:
        st = ctx.policy_state[self.id]
        if phase == PhaseId.PH10:
            self._sales(ctx, st)
        elif phase == PhaseId.PH20:
            self._plan(ctx, st)
        elif phase == PhaseId.PH40:
            # Two PH-40 hooks (45 overtime, 70 kits), told apart by call order.
            if st.get("_ph40_week") != ctx.week:
                st["_ph40_week"], st["_ph40_stage"] = ctx.week, 0
            stage = st["_ph40_stage"]
            st["_ph40_stage"] += 1
            if stage == 0:
                self._overtime(ctx, st)
            else:
                self._kit_allocation(ctx, st)
        elif phase == PhaseId.PH70:
            self._prep_levels(ctx, st)
        elif phase == PhaseId.PH80:
            self._execute_orders(ctx, st)
        elif phase == PhaseId.PH90:
            self._phase90(ctx, st)

    # -- roster v2 helpers ---------------------------------------------------
    @staticmethod
    def _install(st: dict, p) -> None:
        """Give every agent of ``st`` the parameter set ``p`` (a rehearsal
        candidate, or the policy's own)."""
        orch = st["orch"]
        for a in (orch, orch.risk, orch.supply, orch.finance, st["sales"], st["production"],
                  st["belief"], st["prep"]):
            a.p = p
        st["p_eff"] = p

    def _p(self, st: dict):
        """The parameters in force: a committed rehearsal candidate, else the policy's own."""
        return st.get("p_eff") or self.params

    def _situation(self, ctx: SimContext, st: dict) -> bool:
        """Is anything wrong this week, as the firm sees it?"""
        p: CoordinatedPlanningParams = self._p(st)
        t = ctx.week
        if ctx.visible_disrupted_suppliers().any():
            return True
        if p.risk_sensing:
            for sig in st["orch"].risk.signals:
                ttl = sig.ttl_weeks if sig.ttl_weeks is not None else sig.duration_estimate_weeks + 4
                if sig.sensed_week <= t < sig.sensed_week + ttl:
                    return True
            for d in p.demand_signals:
                if d.sensed_week <= t < d.start_week + d.duration_weeks:
                    return True
        m = ctx.model
        ahead = st["belief"].products(ctx, t + 1, int(p.rehearsal_horizon_weeks))
        return bool((ahead > m.capacity[:, None] * 1.001).any())

    # -- PH-10: sales (L6, L8, L9) -------------------------------------------
    def _sales(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self._p(st)
        if not (p.pushout or p.pullin or p.early_confirmation):
            return
        t = ctx.week
        if ctx.warmup_week is not None and t < ctx.warmup_week:
            return  # the world's orders are not moved during the warm-up
        bus: MessageBus = st["bus"]
        bus.week, bus.round = t, 0
        m = ctx.model
        cap = m.capacity * (p.overtime_factor if (p.overtime and not st["has_pp5"]) else 1.0)
        before_out = st["sales"].pushed_out
        before_in = st["sales"].pulled_in
        st["sales"].act(ctx, st, cap * ctx.plant_cap_factor)
        if st["sales"].pushed_out > before_out:
            self.decide(ctx, rationale="orders_pushed_out", node_kind="agent", node=st["orch"].names["sales"],
                        inputs={"weeks": p.pushout_weeks},
                        decision={"units": round(st["sales"].pushed_out - before_out, 3)})
        if st["sales"].pulled_in > before_in:
            self.decide(ctx, rationale="orders_pulled_in", node_kind="agent", node=st["orch"].names["sales"],
                        inputs={"weeks_ahead": p.pullin_weeks},
                        decision={"units": round(st["sales"].pulled_in - before_in, 3)})
        self._flush(ctx, st)

    # -- PH-40: L10 ----------------------------------------------------------
    def _overtime(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self._p(st)
        st["overtime_granted"] = None
        if not p.overtime or st["has_pp5"]:
            return
        head = st["production"].decide(ctx)
        if head is None:
            return
        ctx.write_overtime_extra(head)
        st["overtime_granted"] = head > 0
        self.decide(ctx, rationale="overtime_granted", node_kind="plant", node="plant",
                    inputs={"factor": p.overtime_factor},
                    decision={"products": int((head > 0).sum())})

    # -- PH-70: Act 1 buffers, reservation fee -------------------------------
    def _prep_levels(self, ctx: SimContext, st: dict) -> None:
        plan = st.get("prep_plan")
        if plan is None:
            return
        p: CoordinatedPlanningParams = self._p(st)
        m = ctx.model
        if plan.buffers.any():
            ctx.write_levels(ctx.level_s + plan.buffers, ctx.level_S + plan.buffers)
            ctx.cost.add("ss_holding", float((m.mat_holding_weekly * plan.buffers).sum()))
        if plan.reserved:
            fee = sum(m.mat_cost[int(m.link_mat[k])] * p.reserve_fee_pct / 100.0 * u
                      for k, u in plan.reserved.items())
            ctx.cost.add("multi_sourcing_premium", float(fee))

    def _prepare(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self._p(st)
        if st.get("prep_plan") is not None or p.prep_ranking == "none" or not p.prep_budget:
            return
        t = ctx.week
        when = p.prep_week if p.prep_week is not None else (ctx.warmup_week or 0)
        if t < when:
            return
        rate = st["orch"].supply.demand_rate(ctx)
        plan = st["prep"].plan(ctx, rate)
        st["prep_plan"] = plan
        m = ctx.model
        self.decide(ctx, rationale="prep_funded", node_kind="agent", node=st["orch"].names["finance"],
                    inputs={"basis": p.prep_ranking, "budget": p.prep_budget},
                    decision={"buffers": [m.mat_ids[a.mat] for a in plan.actions if a.kind == "buffer"],
                              "reservations": [m.mat_ids[a.mat] for a in plan.actions if a.kind == "reserve"],
                              "spend_estimate": round(plan.spend_estimate, 2)})

    # -- PH-20: plan -------------------------------------------------------
    def _plan(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self.params
        t = ctx.week
        st["plans"] = [pl for pl in st["plans"] if pl.effective_to > t]
        self._prepare(ctx, st)
        if t >= p.first_plan_week and (t - p.first_plan_week) % p.cycle_weeks == 0:
            if p.rehearsal and not st["in_rehearsal"] and self._situation(ctx, st):
                from scsim.agents.rehearsal import DEFAULT_CANDIDATES, candidate_params, rehearse
                best, scores = rehearse(self, ctx, st, self._install)
                st["rehearsals"] += 1
                if best != "as_planned":
                    st["rehearsal_switches"] += 1
                bus: MessageBus = st["bus"]
                bus.week, bus.round = t, 0
                bus.send(st["orch"].names["orch"], st["orch"].names["orch"], Performative.INFORM,
                         "rehearsal", {"scores": {k: round(v, 2) for k, v in scores.items()},
                                       "committed": best})
                self.decide(ctx, rationale="plan_rehearsed", node_kind="agent",
                            node=st["orch"].names["orch"],
                            inputs={"horizon_weeks": p.rehearsal_horizon_weeks,
                                    "scores": {k: round(v, 2) for k, v in scores.items()}},
                            decision={"committed": best})
                st["p_eff"] = candidate_params(p, DEFAULT_CANDIDATES[best])
                self._install(st, st["p_eff"])
            elif p.rehearsal and not st["in_rehearsal"]:
                st["p_eff"] = p
                self._install(st, p)
            plan = st["orch"].plan(ctx)
            st["plans"].append(plan)
            st["series"]["plans"][t] += 1
            self.decide(ctx, rationale="plan_formed", node_kind="agent",
                        node=st["orch"].names["orch"],
                        inputs={"effective_from": plan.effective_from,
                                "effective_to": plan.effective_to},
                        decision={"sourcing": len(plan.sourcing),
                                  "expedite_ship": len(plan.expedite_ship_mats),
                                  "expedite_transit": len(plan.expedite_transit_mats)})
        self._flush(ctx, st)

    # -- PH-40: L6 ---------------------------------------------------------
    def _kit_allocation(self, ctx: SimContext, st: dict) -> None:
        if st["has_p9"]:
            return
        plan = self._plan_in_force(st, ctx.week)
        if plan is None or plan.priority_order is None:
            return
        m = ctx.model
        base, _ = greedy_feasible(m, ctx.production_plan, ctx.on_hand)
        prio, _ = greedy_feasible(m, ctx.production_plan, ctx.on_hand, order=plan.priority_order)
        if np.allclose(base, prio):
            return
        ctx.write_production_plan(prio)
        self.decide(ctx, rationale="kit_priority_applied", node_kind="plant", node="plant",
                    inputs={"revenue_fixed_order": float(m.unit_price @ base)},
                    decision={"revenue_by_margin": float(m.unit_price @ prio)})

    # -- PH-80: L1–L4 ------------------------------------------------------
    def _execute_orders(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self._p(st)
        st["expedite_links"] = []
        plan = self._plan_in_force(st, ctx.week)
        if plan is None:
            return
        m = ctx.model
        t = ctx.week
        bus: MessageBus = st["bus"]
        bus.week, bus.round = t, 0
        suppliers: list[SupplierAgent] = st["suppliers"]
        orders = ctx.purchase_orders.copy()
        by_sup: dict[int, list[int]] = {}
        for i, d in enumerate(plan.sourcing):
            by_sup.setdefault(int(m.link_sup[d.link]), []).append(i)
        visible = ctx.visible_disrupted_links()
        for s, idxs in by_sup.items():
            links = m.links_of_sup[s]
            cap = suppliers[s].effective_capacity(ctx)
            spare = (float("inf") if np.isinf(cap)
                     else max(0.0, cap - float(ctx.queue[links].sum()) - float(orders[links].sum())))
            comp = [(c.name, c.demand(ctx, suppliers), c.max_premium_pct)
                    for c in st["competitors"] if c.supplier == s]
            comp = [c for c in comp if c[1] > 0]
            # Act 1 reservations (L11): capacity held for the firm is called
            # first, before any rival bids, within the supplier's true capacity.
            reserved_got: dict[int, float] = {}
            prep_plan = st.get("prep_plan")
            if prep_plan is not None and prep_plan.reserved:
                for i in idxs:
                    d = plan.sourcing[i]
                    r = prep_plan.reserved.get(int(d.link), 0.0)
                    if r <= 0 or d.kind != "alt":
                        continue
                    take = min(d.units_per_week, r, spare if np.isfinite(spare) else r)
                    if take <= 1e-9:
                        continue
                    reserved_got[i] = take
                    if np.isfinite(spare):
                        spare -= take
                    st["series_v2"]["reserved_used"][t] += take
                    self.decide(ctx, rationale="reserved_capacity_used", node_kind="material",
                                node=m.mat_ids[d.mat], inputs={"supplier": m.sup_ids[s], "reserved": r},
                                decision={"called": take})
            alloc = run_auction(spare, [(i, plan.sourcing[i].units_per_week - reserved_got.get(i, 0.0),
                                         plan.sourcing[i].bid_pct) for i in idxs], comp)
            for i, got in reserved_got.items():
                alloc[i] = alloc.get(i, 0.0) + got
            for i in idxs:
                d = plan.sourcing[i]
                got = float(alloc[i])
                short = max(0.0, d.units_per_week - got)
                name = suppliers[s].name
                if got > 0:
                    bus.send(name, "execution", Performative.CONFIRM, "order",
                             {"material": m.mat_ids[d.mat], "units": round(got, 3), "kind": d.kind})
                if short > 1e-9:
                    bus.send(name, "execution", Performative.REFUSE, "order",
                             {"material": m.mat_ids[d.mat], "units": round(short, 3), "kind": d.kind})
                orders[d.link] += got
                unit_bid = m.mat_cost[d.mat] * d.bid_pct / 100.0
                if d.kind == "alt":
                    st["series"]["alt_confirmed"][t] += got
                    st["series"]["alt_refused"][t] += short
                    prem = max(0.0, float(m.link_cost[d.link] - m.link_cost[d.primary_link])) + unit_bid
                    if got > 0:
                        ctx.cost.add("backup_premium", got * prem)
                        self.decide(ctx, rationale="alt_confirmed", node_kind="material",
                                    node=m.mat_ids[d.mat],
                                    inputs={"supplier": m.sup_ids[s], "requested": d.units_per_week,
                                            "bid_pct": d.bid_pct},
                                    decision={"confirmed": got, "premium_per_unit": prem})
                    if short > 1e-9:
                        self.decide(ctx, rationale="alt_refused", node_kind="material",
                                    node=m.mat_ids[d.mat],
                                    inputs={"supplier": m.sup_ids[s], "requested": d.units_per_week},
                                    decision={"refused": short})
                    if (got > 0 and d.mat in plan.cancel_primary_mats and visible[d.primary_link]):
                        k0 = d.primary_link
                        from_orders = min(orders[k0], got)
                        orders[k0] -= from_orders
                        from_queue = min(float(ctx.queue[k0]), got - from_orders)
                        ctx.queue[k0] -= from_queue
                        withdrawn = from_orders + from_queue
                        if withdrawn > 0:
                            st["series"]["withdrawn"][t] += withdrawn
                            self.decide(ctx, rationale="stuck_orders_withdrawn",
                                        node_kind="material", node=m.mat_ids[d.mat],
                                        inputs={"primary": m.sup_ids[int(m.link_sup[k0])]},
                                        decision={"withdrawn": withdrawn})
                else:  # buffer
                    st["series"]["buffer_confirmed"][t] += got
                    if got > 0:
                        hold = m.mat_holding_weekly[d.mat] * got * (d.horizon_weeks + m.link_lt[d.link])
                        ctx.cost.add("ss_holding", float(hold))
                        if unit_bid > 0:
                            ctx.cost.add("backup_premium", got * unit_bid)
                    self.decide(ctx, rationale="buffer_confirmed" if got > 0 else "buffer_refused",
                                node_kind="material", node=m.mat_ids[d.mat],
                                inputs={"supplier": m.sup_ids[s], "requested": d.units_per_week},
                                decision={"confirmed": got})
        ctx.write_purchase_orders(orders)
        # L4: expedite what ships this week on long-lead links of flagged materials.
        if p.expediting:
            elt = p.expedite_lead_time_weeks
            for mat in sorted(plan.expedite_ship_mats):
                for k in m.links_of_mat[mat]:
                    k = int(k)
                    if m.link_lt[k] <= elt or ctx.lt_block_end[int(m.link_sup[k])] > t:
                        continue
                    if ctx.queue[k] + ctx.purchase_orders[k] <= 0:
                        continue
                    ctx.write_po_lt_override(k, elt)
                    st["expedite_links"].append(k)
        self._flush(ctx, st)

    # -- PH-90: L4 premium, L5 -----------------------------------------------
    def _phase90(self, ctx: SimContext, st: dict) -> None:
        # Three PH-90 hooks share this entry and the engine calls them every week
        # in priority order (15, 25, 45): the call's position within the week
        # tells them apart, in debug and production runs alike.
        if st.get("_ph90_week") != ctx.week:
            st["_ph90_week"], st["_ph90_stage"] = ctx.week, 0
        prio = (15, 25, 45)[st["_ph90_stage"]]
        st["_ph90_stage"] += 1
        if prio == 15:
            links = st["expedite_links"]
            st["queue_before"] = ctx.queue[links].copy() if links else None
        elif prio == 25:
            self._charge_expedited_shipments(ctx, st)
        else:
            self._expedite_in_transit(ctx, st)
            self._charge_overtime(ctx, st)
            self._record_key_service(ctx, st)

    def _charge_overtime(self, ctx: SimContext, st: dict) -> None:
        granted = st.get("overtime_granted")
        if granted is None or not granted.any():
            return
        p: CoordinatedPlanningParams = self._p(st)
        m = ctx.model
        ot = np.maximum(0.0, ctx.production_started - m.capacity * ctx.plant_cap_factor) * granted
        units = float(ot.sum())
        if units > 0:
            ctx.cost.add("overtime", float((ot * m.unit_price).sum()) * p.overtime_premium_pct / 100.0)
            st["series_v2"]["overtime"][ctx.week] += units
        st["overtime_granted"] = None

    def _record_key_service(self, ctx: SimContext, st: dict) -> None:
        key = st["belief"].key_rows
        if not key.any() or ctx.served_new_rows is None:
            return
        m = ctx.model
        price = m.unit_price[m.row_prod[key]]
        st["key_service"][0, ctx.week] += float((ctx.served_new_rows[key] * price).sum())
        st["key_service"][1, ctx.week] += float((np.maximum(ctx.demand_rows[key], 0.0) * price).sum())

    def _charge_expedited_shipments(self, ctx: SimContext, st: dict) -> None:
        links = st["expedite_links"]
        if not links or st["queue_before"] is None:
            return
        p: CoordinatedPlanningParams = self._p(st)
        m = ctx.model
        shipped = np.maximum(st["queue_before"] - ctx.queue[links], 0.0)
        for k, q in zip(links, shipped):
            if q <= 0:
                continue
            mat = int(m.link_mat[k])
            ctx.cost.add("expediting", float(q * m.mat_cost[mat] * p.expedite_premium_pct / 100.0))
            st["series"]["expedited"][ctx.week] += float(q)
            self.decide(ctx, rationale="expedited_shipment", node_kind="material",
                        node=m.mat_ids[mat],
                        inputs={"supplier": m.sup_ids[int(m.link_sup[k])],
                                "lead_time_weeks": int(m.link_lt[k])},
                        decision={"units": float(q), "expedited_lead_time_weeks": p.expedite_lead_time_weeks})

    def _expedite_in_transit(self, ctx: SimContext, st: dict) -> None:
        p: CoordinatedPlanningParams = self._p(st)
        if not p.expediting or st["has_pt2"]:
            return
        plan = self._plan_in_force(st, ctx.week)
        if plan is None or not plan.expedite_transit_mats:
            return
        m = ctx.model
        t = ctx.week
        W = m.ring_width
        rate = np.asarray(m.bom.T @ np.maximum(ctx.forecast, 0.0)).ravel()
        backlog_mat = np.asarray(m.bom.T @ ctx.backlog).ravel()
        landing = ctx.pipeline_arrivals_between(t + 1, t + 2)
        for mat in sorted(plan.expedite_transit_mats):
            gap = float(rate[mat] + backlog_mat[mat] - ctx.on_hand[mat] - landing[mat])
            if gap <= 1e-9:
                continue
            pulled = 0.0
            for w in range(t + 2, t + W - 1):
                if gap - pulled <= 1e-9:
                    break
                slot = w % W
                for k in m.links_of_mat[mat]:
                    have = ctx.pipeline[int(k), slot]
                    if have <= 0:
                        continue
                    take = min(have, gap - pulled)
                    ctx.move_pipeline(int(k), w, t + 1, take)
                    pulled += take
                    if gap - pulled <= 1e-9:
                        break
            if pulled > 0:
                ctx.cost.add("expediting", pulled * m.mat_cost[mat] * p.expedite_premium_pct / 100.0)
                st["series"]["expedited"][t] += pulled
                self.decide(ctx, rationale="expedited_in_transit", node_kind="material",
                            node=m.mat_ids[mat], inputs={"gap": gap}, decision={"units": pulled})

    # ------------------------------------------------------------------ KPIs

    def kpi_contribution(self, ctx: SimContext, t_w: int, window_end: int) -> dict[str, float]:
        st = ctx.policy_state.get(self.id)
        if st is None:
            return {}
        s = st["series"]
        w = slice(t_w, window_end)
        orch: OrchestratorAgent = st["orch"]
        errs = orch.risk.abs_errors
        out = {f"cp_{k}": float(v[w].sum()) for k, v in s.items()}
        out["cp_eta_abs_error_weeks"] = float(np.mean(errs)) if errs else float("nan")
        out["cp_alerts_raised"] = float(orch.risk.alerts_raised)
        out["cp_actions_rejected"] = float(orch.rejected_total)
        out["cp_kit_repairs"] = float(orch.kit_blocked_total)
        out["cp_signals_shifted"] = float(st.get("signals_shifted", 0))
        p: CoordinatedPlanningParams = self.params
        ks = st["key_service"][:, w].sum(axis=1)
        if p.key_customers and ks[1] > 0:
            out["cp_key_fill_rate"] = float(ks[0] / ks[1])
        if (p.managers or p.overtime or p.pushout or p.pullin or p.early_confirmation
                or p.rehearsal or (p.prep_ranking != "none" and p.prep_budget > 0)):
            for k, v in st["series_v2"].items():
                out[f"cp_{k}"] = float(v[w].sum())
            plan = st.get("prep_plan")
            out["cp_prep_spend_estimate"] = float(plan.spend_estimate) if plan is not None else 0.0
            out["cp_prep_actions"] = float(len(plan.actions)) if plan is not None else 0.0
            out["cp_rehearsals"] = float(st["rehearsals"])
            out["cp_rehearsal_switches"] = float(st["rehearsal_switches"])
        return out
