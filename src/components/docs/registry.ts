// Documentation registry — the single source of truth for the /docs manual.
// Drives the left nav tree, breadcrumbs, prev/next pager, related links, and
// search. Page bodies are React Router children rendered through DocsLayout's
// <Outlet/>; `src/components/docs/bodies/index.ts` maps each slug to its body.
//
// THE TREE IS THE WHOLE SITE MAP, NOT THE SHIPPED PART OF IT.
// Every page in PLAN.md §6.3 is here from the start, each carrying the work
// package that ships it. A page whose body has not been written yet renders as
// a stub NAMING that package — never a dead link, never silently absent. That
// is §5.3 T3 (we publish our own blind spots) applied to the manual's own
// table of contents, and it is what makes WP 5.2b…5.2h drop-ins: a later
// package writes a body and flips `status`, and the nav, the pager and the
// search index already know about it.
//
// WP 5.2a (PLAN.md §12) authored the tree and the bodies of sections 1 and 2.

export type DocStatus =
  /** The body is written and routed. */
  | "live"
  /** In the site map, owed by `wp`. Renders as a stub that says so. */
  | "planned";

/**
 * Which page template a page renders with (WP 5.2a redesign, §6.4).
 *
 *   guide           — a task: numbered sections, steps, "You should see" checks
 *   concept         — an idea: the lead is the one-sentence answer, then a diagram
 *   reference       — a lookup: generated facts lead, explanation follows
 *   troubleshooting — questions, each a heading with a short answer
 *   overview        — a map of other pages: sections render as cards
 *
 * An editorial decision about how the page READS, so it lives here with the
 * title rather than being inferred from the body. Every page carries one;
 * `registry.test.ts` fails on a page without it.
 */
export type DocKind = "guide" | "concept" | "reference" | "troubleshooting" | "overview";

export type DocPage = {
  slug: string;
  title: string;
  kind: DocKind;
  /**
   * Reading time, in minutes, where the computed one is wrong for a reason.
   * Normally absent: the figure is computed from the rendered body
   * (`generated/docsIndex.generated.ts`), so it cannot go stale when the copy
   * changes the way a typed number would.
   */
  minutes?: number;
  /** Short blurb used in search results and on stub pages. */
  summary?: string;
  /** Extra search keywords (space-separated). */
  keywords?: string;
  /** Slugs of related pages, shown in the right rail. */
  related?: string[];
  status: DocStatus;
  /** The work package that ships this page. Required while `planned`. */
  wp?: string;
  /**
   * The contract table this page is the reference for, where it is one.
   *
   * This is a CROSS-REFERENCE, not data: §6.3 titles pages for the reader
   * ("Deep-Tier Nodes"), not for the schema (`network_nodes`), so the pairing
   * between the two is an editorial decision that cannot be derived by
   * transforming a string. Everything the page then SAYS about the table —
   * every column, unit and constraint — is read from the contract through
   * this key and never typed here.
   *
   * `registry.test.ts` fails on a name the schema does not have, so the
   * association cannot rot silently the way a hand-copied column list does.
   */
  table?: string;
  /**
   * The upload wizard's dataset id, for the four pages the CONTRACT cannot
   * answer for — WP 5.2j, §4 D110.
   *
   * Every §3 page offers the template a reader downloads, and that pairing is
   * declared once, in `UploadWizard.tsx`'s `templateTypes`, and derived into
   * `UPLOAD_ASSETS`. Nine tables reach it through their own sidecar's
   * `ingest_dataset.wizard_id`, which is the right route and the only one a
   * page should use where it exists.
   *
   * `node_list`, `network_nodes`, `network_edges` and `multi_tier_supply_chain`
   * carry no `ingest_dataset` block, and must not be given one: that block is
   * what makes `ingest-file` build a parser for a table, and these four reach
   * their tables through bulk RPCs instead (§4 D56). Declaring it would assert
   * a landing path they do not have.
   *
   * So the binding lives here, with `table`, for the same reason `table` does:
   * it is an editorial cross-reference between two ids, not a data fact.
   * `docsAssets.test.ts` fails if one names a dataset the wizard does not
   * offer, AND if one restates a binding the contract already declares.
   */
  wizardId?: string;
  /**
   * How the page's facts are produced, per §6.3's legend:
   *   "contract" — G,  generated from the data contract
   *   "registry" — G*, generated from the engine registry (gen_docs.py)
   *   undefined  — W,  written once, a fact that exists nowhere else
   */
  source?: "contract" | "registry";
};

export type DocGroup = {
  /** §6.3's section number. An ORDERING — never an identity. */
  section: number;
  /**
   * The section's stable identity, and what its release is keyed by
   * (`docs_section_releases.section_key`). A super admin sets who may read
   * each section; keying that by `section` would let a renumbering hand one
   * section's audience to another. Lowercase slug shape, unique, and never
   * renamed — `docsRelease.test.ts` checks all three against the seed in
   * `20261001000002`.
   */
  key: string;
  group: string;
  /** Who the section is written for — the page header's "For …". Sentence case, plural. */
  audience: string;
  /** One line on what the section answers, shown at the top of a stub. */
  blurb: string;
  pages: DocPage[];
};

