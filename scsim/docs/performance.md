# Performance

One replication of a realistic network takes about 0.2 seconds, a very large one about 1.2
seconds. A run is that time multiplied by the number of replications, so the number of
replications is what you control.

## Measured speed

Measure your own machine with `python scripts/benchmark.py --large`. These numbers come from a
cloud machine with 4 cores:

| Network, 156 weeks | Goal | Measured |
|---|---|---|
| Size of the paper: 15 products, 556 materials, 58 suppliers | 0.5 s | 0.20 s |
| Very large: 200 products, 5,000 materials, 300 suppliers | 5 s | 1.20 s |

The benchmark switches on five policies: `safety_stock_materials`, `short_term_capacity`,
`material_allocation`, `backup_supplier` and `expedited_shipments`. Preparing the network adds
0.4 s and 1.0 s, once per run.

`run_scenario` calculates the replications one after the other. The seeds allow replications to
run in parallel, so a study can be split over several processes; the engine does not do this
itself.

A test in `tests/test_performance.py` fails if one replication of the first size takes longer
than 1.5 seconds, three times the goal.

## What makes it fast

1. **Whole vectors, not single objects.** Stock levels and orders of all materials are calculated
   in one step with NumPy.
2. **A ring for goods in transit.** For every supply link the engine keeps one row with one slot
   per week. A new week moves a pointer. A postponed or an expedited delivery moves an amount
   to another slot.
3. **Random numbers are drawn before the first week**, in blocks.
4. **The warm-up is simulated once.** Stress tests save the state after the warm-up and start
   every cell from there.
5. **The production plan solver sees only what matters.** `material_allocation` passes on only
   the materials that are really short. In a week without a shortage the solver does not run. If
   it fails, a simple rule takes over: the product with the highest value first. The result
   counts these cases in `lp_fallbacks`.

## Memory

The large network needs about 12 MB for the arrays of one replication: 7 MB for the lead times
drawn in advance and 4 MB for goods in transit.

`trace_verbosity` decides what a run keeps: `kpi_only`, `weekly` (the default) or `full_debug`,
which keeps the weekly values of every material and product, for one replication only.
`fast_scan` always uses `kpi_only`. Nothing is written to a file unless you call
`scsim.io.write_trace` yourself. It writes Parquet if `pyarrow` is installed, otherwise CSV.
