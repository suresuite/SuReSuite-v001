// Section 8 — the Product-Level screen.
//
// Read from the screen: the tutorial project (labels, the five line numbers, the card, the
// tables), and a test project with a purchased material that no recipe uses. The dialog was
// tried with the validated policies in force and with changed ones; it proposes run week 6
// both times, because it reads the warm-up of the row "Policy validation (auto)" and not the
// model's. Code: src/pages/ProductLevelNetwork.tsx, components/network/NetworkDisruptionDialog.tsx,
// supabase/functions/_shared/laneVolumes.ts (how a line's number is worked out).

import {
  AppLink,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function ProductLevelNetwork() {
  return (
    <>
      <DocPageTitle slug="product-level-network" />

      <Section id="what-you-see" title="What the drawing shows">
        <P>
          Open <AppLink to="/network/product-level">Product-Level</AppLink> in the menu and choose your project at the top
          right. Read the drawing from left to right: suppliers, materials, products, customers.
        </P>
        <DocFigure id="product-network" />
        <P>
          A thicker line carries more. The application works these amounts out from your customers&apos; demand and your{" "}
          <DocLink to="glossary#bom">bill of materials</DocLink>: 100 control units a week need 100 boards and 200 housings.
          If a material has two suppliers,{" "}
          <DocLink to="supply-chain-data#two-suppliers">they share its amount</DocLink>.
        </P>
        <P>The colours stand for the four roles. They say nothing about risk.</P>
      </Section>

      <Section id="worked-example" title="Look at one supplier">
        <Steps
          steps={[
            {
              title: "Click S-BOARD",
              body: (
                <P>
                  The drawing cuts long codes off. The card <strong>Node details</strong> on the right shows the full code.
                </P>
              ),
              check: (
                <>
                  <strong>Supplier</strong>, one outgoing connection, and an outgoing flow of 100: the boards per week.
                </>
              ),
            },
            {
              title: "See what depends on it",
              body: (
                <P>
                  Click <strong>Focus supply path</strong> on the same card.
                </P>
              ),
              check: (
                <>
                  only S-BOARD, M-BOARD, P-CONTROL and C-ASSEMBLY. These are the places a failure of S-BOARD can reach.{" "}
                  <strong>Show all</strong> brings the rest back.
                </>
              ),
            },
            {
              title: "In a large network, search",
              body: (
                <P>
                  Click the magnifying glass <strong>Search</strong> and type part of a code. The list shows up to eight
                  matches.
                </P>
              ),
            },
          ]}
        />
        <Callout tone="warning" title="Do not read the flow of a product as an amount">
          <p>
            For P-CONTROL the card shows an incoming flow of 300. That is 100 boards and 200 housings added together, and
            nobody can use a sum of different parts. Read the numbers on the lines instead.
          </p>
        </Callout>
      </Section>

      <Section id="questions" title="Questions it answers">
        <Defs
          items={[
            {
              term: "Which products need this material?",
              def: (
                <>
                  Click the material, then <strong>Focus supply path</strong>.
                </>
              ),
            },
            {
              term: "How many materials have only one supplier?",
              def: (
                <>
                  Look at <strong>Single-source %</strong> beside the drawing. The example shows 100%: both materials come
                  from one supplier each.
                </>
              ),
            },
            {
              term: "Who delivers the most?",
              def: (
                <>
                  Click the chart icon <strong>Analytics</strong>. The card <strong>Purchasing Volume per Supplier</strong>{" "}
                  shows S-CASE with 200 and S-BOARD with 100. These are pieces per week, not money.
                </>
              ),
            },
            {
              term: "Which supplier or material is most connected?",
              def: (
                <>
                  See the two tables <strong>Network Science Metrics</strong> under <strong>Analytics</strong>.{" "}
                  <DocLink to="network-science-metrics">Network science metrics</DocLink> explains the columns.
                </>
              ),
            },
            {
              term: "Where are they?",
              def: (
                <>
                  Click the map icon <strong>Map view</strong>. It needs the places from the{" "}
                  <DocLink to="node-list#see-the-map">node list</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="disrupt" title="Start a disruption from the drawing">
        <Steps
          steps={[
            {
              title: "Click the supplier",
              body: (
                <P>
                  An orange button with a warning sign appears at the top, <strong>Add disruption event</strong>. Click it.
                </P>
              ),
            },
            {
              title: "Say what happens",
              body: (
                <P>
                  Choose <strong>Lead-time delay</strong> or <strong>Capacity reduction</strong>, then the start week and
                  the duration. <DocLink to="disruptions">Disruptions</DocLink> explains both kinds.
                </P>
              ),
            },
            {
              title: "Set the start week yourself",
              body: (
                <P>
                  The form does not look at your model&apos;s <DocLink to="glossary#warm-up">warm-up</DocLink>. In the
                  example it proposes week 6, although the first 8 weeks do not count. Type 16, as in the tutorial.
                </P>
              ),
            },
            {
              title: "Save it",
              body: (
                <P>
                  Give the scenario a name and click <strong>Create scenario with event</strong>, or add the event to an
                  existing scenario.
                </P>
              ),
              check: (
                <>
                  a message with the button <strong>Open in Simulation Lab</strong>. You run the scenario there.
                </>
              ),
            },
          ]}
        />
        <Callout tone="note" title="Check the settings before you run it">
          <p>
            The new scenario takes the number of repeats and the warm-up from your Validated Model, but only while your
            data and policies are the ones you validated. If you have changed them since, it starts with 10 repeats and an
            automatic warm-up. <DocLink to="scenarios#what-goes-wrong">How to correct that</DocLink>
          </p>
        </Callout>
        <P>
          Only a supplier or the plant can fail. For any other node the form says: “M-BOARD cannot be disrupted. Disruption
          events can only be created for the plant or for a supplier.” To stop a material, stop its supplier.
        </P>
      </Section>

      <Section id="missing" title="What goes wrong">
        <QA
          items={[
            {
              q: "A supplier, material or product is not there",
              a: (
                <>
                  The page draws only what has a line, and says so: “Loaded N records for project (M unconnected nodes
                  hidden)”. A row in the suppliers or materials file makes no line. A line needs a row in the{" "}
                  <DocLink to="inbound-logistics">inbound file</DocLink>, the bill of materials or the{" "}
                  <DocLink to="outbound-logistics">outbound file</DocLink>. Check the spelling of the code in all of them.
                </>
              ),
            },
            {
              q: "“1 purchased material(s) reach no finished product through the bill of materials …”",
              a: (
                <>
                  Somebody delivers a material that no product uses. The message names it. Add it to the bill of materials,
                  or <DocLink to="correcting-data#delete-a-dataset">remove it</DocLink> from the inbound data. It can also mean
                  that the product has no row in the outbound file.
                </>
              ),
            },
            {
              q: "“No data found for project”",
              a: (
                <>
                  The project has no lines yet. <DocLink to="uploading-data">Upload</DocLink> the bill of materials, the
                  inbound and the outbound file.
                </>
              ),
            },
            {
              q: "My sub-assemblies are not there",
              a: (
                <>
                  This page joins each purchased material directly to the finished product. The{" "}
                  <DocLink to="process-level-network">Process-Level Network</DocLink> shows the steps in between.
                </>
              ),
            },
            {
              q: "“Country risk is not shown. …”",
              a: (
                <>
                  The list of country risks is empty in this installation, so the map shows no risk colours. Everything
                  else on the page is complete.
                </>
              ),
            },
            {
              q: "“Not prepared for this project yet. …”",
              a: (
                <>
                  This is the card <strong>Nexus node prediction</strong>. Its results are calculated outside the
                  application, and you cannot start that yourself. See{" "}
                  <DocLink to="stress-tests#what-a-sweep-would-be">the Nexus stress test</DocLink>.
                </>
              ),
            },
            {
              q: "There is no drawing on my phone",
              a: <>A phone shows only the figures. Open the page on a computer for the drawing and the map.</>,
            },
            {
              q: "My network is too large to read",
              a: (
                <>
                  Above 1,000 nodes or 3,000 lines the page adds the tab <strong>Summary</strong>, a list with the most
                  connected nodes first. Choose one to see only its surroundings.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="simulation" title="What a simulation takes from it">
        <P>
          Nothing. A run reads the same files as this page, but not the page itself. It does not matter how you arrange the
          drawing or how central a node is. Use the drawing as a check: a line that is missing here has no row in your files,
          and then the run lacks it too.
        </P>
        <P>
          One number can differ. If a material has two suppliers, their lines show a part of the demand each. In a run{" "}
          <DocLink to="inbound-logistics#what-reads-it">the cheapest supplier gets all the orders</DocLink>, unless you have{" "}
          <DocLink to="supplier-stage#split">split them</DocLink>.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["process-level-network", "disruptions"]} />
      </Section>
    </>
  );
}
