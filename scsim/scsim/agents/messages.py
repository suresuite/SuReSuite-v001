# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Agent messages — the conversation a coordinated week consists of.

Design: docs/design/multi-agent-coordination.md §4 (protocols).

A message is a typed speech act (a FIPA-style performative) between two named
agents, about one subject, carrying JSON-plain content. The bus keeps every
message of a planning cycle in emission order. It is a RECORD, not a channel
with semantics of its own: agents call each other's methods and the bus writes
down what was said, so the log is exactly what decided the plan and cannot
drift from it.

The log is published through the engine's decision-trace channel (policy
facet 11, ``scsim/core/decisions.py``): one record per message, rationale
``msg_<performative>``. That channel is ON only for single-replication
inspection runs, so an ordinary Monte Carlo run pays nothing for it — the bus
still counts messages for the policy's KPIs.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional


class Performative(str, Enum):
    """The closed set of speech acts the roster uses (§4.1)."""

    INFORM = "inform"        # a fact the sender holds (state, a report, an assessment)
    REQUEST = "request"      # ask the receiver to act or to compute something
    CFP = "cfp"              # Contract Net: call for proposals (spare capacity)
    PROPOSE = "propose"      # a proposal: a bid, a plan fragment, an action
    ACCEPT = "accept"        # accept a proposal (an award, an approval)
    REJECT = "reject"        # reject a proposal, with the reason
    CONFIRM = "confirm"      # a supplier confirms an order at execution time
    REFUSE = "refuse"        # a supplier refuses (part of) an order


#: Rationale code per performative — the decision-trace vocabulary messages use.
MESSAGE_RATIONALES: dict[str, str] = {
    f"msg_{p.value}": f"Agent message: {p.value}." for p in Performative
}


@dataclass
class Message:
    week: int
    round: int
    sender: str
    receiver: str
    performative: Performative
    subject: str                       # e.g. "spare_capacity", "eta", "approval"
    content: dict[str, Any] = field(default_factory=dict)

    def as_record(self) -> dict[str, Any]:
        return {
            "week": self.week, "round": self.round, "sender": self.sender,
            "receiver": self.receiver, "performative": self.performative.value,
            "subject": self.subject, "content": dict(self.content),
        }


class MessageBus:
    """Per-replication message log with per-performative counters."""

    def __init__(self, keep: bool, max_messages: int = 20_000):
        self.keep = keep
        self.max_messages = max_messages
        self.messages: list[Message] = []
        self.counts: dict[str, int] = {p.value: 0 for p in Performative}
        self.dropped = 0
        self.week = 0
        self.round = 0

    def send(
        self,
        sender: str,
        receiver: str,
        performative: Performative,
        subject: str,
        content: Optional[dict[str, Any]] = None,
    ) -> Message:
        msg = Message(self.week, self.round, sender, receiver, performative,
                      subject, dict(content or {}))
        self.counts[performative.value] += 1
        if self.keep:
            if len(self.messages) < self.max_messages:
                self.messages.append(msg)
            else:
                self.dropped += 1
        return msg

    def total(self) -> int:
        return sum(self.counts.values())

    def drain(self) -> list[Message]:
        """Messages recorded since the last drain (for the decision trace)."""
        out, self.messages = self.messages, []
        return out
