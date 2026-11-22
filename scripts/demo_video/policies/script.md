# Supply Chain Policies - video script (first version)

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, on-screen script, cover and closing slide) and the
terminology apply to this video exactly as they do to the Product-Level one.

- `**Voice:**` is what the narrator says. The phrase "set up sourcing, production, and inventory policy" is the
  author's own (Voice 5).
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold (KPI and button names).
- `**Card:**`, `**Layout:**`, `**People:**`, `**Contact:**`, `**Lab:**`, `**Corner:**` are the cover and closing slide.
- `**Needs:**` `signin` means the shot must be recorded as the super user (the demo account can only read this page).
- `**TO CHECK:**` is an open question for the author. **UNTESTED** means the shot's actions could not be tried: they
  need the super user, so the first recording may fail there and needs a look.

**Part 1 (P02 to P09) is a tour of the page and was recorded on the demo account. Part 2 (P10 to P15) is the
workflow: raise a safety stock, run and validate the model, save it. It writes data and is UNTESTED.**

---

### P01 · Introduction
**Card:** | Supply Chain Policies | How should our supply chain source, produce and hold stock?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Corner:** Media support | Ngan Ho
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** On the Policies page, users can set up sourcing, production, and inventory policy. The same page then validates the model, before it is used to test disruption scenarios.

### P02 · The three tabs
**Screen:** The three tabs, Policies, Guide and Data map, outlined with one arrow to a box that names each of them.
**Box:** Tabs | **Policies**: the grid where you set the policies.\n**Guide**: points you to a starting point.\n**Data map**: documents every column.
**Voice:** The page has 3 tabs. Policies is where the policies are set. Guide points you to a starting point, and Data map documents every column.

### P02A · Guide
**Screen:** The Guide tab is outlined and explained. Click it: the Guide me card asks what matters most.
**Box:** Guide | **Guide** asks 2 questions, then points to the right stage and a preset: Service level, Total cost, Resilience or Sustainability.
**Voice:** New to the page? The guide asks what matters most, and points you to a starting point.

### P02C · Guide: an example
**Screen:** The Guide tab. The 4 answers to question 1 are outlined. Click Resilience: question 2 appears, with 3 answers outlined. Click "Supplier side feels fragile": the recommendation appears and is outlined. Nothing is applied.
**Box:** Question 1 | **What matters most right now?** 4 answers, each with its aim:\n**Service level**: hit OTIF and fill rate every period.\n**Total cost**: the lowest landed, holding and stockout cost.\n**Resilience**: survive disruptions with a minimal hit.\n**Sustainability**: reduce carbon and waste across the chain.
**Box:** Question 2 | **Where do you feel the weakest link is?** Three answers: **Supplier side feels fragile**, **Plant struggles to keep up** or **Customer service is slipping**.\nThe answer decides which stage to open.
**Box:** Recommendation | **Stage**: supplier.\n**Preset**: Resilient.\nThe steps: open the Supplier stage, apply the Resilient preset, and configure the failover trigger.\nThe guide only recommends: it changes nothing itself.
**Voice:** Here is an example. Choose what matters most, say Resilience. Then say where the weakest link is, such as the supplier side. The guide recommends the Supplier stage and the Resilient preset, with the steps to follow.

### P02B · Data map
**Screen:** The Data map tab is outlined and explained. Click it: the documentation of every column.
**Box:** Data map | **Data map** describes every column of the page: what a cell shows, where an edit is saved, what the engine uses, and whether an edit changes a run.
**Voice:** The data map documents every column, so nothing is a black box.

