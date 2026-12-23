# Review pack: the demo screens, the storyline and the video plan

> **Status: waiting for the author's decisions (phase 2 of `fable-prompt-llm-and-video.md`).**
> Nothing of the video is built. Phase 3 starts after the reply to section 4.

What is in this pack was made in a cloud session with **no database, no account and no
LLM key**. So:

- **No model was called.** Wherever a text stands in for a model's answer, the screen
  says so ("Example, not a recorded model answer", or "Test text, not a model's answer").
- **The story screen** (shots 01 to 08) is the production build, served locally.
- **The chat cards and the settings panel** (shots 09 to 13) are the product's own
  components drawn by `scripts/demo/review-harness` from recorded data: the records the
  tests assert on, and the study's recorded run. They are not screenshots of a chat with
  a live project.
- Retake every shot with `npm run build && node scripts/demo/review-shots.mjs`.

## 1. The screens

Desktop is 1440×900; phone is an iPhone 13. Shots 09 to 13 are full-page.

| # | Screen | Desktop | Phone | What it shows | Still unclear |
|---|---|---|---|---|---|
| 01 | The problem | [desktop](review/01-problem-desktop.png) | [phone](review/01-problem-phone.png) | The quarter, what goes wrong, and the usual plan's result (73.7 % of orders, €89,378 lost). The chapter tracker is in the header. | Nothing. |
| 02 | The four steps, week 26 | [desktop](review/02-steps-week-26-desktop.png) | [phone](review/02-steps-week-26-phone.png) | The act cards with the week slider at 26, where the key customer confirms its orders. | Nothing. |
| 03 | Two kinds of agents | [desktop](review/03-agent-kinds-desktop.png) | [phone](review/03-agent-kinds-phone.png) | Which agent reasons with an LLM and which follows fixed rules, each with its reason. | Nothing. |
| 04 | The thinking moments | [desktop](review/04-thinking-moments-desktop.png) | [phone](review/04-thinking-moments-phone.png) | The risk manager's and the planning lead's judgements at weeks 22 and 26, each with its reasoning and the simulator's test. | The answers are hand-made examples and every one is labelled so. They become real with one `--record-llm` run (decision 3). |
| 05 | The conversation, week 22 | [desktop](review/05-conversation-week-22-desktop.png) | [phone](review/05-conversation-week-22-phone.png) | LLM and rule-based messages in one list: a judgement carries "reasons with an LLM" next to the agent's name; the rest follow fixed rules. | The judgement is shown beside the recorded rule-based run; it is not part of that run's trace (decision 9). |
| 06 | The comparison | [desktop](review/06-result-desktop.png) | [phone](review/06-result-phone.png) | The stepwise comparison, 73.7 % to 99.8 %, and the headline +€83,813. | Nothing. |
| 07 | The sceptic's questions | [desktop](review/07-questions-desktop.png) | [phone](review/07-questions-phone.png) | Four questions, with "Why not let an LLM run everything?" and the three layers. | Nothing. |
| 08 | The set-up | [desktop](review/08-setup-desktop.png) | [phone](review/08-setup-phone.png) | The network and the events behind the story. | Nothing. |
| 09 | The agents' settings | [desktop](review/09-agent-settings-desktop.png) | [phone](review/09-agent-settings-phone.png) | The coordinating agents' panel with the full control tower's settings: what the agents may do, the budget, key customer K, what to protect first, K's early confirmation, the risk warning on T2-X and the map edge to Supplier A. | Long on a phone. In the video it needs two or three zoomed shots, not one. |
| 10 | The Sentinel flow | [desktop](review/10-sentinel-alert-desktop.png) | [phone](review/10-sentinel-alert-phone.png) | Three fictional reports become a verified strike at Tavora Castings; the approved map carries it to Supplier A; the alert waits for a person; approving runs two simulations. | Three things, all in section 4: the warning says 14 days from now, not the article's dates (decision 5); every news source the Sentinel accepts is a real agency's feed (decision 6); the Sentinel is off in production (decision 4). |
| 11 | The "why?" answer | [desktop](review/11-why-desktop.png) | [phone](review/11-why-phone.png) | "Why did the cost rise in week 31?" answered from the recorded run: where the week sits, then the agents' messages with refs such as `[w31#1]`. | This answer is written by code, not by a model. A question about one agent ("why did procurement pay a premium?") goes to the model, which has the same tool; that could not be run here. The table's `detail` column is raw recorded data and is not shown in the shot. |
| 12 | The escalation | [desktop](review/12-escalation-desktop.png) | [phone](review/12-escalation-phone.png) | In week 10 finance refused the buffer and the reservation for part mC ("over preparedness budget"). The card shows the refusal with its refs, a recommendation, three options, and that approving changes no plan. | The recommendation and options are the test's own text. The Report Builder is off in production (decision 4). The real refusal is in week 10 (Prepare), not in Recover where the brief's chapter table puts the escalation (decision 8). |
| 13 | The run brief | [desktop](review/13-run-brief-desktop.png) | [phone](review/13-run-brief-phone.png) | A one-page brief of a run: its results, then what the agents said and did, both read from the run when the document is made. | The results table holds one figure because the run row is a test stub. On a real run it is the full list. |

