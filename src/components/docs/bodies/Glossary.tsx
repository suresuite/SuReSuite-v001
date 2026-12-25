// Section 15 — Glossary.
//
// One entry per word, and every entry has an address (`/docs/glossary#lane`), so
// a page can link a term the first time it uses it instead of explaining it
// again. `glossary.test.tsx` holds the ids unique and every section short enough
// for the assistant to read whole; `pageDepth.test.tsx` holds the links alive.
//
// THE RULE FOR AN ENTRY: say what the word means here, in this product, to
// somebody who has never run a simulation. The first version of this page was
// carried over from an older help site and 17 of its entries described the
// general idea rather than what the product does (backup suppliers with a
// standing cost, disruptions of routes, a Resilience Index on every run). Check
// an entry against the engine or the application before changing it.

import type { ReactNode } from "react";
import { PageTitle, Section, P, Defs, DocLink } from "@/components/docs/prose";

type Entry = { id: string; term: string; def: ReactNode };

const SUPPLY_CHAIN: Entry[] = [
  { id: "lane", term: "Lane", def: "One row of the inbound or the outbound file: a supplier that can deliver a material, or a customer that buys a product." },
  { id: "arc", term: "Arc", def: "A connection between two points in a network view. Every lane is an arc, and so is every line of the bill of materials." },
  { id: "focal-plant", term: "Focal plant", def: "The one plant a project describes. Its suppliers, materials, products and customers are all seen from there." },
  { id: "bom", term: "Bill of materials (BOM)", def: "The list of materials, and how much of each, that one unit of a product needs. A single-level list names only what goes straight into the finished product. A multi-level list also shows the parts in between." },
  { id: "consumption-rate", term: "Consumption rate", def: "How much of a material goes into one unit. In a single-level file that is one unit of the finished product. In a multi-level file it is one unit of the part the row names as its parent." },
  { id: "sub-assembly", term: "Sub-assembly", def: "A part you make yourself from materials and then build into a product." },
  { id: "main-supplier", term: "Main supplier", def: "The supplier that gets a material's orders in a normal week. The Policies page calls it Primary. It is the cheapest one, unless you choose another." },
  { id: "multi-sourcing", term: "Multi-sourcing", def: "Buying one material from several suppliers all the time, each with a fixed share. If one fails, the others take over its orders." },
  { id: "deep-tier", term: "Deep tier", def: "Your suppliers' suppliers and the companies behind them. The network views show them. A simulation does not use them." },
];

const ORDERS_AND_STOCK: Entry[] = [
  { id: "lead-time", term: "Lead time", def: "The time from placing an order to its arrival. A run counts it in whole weeks." },
  { id: "production-lead-time", term: "Production lead time", def: "The time from starting a product to having it ready." },
  { id: "overtime", term: "Overtime production", def: "The plant works longer for some weeks and makes up to half as much again as its capacity, at extra cost." },
  { id: "on-hand", term: "On hand, in transit", def: "Stock on hand has arrived and can be used. Stock in transit has been shipped to you but has not arrived." },
  { id: "moq", term: "MOQ", def: "Minimum order quantity: the smallest amount you can order at once. When you need less, the order is raised to this amount." },
  { id: "safety-stock", term: "Safety stock", def: "Extra stock for what you cannot predict: more demand than expected, or a delivery that comes late." },
  { id: "coverage-weeks", term: "Coverage weeks (κ)", def: "How many weeks of demand an order should cover on top of the lead time." },
  { id: "reorder-point", term: "Reorder point (s, R)", def: "The stock level that triggers an order. It counts the stock on hand and what is already ordered." },
  { id: "order-up-to", term: "Order-up-to level (S)", def: "The level an order fills the stock up to." },
  { id: "mrp", term: "MRP", def: "Material requirements planning: orders follow from what the plant plans to produce in the coming weeks, not from a stock level." },
  { id: "holding-cost", term: "Holding cost", def: "What it costs to keep one unit in stock for a year, as a share of its value: 0.2 means 20%." },
];