### P02D · Data map: the Policies page, column by column
**Screen:** The Data map tab, on its first view. The legend of badges is outlined, then the header of the table, then its first row, the planning unit.
**Box:** The badges | Each column of the Policies page is marked by what an edit does to the run:\n**changes the run**: the engine reads it.\n**only when...**: it counts only under a condition.\n**shown ≠ run**: the page shows one thing and the run uses another.\n**ignored by the run**: the engine does not read it.\n**disabled**: it cannot be edited.\n**information**: it explains, and changes nothing.
**Box:** The 6 columns | **Column**: the control or the field.\n**Cell shows (from)**: where the value on the page comes from.\n**An edit is saved to**: where a change is stored.\n**The engine uses**: what the simulation reads, and the default when the cell is blank.\n**Edit changes the run?**: the badge.\n**Condition**: when it applies.
**Box:** An example | **Planning unit**: fixed to week, with day and month disabled.\nAn edit is saved in the browser only, and the engine always steps in weeks. So it is **information**.
**Voice:** The data map documents every column of the Policies page: what the cell shows, where an edit is saved, what the engine uses, and whether an edit changes a run. Take the planning unit: it is fixed to weeks, saved only in the browser, and the engine always steps in weeks.

### P02E · Data map: from uploaded data to the engine
**Screen:** Click the second view, Uploaded data → engine. Its explanation is outlined, then two rows: unit_price, which is used, and lead_time_unit, where a default is applied.
**Box:** From data to engine | Every column of every dataset the simulation reads, with its status:\n**used**: read directly.\n**fallback active**: the master field is empty, so the engine takes it from your inbound or outbound data.\n**default applied**: no data source, so an engine default fills in.\n**unused**: the engine ignores the column.
**Box:** Two examples | **unit_price** is **used**: 11 of 11 lanes have one.\n**lead_time_unit** is **default applied**: 0 of 11 lanes state a unit, so the lead time is read as weeks.
**Voice:** A second view follows the uploaded data into the engine. Each column is marked used, fallback active, default applied, or unused. For example, the unit price is used, but no lane states a lead time unit, so weeks are applied.

### P03 · Model setup
**Screen:** The Model setup card.
**Box:** Model setup | **A · Model version**: the saved version of the policies you work on. Here, Policy 20261112, Baseline - customer terms.\n**B · Planning unit**: lead times are read in weeks.\n**C · Configure SC policies**: the stages to work through.\nThe horizon is 104 weeks, from 16 January 2025.
**Voice:** A model is a saved version of the policies, with its planning unit and its horizon: 104 weeks.

### P03B · Save a model version
**Screen:** The Save model version and History buttons are outlined and explained. They are not pressed.
**Box:** Versions | **Save model version** saves the policy settings as a named version you can return to.\n**History** lists the saved versions: 3 here.
**Voice:** The policies are saved as a named version, so you can always return to them. History lists the versions.

### P04 · The four stages
**Screen:** The four stage cards, outlined with one arrow to a box that names each of them.
**Box:** Stages | **Supplier**: the sourcing lines, 14 here.\n**Focal plant**: the plant's production rules.\n**Customer**: fulfillment and demand for each customer.\n**Run & validate**: checks, runs and validates the model.
**Voice:** There are 4 stages. Supplier, Focal plant and Customer set the policies, and Run and validate tests them.

### P05 · The supplier stage
**Screen:** The Supplier stage. The BOM tree and flat buttons are outlined and explained, then flat is clicked and BOM tree again.
**Box:** Supplier stage | One line per supplier and material, laid out along the Bill of Materials: 14 lines.\n**BOM tree**: grouped by assembly.\n**flat**: one plain list.
**Voice:** The supplier stage lists every sourcing line, along the Bill of Materials, as a tree or as a flat list.

### P05B · Column groups
**Screen:** The SOURCING, INVENTORY and TRANSPORT buttons, outlined with one arrow to a box.
**Box:** Column groups | **SOURCING**: the supplier's price, cost, minimum order quantity and lead time.\n**INVENTORY**: the inventory policy type, initial stock, safety stock and holding cost.\n**TRANSPORT**: the transport columns.
**Voice:** The columns come in groups: sourcing, inventory and transport.
**TO CHECK:** the TRANSPORT group is greyed out on this page. Say what it holds, or leave it out.

