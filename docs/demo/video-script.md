# The four-minute video: script

The single source for the video of `/demo/control-tower`. The recorder
(`scripts/demo/record-demo.mjs`) reads the timecodes from this file, the captions
(`docs/demo/video-captions.srt`) are generated from the voice-over below, and
`docs/demo/claims.md` ties every number spoken here to the study's data. To change a
word, change it here and run `npm run demo:captions`; to change what happens on screen
in a beat, change that beat's action in `scripts/demo/record-demo.mjs`.

**Format (parsed, so keep it):** each beat is a `## Beat N · m:ss–m:ss · title` heading,
a `**Screen:**` paragraph and a `**Voice (N words):**` paragraph. The word count in the
heading of the voice paragraph is checked against the text, and the text must fit its
beat at 150 words a minute (`src/lib/sim/__tests__/demoVideoScript.test.ts`).

Numbers are spoken as written: "73.7 percent", "89,378 euros". The conversation shown is
one recorded run (number 4 of 12, the one closest to the average); the brief's draft
said customer R1 waits three weeks, and in the recorded run it is four (week 37 to week
41), so the script says four.

Total: 4:00. Voice: 542 words, about 136 a minute.

## Beat 1 · 0:00–0:25 · The threat

**Screen:** The top of the page: the title "One bad quarter", the network picture and the quarter's timeline. The week marker moves along the timeline to the two warnings and then to the week Supplier A stops.

**Voice (58 words):** This is a mid-sized manufacturer. It makes three products from parts it buys from five suppliers, and it sells to three customers. Customer K is the one it cannot afford to let down. In the coming quarter its main supplier will stop for sixteen weeks, and K will order eighty percent more. Today, nobody in the company knows.

## Beat 2 · 0:25–0:50 · Without help

**Screen:** The box "Without help, the company keeps its usual plan": the three large numbers, then the weekly line of orders filled as it falls.

**Voice (55 words):** With its usual plan, the company fills 73.7 percent of its orders. More than a quarter of what customers asked for never arrives. It loses 89,378 euros of sales. And customer K, the most important one, gets only 72.3 percent of its orders. Watch the line: a few weeks after the supplier stops, deliveries collapse.

## Beat 3 · 0:50–1:20 · Step 1, prepare

**Screen:** The four steps, with the play control at week 15 and the card "Prepare" lit. Then the conversation for Prepare: the ranking, the booked backup capacity, and the safety stock finance could not fund.

**Voice (70 words):** Now give each department an agent. Step one, prepare. Before any warning, the network analyst asks the simulator a question: what can this company least afford to lose? The stress test answers: part mA and Supplier A. Losing either one costs 17,574 euros, more than anything else. So finance spends a budget of 1,000 euros there first, not on the biggest spend. That alone adds 13,849 euros of net revenue.

## Beat 4 · 1:20–1:50 · Step 2, sense

**Screen:** The play control moves to week 22 and the card "Sense" lights; the chart of orders filled draws up to that week. Halfway through, the week moves to 26.

**Voice (65 words):** Step two, sense. In week 22 a warning arrives: trouble at a firm further up the chain. The risk manager traces it to Supplier A, eight weeks before A stops. In week 26, customer K says it will order much more. Sales hears it eight weeks early, because K confirms its orders ahead. The company now knows what is coming, and what it will hit.

## Beat 5 · 1:50–2:30 · Step 3, respond

**Screen:** Week 30, the card "Respond" lit. The conversation for Respond opens at week 30: Supplier B's offer, procurement's bid, the 100 units Supplier B confirms, the 61 drawn from the capacity reserved in advance, finance's approval. It stays open for the beat.

**Voice (97 words):** Step three, respond. In week 30, Supplier A stops. Here is the agents' own conversation. Supplier B can spare 220 units, but a rival buyer wants 120 of them. Procurement offers a 41 percent premium, just above the market, and Supplier B confirms 100 units, on top of the 61 a week reserved in advance. Finance approves only what pays back: here, 924 euros. Production asks for overtime, and gets it. Finance also says no: earlier, it refused safety stock for part mC, because the budget was used up. Every yes and every no is written down.

## Beat 6 · 2:30–2:55 · Step 4, recover

**Screen:** Week 37, the card "Recover" lit, with its messages: sales asks customer R1 to wait, R1 agrees, customer K takes a delivery early. The chart switches to customer K's orders.

**Voice (54 words):** Step four, recover. Parts are still short, and customer K is ordering more. So sales asks a smaller customer, R1, to take 12 units four weeks later. R1 agrees: week 41 instead of week 37. K is served first, and takes some deliveries early. With all four steps, 98.8 percent of orders are filled.

## Beat 7 · 2:55–3:15 · The rule: test before acting

**Screen:** The conversation for "The rule: test before acting" at week 30: three plans tried, with what each earned in the test, and the plan the agents went with.

**Voice (47 words):** And one rule runs through every week: test before acting. The planning lead tries the plan and two alternatives in a copy of the simulator. In week 30 the bolder plan scores 119,163 euros against 116,492, so the agents switch. That happens about five times per run.

## Beat 8 · 3:15–3:40 · The result

**Screen:** The result: the three large numbers, then the ladder, one row per step, with its bars and what each step added.

**Voice (54 words):** The result, one step at a time. The usual plan fills 73.7 percent. One central planner, 86.7. The earlier agents, 93. With all four steps and the rule, 99.8 percent, and customer K gets 99.9. After paying for every buffer, fee, premium and discount, that is 83,813 euros more net revenue: plus 33 percent.

## Beat 9 · 3:40–3:55 · The sceptic's questions

**Screen:** The three questions: the same budget aimed two ways, and the false alarm.

**Voice (32 words):** Is it just more money? No: the same 1,000 euros, aimed by the stress test, earns 10,973 euros more. And if the warning is wrong? In a false alarm, preparing costs nothing.

## Beat 10 · 3:55–4:00 · Closing card

**Screen:** A plain card: "SuReSuite", the line below, and where to try it (`/demo/control-tower`).

**Voice (10 words):** SuReSuite. See trouble early, agree one plan, test it first.
