# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""Multi-agent coordinated planning — the agents behind policy P-X.2.

Design: docs/design/multi-agent-coordination.md. The agents run INSIDE the
weekly phase pipeline, hosted by one policy plugin
(``scsim.policies.coordination.p_x2_coordinated_planning``); they act only
through the write contracts that plugin declares, so the engine's load-time
validation covers them like any other policy.
"""
from scsim.agents.messages import Message, MessageBus, Performative  # noqa: F401
from scsim.agents.plan import SourcingDirective, WeeklyPlan  # noqa: F401
