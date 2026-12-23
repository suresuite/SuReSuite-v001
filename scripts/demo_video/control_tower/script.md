# One bad quarter - the planning agents - video script

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, cover and closing slide, and the rules for a
video told in chapters) apply to this video.

- **Who watches.** Someone who knows nothing about supply chains: a reviewer who studies agents, or a manager from
  another field. Every supply chain term is explained the first time it is used, in the voice or on the screen.
- `**Voice:**` is what the narrator says, at 2.4 words a second. `**Length:**` is the planned length of the shot in
  seconds; a shot is never shorter than its voice. The lengths add up to 239 seconds (3:59).
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold.
- `**Chapter:**`, `**Week:**`, `**Goal:**`, `**Score:**` draw the band at the top: the chapter tracker and the week on
  the right, the score on the left, and the chapter's goal for its first 3 seconds. `**Score:** 92.4 % -> 97.1 %`
  starts at the first value; the shot sets the second at the moment the result is on screen. `-` means no score yet.
- `**Badge:**` is an agent's name and its kind, drawn beside its message: `Approval agent | follows fixed rules`.
- `**Card:**`, `**Layout:**`, `**Label:**`, `**Row:**` are the cards the recorder draws: the cover, the network
  picture (`network`), the use case and the news report (`rows`), and the closing slide.
- `**Needs:**` `signin` means the shot is filmed in the product, signed in as the super user, in the project
  "Control tower demo: one bad quarter".
- **Names.** The firms are the demo project's: Kestrel (the microcontroller supplier that stops), Orrin (its backup),
  the assembly customer (the key customer) and the Service customer. The agents are named as the app names them:
  Orchestrator agent, Risk agent, Network agent, Supply agent, Production agent, Logistics agent, Fulfillment agent,
  Approval agent.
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
3. The Sentinel reaches Kestrel only through an approved supplier map. In the assistant, give the Network
   Cartographer one sentence per demonstration source (`demo-report-1`, `demo-report-2`, `demo-report-3`), each
   saying that Tavora Castings supplies housings to Kestrel Microsystems, and approve the map proposal it drafts. This step is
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
**Screen:** The network picture, drawn by the recorder: parts flow from the suppliers into one factory and out to the customers. The picture names 4 of the project's 11 suppliers and both customers. The assembly customer is marked as the key customer.
**Card:** | A supply chain | The chain of companies from raw material to the customer
**Layout:** network
**Label:** suppliers | Kestrel, Orrin, Lumora, Neckar, Other suppliers
**Label:** customers | Assembly customer, Service customer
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
**Screen:** The same picture. After 2 seconds Kestrel turns red and its flow stops; the assembly customer's flow thickens and speeds up.
**Card:** | A supply chain | The chain of companies from raw material to the customer
**Layout:** network
**Label:** suppliers | Kestrel, Orrin, Lumora, Neckar, Other suppliers
**Label:** customers | Assembly customer, Service customer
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
**Voice:** This company faces a bad quarter. Its microcontroller supplier stops for 16 weeks, and its key customer orders 80 % more.

### O4 · The use case
**Screen:** The use-case card, drawn by the recorder. It fades out onto the story screen.
**Card:** | The use case |
**Layout:** rows
**Row:** Who | The supply chain manager of a mid-sized manufacturer.
**Row:** Problem | Warnings arrive late, departments act alone, and nobody tests the plan.
**Row:** This video | A team of software agents that sees trouble coming, plans together, and tests every plan first.
**Length:** 7
**Voice:** Without help, almost a quarter of its orders are lost. Software agents can keep them delivered.

### P1 · The quarter, and the fill rate
**Screen:** The story screen, top. The timeline of the quarter is outlined; then the first of the 3 big numbers under "Without help, the company keeps its usual plan". The score appears with that number.
**Chapter:** The problem
**Goal:** The problem: what the usual plan costs.
**Score:** - -> 75.8 %
**Box:** The quarter ahead | **Week 22** and **week 26**: warnings arrive.\n**Week 30**: Kestrel stops for 16 weeks.\n**Week 34**: the assembly customer orders 80 % more.
**Box:** Fill rate | The share of orders delivered on time.\nWith the usual plan: **75.8 %**.
**Length:** 11
**Voice:** Fill rate is the share of orders delivered on time. With its usual plan, this company delivers 75.8 % of them.

### P2 · Lost sales, and the key customer
**Screen:** The other 2 big numbers, then the chart of orders filled each week, with the weeks Kestrel is down outlined.
**Chapter:** The problem
**Score:** 75.8 %
**Box:** What it costs | **€136,362** of sales lost: orders that could not be delivered.\nThe assembly customer, the key customer, gets **77.6 %** of its orders.
**Box:** Weeks 30 to 45 | Kestrel delivers nothing, and deliveries collapse.
**Length:** 12
**Voice:** Orders it cannot deliver are lost sales: 136,362 euros. And the key customer, the one it can least afford to disappoint, is left short.

