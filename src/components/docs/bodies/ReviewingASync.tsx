// Connectors, page 2: what the connector to orbit-mrp would do, for whoever has to
// decide about it.
//
// Nobody can run a sync, so nothing here was seen on screen. Read in the code:
//   what is fetched, counted and written ... supabase/functions/erp-sync-orbit-mrp/index.ts,
//     mrp_apply_staged_products
//   what the card shows .................... src/components/erp/ErpConnectionsPanel.tsx
// Tried in a local database: the check that a sync makes first (has_project_access without
// a user) answers no, and the function then closes the connection.
// Not deployed: scripts/data-contract/coverage.yaml, functions_not_deployed.

import { Bullets, Callout, Defs, DocLink, DocPageTitle, P, RelatedCards, Section, Steps } from "@/components/docs/prose";
import { ForTechnicalReaders } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function ReviewingASync() {
  return (
    <>
      <DocPageTitle slug="reviewing-a-sync" />

      <Section id="the-shape" title="Why no sync can run">
        <P>
          A sync is one transfer of data from another system. A connector to one system, orbit-mrp, has been written, but
          three things are missing:
        </P>
        <Bullets
          items={[
            "The part of the connector that runs on the server is not published.",
            "The address of an orbit-mrp system is not set.",
            "The server wants to know who is signed in, and the application does not tell it yet. So no connection could be saved.",
          ]}
        />
        <P>
          Do you want to check a <em>file</em> before it changes your data? That works today:{" "}
          <DocLink to="uploading-data#review">Read the review</DocLink>.
        </P>
      </Section>

      <Section id="the-run" title="What a sync would do">
        <Steps
          steps={[
            {
              title: "Connect",
              body: "You sign in to orbit-mrp with your own account there and choose a company. The connection belongs to one project.",
            },
            {
              title: "Fetch",
              body: (
                <>
                  <strong>Sync now</strong> reads the list of products and puts it aside. The project does not change.
                </>
              ),
            },
            {
              title: "Look",
              body: "The card shows how many products are new, changed and removed, and which of their fields were empty.",
            },
            {
              title: "Write",
              body: (
                <>
                  <strong>Apply sync to this project</strong> writes the products into the project.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="the-diff" title="What you would see before you apply">
        <P>Only the numbers. The rows themselves are not shown, and the words mean less than on the review of a file:</P>
        <Defs
          items={[
            { term: "New", def: "No product with this orbit-mrp number is in the project." },
            {
              term: "Changed",
              def: "The product is already in the project. No value is compared, so this counts every known product, also when nothing is different.",
            },
            { term: "Removed upstream", def: "The product is no longer in orbit-mrp. It stays in your project." },
          ]}
        />
      </Section>

      <Section id="what-it-writes" title="What it would write">
        <P>
          The code and the name of each product, and nothing else. The code is the article number (SKU). If orbit-mrp has none,
          its internal number is used. Two products with the same article number become one.
        </P>
        <P>
          Costs, smallest orders and lead times are fetched and put aside, but not written. Bills of materials are not fetched
          at all. This matters: a product without a bill of materials{" "}
          <DocLink to="verify-your-inputs#unsourced-bom">stops every run</DocLink>. After a sync of a whole product list, no
          simulation could start until each product has one.
        </P>
      </Section>

      <Section id="to-settle" title="What to settle before it is switched on">
        <Defs
          items={[
            {
              term: "The first sync closes the connection",
              def: "The server first checks whether the person who connected the project may still use it. It makes this check without naming a person, so the answer is no.",
            },
            {
              term: "Who may apply",
              def: "The card is shown only to people with the right Edit Input Data. The database itself does not check the role; for a file it does.",
            },
            {
              term: "Expiry",
              def: "The stored access to orbit-mrp is not renewed. When it runs out, the connection is closed, and the same company cannot be connected to this project a second time.",
            },
            {
              term: "Record",
              def: "Who created, changed or removed a connection is not written to the audit log.",
            },
            {
              term: "Syncs without a person",
              def: "The database has fields for a schedule and for applying small changes by itself. No screen sets them, and neither works yet: the times in the schedule are ignored, and every product counts as a change, so no change is ever small.",
            },
          ]}
        />
        <Callout tone="note" title="Read from the program, not seen in use">
          <p>
            Nobody can run a sync, so this page describes what the program would do. Test it with made-up data before it
            touches a real project.
          </p>
        </Callout>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["csv-vs-connector", "uploading-data"]} />
      </Section>

      <ForTechnicalReaders table={refTable("project_erp_links")} />
    </>
  );
}
