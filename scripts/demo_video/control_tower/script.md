# One bad quarter - the planning agents - video script

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, cover and closing slide, and the rules for a
video told in chapters) apply to this video.

- **Who watches.** Someone who knows nothing about supply chains: a reviewer who studies agents, or a manager from
  another field. Every supply chain term is explained the first time it is used, in the voice or on the screen.
- `**Voice:**` is what the narrator says, at 2.4 words a second. `**Length:**` is the planned length of the shot in
  seconds; a shot is never shorter than its voice. The lengths add up to 238 seconds (3:58).
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold.
- `**Chapter:**`, `**Week:**`, `**Goal:**`, `**Score:**` draw the band at the top: the chapter tracker and the week on
  the right, the score on the left, and the chapter's goal for its first 3 seconds. `**Score:** 93.0 % -> 97.3 %`
  starts at the first value; the shot sets the second at the moment the result is on screen. `-` means no score yet.
- `**Badge:**` is an agent's job title and its kind, drawn beside its message: `Finance | follows fixed rules`.
- `**Card:**`, `**Layout:**`, `**Label:**`, `**Row:**` are the cards the recorder draws: the cover, the network
  picture (`network`), the use case and the news report (`rows`), and the closing slide.
- `**Needs:**` `signin` means the shot is filmed in the product, signed in as the super user, in the project
  "Control tower demo: one bad quarter".
- `**TO CHECK:**` is an open question for the author. **UNTESTED** means the shot's actions could not be tried in
  the session that wrote them: they need the signed-in product, the database and a language model.

**Every number in a voice, a box, a card or the band is a row of `docs/demo/claims.md`**, which names where in
`docs/research/control-tower.json` or `control-tower-trace.json` it comes from. `demoClaims.test.ts` fails when a
number here has no row or differs from the study. Change a number only together with its row.

**Two places are filmed, and never mixed in one shot.** The story screen (`/resilience-story`) shows the study: every
number on it is the study's, and its messages are the study's recorded run. It needs no sign-in. The product (the
Simulation Lab and the assistant, shots A1, S2, R4 and V2) is filmed in the replay project. The band covers the story
screen's own top bar, which shows the same tracker and has the same height; in the product the page is moved down
by the band's height, so the band covers nothing.

**The LLM answers are examples until they are recorded.** No language model has been asked yet
(`docs/research/control-tower-llm-decisions.json` is marked `"fixture": true`). S2B and R1 film the screen's own
"Example, not a recorded model answer" label and their boxes say it again; E2 says the result is not recorded.
After `python scsim/scripts/study_control_tower.py --record-llm`, change those three shots' words.

**Before recording the four product shots** (once, as the super user, in the GUEST organization):

1. Open `/resilience-story`, "How it works, and how to run it yourself", and press "Replay this quarter". It
   creates the project "Control tower demo: one bad quarter" with its 7 scenarios and runs them.
2. The deployment must have the Disruption Sentinel, the Network Cartographer and the Report Builder switched on
   (`AGENT_ENABLED_IDS`), the report workspace on (`FILE_WORKSPACE_ENABLED`), and the fictional demonstration
   sources on (`DEMO_SOURCES_ENABLED=true`).
3. The Sentinel reaches Supplier A only through an approved supplier map. In the assistant, give the Network
   Cartographer one sentence per demonstration source (`demo-report-1`, `demo-report-2`, `demo-report-3`), each
   saying that Tavora Castings supplies housings to Supplier A, and approve the map proposal it drafts. This step is
   UNTESTED on a live project: the offline test (`eval/demo_sentinel_moment_test.ts`) starts from a map that is
   already approved.

**Tracker:** The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover · The result
**Score label:** Orders delivered on time
**Week label:** Week {n} of the quarter

---

### O1 · Cover
**Card:** | Planning agents for a resilient supply chain | What does a company do when its supply chain breaks?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Corner:** Media support | Ngan Ho
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Length:** 5
**Voice:** What does a company do when its supply chain breaks?

### O2 · A supply chain
**Screen:** The network picture, drawn by the recorder: parts flow from 5 suppliers into one factory and out to 3 customers. Customer K is marked as the key customer.
**Card:** | A supply chain | The chain of companies from raw material to the customer
**Layout:** network
**Label:** suppliers | Supplier A, Supplier B, Supplier C, Supplier D, Supplier E
**Label:** customers | Customer K, Customer R1, Customer R2
**Label:** plant | Factory
**Label:** suppliers_title | Suppliers sell us the parts
**Label:** plant_title | We build the products
**Label:** customers_title | Customers order them
**Label:** key | key customer
**Label:** stop | stops for 16 weeks
**Label:** surge | orders 80 % more
**Label:** caption | Parts flow in, products flow out.
**Label:** caption2 | One supplier stops, and the key customer orders more.
**Length:** 9
**Voice:** Every product is built from parts bought from other companies: its suppliers. When one stops, the factory stops, and customers wait.