### P05C · Where a number came from
**Screen:** The colour legend above the grid.
**Box:** Where a number came from | Every value is marked: **from project data**, **imputed average**, **derived fallback**, **suggested**, **saved override** or **edited**.\nNothing is shown without saying where it came from.
**Voice:** Every number says where it came from: the project data, a fallback, a saved override, or an edit.

### P05D · The policies of the supplier stage
**Screen:** Open M-MCU. On its S-MCU line, the Policy type list is opened: 5 types. It is closed without choosing, and the Lead-time shape list is opened the same way.
**Box:** Inventory policy | The replenishment rule of each line, in 5 types:\n**Min-max (s, S)**: when stock falls to s, order up to S.\n**Base stock (S)**: always order up to S.\n**(R, Q)**: when stock falls to the reorder point R, order a fixed quantity Q.\n**Periodic review (T, S)**: every T days, order up to S.\n**MRP (from the plan)**: order what the plan needs, net of stock and of orders on the way.
**Box:** Lead-time shape | How the lead time varies around its value: **deterministic** (it never varies), **normal**, **lognormal**, **gamma**, **triangular** or **uniform**.
**Voice:** On each sourcing line, the inventory policy is chosen from 5 types: min-max, base stock, R-Q, periodic review, or MRP from the plan. The lead time can also be given a shape, from deterministic to uniform.

### P06 · The focal plant
**Screen:** Click the Focal plant stage: one line, the plant and its product. Its three key columns are outlined from header to value.
**Box:** Focal plant | The plant's own rules, on one line:\n**Sell price**: the price per unit, 60 € here.\n**Prod. capacity**: the units it can make a week, 150 here.\n**Prod. lead time**: the weeks it takes to make a unit.
**Voice:** The plant has its own rules: its sell price, its production capacity of 150 units a week, and its production lead time.

### P06B · The policies of the plant
**Screen:** The Production lead-time shape list is opened and closed without choosing.
**Box:** Plant policies | **Production lead-time shape**: how the production lead time varies: **deterministic**, **normal**, **lognormal**, **gamma**, **triangular** or **uniform**.\n**FG inventory**: **MTS** makes to stock and holds finished goods, **MTO** makes to order.
**Voice:** The plant has policies too: the shape of its production lead time, and whether it makes to stock or to order.

### P07 · The customers
**Screen:** Click the Customer stage: two lines, C-ASSEMBLY and C-SERVICE. The fulfillment columns are outlined, then the demand columns.
**Box:** Fulfillment | Where each customer is served from, and what happens to orders that cannot be met.\n**Sourcing firm**: who serves it, here the plant.\n**Backorder**: whether an order that cannot be met waits.\n**Priority**: its weight when stock is short.
**Box:** Demand | How each customer's demand is generated.\n**Demand mode**: the way the demand is described.\n**Distribution**: the shape of its randomness.
**Voice:** Each customer has its own rules. Fulfillment says where it is served from and what happens to an order that cannot be met. Demand says how its demand is generated.

### P07B · The policies of the customers
**Screen:** The Distribution list of a customer is opened and closed without choosing.
**Box:** Customer policies | **Demand mode**: forecast, model or schedule.\n**Distribution**: deterministic, normal, triangular, triangular_av or poisson.\n**Unmet demand**: an order that cannot be served is lost (lost sales), waits (backorder), or is split (partial backorder).\n**Allocation**: who is served first when stock is short, by priority here.
**Voice:** Each customer has policies as well: how its demand is generated and with which distribution, what happens to an order that cannot be served, and who is served first when stock is short.

### P08 · The grid toolbar
**Screen:** The four buttons above the grid, outlined with one arrow to a box. Nothing is pressed.
**Box:** Toolbar | **Excel**: exports or imports a stage.\n**Apply prefill**: fills the missing primary choices.\n**Reset overrides**: clears your saved changes.\n**Save changes**: saves them.
**Voice:** Export to Excel, prefill what is missing, reset your changes, or save them.

