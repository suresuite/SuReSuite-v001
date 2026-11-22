# Simulation Lab - video script (first version)

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, on-screen script, cover and closing slide) and the
terminology apply to this video exactly as they do to the Product-Level one.

- `**Voice:**` is what the narrator says. The openings of P01, P06 and P08 follow the author's own Voices 13, 14 and 15
  (without "Following the network analysis, we move to"). The page is called **Simulation Lab** on screen; the voice may
  also say **Simulation Center**.
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold (KPI and button names).
- `**Card:**`, `**Layout:**`, `**People:**`, `**Contact:**`, `**Lab:**`, `**Corner:**` are the cover and closing slide.
- `**Needs:**` `signin` means the shot must be recorded as the super user (the demo account cannot run a simulation).
- `**TO CHECK:**` is an open question for the author. **UNTESTED** means the shot's actions could not be tried: they
  need the super user.

**The tour (P02 to P11) only EXPLAINS: it clicks nothing that edits a scenario, because in the Lab every edit is saved at once. The click-through (P12 to P12C) happens on a NEW scenario made from a stress test, so no saved scenario is changed. Those four shots need the super user and are UNTESTED.**

---

---

### P01 · Introduction
**Card:** | Simulation Lab | What happens to our supply chain when a supplier fails?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Corner:** Media support | Ngan Ho
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** The unified Simulation Center translates multi-tier network data into actionable resilience strategies. By simulating various disruption scenarios, this center provides the critical insights needed to inform data-driven, resilient decision-making.

### P02 · The five stages
**Screen:** The stage bar at the top, outlined with one arrow to a box that names each stage.
**Box:** Stages | **Setup**: the model, the engine and the run window.\n**Recovery playbook**: the disruptions, and how the chain responds.\n**Run**: starts the simulation.\n**Results**: the outcome of a run.\n**Compare**: scenarios side by side.
**Voice:** There are 5 stages, in order: set it up, choose the disruptions and the response, run it, read the results, and compare.

### P03 · Scenarios
**Screen:** The Scenarios list on the left: the validated baseline and the disruptions saved so far. The whole list is outlined, down to its last scenario. The Library button is part of it.
**Box:** Scenarios | A scenario is a saved what-if.\n**Policy validation (auto)** is the validated baseline: the reference without a disruption.\nThe others are disruptions, such as **Plant shutdown May 2026 (3 wk)** and **Microcontroller outage May 2026 (10 wk)**.\n**Library** holds more.
**Voice:** A scenario is a saved what-if. One is the validated baseline, with no disruption. The others are disruptions.
**TO CHECK:** every video that saves a scenario (Product, Process and Firm) adds one to this same project: S-CONN, S-FAST and S-MCU disruption. Delete them (the x on each row) before recording this video, or keep them: the shot and the voice work either way.

### P04 · Model, engine and protocol
**Screen:** The Setup stage: the Model and Engine, the Protocol line, and the Unlock settings notice.
**Box:** Model, engine, protocol | **Model**: the Validated Model the scenario runs under.\n**Engine**: the build of the simulation engine.\n**Protocol**: 10 replications, 104 weeks, results from week 50.\nThey follow the Validated Model. **Unlock settings** changes them, and the change is recorded on the run.
**Voice:** Every run states which model and which engine it used. The protocol follows the Validated Model, and changing it is recorded.

### P05 · Parameters
**Screen:** The Run window and Precision cards are outlined, then the whole Objective card, down to its Primary KPI row.
**Box:** Run window and precision | **Run window**: a horizon of 104 weeks, with the steady state from week 50.\n**Precision**: 10 replications, a seed, and a stopping rule.
**Box:** Objective | The KPI the scenario is ranked on.\n**Primary KPI**: Fill rate here. The others are OTIF, Lead time, Profit and Utilization.
**Voice:** The horizon, the warm-up, the replications, and the one measure that matters most.

### P06 · The disruption schedule
**Screen:** Select the Microcontroller outage scenario and open the Recovery playbook stage. The Disruption schedule card is outlined.
**Box:** Disruption schedule | A scenario is a list of disruption events. Each one says **which node**, **what effect**, **when it starts** and **how long it lasts**.\n**Event 1** here: a lead-time delay at **S-MCU**, the microcontroller supplier, from week 70, for 10 weeks.\n**Add disruption event**: up to 5 events in one scenario.
**Voice:** A scenario is a list of disruption events. Here, the microcontroller supplier S-MCU is delayed from week 70, for 10 weeks. Each event says which node, what effect, when it starts and how long it lasts. Up to 5 events can be combined in one scenario.

