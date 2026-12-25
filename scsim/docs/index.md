# SCSIM, the simulation engine of SuReSuite

SCSIM simulates a supply chain week by week: suppliers deliver materials to one plant, the
plant builds products, and customers buy them. You add a disruption and the strategies that
answer it. The engine tells you how much of the demand is still served, how long recovery
takes, and what the answer costs.

These pages are for people who write Python or want to check the method. To use the
application, read its manual at `/docs`.

The method comes from the paper *"Synergistic Effects of Combining Resilience Strategies in
Supply Chains"* (Nguyen & Ivanov). The engine has grown since. In the tables, ✅ means
implemented and 🧩 means planned.

## Quickstart

One plant builds a widget from resin. Its main supplier fails, and a second supplier and
express transport help out. Install the engine with `pip install -e ./scsim` from the root of
the repository, then run:

```python
from scsim import (
    BomLine, DisruptionEvent, Material, Network, Product,
    Scenario, SimulationSettings, Supplier, SupplierLink,
)
from scsim.core.engine import run_scenario

network = Network(
    suppliers=[Supplier(id="acme"), Supplier(id="backup_co")],
    materials=[Material(id="resin", cost=2.0)],
    products=[Product(id="widget", unit_price=20.0, demand_mode=100.0,
                      production_capacity=200.0)],
    bom=[BomLine(product_id="widget", material_id="resin", rate=1.0)],
    supplier_links=[
        SupplierLink(supplier_id="acme", material_id="resin",
                     cost=2.0, lead_time_weeks=2),
        SupplierLink(supplier_id="backup_co", material_id="resin",
                     cost=2.6, lead_time_weeks=3),
    ],
)

scenario = Scenario(
    name="acme outage",
    network=network,
    settings=SimulationSettings(project_seed=42),
    events=[DisruptionEvent(target_id="acme")],   # start and duration are drawn
    policies={"backup_supplier": {}, "expedited_shipments": {}},
)

result = run_scenario(scenario)
for name in ("fill_rate", "cost_of_resilience"):
    kpi = result.aggregates[name]
    print(name, round(kpi["mean"], 4), "±", round(kpi["ci_halfwidth"], 4), "n =", kpi["n"])
```

It prints:

```text
fill_rate 0.995 ± 0.0005 n = 540
cost_of_resilience 976.1158 ± 67.5718 n = 540
```

So 99.5% of the demand is served although the main supplier stops for 5 to 10 weeks, and the
outage costs €976 on average over the 52 weeks that count.

The 540 replications are 30 demand worlds times 18 drawn disruptions, the default. They take
about 20 seconds. For a first try, set `model_seeds=10, disruption_event_seeds=6` in
`SimulationSettings`: 60 replications, about 3 seconds. Read
[Intervals](statistics.md#intervals) before you quote the ± of a run with drawn disruptions.

## Which function to call

| Function | Question it answers | Page |
|---|---|---|
| `scsim.core.engine.run_scenario` | What happens in this one scenario? | this page |
| `scsim.core.engine.run_portfolio_study` | What does each strategy bring, compared with doing nothing? | [Synergy](synergy.md) |
| `scsim.synergy.decompose` | Do two strategies help each other, or do they overlap? | [Synergy](synergy.md) |
| `scsim.stress.run_st1`, `run_st2` | Which supplier hurts most, when it stops or when it delivers less? | [Stress tests](stress-tests.md) |
| `scsim.stress.run_nexus_battery` | Which single supplier or material costs the most sales? | [Stress tests](stress-tests.md#the-nexus-test) |

## How SuReSuite uses the engine

```text
Application, API or Python library
     │   a run = one frozen version of the data + one of the policies + a scenario
     ▼
sim-worker on the server, or the browser, or your computer
     │   scsim.io.from_project_data turns them into a Scenario
     ▼
run_scenario
```

`from_project_data` also returns `warnings`: every value it had to replace, with the reason.
The application shows them as the engine mapping report. The older
`scsim.io.legacy_graph.from_legacy_graph` belongs to the retired engine path; do not build on it.

The description of every policy field has one source, the Pydantic models of the engine.
`scsim.io.registry_export` writes it as JSON. `scripts/gen_frontend_registry.py` copies that
JSON to the application, and `scripts/gen_docs.py` makes the
[reference pages](reference/policies.md) from it. The tests fail when a copy is out of date.

## The other pages

* [Architecture](architecture.md): what happens in one simulated week.
* [Statistics](statistics.md): random numbers, warm-up and intervals.
* [KPIs](kpis.md): how each measure is calculated.
* [Stress tests](stress-tests.md) and [Synergy](synergy.md): many scenarios at once.
* [Extending](extending.md): how to add a policy, and which checks it must pass.
* [Performance](performance.md): how long a run takes.
* [Roadmap](roadmap.md) and [change record](changelog.md): what is planned, and what each
  version changed.
* Reference, generated from the code: [policies](reference/policies.md) ·
  [variables](reference/variables.md) · [weekly steps](reference/pipeline.md) ·
  [KPIs](reference/kpis.md).