### O3 · The bad quarter
**Screen:** The same picture. After 2 seconds Supplier A turns red and its flow stops; Customer K's flow thickens and speeds up.
**Card:** | A supply chain | The chain of companies from raw material to the customer
**Layout:** network
**Label:** suppliers | Supplier A, Supplier B, Supplier C, Supplier D, Supplier E
**Label:** customers | Customer K, Customer R1, Customer R2
**Label:** plant | Factory
**Label:** suppliers_title | Suppliers sell us the parts
**Label:** plant_title | We build the products
**Label:** customers_title | Customers order them
**Label:** key | key customer
**Label:** stop | stops for 16 weeks
**Label:** surge | orders 80 % more
**Label:** caption | Parts flow in, products flow out.
**Label:** caption2 | One supplier stops, and the key customer orders more.
**Length:** 9
**Voice:** This company faces a bad quarter. Its main supplier stops for 16 weeks, and its key customer orders 80 % more.

### O4 · The use case
**Screen:** The use-case card, drawn by the recorder. It fades out onto the story screen.
**Card:** | The use case |
**Layout:** rows
**Row:** Who | The supply chain manager of a mid-sized manufacturer.
**Row:** Problem | Warnings arrive late, money goes to the wrong parts, and departments act alone.
**Row:** This video | A team of software agents that sees trouble coming, plans together, and tests every plan first.
**Length:** 7
**Voice:** Without help, a quarter of its orders are lost. Software agents can keep almost all delivered.

### P1 · The quarter, and the fill rate
**Screen:** The story screen, top. The timeline of the quarter is outlined; then the first of the 3 big numbers under "Without help, the company keeps its usual plan". The score appears with that number.
**Chapter:** The problem
**Goal:** The problem: what the usual plan costs.
**Score:** - -> 73.7 %
**Box:** The quarter ahead | **Week 22** and **week 26**: warnings arrive.\n**Week 30**: Supplier A stops for 16 weeks.\n**Week 34**: customer K orders 80 % more.
**Box:** Fill rate | The share of orders delivered on time.\nWith the usual plan: **73.7 %**.
**Length:** 12
**Voice:** Fill rate is the share of orders delivered on time. With its usual plan, this company delivers 73.7 % of them.

### P2 · Lost sales, and the key customer
**Screen:** The other 2 big numbers, then the chart of orders filled each week, with the weeks Supplier A is down outlined.
**Chapter:** The problem
**Score:** 73.7 %
**Box:** What it costs | **€89,378** of sales lost: orders that could not be delivered.\nCustomer K, the key customer, gets **72.3 %** of its orders.
**Box:** Weeks 30 to 45 | Supplier A delivers nothing, and deliveries collapse.
**Length:** 13
**Voice:** Orders it cannot deliver are lost sales: 89,378 euros. And the key customer, the one it can least afford to disappoint, is left short.

### A1 · What the company cannot afford to lose
**Screen:** The product. Simulation Lab is clicked in the sidebar, then the scenario "One bad quarter · + test plans first", then the Recovery playbook stage. In the Coordinating agents panel, the list "What to protect first" is outlined.
**Needs:** signin
**Chapter:** 1 Prepare
**Week:** 10
**Goal:** Prepare: protect the parts we cannot afford to lose, before anything happens.
**Score:** 93.0 %
**Box:** What to protect first | From the project's stress test: the money lost when each item fails.\n**A** and **mA**: €17,574 per outage, more than any other.
**Length:** 16
**Voice:** Before anything happens, the simulator removes each supplier in turn and measures the loss. Losing Supplier A costs most: 17,574 euros per outage.
**TO CHECK:** UNTESTED. The score starts at 93.0 %: agents that only react, before any preparation. The list must show A and mA at €17,574, as the replay writes them; if "Update from stress test" was pressed in this project the figures are the project's own and the box and voice no longer match.

### A2 · Finance spends the budget there first
**Screen:** The story screen at week 10: the Prepare card. Finance's 2 lines are outlined with its badge, then the card's result.
**Chapter:** 1 Prepare
**Week:** 10
**Score:** 93.0 % -> 97.3 %
**Badge:** Finance | follows fixed rules
**Box:** Safety stock and backup capacity | Finance reserves 61 units a week of backup capacity for **mA**.\nIt refuses safety stock for **mC**: the budget of €1,000 is used up.
**Box:** What preparing bought | Orders delivered on time go from **93.0 %** to **97.3 %**.
**Length:** 14
**Voice:** Safety stock is extra parts kept in reserve. The finance agent has 1,000 euros for it, and spends them where the loss is highest, not on the biggest spend.

