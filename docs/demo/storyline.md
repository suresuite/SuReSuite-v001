# The demo story: one bad quarter

> AUTHORED. The single storyline for the AAMAS 2027 demonstration, the video and the
> /simulation-lab demo screens. Every number here comes from the connected study,
> [`docs/research/control-tower.md`](../research/control-tower.md) (engine 0.8.3,
> 12 paired replications, seed 2027). If the study is re-run, update this page from it.
> Design and limits: `docs/design/multi-agent-coordination.md` §11.

## 1. In one sentence

**In a bad quarter a manufacturer loses almost a quarter of its orders and short-ships its
most important customer. SuReSuite's agents see the trouble coming, stock up while they
still can, agree one plan across departments, test it in the simulator first, and keep
every order, and the key customer, served.**

## 2. The business problem

**Who:** the supply chain or operations director of a mid-sized manufacturer.

**What goes wrong today**, in almost every company:

1. **Warnings arrive, but nobody owns them.** A news item about a strike at a firm two
   tiers up, or a key customer saying "we will need more next quarter", sits in an
   inbox. Nobody connects it to which of *our* parts and *our* orders it hits.
2. **The protection budget is set by habit.** Safety stock is set by spend
   ("A-items first"), not by what the company cannot afford to lose.
3. **Departments act alone.** Purchasing chases a backup supplier, production asks for
   overtime, sales promises the customer, finance says no, and nobody sees the whole.
4. **Plans are not tested.** The weekly plan is a spreadsheet guess, so a plan that looks
   fine on paper fails in week three.

**What the director needs:** to know *early*, to act while there is still time, and to
see one plan the whole company agrees on, with proof that it works.

## 3. The company and the quarter

The company is the platform's demo project, "Demo — Control Unit Supply Network". It
makes one product, the **control unit**, from ten parts bought from eleven suppliers,
and sells it to two customers. **The assembly customer is the key customer**; the other
is the Service customer. The **microcontroller** comes from **Kestrel**
(Kestrel Microsystems); **Orrin** (Orrin Semiconductor) is the backup supplier for it.
Every firm is fictional.

Nobody in the company knows what is coming:

| When | What happens | What the company could know |
|---|---|---|
| Week 22 | — | A warning: trouble at a firm that supplies **Kestrel** |
| Week 26 | — | **The assembly customer** says it will order many more control units |
| Weeks 30–45 | **Kestrel stops delivering** (16 weeks) | — |
| Weeks 30–45 | A rival buyer grabs 200 units a week of Orrin, the backup | — |
| Weeks 34–45 | **The assembly customer orders 80 % more** control units | — |

The simulator's stress test removes each supplier and each part in turn. What costs
most is not the microcontroller, which has a backup, but the small parts with one
supplier each: the product label from Neckar (€16,427 per outage), then the gasket and
the plastic shell (€15,866 each).

## 4. Without help

The company keeps its usual plan.

- It fills **75.8 %** of orders.
- It loses **€136,362** of sales.
- Net revenue: **€426,990**.

The assembly customer, the most important customer, gets 77.6 % of its orders.

## 5. With the agents

The company's agents are named as the app names them: the **Orchestrator agent** (the
planning lead), the **Risk agent**, the **Network agent**, the **Supply agent**
(procurement), the **Production agent**, the **Logistics agent**, the **Fulfillment
agent** (sales) and the **Approval agent** (finance). Each supplier and each customer
has an agent too, with its own interests. They talk every week. The story has four acts,
and one rule runs through all of them.

| Act | When | What the agents do | What it is worth |
|---|---|---|---|
| **1. Prepare** | Week 10, before any warning | The Network agent asks the simulator what the company cannot afford to lose: the small single-sourced parts, the product label first. The Approval agent has a **€5,000** budget. It is enough for safety stock for every part and for 67 units a week of reserved backup capacity for the microcontroller; nothing is refused. | Fill 92.4 % → **92.4 %**, **−€3,183** net revenue. Alone, preparing fills no extra order: it is insurance, and it costs money |
| **2. Sense** | Weeks 22 and 26 | The Risk agent links the warning to Kestrel. The Fulfillment agent hears the assembly customer's bigger orders 8 weeks early, because that customer confirms its orders. | Part of acts 3 and 4: the agents act on what they hear |
| **3. Respond** | Weeks 22–45 | With 8 weeks of warning the Supply agent books 300 units at Orrin and, in weeks 23–27, buys extra from Kestrel while it still delivers. In week 30 Kestrel stops and nothing has to be bought: the plant runs on the stock it built. The Production agent gets overtime. From week 37 a rival pays a premium for most of Orrin's spare capacity; the Supply agent does not outbid it and books what the rival leaves. The Approval agent approves what the budget allows, and refuses extra stock in weeks 24 and 25. | Fill **97.1 %**, **+€22,391** net revenue |
| **4. Recover** | Weeks 30–45 | The Fulfillment agent asks customers to take part of an order earlier (pull-in, from week 30) or later (push-out, from week 38, when the Service customer agrees to wait 4 weeks). The key customer is asked last. | Fill **100.0 %**, **+€9,291** net revenue |
| **The rule: test before acting** | Every week from the first warning | Before a plan is used, the Orchestrator agent tries it, and two alternatives, in a copy of the simulator built only from what the company believes. It switched plans about 2 times per run. In the recorded run it tested 31 weekly plans (weeks 22–52, none in the calm weeks before) and changed 2, in weeks 24 and 25, to the cautious plan. | Fill **100.0 %**, **−€223** net revenue: too small to be sure. In this quarter the test changed almost nothing |

