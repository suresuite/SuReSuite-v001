# Product-Level Network - video script

**This file is the single source for the video.** Edit the words here; the recording reads them.

- `**Voice:**` is what the narrator says. `build voice` writes them out as `[Voice 01]`, `[Voice 02]`, ...
  in the same format as the example script.
- `**Box:**` is the red-outlined text box on screen: `Title | text`. The narrator does not read it.
  A shot can have several boxes; they appear one after another. A hyphen `-`, never an em dash.
- `**Card:**` is a full-screen title card: `Kicker | Title | Subtitle`; `**Layout:** cover` is the red opening card, `**Layout:** slide` the closing slide. Its details are `**People:** Label | Name`, `**Contact:** Name | email`, `**Lab:** Name | Address` and `**Corner:** Label | Name` (lower right).
- In a box, `**Name**` is bold (KPI and button names); `\n` is a line break.
- `**Screen:**` describes what happens. It is a note for you; the actions themselves are in `shots.mjs`.
- `**Needs:**` `signin` means the shot must be recorded as the super user (the demo account cannot read
  it). Without credentials the shot is skipped and the video is assembled without it.
- Rules and terminology: `../README.md` (read it before editing; a shot id may carry a letter, e.g. `P06B`, to slot a shot in without renumbering).

**Change one thing, redo one shot.** Edit a shot's text, run `build record P05`, then `build assemble`. Only
that shot is recorded again.

---

### P01 · Introduction
**Card:** | Product-Level Network | Which are the weakest nodes of our supply chain?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Corner:** Media support | Ngan Ho
**Voice:** The Product-Level Network connects bill-of-materials data to the firm structure. It exposes the most vulnerable components and direct suppliers, and identifies critical nexus materials across the chain.

### P02 · The network graph
**Screen:** The network graph appears. The pointer runs along the legend, Suppliers to Customers.
**Box:** Echelons: the four key stages | Suppliers, Materials, Products and Customers, left to right. The small number is how many nodes are in each stage: 11 suppliers, 10 materials, 1 product, 2 customers.
**Voice:** It features a network graph that visualizes resource flows through 4 key stages: Suppliers, Materials, Products, and Customers. Here, 11 suppliers provide 10 materials, which make 1 product for 2 customers.

### P03 · Flow volume
**Screen:** The pointer goes to the 780 on the edge between S-FAST and M-SCREW.
**Box:** Flow volume | Units per week moving along an edge between two nodes. S-FAST supplies the highest volume: 780 units a week.
**Voice:** Every edge carries a flow volume, in units per week. By tracking inbound and outbound flow volumes, users can see at a glance which nodes carry the most. Here, S-FAST supplies a high volume.

### P04 · Summary tiles
**Screen:** The Nodes and Edges tiles, then the Single-source % tile.
**Box:** Nodes and edges | 24 nodes joined by 23 edges: every supplier, material, product and customer in the model.
**Box:** Single-source % | The share of materials that are provided by exactly one supplier. At 90%, 9 of 10 materials have no backup.
**Voice:** The network has 24 nodes, joined by 23 edges. And 90 percent of the materials are single-source: each one depends on a single supplier.

### P05 · Node details
**Screen:** Click S-PCB. The Node details card fills in.
**Box:** Node details | The selected node's incoming and outgoing edges and flow volume. **Focus supply path** hides everything that is not on its path.
**Voice:** Select any node to see its incoming and outgoing edges and its flow volume, and focus on its supply path.

### P06 · Toolbar
**Screen:** Nothing is clicked. The four buttons are outlined, with one arrow to a box that names each of them.
**Box:** Toolbar | **Hide labels**: clears the flow volumes.\n**Search**: finds a node.\n**Analytics**: opens the charts and the metrics.\n**Map view**: shows the network on a map.
**Voice:** The toolbar has 4 buttons. Hide labels clears the flow volumes. Search finds a node. Analytics opens the charts and the metrics, and Map view shows the network on a map.

### P06A · Hide labels
**Screen:** The Hide labels button is outlined and explained. Then it is clicked: the flow volumes disappear, and come back on a second click.
**Box:** Hide labels | Clears the flow volumes from the edges, so the structure is easier to see. Click **Show labels** again to show them.
**Voice:** Hide labels clears the flow volumes from the edges, so the structure is easier to see. Click it again to show them.

### P06B · Search a node
**Screen:** The Search button is outlined and explained. Click it and type "S-FA". The matching nodes are suggested. Pick S-FAST: the graph centres on it and Node details fills in.
**Box:** Search | **Search** finds a node by name.
**Box:** Find a node | Type part of a name. The matching nodes are suggested, with their stage.
**Box:** Selected | The graph centres on the node, and Node details shows its edges and its flow volume.
**Voice:** Search finds a node by name. Type part of its name, and the matching nodes are suggested. Select one, and the graph centres on it and shows its details.

### P06C · Analytics button
**Screen:** The Analytics button is outlined and explained. Click it: the charts and tables open under the graph.
**Box:** Analytics | **Analytics** opens the charts and the network centrality tables under the graph.
**Voice:** Analytics opens the charts and the metrics under the graph.

### P07 · Analytics: volumes
**Screen:** Click Analytics. The page scrolls to the two charts.
**Box:** Volume per Supplier | The weekly flow volume each supplier provides. S-FAST provides a much higher volume than the others.
**Box:** Material Count per Supplier | How many materials each supplier provides. Here, every supplier provides 1 material.
**Voice:** The analytics visualize the structure. We can see from the chart how much volume each supplier provides and how many materials they provide.