### S1 · A news report
**Screen:** A news report, drawn by the recorder under the band. It is fictional and says so.
**Chapter:** 2 Sense
**Week:** 22
**Goal:** Sense: hear about trouble early, and know which of our parts it hits.
**Score:** 97.3 %
**Card:** A fictional news report, written for this demonstration | Strike to halt Tavora Castings from next quarter, union says |
**Layout:** rows
**Row:** The report | Workers at Tavora Castings voted to strike. The union says the walkout begins in 8 weeks.
**Row:** For us | Tavora Castings supplies Supplier A.
**Row:** Disruption | Something that stops a supplier delivering: a strike, a flood, a fire.
**Length:** 9
**Voice:** Week 22. News reports say a strike is coming at a firm that supplies Supplier A: a disruption in the making.

### S2 · The Sentinel drafts an alert
**Screen:** The product, the assistant. The three reports were pasted before the shot starts. The alert card is outlined: the event, how sure, and where it reaches us; then its Approve button, which is not clicked.
**Needs:** signin
**Chapter:** 2 Sense
**Week:** 22
**Score:** 97.3 %
**Box:** A risk alert | 3 reports agree, so the strike counts as verified.\nIt reaches us at **Supplier A**, through the approved supplier map.
**Box:** A person decides | **Approve** runs the simulations. Nothing runs before.
**Length:** 8
**Voice:** The Sentinel agent drafts an alert, and a person approves it.
**TO CHECK:** UNTESTED. The question and the three reports are sent in the set-up, which is cut, so the model's waiting time is not in the clip. The card must say "Risk alert: strike at Tavora Castings (fictional, for demonstration)". Approve is outlined and NOT clicked: a click starts two simulation runs. Each recording of this shot files one more alert card in the project.

### S2B · The risk manager judges it
**Screen:** The story screen, "Two kinds of agents": the risk manager's judgement of week 22, with its badge. The line "Example, not a recorded model answer." is on the screen and in the box.
**Chapter:** 2 Sense
**Week:** 22
**Score:** 97.3 %
**Badge:** Risk manager | reasons with an LLM
**Box:** An example answer | It reaches Supplier A, starts in 8 weeks and lasts 10 to 18 weeks.\nThis answer is an example: no language model has been recorded yet.
**Length:** 9
**Voice:** The risk manager reasons with an LLM: it judges how serious this is and how long it lasts.

### S3 · The key customer confirms its orders
**Screen:** The story screen at week 22. Play is clicked: the weeks run to 28 and Pause is clicked. The Sense card now holds the key customer's confirmation, which is outlined.
**Chapter:** 2 Sense
**Week:** 22 -> 28
**Score:** 97.3 %
**Box:** Real orders, not a forecast | Customer K confirms its orders for the next 8 weeks.
**Length:** 11
**Voice:** In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast.

### R1 · The planning lead proposes, the simulator tests
**Screen:** The story screen, "The thinking moments": the planning lead's strategy of week 22, with its badge. "The example reasoning, and how it was tested" is clicked open and the simulator's test is outlined.
**Chapter:** 3 Respond
**Week:** 22
**Goal:** Respond: one plan for the whole company, tested before it is used.
**Score:** 97.3 %
**Badge:** Planning lead | reasons with an LLM
**Box:** Tested in the simulator before use | The strategy scored less than the plan in force, so the rules' plan stayed.\nThis answer is an example: no language model has been recorded yet.
**Length:** 11
**Voice:** The planning lead, also an LLM agent, proposes a strategy. The simulator tests it first. If it scores worse, the rule-based plan stays.

### R2 · Procurement outbids the rival
**Screen:** The story screen. Next step is clicked: week 30. The Respond card's first 2 messages are outlined, with procurement's badge.
**Chapter:** 3 Respond
**Week:** 22 -> 30
**Score:** 97.3 %
**Badge:** Procurement manager | follows fixed rules
**Box:** Supplier B's spare capacity | Supplier B can spare 220 units, and other buyers want 120 of them.\nProcurement bids for all 220 at **+41 %**, just above the market price.
**Length:** 12
**Voice:** Week 30: Supplier A stops. Procurement bids for Supplier B's spare capacity, before a rival buyer takes it.

### R3 · Overtime, and finance says yes and no
**Screen:** The story screen at week 30. The Respond card's result (overtime) is outlined; then finance's approval on the Respond card and its refusal on the Prepare card, with one box and finance's badge.
**Chapter:** 3 Respond
**Week:** 30
**Score:** 97.3 %
**Badge:** Finance | follows fixed rules
**Box:** Overtime | Production adds overtime when the extra sales pay for it.
**Box:** Finance says yes and no | Yes, week 30: 1 action, **€924**.\nNo, week 10: safety stock for **mC**, the budget was used up.
**Length:** 11
**Voice:** Production adds overtime. Finance follows fixed rules: it approves what pays back and refuses what does not.

