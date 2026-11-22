# Firm-Level Network - video script (first version)

**This file is the single source for the video.** Edit the words here; the recording reads them. Read
`../README.md` first: the rules (highlights, boxes, pointer, on-screen script, cover and closing slide) and the
terminology apply to this video exactly as they do to the Product-Level one.

- `**Voice:**` is what the narrator says. The first sentences of the opening and of the tiers shot are the author's
  own Voice 7 and 8, kept word for word (without the "First, a look at"). The author's third sentence (the
  disruption simulator) is left out: a disruption cannot be simulated on this page.
- `**Box:**` is the text box on screen: `Title | text`. `\n` is a line break; `**Name**` is bold (KPI and button names).
- `**Card:**`, `**Layout:**`, `**People:**`, `**Contact:**`, `**Lab:**`, `**Corner:**` are the cover and closing slide.
- `**Screen:**` is a note for you; the actions are in `shots.mjs`.
- `**Needs:**` `signin` means the shot must be recorded as the super user.
- `**TO CHECK:**` is an open question for the author.

---

### P01 · Introduction
**Card:** | Firm-Level Network | Which deep-tier suppliers could stop our production?
**Layout:** cover
**People:** Developer | Phu Nguyen
**People:** Supervisor | Prof. Dr. Dmitry Ivanov
**Corner:** Media support | Ngan Ho
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** The Firm-Level Network reveals structural vulnerabilities in the broader supply chain, helping identify critical nodes and potential disruption pathways.

### P02 · Tiers
**Screen:** The network graph appears. The pointer runs along the legend, from the Manufacturing Plant to Tier 3 Suppliers.
**Box:** Tiers | Counted outward from the plant: **Tier 1 Suppliers** are the direct suppliers, **Tier 2** are their suppliers, **Tier 3** are theirs.\nThe small number is how many firms are in each: 1 plant, 11, 17 and 12.
**Voice:** This view provides a high-level strategic overview by mapping not only direct (Tier 1) partners but also deep-tier (Tier 2 and Tier 3) suppliers. Here, 11 direct partners, and 17 and 12 firms behind them.

### P02A · Tier 1: direct suppliers
**Screen:** Three Tier 1 firms are outlined on the graph: Kestrel Microsystems, Lumora Circuit Works and Orrin Semiconductor, with one box.
**Box:** Tier 1 Suppliers | The firms the plant buys from directly: **11** in all.\nFor example **Kestrel Microsystems** (Japan), **Lumora Circuit Works** (Taiwan) and **Orrin Semiconductor** (Malaysia).\nThey are the same suppliers as in the Product-Level and Process-Level Networks.
**Voice:** Tier 1 suppliers are the direct partners: the firms the plant buys from. There are 11, such as Kestrel Microsystems in Japan and Lumora Circuit Works in Taiwan.

### P02B · Tier 2: the suppliers of the suppliers
**Screen:** Three Tier 2 firms are outlined: Aurelia Wafer Foundry, Corvane Laminates and Gulfline Resins, with one box.
**Box:** Tier 2 Suppliers | The suppliers of the Tier 1 firms: **17** in all.\nFor example **Aurelia Wafer Foundry** (Taiwan), **Corvane Laminates** (Taiwan) and **Gulfline Resins** (United States).\nThe plant never deals with them directly.
**Voice:** Tier 2 suppliers supply the Tier 1 firms. There are 17, such as Aurelia Wafer Foundry in Taiwan, a firm the plant never deals with directly.

### P02C · Tier 3: the raw-material end
**Screen:** Three Tier 3 firms are outlined: Nagano Silicon Boules, Calama Copper Cathode and Baytown Olefins, with one box.
**Box:** Tier 3 Suppliers | The suppliers of the Tier 2 firms: **12** in all, at the raw-material end of the chain.\nFor example **Nagano Silicon Boules** (silicon wafers, Japan), **Calama Copper Cathode** (copper mining, Chile) and **Baytown Olefins** (petrochemicals, United States).
**Voice:** Tier 3 suppliers supply the Tier 2 firms, 12 in all. They are at the raw-material end of the chain, such as the silicon wafers of Nagano Silicon Boules.