### A1 · What the company cannot afford to lose
**Screen:** The product. Simulation Lab is clicked in the sidebar, then the scenario "One bad quarter · + test plans first", then the Recovery playbook stage. In the Coordinating agents panel, the list "What to protect first" is outlined.
**Needs:** signin
**Chapter:** 1 Prepare
**Week:** 10
**Goal:** Prepare: protect the parts we cannot afford to lose, before anything happens.
**Score:** 92.4 %
**Box:** What to protect first | From the project's stress test: the money lost when each item fails.\nThe **product label** and its only supplier, **Neckar**: €16,427 per outage, more than any other.
**Length:** 14
**Voice:** Before anything happens, the simulator removes each supplier in turn and measures the loss. A small part costs most: the product label, with 16,427 euros per outage.
**TO CHECK:** UNTESTED. The score starts at 92.4 %: agents that only react, before any preparation. The list must show the product label and Neckar at €16,427, as the replay writes them; if "Update from stress test" was pressed in this project the figures are the project's own and the box and voice no longer match. The microcontroller is not at the top of the list: it has a backup supplier (Orrin), the label has none.

### A2 · The Approval agent funds every part
**Screen:** The story screen at week 10: the Prepare card. The Approval agent's 2 lines (safety stock, and the reserved backup capacity) are outlined with its badge, then the card's result.
**Chapter:** 1 Prepare
**Week:** 10
**Score:** 92.4 %
**Badge:** Approval agent | follows fixed rules
**Box:** Safety stock and backup capacity | The Approval agent funds safety stock for every part: nothing is refused.\nIt reserves 67 units a week of backup capacity for the **microcontroller**.
**Box:** What preparing bought | Orders delivered on time stay at **92.4 %**.\nPreparing costs €3,183. It is insurance, and alone it delivers no extra order.
**Length:** 14
**Voice:** Safety stock is extra parts kept in reserve. The Approval agent has 5,000 euros for it, enough for every part. Alone, this delivers no extra order, and it costs 3,183 euros.
**TO CHECK:** The score does not move in this shot, and the box says so: in the study the step "+ Prepare" fills the same orders as the step before it.

### S1 · A news report
**Screen:** A news report, drawn by the recorder under the band. It is fictional and says so.
**Chapter:** 2 Sense
**Week:** 22
**Goal:** Sense: hear about trouble early, and know which of our parts it hits.
**Score:** 92.4 %
**Card:** A fictional news report, written for this demonstration | Strike to halt Tavora Castings from next quarter, union says |
**Layout:** rows
**Row:** The report | Workers at Tavora Castings voted to strike. The union says the walkout begins in 8 weeks.
**Row:** For us | Tavora Castings supplies Kestrel, which makes our microcontroller.
**Row:** Disruption | Something that stops a supplier delivering: a strike, a flood, a fire.
**Length:** 9
**Voice:** Week 22. News reports say a strike is coming at a firm that supplies Kestrel: a disruption in the making.

### S2 · The Sentinel drafts an alert
**Screen:** The product, the assistant. The three reports were pasted before the shot starts. The alert card is outlined: the event, how sure, and where it reaches us; then its Approve button, which is not clicked.
**Needs:** signin
**Chapter:** 2 Sense
**Week:** 22
**Score:** 92.4 %
**Box:** A risk alert | 3 reports agree, so the strike counts as verified.\nIt reaches us at **Kestrel**, through the approved supplier map.
**Box:** A person decides | **Approve** runs the simulations. Nothing runs before.
**Length:** 8
**Voice:** The Sentinel agent drafts an alert, and a person approves it.
**TO CHECK:** UNTESTED. The question and the three reports are sent in the set-up, which is cut, so the model's waiting time is not in the clip. The card must say "Risk alert: strike at Tavora Castings (fictional, for demonstration)" and must name Kestrel as the place it reaches us; the offline test's recorded alert still names the supplier of the earlier network. Approve is outlined and NOT clicked: a click starts two simulation runs. Each recording of this shot files one more alert card in the project.

### S2B · The Risk agent judges it
**Screen:** The story screen, "Two kinds of agents": the Risk agent's judgement of week 22, with its badge. The line "Example, not a recorded model answer." is on the screen and in the box.
**Chapter:** 2 Sense
**Week:** 22
**Score:** 92.4 %
**Badge:** Risk agent | reasons with an LLM
**Box:** An example answer | It reaches Kestrel, starts in 8 weeks and lasts 10 to 18 weeks.\nThis answer is an example: no language model has been recorded yet.
**Length:** 9
**Voice:** The Risk agent reasons with an LLM: it judges how serious this is and how long it lasts.

