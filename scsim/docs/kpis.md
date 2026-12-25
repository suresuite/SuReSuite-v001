# KPIs

The [KPI dictionary](reference/kpis.md) lists the measures of the paper with their formulas.
This page says how the engine calculates them, when a measure is missing, and which others a
run returns. All measures cover only the weeks that count: from `t_w`, for `analysis_window`
weeks (52 by default), or until the horizon ends.

## Service

* **`fill_rate`** is the value delivered for the demand of the same week, divided by the value
  of that demand. Goods that clear an old backorder do not count, so the fill rate never
  exceeds 1. Without any demand in the window it is not a number (NaN), not 100%.
* **`lost_sales_value`** and `lost_units` are what customers did not get and no longer want.
* **`max_backlog`** is the highest number of units that waited in any week.
* **`service_loss_area`** compares each week with the same run without a disruption, and adds
  up what is missing: `Σ max(0, fill rate without − fill rate with)`, in weeks. One lost week
  counts 1, ten weeks at 90% also count 1. It needs that second run, so only
  `run_portfolio_study` and the stress tests return it.

## Recovery

Both measures compare the weekly fill rate with a **band**: the average of the counted weeks
before the disruption, minus 2 percentage points.

| Measure | Meaning | Special cases |
|---|---|---|
| `ttr_weeks`, time to recover | weeks from the start of the disruption until the fill rate is back in the band for 3 weeks in a row (fewer at the end of the window) | 0 if it never left the band; **missing**, with `ttr_censored = 1`, if it did not come back in time |
| `tts_weeks`, time to survive | weeks from the start until the fill rate first leaves the band | **missing**, with `tts_censored = 1`, if it never left the band |

`recovery_measurable` is 0 if the disruption starts in the first week that counts. Then there is
no week to compare with, and both measures are missing. That can happen whenever the start is
drawn, because `t_w` is one of its three possible weeks: in the
[Quickstart](index.md#quickstart) it concerns 90 of the 540 replications.

So always read the mean together with `n` and the two `censored` shares. The mean of `ttr_weeks`
covers only the replications that recovered.

## Cost of resilience

`cost_of_resilience` is the sum of ten parts. Each is also returned on its own, as `cost_…`.

| Part | What it counts |
|---|---|
| `lost_sales` | revenue that was lost |
| `backorder_penalty` | the price of letting customers wait |
| `ss_holding`, `fg_ss_holding` | the cost of carrying safety stock of materials and of finished goods |
| `backup_premium` | the higher price of a backup supplier |
| `multi_sourcing_premium` | the higher price of a planned second supplier |
| `expediting` | express transport |
| `overtime` | overtime in the plant |
| `allocation_labor` | the work of changing the production plan |
| `monitoring` | the cost of early warning |

Normal stock and normal purchases are not part of it.

## Comparing with doing nothing

`run_portfolio_study` compares each portfolio with **S0**, the same world without strategies:

* `ΔR` (`delta_revenue`) is the share of the production value missing in S0 that the portfolio
  wins back. 1 means all of it; a negative value means that the portfolio produced less than S0.
* `ΔC` (`delta_cost`) is the share of S0's cost of resilience that the portfolio saves.

**Watch the denominator.** Both are calculated for each replication. Where S0 loses next to
nothing, `ΔR` becomes huge: in the [synergy example](synergy.md) single replications reach −100.
Then the average says little, and the plain difference in euros is the better measure.

## Resilience Index

`RI = 100 · [0.35·(1 − SLA) + 0.25·(1 − TTR) + 0.15·TTS + 0.25·(1 − C)]`

| Part | How it is scaled to 0…1 |
|---|---|
| `SLA` | service loss area ÷ weeks in the window |
| `TTR` | time to recover ÷ weeks in the window; not recovered counts as the whole window |
| `TTS` | time to survive ÷ weeks in the window; never affected counts as the whole window |
| `C` | cost of resilience ÷ revenue without a disruption, at most 1 |

If no replication of a stress-test cell can measure the recovery, the cell uses 0 for `TTR` and
the whole window for `TTS`, the best values. Check `recovery_measurable` before you trust its
index.

`resilience_index(…, weights=…)` accepts other weights that add up to 1. `run_st1` and `run_st2`
always use the weights above. The four parts are returned with the index (`as_dict()`).

## Other measures

Each run also returns: `demand_value`, `revenue` and `produced_value` (the same number: the value
of what was produced), the average stock of materials and finished goods in units and in value
(`avg_on_hand_…`, `avg_fg_…`), the use of plant and supplier capacity (`capacity_utilization`,
`supplier_capacity_utilization`), how many products or suppliers reached their limit
(`products_capacity_bound`, `suppliers_capacity_bound`), and `lost_inbound_units`. With MRP or
with demand per customer there are a few more.

`capacity_utilization` is missing if no capacity was offered, and
`supplier_capacity_utilization` if no supplier has a limit. Missing means "cannot be said",
never 0.
