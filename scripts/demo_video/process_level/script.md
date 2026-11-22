# Process-Level Network - video script (first version)

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, on-screen script, cover and closing slide) and the
terminology apply to this video exactly as they do to the Product-Level one.

- `**Voice:**` is what the narrator says. The first sentences of the opening and of the graph shot are the author's
  own Voice 11 and 12, kept word for word (without the "Finally").
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold (KPI and button names).
- `**Card:**`, `**Layout:**`, `**People:**`, `**Contact:**`, `**Lab:**`, `**Corner:**` are the cover and closing slide.
- `**Screen:**` is a note for you; the actions are in `shots.mjs`.
- `**Needs:**` `signin` means the shot must be recorded as the super user.

**Change one thing, redo one shot.** Edit a shot's text, run `build process_level record P05`, then `build process_level assemble`.

Open questions for the author are marked **TO CHECK** at the end of the shot.

---

### P01 · Introduction
**Card:** | Process-Level Network | Which components limit our production capacity?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Corner:** Media support | Ngan Ho
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** The Process-Level Network models operations and material flows inside the focal firm. By breaking down products into their core components using the Bill of Materials, this view identifies hidden bottlenecks and optimization opportunities.

### P02 · The network graph
**Screen:** The network graph appears. The pointer runs along the legend, from Suppliers to Customers.
**Box:** Stages and BOM depth | Suppliers, then Materials by **BOM depth** (3, 2 and 1), the Finished product and its Customers, left to right.\nThe small number is how many nodes are in each stage: 11 suppliers, 3 + 6 + 4 = 13 materials, 1 product, 2 customers.
**Voice:** This view maps the hierarchical interactions across manufacturing tiers. The deepest components, at BOM depth 3, are built into parts at depth 2, then into the assemblies at depth 1, and finally into the finished product for 2 customers.

### P03 · Summary tiles
**Screen:** The four tiles: Nodes, Edges, BOM depth and Products, in one rectangle around the whole area, with one arrow to the box.
**Box:** The figures | **Nodes**: 27, every supplier, component, product and customer.\n**Edges**: 26 flows between them.\n**BOM depth**: 3 levels, from the deepest component to the product.\n**Products**: 1 finished product.
**Voice:** The network has 27 nodes, joined by 26 edges. The Bill of Materials is 3 levels deep, and it makes 1 product.

### P03B · Analysis status
**Screen:** The status line above the graph: the graph version, and the green "Analysis current" badge.
**Box:** Analysis status | **Process graph**: the version of this level's graph, and a short code that identifies its content.\n**metrics computed**: when the stored figures were calculated, and whether they were reused or recalculated.\n**Analysis current**: the figures were computed on exactly this graph. If the data moves on, the badge says so.
**Voice:** A badge tells you which version of the graph the figures were computed on, and whether they are still up-to-date.

### P04 · Flow volume
**Screen:** The pointer goes to the 100 on the edge between P-CONTROL and the customer C-ASSEMBLY.
**Box:** Flow volume | Units per week moving along an edge between two nodes. 100 units of P-CONTROL a week go to C-ASSEMBLY.
**Voice:** Every edge carries its exact flow volume, in units per week. By tracking these volumes, users can directly see how component-level constraints impact final production capacity.

### P05 · Component details
**Screen:** Click A-ELEC. The Component details card fills in.
**Box:** Component details | The selected component's edges and its place in the Bill of Materials.\n**Incoming connections** and **Outgoing connections**: its edges in and out.\n**Flow volume**: the units per week that move through it.\n**Chain position**: Sub-assembly, BOM depth 1.
**Voice:** Select a component to see its incoming and outgoing edges, its flow volume, and where it sits in the Bill of Materials.

### P05B · Focus process chain
**Screen:** Click A-ELEC. The Focus process chain button is outlined and explained. Click it: only the chain through A-ELEC stays on the graph.
**Box:** Focus process chain | Shows only the chain through the selected component: everything that feeds it and everything it feeds. Double-clicking a node does the same.
**Box:** One chain | The components and suppliers behind A-ELEC, A-ELEC itself, the product and its 2 customers.\n**Show all** brings the rest of the graph back.
**Voice:** Focus process chain shows only the chain through the selected component: what feeds it, and what it feeds. Double-clicking a node does the same.

### P06 · Toolbar
**Screen:** Nothing is clicked. The five buttons are outlined in one rectangle around the toolbar, with one arrow to a box that names each of them.
**Box:** Toolbar | **All Nodes**: shows one branch of the Bill of Materials.\n**Hide labels**: clears the flow volumes.\n**Search**: finds a node.\n**Analytics**: opens the charts and tables.\n**Refresh data**: reloads the data.
**Voice:** The toolbar has 5 buttons. All Nodes shows one branch of the Bill of Materials. Hide labels clears the flow volumes. Search finds a node. Analytics opens the charts and tables, and Refresh data reloads the data.

### P06A · All Nodes
**Screen:** The All Nodes list is explained. Open it: the four BOM depth 1 components are listed. Pick A-ELEC: the graph reduces to its branch.
**Box:** All Nodes | Shows one branch: choose a component at BOM depth 1.
**Box:** One branch | Only what feeds **A-ELEC**, and what it feeds, stays on the graph. Click **Clear Filter** to see everything again.
**Voice:** All Nodes shows one branch of the Bill of Materials. Choose a component at BOM depth 1, and the graph reduces to its branch.

