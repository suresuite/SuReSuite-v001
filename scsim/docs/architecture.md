# Architecture

The engine repeats one fixed sequence of steps for every week. This page says what happens in
each step, how a disruption acts, and how a run starts.

## The weekly cycle

Every simulated week runs the phases PH-00 to PH-99 in the same order; the
[pipeline contract](reference/pipeline.md) lists them. Both the engine's own mechanics and the
policies register as *hooks* on a phase, and each hook declares what it reads and writes.
Before a run starts, the engine checks these declarations. It refuses:

* a hook on a phase that does not exist;
* a hook that reads a weekly value before the phase that produces it;
* a hook that writes a value of another phase, or a `state.*` key it may not write;
* two hooks that write the same value in the same phase, unless they have different
  priorities and the later one says how it combines with the earlier one (`resolution`).

Several policies use the last rule on purpose. For example, `safety_stock_materials` raises the
levels that `inventory_control` has set, and `backup_supplier` changes the orders that
`inventory_control` has placed. The [policy catalog](reference/policies.md) shows each rule.

Products that are made to order (MTO) and made to stock (MTS) run through the same phases, and
one network may hold both ([ADR 0001](adr/0001-mts-fulfillment-mode.md)).

## One week in detail

| Phase | What happens |
|---|---|
| PH-00 | Reset the weekly values. Work out which suppliers, materials and plant are disrupted. If several events hit the same target, the most severe one counts. |
| PH-10 | Update the demand forecast from past weeks (naive, moving average, exponential smoothing, or perfect, plus a bias). Then read this week's demand. All demand of a replication is drawn before the first week, per product or per customer and product. |
| PH-20 | Decide which events the plant knows about: those that started at least `detection_lag_weeks` ago (0 by default). `early_warning_failover` (P-S.4) can shorten this delay. |
| PH-30 | MTS only: serve open backorders, then new demand, from finished stock. |
| PH-40 | Plan production. MTO: this week's demand plus backorders. MTS: what the finished-goods rule asks for (base stock, min-max, or days of cover) plus open backorders. With a production lead time, the plan is made for the week in which the product will be finished. It never exceeds capacity. `short_term_capacity` adds overtime; `material_allocation` replaces the plan with an optimised one. |
| PH-50 | Produce in the fixed order of the products, as far as the materials reach (Eq. 8). Materials are used when production starts. A product with a production lead time is finished that many weeks later; without one, in the same week. |
| PH-60 | Deliver. What is missing is lost, waits as a backorder, or both, as `unmet_demand_handling` says. Backorders that wait too long are lost. If there is not enough for all customers, each gets the same share of its demand, unless `customer_allocation` sets another rule. |
| PH-70 | Set the stock levels for materials and the target for finished goods. See [Ordering](#ordering). |
| PH-80 | Place orders. `proactive_multi_sourcing` splits them between suppliers; `backup_supplier` moves orders away from a supplier the plant knows is disrupted. Orders join the supplier's queue. |
| PH-90 | Transport, in this order: postpone deliveries of a stopped supplier; ship from the queues within the suppliers' capacity; expedite; receive goods. |
| PH-99 | Record the week: measures, lost sales, and the cost of every policy. |

## Ordering

Each material follows one of five rules. `E` is the expected use per week, `T` the lead time of
the main supplier in weeks, and `κ` the coverage in weeks.

| Rule | When it orders | How much |
|---|---|---|
| `min_max` | the position is below `s = E·T` | up to `S = E·(T+κ)`, at least the minimum order quantity |
| `base_stock` | the position is below `S` | up to `S`, at least the minimum order quantity |
| `rop_q` | the position is below `s` | the fixed quantity `Q`, at least the minimum order quantity |
| `periodic` | every few weeks, if the position is below `S` | up to `S`, at least the minimum order quantity |
| `mrp` | the plan and the safety stock need more than the stock and the orders on the way | the difference, at least the minimum order quantity |

The *position* is the stock plus everything on order. Safety stock is added to `s` and `S`. A
level that is typed for a material replaces the formula and gets no safety stock on top.
Coverage has a second value, `crisis`, that applies while the plant knows of a disruption.

MRP does not look at `s` and `S`. It adds up what the production plan needs over the lead time
([ADR 0002](adr/0002-demand-driven-planning.md)). The plan uses the expected demand, never the
drawn future demand.

**The main supplier** of a material is the one marked as primary. Without a mark it is the
cheapest, then the one with the shortest lead time, then the first by id.

## Disruption semantics

An event has a target, an effect, a size, a start and a duration. The target is a supplier
(`node:supplier`), one material from all its suppliers (`node:material`, only with
`lead_time_extension`), the plant (`node:plant`), or a transport lane (`edge:lane`), which today
acts on the supplier of that lane.

**`lead_time_extension`: nothing arrives** (Eqs. 11–12). During the event the target delivers
nothing to the plant.

* Deliveries that were due during the event can be used from the first week after it.
* Orders placed during the event arrive after their normal lead time, but not before the event
  has ended.
* Goods are late. They are never destroyed.
* On the plant, production stops, and overtime cannot replace it.

**`capacity_reduction`: less is shipped.** The supplier ships only the share `φ` of its weekly
capacity, so it needs a capacity.

* Orders wait in the supplier's queue. When the capacity is short, every waiting order gets the
  same share of it; older orders do not come first.
* With `overflow_rule="queue"` nothing is lost. With `"reject"` the rest is cancelled, counted
  in `lost_inbound_units`, and ordered again later.
* `ramp_linear` lets the capacity fall or return over `ramp_weeks` instead of at once.
* On the plant, the production capacity falls.

**Demand shocks** are not events. `Scenario.demand_shocks` multiplies the demand of chosen
products in chosen weeks.

### Why express transport helps in one case only

`expedited_shipments` pulls forward goods that are already on the way, also those that a
stopped supplier has delayed. It cannot help with a capacity cut, because goods that were never
shipped are not on the way. This matches the paper: express transport is strong in long
stoppages.

## Timing

* What arrives in PH-90 of week `w − 1` can be used in week `w`.
* An order placed in week `t` with a lead time of `T` weeks can therefore be used in week
  `t + T`.
* Expedited goods arrive in the same week and can be used in the next one.

## How a run starts

A run does not start empty. The engine calculates the stock levels once and then sets

* the stock of each material to `max(S − E·T, 0)`, or to `initial_on_hand` if you give it;
* one expected week of deliveries for every week of the lead time.

So, without `initial_on_hand`, the position of each material starts at `S`. Finished goods start
at their own opening stock, or at their target.

## What a policy may do

A policy sees a `SimContext` and works only through its methods: it reads the state, writes the
values it has declared, asks `ctx.events_visible()` which events the plant knows, books costs
with `ctx.cost.add`, and draws random numbers only from `ctx.rng(policy_id)`. In a debug run,
an undeclared write raises `WriteGuardError`.

One replication runs in a single thread and always gives the same result for the same seed.
Several replications may run in parallel.

## Deviations

The engine differs from the paper in three points.

1. **Quantities are not rounded.** Eq. 8 rounds down to whole units; the engine allows fractions.
2. **Shared materials** go to the products in their fixed order. `material_allocation` replaces
   this rule.
3. **Lead times can vary.** The paper uses fixed ones. Random lead times are drawn in advance
   for every supply link and week, so two policies on the same seed meet the same lead times
   ([Statistics](statistics.md#common-random-numbers)).
