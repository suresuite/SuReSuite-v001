// §6.3 section 11 — one material or finished good, week by week: the Inventory explorer.
//
// WHERE THE NUMBERS COME FROM. The first table is the inspection run of the example
// project with 0 and with 28 days of safety stock (seed 42, 65 weeks, results from week 8).
// The second is the disruption run of the tutorial, the same item values week by week.
// Both were reproduced with the engine; the screen shows the same.
//
// WHICH lines a run records, and what the charts call them, is generated from the engine and
// the explorer (`ITEM_SERIES`). `itemText.ts` explains them and is tested against that list.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  DocTable,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ITEM_SERIES } from "@/components/docs/generated/policy.generated";
import { ITEM_LINE_GROUPS, ITEM_LINE_TEXT } from "@/components/docs/itemText";

const labelOf = new Map(ITEM_SERIES.map((s) => [s.key, s.label]));

export default function PerItemTimeSeries() {
  return (
    <>
      <DocPageTitle slug="per-item-time-series" />

      <InShort
        items={[
          <>
            The results screen adds up the whole chain. The <strong>Inventory explorer</strong> shows every material
            and every finished good on its own, the riskiest first.
          </>,
          <>
            It needs an inspection run: one repeat, without a disruption, started in <strong>Policies</strong>. For the
            weeks of a disruption there is <a href="#with-a-disruption" className="docs-link">another way</a>.
          </>,
          <>
            Look at <strong>Min cover (wk)</strong> first. It says for how many weeks production can go on when a
            material stops arriving.
          </>,
        ]}
      />

      <Section id="the-explorer" title="Open it">
        <Steps
          steps={[
            {
              title: "Check the data",
              where: "Policies › 4 Run & validate › 1 Verification",
              body: (
                <>
                  Choose <strong>Run checks</strong>. Without it the run does not start.
                </>
              ),
            },
            {
              title: "Start an inspection run",
              where: "2 Run simulation › Single run",
              body: (
                <>
                  Enter the seed and the weeks of your model, in the tutorial 1 and 65. Switch on{" "}
                  <strong>Inspection mode</strong> and choose <strong>Run single</strong>.
                </>
              ),
              check: (
                <>
                  in the tutorial “fill 100.0% ±0.0 · €312,000 · 1 replication”, and below it{" "}
                  <strong>Inventory explorer (inspection run)</strong>.
                </>
              ),
            },
            {
              title: "Choose what you want to see",
              body: (
                <>
                  Switch between <strong>Materials</strong> and <strong>Finished goods</strong>. Click the rows that
                  interest you. Each gets its own chart, up to twelve at once.
                </>
              ),
            },
            {
              title: "Take it along",
              body: (
                <>
                  <strong>Download Excel</strong> gives you both tables, one sheet for each chosen row, and every value
                  week by week. You need the right to export in this project.
                </>
              ),
            },
          ]}
        />
        <P>
          Later you find the same view in the <AppLink to="/simulation-lab">Simulation Lab</AppLink>: select{" "}
          <strong>Policy validation (auto)</strong>, open <strong>4 Results</strong> and scroll to the end.
        </P>
      </Section>

      <Section id="the-tables" title="Read the table">
        <P>
          This is the tutorial, first without safety stock and then with 28 days. Production uses 100 boards and 200
          housings a week.
        </P>
        <DocTable
          head={["Material", "Min on hand", "Min cover (wk)"]}
          rows={[
            ["Control board", "100", "1"],
            ["Housing", "200", "1"],
            ["Control board, 28 days", "500", "5"],
            ["Housing, 28 days", "1,000", "5"],
          ]}
        />
        <P>
          Without safety stock, some weeks end with boards for only one more week. The disruption of the tutorial takes
          four weeks, so the boards run short. With 28 days, even the worst week leaves boards for five weeks, and the
          same disruption costs no order.
        </P>
        <Defs
          items={[
            {
              term: "Avg on hand, Min on hand",
              def: "The average and the lowest stock at the end of a week.",
            },
            {
              term: "Weeks at zero, First stockout",
              def: (
                <>
                  How many weeks ended without any stock, and the first of them. A 0 here does not mean that there was
                  always enough: the stock is counted after the week's arrivals (
                  <DocLink to="per-item-time-series#with-a-disruption">example</DocLink>).
                </>
              ),
            },
            {
              term: "Avg in transit",
              def: "What suppliers had shipped and what had not arrived yet. With a lead time of one week it is always 0.",
            },
            {
              term: "Avg use / wk (derived)",
              def: "What production took from stock. It is calculated from the units started and the bill of materials.",
            },
            { term: "Min cover (wk)", def: "The lowest stock divided by the average use." },
            { term: "Ordered", def: "Everything ordered in the weeks that count." },
            {
              term: "Finished goods",
              def: (
                <>
                  Stock, stock target and cover appear for products that are made to stock. A product made to order shows
                  “not stocked (make-to-order)”. <strong>Fill rate</strong> here also counts orders that were delivered
                  late, so it can be higher than the fill rate in the results.
                </>
              ),
            },
          ]}
        />
        <P>
          The riskiest row is on top: for materials the one with the most weeks at zero, then the lowest cover; for
          finished goods the one that is missing the most units.
        </P>
      </Section>

      <Section id="why" title="Why week by week">
        <P>
          An average hides the bad weeks. The disruption in the tutorial ends with a fill rate of 96%. That is not a
          chain that is always a little short. It is a chain that delivers everything in 49 weeks and only 30 of 100
          units in three.
        </P>
        <DocFigure id="series-vs-mean" />
      </Section>

      <Section id="reading-one" title="Find the cause in the charts">
        <Defs
          items={[
            {
              term: "The stock falls, and nothing is ordered",
              def: (
                <>
                  The policy waits too long. Raise the safety stock or choose another type:{" "}
                  <DocLink to="supplier-stage#inventory">Inventory</DocLink>.
                </>
              ),
            },
            {
              term: "Something is ordered, but the stock does not rise",
              def: "The supplier cannot ship that much. An order that waits at the supplier is in none of the lines, not even in In transit.",
            },
            {
              term: "One material piles up while another is at its lowest",
              def: "The plant is waiting for the other one. More of the first does not help.",
            },
            {
              term: "Production is lower than Planned production",
              def: "A material was missing.",
            },
            {
              term: "Planned production is lower than Demand",
              def: (
                <>
                  The plant has too little capacity, or finished stock covers the rest:{" "}
                  <DocLink to="plant-stage#how-much-is-built">How much is built</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="with-a-disruption" title="With a disruption">
        <P>
          For the whole chain, <DocLink to="reading-your-results#the-panels">Weekly traces by replication</DocLink> always
          shows the weeks of a disruption. For a single material there are two ways:
        </P>
        <Bullets
          items={[
            <>
              <strong>With Python.</strong> The notebook <strong>04 · Component inventory</strong> follows materials with
              and without a failing supplier. In its cell <strong>Settings</strong> you name the suppliers (
              <Term>SUPPLIERS_OUT</Term>), the materials (<Term>MATERIALS</Term>), and when, how long and how hard the
              suppliers fail. You find it under <AppLink to="/developer">Developer API</AppLink>, tab{" "}
              <strong>Notebook</strong>: <DocLink to="python-library#notebooks">how to start it</DocLink>. For a program of
              your own, copy <DocLink to="python-library#weekly-stock">this example</DocLink>.
            </>,
            <>
              <strong>In the Simulation Lab,</strong> but only while the{" "}
              <DocLink to="control-tower#read-the-decisions">coordinating agents</DocLink> are on: choose{" "}
              <strong>Run one replication with the full trace</strong>. The agents plan differently, so these are not the
              weeks of your ordinary scenario.
            </>,
          ]}
        />
        <P>
          This is what happens in the tutorial, where the board supplier can ship only 30 instead of 150 a week from week
          16 to 19:
        </P>
        <DocTable
          head={["Week", "Boards", "Housings", "Built"]}
          rows={[
            ["16", "100", "200", "100"],
            ["17", "30", "300", "100"],
            ["18", "30", "540", "30"],
            ["19", "30", "480", "30"],
            ["20", "150", "420", "30"],
            ["21", "110", "220", "100"],
          ]}
          caption="Stock at the end of the week, and control units built"
        />
        <Bullets
          items={[
            <>
              The customer notices nothing for two weeks, because the stock of boards is used up first.
            </>,
            <>
              In weeks 18 to 20 the plant builds only as many units as boards arrive. The housings pile up.
            </>,
            <>
              The boards never show 0, although they are what is missing. Each week the 30 that arrive are still there at
              the end of the week, and are used up in the next.
            </>,
          ]}
        />
      </Section>

      <Section id="the-measures" title="Every line explained">
        <P>
          All values are quantities in the unit of your files, one per week. Stocks, goods in transit and open orders are
          counted at the end of the week, so never add them up over several weeks. The workbook holds all of these
          lines, the charts most of them.
        </P>
        {ITEM_LINE_GROUPS.map((g) => (
          <div key={g.title} className="space-y-2">
            <h3 className="text-[14px] font-semibold text-foreground">{g.title}</h3>
            <Defs items={g.keys.map((k) => ({ term: labelOf.get(k) ?? k, def: ITEM_LINE_TEXT[k] }))} />
          </div>
        ))}
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <Callout tone="note" title="An inspection run becomes the last result of your model">
          <p>
            Afterwards <strong>Policy validation (auto)</strong> is missing as a baseline in{" "}
            <strong>5 Compare</strong>. How to get a baseline back:{" "}
            <DocLink to="experiments-and-comparison#the-four-conditions">Experiments and comparison</DocLink>.
          </p>
        </Callout>
        <QA
          items={[
            {
              q: <>“this run has none. Every material's and finished good's stock week by week comes from an inspection run …”</>,
              a: "The run you are looking at was not an inspection run. The values cannot be added afterwards. Start an inspection run as described above.",
            },
            {
              q: "The averages in Policies and in the Simulation Lab are not the same",
              a: (
                <>
                  Both leave out the first weeks, but not the same number: Policies uses the{" "}
                  <DocLink to="seeds-replications-confidence#warmup">warm-up</DocLink> of your model, the Lab the one that
                  this run found by itself. In the tutorial these are 8 weeks and 0 weeks. The run is the same. As long as
                  you have no model, both use the one the run found.
                </>
              ),
            },
            {
              q: "A sub-assembly is missing",
              a: "It has no stock of its own in the simulation. Its materials are in the list.",
            },
            {
              q: "The view is empty, although it was filled some months ago",
              a: (
                <>
                  Weekly values are kept for 90 days. The averages stay. To keep the weeks as well, choose{" "}
                  <strong>Keep series</strong> above the results in the Simulation Lab in time, or download the workbook.
                </>
              ),
            },
            {
              q: <>“per-item series failed to persist …”</>,
              a: (
                <>
                  The weekly values could not be stored, so the run counts as failed. Start it again. If the message comes
                  back, tell the <DocLink to="glossary#operator">operator</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["supplier-stage", "disruptions"]} />
      </Section>
    </>
  );
}