### P06A · The 2 effects and their parameters
**Screen:** Open the Recovery playbook stage. The Effect switch is outlined and explained. Click Capacity reduction: the 4 parameters it needs are outlined. Click Lead-time delay: the 3 it needs are outlined. The effect is then put back as it was.
**Box:** The 2 effects | **Lead-time delay**: the node still ships, but late. Every delivery waits until the event ends.\n**Capacity reduction**: a share of the node's weekly capacity is lost.
**Box:** Capacity reduction: 4 parameters | **Disrupted node**: the plant or a supplier.\n**Disruption event start time**: a run week, a calendar week or a date.\n**Disruption event duration**: 1 to 52 weeks.\n**Capacity lost** (%): the share that is lost. At 50%, half of the weekly capacity remains.
**Box:** Lead-time delay: 3 parameters | **Disrupted node**: the plant or a supplier.\n**Disruption event start time**: a run week, a calendar week or a date.\n**Disruption event duration**: 1 to 52 weeks.\nNothing more: the deliveries wait until the event ends.
**Voice:** An event has 2 possible effects. A capacity reduction needs 4 parameters: the node, the start time, the duration, and the capacity lost. A lead-time delay needs only 3: the node, the start time and the duration.
**TO CHECK:** this shot CLICKS the two effects on the saved Microcontroller outage, and the Lab saves every click at once. It puts the effect back when it ends (also if it fails), so the scenario finishes as it began: check the scenario still reads "Lead-time delay · S-MCU · weeks 70-79" afterwards.

### P06B · The recovery playbook
**Screen:** The Recovery playbook card: the playbook list, Save as new, and the Recovery enabled switch are outlined.
**Box:** Recovery playbook | How the chain responds to the disruption.\n**Playbook list**: a saved playbook, or a custom one.\n**Save as new**: keeps the one you built.\n**Recovery enabled**: when it is off, the disruption hits raw and no mitigation runs.
**Voice:** The recovery playbook says how the chain responds. Choose a saved playbook or build your own, and switch recovery off to see the disruption hit raw.

### P06C · The 5 response strategies
**Screen:** Each of the 5 strategies is clicked on: its parameters appear in its card, which is outlined with its own box. It is then switched off again.
**Box:** Backup supplier | While a supplier is disrupted, its materials' orders go to another qualified supplier.\n**Backup supplier lead time** (weeks): blank uses each backup's own lead time.\nA backup is added with its **Supplier**, **Lead time** (weeks), **Unit price** and **Capacity** (units a week, blank = unlimited).
**Box:** Safety stock | Extra cover for the disrupted supplier's materials, held only between 2 weeks, with its holding cost charged only then.\nFor each material: **Days of cover**, **Start week** and **End week**.
**Box:** Overtime production | Overtime shifts start when the revenue gained is greater than the overtime cost.\n**Overtime cost** (% of the product price): 5% by default.
**Box:** Material reallocation | Shared materials go where they earn the most revenue, re-planned over a rolling horizon during a disruption.\n**Planning horizon** (weeks): 4 by default.\n**Annual planning labor cost** (EUR): 6,240 by default.
**Box:** Expedite shipments | Shipments already on their way are accelerated when the expedite revenue is greater than its cost.\n**Expedite cost** (% of the material cost per order): 3% by default.
**Voice:** There are 5 response strategies, and each is switched on with a click, so that its parameters appear. A backup supplier takes over the orders. Safety stock holds extra cover for a few weeks. Overtime production adds shifts. Material reallocation shares the scarce materials where they earn most. And expediting speeds up the shipments already on their way. Each one has its own parameters.
**TO CHECK:** this shot switches each strategy on and off on the saved Microcontroller outage (the Lab saves every click at once), and switches the last one off even if it fails. Check afterwards that the 5 boxes are unticked.

### P07 · Run
**Screen:** Click the Run stage: the Validated Model, the pre-run check, and the Run button.
**Box:** Run | A run starts only when its checks pass.\n**Validated Model**: the scenario runs under one.\n**Pre-run check**: the inputs and the capacity are checked first.\nThe result of the latest run is listed below.
**Voice:** A run starts only when its checks pass. Then it sends its 10 replications to the server.
**TO CHECK:** in the demo the Run button is greyed ("Your role on this project (Viewer) does not include Run Simulations"). The super user's screen will show it active.

### P08 · Results: how to read the page
**Screen:** Select the Microcontroller outage and open the Results stage. The result header is outlined.
**Box:** Results | Read the page from the top:\n**Monte Carlo result**: 10 replications, with the engine build, marked validated.\n**Inventory over time** and **Capacity utilization**: what happened, week by week.\n**Convergence** and **Weekly traces**: whether 10 replications are enough, and whether they agree.\n**KPI summary**: every KPI in one table.
**Voice:** Once simulated, the dashboard evaluates network resilience. Read it from the top: the result header, then inventory and capacity over time, then the convergence and the weekly traces, and last the table of KPIs.

