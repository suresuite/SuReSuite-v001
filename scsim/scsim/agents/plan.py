# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""The weekly plan — what a planning cycle hands to execution.

Design: docs/design/multi-agent-coordination.md §5 (levers).

A plan is formed in week ``formed`` from what the firm knew THEN, and is in
force for weeks ``[effective_from, effective_to)``. Execution never re-plans:
it applies the plan's directives against the world as it is in the execution
week, and the world (the supplier agents) decides how much of each directive
is confirmed. That separation is what makes cadence measurable — a monthly
plan executes stale quantities, a weekly plan fresh ones, through the same
code.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

import numpy as np


@dataclass
class SourcingDirective:
    """Order ``units_per_week`` of material ``mat`` on link ``link`` while the
    plan is in force. ``kind`` is ``alt`` (an alternative source replacing a
    disrupted primary) or ``buffer`` (a pre-emptive order on a still-shipping
    source, raised by a risk alert). ``bid_pct`` is the premium over list price,
    in percent of the material's cost, the buyer offers when capacity is
    contended (0 = list price, served after standing customers)."""

    kind: str
    mat: int
    link: int
    primary_link: int
    units_per_week: float
    bid_pct: float = 0.0
    horizon_weeks: float = 0.0    # remaining-disruption estimate the quantity was sized on
    reason: str = ""


@dataclass
class WeeklyPlan:
    formed: int
    effective_from: int
    effective_to: int
    sourcing: list[SourcingDirective] = field(default_factory=list)
    expedite_ship_mats: set[int] = field(default_factory=set)
    expedite_transit_mats: set[int] = field(default_factory=set)
    priority_order: Optional[np.ndarray] = None   # product indices, highest priority first
    cancel_primary_mats: set[int] = field(default_factory=set)

    def in_force(self, week: int) -> bool:
        return self.effective_from <= week < self.effective_to