### P02D · One chain across the tiers
**Screen:** One chain is outlined, firm by firm: the plant, Kestrel Microsystems, Aurelia Wafer Foundry and Nagano Silicon Boules, with one box.
**Box:** One chain, three tiers | **Stuttgart Control Systems GmbH**, the plant, buys semiconductors from **Kestrel Microsystems** (Tier 1, Japan).\nKestrel buys from **Aurelia Wafer Foundry** (Tier 2, Taiwan).\nAurelia buys its silicon from **Nagano Silicon Boules** (Tier 3, Japan).
**Voice:** Follow one chain. The plant buys semiconductors from Kestrel Microsystems. Kestrel buys from Aurelia Wafer Foundry, and Aurelia buys its silicon from Nagano Silicon Boules.

### P03 · Summary tiles
**Screen:** The four tiles: Firms, Connections, Tiers and Peak prominence, each with its own rectangle and one arrow to the box.
**Box:** The figures | **Firms**: 41, the plant and every supplier in 3 tiers.\n**Connections**: 45 links between firms.\n**Tiers**: 3 levels outward from the plant.\n**Peak prominence**: 0.563, the highest score in the network.
**Voice:** The network has 41 firms, joined by 45 connections, across 3 tiers. The highest prominence score is 0.563.

### P03B · Analysis status
**Screen:** The status line above the graph: the graph version, and the green "Analysis current" badge.
**Box:** Analysis status | **Firm graph**: the version of this level's graph, and a short code that identifies its content.\n**metrics computed**: when the stored figures were calculated, and whether they were reused or recalculated.\n**Analysis current**: the figures were computed on exactly this graph. If the data moves on, the badge says so.
**Voice:** A badge tells you which version of the graph the figures were computed on, and whether they are still current.

### P04 · Firm details
**Screen:** Click Aurelia Wafer Foundry. The Firm details card fills in.
**Box:** Firm details | The selected firm's place in the network.\n**Incoming** and **Outgoing**: its connections in and out.\n**Revenue**, **Country** and **Industry**.\n**Prominence**: its importance in the network, 0.380 here.
**Voice:** Select a firm to see its connections, its revenue, country and industry, and its prominence score.

### P04B · Focus connections
**Screen:** Click Aurelia Wafer Foundry. The Focus connections button is outlined and explained. Click it: only the firm's own connections stay on the graph.
**Box:** Focus connections | Shows only the selected firm's connections: the firms it supplies and the firms that supply it. Double-clicking a firm does the same.
**Box:** One firm, its connections | Aurelia Wafer Foundry, in Tier 2, supplies 3 firms in Tier 1, and is supplied by 3 firms in Tier 3.\n**Show all** brings the rest of the graph back.
**Voice:** Focus connections shows only the firm's own connections. Aurelia Wafer Foundry, in Tier 2, supplies 3 direct suppliers, and is supplied by 3 firms in Tier 3.

### P05 · Toolbar
**Screen:** Nothing is clicked. The five buttons are outlined, with one arrow to a box that names each of them.
**Box:** Toolbar | **Search**: finds a firm.\n**Analytics**: opens the charts and tables.\n**Recalculate prominence**: recomputes the scores.\n**Map view**: shows the firms on a map.\n**Refresh data**: reloads the data.
**Voice:** The toolbar has 5 buttons. Search finds a firm. Analytics opens the charts and tables. Recalculate prominence recomputes the scores, Map view shows the firms on a map, and Refresh data reloads the data.

### P05A · Search a firm
**Screen:** The Search button is outlined and explained. Click it and type "Aurelia". The matching firms are suggested. Pick Aurelia Wafer Foundry: the graph centres on it and Firm details fills in.
**Box:** Search | **Search** finds a firm by name.
**Box:** Find a firm | Type part of a name. The matching firms are suggested, with their tier.
**Box:** Selected | The graph centres on the firm, and Firm details shows its connections and its prominence.
**Voice:** Search finds a firm by name. Type part of its name, and the matching firms are suggested. Select one, and the graph centres on it and shows its details.