const planned = (wp: string) => ({ status: "planned" as const, wp });
const live = { status: "live" as const };

export const DOC_GROUPS: DocGroup[] = [
  {
    section: 1,
    key: "overview",
    group: "Overview & architecture",
    audience: "Everyone",
    blurb: "How the software is put together, and whether you can trust it.",
    pages: [
      {
        ...live,
        slug: "what-suresuite-is", kind: "overview",
        title: "What SuReSuite is",
        summary: "The tool in one page — the problem it solves and what it produces.",
        keywords: "overview introduction digital twin dsct supply chain resilience accurate horizon europe",
        related: ["how-suresuite-is-designed", "known-limits", "your-first-project"],
      },
      {
        ...live,
        slug: "how-suresuite-is-designed", kind: "concept",
        title: "How SuReSuite is designed",
        summary: "Your data passes through six stages, called tiers. Three laws protect it on the way.",
        keywords: "architecture tiers design laws staging canonical derived decisions results governance trust",
        related: ["how-your-data-flows", "data-model", "system-boundary"],
      },
      {
        ...live,
        slug: "how-your-data-flows", kind: "concept",
        title: "How your data flows",
        summary: "The way of one row, from the file you upload to the result it ends up in.",
        keywords: "flow pipeline upload validate promote compute simulate results lifecycle",
        related: ["how-suresuite-is-designed", "uploading-data", "what-happens-to-your-data"],
      },
      {
        ...live,
        slug: "what-happens-to-your-data", kind: "concept",
        title: "What happens to your data",
        summary: "Where your data is, who sees it, how to delete it, and five promises about every number.",
        keywords: "transparency commitments privacy substitution provenance export delete ownership where data stored location protection legal our dsgvo gdpr",
        related: ["known-limits", "how-your-data-flows", "who-can-see-your-data"],
      },
      {
        ...live,
        slug: "system-boundary", kind: "concept",
        title: "System boundary",
        summary: "What runs where, which outside services take part, and what each of them receives.",
        keywords: "boundary it security architecture supabase fly upstash worker server scsim browser cloud region hosting third party subprocessors mapbox openai youtube gdpr where data stored location country protection legal law our dsgvo company companies",
        related: ["how-suresuite-is-designed", "who-can-see-your-data", "what-happens-to-your-data"],
      },
      {
        ...live,
        slug: "known-limits", kind: "troubleshooting",
        title: "Known limits",
        summary: "What a run leaves out, and what to write next to a result before you use it for a decision.",
        keywords: "limits limitations caveats assumptions accuracy weekly transport sub-assembly blind spots not modelled assume assumed does simulation",
        related: ["what-happens-to-your-data", "how-suresuite-is-designed", "verify-your-inputs"],
      },
      {
        ...live,
        slug: "data-model", kind: "reference",
        title: "The data model at a glance",
        summary: "Every table of the database, in the order your data passes through them.",
        keywords: "tables schema data model tiers reference map contract coverage",
        related: ["how-suresuite-is-designed", "all-tables", "inbound-logistics"],
        source: "contract",
      },
    ],
  },
  {
    section: 2,
    key: "getting-started",
    group: "Getting started",
    audience: "Planners and analysts",
    blurb: "From an empty account to a first result, and how to get your own data in.",
    pages: [
      {
        ...live,
        slug: "your-first-project", kind: "guide",
        title: "Your first project",
        summary: "Get started with the example data: load it, run it, and find out what one supplier failure costs.",
        keywords: "getting started tutorial walkthrough first project quickstart steps start begin example sample demo tour data simulation safety stock buffer extra stock smallest how many days of stock fails supplier circuit board control unit",
        related: ["projects", "uploading-data", "verify-your-inputs"],
      },
      {
        ...live,
        slug: "projects", kind: "reference",
        table: "projects",
        title: "Projects",
        summary: "One supply chain around one plant: what the form asks, what the card shows, and what is hard to change later.",
        keywords: "projects plant bom level simulation dates run length completion project manager create rename delete card modeller created",
        related: ["your-first-project", "uploading-data", "organizations-and-members"],
      },
      {
        ...live,
        slug: "uploading-data", kind: "guide",
        title: "Uploading data",
        summary: "How your own data gets into a project as CSV files, how to make one from Excel, and what each refusal means.",
        keywords: "upload csv template import validate reject refused error message headers files bom promote staged review excel semicolon decimal comma workbook spreadsheet sheet xlsx save as convert minimum required data order missing column columns names name german thousands separator umlaut encoding utf-8 did my work own first simulation start with suppliers parts prices promotion",
        related: ["correcting-data", "verify-your-inputs", "inbound-logistics"],
      },
      {
        ...live,
        slug: "correcting-data", kind: "guide",
        title: "Correcting data",
        summary: "Change one value, replace a wrong file, or get rid of rows and codes that should not be there.",
        keywords: "correct fix change edit delete remove replace wrong value row code typo item master editor bin clear dataset leftover update again typing mistake misspelled supplier old still there check complains not in bom has no needs",
        related: ["uploading-data", "verify-your-inputs", "materials"],
      },
    ],
  },
  {
    section: 3,
    key: "input-tables",
    group: "Input tables",
    audience: "Planners",
    blurb: "The files you upload. One page per file: its columns, an example, and what goes wrong.",
    pages: [
      { ...live, slug: "inbound-logistics", kind: "reference", table: "inbound_logistics", title: "Inbound Logistics", summary: "Who delivers what to you: one row per supplier and material, with the amount, the price and the delivery time.", keywords: "inbound logistics supplier material volume lead time unit price delivery lane purchase csv file columns prices two suppliers same second parts", source: "contract" },
      { ...live, slug: "outbound-logistics", kind: "reference", table: "outbound_logistics", title: "Outbound Logistics", summary: "Who buys what from you: one row per customer and product, with the amount, the price and how demand varies.", keywords: "outbound logistics customer product volume expected lead time unit price csv demand distribution mean variation cv normal triangular per row sales prices", source: "contract" },
      { ...live, slug: "demand-forecasts", kind: "reference", table: "demand_forecasts", title: "Demand Forecast", summary: "What a customer will take in each week or month. There is no upload for it yet, so the page shows how to type a delivery schedule.", keywords: "demand forecast series customer product period start week month quantity spread weekly forecast mode model delivery schedule", source: "contract" },
      { ...live, slug: "bom-single-level", kind: "reference", table: "bom_single_level", title: "BOM — single level", summary: "How much of each material goes into one finished product.", keywords: "bom bill of materials single level product material consumption rate upload template csv", source: "contract" },
      { ...live, slug: "bom-multi-level", kind: "reference", table: "bom_multi_level", title: "BOM — multi level", summary: "What goes into each product when it is built from sub-assemblies, level by level.", keywords: "bom bill of materials multi level higher level component consumption rate depth sub-assembly upload template csv subassembly subassemblies assembled part pre-assembly semi-finished intermediate own production made in-house step", source: "contract" },
      { ...live, slug: "materials", kind: "reference", table: "materials", title: "Materials", summary: "What each material costs, how much of it you have in stock, and the smallest order.", keywords: "materials cost holding cost moq minimum order initial on hand stock lead time distribution cv prices", source: "contract" },
      { ...live, slug: "products", kind: "reference", table: "products", title: "Products", summary: "The price, the weekly capacity and the demand of each finished product.", keywords: "products sell price production capacity fulfillment mode make to order make to stock demand distribution mean cv prices shape", source: "contract" },
      { ...live, slug: "suppliers", kind: "reference", table: "suppliers", title: "Suppliers", summary: "How much each supplier can deliver per week. Without this number, no capacity cut can be tested.", keywords: "suppliers capacity per week reliability score", source: "contract" },
      { ...live, slug: "customers", kind: "reference", table: "customers", title: "Customers", summary: "Who is served first when there is not enough for everybody.", keywords: "customers customer priority weight segment service promise sla target allocation shortage csv", source: "contract" },
      { ...live, slug: "node-list", kind: "reference", wizardId: "node_list", table: "node_list", title: "Node List", summary: "Where your suppliers and customers are, so that a map can show them.", keywords: "node list location place town longitude latitude coordinates description map", source: "contract" },
      { ...live, slug: "deep-tier-nodes", kind: "reference", wizardId: "network_nodes", table: "network_nodes", title: "Deep-Tier Nodes", summary: "The companies behind your direct suppliers, one row each.", keywords: "network nodes deep tier firm company depth country industry employees revenue seed", source: "contract" },
      { ...live, slug: "deep-tier-edges", kind: "reference", wizardId: "network_edges", table: "network_edges", title: "Deep-Tier Edges", summary: "Who buys from whom in the network behind your direct suppliers.", keywords: "network edges deep tier relation type relative revenue direction depth json", source: "contract" },
      { ...live, slug: "multi-tier-suppliers", kind: "reference", table: "multi_tier_supply_chain", title: "Multi-Tier Suppliers", summary: "An empty table that no file can fill. Use the deep-tier network instead.", keywords: "multi tier supply chain from firm to firm tier relationship", source: "contract" },
      { ...live, slug: "units-and-time-periods", kind: "concept", title: "Units and time periods", summary: "Which unit each number has, and the column you write it in.", keywords: "units time period week month day lead time unit conversion currency euro share percent" },
    ],
  },
  {
    section: 4,
    key: "computed-tables",
    group: "Computed tables",
    audience: "Analysts",
    blurb: "What the application builds from your files. You never edit it.",
    pages: [
      { ...live, slug: "supply-chain-data", kind: "reference", table: "supply_chain_data", title: "Supply Chain Data", summary: "The list of links the application builds from your files: who delivers what to whom, and how much per week.", keywords: "supply chain data links lines flow per week share sourcing ratio weighted material consumption rate two suppliers computed second multiple several split dual main 70 30 same" },
      { ...live, slug: "multi-tier-data", kind: "reference", table: "supply_chain_data_multi_tier", title: "Multi-Tier Data", summary: "The same links with every level of your recipe, including the parts in between. The Process-Level view draws them.", keywords: "multi tier data level depth bom_depth path root sub-assembly process level recipe" },
      { ...live, slug: "network-summary", kind: "reference", table: "network_summary", title: "Network Summary", summary: "A table that nothing fills today. The Firm-Level view counts your network itself.", keywords: "network summary deep summary empty count companies links" },
      { ...live, slug: "dataset-versions", kind: "concept", table: "dataset_versions", title: "Dataset Versions", summary: "The application keeps a frozen, numbered copy of your data. Every run reads such a copy, so later uploads never change an old result.", keywords: "dataset versions data version number frozen copy snapshot graph hash fingerprint unsaved up to date changed since snapshot reproducibility which was used same numbers result does not change not updated new lead time old did my upload work update" },
    ],
  },
  {
    section: 5,
    key: "policies",
    group: "Policies",
    audience: "Planners and analysts",
    blurb: "The decisions you make about how the chain should behave.",
    pages: [
      { ...live, slug: "how-policies-work", kind: "concept", title: "How policies work", summary: "Your files describe the supply chain. Policies decide how it behaves: when you order, how much stock you keep, and who waits when something is short.", keywords: "policy policies stages scope defaults overrides bundle patch supplier plant customer stage override precedence save changes excel import export never touched not set nothing typed standard default values" },
      { ...live, slug: "how-planning-works", kind: "concept", title: "How planning works", summary: "Demand decides what the plant builds, and that decides what it buys. The plan uses your forecast, never demand that has not happened yet.", keywords: "planning demand forecast planned production capacity mrp material requirements fg policy base stock min max days of cover backorder allocation sequence within a week weekly cycle order events arrivals arrive ordering rule simulation step orders customers timing logic algorithm description model delivery deliver" },
      { ...live, slug: "supplier-stage", kind: "reference", title: "Supplier stage", summary: "Where each material comes from, when it is ordered and how much stock you keep. One row per supplier and material.", keywords: "supplier stage policy grid columns sourcing backup expediting lead time safety stock moq capacity primary holding replenishment two suppliers same second multiple several split orders dual main 70 30 when how much ordering rule part parts values" },
      { ...live, slug: "plant-stage", kind: "reference", title: "Focal plant stage", summary: "What the plant can make, how long it takes, and whether finished goods wait on the shelf. One row per product.", keywords: "plant stage policy grid columns production capacity overtime inventory focal plant make to stock make to order fg finished goods lead time" },
      { ...live, slug: "customer-stage", kind: "reference", title: "Customer stage", summary: "How much each customer wants, and what happens when you cannot deliver it all. One row per customer and product.", keywords: "customer stage policy grid columns fulfilment allocation service demand schedule backorder lost sales priority service target customers wait waiting late backlog" },
      { ...live, slug: "policy-types", kind: "reference", title: "Policy types", summary: "Five rules decide when a material is ordered and how much. Min-max is the standard and fits most materials.", keywords: "policy types min max base stock rop q reorder point periodic review mrp material requirements planning inventory kappa coverage weeks lot size order rule quantity order-up-to level s r t κ" },
      { ...live, slug: "policy-catalog", kind: "reference", title: "The policy catalog", summary: "Everything the simulation can do today against shortages and delays, where you set it, and what is only planned.", keywords: "policy catalog supplier plant transport customer forecasting cross cutting" },
      { ...live, slug: "where-a-number-came-from", kind: "concept", title: "Where a number came from", summary: "Every value in the grid is yours, worked out from your files, or a standard value. A coloured dot in the cell tells you which.", keywords: "provenance dots source derived default substitution colour grid red dot purple teal amber mark legend" },
      { ...live, slug: "when-a-value-is-missing", kind: "reference", title: "When a value is missing", summary: "Most empty cells do not stop a run. The run uses another value, and this page says which one.", keywords: "missing value substitution fallback default derived chain grade values standard assumed assume assumption does simulation empty engine mapping report defaulted", source: "contract" },
      { ...live, slug: "policy-versions-and-presets", kind: "guide", title: "Policy versions", summary: "A version is a saved copy of all your policies. Save one before you change something, and you can always go back.", keywords: "policy versions presets save reuse compare snapshot load history undo go back label notes" },
    ],
  },
  {
    section: 6,
    key: "verification",
    group: "Verification",
    audience: "Analysts and managers",
    blurb: "How to tell whether the model you have built can be believed.",
    pages: [
      { ...live, slug: "verify-your-inputs", kind: "troubleshooting", title: "Verify your inputs", summary: "Before a run the application checks your data. A red finding stops the run, an amber one only warns. This page shows how to clear each of them.", keywords: "verify validation findings block warn info grading clear errors run checks blocking warning message pre-run check" },
      { ...live, slug: "data-trust-report", kind: "concept", title: "Data Trust Report", summary: "The report says which calculated data is out of date, and what the application cannot know about your project.", keywords: "data trust report coverage freshness ingest history staleness out of date provenance unknown" },
      { ...live, slug: "model-validation", kind: "concept", title: "Model validation", summary: "A Validated Model is a run without a disruption that you checked and accepted. The scenarios of the Simulation Lab are built on it.", keywords: "model validation backtest comparison actuals run & validate validated model save face validation stale valid real figures csv compare with data delivery service level historical history past weeks last twelve trust believe performance otif on time in full right accurate correct proof prove" },
    ],
  },
  {
    section: 7,
    key: "experiments",
    group: "Experiments & scenarios",
    audience: "Analysts",
    blurb: "Asking what would happen, and getting an answer you can defend.",
    pages: [
      { ...live, slug: "simulation-lab", kind: "guide", title: "Simulation Lab — running an experiment", summary: "Here you try out what could go wrong: copy your model, change one thing, run it, and compare.", keywords: "simulation lab run experiment preview replications jobs exploratory run unlock settings queued running failed over capacity" },
      { ...live, slug: "scenarios", kind: "guide", title: "Scenarios", summary: "A scenario is one situation you want to test: how long the run is, what goes wrong, and how you answer. You make it from your model or by copying another one.", keywords: "scenarios templates sim scenarios saved conditions horizon weeks window copy delete library deviations" },
      { ...live, slug: "disruptions", kind: "concept", title: "Disruptions", summary: "A disruption is something that goes wrong in a run: a supplier or your plant delivers late, or less, for some weeks.", keywords: "disruption scenarios profiles settings targets effects shock outage lead-time delay capacity reduction demand change surge week two events disruptions combine half supplier delivers late plant stops stop closed shutdown factory strike breakdown fails failing failure" },
      { ...live, slug: "recovery-playbooks", kind: "guide", title: "Recovery playbooks", summary: "A response is what you do when something goes wrong: order elsewhere, hold more stock, work overtime. This page shows which one helps against what.", keywords: "recovery playbooks response mitigation strategy backup supplier safety stock overtime expedite reallocation coordinating agents fails fail could failure prepare for helps most second source contingency plan" },
      { ...live, slug: "control-tower", kind: "guide", title: "Control Tower", summary: "Planning agents play your departments and your suppliers, and agree on a plan every week. The Control Tower shows this with an invented company. In the Simulation Lab they plan your own scenario.", keywords: "control tower coordinating agents planning agents multi-agent coordination resilience budget run live save to scenario your own data use cases prepare react sense monitor negotiation", related: ["recovery-playbooks", "experiments-and-comparison"] },
      { ...live, slug: "experiments-and-comparison", kind: "guide", title: "Experiments & comparison", summary: "Compare shows what changes when you change one thing, and whether the difference is more than chance.", keywords: "experiments comparison compare ranking portfolio synergy baseline difference not like-for-like within noise better worse which plan is plan b two plans significant uncertainty significance between scenarios paired t test" },
      { ...live, slug: "seeds-replications-confidence", kind: "concept", title: "Seeds, replications & confidence", summary: "Your demand is never the same twice, so a run is repeated. This page shows how to read the ± behind a result, and how many repeats you need.", keywords: "seeds replications confidence intervals crn warmup bootstrap statistics repeats range plus minus random warm-up significant uncertainty error margin steady state significance paired t test student common numbers sample size half width stochastic demand variance standard deviation number of runs monte carlo mser 5 conway rule and" },
      { ...live, slug: "stress-tests", kind: "reference", title: "Stress tests", summary: "A stress test is a scenario with the disruption already filled in. Two of the seven work at the moment; the other five you build by hand in a few minutes.", keywords: "stress tests presets single supplier outage plant shutdown material shortage lead time shock demand surge multi hit nexus attack disruption schedule battery st1 st7 robustness which most important worst weakest critical riskiest vulnerable bottleneck", related: ["disruptions", "simulation-lab", "experiments-and-comparison"] },
    ],
  },
  {
    section: 8,
    key: "networks",
    group: "Networks",
    audience: "Analysts",
    blurb: "How your supply chain is connected, drawn from your files.",
    pages: [
      { ...live, slug: "product-level-network", kind: "guide", title: "Product-Level Network", summary: "One drawing shows who delivers each material, which product needs it and who buys the product. The numbers on the lines are amounts per week.", keywords: "product level network graph view drawing material product flow lines map single source focus supply path disruption" },
      { ...live, slug: "process-level-network", kind: "guide", title: "Process-Level Network", summary: "The same chain with every sub-assembly in its place. Open it when your product contains parts that you build yourself.", keywords: "process level network shop floor bom levels depth sub-assembly component subassembly semi-finished" },
      { ...live, slug: "firm-level-network", kind: "guide", title: "Firm-Level Network", summary: "The companies behind your direct suppliers, and how they are connected. The page needs files of its own, and no simulation reads them.", keywords: "firm level network deep tier firms companies tier 2 suppliers graph prominence" },
      { ...live, slug: "interactive-network-space", kind: "guide", title: "Interactive Network Space", summary: "This screen shows “No Network Data” for every project at the moment. Use one of the three other network pages.", keywords: "interactive network space explore layout canvas no network data" },
      { ...live, slug: "network-science-metrics", kind: "concept", title: "Network science metrics", summary: "Six scores show how strongly a supplier or a material is connected. They tell you where to look, not what a failure costs.", keywords: "centrality degree betweenness eigenvector closeness prominence critical node nexus material demand at risk scores most important bottleneck vulnerable" },
    ],
  },
  {
    section: 9,
    key: "project-intelligence",
    group: "Project Intelligence",
    audience: "Everyone",
    blurb: "The assistant: what to ask it, what it may do, and what it costs.",
    pages: [
      { ...live, slug: "ai-assistant", kind: "guide", title: "The AI assistant", summary: "Ask about your project in plain words. The assistant answers from your data and your finished runs, and it runs nothing until you approve.", keywords: "ai assistant chat ask question threads messages folders intelligence what if recommendation right wrong number correct trust privacy company data model sent" },
      { ...live, slug: "plans-and-proposals", kind: "guide", title: "Plans and proposals", summary: "The assistant prepares simulation runs on a card. You read the card and approve or reject it.", keywords: "plans proposals card review apply approve reject changes waiting on runs study" },
      { ...live, slug: "project-memory", kind: "guide", title: "Project memory", summary: "Short notes about a project that the assistant reads before it answers. It keeps only what you tell it to keep.", keywords: "project memory notes remember context recall persistence" },
      { ...live, slug: "models-budgets-limits", kind: "reference", title: "Models, budgets and limits", summary: "Which AI model answers, why the assistant sometimes refuses, and how a super admin limits its use.", keywords: "ai models budgets usage logs permissions limits spend cost refused not enabled" },
    ],
  },
  {
    section: 10,
    key: "connectors",
    group: "Connectors",
    audience: "Engineers and admins",
    blurb: "How data from an ERP system gets into SuReSuite. Today that is a CSV file.",
    pages: [
      { ...live, slug: "connecting-erp", kind: "guide", title: "Connecting an ERP / MRP system", summary: "SuReSuite cannot read your ERP system yet. Export lists from it and upload them as CSV files.", keywords: "erp mrp sap connector link integration orbit oauth export import master data" },
      { ...live, slug: "reviewing-a-sync", kind: "guide", title: "Reviewing and applying a sync", summary: "No sync works yet. This page says what the connector would read and write, for whoever decides about it.", keywords: "sync runs staged review apply diff promote connector orbit" },
      { ...live, slug: "csv-vs-connector", kind: "concept", title: "CSV or connector — which to use", summary: "Use CSV files. The connector cannot be used yet, and it would bring in only the list of products.", keywords: "csv connector choice comparison upload integration erp" },
    ],
  },
  {
    section: 11,
    key: "results",
    group: "Results & statistics",
    audience: "Analysts and managers",
    blurb: "Reading what came back, and knowing how much of it is signal.",
    pages: [
      { ...live, slug: "reading-your-results", kind: "guide", title: "Reading your results", summary: "Four numbers tell you what happened, the charts tell you when and why, and the ± tells you how sure it is.", keywords: "results result runs replications interpret read understand output charts failed cancelled no progress series expired partial why lost sales without disruption low fill rate bad troubleshooting capacity too low first run shows below 100" },
      { ...live, slug: "kpis-and-resilience-index", kind: "reference", title: "KPIs & the Resilience Index", summary: "Every row of the results table in plain words: what it counts, how to read it, and what the example gives.", keywords: "kpi measures fill rate lost sales backlog inventory utilization cost of resilience time to recover time to survive ttr tts resilience index service level sigma ci not measured recovery formula methods definition definitions exact measurement window weeks alpha beta censored otif on in full cite paper section" },
      { ...live, slug: "per-item-time-series", kind: "reference", title: "Per-item time series", summary: "Which material or product runs short first: stock, orders and deliveries of every item, week by week.", keywords: "time series per item weekly inventory explorer inspection run inspection mode backlog series material stock on hand in transit cover stockout week by week single run one component values api python failing supplier parquet" },
      { ...live, slug: "performance-and-caching", kind: "troubleshooting", title: "Performance & caching", summary: "What makes a run slow, when a stored result is used again, and how large a project may be.", keywords: "performance speed slow fast caching cache reuse stored results identical run again recompute recalculate size limit how many suppliers materials products 500 too large waiting queued" },
      { ...live, slug: "reports-and-files", kind: "guide", title: "Reports & files", summary: "What you can send to others today, how a report file is made, who can open it and how long it lasts.", keywords: "reports files pdf excel xlsx download my files keep expire 14 days share send colleague report builder decision report summary result results boss" },
    ],
  },
  {
    section: 12,
    key: "exports",
    group: "Exports & reproducibility",
    audience: "Analysts and researchers",
    blurb: "Taking a figure out of the system with its provenance attached.",
    pages: [
      { ...live, slug: "verifiable-exports", kind: "guide", title: "Verifiable exports", summary: "Download the data, the engine's inputs and the results of a run as Excel files, and check a number yourself.", keywords: "exports workbooks verifiable xlsx excel download provenance run-results dataset simulation-input graph_hash history check colleague auditor send result boss which data was used" },
      { ...live, slug: "reproducibility-record", kind: "guide", title: "Reproducibility record", summary: "The list of everything a result depends on, and how somebody else repeats the run from it.", keywords: "reproducibility reproducible not reproducible rerun repeat run hash seed engine version python paper researcher binding reproduce results exact same numbers replicate other computer cite citation methods section publication" },
      { ...live, slug: "engine-versions", kind: "reference", title: "Engine versions & changes", summary: "Every engine version, what is different in it, which projects it affects, and how to re-run a result on its own engine.", keywords: "engine version build changelog changes release comparable withdrawn archive install reproduce scsim", related: ["reproducibility-record", "model-validation", "experiments-and-comparison"] },
      { ...live, slug: "exporting-and-deleting", kind: "guide", title: "Exporting and deleting your data", summary: "Download your data, delete a project or one table, and know what stays after a deletion.", keywords: "export delete remove erase project table data download csv gdpr privacy retention backup uploaded files storage conversations everything all completely permanently dsgvo our" },
    ],
  },
  {
    section: 13,
    key: "access",
    group: "Access & administration",
    audience: "Admins",
    blurb: "Who can see what, and who decided that.",
    pages: [
      { ...live, slug: "organizations-and-members", kind: "reference", table: "organizations", title: "Organizations and members", summary: "The group of people who share projects: everyone in an organization sees all its projects.", keywords: "organizations members tenant org team boundary switch default company" },
      { ...live, slug: "roles-and-capabilities", kind: "reference", title: "Roles and capabilities", summary: "Three roles decide what you may do. On a project, your role on that project counts first.", keywords: "roles capabilities permissions rights grants viewer analyst editor owner user modeler admin not allowed refused view only" },
      { ...live, slug: "project-access", kind: "guide", title: "Project access", summary: "Give a colleague the right role on a project, and take it away again.", keywords: "project access members project role invite colleague share remove delegation until employee someone user left leaves company block consultant external guest one only read only view restrict" },
      { ...live, slug: "who-can-see-your-data", kind: "troubleshooting", title: "Who can see your data", summary: "On the screens, only your organization. Behind the screens, part of the data is not protected.", keywords: "privacy confidential security visibility access rls isolation support staff competitor our read outside company third party external dsgvo gdpr personal" },
      { ...live, slug: "audit-log", kind: "reference", title: "Audit log", summary: "Who changed what in the application, and what the log leaves out.", keywords: "audit log admin actions history record who changed actor proof" },
      { ...live, slug: "admin-screens", kind: "overview", title: "Admin screens", summary: "Where a super admin finds each task, and what to know before changing something.", keywords: "admin super users roles organizations projects models usage screens suspend delete logo deactivate account user block remove employee" },
      { ...live, slug: "account-and-password", kind: "guide", title: "Account & password", summary: "Sign in for the first time, change your password, and find your own settings.", keywords: "account password profile sign in login log out credentials temporary forgot reset expired sso single sign-on two-factor 2fa mfa second factor authentication" },
    ],
  },
  {
    section: 14,
    key: "developer-api",
    group: "Developer API",
    audience: "Developers",
    blurb: "Driving the platform from your own code.",
    pages: [
      { ...live, slug: "getting-an-api-key", kind: "guide", title: "Getting an API key", summary: "Create a key, check that it works, and run a scenario from a program.", keywords: "api key developer token issue create revoke rotate scope rights curl start submit run refused" },
      { ...live, slug: "python-library", kind: "guide", title: "Python library & notebooks", summary: "Read your data and simulate on your own computer, with a ready-made notebook or your own code.", keywords: "python library notebook jupyter colab pandas pip install package suresuite local simulation batch many runs 200 sweep parameter study automate schedule nightly every night loop design of experiments weekly stock inventory one material component failing supplier values by week" },
      { ...live, slug: "endpoints-and-schemas", kind: "reference", title: "Endpoints & schemas", summary: "Every address of the API: what to send, what comes back, and what each error means.", keywords: "api endpoints schemas request response fields error codes openapi rest json status code 400 401 403 404 409 422 429 500 parquet validation_failed reuse_available run refused", source: "contract" },
      { ...live, slug: "rate-limits-and-idempotency", kind: "concept", title: "Rate limits & idempotency", summary: "How often a key may call, and how to repeat a request without a second run.", keywords: "rate limits idempotency retry throttle quota 429 too many requests duplicate run twice" },
      { ...live, slug: "request-log", kind: "guide", title: "Request log", summary: "How often a key was used, and how to find out why a request failed.", keywords: "request log api history calls failed debug request id" },
    ],
  },
  {
    section: 15,
    key: "reference",
    group: "Reference",
    audience: "Everyone",
    blurb: "The lookup section — every table, every field, every term.",
    pages: [
      { ...live, slug: "all-tables", kind: "reference", title: "All tables", summary: "What every column of the database means, which values it takes, and what replaces a blank.", keywords: "all tables index columns reference schema complete", source: "contract" },
      { ...live, slug: "units-and-conventions", kind: "reference", title: "Units & conventions", summary: "How to spell a period, how to write money, shares and dates, and the unit of every column.", keywords: "units conventions days weeks currency percent normalization", source: "contract" },
      { ...live, slug: "glossary", kind: "reference", title: "Glossary", summary: "Plain-language definitions across all domains.", keywords: "glossary definitions terms vocabulary jargon coverage weeks κ distribution shape backorder backlog monte carlo mser 5 and conway rule held back promotion natural key engine mapping report node edge row level security rls service role function realtime graph cache discrete event simulation abc xyz classes otif" },
      { ...live, slug: "field-index", kind: "reference", title: "Field index", summary: "Every column from A to Z, with one sentence on what it holds and a link to its page.", keywords: "field index alphabetical a to z columns lookup", source: "contract" },
    ],
  },
  {
    section: 16,
    key: "questions",
    group: "Questions & answers",
    audience: "Everyone",
    blurb: "Common questions, with prepared answers that point to the page that owns each fact.",
    pages: [
      {
        ...live,
        slug: "questions", kind: "troubleshooting",
        title: "Questions & answers",
        summary: "Common questions about the tool, answered briefly, each linking to the page that goes deeper.",
        keywords: "faq questions answers help common q&a how do i why",
        related: ["what-suresuite-is", "your-first-project", "known-limits"],
      },
    ],
  },
];

