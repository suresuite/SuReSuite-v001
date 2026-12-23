# Claims: every number the video and the paper state

One row per number. `Source` is one of five committed files; `Path` is where in that
file the number is; `As` is how the stored value becomes the words in the sentence.
`src/lib/sim/__tests__/demoClaims.test.ts` resolves every row and fails if the value at
a path is not what the sentence says, if a sentence of the video is not in the video's
`script.md` word for word, or if the video says or shows a number that has no row here.

```bash
node scripts/demo/claims.mjs            # every claim, with the value found
node scripts/demo/claims.mjs --check    # only what does not match
```

| Source | File | Written by |
|---|---|---|
| study | `docs/research/control-tower.json` | `scsim/scripts/study_control_tower.py` (12 paired runs per plan) |
| trace | `docs/research/control-tower-trace.json` | the same script: one recorded run, every message and decision |
| replay | `docs/research/control-tower-replay.json` | `scripts/control_tower_project/replay.py` (the platform's data path) |
| llm | `docs/research/control-tower-llm-decisions.json` | the same study script with `--record-llm`; until then hand-written examples, marked `"fixture": true` |
| sentinel | `scripts/demo/review-harness/data/sentinel.json` | `eval/demo_sentinel_moment_test.ts` with `DEMO_REVIEW_DUMP`: the alert filed from the 3 fictional reports |

Reading a path: `ladder[key=tower].fill.mean` is the `fill.mean` of the one element of
`ladder` whose `key` is `tower`; a selector that matches no element, or two, fails.
`a - b` and `a / b` combine two paths. Steps in `As`: `x100`, `1dp`, `2dp`, `int`
(rounded, with thousands commas), `round`, `words` (8 becomes "eight"), `count`,
`minus1`, `neg`, `one_minus`, `prefix(word)`, `scores` and `field(name)` (a plan test's scores), and three
that check instead of print: `above(x)`, `at_least(x)`, `if(value)`.

When the study is run again and a number moves, the test names the row; change the
sentence in `scripts/demo_video/control_tower/script.md` (and here), and record that shot again.

## The video (`scripts/demo_video/control_tower/script.md`)

`V-<shot>.<n>`. A row quotes one line of the shot: its voice, a box, a card, the week or
the score in the band. A number shown in two shots has a row in each. The names
"Customer R1", "R2" and "P2" are names, not numbers.

The rows whose source is `llm` quote the example answers (no language model has been
recorded yet; the file is marked `"fixture": true` and the shots say "example"). When
the answers are recorded, those rows are checked against the recording and fail if the
script still shows the example's numbers.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| V-O2.1 | stops for 16 weeks | 16 | study | `events.outage.weeks` | `text` |
| V-O2.2 | orders 80 % more | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-O3.1 | This company faces a bad quarter. Its main supplier stops for 16 weeks, and its key customer orders 80 % more. | 16 | study | `events.outage.weeks` | `text` |
| V-O3.2 | This company faces a bad quarter. Its main supplier stops for 16 weeks, and its key customer orders 80 % more. | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-O4.1 | Without help, a quarter of its orders are lost. | a quarter | study | `ladder[key=static].fill.mean` | `one_minus > above(0.25)` |
| V-P1.1 | Fill rate is the share of orders delivered on time. With its usual plan, this company delivers 73.7 % of them. | 73.7 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V-P1.2 | **Week 22** and **week 26**: warnings arrive. | 22 | study | `events.supply_warning.week` | `text` |
| V-P1.3 | **Week 22** and **week 26**: warnings arrive. | 26 | study | `events.demand_forecast.week` | `text` |
| V-P1.4 | **Week 30**: Supplier A stops for 16 weeks. | 30 | study | `events.outage.from_week` | `text` |
| V-P1.5 | **Week 30**: Supplier A stops for 16 weeks. | 16 | study | `events.outage.weeks` | `text` |
| V-P1.6 | **Week 34**: customer K orders 80 % more. | 34 | study | `events.surge.from_week` | `text` |
| V-P1.7 | **Week 34**: customer K orders 80 % more. | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-P2.1 | Orders it cannot deliver are lost sales: 89,378 euros. And the key customer, the one it can least afford to disappoint, is left short. | 89,378 | study | `ladder[key=static].lost_sales.mean` | `int` |
| V-P2.2 | 73.7 % | 73.7 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V-P2.3 | Customer K, the key customer, gets **72.3 %** of its orders. | 72.3 | study | `ladder[key=static].key_fill_observed.mean` | `x100 > 1dp` |
| V-P2.4 | Weeks 30 to 45 | 30 | study | `events.outage.from_week` | `text` |
| V-P2.5 | Weeks 30 to 45 | 45 | study | `events.outage.to_week` | `text` |
| V-A1.1 | Before anything happens, the simulator removes each supplier in turn and measures the loss. Losing Supplier A costs most: 17,574 euros per outage. | 17,574 | study | `nexus[target=A].average_loss` | `int` |
| V-A1.2 | 10 | 10 | trace | `weeks[week=10].records[node=finance,rationale=prep_funded].week` | `text` |
| V-A1.3 | 93.0 % | 93.0 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-A1.4 | **A** and **mA**: €17,574 per outage, more than any other. | more than any other | study | `nexus[target=A].average_loss - nexus[rank=3].average_loss` | `above(0)` |
| V-A2.1 | Safety stock is extra parts kept in reserve. The finance agent has 1,000 euros for it, and spends them where the loss is highest, not on the biggest spend. | 1,000 | study | `preparedness_budget` | `int` |
| V-A2.2 | 10 | 10 | trace | `weeks[week=10].records[node=finance,rationale=prep_funded].week` | `text` |
| V-A2.3 | 93.0 % | 93.0 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-A2.4 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-A2.5 | Finance reserves 61 units a week of backup capacity for **mA**. | 61 | trace | `weeks[week=10].records[node=finance,rationale=msg_accept,decision/action=reserve].decision.units` | `round > text` |
| V-A2.6 | It refuses safety stock for **mC**: the budget of €1,000 is used up. | mC | trace | `weeks[week=10].records[node=finance,rationale=msg_reject,decision/action=buffer].decision.material` | `text` |
| V-S1.1 | Week 22. News reports say a strike is coming at a firm that supplies Supplier A: a disruption in the making. | 22 | study | `events.supply_warning.week` | `text` |
| V-S1.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S1.3 | Workers at Tavora Castings voted to strike. The union says the walkout begins in 8 weeks. | 8 | study | `events.outage.from_week - events.supply_warning.week` | `text` |
| V-S2.1 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-S2.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S2.3 | 3 reports agree, so the strike counts as verified. | 3 | sentinel | `alert.payload.event.sources` | `count > text` |
| V-S2B.1 | 22 | 22 | llm | `entries[id=risk-22].week` | `text` |
| V-S2B.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S2B.3 | It reaches Supplier A, starts in 8 weeks and lasts 10 to 18 weeks. | 8 | llm | `entries[id=risk-22].parsed.onset_weeks` | `text` |
| V-S2B.4 | It reaches Supplier A, starts in 8 weeks and lasts 10 to 18 weeks. | 10 | llm | `entries[id=risk-22].parsed.duration_weeks_low` | `text` |
| V-S2B.5 | It reaches Supplier A, starts in 8 weeks and lasts 10 to 18 weeks. | 18 | llm | `entries[id=risk-22].parsed.duration_weeks_high` | `text` |
| V-S3.1 | In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast. | 26 | study | `events.demand_forecast.week` | `text` |
| V-S3.2 | In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast. | 8 | study | `events.demand_forecast.weeks_ahead` | `text` |
| V-S3.3 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-S3.4 | 28 | 28 | trace | `weeks[week=28].records[node=customers:key,rationale=msg_inform].week` | `text` |
| V-S3.5 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R1.1 | 22 | 22 | llm | `entries[id=lead-22].week` | `text` |
| V-R1.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R1.3 | The strategy scored less than the plan in force, so the rules' plan stayed. | scored less | study | `llm_strategist.worlds[key=perfect storm].briefed_replication_test.22.plan_in_force_score - llm_strategist.worlds[key=perfect storm].briefed_replication_test.22.strategy_score` | `above(0)` |
| V-R2.1 | Week 30: Supplier A stops. Procurement bids for Supplier B's spare capacity, before a rival buyer takes it. | 30 | study | `events.outage.from_week` | `text` |
| V-R2.2 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-R2.3 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R2.4 | Supplier B can spare 220 units, and other buyers want 120 of them. | 220 | trace | `weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.spare_units` | `text` |
| V-R2.5 | Supplier B can spare 220 units, and other buyers want 120 of them. | 120 | trace | `weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.contested_units` | `text` |
| V-R2.6 | Procurement bids for all 220 at **+41 %**, just above the market price. | 41 | trace | `weeks[week=30].records[node=procurement,rationale=msg_accept].decision.bid_pct` | `text` |
| V-R2.7 | Procurement bids for all 220 at **+41 %**, just above the market price. | just above the market price | trace | `weeks[week=30].records[node=procurement,rationale=msg_accept].decision.bid_pct - weeks[week=30].records[node=supplier:B,rationale=msg_propose].decision.market_premium_pct` | `above(0)` |
| V-R3.1 | 30 | 30 | trace | `weeks[week=30].records[node=finance,rationale=msg_accept].week` | `text` |
| V-R3.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R3.3 | Yes, week 30: 1 action, **€924**. | 1 | trace | `weeks[week=30].records[node=finance,rationale=msg_accept].decision.approved` | `text` |
| V-R3.4 | Yes, week 30: 1 action, **€924**. | 924 | trace | `weeks[week=30].records[node=finance,rationale=msg_accept].decision.spend` | `int` |
| V-R3.5 | No, week 10: safety stock for **mC**, the budget was used up. | 10 | trace | `weeks[week=10].records[node=finance,rationale=msg_reject,decision/action=buffer].week` | `text` |
| V-R4.1 | 31 | 31 | trace | `weeks[week=31].week` | `text` |
| V-R4.2 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-V1.1 | When there is not enough for everyone, a smaller customer agrees to wait 4 weeks, so the key customer is served first. | 4 | trace | `weeks[week=37].records[node=sales,rationale=msg_cfp].decision.weeks` | `text` |
| V-V1.2 | 30 | 30 | study | `events.outage.from_week` | `text` |
| V-V1.3 | 37 | 37 | trace | `weeks[week=37].records[node=customer:R1,rationale=msg_accept].week` | `text` |
| V-V1.4 | 97.3 % | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-V1.5 | 98.8 % | 98.8 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-V1.6 | Customer R1 agrees to take 12 units of P2 4 weeks later: week 41, not week 37. | 12 | trace | `weeks[week=37].records[node=sales,rationale=msg_cfp].decision.units` | `round > text` |
| V-V1.7 | Customer R1 agrees to take 12 units of P2 4 weeks later: week 41, not week 37. | 41 | trace | `weeks[week=37].records[node=customer:R1,rationale=msg_accept].decision.to_week` | `text` |
| V-V2.1 | Finance refused a reserve in week 10. For such a conflict an LLM drafts the options, and a person decides. | 10 | trace | `weeks[week=10].records[node=finance,rationale=msg_reject,decision/action=reserve].week` | `text` |
| V-V2.2 | 98.8 % | 98.8 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-E1.1 | Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, moving orders with customers to 98.8 %, and testing each plan first to 99.8 %. | 93.0 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-E1.2 | Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, moving orders with customers to 98.8 %, and testing each plan first to 99.8 %. | 97.3 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-E1.3 | Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, moving orders with customers to 98.8 %, and testing each plan first to 99.8 %. | 98.8 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-E1.4 | Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, moving orders with customers to 98.8 %, and testing each plan first to 99.8 %. | 99.8 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E2.1 | After every cost, that is 83,813 euros more than the usual plan. The LLM strategist's result is not recorded yet. | 83,813 | study | `end_to_end.vs_static.net_revenue.mean` | `int` |
| V-E2.2 | 99.8 % | 99.8 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E3.1 | 99.8 % | 99.8 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E3.2 | The same €1,000, aimed by the stress test, earns more. | 1,000 | study | `budgets[budget=1000].budget` | `int` |
| V-E3.3 | The same €1,000, aimed by the stress test, earns more. | earns more | study | `budgets[budget=1000].d_net_revenue.mean` | `above(0)` |
| V-E3.4 | If the warning is wrong, preparing costs nothing. | costs nothing | study | `worlds[key=false alarm].d_net_revenue.mean` | `at_least(0)` |

The score in the band stays at the value of the last step the video has shown, so the
Respond shots show 97.3 %: the video does not state the step "+ Overtime" (97.8 %) as a
score. Shot R4's answer and shot V2's options are written at recording time by the
product and are not in this table; their `TO CHECK` notes say what to read on screen.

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
