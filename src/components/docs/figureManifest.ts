// The manual's figures — WP 5.2i.
//
// ── WHY THIS FILE EXISTS ──────────────────────────────────────────────────
//
// PLAN.md's own header says the architecture figures — eleven diagrams — live
// in an artifact this repository does not have, and §6.5 records WP 5.2a's
// decision not to link them: an external dependency the requirement forbids.
// What it drew instead was three inline SVGs, and WP 5.2b–g then shipped
// SIXTY-SIX pages carrying ZERO. So the manual had no door a diagram could come
// through, and a reader who has figures for their own application could not put
// one on a page.
//
// This is the door. A figure is ONE FILE in `src/assets/manual/` plus ONE LINE
// here. There is no import to write, no path to get right, and no build step to
// remember: Vite resolves the folder at build time, so dropping the file in and
// naming it here is the whole operation.
//
// ── A SLOT IS A PROMISE THE PAGE MAKES OUT LOUD ───────────────────────────
//
// Every entry below is a SLOT: a page, a place on it, and `shows` — what the
// diagram has to depict for the page to be doing its job. A slot whose file is
// not there yet renders a labelled placeholder naming the filename it wants,
// because §5.3 T3 says we publish our own blind spots and a figure that
// silently fails to appear is the one kind of broken a reader cannot report.
//
// So the fill rate is a number the manual knows about itself, `figures.test.ts`
// prints it, and the slots are the list of diagrams this manual is asking for.

export type FigureSlot = {
  /** Stable id — the anchor, and the key a page renders by. */
  id: string;
  /** The page this belongs on, by registry slug. */
  page: string;
  /** Filename inside `src/assets/manual/`. Set it once the file is there. */
  file: string | null;
  /** Shown above the figure. A title, not a sentence. */
  title: string;
  /**
   * What a screen reader says, and what shows when the image does not load.
   * NOT the caption — a diagram whose only explanation is the picture is a
   * diagram half the readers of this manual cannot use.
   */
  alt: string;
  /** The line under the figure. What the reader should take from it. */
  caption: string;
  /** For whoever draws it: what this diagram must contain to be right. */
  shows: string;
};

