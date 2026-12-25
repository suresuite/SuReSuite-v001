# Portfolio studies and synergy

A portfolio study runs the same disruptions several times: once without strategies, and once
for each portfolio (a set of strategies). You see what each portfolio brings, and whether two
strategies do more together than the sum of what they do alone.

## Portfolio study

Take `scenario` from the [Quickstart](index.md#quickstart). For this example set
`model_seeds=12, disruption_event_seeds=6` in its settings, then run:

```python
from scsim.core.engine import run_portfolio_study
from scsim.stats.bootstrap import bootstrap_mean

study = run_portfolio_study(scenario, portfolios={
    "backup": {"backup_supplier": {}},
    "express": {"expedited_shipments": {}},
    "both": {"backup_supplier": {}, "expedited_shipments": {}},
})

lost = study.s0.kpi_array("lost_sales_value")
print("without strategies:", round(lost.mean()), "euros lost")
for name, result in study.portfolios.items():
    saved = bootstrap_mean(lost - result.kpi_array("lost_sales_value"))
    print(name, "saves", round(saved.point), "euros,",
          round(saved.ci_low), "to", round(saved.ci_high))
```

It takes about 13 seconds and prints:

```text
without strategies: 5066 euros lost
backup saves 1197 euros, 543 to 1969
express saves 4618 euros, 3275 to 6062
both saves 4441 euros, 3108 to 5873
```

Express transport alone saves the most here. Adding the backup supplier does not help further.

The study contains:

* `study.s0`: the run without strategies, called **S0**. Only the ordering rule and the rule for
  unmet demand are active.
* `study.portfolios[name]`: the run with each portfolio.
* `study.clean[name]`: the same portfolio without a disruption, needed for
  `service_loss_area`. Switch it off with `include_clean_reference=False` to save time.
* `study.deltas[name]`: for each replication `delta_revenue`, `delta_cost` and
  `service_loss_area`, explained in [KPIs](kpis.md#comparing-with-doing-nothing).

All runs share the demand worlds, the disruptions and the warm-up, so replication 1 of one
portfolio can be compared with replication 1 of another.

## Synergy decomposition

*Synergy* is what the combination brings beyond the sum of its parts:
`Δ(both) − Δ(backup) − Δ(express)`.

```python
from scsim.synergy import decompose

result = decompose(study, "both", ["backup", "express"])
print(round(result.synergy_revenue.point, 3), result.synergy_revenue.stars)
```

It prints `-0.224 ***`.

* **Positive:** together they achieve more than separately.
* **Negative:** they overlap. Both repair the same damage, so the second one adds little.
* **`significant` is false:** the study cannot tell.

`decompose` works with `ΔR` and `ΔC`, which are *shares* of the loss in S0. `overlap_diagnostics`
names two portfolios that act on the same limit, for example both on capacity. It is empty here.

## Check it with more seeds

Three stars are not a proof. The same example with the default 30 × 18 seeds gives `+0.237`, with
an interval from −0.040 to 0.655 and no star: the sign has changed.

There are two reasons. In single replications S0 loses only a few euros, and dividing by them
gives values down to −100 for `ΔR`. And the test counts all replications as independent, though
with drawn disruptions they are related ([Statistics](statistics.md#intervals)).

So do three things before you report a synergy:

1. Repeat it with more event seeds, and see whether the sign stays.
2. Look at the euros too, as above. They do not explode. In this example the overlap is clear in
   euros: 4,441 − 1,197 − 4,618 = −1,374.
3. Give the disruption a fixed start and a fixed duration if your question allows it.

## How many strategies

`breadth_ladder` lists the average benefit against the number of strategies:

```python
from scsim.synergy import breadth_ladder

rows = breadth_ladder(study, [
    ("express", ["expedited_shipments"]),
    ("both", ["backup_supplier", "expedited_shipments"]),
])
```

`in_guidance_band` marks two or three strategies, where the paper found the best results. A
scenario with four or more strategies, or with two strategies that both prepare in advance
against the same limit, still runs, but every result carries a note in `feasibility_warnings`.
