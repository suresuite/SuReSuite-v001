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
| study | `docs/research/control-tower.json` | `scsim/scripts/study_control_tower.py` (12 paired runs per plan, on the demo project "Demo — Control Unit Supply Network") |
| trace | `docs/research/control-tower-trace.json` | the same script: one recorded run, every message and decision |
| replay | `docs/research/control-tower-replay.json` | `scripts/control_tower_project/replay.py` (the platform's data path) |
| llm | `docs/research/control-tower-llm-decisions.json` | the same study script with `--record-llm`; until then hand-written examples, marked `"fixture": true` |
| sentinel | `scripts/demo/review-harness/data/sentinel.json` | `eval/demo_sentinel_moment_test.ts` with `DEMO_REVIEW_DUMP`: the alert filed from the 3 fictional reports |

Reading a path: `ladder[key=tower].fill.mean` is the `fill.mean` of the one element of
`ladder` whose `key` is `tower`; a selector that matches no element, or two, fails.
`a - b` and `a / b` combine two paths. A selector key may be nested with `/` (`decision/action=reserve`). Steps in `As`: `x100`, `1dp`, `2dp`, `int`
(rounded, with thousands commas), `round`, `words` (8 becomes "eight"), `count`,
`minus1`, `neg`, `one_minus`, `prefix(word)`, `scores` and `field(name)` (a plan test's scores), and three
that check instead of print: `above(x)`, `at_least(x)`, `if(value)`.

When the study is run again and a number moves, the test names the row; change the
sentence in `scripts/demo_video/control_tower/script.md` (and here), and record that shot again.

## The video (`scripts/demo_video/control_tower/script.md`)

`V-<shot>.<n>`. A row quotes one line of the shot: its voice, a box, a card, the week or
the score in the band. A number shown in two shots has a row in each. The firms are named
as the study names them (`names` in `control-tower.json`): Kestrel is `S-MCU`, Orrin is
`S-MCU2`, Neckar is `S-PRINT`, the assembly customer is `C-ASSEMBLY`, the Service customer
is `C-SERVICE`; the microcontroller is `M-MCU`, the product label `M-LABEL`. In the trace
the Supply agent is `procurement`, the Fulfillment agent `sales`, the Approval agent
`finance`, the Orchestrator agent `orchestrator`.

The rows whose source is `llm` quote the example answers (no language model has been
recorded yet; the file is marked `"fixture": true` and the shots say "example"). When
the answers are recorded, those rows are checked against the recording and fail if the
script still shows the example's numbers.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| V-O2.1 | stops for 16 weeks | 16 | study | `events.outage.weeks` | `text` |
| V-O2.2 | orders 80 % more | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-O3.1 | This company faces a bad quarter. Its microcontroller supplier stops for 16 weeks, and its key customer orders 80 % more. | 16 | study | `events.outage.weeks` | `text` |
| V-O3.2 | This company faces a bad quarter. Its microcontroller supplier stops for 16 weeks, and its key customer orders 80 % more. | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-O4.1 | Without help, almost a quarter of its orders are lost. | almost a quarter | study | `ladder[key=static].fill.mean` | `one_minus > above(0.24)` |
| V-P1.1 | Fill rate is the share of orders delivered on time. With its usual plan, this company delivers 75.8 % of them. | 75.8 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V-P1.2 | **Week 22** and **week 26**: warnings arrive. | 22 | study | `events.supply_warning.week` | `text` |
| V-P1.3 | **Week 22** and **week 26**: warnings arrive. | 26 | study | `events.demand_forecast.week` | `text` |
| V-P1.4 | **Week 30**: Kestrel stops for 16 weeks. | 30 | study | `events.outage.from_week` | `text` |
| V-P1.5 | **Week 30**: Kestrel stops for 16 weeks. | 16 | study | `events.outage.weeks` | `text` |
| V-P1.6 | **Week 34**: the assembly customer orders 80 % more. | 34 | study | `events.surge.from_week` | `text` |
| V-P1.7 | **Week 34**: the assembly customer orders 80 % more. | 80 | study | `events.surge.factor` | `minus1 > x100 > round > text` |
| V-P2.1 | Orders it cannot deliver are lost sales: 136,362 euros. And the key customer, the one it can least afford to disappoint, is left short. | 136,362 | study | `ladder[key=static].lost_sales.mean` | `int` |
| V-P2.2 | 75.8 % | 75.8 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| V-P2.3 | The assembly customer, the key customer, gets **77.6 %** of its orders. | 77.6 | study | `ladder[key=static].key_fill_observed.mean` | `x100 > 1dp` |
| V-P2.4 | Weeks 30 to 45 | 30 | study | `events.outage.from_week` | `text` |
| V-P2.5 | Weeks 30 to 45 | 45 | study | `events.outage.to_week` | `text` |
| V-A1.1 | Before anything happens, the simulator removes each supplier in turn and measures the loss. A small part costs most: the product label, with 16,427 euros per outage. | 16,427 | study | `nexus[target=M-LABEL].average_loss` | `int` |
| V-A1.2 | 10 | 10 | trace | `weeks[week=10].records[node=finance,rationale=prep_funded].week` | `text` |
| V-A1.3 | 92.4 % | 92.4 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-A1.4 | The **product label** and its only supplier, **Neckar**: €16,427 per outage, more than any other. | 16,427 | study | `nexus[target=S-PRINT].average_loss` | `int` |
| V-A1.5 | The **product label** and its only supplier, **Neckar**: €16,427 per outage, more than any other. | more than any other | study | `nexus[rank=1].average_loss - nexus[rank=3].average_loss` | `above(0)` |
| V-A2.1 | Safety stock is extra parts kept in reserve. The Approval agent has 5,000 euros for it, enough for every part. Alone, this delivers no extra order, and it costs 3,183 euros. | 5,000 | study | `preparedness_budget` | `int` |
| V-A2.2 | Safety stock is extra parts kept in reserve. The Approval agent has 5,000 euros for it, enough for every part. Alone, this delivers no extra order, and it costs 3,183 euros. | 3,183 | study | `ladder[key=prepare].d_net_revenue.mean` | `neg > int` |
| V-A2.3 | Safety stock is extra parts kept in reserve. The Approval agent has 5,000 euros for it, enough for every part. Alone, this delivers no extra order, and it costs 3,183 euros. | delivers no extra order | study | `ladder[key=prepare].d_fill.identical` | `if(true)` |
| V-A2.4 | 10 | 10 | trace | `weeks[week=10].records[node=finance,rationale=prep_funded].week` | `text` |
| V-A2.5 | 92.4 % | 92.4 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-A2.6 | Orders delivered on time stay at **92.4 %**. | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-A2.7 | Preparing costs €3,183. It is insurance, and alone it delivers no extra order. | 3,183 | study | `ladder[key=prepare].d_net_revenue.mean` | `neg > int` |
| V-A2.8 | It reserves 67 units a week of backup capacity for the **microcontroller**. | 67 | trace | `weeks[week=10].records[node=finance,rationale=msg_accept,decision/action=reserve].decision.units` | `round > text` |
| V-S1.1 | Week 22. News reports say a strike is coming at a firm that supplies Kestrel: a disruption in the making. | 22 | study | `events.supply_warning.week` | `text` |
| V-S1.2 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S1.3 | Workers at Tavora Castings voted to strike. The union says the walkout begins in 8 weeks. | 8 | study | `events.outage.from_week - events.supply_warning.week` | `text` |
| V-S2.1 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-S2.2 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S2.3 | 3 reports agree, so the strike counts as verified. | 3 | sentinel | `alert.payload.event.sources` | `count > text` |
| V-S2B.1 | 22 | 22 | llm | `entries[id=risk-22].week` | `text` |
| V-S2B.2 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-S2B.3 | It reaches Kestrel, starts in 8 weeks and lasts 10 to 18 weeks. | 8 | llm | `entries[id=risk-22].parsed.onset_weeks` | `text` |
| V-S2B.4 | It reaches Kestrel, starts in 8 weeks and lasts 10 to 18 weeks. | 10 | llm | `entries[id=risk-22].parsed.duration_weeks_low` | `text` |
| V-S2B.5 | It reaches Kestrel, starts in 8 weeks and lasts 10 to 18 weeks. | 18 | llm | `entries[id=risk-22].parsed.duration_weeks_high` | `text` |
| V-S3.1 | In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast. | 26 | study | `events.demand_forecast.week` | `text` |
| V-S3.2 | In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast. | 8 | study | `events.demand_forecast.weeks_ahead` | `text` |
| V-S3.3 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-S3.4 | 28 | 28 | trace | `weeks[week=28].records[node=customers:key,rationale=msg_inform].week` | `text` |
| V-S3.5 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R1.1 | 22 | 22 | llm | `entries[id=lead-22].week` | `text` |
| V-R1.2 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R1.3 | The strategy scored less than the plan in force, so the rules' plan stayed. | scored less | study | `llm_strategist.worlds[key=perfect storm].briefed_replication_test.22.plan_in_force_score - llm_strategist.worlds[key=perfect storm].briefed_replication_test.22.strategy_score` | `above(0)` |
| V-R1.4 | The weekly plans are tested too: in weeks 24 and 25 the test chose the cautious plan. | 24 | trace | `weeks[week=24].records[node=orchestrator,rationale=plan_rehearsed].week` | `text` |
| V-R1.5 | The weekly plans are tested too: in weeks 24 and 25 the test chose the cautious plan. | 25 | trace | `weeks[week=25].records[node=orchestrator,rationale=plan_rehearsed].week` | `text` |
| V-R1.6 | The weekly plans are tested too: in weeks 24 and 25 the test chose the cautious plan. | cautious | trace | `weeks[week=24].records[node=orchestrator,rationale=plan_rehearsed].decision.committed` | `text` |
| V-R2.1 | With 8 weeks of warning, the Supply agent stocks up. In week 30 Kestrel stops, and the plant runs on the stock it built. | 8 | study | `events.outage.from_week - events.supply_warning.week` | `text` |
| V-R2.2 | With 8 weeks of warning, the Supply agent stocks up. In week 30 Kestrel stops, and the plant runs on the stock it built. | 30 | study | `events.outage.from_week` | `text` |
| V-R2.3 | 22 | 22 | study | `events.supply_warning.week` | `text` |
| V-R2.4 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R2.5 | Week 22: the Supply agent books 300 units at Orrin, the backup supplier. | 22 | trace | `weeks[week=22].records[node=procurement,rationale=msg_accept].week` | `text` |
| V-R2.6 | Week 22: the Supply agent books 300 units at Orrin, the backup supplier. | 300 | trace | `weeks[week=22].records[node=procurement,rationale=msg_accept].decision.units` | `round > text` |
| V-R2.7 | Weeks 23 to 27: it buys extra from Kestrel while Kestrel still delivers. | 23 | trace | `weeks[week=23].records[node=procurement,rationale=msg_accept,decision/units=376.957].week` | `text` |
| V-R2.8 | Weeks 23 to 27: it buys extra from Kestrel while Kestrel still delivers. | 27 | trace | `weeks[week=27].records[node=procurement,rationale=msg_accept].week` | `text` |
| V-R2.9 | Week 30: Kestrel stops. The Supply agent proposes 0 purchases: the plant runs on its stock. | 30 | study | `events.outage.from_week` | `text` |
| V-R2.10 | Week 30: Kestrel stops. The Supply agent proposes 0 purchases: the plant runs on its stock. | 0 | trace | `weeks[week=30].records[node=procurement,rationale=msg_propose].decision.actions` | `text` |
| V-R3.1 | 30 | 30 | study | `events.outage.from_week` | `text` |
| V-R3.2 | 31 | 31 | trace | `weeks[week=31].records[node=production,rationale=msg_request].week` | `text` |
| V-R3.3 | 92.4 % | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-R3.4 | 97.1 % | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-R3.5 | Week 30: the Fulfillment agent asks customers to take 38 units early. | 30 | trace | `weeks[week=30].records[node=sales,rationale=orders_pulled_in].week` | `text` |
| V-R3.6 | Week 30: the Fulfillment agent asks customers to take 38 units early. | 38 | trace | `weeks[week=30].records[node=sales,rationale=orders_pulled_in].decision.units` | `round > text` |
| V-R3.7 | Week 31: the Production agent asks for 25 units of overtime. | 31 | trace | `weeks[week=31].records[node=production,rationale=msg_request].week` | `text` |
| V-R3.8 | Week 31: the Production agent asks for 25 units of overtime. | 25 | trace | `weeks[week=31].records[node=production,rationale=msg_request].decision.extra_units` | `round > text` |
| V-R3.9 | With overtime, **97.1 %** of orders are delivered on time. | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-R3.10 | Yes, week 23: 2 purchases, **€468**. | 23 | trace | `weeks[week=23].records[node=finance,rationale=msg_accept].week` | `text` |
| V-R3.11 | Yes, week 23: 2 purchases, **€468**. | 2 | trace | `weeks[week=23].records[node=finance,rationale=msg_accept].decision.approved` | `text` |
| V-R3.12 | Yes, week 23: 2 purchases, **€468**. | 468 | trace | `weeks[week=23].records[node=finance,rationale=msg_accept].decision.spend` | `int` |
| V-R3.13 | No, weeks 24 and 25: extra stock, over the budget. | 24 | trace | `weeks[week=24].week` | `text` |
| V-R3.14 | No, weeks 24 and 25: extra stock, over the budget. | 25 | trace | `weeks[week=25].week` | `text` |
| V-R4.1 | 31 | 31 | trace | `weeks[week=31].week` | `text` |
| V-R4.2 | 97.1 % | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-R5.1 | Week 37. A rival buyer pays a premium for most of Orrin's spare capacity. The Supply agent does not outbid it: it books what the rival leaves. | 37 | trace | `weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].week` | `text` |
| V-R5.2 | Week 37. A rival buyer pays a premium for most of Orrin's spare capacity. The Supply agent does not outbid it: it books what the rival leaves. | most of | trace | `weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].decision.contested_units / weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].decision.spare_units` | `above(0.5)` |
| V-R5.3 | 31 | 31 | trace | `weeks[week=31].week` | `text` |
| V-R5.4 | 97.1 % | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-R5.5 | Orrin has 300 units free. A rival buyer wants 200 of them and pays 40 % more. | 300 | trace | `weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].decision.spare_units` | `text` |
| V-R5.6 | Orrin has 300 units free. A rival buyer wants 200 of them and pays 40 % more. | 200 | trace | `weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].decision.contested_units` | `text` |
| V-R5.7 | Orrin has 300 units free. A rival buyer wants 200 of them and pays 40 % more. | 40 | trace | `weeks[week=37].records[node=supplier:S-MCU2,rationale=msg_propose].decision.market_premium_pct` | `text` |
| V-R5.8 | The Supply agent books what the rival leaves: 70 units in week 37, then 100 a week, with a bid of 0 % above the usual price. | 70 | trace | `weeks[week=37].records[node=procurement,rationale=msg_accept].decision.units` | `round > text` |
| V-R5.9 | The Supply agent books what the rival leaves: 70 units in week 37, then 100 a week, with a bid of 0 % above the usual price. | 37 | trace | `weeks[week=37].records[node=procurement,rationale=msg_accept].week` | `text` |
| V-R5.10 | The Supply agent books what the rival leaves: 70 units in week 37, then 100 a week, with a bid of 0 % above the usual price. | 100 | trace | `weeks[week=38].records[node=procurement,rationale=msg_accept].decision.units` | `text` |
| V-R5.11 | The Supply agent books what the rival leaves: 70 units in week 37, then 100 a week, with a bid of 0 % above the usual price. | 0 | trace | `weeks[week=38].records[node=procurement,rationale=msg_accept].decision.bid_pct` | `text` |
| V-V1.1 | In week 38 there is not enough for everyone. The Fulfillment agent asks customers to wait 4 weeks, and the Service customer agrees. | 38 | trace | `weeks[week=38].records[node=customer:C-SERVICE,rationale=msg_accept].week` | `text` |
| V-V1.2 | In week 38 there is not enough for everyone. The Fulfillment agent asks customers to wait 4 weeks, and the Service customer agrees. | 4 | trace | `weeks[week=38].records[node=sales,rationale=msg_cfp].decision.weeks` | `text` |
| V-V1.3 | 37 | 37 | trace | `weeks[week=37].week` | `text` |
| V-V1.4 | 97.1 % | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-V1.5 | 100.0 % | 100.0 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-V1.6 | The Service customer agrees to take 9 control units 4 weeks later: week 42, not week 38. | 9 | trace | `weeks[week=38].records[node=customer:C-SERVICE,rationale=msg_accept].decision.units` | `round > text` |
| V-V1.7 | The Service customer agrees to take 9 control units 4 weeks later: week 42, not week 38. | 42 | trace | `weeks[week=38].records[node=customer:C-SERVICE,rationale=msg_accept].decision.to_week` | `text` |
| V-V2.1 | The Approval agent refused a purchase in week 24. For such a conflict an LLM drafts the options, and a person decides. | 24 | trace | `weeks[week=24].week` | `text` |
| V-V2.2 | 100.0 % | 100.0 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-E1.1 | Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here. | 92.4 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| V-E1.2 | Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here. | Preparing alone adds nothing | study | `ladder[key=prepare].d_fill.identical` | `if(true)` |
| V-E1.3 | Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here. | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| V-E1.4 | Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here. | 100.0 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| V-E1.5 | Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here. | changes nothing here | study | `ladder[key=tower].d_net_revenue.significant` | `if(false)` |
| V-E1.6 | Earlier agents **92.4 %**, + Prepare **92.4 %**, + Overtime **97.1 %**, + Move orders **100.0 %**, + Test before acting **100.0 %**. | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| V-E1.7 | Earlier agents **92.4 %**, + Prepare **92.4 %**, + Overtime **97.1 %**, + Move orders **100.0 %**, + Test before acting **100.0 %**. | 100.0 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E2.1 | After every cost, that is 119,896 euros more than the usual plan. The LLM strategist's result is not recorded yet. | 119,896 | study | `end_to_end.vs_static.net_revenue.mean` | `int` |
| V-E2.2 | 100.0 % | 100.0 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E3.1 | 100.0 % | 100.0 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| V-E3.2 | With the same €5,000, aiming by the stress test or by the biggest spend gives the same result. | 5,000 | study | `budgets[budget=5000].budget` | `int` |
| V-E3.3 | With the same €5,000, aiming by the stress test or by the biggest spend gives the same result. | the same result | study | `budgets[budget=5000].d_net_revenue.identical` | `if(true)` |
| V-E3.4 | If the warning is wrong, the agents cost €6,883 more than the earlier agents. | 6,883 | study | `worlds[key=false alarm].d_net_revenue.mean` | `neg > int` |

The score in the band is the study's ladder: 75.8 % (the usual plan), 92.4 % (agents that
only react), 97.1 % (with overtime) and 100.0 % (with customer orders moved). The step
"+ Prepare" fills the same orders as the step before it, so the score does not move in
the Prepare and Sense shots, and shot A2 says so; the last step, testing plans first,
also leaves it at 100.0 %. What the video says in words and no row can hold as a number:
nothing is refused in week 10 (the trace has no refusal that week), and the refusals of
weeks 24 and 25 are the only ones in the recorded run. Shot R4's answer and shot V2's
options are written at recording time by the product and are not in this table; their
`TO CHECK` notes say what to read on screen.

## The paper

`P<sentence>.<n>`: the sentences the demonstration paper may state about the study.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| P1.1 | Against a static plan, the full agent set raises net revenue by €119,896 (±€6,096; 95 % interval, 12 paired replications), from €426,990 to €546,886. | 119,896 | study | `end_to_end.vs_static.net_revenue.mean` | `int` |
| P1.2 | Against a static plan, the full agent set raises net revenue by €119,896 (±€6,096; 95 % interval, 12 paired replications), from €426,990 to €546,886. | 6,096 | study | `end_to_end.vs_static.net_revenue.half_width` | `int` |
| P1.3 | Against a static plan, the full agent set raises net revenue by €119,896 (±€6,096; 95 % interval, 12 paired replications), from €426,990 to €546,886. | 12 | study | `replications` | `text` |
| P1.4 | Against a static plan, the full agent set raises net revenue by €119,896 (±€6,096; 95 % interval, 12 paired replications), from €426,990 to €546,886. | 426,990 | study | `ladder[key=static].net_revenue.mean` | `int` |
| P1.5 | Against a static plan, the full agent set raises net revenue by €119,896 (±€6,096; 95 % interval, 12 paired replications), from €426,990 to €546,886. | 546,886 | study | `ladder[key=tower].net_revenue.mean` | `int` |
| P2.1 | Order fill rises from 75.8 % to 100.0 %, and the key customer's from 77.6 % to 100.0 %. | 75.8 | study | `ladder[key=static].fill.mean` | `x100 > 1dp` |
| P2.2 | Order fill rises from 75.8 % to 100.0 %, and the key customer's from 77.6 % to 100.0 %. | 100.0 | study | `ladder[key=tower].fill.mean` | `x100 > 1dp` |
| P2.3 | Order fill rises from 75.8 % to 100.0 %, and the key customer's from 77.6 % to 100.0 %. | 77.6 | study | `ladder[key=static].key_fill_observed.mean` | `x100 > 1dp` |
| P2.4 | Order fill rises from 75.8 % to 100.0 %, and the key customer's from 77.6 % to 100.0 %. | 100.0 | study | `ladder[key=tower].key_fill.mean` | `x100 > 1dp` |
| P3.1 | Lost sales fall from €136,362 to €23. | 136,362 | study | `ladder[key=static].lost_sales.mean` | `int` |
| P3.2 | Lost sales fall from €136,362 to €23. | 23 | study | `ladder[key=tower].lost_sales.mean` | `int` |
| P4.1 | Against the earlier agents alone, the full set adds €28,276 (±€2,280) of net revenue and cuts lost sales by a further €43,116 (±€2,935). | 28,276 | study | `end_to_end.vs_agents_v1.net_revenue.mean` | `int` |
| P4.2 | Against the earlier agents alone, the full set adds €28,276 (±€2,280) of net revenue and cuts lost sales by a further €43,116 (±€2,935). | 2,280 | study | `end_to_end.vs_agents_v1.net_revenue.half_width` | `int` |
| P4.3 | Against the earlier agents alone, the full set adds €28,276 (±€2,280) of net revenue and cuts lost sales by a further €43,116 (±€2,935). | 43,116 | study | `end_to_end.vs_agents_v1.lost_sales.mean` | `neg > int` |
| P4.4 | Against the earlier agents alone, the full set adds €28,276 (±€2,280) of net revenue and cuts lost sales by a further €43,116 (±€2,935). | 2,935 | study | `end_to_end.vs_agents_v1.lost_sales.half_width` | `int` |
| P5.1 | The stress test ranks the product label and its supplier Neckar first, at €16,427 of loss per outage, ahead of the gasket and the plastic shell at €15,866 each; the microcontroller, which has a backup supplier, is not among the 6 targets it ranks first. | 16,427 | study | `nexus[target=M-LABEL].average_loss` | `int` |
| P5.2 | The stress test ranks the product label and its supplier Neckar first, at €16,427 of loss per outage, ahead of the gasket and the plastic shell at €15,866 each; the microcontroller, which has a backup supplier, is not among the 6 targets it ranks first. | 16,427 | study | `nexus[target=S-PRINT].average_loss` | `int` |
| P5.3 | The stress test ranks the product label and its supplier Neckar first, at €16,427 of loss per outage, ahead of the gasket and the plastic shell at €15,866 each; the microcontroller, which has a backup supplier, is not among the 6 targets it ranks first. | 15,866 | study | `nexus[target=M-SEAL].average_loss` | `int` |
| P5.4 | The stress test ranks the product label and its supplier Neckar first, at €16,427 of loss per outage, ahead of the gasket and the plastic shell at €15,866 each; the microcontroller, which has a backup supplier, is not among the 6 targets it ranks first. | 15,866 | study | `nexus[target=M-SHELL].average_loss` | `int` |
| P5.5 | The stress test ranks the product label and its supplier Neckar first, at €16,427 of loss per outage, ahead of the gasket and the plastic shell at €15,866 each; the microcontroller, which has a backup supplier, is not among the 6 targets it ranks first. | 6 | study | `nexus` | `count > text` |
| P6.1 | With the same €5,000, the stress test's order and the spend order both fill 92.4 % of orders, and their net revenue is identical. | 5,000 | study | `budgets[budget=5000].budget` | `int` |
| P6.2 | With the same €5,000, the stress test's order and the spend order both fill 92.4 % of orders, and their net revenue is identical. | 92.4 | study | `budgets[budget=5000].nexus.fill.mean` | `x100 > 1dp` |
| P6.3 | With the same €5,000, the stress test's order and the spend order both fill 92.4 % of orders, and their net revenue is identical. | 92.4 | study | `budgets[budget=5000].volume.fill.mean` | `x100 > 1dp` |
| P6.4 | With the same €5,000, the stress test's order and the spend order both fill 92.4 % of orders, and their net revenue is identical. | identical | study | `budgets[budget=5000].d_net_revenue.identical` | `if(true)` |
| P7.1 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | 2,500 | study | `budgets[budget=2500].budget` | `int` |
| P7.2 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | 136 | study | `budgets[budget=2500].d_net_revenue.mean` | `int` |
| P7.3 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | 78 | study | `budgets[budget=2500].d_net_revenue.half_width` | `int` |
| P7.4 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | the same orders filled | study | `budgets[budget=2500].d_fill.identical` | `if(true)` |
| P7.5 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | 10,000 | study | `budgets[budget=10000].budget` | `int` |
| P7.6 | At €2,500 the difference is €136 (±€78), with the same orders filled; at €10,000 the two orders are again identical. | identical | study | `budgets[budget=10000].d_net_revenue.identical` | `if(true)` |
| P8.1 | Preparing alone fills the same orders (92.4 % before and after) and costs €3,183 (±€147) of net revenue. | fills the same orders | study | `ladder[key=prepare].d_fill.identical` | `if(true)` |
| P8.2 | Preparing alone fills the same orders (92.4 % before and after) and costs €3,183 (±€147) of net revenue. | 92.4 | study | `ladder[key=agents_v1].fill.mean` | `x100 > 1dp` |
| P8.3 | Preparing alone fills the same orders (92.4 % before and after) and costs €3,183 (±€147) of net revenue. | 92.4 | study | `ladder[key=prepare].fill.mean` | `x100 > 1dp` |
| P8.4 | Preparing alone fills the same orders (92.4 % before and after) and costs €3,183 (±€147) of net revenue. | 3,183 | study | `ladder[key=prepare].d_net_revenue.mean` | `neg > int` |
| P8.5 | Preparing alone fills the same orders (92.4 % before and after) and costs €3,183 (±€147) of net revenue. | 147 | study | `ladder[key=prepare].d_net_revenue.half_width` | `int` |
| P9.1 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | 22,391 | study | `ladder[key=internal].d_net_revenue.mean` | `int` |
| P9.2 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | 9,291 | study | `ladder[key=revenue].d_net_revenue.mean` | `int` |
| P9.3 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | 97.1 | study | `ladder[key=internal].fill.mean` | `x100 > 1dp` |
| P9.4 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | 100.0 | study | `ladder[key=revenue].fill.mean` | `x100 > 1dp` |
| P9.5 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | significant | study | `ladder[key=internal].d_net_revenue.significant` | `if(true)` |
| P9.6 | Overtime (+€22,391) and moving customer orders (+€9,291) raise fill to 97.1 % and 100.0 %, and both revenue effects are significant. | significant | study | `ladder[key=revenue].d_net_revenue.significant` | `if(true)` |
| P10.1 | Testing each plan first changes net revenue by −€223 (±€226), which is not significant: 32.8 tests per run, of which 1.5 change the plan. | 223 | study | `ladder[key=tower].d_net_revenue.mean` | `neg > int` |
| P10.2 | Testing each plan first changes net revenue by −€223 (±€226), which is not significant: 32.8 tests per run, of which 1.5 change the plan. | 226 | study | `ladder[key=tower].d_net_revenue.half_width` | `int` |
| P10.3 | Testing each plan first changes net revenue by −€223 (±€226), which is not significant: 32.8 tests per run, of which 1.5 change the plan. | not significant | study | `ladder[key=tower].d_net_revenue.significant` | `if(false)` |
| P10.4 | Testing each plan first changes net revenue by −€223 (±€226), which is not significant: 32.8 tests per run, of which 1.5 change the plan. | 32.8 | study | `ladder[key=tower].activity.rehearsals` | `1dp` |
| P10.5 | Testing each plan first changes net revenue by −€223 (±€226), which is not significant: 32.8 tests per run, of which 1.5 change the plan. | 1.5 | study | `ladder[key=tower].activity.plans_switched` | `1dp` |
| P11.1 | In a false alarm the full set earns €6,883 (±€155) less than the earlier agents, and in a calm quarter €7,338 (±€115) less. | 6,883 | study | `worlds[key=false alarm].d_net_revenue.mean` | `neg > int` |
| P11.2 | In a false alarm the full set earns €6,883 (±€155) less than the earlier agents, and in a calm quarter €7,338 (±€115) less. | 155 | study | `worlds[key=false alarm].d_net_revenue.half_width` | `int` |
| P11.3 | In a false alarm the full set earns €6,883 (±€155) less than the earlier agents, and in a calm quarter €7,338 (±€115) less. | 7,338 | study | `worlds[key=calm].d_net_revenue.mean` | `neg > int` |
| P11.4 | In a false alarm the full set earns €6,883 (±€155) less than the earlier agents, and in a calm quarter €7,338 (±€115) less. | 115 | study | `worlds[key=calm].d_net_revenue.half_width` | `int` |
| P12.1 | With the supply disruption alone the earlier agents already fill 100.0 % of orders and the full set earns €6,880 (±€213) less; with the demand surge alone it adds €28,642 (±€2,382). | 100.0 | study | `worlds[key=supply only].fill.v1_agents.mean` | `x100 > 1dp` |
| P12.2 | With the supply disruption alone the earlier agents already fill 100.0 % of orders and the full set earns €6,880 (±€213) less; with the demand surge alone it adds €28,642 (±€2,382). | 6,880 | study | `worlds[key=supply only].d_net_revenue.mean` | `neg > int` |
| P12.3 | With the supply disruption alone the earlier agents already fill 100.0 % of orders and the full set earns €6,880 (±€213) less; with the demand surge alone it adds €28,642 (±€2,382). | 213 | study | `worlds[key=supply only].d_net_revenue.half_width` | `int` |
| P12.4 | With the supply disruption alone the earlier agents already fill 100.0 % of orders and the full set earns €6,880 (±€213) less; with the demand surge alone it adds €28,642 (±€2,382). | 28,642 | study | `worlds[key=demand only].d_net_revenue.mean` | `int` |
| P12.5 | With the supply disruption alone the earlier agents already fill 100.0 % of orders and the full set earns €6,880 (±€213) less; with the demand surge alone it adds €28,642 (±€2,382). | 2,382 | study | `worlds[key=demand only].d_net_revenue.half_width` | `int` |
| P13.1 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 12 | study | `replications` | `text` |
| P13.2 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 80 | study | `horizon_weeks` | `text` |
| P13.3 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 2027 | study | `seed` | `text` |
| P13.4 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 0.8.3 | study | `engine_version` | `text` |
| P13.5 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 10 | study | `measured_weeks.from` | `text` |
| P13.6 | Each plan is run for 12 paired replications of 80 weeks (seed 2027, engine 0.8.3); weeks 10 to 74 are measured. | 74 | study | `measured_weeks.to` | `text` |
| P14.1 | The conversation shown is replication 7 of 12, which filled 100.0 % of orders. | 7 | trace | `replication` | `text` |
| P14.2 | The conversation shown is replication 7 of 12, which filled 100.0 % of orders. | 12 | trace | `of_replications` | `text` |
| P14.3 | The conversation shown is replication 7 of 12, which filled 100.0 % of orders. | 100.0 | trace | `this_replication.fill` | `x100 > 1dp` |
| P15.1 | In the conversation shown, the weekly plan is first tested in week 22, and the test changes it in weeks 24 and 25, to the cautious plan. | 22 | trace | `weeks[week=22].records[node=orchestrator,rationale=plan_rehearsed].week` | `text` |
| P15.2 | In the conversation shown, the weekly plan is first tested in week 22, and the test changes it in weeks 24 and 25, to the cautious plan. | 24 | trace | `weeks[week=24].records[node=orchestrator,rationale=plan_rehearsed].week` | `text` |
| P15.3 | In the conversation shown, the weekly plan is first tested in week 22, and the test changes it in weeks 24 and 25, to the cautious plan. | 25 | trace | `weeks[week=25].records[node=orchestrator,rationale=plan_rehearsed].week` | `text` |
| P15.4 | In the conversation shown, the weekly plan is first tested in week 22, and the test changes it in weeks 24 and 25, to the cautious plan. | cautious | trace | `weeks[week=24].records[node=orchestrator,rationale=plan_rehearsed].decision.committed` | `text` |
| P15.5 | In the conversation shown, the weekly plan is first tested in week 22, and the test changes it in weeks 24 and 25, to the cautious plan. | cautious | trace | `weeks[week=25].records[node=orchestrator,rationale=plan_rehearsed].decision.committed` | `text` |

## The replay

`R<sentence>.<n>`: what the paper and the screen say about replaying the quarter on the platform.

| # | Sentence | Says | Source | Path | As |
|---|---|---|---|---|---|
| R1.1 | Replayed through the platform's own data path, the usual plan fills 70.69 % of orders and the full set 100.00 %. | 70.69 | replay | `arms[key=static].fill.mean` | `x100 > 2dp` |
| R1.2 | Replayed through the platform's own data path, the usual plan fills 70.69 % of orders and the full set 100.00 %. | 100.00 | replay | `arms[key=tower].fill.mean` | `x100 > 2dp` |
| R2.1 | A replay measures 52 weeks and differs from the study in four declared ways. | 52 | replay | `measured_weeks` | `text` |
| R2.2 | A replay measures 52 weeks and differs from the study in four declared ways. | four | replay | `differences_from_study` | `count > words` |
| R3.1 | In a replay, testing plans first adds €23 (±€42) of net revenue, which is not significant. | 23 | replay | `arms[key=tower].net_vs_previous.mean` | `int` |
| R3.2 | In a replay, testing plans first adds €23 (±€42) of net revenue, which is not significant. | 42 | replay | `arms[key=tower].net_vs_previous.half_width` | `int` |
| R3.3 | In a replay, testing plans first adds €23 (±€42) of net revenue, which is not significant. | not significant | replay | `arms[key=tower].net_vs_previous.significant` | `if(false)` |