### P05B · Recalculate prominence
**Screen:** The Recalculate prominence button is outlined and explained. It is not pressed.
**Box:** Recalculate prominence | **Recalculate prominence** computes the scores again on the current graph. If nothing has changed, the stored result is reused.
**Voice:** Recalculate prominence computes the scores again on the current graph. If the data has not changed, the stored result is reused.
**TO CHECK:** the button is switched off in the demo ("Recalculation is switched off in the demo"). For the super user it is live; the shot only outlines it and never presses it. Confirm that is what you want.

### P05C · Analytics button
**Screen:** The Analytics button is outlined and explained. Click it: the charts and tables open under the graph.
**Box:** Analytics | **Analytics** opens the prominence statistics, the breakdowns and the exposure table under the graph.
**Voice:** Analytics opens the charts and tables under the graph.

### P06 · Analytics: prominence statistics
**Screen:** The Prominence statistics card.
**Box:** Prominence statistics | One score per firm, from 0 to 1.\n**Average**, **Maximum** and **Minimum**: the spread of the scores. The average is 0.172.\n**Low (<0.3)**: 38 firms.\n**Medium (0.3-0.7)**: 3 firms.\n**High (>0.7)**: none.
**Voice:** Prominence scores every firm in the network. Most score low: 38 of 41. Only 3 are medium, and none is high.

### P06B · Analytics: industries and countries
**Screen:** The Industry breakdown and Geographic concentration cards, side by side.
**Box:** Where the firms are | **Industry breakdown**: the firms in each sector. Semiconductors and Petrochemicals lead with 2 each.\n**Geographic concentration**: the firms in each country. China has 5, then Germany, Taiwan and Japan with 4 each.
**Voice:** By sector and by country, you see where the network is concentrated: 5 firms in China, and 4 each in Germany, Taiwan and Japan.

### P06C · Analytics: tiers and revenue
**Screen:** The Tier composition and Revenue coverage cards, side by side.
**Box:** Composition | **Tier composition**: the share of firms in each tier: Tier 1 27%, Tier 2 41%, Tier 3 29%, the plant 2%.\n**Revenue coverage**: the firms with a known revenue in each tier. It is 100% everywhere.
**Voice:** Most firms sit in Tier 2 and Tier 3, and the revenue is known for every one of them.

### P07 · Analytics: single-source exposure
**Screen:** The Single-source exposure card: one row per direct supplier.
**Box:** Single-source exposure | Firms with only 1 upstream supplier but several downstream connections: the highest disruption risk.\n**In**: the upstream suppliers.\n**Out**: the downstream connections.\n**Risk class**: the risk class of the firm's country.
**Voice:** Single-source exposure lists the firms with a single upstream supplier but several downstream connections. These carry the highest disruption risk, and each shows the risk class of its country.

### P08 · Analytics: top firms by revenue
**Screen:** The Top firms by revenue card.
**Box:** Top firms by revenue | The largest firms in the network.\n**Aurelia Wafer Foundry**, in Tier 2, leads with €7400.0M.
**Voice:** The largest firms by revenue sit deep in the chain. Aurelia Wafer Foundry, in Tier 2, leads.

### P09 · Follow a shared dependency
**Screen:** Search Aurelia Wafer Foundry and focus its connections. Its Tier 1 neighbours are outlined.
**Box:** Aurelia Wafer Foundry | A Tier 2 firm in Taiwan.\nIt supplies **3 of your direct suppliers**, who all depend on it.
**Voice:** Follow a single firm. Aurelia Wafer Foundry is 2 tiers away from the plant, yet 3 of the direct suppliers depend on it.
**TO CHECK:** the three Tier 1 names are read from the page at recording time; confirm they are the ones the author wants to name (Kestrel, Orrin and Dorado all buy from Aurelia).