export const ALL_PAGES: (DocPage & { group: string; section: number; sectionKey: string; audience: string })[] =
  DOC_GROUPS.flatMap((g) =>
    g.pages.map((p) => ({ ...p, group: g.group, section: g.section, sectionKey: g.key, audience: g.audience })),
  );

export const DEFAULT_SLUG = "what-suresuite-is";

export function getPage(slug: string | undefined) {
  return ALL_PAGES.find((p) => p.slug === slug);
}

export function getGroup(section: number) {
  return DOC_GROUPS.find((g) => g.section === section);
}

/**
 * Prev/next over the pages that actually have a body.
 *
 * The pager is for reading the manual in order, and a pager that lands you on
 * "this page is owed by WP 5.2d" is a pager that wastes a click. Stubs still
 * get neighbours — the nearest live page on either side of where the stub sits
 * in the full tree — so the reader is never stranded.
 */
export function prevNext(slug: string, canSee: (sectionKey: string) => boolean = () => true) {
  const i = ALL_PAGES.findIndex((p) => p.slug === slug);
  if (i < 0) return { prev: undefined, next: undefined };
  let prev: (typeof ALL_PAGES)[number] | undefined;
  let next: (typeof ALL_PAGES)[number] | undefined;
  // A page in a section this reader may not open is not a neighbour: the pager
  // would otherwise walk them straight into "not available to you".
  const ok = (p: (typeof ALL_PAGES)[number]) => p.status === "live" && canSee(p.sectionKey);
  for (let k = i - 1; k >= 0; k--) {
    if (ok(ALL_PAGES[k])) { prev = ALL_PAGES[k]; break; }
  }
  for (let k = i + 1; k < ALL_PAGES.length; k++) {
    if (ok(ALL_PAGES[k])) { next = ALL_PAGES[k]; break; }
  }
  return { prev, next };
}