### P09 · Run and validate
**Screen:** Click the Run & validate stage: the four steps.
**Box:** Run & validate | **Verification**: checks the inputs before any run.\n**Run simulation**: 10 replications.\n**Warm-up detection**: finds the opening weeks to discard.\n**Validation**: tests the model against observed data.
**Voice:** Run and validate has 4 steps: check the inputs, run the simulation, detect the warm-up, and validate against observed data.

### P10 · Raise a safety stock
**Screen:** The Supplier stage: open M-MCU (2 lines) and raise the Safety stock of one line to 28 days. Save changes.
**Box:** Safety stock | **M-MCU** is bought from 2 suppliers, S-MCU and S-MCU2, so it has 2 lines.\n**Safety stock**: stock held above the expected need, in days of demand. Here, from 7 to 28 days.
**Voice:** To protect the microcontroller, raise its safety stock from 7 to 28 days, and save the change.
**Needs:** signin
**TO CHECK:** UNTESTED (it edits and saves). Checked on the demo, read-only: M-MCU opens to its 2 lines (S-MCU and S-MCU2), and Safety stock is in days and starts at 7. The shot types 28 into the S-MCU line and clicks Save changes.

### P11 · Verification
**Screen:** The Run & validate stage, step 1. Click Run checks.
**Box:** Verification | Checks the inputs before any run.\n**Blockers** must be fixed. **Warnings** can be accepted.
**Voice:** Before anything runs, the inputs are checked.
**Needs:** signin
**TO CHECK:** UNTESTED.

### P12 · Run the simulation
**Screen:** Open step 2. Click the Multiple runs tab, then Run replications. The recording jumps ahead while it runs.
**Box:** Replications | One run is one random draw. 10 replications show the spread: the result is the mean, with a confidence interval.
**Voice:** One run tells you almost nothing, so the model runs 10 replications, each with its own random draws.
**Needs:** signin
**TO CHECK:** UNTESTED (it starts a real run). The tab and the button names are read from the page; the shot runs the checks first (the app refuses a run otherwise), then waits until a new DONE row appears in the Run queue (up to 15 minutes), and fails with the app's own message if the run is refused. The editor cuts the wait.

### P13 · Warm-up
**Screen:** Continue to step 3. Click Auto-detect, then apply it to the validation.
**Box:** Warm-up | The opening weeks are discarded before anything is measured, so the start-up state does not bias the results.
**Voice:** The first weeks are discarded: the chain has to settle before it is measured.
**Needs:** signin
**TO CHECK:** UNTESTED.

### P14 · Validation
**Screen:** Continue to step 4. Upload the two observed-data files, then click Run validation.
**Box:** Validation | The model is tested against observed weekly data, with 2 statistical tests: **KS** and **Welch t**.\nA KPI passes when both give p >= 0.05.
**Voice:** To trust a model, test it against what really happened. Here, the fill rate and the backlog both pass.
**Needs:** signin
**TO CHECK:** UNTESTED. The observed-data files are in `scripts/demo_project/empirical/`.
**TO CHECK:** (carried over from the old draft, still true) the Warm-up and Validation tables print the fill rate as `1.000 +/- 0.000`, because they show 3 decimals of a fraction. The real figure is 0.9997 +/- 0.0002. Leave it, or show it as a percentage in the app.

### P15 · Save the Validated Model
**Screen:** Enter a model name and the planning period, then click Save Validated Model. A message offers the Simulation Lab.
**Box:** Validated Model | An immutable model: this policy version, this data and this check result, saved together.\nThe Simulation Lab runs its scenarios on it.
**Voice:** Save the result as a Validated Model. From here, it can be tested against disruptions in the Simulation Lab.
**Needs:** signin
**TO CHECK:** UNTESTED. Saving creates a real Validated Model in the project.

### P16 · Thank you
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** Thank you for your attention.
