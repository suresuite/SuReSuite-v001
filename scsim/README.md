# scsim, the simulation engine of SuReSuite

`scsim` simulates a supply chain with suppliers, one plant and customers, week by week. It adds
disruptions and the strategies that answer them, and measures service, recovery and cost. It is
a Python package without any connection to the application. The method comes from Nguyen &
Ivanov, *"Synergistic Effects of Combining Resilience Strategies in Supply Chains."*

**Start with [`docs/index.md`](docs/index.md)**: an example you can run, and links to all pages.

## Install and test

Python 3.11 or later. Run these in this folder:

```bash
pip install -e ".[io,dev]"
```

```bash
python -m pytest tests -q
```

The tests take two to three minutes. `-m "not slow"` leaves out the speed test. `[io]` adds
`pyarrow`, so that traces are written as Parquet instead of CSV.

To read the documentation as a website:

```bash
pip install mkdocs-material && mkdocs serve
```

## What is inside

```text
scsim/
  entities/    the model: network, disruptions, settings
  core/        the weekly phases and the engine
  policies/    the policy catalog, implemented and planned
  agents/      the coordinating agents (policy P-X.2)
  disruption/  how a disruption acts
  stats/       seeds, warm-up detection, bootstrap
  kpi/         the measures and the Resilience Index
  synergy/     portfolio studies
  stress/      the tests ST-1, ST-2 and nexus
  io/          from project data to a scenario, registry export, traces, saved states
docs/          the documentation; reference/, releases/ and changelog.md are generated
scripts/       generators and studies
tests/
CHANGELOG.yaml what each version changed
```

The [policy catalog](docs/reference/policies.md) lists every policy with its settings and says
which ones are implemented. A planned policy raises an error if you switch it on.

## Three things you can rely on

* **The same seed gives the same result.** All random numbers come from `project_seed`.
* **A comparison is fair.** Two scenarios with the same seed meet the same demand and the same
  delays, whatever policies they use ([Statistics](docs/statistics.md)).
* **A change of behaviour is visible.** Frozen results in `tests/data/golden_digests.json` fail
  when a number moves, and [`CHANGELOG.yaml`](CHANGELOG.yaml) must then say which and why.

Before you change the engine, read [Extending the engine](docs/extending.md).

## Copyright, licence and funding

Copyright © 2023–2026 Phu Nguyen. SCSIM is being prepared for open-access release; it was
developed in part within the Horizon Europe project ACCURATE (GA 101138269). Until a `LICENSE` file is
added here, all rights are reserved. See [`NOTICE.md`](NOTICE.md).