## 5b. Two kinds of agents: think slow, act fast

Not every agent needs to be a language model. **An agent is an LLM where the input is
messy or the choice is a judgement call, made rarely and with a lot at stake. It runs on
rules where the work is arithmetic, repeated every week, and must spend money the same
way every time.**

| Agent | Kind | Why |
|---|---|---|
| **Risk agent** | LLM | Reads ambiguous warnings and judges how serious, how likely and how long |
| **Orchestrator agent** | LLM, at a few moments | Sets the strategy when the situation changes, from a fixed menu of 11 settings: which actions are allowed (overtime, moving orders later or earlier, expediting, rescheduling open orders), how many weeks of safety stock to hold, how far to bid above the usual price, the weekly budget, when a warning counts, and how far an order may move. Never a quantity |
| **Escalation to the director** | LLM | When the rules conflict, writes a recommendation with options for a person to decide |
| Procurement, production, logistics, sales | Rules | Weekly quantities, bids, lead times, order moves: exact and repeatable |
| Finance | Rules | Budget arithmetic: approve only what pays back |
| Suppliers, customers, the rival buyer | Rules | They are the world; a fair comparison needs the same world in every run |

- **The LLM thinks slowly**, at a few trigger moments (a warning arrives, demand changes,
  the rules conflict). It decides **what matters**: strategy and priorities, chosen from a
  fixed menu of settings. It never writes a quantity.
- **The rule-based agents act fast**, every week. They decide **how much**.
- **The simulator decides whether it works.** Every strategy the LLM proposes is tested
  before it is used; if it scores worse than the rule-based default, the default stays.

**The LLM proposes, the simulator disposes.** Nothing an LLM says becomes an action
without passing the simulator's test and, where it leaves the system, a person's approval.
Every LLM answer is recorded, and a repeated run replays the recording, so a run stays
reproducible.

The software's other LLM agents work at the edges of this loop: the **Disruption
Sentinel** turns news into a structured warning, the **Network Cartographer** maps it to
our suppliers (both approved by a person before the agents see them), and the chat
answers "why?" from the agents' recorded conversation.

**What the paper claims, shows, and leaves for later**

| | Status |
|---|---|
| The rule-based control tower and every number in §4–§7 | **Claimed and measured.** In the study, the warnings are scripted inputs; no LLM produced them. |
| Sentinel → risk warning, Cartographer → supply map, approved by a person | **Shown live** (built). |
| The LLM strategist at weeks 22 and 26, tested by the simulator against the rule-based control tower | **Built (WP D6) and recorded on the demo project.** In week 22 the model keeps the plan; in week 26 it proposes a longer window for early deliveries, and the simulator's test turns it down in 11 of 12 runs. The strategist changes nothing measurable: the difference in net revenue is not significant, in the bad quarter or after a false alarm (`docs/research/control-tower.md`). The honest reading is "the simulator caught it", not "the LLM helps". |
| The chat answering "why?" from the conversation, the run brief, and the escalation to the director | **Built and tested offline (WP D7); no model was called.** "Why?" reads the agents' recorded messages and is reachable under the flags production already sets. The run brief and the escalation are Report Builder documents, and that agent is switched off in production, as are the Sentinel and the Cartographer: the owner decides whether to switch them on before the recording. |
| An LLM planning lead inside the weekly loop | **Future work** (full paper). |

## 6. The result

| | Usual plan | One central planner | Earlier agents (INCOM) | **Control tower (all four acts)** |
|---|---|---|---|---|
| Orders filled | 75.8 % | 92.2 % | 92.4 % | **100.0 %** |
| Key customer's orders filled | 77.6 % | 95.2 % | 95.2 % | **100.0 %** |
| Lost sales | €136,362 | €44,096 | €43,140 | **€23** |
| Net revenue | €426,990 | €518,378 | €518,610 | **€546,886** |