### S3 · The key customer confirms its orders
**Screen:** The story screen at week 22. Play is clicked: the weeks run to 28 and Pause is clicked. The Sense card now holds the key customer's confirmation, which is outlined.
**Chapter:** 2 Sense
**Week:** 22 -> 28
**Score:** 92.4 %
**Box:** Real orders, not a forecast | The assembly customer confirms its orders for the next 8 weeks.
**Length:** 11
**Voice:** In week 26 the key customer warns of bigger orders, 8 weeks ahead, and confirms them: the plan uses real orders, not a forecast.

### R1 · The Orchestrator agent proposes, the simulator tests
**Screen:** The story screen, "The thinking moments": the Orchestrator agent's strategy of week 22, with its badge. "The example reasoning, and how it was tested" is clicked open and the simulator's test is outlined.
**Chapter:** 3 Respond
**Week:** 22
**Goal:** Respond: one plan for the whole company, tested before it is used.
**Score:** 92.4 %
**Badge:** Orchestrator agent | reasons with an LLM
**Box:** Tested in the simulator before use | The strategy scored less than the plan in force, so the rules' plan stayed.\nThis answer is an example: no language model has been recorded yet.\nThe weekly plans are tested too: in weeks 24 and 25 the test chose the cautious plan.
**Length:** 11
**Voice:** The Orchestrator agent, also an LLM agent, proposes a strategy. The simulator tests it first. If it scores worse, the rule-based plan stays.

### R2 · The Supply agent stocks up before the stop
**Screen:** The story screen. Next step is clicked: week 30. The Respond card's messages of the Supply agent are outlined, with its badge: the booking at Orrin, the extra orders at Kestrel, and week 30 with no purchase.
**Chapter:** 3 Respond
**Week:** 22 -> 30
**Score:** 92.4 %
**Badge:** Supply agent | follows fixed rules
**Box:** Stock before the stop | Week 22: the Supply agent books 300 units at Orrin, the backup supplier.\nWeeks 23 to 27: it buys extra from Kestrel while Kestrel still delivers.\nWeek 30: Kestrel stops. The Supply agent proposes 0 purchases: the plant runs on its stock.
**Length:** 12
**Voice:** With 8 weeks of warning, the Supply agent stocks up. In week 30 Kestrel stops, and the plant runs on the stock it built.
**TO CHECK:** The beat of the earlier script (a bid above the market price in week 30) is gone: in the recorded run nothing is bought in week 30.

### R3 · Overtime, and the Approval agent says yes and no
**Screen:** The story screen at week 30, then Next step: week 31. The Fulfillment agent's request to deliver early and the Production agent's overtime request are outlined, then the card's result; then the Approval agent's approval of week 23 and its refusals of weeks 24 and 25, with one box and its badge.
**Chapter:** 3 Respond
**Week:** 30 -> 31
**Score:** 92.4 % -> 97.1 %
**Badge:** Approval agent | follows fixed rules
**Box:** Early deliveries and overtime | Week 30: the Fulfillment agent asks customers to take 38 units early.\nWeek 31: the Production agent asks for 25 units of overtime.\nWith overtime, **97.1 %** of orders are delivered on time.
**Box:** The Approval agent says yes and no | Yes, week 23: 2 purchases, **€468**.\nNo, weeks 24 and 25: extra stock, over the budget.
**Length:** 11
**Voice:** Customers take deliveries early, and the Production agent adds overtime. The Approval agent follows fixed rules: it approves what the budget allows and refuses the rest.

### R4 · Anyone can ask why
**Screen:** The product, the assistant. The question "Why did the cost rise in week 31?" was sent before the shot starts. The answer is outlined: the agents' messages of that week, each with its reference.
**Needs:** signin
**Chapter:** 3 Respond
**Week:** 31
**Score:** 97.1 %
**Box:** Why? | The answer lists the agents' recorded messages of that week.\nEach line carries its reference, so it can be checked.
**Length:** 9
**Voice:** Anyone can ask why. The answer cites the agents' recorded messages, one by one.
**TO CHECK:** UNTESTED. The answer is about the project's latest finished run; it must be the run of "One bad quarter · + test plans first", so run that scenario last. This answer is written by code from the recorded run, not by a language model. The references on screen are the replay run's own. Week 31 is the first week of overtime during the outage in the recorded run.