### R4 · Anyone can ask why
**Screen:** The product, the assistant. The question "Why did the cost rise in week 31?" was sent before the shot starts. The answer is outlined: the agents' messages of that week, each with its reference.
**Needs:** signin
**Chapter:** 3 Respond
**Week:** 31
**Score:** 97.3 %
**Box:** Why? | The answer lists the agents' recorded messages of that week.\nEach line carries its reference, so it can be checked.
**Length:** 11
**Voice:** Anyone can ask why. The answer cites the agents' recorded messages, one by one.
**TO CHECK:** UNTESTED. The answer is about the project's latest finished run; it must be the run of "One bad quarter · + test plans first", so run that scenario last. This answer is written by code from the recorded run, not by a language model. The references on screen are the replay run's own.

### V1 · A smaller customer waits
**Screen:** The story screen. Next step is clicked: week 37. The Recover card's 2 messages are outlined with the sales manager's badge, then the card's result.
**Chapter:** 4 Recover
**Week:** 30 -> 37
**Goal:** Recover: when there is not enough for everyone, serve the key customer first.
**Score:** 97.3 % -> 98.8 %
**Badge:** Sales manager | follows fixed rules
**Box:** An order is moved | Customer R1 agrees to take 12 units of P2 4 weeks later: week 41, not week 37.\nThe key customer is asked last.
**Box:** What it bought | **98.8 %** of orders delivered on time.
**Length:** 13
**Voice:** When there is not enough for everyone, a smaller customer agrees to wait 4 weeks, so the key customer is served first.

### V2 · A person decides the hard calls
**Screen:** The product, the assistant. The request for an escalation was sent before the shot starts. The card is outlined: what finance refused in week 10, then the options for the director, with the badge.
**Needs:** signin
**Chapter:** 4 Recover
**Score:** 98.8 %
**Badge:** Escalation to the director | reasons with an LLM
**Box:** What finance refused | In week 10 finance refused safety stock and a reservation for **mC**: over the budget.
**Box:** Options for the director | The LLM drafts the options. Approving changes no plan: a person decides.
**Length:** 12
**Voice:** Finance refused a reserve in week 10. For such a conflict an LLM drafts the options, and a person decides.
**TO CHECK:** UNTESTED. The refusal is from week 10 (Prepare), the only week in which finance refuses in the recorded run; the replay run must hold it too, or the Report Builder answers "nothing to escalate" and the shot fails. The recommendation and options on screen are whatever the model wrote in that take: read them before keeping the take. Each recording files one more report card.

### E1 · What each step was worth
**Screen:** The story screen, "One step at a time": the table of plans. The whole table is outlined with one rectangle, and the box names 4 of its rows; then the score moves to the last row's value.
**Chapter:** The result
**Goal:** The result: what each step was worth.
**Score:** 98.8 % -> 99.8 %
**Box:** One step at a time | Each row adds one thing to the row above it.\nEarlier agents **93.0 %**, + Prepare **97.3 %**, + Move orders **98.8 %**, + Test before acting **99.8 %**.
**Length:** 16
**Voice:** Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, moving orders with customers to 98.8 %, and testing each plan first to 99.8 %.

### E2 · The headline
**Screen:** The story screen, "Almost every order kept": the 3 big numbers, the first outlined.
**Chapter:** The result
**Score:** 99.8 %
**Box:** After every cost | **+€83,813** net revenue against the usual plan.\nSafety stock, booking fees, price premiums, overtime and discounts are already taken off.
**Length:** 12
**Voice:** After every cost, that is 83,813 euros more than the usual plan. The LLM strategist's result is not recorded yet.

### E3 · Three fair questions
**Screen:** The story screen, "What a sceptical director will ask": the cards "Is it just spending more money?" and "What if the warning is wrong?" are outlined together, then the three layers in "Why not let an LLM run everything?".
**Chapter:** The result
**Score:** 99.8 %
**Box:** Same money, and a false alarm | The same €1,000, aimed by the stress test, earns more.\nIf the warning is wrong, preparing costs nothing.
**Box:** Who does what | **The LLM thinks**: the strategy, at a few moments.\n**The rules act**: every quantity, every week.\n**The simulator checks**: every plan, before it is used.
**Length:** 13
**Voice:** Same money, better target. No cost in a false alarm. The LLM thinks, the rules act, the simulator checks.

### C1 · Closing
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Length:** 5
**Voice:** Thank you.