The proposal card gained a short description for alerts and reports (`proposalFacts.ts`).
Before this, such a card showed a title and an empty table, so a person approved
something the card did not describe.

## 2. The storyline as it stands

The storyline is `docs/demo/storyline.md`. The full diff against the last reviewed
version (commit `756b296e`) is [`review/storyline.diff`](review/storyline.diff): 76 lines
added, 2 removed. In short:

| Section | Change |
|---|---|
| §5b (new) | "Two kinds of agents: think slow, act fast": which agent is an LLM and why, "the LLM proposes, the simulator disposes", and the table of what the paper claims, shows and leaves for later. |
| §5b status rows | The LLM strategist: built, not recorded. "Why?", the run brief and the escalation: built and tested offline. |
| §7 | A fourth sceptic's question: "Why not let an LLM run everything?" |
| §8, §9 | The video rules, the chapter tracker, and additions to the checklist. |

No number in §3 to §7 changed. The rule-based arms of the study are byte-identical
before and after (`study_control_tower.py --check`).

**The LLM strategist's result: not recorded yet.** The path runs end to end (brief,
menu, record and replay, the simulator's test) on hand-made example answers. With those
examples the difference in net revenue against the rule-based control tower is
−€9 ± €249 in the perfect storm and exactly zero in the false alarm. **That is an
example, not a result**, and the study page says so in its heading.

## 3. The video plan

### 3.1 Chapters

`The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover · The result`

| Time | Chapter | Seconds |
|---|---|---|
| 0:00–0:30 | Opening (no tracker) | 30 |
| 0:30–0:55 | The problem | 25 |
| 0:55–1:25 | 1 Prepare | 30 |
| 1:25–2:00 | 2 Sense | 35 |
| 2:00–2:45 | 3 Respond | 45 |
| 2:45–3:10 | 4 Recover | 25 |
| 3:10–3:53 | The result | 43 |
| 3:53–3:58 | Closing (no tracker) | 5 |

Total 3:58.

### 3.2 The first 30 seconds, word for word

No software is on screen until 0:23. Voice length is words ÷ 2.4.

| Time | Screen | Voice | Words | Voice s |
|---|---|---|---|---|
| 0:00–0:05 | Cover (`Layout: cover`, the existing credits). Question: "What does a company do when its supply chain breaks?" | "What does a company do when its supply chain breaks?" | 11 | 4.6 |
| 0:05–0:14 | Network card: parts flow from 5 suppliers (A to E) into one factory and out to 3 customers. K is marked "key customer". | "Every product is built from parts bought from other companies: its suppliers. When one stops, the factory stops, and customers wait." | 21 | 8.8 |
| 0:14–0:23 | The same card: Supplier A turns red; K's orders jump. | "This company faces a bad quarter. Its main supplier stops for 16 weeks, and its key customer orders 80 % more." | 21 | 8.8 |
| 0:23–0:30 | Use-case card. **Who:** the supply chain manager. **Problem:** warnings arrive late, money goes to the wrong parts, departments act alone. **This video:** a team of software agents that sees it coming, plans together, and tests every plan first. | "Without help, a quarter of its orders are lost. Software agents can keep almost all delivered." | 16 | 6.7 |

