# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Generalized disruption event model — Part III §3.7.

Event = (target, effect, magnitude, start, duration).

Semantics (engine-binding, see docs/architecture.md#disruption-semantics):

* ``lead_time_extension`` (✅ Eqs. 11–12): the target ships nothing during the
  window. In-transit quantities scheduled to arrive inside [t*, t*+Δt) are
  deferred to the first week after the window; orders placed during the
  window are quoted arrival = max(t + T_s, t_end). Units are delayed, never
  destroyed (conservation invariant).
* ``node:material`` targets (PLAN.md §27 WP 17.1, §4 D311) apply the same
  lead-time-extension semantics to every supply link of ONE material and to
  nothing else: the material's suppliers keep shipping their other materials.
* ``capacity_reduction``: the target's weekly outbound flow is throttled to
  φ × capacity. Overflow follows ``overflow_rule``: ``queue`` (supplier
  backlog, shipped FIFO when capacity allows) or ``reject`` (logged as
  lost_inbound_units). Requires a finite supplier capacity.

Same-target events compose by per-week max severity (min capacity factor,
max deferral). Stochastic fields (start=None, duration ranges) are drawn
per replication from the hazard streams.
"""
from __future__ import annotations

from typing import Optional, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator

from scsim.entities.enums import EffectType, OverflowRule, RampProfile, TargetType


def _meta(unit: str, scope: str = "event", notes: str = "") -> dict:
    return {"unit": unit, "scope": scope, "notes": notes}


class DurationRange(BaseModel):
    """Uniform integer draw U{min..max} from the hazard_duration stream."""

    min: int = Field(..., ge=1, le=52)
    max: int = Field(..., ge=1, le=52)

    @model_validator(mode="after")
    def _check(self) -> "DurationRange":
        if self.max < self.min:
            raise ValueError("duration range max < min")
        return self


class DisruptionEvent(BaseModel):
    model_config = ConfigDict(validate_assignment=True)

    target_type: TargetType = Field(
        TargetType.NODE_SUPPLIER,
        json_schema_extra=_meta(
            "enum", notes="node:supplier ✅; node:plant ✅; node:material ✅ (LT extension only); edge:lane 🧩."),
    )
    target_id: str = Field(..., min_length=1, json_schema_extra=_meta("id"))
    effect_type: EffectType = Field(
        EffectType.LEAD_TIME_EXTENSION,
        json_schema_extra=_meta("enum", notes="LT extension ✅ (Eqs. 11–12) vs capacity throttle."),
    )
    capacity_factor: float = Field(
        0.0, ge=0.0, lt=1.0,
        json_schema_extra=_meta("-", notes="φ — 0 = full outage. capacity_reduction only."),
    )
    overflow_rule: OverflowRule = Field(
        OverflowRule.QUEUE,
        json_schema_extra=_meta("enum", notes="reject logs lost_inbound_units."),
    )
    onset_profile: RampProfile = Field(
        RampProfile.STEP,
        json_schema_extra=_meta("enum", notes="ramp_linear applies to capacity_reduction only."),
    )
    recovery_profile: RampProfile = Field(
        RampProfile.STEP,
        json_schema_extra=_meta("enum", notes="ramp_linear applies to capacity_reduction only."),
    )
    ramp_weeks: int = Field(
        0, ge=0, le=8, json_schema_extra=_meta("weeks"),
    )
    start: Optional[int] = Field(
        None, ge=1,
        json_schema_extra=_meta(
            "week",
            notes="t*. None → auto: U{t_w .. t_w+2} (steady state) from the hazard_start stream.",
        ),
    )
    duration: Union[int, DurationRange] = Field(
        default_factory=lambda: DurationRange(min=5, max=10),
        json_schema_extra=_meta(
            "weeks",
            notes="Δt. int = fixed; range = U{min..max} from the hazard_duration stream.",
        ),
    )

    @model_validator(mode="after")
    def _check(self) -> "DisruptionEvent":
        if isinstance(self.duration, int) and not (1 <= self.duration <= 52):
            raise ValueError("duration must be in [1, 52] weeks")
        if (self.target_type == TargetType.NODE_MATERIAL
                and self.effect_type != EffectType.LEAD_TIME_EXTENSION):
            # A supplier's capacity is shared by all its links; a cut scoped to one
            # material would need a per-link capacity split the model does not have.
            raise ValueError(
                "node:material supports lead_time_extension only (a full outage of the "
                "material's supply); capacity_reduction is per supplier"
            )
        if self.effect_type == EffectType.LEAD_TIME_EXTENSION:
            if self.onset_profile != RampProfile.STEP or self.recovery_profile != RampProfile.STEP:
                raise ValueError(
                    "ramp profiles apply to capacity_reduction only; "
                    "lead_time_extension is a step effect (Eqs. 11–12)"
                )
        if self.ramp_weeks > 0 and (
            self.onset_profile == RampProfile.STEP and self.recovery_profile == RampProfile.STEP
        ):
            raise ValueError("ramp_weeks > 0 requires a ramp_linear onset or recovery profile")
        return self

    @property
    def is_stochastic(self) -> bool:
        return self.start is None or isinstance(self.duration, DurationRange)


class DemandShock(BaseModel):
    """A change in what customers order — design multi-agent-coordination.md §11.3.

    The world's demand schedule is drawn first, exactly as without shocks; then
    each shock multiplies its target's ordered quantity by ``factor`` over
    ``[start_week, start_week + duration_weeks)``. No random number moves, so
    every arm of an experiment meets the same shock (common random numbers),
    and a scenario with no shock draws a byte-identical schedule.

    The target is a product (every customer's row of it) or, with
    ``customer_id``, one customer's row. The firm learns of a shock only through
    the orders it receives — unless a policy gives it an earlier view (P-C.6
    forward visibility, P-X.2 early confirmation or a demand signal).
    """

    model_config = ConfigDict(extra="forbid")

    product_id: str = Field(..., min_length=1, json_schema_extra=_meta("id"))
    customer_id: Optional[str] = Field(
        None, min_length=1,
        json_schema_extra=_meta("id", notes="None → every customer row of the product."),
    )
    start_week: int = Field(..., ge=0, json_schema_extra=_meta("week", notes="Absolute week."))
    duration_weeks: int = Field(..., ge=1, le=104, json_schema_extra=_meta("weeks"))
    factor: float = Field(
        ..., ge=0.0, le=5.0,
        json_schema_extra=_meta("-", notes="1.4 = a 40 % surge; 0.5 = demand halves; 0 = orders stop."),
    )
