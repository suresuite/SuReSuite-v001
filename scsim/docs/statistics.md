# Statistics

Every random number in the engine comes from one seed, `project_seed`. So the same scenario
gives the same numbers every time, and two strategies meet exactly the same demand and the same
delays. This page says how the seeds work, how the warm-up is found, and what the intervals
mean. Read [Intervals](#intervals) before you quote one from a study with drawn disruptions.

## Common random numbers

The seed is split into separate streams with `numpy.random.SeedSequence`. Each stream has a
fixed address, so adding one never moves another.

| Group | What is drawn | Changes with |
|---|---|---|
| World | demand; lead time of each supply link; production lead time of each product | the model seed |
| Hazard | start and duration of each disruption, if they are not fixed | the event seed |
| Policy | one stream for each policy | the model seed and the event seed |

What follows from this:

* **Fair comparison.** Every portfolio and every cell of a stress test meets the same demand and
  the same lead times. A difference between two results comes from the strategy, not from luck.
* **New policies disturb nothing.** The stream of a policy depends on its name. Switching on
  another policy changes neither the world nor the draws of the policies you already had.
* **A policy cannot touch the world.** It draws only from `ctx.rng(policy_id)`.
* **Lead times are drawn in advance**, for every supply link and every week. The draws do not
  depend on how much or when a policy orders.

The setting `crn_enabled` is only recorded. It has no effect, because the streams are always shared.

## How many replications

`replications = model_seeds × disruption_event_seeds`. The defaults are 30 demand worlds (1 to
200 possible) and 18 drawn disruptions (1 to 100), together 540. If every disruption has a fixed
start and a fixed duration, there is nothing to draw, and only the model seeds count.

* Below 10 model seeds, the report sets `below_replication_floor`. In a
  [stress test](stress-tests.md), the row of a cell sets `wide_ci_badge` instead.
* `run_mode="fast_scan"` allows at most 10 × 6 and always sets `wide_ci_badge`. Use it to rank,
  not to report numbers.
* `replication_stopping="sequential_ci"` adds 10 model seeds at a time, up to 200, until the
  half-width of the fill rate reaches `ci_halfwidth_target` (0.05 unless you set 0.01 to 0.10).
  It works only for scenarios with a disruption. Stopping as soon as an interval looks narrow
  makes it a little too narrow. The report says so in `stopping_rule`.
* For a study of several portfolios keep the default `fixed`. Synergy needs the same grid
  everywhere, and the engine refuses different ones.

## Warm-up

The first weeks of a run depend on how the run was started, so they do not count. The first
week that counts is `t_w`.

By default the engine finds it: up to 10 replications without a disruption are averaged to one
weekly fill-rate series, and two rules look for the week from which it is steady.

* **MSER-5** (White 1997) groups the weeks in fives and picks the cut that makes the
  remaining average most precise.
* **Conway's rule** takes the first week that is neither the lowest nor the highest of all the
  weeks after it.

`most_conservative`, the default, takes the later of the two, but never more than half of the
horizon. The report shows both, and also `mser5_legacy_week`, an older formula that decides
nothing. Week 0 is a possible answer: then there is no warm-up at all.

With `warmup_method="manual"` you set `warmup_end` yourself. Neither rule runs then, and the
report shows −1 for both. The value may be at most half of the horizon. The paper uses week 85 of
156 weeks; here week 85 needs a horizon of at least 170 weeks.

A disruption without a start is drawn from the first three weeks that count: `t_w`, `t_w + 1`
or `t_w + 2`. A fixed start before `t_w` is moved to `t_w` and listed in `event_shifts`.

## Intervals

`aggregates` gives a mean and a half-width for every measure: Student's t with `n − 1` degrees of
freedom, times the standard deviation, divided by `√n`. `ci_level` can be 90, 95 or 99. Three
points are easy to miss:

* **`n` can be smaller than the number of replications.** A replication in which a measure
  could not be determined is left out. In the [Quickstart](index.md#quickstart), survival time
  exists in 271 of 540 replications.
* **One replication gives a half-width of 0.** That means "unknown", not "exact".
* **With drawn disruptions the interval is too narrow.** The formula treats all replications
  as independent. They are not: 18 of them share each demand world, and 30 share each drawn
  disruption.

How much too narrow? In the Quickstart the engine reports 976 ± 68 for the cost of resilience.
An interval that respects the shared seeds is about ± 250; for the fill rate it is about
± 0.0016 instead of ± 0.0005. A simple way to be safe: average the replications per event seed (18
values) and per model seed (30 values), take the interval of each, and use the wider one. Here
that gives ± 230. Or fix the start and the duration.

This concerns `run_scenario` with drawn events, `run_portfolio_study`, `run_st1` and `run_st2`.
It does not concern runs from the application, the API or the Python library, nor the nexus
test: there, the start and the duration are always fixed.

## Significance

`scsim.synergy.decompose` tests a synergy with a **percentile bootstrap**: it draws the
replications again, 10,000 times, and keeps the pairs together. `significant` means that 0 lies
outside the interval. The stars mean: `*` p < 0.05, `**` p < 0.01, `***` p < 0.001.

`run_portfolio_study` itself returns only the differences per replication, without an interval.
Pass them to `scsim.stats.bootstrap.bootstrap_mean` to get one.

The bootstrap, too, counts every replication as independent. With drawn disruptions, stars from
few event seeds can therefore be wrong. [Synergy](synergy.md#check-it-with-more-seeds) shows an
example in which three stars disappear.

## Saved warm-up states

`SnapshotStore` can keep the state at `t_w`, so that a large sweep simulates the warm-up only
once. If a policy draws random numbers during the warm-up, the store refuses that family of
scenarios (`SnapshotInvalid`) rather than give a wrong result.