### P08 · Analytics: risk figures
**Screen:** The Analytics section, under the graph. A rectangle on each risk figure, one in each chart, joined to one text box.
**Box:** Risk figures | **Single Source Risk**: the share of materials with 1 supplier.\n**Concentration Risk**: the share where 1 supplier provides more than 70%.\nBoth are 90.0%.
**Voice:** Risk figures sit beside the charts. Single-source risk is the share of materials that are single-source. Concentration Risk is the share where a single supplier provides most of the volume. Both are 90 percent.

### P08B · Analytics: network centrality metrics
**Screen:** Scroll down so the whole Nexus Materials table is on screen. Highlight the columns in groups, each column its own rectangle, joined to one text box. Then the Nexus Suppliers table.
**Box:** Connections and weekly flow | **Connections**: how many edges the node has.\n**Weekly flow**: the units per week that move through it.\nThese are counts, not scores.
**Box:** Four ways to be important | **Degree**: how connected it is.\n**Eigenvector**: connected to important nodes.\n**Betweenness**: how often it lies on the shortest paths between others.\n**Closeness**: how near it is to every other node.\n**Wtd. degree**: the connections, counted by flow volume.
**Box:** Prominence | One score from the others: 0.25 **degree**, 0.35 **eigenvector**, 0.25 **betweenness** and 0.15 **closeness**.\nFrom 0.4 a node is worth a look.\nFrom 0.6 it is high.\nFrom 0.8 it is a nexus.
**Box:** Nexus Suppliers | The same measures, one row per supplier.\nThe highest **Prominence** is the supplier the structure depends on most.
**Needs:** signin
**Voice:** Network centrality metrics score every node, so users can assess structural dependencies and isolate single-source nodes. Each column is one measure of importance. Prominence combines them into a single score. From 0.4 a node is worth a look, and from 0.8 it is a nexus.

### P06D · Map view button
**Screen:** The Map view button is outlined and explained. Click it: the nodes appear on a world map.
**Box:** Map view | **Map view** shows the same nodes on a map. Click **Network view** to come back to the network graph.
**Voice:** Map view shows the network on a map.

### P09 · Map view and risk
**Screen:** Click Map view. The flat world map fits every pin. Click a Low-risk supplier (S-PASSIVE, China), then the two Medium-risk suppliers (S-CONN, Mexico and S-MCU2, Malaysia). Each popup names the risk class.
**Box:** Map view | The same suppliers, customers and plant on a world map, from the project's node list. Each pin is coloured by the **risk class** of its country.
**Box:** Low risk | S-PASSIVE, Suzhou, China. Its country is in the **Low risk** class.
**Box:** Medium risk | S-CONN, Guadalajara, Mexico. Its country is in the **Medium risk** class.
**Box:** Medium risk | S-MCU2, Penang, Malaysia. Its country is in the Medium risk class.
**Voice:** The map adds geographic risk data. Each supplier carries the risk class of its country. Most are low risk, such as S-PASSIVE in China, but 2 are medium risk: S-CONN in Mexico, and S-MCU2 in Malaysia.

### P10 · Nexus node prediction
**Screen:** Back on the graph, scroll to the Nexus node prediction card and down its two lists.
**Box:** Nexus node prediction | Each supplier and supplied material is disrupted alone: a full outage from week 70, for 2 to 9 weeks, 10 replications, seed 1. The model measures the sales lost.
**Box:** Reading the list | Ranked by **average lost sales**. M-CONNECTOR comes first, and S-CONN, the supplier that provides it, is first among the suppliers: about €13,476.
**Needs:** signin
**Voice:** The Nexus prediction shows which disruption costs the most in sales. The model has already disrupted every supplier, one at a time. In the results, we can see that S-CONN is at the top; it provides the connectors.

### P11 · Add a disruption event
**Screen:** Click S-CONN on the graph. Click Add disruption event. The dialog opens on the selected node.
**Box:** The node | The node you clicked. Only the plant or a supplier can be disrupted: a material cannot, its supplier can.
**Voice:** To test it, select the supplier and add a disruption event. Only the plant or a supplier can be disrupted.

### P12 · Effect, start and duration
**Screen:** Capacity reduction, then Lead-time delay. Set the start to week 20 and the duration to 6 weeks.
**Box:** Capacity reduction | The share of the supplier's weekly capacity that is lost (**Capacity lost**). At 50%, half of what it normally ships still arrives.
**Box:** Lead-time delay | The supplier still ships, but late: every delivery waits until the event is over.
**Box:** When and how long | A run week, a calendar week or a date, and a duration of 1 to 52 weeks.
**Voice:** The disruption is either a capacity reduction or a lead-time delay. Then choose when it starts and how long it lasts: here, 6 weeks from week 20.

### P13 · Save the scenario
**Screen:** Save to a new scenario named "S-CONN disruption". The summary line. Create the scenario. Then the Simulation Lab row in the sidebar is outlined, with the box beside it.
**Box:** Summary | The disruption event and where it is saved: a new scenario, or one you already have.
**Box:** Scenario created | The scenario now exists in the **Simulation Lab**, ready to run.
**Needs:** signin
**Voice:** The event is saved in a new scenario, and the summary shows exactly what will be created. From here, the scenario opens in the Simulation Lab, where it can be simulated.

### P14 · Thank you
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** Thank you for your attention.
