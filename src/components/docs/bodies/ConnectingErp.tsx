// Connectors, page 1: how data gets from an ERP system into SuReSuite today.
//
// The connector to orbit-mrp cannot be used (the reasons are on the next page), so this
// page answers the question a reader brings with them: which list goes into which file.
// connectorPages.test.ts fails on the day the connector is published, so that these
// pages are rewritten and do not go on saying "not yet".
//
// Checked on screen: the card "Connect a data source" below View data, and its message.
// Checked in the code: ErpConnectionsPanel.tsx; the 23 addresses of the API, of which
// none uploads data; the check for a product without a bill of materials.

import {
  AppLink, Defs, DocLink, DocPageTitle, P, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";

export default function ConnectingErp() {
  return (
    <>
      <DocPageTitle slug="connecting-erp" />

      <Section id="what-a-link-is" title="Bring your ERP data in today">
        <P>
          An ERP or MRP system is the software in which your company books purchases, stock, production and sales. SuReSuite
          has no connection to one yet, so the way in is a file for each list.
        </P>
        <Steps
          steps={[
            {
              title: "Export the lists",
              where: "your ERP system",
              body: (
                <>
                  Export the lists <a href="#which-list" className="docs-link">below</a> for one plant. Begin with the first
                  three. They describe the chain, and a run needs them.
                </>
              ),
            },
            {
              title: "Use our column names",
              where: "spreadsheet",
              body: (
                <>
                  Open the template of the file and copy its first line. Rename your columns to match. Extra columns can stay:
                  they are kept with the file and not used.
                </>
              ),
            },
            {
              title: "Save as CSV and upload",
              where: "Project Manager › Upload",
              body: (
                <>
                  Send one file after the other. <DocLink to="uploading-data">Uploading data</DocLink> shows every click.
                </>
              ),
              check: "a review with the number of new, changed and unchanged rows, before anything is stored.",
            },
          ]}
        />
      </Section>

      <Section id="which-list" title="Which list goes into which file">
        <Defs
          items={[
            {
              term: "Bills of materials",
              def: (
                <>
                  <DocLink to="bom-single-level">BOM</DocLink>: which material goes into which product, and how many pieces.
                </>
              ),
            },
            {
              term: "Purchase prices and delivery times",
              def: (
                <>
                  <DocLink to="inbound-logistics">Inbound</DocLink>: who delivers which material, how much you buy, how long a
                  delivery takes, and the price.
                </>
              ),
            },
            {
              term: "Sales",
              def: (
                <>
                  <DocLink to="outbound-logistics">Outbound</DocLink>: which customer buys which product, how much, how long
                  the delivery takes, and the price.
                </>
              ),
            },
            {
              term: "Finished products",
              def: (
                <>
                  <DocLink to="products">Products</DocLink>: the price, how many the plant can make in a week, and how demand
                  varies.
                </>
              ),
            },
            {
              term: "Purchased materials",
              def: (
                <>
                  <DocLink to="materials">Materials</DocLink>: the cost, the stock on hand and the smallest order.
                </>
              ),
            },
            {
              term: "Suppliers",
              def: (
                <>
                  <DocLink to="suppliers">Suppliers</DocLink>: how much each one can deliver in a week.
                </>
              ),
            },
            {
              term: "Customers",
              def: (
                <>
                  <DocLink to="customers">Customers</DocLink>: who is served first when there is not enough.
                </>
              ),
            },
          ]}
        />
        <P>
          Two values matter for a simulation and may not be in your ERP system. Ask the supplier how much it can deliver in a
          week. Calculate how demand varies from the sales of past weeks: divide the standard deviation by the average (
          <DocLink to="glossary#cv">coefficient of variation</DocLink>).
        </P>
      </Section>

      <Section id="traps" title="What goes wrong with ERP exports">
        <QA
          items={[
            {
              q: "Codes have lost the zeros in front",
              a: "A spreadsheet turns 000123 into 123. Import that column as text. An item must have the same code in every file, otherwise SuReSuite sees two items.",
            },
            {
              q: "The amounts are totals of a year",
              a: (
                <>
                  Keep the total in <Term>volume</Term> and write <Term>year</Term> in <Term>time_unit</Term>. The upload turns
                  it into an amount per week.
                </>
              ),
            },
            {
              q: "Twelve thousand is written 12.000",
              a: (
                <>
                  It is read as 12, without a message. Remove the separators first:{" "}
                  <DocLink to="uploading-data#file-format">How the file must look</DocLink>.
                </>
              ),
            },
            {
              q: "The export holds several plants",
              a: (
                <>
                  Keep the rows of one plant. A project is one plant; the next plant is a{" "}
                  <DocLink to="projects">second project</DocLink>.
                </>
              ),
            },
            {
              q: "The bills of materials have several levels",
              a: (
                <>
                  Decide before the first upload whether you need the levels:{" "}
                  <DocLink to="projects#settle-first">Two answers to settle first</DocLink>.
                </>
              ),
            },
            {
              q: "“\"P-OLD\" has no products.bom — required by the engine.”",
              a: "The product list holds a product without a bill of materials, for example one you no longer make. One such product stops every run. Send only products that have a bill of materials.",
            },
          ]}
        />
      </Section>

      <Section id="keep-current" title="Keep the data current">
        <P>
          Export and upload the same files again when something has changed. Rows with the same codes are updated, and rows
          that are missing in the new file stay: see{" "}
          <DocLink to="uploading-data#uploading-twice">Uploading the same file again</DocLink>. You cannot automate this step,
          because the Developer API has no address for uploading data.
        </P>
      </Section>

      <Section id="columns" title="The card “Connect a data source”">
        <span id="database-rules" className="scroll-mt-20" />
        <P>
          You find it in <AppLink to="/project-manager">Project Manager</AppLink> below the stored rows, after you click{" "}
          <strong>View data</strong>. It is the beginning of a connector to one system, orbit-mrp. The button{" "}
          <strong>Connect orbit-mrp</strong> only answers “VITE_ORBIT_MRP_BASE_URL is not configured for this environment”.
          Nothing is wrong with your project, and you can ignore the card.
        </P>
        <P>
          If you decide about systems in your company, read what the connector would do:{" "}
          <DocLink to="reviewing-a-sync">Reviewing and applying a sync</DocLink>.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["uploading-data", "verify-your-inputs"]} />
      </Section>
    </>
  );
}