**The headline: +€119,896 net revenue (+28 %) and 24 points more orders filled than the
usual plan, after paying for every buffer, fee, premium and discount.** Against the
earlier agents (the INCOM-style coordination), the control tower cuts lost sales by
another €43,116.

Where the gain comes from, step by step: one planner who re-plans every week already
lifts orders filled from 75.8 % to 92.2 %. The earlier agents add almost nothing to
that (92.4 %). Preparing adds no order and costs €3,183. Overtime (97.1 %, and
99.5 % for the key customer) and moving orders with customers (100.0 %) close the gap. Testing each plan first changes nothing
that can be measured in this quarter.

## 7. Three things a sceptical director will ask

**"Is it just spending more money?"** In this study the target of the money made no
difference. With the *same* €5,000, funding what the stress test ranks first and funding
the biggest spend first give 92.4 % against 92.4 % of orders filled, a difference of
**€0** net revenue: the budget is enough to protect every part either way. At €2,500 the
stress test's order earns €136 more, with the same orders filled. What lifted deliveries
was not the budget but overtime and moving orders with customers.

**"What if the warning is wrong?"** Then the control tower costs money. In a false alarm,
and in a calm quarter, it earns less than the earlier agents (−€6,883 and −€7,338),
with every order filled either way. With the supply disruption alone, the usual plan
fills 84.5 % of orders, the earlier agents already fill 100.0 %, and the control tower
costs €6,880 more. It pays when demand rises: with the surge alone the usual plan and
the earlier agents fill 92.3 % and 92.4 %, the control tower fills 100.0 % and earns
€28,642 more; in the full bad quarter it earns €28,276 more.

**"Why should I trust a plan from software?"** Because every plan was tested in the
simulator before it was used, and every step is written down as a conversation a person
can read: who asked whom, for what, and why the Approval agent said yes or no.

**"Why not let an LLM run everything?"** Because spending money and making promises to
customers must be exact, repeatable and auditable. The LLM does the judgement (what
matters now), the rules do the arithmetic (how much), and the simulator tests every plan
before it is used. An LLM can never cause a bad action on its own.

## 8. What the UI must show, in this order

Anyone who spends two minutes in the demo screens must be able to tell this story back.

1. **The threat** (sections 3–4): the quarter's timeline, and what the usual plan loses.
   **The first 30 seconds must answer three questions: what is about to go wrong, what it
   costs, and what the agents do about it.**
2. **The four acts** (section 5): one card per act with its key sentence and its week,
   each opening the agents' own conversation for that act. Two moments show the thinking
   agents (§5b): the Risk agent reading the warning, and the Orchestrator agent setting the
   strategy that the simulator then tests.
3. **The result** (section 6): the comparison, one step at a time, with the headline
   number in large type.
4. **The answers** (section 7): the same budget aimed two ways, the false alarm (both
   told as the study found them, including where the control tower costs money), and "why not an
   LLM for everything?" with the three-layer picture (LLM thinks, rules act, the
   simulator checks).
5. **Settings last**, for someone who asks "how do I set this up for my company?"

**For the video, two more rules** (the full brief is `docs/demo/fable-prompt-llm-and-video.md`):

- **The viewer may know nothing about supply chains.** The first 30 seconds explain the
  big picture before any software appears: what a supply chain is, what goes wrong, what
  it costs, and what the video will show (the use case: who, the problem, what the
  agents do). Every term is explained in plain words the first time it is used.
- **The viewer always knows where they are.** After the opening, a chapter tracker in a
  corner shows `The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover · The result`,
  with the week during the acts. Each chapter opens with a one-sentence goal, the fill
  rate climbs in the other corner, and each speaking agent is labelled by job and by kind
  ("reasons with an LLM" or "follows fixed rules"). The story screen in the app shows
  the same tracker.

## 9. What this does not show

- One small, fictional network: the platform's demo project (one product, ten parts,
  eleven suppliers, two customers). The quarter's events (the outage, the rival buyer,
  the surge and both warnings) are the study's assumptions, not data of the project. It
  shows how the agents work, not how much a real company would save.
- In this quarter two parts of the control tower did not pay for themselves: preparing
  in advance filled no extra order, and testing plans first changed almost nothing. With
  the supply disruption alone, in a false alarm and in a calm quarter the control tower
  earns less than the earlier agents.
- The rival buyer exists only when the agents are on, so the usual plan never meets it.
- How flexible customers are about dates is an assumption of the scenario.
- Discounts and fees are booked on existing cost lines, so they appear inside the cost
  of resilience rather than on their own line.
- In the study the warnings are scripted inputs. In the software they come from the
  Disruption Sentinel and the Network Cartographer, but the study does not measure how
  good those LLM agents are.
- An LLM's judgement depends on the model and the prompt. The strategist's answers are
  recorded and replayed, so a result can be repeated, but a different model may choose
  differently.