/** Reader questions use word starts, never arbitrary substrings ("in" is not "design"). */
const SEARCH_STOP_WORDS = new Set(["how", "do", "i", "a", "an", "is", "what", "the", "to", "my", "of"]);
const words = (text: string) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(w => w === "policies" ? "policy" : w);
const searchTerms = (query: string) => [...new Set(words(query).filter(t => !SEARCH_STOP_WORDS.has(t)))];
const hits = (term: string, tokens: string[]) => tokens.some(w => w.startsWith(term));

export const DOC_SEARCH_FALLBACK = ["your-first-project", "glossary", "questions"] as const;

/**
 * Pages matching every term, best first.
 *
 * Ranking (§6.4 redesign): every term in the title +1000, every term in the
 * summary +300, then per term +100 title / +30 summary / +10 keywords / +1
 * group. The summary is what the reader is shown under the title, so a page
 * whose summary answers the question outranks one that only lists the word
 * among its keywords. Written pages still rank above stubs.
 */
export function searchPages(query: string, canSee: (sectionKey: string) => boolean = () => true) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  return ALL_PAGES.filter(p => canSee(p.sectionKey)).map(page => {
    const title = words(page.title);
    const summary = words(page.summary ?? "");
    const keywords = words(page.keywords ?? "");
    const group = words(page.group);
    if (!terms.every(t => hits(t, [...title, ...summary, ...keywords, ...group]))) return null;
    const score =
      (terms.every(t => hits(t, title)) ? 1000 : 0) +
      (terms.every(t => hits(t, summary)) ? 300 : 0) +
      terms.reduce((n, t) => n + (hits(t, title) ? 100 : hits(t, summary) ? 30 : hits(t, keywords) ? 10 : 1), 0);
    return { page, score };
  }).filter((hit): hit is { page: (typeof ALL_PAGES)[number]; score: number } => hit !== null)
    .sort((a, b) => Number(b.page.status === "live") - Number(a.page.status === "live") || b.score - a.score)
    .slice(0, 6).map(hit => hit.page);
}

/**
 * Section headings matching every term — "Inside pages" in the search box.
 *
 * `sections` is the generated index of every live page's `Section` ids and
 * titles, passed in rather than imported so this module stays free of the
 * rendered bodies it is the site map for.
 */
export function searchSections(
  query: string,
  sections: Record<string, { id: string; title: string }[]>,
  canSee: (sectionKey: string) => boolean = () => true,
) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const out: { page: (typeof ALL_PAGES)[number]; id: string; title: string }[] = [];
  for (const page of ALL_PAGES) {
    if (page.status !== "live" || !canSee(page.sectionKey)) continue;
    for (const s of sections[page.slug] ?? []) {
      if (terms.every(t => hits(t, words(s.title)))) out.push({ page, id: s.id, title: s.title });
    }
  }
  return out.slice(0, 5);
}