export const FIGURE_SLOTS: FigureSlot[] = [
  // ── 1 · Overview & architecture ─────────────────────────────────────────
  {
    id: "tiers", page: "how-suresuite-is-designed", file: "tiers.svg",
    title: "Six numbered data tiers",
    alt: "Tier 0 Landing keeps the file; tier 1 Staging checks rows; tier 2 Canonical holds accepted inputs; tier 3 Derived computes views; tier 4 Decisions saves policies and scenarios; tier 5 Results records outcomes and versions.",
    caption: "Six data responsibilities, numbered 0–5. Standard CSV uploads follow this path; node-list and deep-tier bulk uploads are exceptions. Historical records may lack source or version information.",
    shows: "Six separate numbered stages, 0 landing, 1 staging, 2 accepted canonical inputs, 3 derived views, 4 decisions, 5 results. Read top to bottom at phone width. These numbers are data tiers, not supplier tiers.",
  },
  {
    id: "flow", page: "how-your-data-flows", file: "flow.svg",
    title: "From upload to a stamped result",
    alt: "Seven steps for P-CONTROL to M-CASE: upload the file; check staged rows; accept reviewed rows; compute views and the housing requirement; decide policies and scenario; simulate frozen versions; stamp the result with its versions and settings.",
    caption: "The standard CSV journey, using two housings per control unit. Node-list and deep-tier bulk uploads follow separate paths.",
    shows: "Seven vertical steps matching the page headings: upload, check, accept, compute, decide, simulate, stamp. Keep P-CONTROL to M-CASE and the 100 products to 200 housings arithmetic visible.",
  },
  {
    id: "boundary",
    page: "system-boundary",
    file: "boundary.svg",
    title: "What runs where",
    alt: "Four stacked components: browser interface and optional browser execution; Supabase database and file storage; Fly.io simulation worker; Python engine. Requests carry uploads and edits, queued jobs name versions, and prepared inputs enter the engine. Some worker paths cache data in memory for ten idle minutes.",
    caption: "The server-run path. Browser execution is also available. Hosted storage includes database rows and files; some worker paths keep temporary copies in memory. Access checks and optional AI processing need separate review.",
    shows: "Browser, Supabase, worker and engine, with requests, queued version references and prepared inputs between them. Name browser execution and database plus file storage; do not imply that every request authenticates the caller or that the database is the only location for stored results.",
  },

  // ── 3 · Input tables ────────────────────────────────────────────────────
  {
    id: "chain-shape",
    page: "inbound-logistics",
    file: "chain-shape.svg",
    title: "Where an inbound row sits",
    alt:
      "The example supply chain from top to bottom. S-BOARD delivers M-BOARD and S-CASE delivers " +
      "M-CASE: these two arrows are bold and come from the inbound file. One board and two " +
      "housings go into P-CONTROL, as the BOM file says. P-CONTROL goes to C-ASSEMBLY, as the " +
      "outbound file says.",
    caption: "Each bold arrow is one row of the inbound file.",
    shows:
      "The example project once, with THIS file's rows lit and the files that hold the other " +
      "arrows named beside them. Codes and quantities are the ones in public/examples/control-unit.",
  },
  {
    id: "two-periods",
    page: "units-and-time-periods",
    file: "two-periods.svg",
    title: "Each number has its own unit column",
    alt:
      "One inbound row with four cells: volume 100, time_unit week, lead_time 7 and lead_time_unit " +
      "day. One arrow leads from time_unit to volume, another from lead_time_unit to lead_time. " +
      "The row says 100 units per week, delivered in 7 days.",
    caption: "The unit of the volume says nothing about the unit of the delivery time.",
    shows:
      "A single inbound row with one arrow from each unit column to the number it belongs to, " +
      "and the sentence the row makes when it is read aloud.",
  },
  {
    id: "bom-depth",
    page: "bom-multi-level",
    file: "bom-depth.svg",
    title: "The same product in both files",
    alt:
      "Two trees side by side. In the multi-level file, P-CONTROL needs 1 M-BOARD and 2 A-SHELL " +
      "on level 1, and each A-SHELL needs 1 M-CASE on level 2. In the single-level file, " +
      "P-CONTROL needs 1 M-BOARD and 2 M-CASE directly. Both add up to 1 board and 2 housings.",
    caption: "On the left, each number is per one unit of the part above it. On the right, it is per finished product.",
    shows:
      "One product drawn both ways with the amount on every arrow, and the multiplication that " +
      "makes the two agree. The amounts are the page's own table and both files were simulated.",
  },

  // ── 5 · Policies ────────────────────────────────────────────────────────
  {
    id: "resolution-order",
    page: "how-policies-work",
    file: "resolution-order.svg",
    title: "The first value from the top counts",
    alt:
      "The cost of a control board in two cases, with four places it can come from, in order: typed on " +
      "this page, your file, worked out from other files, standard value. When you typed 25, the run " +
      "uses 25 and the 20 in the file stays as it is. When you typed nothing, the run uses the 20 " +
      "from the file.",
    caption: "Two cases for the same cell. The values further down stay where they are; the run just does not use them.",
    shows:
      "The order in which a cell finds its value, on one real cell: the cost of M-BOARD, with 25 typed and " +
      "with nothing typed. The order is the one the engine's mapping uses for a material's cost.",
  },
  {
    id: "provenance-dots",
    page: "where-a-number-came-from",
    file: "provenance-dots.svg",
    title: "Seven cells and their dots",
    alt:
      "Seven grid cells, each with a dot in the upper right corner. Teal: from your file. Black: you " +
      "typed it, not saved yet. Purple: you typed it and saved it. Amber on a number: worked out from " +
      "your other files. Amber on the sign for infinity: empty, and empty means no limit. Red: an " +
      "average of other rows, check it. Light grey: nobody set it, the standard value.",
    caption: "Drawn larger than on screen. There, the dot is as small as a full stop.",
    shows:
      "Where the dot sits in a cell and what each colour looks like beside a number. The colours come from " +
      "PROVENANCE in policyGridUi.tsx; they are fixed values, because here the colour is the information.",
  },

  // ── 7 · Experiments & scenarios ─────────────────────────────────────────
  {
    id: "disruption-models",
    page: "disruptions",
    file: "disruption-models.svg",
    title: "Three kinds of trouble, four weeks each",
    alt:
      "Three rows of weekly deliveries. A supplier that ships 80% less: 100 units until week 17, then 30 a week in weeks 18 to 20, 210 units lost. A supplier that ships late: nothing in weeks 18 and 19, 200 lost. A plant that stops: nothing in weeks 16 to 19, 400 lost.",
    caption:
      "The same four weeks, three different results. Each row is one run of the example project.",
    shows:
      "Units delivered to the customer per week in three engine runs of the example project, each with one disruption in weeks 16 to 19: S-BOARD 80% less, S-BOARD late, plant stopped. The bars are the engine's own weekly values.",
  },
  {
    id: "replications",
    page: "seeds-replications-confidence",
    file: "replications.svg",
    title: "More repeats, narrower range",
    alt:
      "Three rows of dots on one scale from 93% to 98%, one dot per repeat, with the average and its 95% range. 3 repeats give 95.5% plus or minus 2.1, 10 repeats 95.5% plus or minus 0.8, 30 repeats 95.9% plus or minus 0.4. The dots spread the same in every row; only the range gets narrower.",
    caption:
      "The years stay as different as they are. What gets better is how well you know their average.",
    shows:
      "The fill rates of the first 3, 10 and 30 repeats of one engine run (example project with the board disruption, demand shape triangular_av with variation 0.3, seed 42) and the 95% Student interval of their mean. Real values, not drawn by hand.",
  },

  // ── 8 · Networks ────────────────────────────────────────────────────────
  {
    id: "product-network", page: "product-level-network", file: "product-network.svg",
    title: "The control-unit chain",
    alt: "Illustration: Two materials feed one product: One board + two housings per control unit This example has no subassembly stage.",
    caption: "Illustration. Synthetic sample; links read top to bottom. Both BOM depth and units matter.",
    shows: "Illustration: Two materials feed one product: One board + two housings per control unit This example has no subassembly stage.",
  },
  {
    id: "process-network", page: "process-level-network", file: "process-network.svg",
    title: "The control-unit chain",
    alt: "Illustration: Two materials feed one product: One board + two housings per control unit This example has no subassembly stage.",
    caption: "Illustration. Synthetic sample; links read top to bottom. Both BOM depth and units matter.",
    shows: "Illustration: Two materials feed one product: One board + two housings per control unit This example has no subassembly stage.",
  },
  {
    id: "firm-network", page: "firm-level-network", file: "firm-network.svg",
    title: "Operational data is not a deep-tier graph",
    alt: "Illustration: Tutorial operational relationships: S-BOARD and S-CASE → Assembly Assembly → C-ASSEMBLY. Separate firm graph requires evidence: Company-node IDs and company edges The tutorial ships no deep-tier files.. Interpret coverage before concentration: Missing edges can mean missing evidence No automatic upstream simulation follows.",
    caption: "Illustration. The operational relationships here summarize the sample; they are not uploaded firm-graph edges.",
    shows: "Illustration: Tutorial operational relationships: S-BOARD and S-CASE → Assembly Assembly → C-ASSEMBLY. Separate firm graph requires evidence: Company-node IDs and company edges The tutorial ships no deep-tier files.. Interpret coverage before concentration: Missing edges can mean missing evidence No automatic upstream simulation follows.",
  },
  {
    id: "interactive-space", page: "interactive-network-space", file: "interactive-space.svg",
    title: "Explore without confusing views",
    alt: "Illustration: Select a project and network level: Product dependencies, BOM depth or firms Each level reads different relationships.. Focus a node: Inspect its connected path and details Filters can hide otherwise valid edges.. Restore the full view: Check inputs and coverage before conclusions Visual connectivity is not evidence quality.",
    caption: "Illustration. A workflow illustration, not an application screenshot.",
    shows: "Illustration: Select a project and network level: Product dependencies, BOM depth or firms Each level reads different relationships.. Focus a node: Inspect its connected path and details Filters can hide otherwise valid edges.. Restore the full view: Check inputs and coverage before conclusions Visual connectivity is not evidence quality.",
  },

  // ── 11 · Results & statistics ───────────────────────────────────────────
  {
    id: "series-vs-mean",
    page: "per-item-time-series",
    file: "series-vs-mean.svg",
    title: "The shape the average hides",
    alt:
      "Two weekly fill-rate series with the same mean: one flat and slightly short, one " +
      "perfect for most of the window and then collapsing.",
    caption: "Same average, different businesses. The mean cannot tell them apart.",
    shows:
      "Two series, identical means, wildly different shapes, with the mean drawn across both. " +
      "This is the page's whole argument in one picture.",
  },

  // ── 5 · Policies (WP 5.2k) ──────────────────────────────────────────────
  {
    id: "inventory-policies",
    page: "policy-types",
    file: "inventory-policies.svg",
    title: "The same boards under five rules",
    alt:
      "Five small bar charts of the control boards in stock at the end of twelve weeks, one per rule. " +
      "Min-max orders 300 every third week and has 150 in stock on average. Base stock orders 100 " +
      "every week and has 300. (R, Q) orders 350 every third or fourth week and has 177. Periodic " +
      "review orders 300 every third week and has 149. MRP orders 100 every week and has 100.",
    caption:
      "Run weeks 12 to 23 of the example project, without a disruption. An order of 300 arrives in two " +
      "halves, because the supplier can send 150 a week.",
    shows:
      "One engine run per rule on identical data, weekly stock as bars and the orders as numbers, so that " +
      "the difference between the rules can be seen. The values are the run's own series.",
  },

  // ── 7 · Experiments & scenarios (WP 5.2k) ───────────────────────────────
  {
    id: "run-sequence",
    page: "simulation-lab",
    file: "run-sequence.svg",
    title: "Five stages, and one check before the run",
    alt:
      "Five boxes from top to bottom: 1 Setup, 2 Recovery playbook, 3 Run, 4 Results, 5 Compare. In the box Run your data is checked first. If nothing is found you can run, a warning has to be accepted first, and something blocking has to be corrected before a run is possible.",
    caption:
      "You can go back to every stage at any time. Only the check in stage 3 can stop you.",
    shows:
      "The five stages under the names of the screen, with the three outcomes of the pre-run check inside stage 3. Structure only: no value of a scenario is shown, because each reader sees their own.",
  },
  {
    id: "lever-map",
    page: "recovery-playbooks",
    file: "lever-map.svg",
    title: "Extra stock needs time",
    alt:
      "Bar chart of lost sales by the first week of 28 days of extra stock. Without extra stock €12,600 are lost. Starting in week 8, 9 or 10 nothing is lost, in week 11, 12 or 13 €1,800, and in week 14, 15 or 16 €10,800. The form proposes week 15.",
    caption:
      "The supplier fails in week 16. Stock that starts one week before comes too late; six weeks before is early enough.",
    shows:
      "One engine run per start week with the example project: S-BOARD ships 80% less in weeks 16 to 19, response Safety stock with 28 days of boards until week 20. Redraw it from new runs if the example project or the engine's result changes, never by hand.",
  },

  // ── 8 · Networks (WP 5.2k) ──────────────────────────────────────────────
  {
    id: "centralities",
    page: "network-science-metrics",
    file: "centralities.svg",
    title: "Four answers, one graph",
    alt:
      "The same eleven-firm graph drawn four times. Degree picks firm C, betweenness picks B, " +
      "eigenvector picks G and closeness picks I — four different firms. In each copy the " +
      "second-placed firm is ringed, and C is second on two of the other three measures.",
    caption:
      "The most critical firm is a property of the question, not of the chain. Ask a different " +
      "measure and a different firm comes back.",
    shows:
      "ONE graph, four copies, identical layout, the top-scoring node filled in each. It must " +
      "be a graph where the four genuinely disagree — verify the values rather than assuming " +
      "a shape does it. Ring the runner-up too, so a near-tie reads as a near-tie instead of " +
      "as a verdict.",
  },

  // ── 11 · Results & statistics (WP 5.2k) ─────────────────────────────────
  {
    id: "resilience-curve",
    page: "kpis-and-resilience-index",
    file: "resilience-curve.svg",
    title: "Three measures as regions",
    alt:
      "One weekly fill-rate trace through a disruption. TTS is the span before service falls " +
      "out of the pre-disruption band; TTR is the span to the first week that then stays " +
      "inside it for three weeks; the service-loss area is the whole shaded region between " +
      "the undisrupted run and this one. Two weeks that look recovered are circled and do " +
      "not count, because service fell out of the band again afterwards.",
    caption:
      "Three of the engine's measures are regions on this picture rather than facts about a " +
      "single week. The three-week rule is why the first week that looks fine is usually not " +
      "the recovery.",
    shows:
      "The three geometric KPIs on one trace, with the band and the 3-week sustained-recovery " +
      "rule visible — read FR_BAND_PP and TTR_SUSTAIN_WEEKS from the engine rather than from " +
      "memory. Draw a FALSE recovery: without one, the 3-week rule looks like a formality " +
      "instead of the thing that decides the answer.",
  },

  // ── 13 · Access & administration ────────────────────────────────────────
  {
    id: "three-gates",
    page: "who-can-see-your-data",
    file: "three-gates.svg",
    title: "Three gates, two decisions",
    alt:
      "A write passing three checks — the database's row rules, the capability catalog, and " +
      "the minimum project role — with the row rules marked as the one that decides and the " +
      "role check marked as read by a single path.",
    caption:
      "They ask different questions, and they can disagree about the same action.",
    shows:
      "The three checks in the order a write meets them. The role gate visibly narrow — one " +
      "live reader — and the row rules visibly the one that refuses people. The disagreement " +
      "case drawn: an editor who is not the modeler passing one and failing the other.",
  },

  // ── WP 5.2k · B1–B7 — slots this package added ──────────────────────────
  {
    id: "scenario-window",
    page: "scenarios",
    file: "scenario-window.svg",
    title: "Which weeks count",
    alt:
      "A bar of 65 weeks. Weeks 0 to 7 are the warm-up and are not counted, weeks 8 to 59 are measured, and weeks 60 to 64 are run but not counted. The disruption of the tutorial lies in weeks 16 to 19, inside the measured part.",
    caption:
      "The run of the tutorial. Only what happens in the 52 measured weeks counts in the results.",
    shows:
      "The run window of the tutorial to scale: 65 weeks, warm-up 8, at most 52 measured weeks, the rest run but not measured, and the disruption inside the measured part. The rule is the engine's own in project_map.py.",
  },
  {
    id: "kpi-vocabulary-gap", page: "reading-your-results", file: "kpi-vocabulary-gap.svg",
    title: "Read the evidence in this order",
    alt: "Illustration: 1 · Run status and identity: Done? Expected replications? Which versions and measurement window?. 2 · Conversion notes: Defaults, substitutions and clamping Do these alter the question?. 3 · KPIs and uncertainty: Engine-returned keys drive the table Unavailable is not zero.. 4 · Weekly traces and comparison: When did service fall and recover? What changed against the baseline?",
    caption: "Illustration. Ordinary application runs do not produce the library Resilience Index.",
    shows: "Illustration: 1 · Run status and identity: Done? Expected replications? Which versions and measurement window?. 2 · Conversion notes: Defaults, substitutions and clamping Do these alter the question?. 3 · KPIs and uncertainty: Engine-returned keys drive the table Unavailable is not zero.. 4 · Weekly traces and comparison: When did service fall and recover? What changed against the baseline?",
  },
  {
    id: "delete-reach",
    page: "exporting-and-deleting",
    file: "delete-reach.svg",
    title: "What a deletion reaches",
    alt:
      "Four groups a project-scoped table can fall into when a project is deleted: gone by " +
      "cascade, gone because a function deletes it by name, kept and detached, and kept on " +
      "purpose. The last group is named — the three log tables — and so is the third.",
    caption:
      "Three tables outlive a deleted project, and all three are facts about the account " +
      "rather than the project. That is a decision, and it is as hard to lose as the cascade.",
    shows:
      "The four groups, with the SMALL ones named rather than counted so the figure cannot " +
      "quietly disagree with the page's own rendered numbers. **The original brief is " +
      "superseded**: it asked for §4 D117's ten-tables-reached-by-neither, and WP 6.2 closed " +
      "that with a foreign key each — PROJECT_DELETION now reports three, and they are the " +
      "log tables, kept deliberately. Draw the decision, not the old defect (F7).",
  },
  {
    id: "two-ingest-paths",
    page: "csv-vs-connector",
    file: "two-ingest-paths.svg",
    title: "Where the routes diverge",
    alt:
      "The CSV route and the connector route side by side from source to your data. They " +
      "differ at every step: the file is kept and the sync has nothing to keep, the file is " +
      "diffed value by value and the sync only asks whether an id is already there, and the " +
      "connector's path forks — one branch to a person, one branch to nobody.",
    caption:
      "Both end in your data, and almost nothing between is shared. The branch with nobody on " +
      "it is the one to know about.",
    shows:
      "The two paths at the same scale, diverging step by step, with the auto-apply branch " +
      "drawn as a FORK rather than a footnote — a person on one side and nobody on the other. " +
      "§4 D116. Each fact belongs to the path it came from: the connector's diff is an " +
      "id-presence test, so `rows_unchanged` is always 0, and that is worth stating on the " +
      "drawing rather than in prose beside it.",
  },
  {
    id: "capability-layers", page: "roles-and-capabilities", file: "capability-layers.svg",
    title: "Different roles, different questions",
    alt: "Illustration: Account and organization: Application access and organization context These do not name one project role.. Project role: Viewer · analyst · editor · owner Check effective rights for this project.. Request authorization: Browser RPC or API gateway → server UI visibility alone is not enforcement.. Known boundary gap: Browser simulation dispatch needs review Do not infer complete server enforcement.",
    caption: "Illustration. The API key gateway and browser simulation path have different checks.",
    shows: "Illustration: Account and organization: Application access and organization context These do not name one project role.. Project role: Viewer · analyst · editor · owner Check effective rights for this project.. Request authorization: Browser RPC or API gateway → server UI visibility alone is not enforcement.. Known boundary gap: Browser simulation dispatch needs review Do not infer complete server enforcement.",
  },
  {
    id: "validation-binding",
    page: "model-validation",
    file: "validation-binding.svg",
    title: "Which run uses which policies",
    alt:
      "Two columns, your project and your model. When you save the model, both hold data 1 and policies 1. Later you change a policy: the project now holds policies 2, the model still policies 1. An exploratory run uses policies 2 and is marked unvalidated, a run of the model uses policies 1 and is marked validated.",
    caption:
      "The model keeps its own copy. That is why a later change does not touch it.",
    shows:
      "The copy a Validated Model keeps of data and policies, and the two kinds of run that follow from it: a run of the model takes the model's own policy version, an exploratory run the live one (labModel.ts, SimulationLab.tsx).",
  },
  {
    id: "proposal-lifecycle",
    page: "plans-and-proposals",
    file: "proposal-lifecycle.svg",
    title: "Six states, one clock",
    alt:
      "The six proposal states with an arrow per transition, each labelled with who causes " +
      "it: the agent files a draft, you approve, apply or reject, and a dashed path guarded " +
      "by a fourteen-day timer leads to expired from both proposed and approved.",
    caption:
      "Four of the six you choose and one the agent chooses. The sixth is what happens when " +
      "nothing is decided, and that is deliberate.",
    shows:
      "The six statuses from INTELLIGENCE.proposal, an arrow per transition LABELLED WITH WHO " +
      "causes it, and the expiry drawn as a TIMER on the edge rather than as another box you " +
      "could walk into — because the point is that nobody decides it. Rejected stays on the " +
      "diagram, faded, for the same reason it stays in the thread.",
  },
  {
    id: "first-comparison", page: "your-first-project", file: "first-comparison.svg",
    title: "The customer goes short two weeks after the cut begins",
    alt: "Bar chart of the control units delivered per week in run weeks 14 to 23 of the second run. The supplier S-BOARD delivers 20 percent in weeks 16 to 19. Deliveries stay at 100 until week 17, fall to 30 in weeks 18, 19 and 20, and are back at 100 from week 21.",
    caption: "Second run of the tutorial, weeks 14 to 23. In the first and the third run every bar is 100.",
    shows: "Ten bars, one per run week from 14 to 23: 100, 100, 100, 100, 30, 30, 30, 100, 100, 100. A shaded band marks weeks 16 to 19, when the supplier delivers 20 percent. The missing part of the three short bars is a dashed outline. The values come from the engine, weekly fill rate times 100 units.",
  },
  {
    id: "controlled-comparison",
    page: "experiments-and-comparison",
    file: "controlled-comparison.svg",
    title: "One change per comparison",
    alt:
      "Three boxes below each other. Run 1, no disruption: fill rate 100%, lost sales €0. Run 2, board disruption: 96.0% and €12,600. Run 3, the same with 28 days of safety stock: 100% and €0. One change lies between run 1 and 2 and one between run 2 and 3, but two between run 1 and 3.",
    caption:
      "The three runs of the tutorial. Compare neighbours, and each difference has one cause.",
    shows:
      "The three runs of the tutorial with their reproduced results and the one thing that differs between neighbours. The dashed line joins the pair that should not be compared, because two things differ.",
  },
  {
    id: "upload-review", page: "uploading-data", file: "upload-review.svg",
    title: "What a second upload does to your data",
    alt: "Three small tables of suppliers and their weekly capacity. In the project: S-BOARD 150, S-CASE 300. Your file: S-BOARD 120, S-SPARE 90. After Promote: S-BOARD 120, S-CASE 300, S-SPARE 90.",
    caption: "Rows with a known code are changed, new codes are added, and rows that the file leaves out stay as they are.",
    shows: "Three tables side by side with the same three lines: before, the file, after. The file holds a changed S-BOARD and a new S-SPARE and does not mention S-CASE; the last table has all three. Bold marks what came from the file.",
  },
  {
    id: "system-components", page: "how-suresuite-is-designed", file: "system-components.svg",
    title: "Execution and control boundaries",
    alt: "Illustration: React interface: Project Manager · Policies · Simulation Lab Browser controls guide the workflow.. Supabase control plane: Edge requests · RPCs · stored versions Authorization must hold at each boundary.. Worker or local execution: Frozen data + policies + scenario Shared mapping into scsim. scsim → result records: Weekly simulation and replication KPIs Version bindings and notes support review.",
    caption: "Illustration. The local verifier exercises the mapping and engine, not hosted authorization.",
    shows: "Illustration: React interface: Project Manager · Policies · Simulation Lab Browser controls guide the workflow.. Supabase control plane: Edge requests · RPCs · stored versions Authorization must hold at each boundary.. Worker or local execution: Frozen data + policies + scenario Shared mapping into scsim. scsim → result records: Weekly simulation and replication KPIs Version bindings and notes support review.",
  },
  {
    id: "api-request", page: "getting-an-api-key", file: "api-request.svg",
    title: "Start with a scoped read",
    alt: "Illustration: Client · Bearer API key: GET /projects with read:data Use the deployment gateway base URL.. Gateway: Key → scope → tenancy → limits An organization key may be project-limited.. Response: data array + next_cursor An empty page can be a valid result.. Then submit work: write:runs submits; read:runs retrieves 202 acceptance is not completion.",
    caption: "Illustration. Source-checked request flow; no live authenticated call was made.",
    shows: "Illustration: Client · Bearer API key: GET /projects with read:data Use the deployment gateway base URL.. Gateway: Key → scope → tenancy → limits An organization key may be project-limited.. Response: data array + next_cursor An empty page can be a valid result.. Then submit work: write:runs submits; read:runs retrieves 202 acceptance is not completion.",
  },
  {
    id: "project-access-review", page: "project-access", file: "project-access-review.svg",
    title: "Resolve access for a particular task",
    alt: "Illustration: Select the project: Check effective role on your profile Roles can differ across projects.. Name the task: Edit inputs, edit policies, run or export Project settings are a separate action.. Inspect the boundary: Unavailable control or backend denial? Record the exact error for the owner.",
    caption: "Illustration. The role display guides diagnosis; it does not prove server enforcement.",
    shows: "Illustration: Select the project: Check effective role on your profile Roles can differ across projects.. Name the task: Edit inputs, edit policies, run or export Project settings are a separate action.. Inspect the boundary: Unavailable control or backend denial? Record the exact error for the owner.",
  },
  {
    id: "trust-boundaries", page: "known-limits", file: "trust-boundaries.svg",
    title: "Three checks before a recommendation",
    alt: "Illustration: Coverage: Do the inputs represent the dependency? Missing edges are not proof of independence.. Mechanism: Does the engine simulate the response? A stored control can still be unsupported.. Evidence: Was the run completed and comparable? Precision does not establish validity.",
    caption: "Illustration. If a missing assumption can reverse the decision, test or investigate it.",
    shows: "Illustration: Coverage: Do the inputs represent the dependency? Missing edges are not proof of independence.. Mechanism: Does the engine simulate the response? A stored control can still be unsupported.. Evidence: Was the run completed and comparable? Precision does not establish validity.",
  }
];

/** Slots for one page, in manifest order. */
export const slotsFor = (page: string) => FIGURE_SLOTS.filter((s) => s.page === page);
