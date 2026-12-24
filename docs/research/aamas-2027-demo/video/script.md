# Script of the demonstration video

The times inside a use case count from the start of its clip. Total: 4:43; the limit is 5:00.

## 0:00 – 0:25 · 1. Introduction

*Your camera, large*

Hello, I am Phu Nguyen from the Berlin School of Economics and Law.

Supply chains are often disrupted. But traditional planning reacts slowly, and it allocates resilience investments by spend.

Today I show you SuReSuite. It is a co-simulation platform. In SuReSuite, planning agents prepare for a disruption, respond to it, and help the supply chain to recover.

## 0:25 – 0:55 · 2. Technology

*Figure 1 of the paper, your camera small*

SuReSuite has seven planning agents. They work for one manufacturer, the focal plant. They negotiate with the agents of suppliers and customers.

Before they decide, they test alternative plans in a digital shadow of the supply chain.

The agents follow rules by default. In the agentic AI option, LLM advisors propose planning parameters. But a proposal is accepted only if the simulation shows a better result. So the LLM never decides alone.

## 0:55 – 1:57 · 3. Use case 1: supplier disruption

*Clip, replay of a recorded run, your voice*

**0:00** Use case one: a supplier disruption. The main supplier of our microcontroller is disrupted for 16 weeks.

**0:07** We select the supplier, the duration, and a resilience budget of 5,000 euros.

**0:14** Before the disruption, the network analyst ranks the nexus materials. Financial control approves spare capacity at the alternative supplier, and extra stock, within the budget.

**0:26** Now we replay the run, week by week. The disruption starts in week 30.

**0:33** In week 39, fulfillment asks two customers to wait for part of their orders. Procurement bids for spare capacity at the alternative supplier. Financial control approves the cost. And production asks for overtime.

**0:49** The result: the fill rate is 76 percent with traditional planning, and 100 percent with the agents. Net revenue rises by about 120,000 euros.

## 1:57 – 2:58 · 4. Use case 2: disruption signal

*Clip, replay of a recorded run, your voice*

**0:00** Use case two: a disruption signal. A tier-2 supplier reports a problem. Will it reach us?

**0:07** The network analyst traces the signal through the supply chain. It leads to our supplier Kestrel, and to one material: the microcontroller.

**0:17** The risk sensor tells the planning lead that Kestrel is at risk. The planning lead asks for a plan. Procurement books spare capacity at the alternative supplier, eight weeks before the disruption.

**0:30** The risk sensor follows the signal every week. In week 30, the disruption starts.

**0:37** The supplier now reports when it expects to recover. The risk sensor updates its estimate every week, and the first one is only two weeks off.

**0:47** With the signal, the agents reduce lost sales from about 20,000 to 12,000 euros. If the signal does not materialize, the advance stock costs money. So the budget is limited.

## 2:58 – 3:53 · 5. Use case 3: business as usual

*Clip, live run, waiting time sped up, your voice*

**0:00** Use case three: business as usual. No supplier is disrupted, but a key customer orders 80 percent more.

**0:07** This time, we run it live.

**0:11** The simulation runs both plans 12 times. It takes a minute or two, so we speed up the waiting time.

**0:18** Here is the result of this run. Traditional planning reaches a fill rate of about 91 percent. With the agents, it is 100 percent.

**0:29** How do the agents reach it? In week 42, fulfillment asks two customers to wait four weeks for part of their orders. Both agree. And production asks for overtime.

**0:44** Before it decides, the planning lead tests three plans in the digital shadow. It changes the plan only when another plan is better.

## 3:53 – 4:23 · 6. Project Intelligence

*Your screen recording, your voice*

On the Project Intelligence page, users ask questions in their own words.

I ask: why did financial control refuse the extra microcontrollers in week 24?

The LLM assistant reads the decision trace. It explains the reason: the weekly budget was not enough. And it cites the records, so I can check the answer.

## 4:23 – 4:43 · 7. Closing

*Your camera, large*

To conclude: with SuReSuite, planners use agents before, during, and after a disruption. They can check every message and every decision.

At AAMAS in Hanoi, you can define your own disruption and try it yourself. Thank you.