const DEMAND_AND_SERVICE: Entry[] = [
  { id: "demand-shape", term: "Distribution (shape)", def: "How a value varies from one time to the next. Deterministic never varies. Normal varies around an average. Triangular runs between a lowest and a highest value, with a most likely one in between. Poisson counts orders that arrive at random." },
  { id: "cv", term: "CV", def: "Coefficient of variation: the typical spread as a share of the average. With a normal demand of 100 and a CV of 0.2, about two weeks in three lie between 80 and 120." },
  { id: "make-to-order", term: "Make to order, make to stock", def: "A made-to-order product is made after a customer has ordered it. A made-to-stock product is made ahead and delivered from the shelf. You set this for each product." },
  { id: "finished-goods", term: "Finished goods", def: "Products that are ready to deliver. Only made-to-stock products keep them on the shelf." },
  { id: "fill-rate", term: "Fill rate", def: "The share of demand that was delivered on time, measured by its value. A fill rate of 96% means that goods worth 96 of every 100 euros ordered arrived on time." },
  { id: "backorder", term: "Backorder, backlog", def: "A backorder is an order you could not serve on time and the customer waits for. The backlog is everything your customers are waiting for at one moment." },
  { id: "lost-sales", term: "Lost sales", def: "Demand that was never served, because the customer did not wait or waited too long." },
  { id: "allocation-rule", term: "Allocation rule", def: "How a product's stock is divided between its customers when there is not enough for all. It matters only when two or more customers want the same product." },
];

const DISRUPTIONS: Entry[] = [
  { id: "disruption", term: "Disruption", def: "A problem you plan into a run: from a week you choose, a supplier or the plant loses capacity, or deliveries take longer." },
  { id: "scenario", term: "Scenario", def: "One saved setup of an experiment: the run window, the replications, the disruptions and the responses." },
  { id: "baseline", term: "Baseline", def: "The scenario the others are compared with, usually the one without a disruption." },
  { id: "time-to-recover", term: "Time to recover", def: "The weeks from the start of a disruption until the fill rate is back for at least three weeks. Back means at most 2 percentage points below its average before the disruption." },
  { id: "time-to-survive", term: "Time to survive", def: "The weeks from the start of a disruption until the fill rate first drops by more than those 2 percentage points. When it never does, there is no number." },
  { id: "nexus-node", term: "Nexus material, Nexus node", def: "A material or a supplier whose failure, on its own, costs you the most sales. It is found by simulating each failure, outside the application." },
];

const RESPONSES: Entry[] = [
  { id: "recovery-playbook", term: "Recovery playbook", def: "A named set of responses a scenario can switch on, such as a backup supplier or extra safety stock." },
  { id: "backup-supplier", term: "Backup supplier", def: "A second supplier that takes over orders while a disruption lasts. You pay its extra price only for the orders it takes over." },
  { id: "expediting", term: "Expediting", def: "Speeding up goods that are already on their way, at extra cost." },
  { id: "coordinating-agents", term: "Coordinating agents", def: "Small programs that play your departments and your suppliers inside a run. They warn each other and agree on a new plan every week. A scenario can switch them on; the Control Tower shows what they do." },
  { id: "cost-of-resilience", term: "Cost of resilience", def: "What protection and failures cost you, in one number: extra stock, backup suppliers, faster freight, overtime, late deliveries and lost sales. It is not the total cost of your supply chain." },
];

const SIMULATION: Entry[] = [
  { id: "run", term: "Run", def: "One order to the simulation: it plays your supply chain forward week by week, with your data and your rules, and returns the results." },
  { id: "run-week", term: "Run week", def: "A week of the simulated time, counted from 0. Week 0 begins on the project's start date." },
  { id: "horizon", term: "Horizon", def: "How many weeks a run lasts. The engine accepts 52 to 520." },
  { id: "warm-up", term: "Warm-up", def: "The first weeks of a run, which are not measured. Stock and deliveries need some weeks to settle, and those weeks would say more about the starting point than about your supply chain." },
  { id: "measured-weeks", term: "Measured weeks", def: "The weeks after the warm-up from which every result is calculated: the length of the run minus 13, at most 52." },
  { id: "steady-state", term: "Steady state", def: "The time after the warm-up, when results no longer depend on the stock the run began with." },
  { id: "replication", term: "Replication", def: "One complete pass through the simulated time, with its own random numbers. Ten replications are ten possible years of the same supply chain." },
  { id: "monte-carlo", term: "Monte Carlo", def: "Running the same scenario many times with different random numbers, to see a range of results instead of a single one." },
  { id: "seed", term: "Seed", def: "The number the random draws start from. The same seed with the same inputs, rules and engine gives the same result." },
  { id: "weekly-cycle", term: "The weekly cycle", def: "The fixed order of steps in every simulated week: demand comes in, the plant produces, customers are served, materials are ordered, and at the end of the week deliveries arrive. The plant can use them from the next week on." },
];

