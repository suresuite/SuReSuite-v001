# The demo story: one bad quarter

> AUTHORED. The single storyline for the AAMAS 2027 demonstration, the video and the
> /simulation-lab demo screens. Every number here comes from the connected study,
> [`docs/research/control-tower.md`](../research/control-tower.md) (engine 0.8.3,
> 12 paired replications, seed 2027). If the study is re-run, update this page from it.
> Design and limits: `docs/design/multi-agent-coordination.md` §11.

## 1. In one sentence

**In a bad quarter a manufacturer loses a quarter of its orders and short-ships its most
important customer. SuReSuite's agents see the trouble coming, spend a small budget on
the right parts, agree one plan across departments, test it in the simulator first, and
keep almost every order, and the key customer, served.**

## 2. The business problem

**Who:** the supply chain or operations director of a mid-sized manufacturer.

**What goes wrong today**, in almost every company:

1. **Warnings arrive, but nobody owns them.** A news item about a strike at a firm two
   tiers up, or a key customer saying "we will need more next quarter", sits in an
   inbox. Nobody connects it to which of *our* parts and *our* orders it hits.
2. **The protection budget goes to the wrong items.** Safety stock is set by spend
   ("A-items first"), not by what the company cannot afford to lose.
3. **Departments act alone.** Purchasing chases a backup supplier, production asks for
   overtime, sales promises the customer, finance says no, and nobody sees the whole.
4. **Plans are not tested.** The weekly plan is a spreadsheet guess, so a plan that looks
   fine on paper fails in week three.

**What the director needs:** to know *early*, to spend the little money they have where
it matters, and to see one plan the whole company agrees on, with proof that it works.

## 3. The company and the quarter

A manufacturer makes three products (P1, P2, P3) from parts bought from five suppliers
(A–E), and sells to three customers. **K is the key customer.**

Nobody in the company knows what is coming:

| When | What happens | What the company could know |
|---|---|---|
| Week 22 | — | A warning: trouble at a firm that supplies **Supplier A** |
| Week 26 | — | **K** says it will order much more P2 |
| Weeks 30–45 | **Supplier A stops delivering** (16 weeks) | — |
| Weeks 30–45 | A rival buyer grabs 120 units a week of Supplier B, the backup | — |
| Weeks 34–45 | **K orders 80 % more P2** | — |

Supplier A matters most: the simulator's stress test shows that losing A, or its part
mA, costs more than losing anything else (€17,574 per outage, against €10,627 for B and
€4,930 for C).

## 4. Without help

The company keeps its usual plan.

- It fills **73.7 %** of orders.
- It loses **€89,378** of sales.
- Net revenue: **€250,257**.

K, the most important customer, is one of the customers left short.

## 5. With the agents

Each department has an agent: procurement, production, logistics, sales and finance,
plus a risk manager, a network analyst and a planning lead. Each supplier and each
customer has an agent too, with its own interests. They talk every week. The story has
four acts, and one rule runs through all of them.

| Act | When | What the agents do | What it is worth |
|---|---|---|---|
| **1. Prepare** | Before any warning | The network analyst asks the simulator what the company cannot afford to lose: part mA and Supplier A. Finance spends a **€1,000** budget on safety stock and booked backup capacity for those first. | Fill 93.0 % → **97.3 %**, **+€13,849** net revenue |
| **2. Sense** | Weeks 22 and 26 | The risk manager links the warning to Supplier A. Sales hears K's bigger orders 8 weeks early, because K confirms its orders. | Part of acts 3 and 4: the agents act on what they hear |
| **3. Respond** | Weeks 22–45 | Procurement bids for spare capacity at Supplier B before the rival takes it. Production gets overtime approved. Logistics expedites. Finance approves only what pays back. | Fill **97.8 %** |
| **4. Recover** | Weeks 30–45 | Sales asks smaller customers to take part of an order later (push-out) or earlier (pull-in), so K is served first. | Fill **98.8 %** |
| **The rule: test before acting** | Every week | Before a plan is used, the planning lead tries it, and two alternatives, in a copy of the simulator built only from what the company believes. It switched plans about 5 times per run. | Fill **99.8 %**, **+€3,397** net revenue |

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
| The LLM strategist at weeks 22 and 26, tested by the simulator against the rule-based control tower | **Built (WP D6); not recorded yet.** The path runs end to end on hand-made example answers, labelled "example, not a recorded model answer" wherever they appear (`docs/research/control-tower.md`). There is no result to state until a person records a model's answers (`study_control_tower.py --record-llm`); it is then reported whichever way it comes out. If the LLM's strategy is worse, the result is "the simulator caught it". |
| The chat answering "why?" from the conversation, the run brief, and the escalation to the director | **Built and tested offline (WP D7); no model was called.** "Why?" reads the agents' recorded messages and is reachable under the flags production already sets. The run brief and the escalation are Report Builder documents, and that agent is switched off in production, as are the Sentinel and the Cartographer: the owner decides whether to switch them on before the recording. |
| An LLM planning lead inside the weekly loop | **Future work** (full paper). |

## 6. The result

| | Usual plan | One central planner | Earlier agents (INCOM) | **Control tower (all four acts)** |
|---|---|---|---|---|
| Orders filled | 73.7 % | 86.7 % | 93.0 % | **99.8 %** |
| K's orders filled | — | 90.7 % | 95.9 % | **99.9 %** |
| Lost sales | €89,378 | €45,235 | €23,750 | **€795** |
| Net revenue | €250,257 | €293,615 | €315,020 | **€334,070** |

**The headline: +€83,813 net revenue (+33 %) and 26 points more orders filled than the
usual plan, after paying for every buffer, fee, premium and discount.** Against the
earlier agents (the INCOM-style coordination), the control tower cuts lost sales by
another €22,955.

## 7. Three things a sceptical director will ask

**"Is it just spending more money?"** No. With the *same* €1,000, funding what the
stress test ranks first beats funding the biggest spend first: 97.3 % against 94.1 % of
orders filled, **+€10,973** net revenue. The money is the same; the target is different.

**"What if the warning is wrong?"** In a false alarm, and in a calm quarter, the control
tower still earns slightly more than the earlier agents (+€829 and +€885). Preparing does
not cost money when nothing happens.

**"Why should I trust a plan from software?"** Because every plan was tested in the
simulator before it was used, and every step is written down as a conversation a person
can read: who asked whom, for what, and why finance said yes or no.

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
   agents (§5b): the risk manager reading the warning, and the planning lead setting the
   strategy that the simulator then tests.
3. **The result** (section 6): the comparison, one step at a time, with the headline
   number in large type.
4. **The answers** (section 7): nexus against volume, the false alarm, and "why not an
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

- One small, invented network (three products, five suppliers, three customers). It
  shows how the agents work, not how much a real company would save.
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
