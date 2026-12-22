# Claims: every number the video and the paper state

One row per number. `Source` is one of three committed files; `Path` is where in that
file the number is; `As` is how the stored value becomes the words in the sentence.
`src/lib/sim/__tests__/demoClaims.test.ts` resolves every row and fails if the value at
a path is not what the sentence says, if a sentence of the video is not in
`video-script.md` word for word, or if the video says a number that has no row here.

```bash
node scripts/demo/claims.mjs            # every claim, with the value found
node scripts/demo/claims.mjs --check    # only what does not match
```

| Source | File | Written by |
|---|---|---|
| study | `docs/research/control-tower.json` | `scsim/scripts/study_control_tower.py` (12 paired runs per plan) |
| trace | `docs/research/control-tower-trace.json` | the same script: one recorded run, every message and decision |
| replay | `docs/research/control-tower-replay.json` | `scripts/control_tower_project/replay.py` (the platform's data path) |

Reading a path: `ladder[key=tower].fill.mean` is the `fill.mean` of the one element of
`ladder` whose `key` is `tower`; a selector that matches no element, or two, fails.
`a - b` and `a / b` combine two paths. Steps in `As`: `x100`, `1dp`, `2dp`, `int`
(rounded, with thousands commas), `round`, `words` (8 becomes "eight"), `count`,
`minus1`, `neg`, `one_minus`, `prefix(word)`, `scores` and `field(name)` (a plan test's scores), and three
that check instead of print: `above(x)`, `at_least(x)`, `if(value)`.

When the study is run again and a number moves, the test names the row; change the
sentence in `video-script.md` (and here), run `npm run demo:captions`, and record again.

## The video (`video-script.md`)

`V<beat>.<n>`. A number said in two beats has a row in each.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| V1.1 | It makes three products from parts it buys from five suppliers, and it sells to three customers. | three | study | `network.products` | `count > words` |
| V1.2 | It makes three products from parts it buys from five suppliers, and it sells to three customers. | five | study | `network.suppliers` | `count > words` |
| V1.3 | It makes three products from parts it buys from five suppliers, and it sells to three customers. | three | study | `network.customers` | `count > words` |
| V1.4 | In the coming quarter its main supplier will stop for sixteen weeks, and K will order eighty percent more. | sixteen | study | `events.outage.weeks` | `words` |
| V1.5 | In the coming quarter its main supplier will stop for sixteen weeks, and K will order eighty percent more. | eighty | study | `events.surge.factor` | `minus1 > x100 > round > words` |
| V2.1 | With its usual plan, the company fills 73.7 percent of its orders. | 73.7 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V2.2 | More than a quarter of what customers asked for never arrives. | a quarter | study | `ladder[key=static].fill.mean` | `one_minus > above(0.25)` |
| V2.3 | It loses 89,378 euros of sales. | 89,378 | study | `ladder[key=static].lost_sales.mean` | `int` |
| V2.4 | And customer K, the most important one, gets only 72.3 percent of its orders. | 72.3 | study | `ladder[key=static].key_fill_observed.mean` | `x100 > 1dp` |
| V3.1 | The stress test answers: part mA and Supplier A. | mA | study | `nexus[rank=1].target` | `text` |
| V3.2 | The stress test answers: part mA and Supplier A. | Supplier A | study | `nexus[rank=2].target` | `prefix(Supplier)` |
| V3.3 | Losing either one costs 17,574 euros, more than anything else. | 17,574 | study | `nexus[target=mA].average_loss` | `int` |
| V3.4 | Losing either one costs 17,574 euros, more than anything else. | 17,574 | study | `nexus[target=A].average_loss` | `int` |
| V3.5 | Losing either one costs 17,574 euros, more than anything else. | more than anything else | study | `nexus[target=A].average_loss - nexus[rank=3].average_loss` | `above(0)` |
| V3.6 | So finance spends a budget of 1,000 euros there first, not on the biggest spend. | 1,000 | study | `preparedness_budget` | `int` |
| V3.7 | That alone adds 13,849 euros of net revenue. | 13,849 | study | `ladder[key=prepare].d_net_revenue.mean` | `int` |
| V3.8 | That alone adds 13,849 euros of net revenue. | adds | study | `ladder[key=prepare].d_net_revenue.significant` | `if(true)` |
| V4.1 | In week 22 a warning arrives: trouble at a firm further up the chain. | 22 | study | `events.supply_warning.week` | `text` |
| V4.2 | The risk manager traces it to Supplier A, eight weeks before A stops. | Supplier A | trace | `weeks[week=22].records[node=risk,rationale=msg_inform].decision.supplier` | `prefix(Supplier)` |
| V4.3 | The risk manager traces it to Supplier A, eight weeks before A stops. | eight | study | `events.outage.from_week - events.supply_warning.week` | `words` |
| V4.4 | In week 26, customer K says it will order much more. | 26 | study | `events.demand_forecast.week` | `text` |
| V4.5 | Sales hears it eight weeks early, because K confirms its orders ahead. | eight | study | `events.demand_forecast.weeks_ahead` | `words` |
| V5.1 | In week 30, Supplier A stops. | 30 | study | `events.outage.from_week` | `text` |
| V5.2 | Supplier B can spare 220 units, but a rival buyer wants 120 of them. | 220 | trace | `weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.spare_units` | `text` |
| V5.3 | Supplier B can spare 220 units, but a rival buyer wants 120 of them. | 120 | trace | `weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.contested_units` | `text` |
| V5.4 | Supplier B can spare 220 units, but a rival buyer wants 120 of them. | 120 | study | `events.rival.units_per_week` | `text` |
| V5.5 | Procurement offers a 41 percent premium, just above the market, and Supplier B confirms 100 units, on top of the 61 a week reserved in advance. | 41 | trace | `weeks[week=30].records[node=procurement,rationale=msg_accept].decision.bid_pct` | `text` |
| V5.6 | Procurement offers a 41 percent premium, just above the market, and Supplier B confirms 100 units, on top of the 61 a week reserved in advance. | just above the market | trace | `weeks[week=30].records[node=procurement,rationale=msg_accept].decision.bid_pct - weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.market_premium_pct` | `above(0)` |
| V5.7 | Procurement offers a 41 percent premium, just above the market, and Supplier B confirms 100 units, on top of the 61 a week reserved in advance. | 100 | trace | `weeks[week=30].records[node=supplier:B,rationale=msg_confirm].decision.units` | `text` |
| V5.8 | Procurement offers a 41 percent premium, just above the market, and Supplier B confirms 100 units, on top of the 61 a week reserved in advance. | 61 | trace | `weeks[week=30].records[rationale=reserved_capacity_used].decision.called` | `round > text` |
| V5.9 | Finance approves only what pays back: here, 924 euros. | 924 | trace | `weeks[week=30].records[node=finance,rationale=msg_accept].decision.spend` | `int` |
| V5.10 | Production asks for overtime, and gets it. | gets it | trace | `weeks[week=33].records[rationale=overtime_granted].decision.products` | `at_least(1)` |
| V5.11 | Finance also says no: earlier, it refused safety stock for part mC, because the budget was used up. | mC | trace | `weeks[week=10].records[node=finance,rationale=msg_reject,decision/action=buffer].decision.material` | `text` |
| V6.1 | So sales asks a smaller customer, R1, to take 12 units four weeks later. | 12 | trace | `weeks[week=37].records[node=sales,rationale=msg_cfp].decision.units` | `round > text` |
| V6.2 | So sales asks a smaller customer, R1, to take 12 units four weeks later. | four | trace | `weeks[week=37].records[node=sales,rationale=msg_cfp].decision.weeks` | `words` |
| V6.3 | R1 agrees: week 41 instead of week 37. | 41 | trace | `weeks[week=37].records[node=customer:R1,rationale=msg_accept].decision.to_week` | `text` |
| V6.4 | R1 agrees: week 41 instead of week 37. | 37 | trace | `weeks[week=37].records[node=customer:R1,rationale=msg_accept].week` | `text` |
| V6.5 | With all four steps, 98.8 percent of orders are filled. | 98.8 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V7.1 | The planning lead tries the plan and two alternatives in a copy of the simulator. | two | trace | `weeks[week=30].records[rationale=plan_rehearsed].inputs.scores` | `scores > count > minus1 > words` |
| V7.2 | In week 30 the bolder plan scores 119,163 euros against 116,492, so the agents switch. | 119,163 | trace | `weeks[week=30].records[rationale=plan_rehearsed].inputs.scores` | `scores > field(aggressive) > int` |
| V7.3 | In week 30 the bolder plan scores 119,163 euros against 116,492, so the agents switch. | 116,492 | trace | `weeks[week=30].records[rationale=plan_rehearsed].inputs.scores` | `scores > field(as_planned) > int` |
| V7.4 | In week 30 the bolder plan scores 119,163 euros against 116,492, so the agents switch. | switch | trace | `weeks[week=30].records[rationale=plan_rehearsed].decision.committed` | `if(aggressive)` |
| V7.5 | That happens about five times per run. | five | study | `ladder[key=tower].activity.plans_switched` | `round > words` |
| V7.6 | In week 30 the bolder plan scores 119,163 euros against 116,492, so the agents switch. | 30 | trace | `weeks[week=30].records[rationale=plan_rehearsed].week` | `text` |
| V8.1 | The usual plan fills 73.7 percent. | 73.7 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V8.2 | One central planner, 86.7. | 86.7 | study | `ladder[key=central].fill.mean` | `x100 > 1dp` |
| V8.3 | The earlier agents, 93. | 93 | study | `ladder[key=agents_v1].fill.mean` | `x100 > round > text` |
| V8.4 | With all four steps and the rule, 99.8 percent, and customer K gets 99.9. | 99.8 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V8.5 | With all four steps and the rule, 99.8 percent, and customer K gets 99.9. | 99.9 | study | `ladder[key=tower].key_fill.mean` | `x100 > 1dp` |
| V8.6 | After paying for every buffer, fee, premium and discount, that is 83,813 euros more net revenue: plus 33 percent. | 83,813 | study | `end_to_end.vs_static.net_revenue.mean` | `int` |
| V8.7 | After paying for every buffer, fee, premium and discount, that is 83,813 euros more net revenue: plus 33 percent. | 33 | study | `end_to_end.vs_static.net_revenue.mean / ladder[key=static].net_revenue.mean` | `x100 > round > text` |
| V9.1 | No: the same 1,000 euros, aimed by the stress test, earns 10,973 euros more. | 1,000 | study | `budgets[budget=1000].budget` | `int` |
| V9.2 | No: the same 1,000 euros, aimed by the stress test, earns 10,973 euros more. | 10,973 | study | `budgets[budget=1000].d_net_revenue.mean` | `int` |
| V9.3 | In a false alarm, preparing costs nothing. | nothing | study | `worlds[key=false alarm].d_net_revenue.mean` | `at_least(0)` |

Beat 10 states no number. "Step one" to "step four", "all four steps" and "one rule"
name the story's own structure (`storyline.md` §5), not a measurement.

## The paper

`P<sentence>.<n>`: the sentences the demonstration paper may state about the study.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| P1.1 | Against a static plan, the full agent set raises net revenue by €83,813 (±€1,436; 95 % interval, 12 paired replications), from €250,257 to €334,070. | 83,813 | study | `end_to_end.vs_static.net_revenue.mean` | `int` |
| P1.2 | Against a static plan, the full agent set raises net revenue by €83,813 (±€1,436; 95 % interval, 12 paired replications), from €250,257 to €334,070. | 1,436 | study | `end_to_end.vs_static.net_revenue.half_width` | `int` |
| P1.3 | Against a static plan, the full agent set raises net revenue by €83,813 (±€1,436; 95 % interval, 12 paired replications), from €250,257 to €334,070. | 12 | study | `replications` | `text` |
| P1.4 | Against a static plan, the full agent set raises net revenue by €83,813 (±€1,436; 95 % interval, 12 paired replications), from €250,257 to €334,070. | 250,257 | study | `ladder[key=static].net_revenue.mean` | `int` |
| P1.5 | Against a static plan, the full agent set raises net revenue by €83,813 (±€1,436; 95 % interval, 12 paired replications), from €250,257 to €334,070. | 334,070 | study | `ladder[key=tower].net_revenue.mean` | `int` |
| P2.1 | Order fill rises from 73.7 % to 99.8 %, and the key customer's from 72.3 % to 99.9 %. | 73.7 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| P2.2 | Order fill rises from 73.7 % to 99.8 %, and the key customer's from 72.3 % to 99.9 %. | 99.8 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| P2.3 | Order fill rises from 73.7 % to 99.8 %, and the key customer's from 72.3 % to 99.9 %. | 72.3 | study | `ladder[key=static].key_fill_observed.mean` | `x100 > 1dp` |
| P2.4 | Order fill rises from 73.7 % to 99.8 %, and the key customer's from 72.3 % to 99.9 %. | 99.9 | study | `ladder[key=tower].key_fill.mean` | `x100 > 1dp` |
| P3.1 | Lost sales fall from €89,378 to €795. | 89,378 | study | `ladder[key=static].lost_sales.mean` | `int` |
| P3.2 | Lost sales fall from €89,378 to €795. | 795 | study | `ladder[key=tower].lost_sales.mean` | `int` |
| P4.1 | Against the earlier agents alone, the full set adds €19,050 (±€2,914) of net revenue and cuts lost sales by a further €22,955 (±€2,981). | 19,050 | study | `end_to_end.vs_agents_v1.net_revenue.mean` | `int` |
| P4.2 | Against the earlier agents alone, the full set adds €19,050 (±€2,914) of net revenue and cuts lost sales by a further €22,955 (±€2,981). | 2,914 | study | `end_to_end.vs_agents_v1.net_revenue.half_width` | `int` |
| P4.3 | Against the earlier agents alone, the full set adds €19,050 (±€2,914) of net revenue and cuts lost sales by a further €22,955 (±€2,981). | 22,955 | study | `end_to_end.vs_agents_v1.lost_sales.mean` | `neg > int` |
| P4.4 | Against the earlier agents alone, the full set adds €19,050 (±€2,914) of net revenue and cuts lost sales by a further €22,955 (±€2,981). | 2,981 | study | `end_to_end.vs_agents_v1.lost_sales.half_width` | `int` |
| P5.1 | The stress test ranks material mA and Supplier A first, at €17,574 of loss per outage, ahead of mB and Supplier B at €10,627 and mC and Supplier C at €4,930. | 17,574 | study | `nexus[target=mA].average_loss` | `int` |
| P5.2 | The stress test ranks material mA and Supplier A first, at €17,574 of loss per outage, ahead of mB and Supplier B at €10,627 and mC and Supplier C at €4,930. | 10,627 | study | `nexus[target=mB].average_loss` | `int` |
| P5.3 | The stress test ranks material mA and Supplier A first, at €17,574 of loss per outage, ahead of mB and Supplier B at €10,627 and mC and Supplier C at €4,930. | 4,930 | study | `nexus[target=mC].average_loss` | `int` |
| P6.1 | With the same €1,000, the stress test's order fills 97.3 % of orders and the spend order 94.1 %: €10,973 (±€3,008) more net revenue. | 1,000 | study | `budgets[budget=1000].budget` | `int` |
| P6.2 | With the same €1,000, the stress test's order fills 97.3 % of orders and the spend order 94.1 %: €10,973 (±€3,008) more net revenue. | 97.3 | study | `budgets[budget=1000].nexus.fill.mean` | `x100 > 1dp` |
| P6.3 | With the same €1,000, the stress test's order fills 97.3 % of orders and the spend order 94.1 %: €10,973 (±€3,008) more net revenue. | 94.1 | study | `budgets[budget=1000].volume.fill.mean` | `x100 > 1dp` |
| P6.4 | With the same €1,000, the stress test's order fills 97.3 % of orders and the spend order 94.1 %: €10,973 (±€3,008) more net revenue. | 10,973 | study | `budgets[budget=1000].d_net_revenue.mean` | `int` |
| P6.5 | With the same €1,000, the stress test's order fills 97.3 % of orders and the spend order 94.1 %: €10,973 (±€3,008) more net revenue. | 3,008 | study | `budgets[budget=1000].d_net_revenue.half_width` | `int` |
| P7.1 | At €500 the difference is €6,795 (±€2,192); at €2,000 the two orders are identical, because the budget protects everything. | 6,795 | study | `budgets[budget=500].d_net_revenue.mean` | `int` |
| P7.2 | At €500 the difference is €6,795 (±€2,192); at €2,000 the two orders are identical, because the budget protects everything. | 2,192 | study | `budgets[budget=500].d_net_revenue.half_width` | `int` |
| P7.3 | At €500 the difference is €6,795 (±€2,192); at €2,000 the two orders are identical, because the budget protects everything. | identical | study | `budgets[budget=2000].d_net_revenue.identical` | `if(true)` |
| P8.1 | Preparing adds €13,849 (±€3,194) of net revenue and lifts fill from 93.0 % to 97.3 %. | 13,849 | study | `ladder[key=prepare].d_net_revenue.mean` | `int` |
| P8.2 | Preparing adds €13,849 (±€3,194) of net revenue and lifts fill from 93.0 % to 97.3 %. | 3,194 | study | `ladder[key=prepare].d_net_revenue.half_width` | `int` |
| P8.3 | Preparing adds €13,849 (±€3,194) of net revenue and lifts fill from 93.0 % to 97.3 %. | 93.0 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| P8.4 | Preparing adds €13,849 (±€3,194) of net revenue and lifts fill from 93.0 % to 97.3 %. | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| P9.1 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | 1,058 | study | `ladder[key=internal].d_net_revenue.mean` | `int` |
| P9.2 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | 746 | study | `ladder[key=revenue].d_net_revenue.mean` | `int` |
| P9.3 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | 97.8 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| P9.4 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | 98.8 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| P9.5 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | not significant | study | `ladder[key=internal].d_net_revenue.significant` | `if(false)` |
| P9.6 | Overtime (+€1,058) and moving customer orders (+€746) raise fill to 97.8 % and 98.8 %, but their separate revenue effects are not significant. | not significant | study | `ladder[key=revenue].d_net_revenue.significant` | `if(false)` |
| P10.1 | Testing each plan first adds €3,397 (±€1,143): 42.7 tests per run, of which 5.4 change the plan. | 3,397 | study | `ladder[key=tower].d_net_revenue.mean` | `int` |
| P10.2 | Testing each plan first adds €3,397 (±€1,143): 42.7 tests per run, of which 5.4 change the plan. | 1,143 | study | `ladder[key=tower].d_net_revenue.half_width` | `int` |
| P10.3 | Testing each plan first adds €3,397 (±€1,143): 42.7 tests per run, of which 5.4 change the plan. | 42.7 | study | `ladder[key=tower].activity.rehearsals` | `1dp` |
| P10.4 | Testing each plan first adds €3,397 (±€1,143): 42.7 tests per run, of which 5.4 change the plan. | 5.4 | study | `ladder[key=tower].activity.plans_switched` | `1dp` |
| P11.1 | In a false alarm the full set earns €829 (±€704) more than the earlier agents, and in a calm quarter €885 (±€730). | 829 | study | `worlds[key=false alarm].d_net_revenue.mean` | `int` |
| P11.2 | In a false alarm the full set earns €829 (±€704) more than the earlier agents, and in a calm quarter €885 (±€730). | 704 | study | `worlds[key=false alarm].d_net_revenue.half_width` | `int` |
| P11.3 | In a false alarm the full set earns €829 (±€704) more than the earlier agents, and in a calm quarter €885 (±€730). | 885 | study | `worlds[key=calm].d_net_revenue.mean` | `int` |
| P11.4 | In a false alarm the full set earns €829 (±€704) more than the earlier agents, and in a calm quarter €885 (±€730). | 730 | study | `worlds[key=calm].d_net_revenue.half_width` | `int` |
| P12.1 | With the supply disruption alone the full set adds €11,976 (±€2,554) over the earlier agents; with the demand surge alone, €5,691 (±€787). | 11,976 | study | `worlds[key=supply only].d_net_revenue.mean` | `int` |
| P12.2 | With the supply disruption alone the full set adds €11,976 (±€2,554) over the earlier agents; with the demand surge alone, €5,691 (±€787). | 2,554 | study | `worlds[key=supply only].d_net_revenue.half_width` | `int` |
| P12.3 | With the supply disruption alone the full set adds €11,976 (±€2,554) over the earlier agents; with the demand surge alone, €5,691 (±€787). | 5,691 | study | `worlds[key=demand only].d_net_revenue.mean` | `int` |
| P12.4 | With the supply disruption alone the full set adds €11,976 (±€2,554) over the earlier agents; with the demand surge alone, €5,691 (±€787). | 787 | study | `worlds[key=demand only].d_net_revenue.half_width` | `int` |
| P13.1 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 12 | study | `replications` | `text` |
| P13.2 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 80 | study | `horizon_weeks` | `text` |
| P13.3 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 2027 | study | `seed` | `text` |
| P13.4 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 0.8.3 | study | `engine_version` | `text` |
| P13.5 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 10 | study | `measured_weeks.from` | `text` |
| P13.6 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 74 | study | `measured_weeks.to` | `text` |
| P14.1 | The conversation shown is replication 4 of 12, which filled 99.8 % of orders. | 4 | trace | `replication` | `text` |
| P14.2 | The conversation shown is replication 4 of 12, which filled 99.8 % of orders. | 12 | trace | `of_replications` | `text` |
| P14.3 | The conversation shown is replication 4 of 12, which filled 99.8 % of orders. | 99.8 | trace | `this_replication.fill` | `x100 > 1dp` |

## The replay

`R<sentence>.<n>`: what the paper and the screen say about replaying the quarter on the platform.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| R1.1 | Replayed through the platform's own data path, the usual plan fills 67.67 % of orders and the full set 99.97 %. | 67.67 | replay | `arms[key=static].fill.mean` | `x100 > 2dp` |
| R1.2 | Replayed through the platform's own data path, the usual plan fills 67.67 % of orders and the full set 99.97 %. | 99.97 | replay | `arms[key=tower].fill.mean` | `x100 > 2dp` |
| R2.1 | A replay measures 52 weeks and differs from the study in four declared ways. | 52 | replay | `measured_weeks` | `text` |
| R2.2 | A replay measures 52 weeks and differs from the study in four declared ways. | four | replay | `differences_from_study` | `count > words` |
| R3.1 | In a replay, testing plans first changes nothing: the last two plans give identical results. | identical | replay | `arms[key=tower].net_vs_previous.identical` | `if(true)` |