const STATISTICS: Entry[] = [
  { id: "confidence-interval", term: "Confidence interval (±)", def: "The range in which the average of the simulation most likely lies: 95% ± 2% means from 93% to 97%. More replications make it narrower. It tells you how well you know the simulation's average. It does not tell you how your real supply chain will do." },
  { id: "common-random-numbers", term: "Common random numbers", def: "Two scenarios with the same seed meet the same random demand and the same random delivery times. A difference between their results then comes from the scenario and not from luck." },
  { id: "paired-comparison", term: "Paired comparison", def: "Comparing two scenarios replication by replication, because each pair met the same random numbers. This shows smaller differences than comparing two averages." },
  { id: "censored", term: "Censored", def: "Not over when the measured weeks ended. A censored recovery took longer than the run could show." },
  { id: "mser-5", term: "MSER-5 and Conway's rule", def: "Two methods that suggest where the warm-up ends. The automatic detection uses both and takes the later week." },
];

const DATA_JOURNEY: Entry[] = [
  { id: "tier", term: "Tier", def: "A stage in the life of your data: 0 the file, 1 the checked rows, 2 the accepted inputs, 3 what is calculated from them, 4 your decisions, 5 the results. It has nothing to do with supplier tiers." },
  { id: "staged", term: "Staged", def: "Uploaded and checked, but not yet part of the project. Nothing changes until you promote the rows." },
  { id: "held-back", term: "Held back", def: "A row the upload cannot use. The review states the reason, and the row is not written." },
  { id: "promotion", term: "Promotion", def: "Writing the checked rows into the project. You do it with the button at the end of the review." },
  { id: "natural-key", term: "Natural key", def: "The columns that identify a row, such as supplier and material. Uploading the same key again changes that row instead of adding a second one." },
  { id: "canonical", term: "Canonical", def: "The accepted working data of a project, in one set of units. Every run and every view starts from it." },
  { id: "derived", term: "Derived", def: "Calculated from your data instead of typed by you." },
  { id: "substitution", term: "Substitution, default", def: "The value that stands in for a blank cell. A default is a fixed value. A derived one comes from your other data." },
  { id: "provenance", term: "Provenance", def: "Where a value came from: your file, a calculation, a default, or a cell you changed on the Policies page." },
  { id: "data-trust-report", term: "Data trust report", def: "A page about one project that says which calculated data is out of date and what the application cannot know." },
];

const VERSIONS: Entry[] = [
  { id: "frozen", term: "Snapshot, frozen", def: "A saved copy that never changes. A run works on frozen copies of your data and your policies, so later edits cannot change its result." },
  { id: "dataset-version", term: "Dataset version", def: "A frozen copy of a project's data. The application takes one for every run on the server." },
  { id: "policy", term: "Policy", def: "A rule for running the supply chain: when to order, how much to keep in stock, which supplier to use." },
  { id: "policy-version", term: "Policy version", def: "A frozen copy of all your policy settings, with a name. The Policies page saves one with Save model version." },
  { id: "override", term: "Override", def: "A value you typed on the Policies page for one row. It replaces the value from your file in a run. The file's value stays stored." },
  { id: "validated-model", term: "Validated Model", def: "A project whose data, policies and run settings you have checked and saved together. The Simulation Lab runs experiments on it." },
  { id: "exploratory-run", term: "Exploratory run", def: "A run of your present data and policies without a Validated Model behind it. It is marked “unvalidated”, and so is its result." },
  { id: "engine-mapping-report", term: "Engine mapping report", def: "The list a run shows of the values the engine had to replace, round or leave out, each with the reason. It stands below the run on Policies, and under 3 Run in the Simulation Lab." },
  { id: "hash", term: "Hash, fingerprint", def: "A short code calculated from some content. The same content always gives the same code, so two versions can be compared without opening them." },
];

const NETWORK: Entry[] = [
  { id: "node", term: "Node, edge", def: "In a network view, a node is a supplier, a part, a plant, a product or a company. An edge is the connection between two of them." },
  { id: "degree-centrality", term: "Degree centrality", def: "The share of all other nodes a node is connected to, from 0 to 1. A supplier with a high value touches many parts." },
  { id: "betweenness-centrality", term: "Betweenness centrality", def: "How often a node lies on the shortest path between two others. A high value marks a bottleneck, even when the node has few connections." },
  { id: "eigenvector-centrality", term: "Eigenvector centrality", def: "Importance that comes from the neighbours: a node connected to important nodes counts as important." },
  { id: "closeness-centrality", term: "Closeness centrality", def: "How near a node is to the other nodes it can reach. A problem there spreads in few steps." },
  { id: "prominence", term: "Prominence", def: "One number from 0 to 1 that says how central a node is, made of several other scores. The product view and the firm view calculate it differently. It knows nothing about money." },
  { id: "demand-at-risk", term: "Demand at risk", def: "The share of your customers' demand you cannot serve if one node fails and nothing replaces it. Stock is not counted. From 50% on, the node is called critical." },
  { id: "multi-tier-network", term: "Multi-tier network", def: "A supply chain drawn beyond your direct suppliers, with the companies that supply them." },
];

