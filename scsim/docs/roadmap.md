# Roadmap

What the engine can do today, and what is planned. This page describes engine **0.8.3**; the
[change record](changelog.md) says what each version changed. ✅ shipped · 🔜 partly shipped ·
🧩 planned.

## Milestones

| M | Content | State |
|---|---|---|
| M1 | Model of the network, policy registry, weekly phases | ✅ |
| M2 | Make-to-order simulation, supplier outages, warm-up detection | ✅ |
| M3 | The strategies of the paper: P-P.1, P-C.1, P-S.1, P-P.3, P-P.5, P-P.9, P-T.2 | ✅ |
| M4 | Outage test ST-1 with the Resilience Index, fast mode | ✅ in the engine; no screen in the application |
| M5 | Portfolio studies and synergy | ✅ in the engine; no screen in the application |
| M6 | Generated reference pages, checked in CI | ✅ |
| M7 | Make-to-stock and P-P.4, multi-sourcing P-S.2, early warning P-S.4, customer allocation P-C.2, capacity cuts and ST-2, disruptions of the plant and of one material, demand shocks | 🔜 the stress tests ST-3 to ST-7 and transport modes (P-T.1, P-T.3) are missing |
| M8 | The remaining planned policies, the recovery playbook P-X.1 | 🧩 their settings are in the catalog |
| M9 | Planning from demand: demand per customer and product, planned production, MRP | ✅ since 0.6.0; planning over several production stages is not started |

## Added since 0.6.0

* **0.6.1:** a stock level you type is exactly the level the run uses.
* **0.7.0:** lead times can follow a normal, triangular or uniform distribution
  ([ADR 0003](adr/0003-lead-time-shapes-and-production-lead-time.md)).
* **0.8.0:** products can take time to make (production lead time).
* **0.8.1:** a single material can be disrupted, and the
  [nexus test](stress-tests.md#the-nexus-test) uses it.
* **0.8.2:** the recovery playbook of a scenario runs exactly as it reads.
* **0.8.3:** safety stock for a chosen period, decision records, the coordinating agents
  (P-X.2), and demand shocks.

## Planned policies

Eleven of the 24 policies in the [catalog](reference/policies.md) are planned: P-C.3, P-P.2,
P-P.6, P-P.7, P-P.8, P-P.10, P-S.3, P-T.1, P-T.3, P-T.4 and P-X.1. A scenario that switches one
on stops with a clear error.

## Known limits

* One plant. Several production stages, warehouses and calendars are not modelled.
* A transport lane has a lead time, but no capacity and no modes of its own.
* Stress tests run in one process. The seeds and the saved warm-up states allow splitting them.
* Intervals are too narrow when disruptions are drawn at random
  ([Statistics](statistics.md#intervals)).