### P06B · Hide labels
**Screen:** The Hide labels button is outlined and explained. Then it is clicked: the flow volumes disappear, and come back on a second click.
**Box:** Hide labels | Clears the flow volumes from the edges, so the structure is easier to see. Click **Show labels** again to bring them back.
**Voice:** Hide labels clears the flow volumes from the edges, so the structure is easier to see. Click it again to show them.

### P06C · Search a node
**Screen:** The Search button is outlined and explained. Click it and type "M-CONN". The matching nodes are suggested. Pick M-CONNECTOR: the graph centres on it and Component details fills in.
**Box:** Search | **Search** finds a node by name.
**Box:** Find a node | Type part of a name. The matching nodes are suggested, with their stage.
**Box:** Selected | The graph centres on the node, and Component details shows its edges and its flow volume.
**Voice:** Search finds a node by name. Type part of its name, and the matching nodes are suggested. Select one, and the graph centres on it and shows its details.

### P06D · Analytics button
**Screen:** The Analytics button is outlined and explained. Click it: the charts and tables open under the graph.
**Box:** Analytics | **Analytics** opens the flow ranking and the level table under the graph.
**Voice:** Analytics opens the charts and tables under the graph.

### P07 · Analytics: top nodes by flow volume
**Screen:** The Top nodes by flow volume card. Then the four BOM depth buttons, in one rectangle; BOM depth 1 is clicked, then BOM depth 3.
**Box:** Top nodes by flow volume | The nodes that handle the most flow, in and out.\nAt BOM depth 2, **M-SCREW** leads with 1,560 units a week: 780 in and 780 out.
**Box:** BOM depth | Click a **BOM depth** to compare the nodes at the same level of the Bill of Materials.
**Voice:** Top nodes by flow volume ranks the components by the flow they handle. Filter by BOM depth to compare like with like. At depth 2, M-SCREW carries the most.

### P08 · Analytics: level connectivity
**Screen:** The Level connectivity summary card.
**Box:** Level connectivity summary | One row per level: the **Nodes** in it, the average connections in (**Avg in**) and out (**Avg out**), and the average flow (**Avg flow**).\nA level that is thin or concentrated is a structural risk.
**Voice:** The level connectivity summary has one row for each level of the Bill of Materials. It shows how many nodes are at that level, how many connections they have on average, and their average flow volume. A level with few nodes that carries a large flow is a structural risk.
**TO CHECK:** the Type column lists the supplier rows as "BOM depth 4/3/2/1", which disagrees with the BOM depth tile (3). See the notes after this script.

### P09 · Follow a bottleneck
**Screen:** M-SCREW leads the ranking. Back on the graph, click M-SCREW and Focus process chain: S-FAST feeds it, A-HOUSING depends on it.
**Box:** Where flow concentrates | **M-SCREW** handles the most flow: 1,560 units a week.
**Box:** Its chain | One supplier, **S-FAST**, feeds **M-SCREW**, and **A-HOUSING** depends on it.\nThe supplier is where a disruption can start.
**Voice:** To follow a bottleneck, start from the ranking: M-SCREW handles the most flow. Focus on its chain. A single supplier, S-FAST, feeds it, and the sub-assembly it goes into depends on it.

### P10 · Disrupt the supplier
**Screen:** Click S-FAST, the supplier of M-SCREW. Click Add disruption event: the dialog opens on S-FAST.
**Box:** The supplier | **S-FAST** supplies **M-SCREW**, the bottleneck.\nA material cannot be disrupted by itself: its supplier is. Only the plant or a supplier can be disrupted.
**Voice:** To test the bottleneck, add a disruption event. A material cannot be disrupted by itself, only the plant or a supplier can. So choose the supplier of M-SCREW: S-FAST.

### P11 · Effect, start and duration
**Screen:** Capacity reduction, then Lead-time delay. Set the start to week 20 and the duration to 6 weeks.
**Box:** Capacity reduction | The share of the supplier's weekly capacity that is lost (**Capacity lost**). At 50%, half of what it normally ships still arrives.
**Box:** Lead-time delay | The supplier still ships, but late: every delivery waits until the event is over.
**Box:** When and how long | A run week, a calendar week or a date, and a duration of 1 to 52 weeks.
**Voice:** The disruption is either a capacity reduction or an lead-time delay. Then choose when it starts and how long it lasts: here, 6 weeks from week 20.

### P12 · Save the scenario
**Screen:** Save to a new scenario named "S-FAST disruption". The summary line. Create the scenario. Then the Simulation Lab row in the sidebar is outlined, with the box beside it.
**Box:** Summary | The disruption event and where it is saved: a new scenario, or one you already have.
**Box:** Scenario created | The scenario now exists in the **Simulation Lab**, ready to run.
**Needs:** signin
**Voice:** The event is saved in a new scenario, and the summary shows exactly what will be created. From here, the scenario opens in the Simulation Lab, where it can be simulated.
**TO CHECK:** Create scenario really creates a scenario in the project (it is the only shot that writes data).

### P13 · Thank you
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** Thank you for your attention.