### P08A · Inventory over time
**Screen:** The Inventory over time chart. Then weeks 75 to 83 are outlined.
**Box:** Inventory over time | The stock, week by week, as the **mean of the 10 replications**.\n**Value** or **Units** switches the scale. **Materials**, **Finished goods** and **Total** are the 3 lines.\nThe band is the spread of the replications, and the dashed line marks the end of the warm-up.
**Box:** The outage | The stock sags until week 77, when the microcontrollers stop arriving.\nIn **week 79**, the delayed deliveries arrive, and it jumps back to about 21,000 EUR before returning to normal.
**Voice:** Inventory over time shows the stock, week by week. During the microcontroller outage the stock sags, and when the delayed deliveries arrive in week 79, it jumps back up.

### P08B · Capacity utilization
**Screen:** The Capacity utilization chart. Then weeks 75 to 84 are outlined.
**Box:** Capacity utilization | What the plant produced, against its capacity.\n**Plant** or **Suppliers** switches the view. The dashed line is the capacity, 150 units a week.\n**Capacity held these products back** counts the weeks when capacity was the limit: 6.9 of 52 here.
**Box:** The outage | The plant normally produces about 130 of its 150 units a week.\nIn **weeks 78 and 79**, without microcontrollers, it stops. Then it runs at the full capacity of 150 for about 5 weeks, to catch up.
**Voice:** Capacity utilization shows what the plant produced against its capacity. It runs at about 130 of 150 units a week. Without the microcontrollers it stops, in weeks 78 and 79, and then runs at the full capacity of 150 for about 5 weeks to catch up.

### P08C · Convergence and weekly traces
**Screen:** The Convergence chart, then the Weekly traces chart with its KPI tabs.
**Box:** Convergence | The fill rate as replications are added: the mean settles, and the band narrows.\nIf the band is narrow, 10 replications are enough.
**Box:** Weekly traces by replication | One line per replication, for the **Fill rate**, **Backlog**, **Inventory** or **Revenue** tab.\nThe black line is the mean. Lines that stay together mean the replications agree.\nHere, the fill rate drops close to zero around week 78, then recovers.
**Voice:** Convergence shows whether 10 replications are enough: the mean settles, and the band narrows. The weekly traces show every replication, so you can see whether they agree. Here, the fill rate drops close to zero around week 78, and then recovers.

### P08D · The KPI summary
**Screen:** The KPI summary table: its header, then the first KPI rows (outlined without covering the header), then the cost and recovery rows.
**Box:** KPI summary | One row per KPI, over the 10 replications.\n**MEAN**: the average.\n**+/- 95% CI**: the uncertainty of the mean.\n**Σ**: the standard deviation.\n**MIN** and **MAX**: the extremes.\n**N**: the replications.
**Box:** What to read first | **Fill rate (α)**: 88.41%, against 99.98% before the disruption.\n**Lost sales (value)**: 19,162 EUR.\n**Peak backlog (units)**: 211.\n**Plant capacity utilization**: 82.4%.
**Box:** Cost and recovery | **Cost of resilience**: 31,270 EUR, the holding, premiums, expediting, overtime, lost sales and penalties together.\n**Time to recover**: 13.9 weeks until the fill rate is back in its normal band.\n**Time to survive**: 6.4 weeks for which it stays inside it.
**Voice:** The KPI table sums it up, with the mean, the confidence interval, the spread, the minimum and the maximum of the 10 replications. Read the fill rate, 88.4 percent, the lost sales, the cost of resilience, and the time to recover: 13.9 weeks.

### P08E · A different pattern: the plant shutdown
**Screen:** Select the Plant shutdown scenario and open its Results. The Inventory over time chart is outlined, then weeks 69 to 76.
**Box:** Plant shutdown | The plant stops for 3 weeks, from week 70.\nThe opposite pattern: the materials keep arriving, and nothing uses them, so the stock **rises** to about 24,000 EUR in week 72, then falls back.
**Voice:** A plant shutdown shows the opposite pattern. The plant stops in week 70, so the materials keep arriving and pile up: the inventory rises to about 24,000 euros, and then falls back.