### R5 · A rival buyer at the backup supplier
**Screen:** The story screen. Next step is clicked: week 37. Orrin's offer and the Supply agent's booking are outlined, with the Supply agent's badge.
**Chapter:** 3 Respond
**Week:** 31 -> 37
**Score:** 97.1 %
**Badge:** Supply agent | follows fixed rules
**Box:** Orrin's spare capacity | Orrin has 300 units free. A rival buyer wants 200 of them and pays 40 % more.\nThe Supply agent books what the rival leaves: 70 units in week 37, then 100 a week, with a bid of 0 % above the usual price.
**Length:** 12
**Voice:** Week 37. A rival buyer pays a premium for most of Orrin's spare capacity. The Supply agent does not outbid it: it books what the rival leaves.
**TO CHECK:** A new shot: `shots.mjs` has no entry for it yet. It replaces the earlier script's bid of week 30; in the recorded run the Supply agent never bids above the usual price.

### V1 · A customer agrees to wait
**Screen:** The story screen. Next step is clicked: week 38. The Recover card's 2 messages are outlined with the Fulfillment agent's badge, then the card's result.
**Chapter:** 4 Recover
**Week:** 37 -> 38
**Goal:** Recover: when there is not enough for everyone, agree new dates with customers.
**Score:** 97.1 % -> 100.0 %
**Badge:** Fulfillment agent | follows fixed rules
**Box:** An order is moved | The Service customer agrees to take 9 control units 4 weeks later: week 42, not week 38.\nThe key customer is asked last.
**Box:** What it bought | **100.0 %** of orders delivered on time.
**Length:** 12
**Voice:** In week 38 there is not enough for everyone. The Fulfillment agent asks customers to wait 4 weeks, and the Service customer agrees.

### V2 · A person decides the hard calls
**Screen:** The product, the assistant. The request for an escalation was sent before the shot starts. The card is outlined: what the Approval agent refused in week 24, then the options for the director, with the badge.
**Needs:** signin
**Chapter:** 4 Recover
**Score:** 100.0 %
**Badge:** Escalation to the director | reasons with an LLM
**Box:** What was refused | In week 24 the Approval agent refused extra microcontroller stock and a booking at the backup supplier: over the budget.
**Box:** Options for the director | The LLM drafts the options. Approving changes no plan: a person decides.
**Length:** 11
**Voice:** The Approval agent refused a purchase in week 24. For such a conflict an LLM drafts the options, and a person decides.
**TO CHECK:** UNTESTED. The refusals are from weeks 24 and 25, the only weeks in which the Approval agent refuses in the recorded run (nothing is refused in week 10 any more); the replay run must hold one too, or the Report Builder answers "nothing to escalate" and the shot fails. The request sent in the set-up must name week 24, not week 10. The recommendation and options on screen are whatever the model wrote in that take: read them before keeping the take. Each recording files one more report card.

### E1 · What each step was worth
**Screen:** The story screen, "One step at a time": the table of plans. The whole table is outlined with one rectangle, and the box names 5 of its rows.
**Chapter:** The result
**Goal:** The result: what each step was worth.
**Score:** 100.0 %
**Box:** One step at a time | Each row adds one thing to the row above it.\nEarlier agents **92.4 %**, + Prepare **92.4 %**, + Overtime **97.1 %**, + Move orders **100.0 %**, + Test before acting **100.0 %**.
**Length:** 15
**Voice:** Step by step: agents that only react deliver 92.4 %. Preparing alone adds nothing. Overtime lifts it to 97.1 %, and moving orders with customers to 100.0 %. Testing each plan first changes nothing here.

### E2 · The headline
**Screen:** The story screen, "Almost every order kept": the 3 big numbers, the first outlined.
**Chapter:** The result
**Score:** 100.0 %
**Box:** After every cost | **+€119,896** net revenue against the usual plan.\nSafety stock, booking fees, price premiums, overtime and discounts are already taken off.
**Length:** 10
**Voice:** After every cost, that is 119,896 euros more than the usual plan. The LLM strategist's result is not recorded yet.

### E3 · Three fair questions
**Screen:** The story screen, "What a sceptical director will ask": the cards "Is it just spending more money?" and "What if the warning is wrong?" are outlined together, then the three layers in "Why not let an LLM run everything?".
**Chapter:** The result
**Score:** 100.0 %
**Box:** Same money, and a false alarm | With the same €5,000, aiming by the stress test or by the biggest spend gives the same result.\nIf the warning is wrong, the agents cost €6,883 more than the earlier agents.
**Box:** Who does what | **The LLM thinks**: the strategy, at a few moments.\n**The rules act**: every quantity, every week.\n**The simulator checks**: every plan, before it is used.
**Length:** 13
**Voice:** The honest limits: aiming the budget made no difference here, and a false alarm costs money. The LLM thinks, the rules act, the simulator checks.

### C1 · Closing
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Length:** 5
**Voice:** Thank you.
