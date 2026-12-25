# Stress tests

A stress test runs one scenario many times and changes only the disruption: another supplier,
another length, another size. The result is a ranking of what would hurt most. The strategies of
the scenario stay switched on, so the test shows the weak points that are left.

The application has no button for these tests. An operator can run the nexus test for a project;
everything else is for Python.

## The tests

| Test | What it does | Function |
|---|---|---|
| ST-1, outage | Each supplier delivers nothing for 5, 8 or 10 weeks | `scsim.stress.run_st1` |
| ST-2, capacity cut | Each supplier ships only 75, 50, 25 or 0% of its capacity for 4 or 8 weeks | `scsim.stress.run_st2` |
| Nexus | Each supplier and each purchased material stops alone for 2 to 9 weeks | `scsim.stress.run_nexus_battery` |
| ST-3 to ST-7 | Material shortage, lane shock, demand surge, two shocks at once, attack on the most critical nodes | planned |

In ST-1 and ST-2 you can pass your own `suppliers` and `durations`, in ST-2 also
`capacity_factors`. The start is drawn from the first three weeks that count.

Some planned tests can already be built by hand: a scenario may stop a single material
(`node:material`), disrupt the plant, combine up to five events, or raise the demand
(`Scenario.demand_shocks`).

## Run one

Take `scenario` from the [Quickstart](index.md#quickstart), give both suppliers a weekly limit,
and use the fast mode for a first ranking:

```python
from scsim.entities.enums import RunMode
from scsim.stress import run_st1, run_st2

for supplier in scenario.network.suppliers:
    supplier.capacity_per_week = 150.0
scenario = scenario.model_copy(update={"settings": SimulationSettings(
    project_seed=42, run_mode=RunMode.FAST_SCAN,
    model_seeds=10, disruption_event_seeds=6)})

for test in (run_st1, run_st2):
    report = test(scenario)
    for row in report.vulnerability_ranking():
        print(report.test, row["supplier_id"], round(row["worst_ri"], 1), row["duration_weeks"])
```

```text
ST-1 acme 81.8 8
ST-1 backup_co 92.2 5
ST-2 acme 73.6 8
ST-2 backup_co 92.2 4
```

Each line shows the supplier, its lowest [Resilience Index](kpis.md#resilience-index), and the
length of the outage that caused it. The first supplier is the most vulnerable. ST-1 takes
about 13 seconds here, ST-2 about 42.

## Late is not the same as less

Compare the 8 weeks without `acme` in the two tests:

| 8 weeks without `acme` | Fill rate | Lost sales |
|---|---|---|
| ST-1: deliveries are late | 98.8% | €1,227 |
| ST-2: nothing is shipped (0% capacity) | 87.6% | €12,927 |

In ST-1 the goods exist and are only late, so express transport can fetch them. In ST-2 they
were never shipped, and only another supplier helps. A strategy that looks good in one test can
fail in the other. Run both before you decide.

## What a report contains

* `scorecard()` gives one row per cell. A *cell* is one supplier with one length and size. The
  row holds the measures with their interval, the Resilience Index and its four parts, and
  `rho_s`, the share of the supplier's materials that another supplier can also deliver.
* `vulnerability_ranking()` gives one row per supplier, for its worst cell.
* `skipped` lists cells that could not run, with the reason. ST-2 skips every supplier without
  `capacity_per_week`, because a cut needs a limit to cut. In the unchanged Quickstart it skips
  all 16 cells.

All cells share the demand worlds, one run without a disruption, and the state after the
warm-up. So the cells can be compared directly.

## Before you trust a ranking

* **Look at `wide_ci_badge`.** It is set in the fast mode and below 10 model seeds. Use such a
  ranking to choose what to look at, and repeat the top places with `run_mode="full"`.
* **Look at `n` of `ttr_weeks`.** Time to recover and to survive may be missing in some
  replications, or in all ([KPIs](kpis.md#recovery)).
* **The intervals are too narrow**, because the start is drawn
  ([Statistics](statistics.md#intervals)).

## The nexus test

The nexus test answers one question: which supplier or material costs the most sales if it
stops? It is stricter than ST-1. Every target stops completely, alone, from the same fixed week,
and is compared with the same run without the outage.

```python
from scsim.stress import run_nexus_battery

battery = run_nexus_battery(scenario)
for row in battery.rows:
    print(row.rank, row.target.kind, row.target.id, round(row.average_eur, 2))
```

With the unchanged Quickstart scenario and `model_seeds=5`:

```text
1 material resin 440.3
2 supplier acme 428.93
3 supplier backup_co 1.41
```

* The outage starts in week 26, or in the week after the first week that counts, if that is
  later. It lasts 2, 3, … 9 weeks. The number is the extra lost sales in euros, averaged over
  the eight lengths.
* `by_duration`, `units_by_duration`, `backlog_by_duration` and `fill_rate_drop_by_duration`
  hold the details for each length.
* A row with 0 says why in `zero_reason`: `absorbed` (nobody noticed) or `backordered`
  (customers waited, nothing was lost).
* The test refuses to run if a 9-week outage does not fit into the weeks that count. Use a
  longer horizon, or pass `spec=nexus_variant(…)` with other weeks.