Changes from the brief's draft, all to fit 2.4 words a second: "four months" is "16 weeks"
(the README asks for digits, and the study's number is 16 weeks); the last line lost
"some that reason and some that calculate", which the Sense chapter says instead.

### 3.3 "Where are we"

Drawn by the pipeline as overlays (`lib.mjs`), from `**Chapter:**` and `**Week:**` lines
in `script.md`. A shot without a chapter draws none of them.

- **Chapter tracker**, top right: the six chapters in one slim row, the current one
  filled, the others outlined. Under it, in the four acts: "Week 22 of the quarter".
- **Goal line**, under the tracker for the first 3 seconds of a chapter:
  - The problem: "What the usual plan costs."
  - Prepare: "Protect the parts we cannot afford to lose, before anything happens."
  - Sense: "Hear about trouble early, and know which of our parts it hits."
  - Respond: "One plan for the whole company, tested before it is used."
  - Recover: "When there is not enough for everyone, serve the key customer first."
  - The result: "What each step was worth."
- **Score**, top left, from Prepare on: "Orders delivered on time" with the current
  value large. It changes when a chapter's result is shown: 73.7 % (the problem), 93.0 %
  (agents that only react, start of Prepare), 97.3 % (end of Prepare), 98.8 % (end of
  Respond), 99.8 % (the result). Every value is read from `control-tower.json`.
- **Agent badge**, beside a message: "Risk manager · reasons with an LLM" or "Finance ·
  follows fixed rules". The same words the story screen uses (`agentKinds.ts`).
- The story screen already shows the same tracker (shots 01 to 08).

### 3.4 Shot list

Voice seconds are words ÷ 2.4; a shot is at least as long as its voice.

| Shot | Screen | Box | Voice | Chapter | Seconds |
|---|---|---|---|---|---|
| O1 | Cover | none | What does a company do when its supply chain breaks? | none | 5 |
| O2 | Network card | none | Every product is built from parts bought from other companies: its suppliers. When one stops, the factory stops, and customers wait. | none | 9 |
| O3 | Network card, A red, K's orders up | none | This company faces a bad quarter. Its main supplier stops for 16 weeks, and its key customer orders 80 % more. | none | 9 |
| O4 | Use-case card | none | Without help, a quarter of its orders are lost. Software agents can keep almost all delivered. | none | 7 |
| P1 | Story screen: the quarter's timeline | The usual plan: no warning is used | Fill rate is the share of orders delivered on time. With its usual plan, this company delivers 73.7 % of them. | The problem | 12 |
| P2 | Story screen: "without help" numbers, the falling line | 73.7 % delivered, €89,378 lost | It loses 89,378 euros of sales, and the key customer, the one it can least afford to disappoint, is left short. | The problem | 13 |
| A1 | Settings panel: "What to protect first" | Stress test: losing A costs €17,574 per outage | Before anything happens, the simulator removes each supplier in turn and measures the loss. Losing Supplier A costs most: 17,574 euros per outage. | 1 Prepare · week 10 | 15 |
| A2 | Conversation, week 10: finance funds mA and Supplier A first | €1,000 goes where the loss is highest | Safety stock is extra parts kept in reserve. The finance agent spends 1,000 euros on it where the loss is highest, not on the biggest spend. | 1 Prepare · week 10 | 15 |
| S1 | The fictional news article | A fictional report, made for this demo | Week 22. News reports say a strike is coming at a firm that supplies Supplier A. | 2 Sense · week 22 | 10 |
| S2 | Chat: the Sentinel's alert, then the risk manager's judgement (LLM badge) | A person approves the alert | The Sentinel agent drafts an alert, a person approves it, and the risk manager, an LLM, judges how serious and how long. | 2 Sense · week 22 | 13 |
| S3 | Conversation, week 26: K confirms its orders | Real orders, 8 weeks early | In week 26 the key customer confirms its orders 8 weeks early, so the plan uses real orders, not a forecast. | 2 Sense · week 26 | 12 |
| R1 | The planning lead's strategy (LLM badge) and its simulator test | Tested in the simulator before use | The planning lead, also an LLM, proposes a strategy. The simulator tests it first; if it is worse, the rule-based plan stays. | 3 Respond · week 26 | 11 |
| R2 | Conversation, week 31: procurement bids at Supplier B | Supplier B's spare capacity | Week 30: Supplier A stops. Procurement bids for Supplier B's spare capacity before a rival buyer takes it. | 3 Respond · week 31 | 12 |
| R3 | Conversation: overtime; finance accepts and refuses | Finance follows fixed rules | Production adds overtime. Finance, which follows fixed rules, approves what pays back and refuses what does not. | 3 Respond · week 31 | 11 |
| R4 | Chat: "Why did the cost rise in week 31?" and the cited answer | Every line cites a recorded message | Anyone can ask why. The answer cites the agents' recorded messages, one by one. | 3 Respond · week 31 | 11 |
| V1 | Conversation, week 37: a smaller customer's order is moved | The key customer is asked last | When there is not enough for everyone, a smaller customer agrees to wait 4 weeks, so the key customer is served. | 4 Recover · week 37 | 13 |
| V2 | Chat: the escalation card with its options | A person decides | When the rules say no, an LLM drafts options, and a person decides. | 4 Recover | 12 |
| E1 | Story screen: the stepwise comparison | Each step's value | Step by step: agents that only react deliver 93.0 %. Preparing lifts it to 97.3 %, working across departments to 98.8 %, testing each plan to 99.8 %. | The result | 16 |
| E2 | Story screen: the headline | +€83,813 after every cost | After every cost, that is 83,813 euros more than the usual plan. The LLM strategist's result is not recorded yet. | The result | 14 |
| E3 | Story screen: the questions and the three layers | The LLM thinks, the rules act, the simulator checks | Same money, better target. No cost in a false alarm. The LLM thinks, the rules act, the simulator checks. | The result | 13 |
| C1 | Closing slide (`Layout: slide`, existing credits and contact) | none | Thank you. | none | 5 |

Total: 238 seconds (3:58), 392 words of voice, 163 seconds of voice, so every shot has
room for its clicks and pauses.

Two lines differ from the brief's chapter table because the recorded run says otherwise:

- **"wait 3 weeks" is "wait 4 weeks".** Every order the sales agent moves in the recorded
  run is moved by 4 weeks, the setting's value.
- **E2's last sentence** becomes the strategist's real result once it is recorded.

Every shot is **UNTESTED** until it is recorded on a machine with the running app.

## 4. Open decisions, each with a recommendation

1. **Which project the video is recorded on.** *Recommended: (a) the study's own network*
   (3 products, 5 suppliers, customers K, R1, R2). It already exists as "Replay this
   quarter" (WP D3): a super user creates it in the GUEST organization with one click.
   One caveat: the replayed runs do not reproduce the study's numbers exactly, and the
   differences are listed on that screen. So numbers on screen come from the story screen
   (the study's JSON), and the replay project supplies the settings, the conversation and
   the chat. The two are never mixed in one shot. Option (b), the Control Unit project,
   would change every number in the storyline.
2. **An AI voice.** *Recommended: no.* Deliver `voice_script.txt`, `timing.csv` and the
   `.srt` captions; the author records the voice or leaves the video captioned.
3. **Record the LLM answers.** *Recommended: yes, before the video.* One command on a
   machine with a provider key: `python scsim/scripts/study_control_tower.py --record-llm`.
   Until then every judgement on screen is labelled an example, and the video's E2 line
   says "not recorded yet". Please also name the model to record with; its id goes into
   the recording and the paper.
4. **Switch on the Sentinel, the Cartographer and the Report Builder in production.**
   Only the V&V Analyst and the Experiment Designer are on. *Recommended: switch the three
   on for the GUEST organization's recording, or accept that shots S2 and V2 are filmed
   from a local build.* "Why?" needs no change: it is reachable today.
5. **The Sentinel does not read dates from the text.** The article says "in 8 weeks, for
   10 to 18 weeks"; the alert's warning says 14 days, starting now, the default for a
   strike. The study's 8-week early warning is therefore typed into the settings (shot 09),
   or judged by the LLM risk manager (D6), not produced by the Sentinel. *Recommended:
   say this in the voice as it is (the Sentinel raises the alert, the risk manager judges
   how long), and leave reading dates from text as future work.*
6. **A fictional article under a real agency's feed.** The Sentinel only accepts
   registered sources, and every news source in the registry is a real agency's feed. A
   news event also needs 3 independent sources to count as verified, so the demo has 3
   fictional reports, and the test files them under 3 of those feeds. The card does not
   print feed names, so no screen attributes a made-up report to a real agency.
   *Recommended: add one registered source for demonstrations ("fictional, for
   demonstration"), allowed only in a fictional project, before any shot shows a source
   list.* This is a change to the source registry, so it is the owner's call.
7. **The rehearsal reads the outage's true end in week 31.** In the first week an outage
   is visible, the plan test knows when it ends. Weeks 26, 32, 33 and 36 are clean, and
   the committed honesty test checks week 33 only. It is stated as a limit on the study
   page. *Recommended: fix it in the engine as its own package after the video* (it
   moves the "testing each plan" step's number and needs the engine's change record), and
   keep the limit stated until then.
8. **Where the escalation sits.** The brief puts it in Recover. In the recorded run,
   finance refuses only in week 10, in Prepare (the buffer and reservation for part mC,
   which goes into P3, a product K buys). *Recommended: keep shot V2 in Recover but have
   the card say "week 10", as it does, or move V2 to the end of Prepare.* Tell me which.
9. **What the planning lead can choose.** Storyline §5b says it decides "protect K or
   margin, prepare now or wait, overtime or push-outs". The engine has no setting for
   those three, so the menu offers 11 real settings instead (safety weeks, bid limit,
   weekly budget, and so on). *Recommended: reword that table cell to what the menu
   holds.* I have not changed the storyline's wording without asking.
10. **Judgements beside a rule-based run.** On the story screen the LLM's entries are
    shown next to the recorded rule-based conversation; they are not messages of that run.
    The screen says so in the footnote. *Recommended: keep it, and re-record the trace
    from the LLM arm once real answers exist.*
11. **The old recorder.** `scripts/demo/record-demo.mjs` and `docs/demo/video-script.md`
    (WP D4) are replaced by `scripts/demo_video/control_tower/` in phase 3.
    *Recommended: delete both when phase 3 lands.*
12. **12 MB of screenshots in the repository.** *Recommended: keep them for this review
    and delete `docs/demo/review/*.png` when phase 3 lands.*