const PLATFORM: Entry[] = [
  { id: "row-level-security", term: "Row-level security (RLS)", def: "Rules inside the database that decide, row by row, who may read or change something." },
  { id: "service-role", term: "Service role", def: "A credential that bypasses those rules. The simulation worker and the server functions use it. No browser receives it." },
  { id: "edge-function", term: "Edge function", def: "A small program that runs on the server, next to the database." },
  { id: "realtime", term: "Realtime", def: "The channel through which a running simulation reports its progress to your browser." },
  { id: "graph-cache", term: "Graph cache", def: "The worker keeps a project's network in memory for a short time so that network views open faster. A simulation does not use it: it calculates from the run's frozen data." },
  { id: "data-contract", term: "Data contract", def: "The written description of the project's tables: what each column means, its unit, its name in the file, and what stands in for a blank. The reference pages are generated from it. Some internal tables, such as chat messages and API keys, are not described there yet." },
  { id: "api-key", term: "API key, scope", def: "A key is a secret text that a program sends instead of a password. Its scopes say what the program may do, for example read projects or start runs." },
  { id: "operator", term: "Operator", def: "The people who run your installation of SuReSuite: its servers, its database and the settings behind the screens. The sign-in page names their address." },
  { id: "super-admin", term: "Super admin", def: "The account role that hands out accounts, roles, passwords and organizations." },
  { id: "accurate", term: "ACCURATE", def: "The European research project (Horizon Europe) this application is developed in." },
];

const NOT_USED: Entry[] = [
  { id: "otif", term: "OTIF", def: "On time in full. SuReSuite does not calculate it. The closest measure it has is the fill rate." },
  { id: "discrete-event", term: "Discrete-event simulation", def: "The engine is not one. It moves forward in whole weeks, so nothing that happens within a week can be seen." },
  { id: "abc-xyz", term: "ABC-XYZ classes", def: "The engine can rank materials by their value (ABC) and by how much their demand varies (XYZ), and set safety stock per class. The application does not offer this. It treats all materials alike." },
  { id: "resilience-index", term: "Resilience Index", def: "A score from 0 to 100 that only the engine's own test library calculates. No run in the application returns it." },
];

function Entries({ items }: { items: Entry[] }) {
  return <Defs items={items.map((e) => ({ term: <span id={e.id} className="scroll-mt-20">{e.term}</span>, def: e.def }))} />;
}

export default function Glossary() {
  return (
    <>
      <PageTitle lead="What each word means in SuReSuite, in one to three sentences. Every word has its own address, and the other pages link to it.">
        Glossary
      </PageTitle>

      <Section id="supply-chain" title="Your supply chain">
        <Entries items={SUPPLY_CHAIN} />
      </Section>
      <Section id="orders-and-stock" title="Orders and stock">
        <Entries items={ORDERS_AND_STOCK} />
      </Section>
      <Section id="demand-and-service" title="Demand and service">
        <Entries items={DEMAND_AND_SERVICE} />
      </Section>
      <Section id="disruptions" title="Disruptions">
        <Entries items={DISRUPTIONS} />
      </Section>
      <Section id="responses" title="Responses and their cost">
        <Entries items={RESPONSES} />
      </Section>
      <Section id="simulation" title="Running a simulation">
        <Entries items={SIMULATION} />
      </Section>
      <Section id="statistics" title="Reading the numbers">
        <Entries items={STATISTICS} />
      </Section>
      <Section id="data-journey" title="From upload to accepted data">
        <Entries items={DATA_JOURNEY} />
      </Section>
      <Section id="versions" title="Versions, policies and checks">
        <Entries items={VERSIONS} />
      </Section>
      <Section id="network-science" title="Network views">
        <Entries items={NETWORK} />
      </Section>
      <Section id="platform" title="Platform and IT">
        <Entries items={PLATFORM} />
      </Section>

      <Section id="terms-we-do-not-use" title="Words you may look for">
        <P>You may know these from other tools. SuReSuite does not offer them.</P>
        <Entries items={NOT_USED} />
      </Section>

      <Section id="where-else" title="Not a word but a column?">
        <P>
          <DocLink to="field-index">Field index</DocLink> lists every column from A to Z.{" "}
          <DocLink to="units-and-conventions">Units and conventions</DocLink> lists every way to
          write a period. Every measure on the results screen is explained in{" "}
          <DocLink to="kpis-and-resilience-index">KPIs &amp; the Resilience Index</DocLink>.
        </P>
        {/* An address earlier versions of this page used. */}
        <span id="how-this-was-built" />
      </Section>
    </>
  );
}