### P10 · Disrupt a supplier
**Screen:** Click Kestrel Microsystems, the Tier 1 firm that Aurelia feeds. Click Add disruption event: the dialog opens on it.
**Box:** Add disruption event | The dialog opens on the firm you clicked: **Kestrel Microsystems (S-MCU)**, a supplier.\nOnly the plant or a supplier can be disrupted. Tier 2 and Tier 3 firms cannot: the simulation does not model them.\nSo a shared dependency is tested through the Tier 1 firms that depend on it.
**Voice:** A deep-tier firm cannot be disrupted here: only the plant or a supplier can. So test the dependency through a direct supplier that relies on it, such as Kestrel Microsystems.

### P11 · Effect, start and duration
**Screen:** Capacity reduction, then Lead-time delay. Set the start to week 20 and the duration to 6 weeks.
**Box:** Capacity reduction | The share of the supplier's weekly capacity that is lost (**Capacity lost**). At 50%, half of what it normally ships still arrives.
**Box:** Lead-time delay | The supplier still ships, but late: every delivery waits until the event is over.
**Box:** When and how long | A run week, a calendar week or a date, and a duration of 1 to 52 weeks.
**Voice:** The disruption is either a capacity reduction or an operational delay. Then choose when it starts and how long it lasts: here, 6 weeks from week 20.

### P12 · Save the scenario
**Screen:** Save to a new scenario named "Kestrel Microsystems disruption". The summary line. Create the scenario. Then the Simulation Lab row in the sidebar is outlined, with the box beside it.
**Box:** Summary | The disruption event and where it is saved: a new scenario, or one you already have.
**Box:** Scenario created | The scenario now exists in the **Simulation Lab**, ready to run.
**Needs:** signin
**Voice:** The event is saved in a new scenario, and the summary shows exactly what will be created. From here, the scenario opens in the Simulation Lab, where it can be simulated.
**TO CHECK:** Create scenario really creates a scenario in the project (the only shot of this video that writes data).

### P13 · Map view button
**Screen:** The Map view button is outlined and explained. Click it: the firms appear on a world map, in every tier.
**Box:** Map view | **Map view** shows the firms on a world map, from every tier. Click **Network view** to come back to the graph.
**Voice:** Map view shows the firms on a map, in every tier.

### P13A · Tiers on the map
**Screen:** The legend is outlined. Tier 3 is hidden with its checkbox, and shown again.
**Box:** Tiers on the map | Each firm is a pin in the colour of its tier: **Tier 1** green, **Tier 2** yellow, **Tier 3** blue. The deeper the tier, the smaller the pin.\nThe ring is the **risk class** of the firm's country.\nThe legend counts the firms of each tier, and a checkbox shows or hides a tier.
**Voice:** On the map, every firm is a pin in the colour of its tier, with a ring for the risk of its country. The legend counts the firms in each tier, and hides a tier when you uncheck it.

### P13B · Lite map
**Screen:** The Lite map button is outlined and explained. Click it: the pins group into numbered clusters. Click the biggest cluster: it zooms in and splits.
**Box:** Lite map | A project with more than **500** located firms opens as a **Lite map**: the pins are grouped, and each group splits as you zoom in.\nClick **Lite map** again for one pin per firm. A lite map draws no links.
**Voice:** A project with more than 500 located firms opens as a lite map. The firms are grouped, and each group splits as you zoom in. This keeps the map fast, even with thousands of firms.
**TO CHECK:** the demo has only 40 firms, so here the lite map is switched on by hand; a real project above 500 firms opens in lite by itself.

### P14 · Thank you
**Card:** | Thank you for your attention! |
**Layout:** slide
**Acknowledge:** During the development of this application, the authors used Claude (Anthropic) for idea exploration, software coding assistance, and promotion material.
**Contact:** Phu Nguyen | phu.nguyen@hwr-berlin.de
**Contact:** Prof. Dr. Dmitry Ivanov | dmitry.ivanov@hwr-berlin.de
**Lab:** Digital-AI Supply Chain Lab | Department of Business and Economics, Berlin School of Economics and Law, Berlin, Germany
**Voice:** Thank you for your attention.