### P09 · Compare
**Screen:** Click the Compare stage. The comparison header is outlined, then the Fill rate row, then the Cost of resilience row.
**Box:** Compare | Every KPI against the baseline, with the difference and its uncertainty.\nThe header counts how many changes are worse, and how many are within noise.
**Box:** Fill rate (α) | **Fill rate (α)**: the share of demand met on time from stock. It is the baseline's value, then each scenario's difference.
**Box:** Cost of resilience | **Cost of resilience**: what being resilient costs, as the baseline's value and each scenario's difference.
**Voice:** By analyzing these outcomes, users can pinpoint critical vulnerabilities, identify worst-case scenarios, and track customizable KPIs, such as fill rates, revenue loss or time-to-recover.

### P10 · Stress-test experiments
**Screen:** Click the Stress-test experiments card. The list opens: the 2 presets that run today are outlined, then the 5 marked in red.
**Box:** Stress-test experiments | 7 presets. Pick one: it creates a scenario with its disruption schedule, which you edit and run.\nThese 2 run on the engine today:\n**Single-supplier outage**: a lead-time delay at the top-volume supplier, weeks 17 to 18.\n**Plant shutdown**: a lead-time delay at the plant, weeks 17 to 18.
**Box:** Not simulated yet | **Material shortage**, **Lead-time shock**, **Demand surge**, **Multi-hit** and **Nexus-node attack** are listed, but the engine cannot disrupt materials, edges, customers or nodes yet.\nA run would complete with no disruption, and the list says so in red.
**Voice:** Stress-test experiments offers 7 ready-made presets. Two run on the engine today: a single-supplier outage and a plant shutdown. The others are listed, and marked as not simulated yet.
**TO CHECK:** the previous version of this box called all 7 "ready-made tests". Only 2 run today; the page says so for the other 5.


### P11 · Surrogate model
**Screen:** The Surrogate model card is outlined and explained. Click it: a panel opens.
**Box:** Surrogate model | A faster stand-in for the simulation, for large stress tests.\n**Coming soon**: it is not built yet, and nothing is shown until it is.
**Voice:** A faster surrogate model for large stress tests is on the way.

### P12 · A stress test: create the scenario
**Screen:** Click the Stress-test experiments card, then the Single-supplier outage preset. A new scenario appears in the list, with a lead-time delay at the top-volume supplier.
**Box:** A new scenario | Picking a preset **creates** a scenario with its disruption schedule. It is not run yet.\nSelect it to edit it, then run it.
**Voice:** To run a stress test, open the list and pick a preset. A single-supplier outage creates a scenario with its disruption schedule, ready to edit.
**Needs:** signin
**TO CHECK:** it creates a real scenario named "[Stress] Single-supplier outage" each time it is recorded. Delete the older ones (the x on each row) before a new take: the next shots work on the first one in the list.

### P12A · Try both effects
**Screen:** Select the new scenario, open the Recovery playbook stage. Click Capacity reduction: the Capacity lost field appears and is outlined. Then click Lead-time delay again.
**Box:** Capacity reduction | **Capacity lost** appears: the share of the node's weekly capacity that is lost.\nAt 50%, half of the weekly capacity remains.
**Box:** Lead-time delay | No extra parameter: the deliveries from the node wait until the event ends.
**Voice:** Now edit the effect. With a capacity reduction, the capacity lost appears: 50 percent means that half of the weekly capacity remains. With a lead-time delay, there is nothing more to enter: the deliveries wait until the event ends.
**Needs:** signin
**TO CHECK:** UNTESTED. It edits the NEW scenario only. The Lab saves every edit at once, which is why the tour never clicks on a saved scenario.

### P12B · Try a recovery strategy
**Screen:** Select the new scenario. Switch on Backup supplier: its lead-time field appears. Switch on Overtime production: its cost field appears.
**Box:** Backup supplier | **Backup supplier lead time** (weeks) appears. Leave it blank to use each backup's own lead time.
**Box:** Overtime production | **Overtime cost** (% of the product price) appears, with 5% already in it.
**Voice:** Add a response. Switching on a backup supplier asks for its lead time, and overtime production asks for the overtime cost.
**Needs:** signin
**TO CHECK:** UNTESTED. It edits the NEW scenario only.

### P12C · Run it
**Screen:** Select the new scenario, open the Run stage and click Run. The recording jumps ahead while it runs.
**Box:** Run | One click starts the 10 replications on the server.\nThe **Latest run** card follows them: queued, running, done.
**Voice:** Then run it. Ten replications go to the server, and the results open when they are done.
**Needs:** signin
**TO CHECK:** UNTESTED (it starts a real run, and waits up to 20 minutes). The Validated Model shows "stale" after the Policies workflow, and the setup says "re-validate": if the app refuses the run for that reason, validate again on the Policies page first.


### P13 · Thank you
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** Next steps include further development of proactive management contributions and integration of more features. Thank you for your attention.
