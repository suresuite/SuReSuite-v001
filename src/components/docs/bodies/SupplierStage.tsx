// Policies: the Supplier stage. The columns come from the grid itself (`stageRef.tsx`), the
// sentences from `stageText.tsx`; this file holds what is true of the stage as a whole.

import {
  AppLink, Bullets, Callout, DocLink, DocPageTitle, DocTable, P, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";
import { StageColumnSections, StageNames } from "@/components/docs/stageRef";

export default function SupplierStage() {
  return (
    <>
      <DocPageTitle slug="supplier-stage" />

      <Section id="the-grain" title="What you see">
        <P>
          Open <AppLink to="/policies">Policies</AppLink>. The Supplier stage opens first. Each row is one
          material from one supplier, so each row of your{" "}
          <DocLink to="inbound-logistics">inbound file</DocLink> has a row here. The example project has
          two: <Term>M-BOARD</Term> from <Term>S-BOARD</Term>, and <Term>M-CASE</Term> from{" "}
          <Term>S-CASE</Term>.
        </P>
        <P>
          The first columns only identify the row. <strong>Qty / assy</strong> is how much of the material
          one product needs, from your bill of materials. Hold the pointer over the number to see it per
          product.
        </P>
        <P>
          Start with three columns: <strong>Capacity</strong>, <strong>Safety stock</strong>, and κ in the column{" "}
          <strong>Replenishment</strong>.{" "}
          <DocLink to="how-policies-work#which-settings-matter">Which settings to look at first</DocLink> shows how much
          each one changed the result of the example.
        </P>
      </Section>

      <Section id="what-one-cell-covers" title="What one cell covers">
        <P>
          A material you buy from two suppliers has two rows, but it has only one stock. So some columns
          count for the row, and some for the whole material or the whole supplier.
        </P>
        <DocTable
          caption="How far a value reaches."
          head={["It counts for", "Columns"]}
          rows={[
            ["This row only", "Primary, Price, Lead time, LT shape and its numbers"],
            ["The material, on all its rows", "Cost, MOQ, Policy type, Replenishment, Initial stock, Safety stock, Holding"],
            ["The supplier, on all its rows", "Capacity, Reliability"],
          ]}
        />
        <Callout tone="warning" title="Give both rows of a material the same stock rule">
          <p>
            If two rows of one material disagree, for example on Safety stock, the run keeps one value and
            ignores the other. The grid shows both as if both counted. Only the run&apos;s{" "}
            <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink> tells you:{" "}
            <Term>conflicting per-supplier values for one material — kept 7, ignored 28 (from S-BOARD)</Term>.
          </p>
        </Callout>
      </Section>

      <StageColumnSections
        stage="supplier"
        intros={{
          columns: (
            <P>
              The small line under a heading gives the unit. <strong>master</strong> means the value starts
              from your item files, <strong>lane</strong> that it starts from your inbound file.
            </P>
          ),
          "varying-lead-time": (
            <P>
              <strong>LT</strong> is short for lead time. Only the numbers the chosen shape needs are on
              screen. Leave all of this alone if deliveries always take the same time. If a number is missing, the run
              says so in its <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink>.
            </P>
          ),
          inventory: (
            <P>
              The <strong>Replenishment</strong> cell holds the numbers of the rule you picked under Policy
              type, each behind its letter. A grey number is what the run works out for you.
            </P>
          ),
        }}
      />

      <Section id="split" title="Buy from two suppliers at the same time">
        <P>
          Two rows in the inbound file are not enough: a run then buys everything from one of the two. You
          can split the orders, for example 70 to 30, but no button on this page switches that on. You do
          it once, with an Excel file.
        </P>
        <P>
          The example: the housings <Term>M-CASE</Term> come from <Term>S-CASE</Term> for €5, and from a
          second supplier <Term>S-CASE-B</Term> for €5.50.
        </P>
        <Steps
          steps={[
            {
              title: "Export the settings",
              where: "Policies › 1 Supplier › Excel ▾ › Export",
              body: (
                <P>
                  Choose <strong>Save changes</strong> before that if the button is not grey.
                </P>
              ),
              check: <>a file with a name like <Term>policies-supplier-2026-12-25.xlsx</Term> in your downloads.</>,
            },
            {
              title: "Change one word in the file",
              where: "Excel",
              body: (
                <>
                  <P>
                    Delete the sheets <Term>inventory</Term> and <Term>production</Term>. In the sheet{" "}
                    <Term>sourcing</Term>, keep the headings and the line that begins with{" "}
                    <Term>default</Term>, and delete every line below it.
                  </P>
                  <P>
                    In the column <strong>Sourcing strategy</strong>, change <Term>single</Term> to{" "}
                    <Term>multi</Term>. Save the file.
                  </P>
                </>
              ),
            },
            {
              title: "Import the file",
              where: "Excel ▾ › Import",
              body: <P>Choose the file you have just saved.</P>,
              check: (
                <>
                  the message <strong>Imported: 1 default(s), 0 override(s)</strong> and a new column,{" "}
                  <strong>Share</strong>.
                </>
              ),
            },
            {
              title: "Type the shares",
              where: "Share",
              body: (
                <P>
                  0.7 in the row of S-CASE and 0.3 in the row of S-CASE-B. Together they make 1. Then choose{" "}
                  <strong>Save changes</strong>.
                </P>
              ),
              check: <>the message <strong>Saved 2 line(s)</strong>.</>,
            },
          ]}
        />
        <Callout tone="warning" title="Do not import the other lines">
          <p>
            For every line in the file, an import replaces what you typed in that row before. Some columns of
            this page are not in the file, for example Lead time, and what you typed there is lost. With only
            the line <Term>default</Term>, everything you typed stays.
          </p>
        </Callout>
        <P>In the tutorial&apos;s model, with S-CASE delivering 80% less in run weeks 16 to 19:</P>
        <DocTable
          caption="What the split does. One year, in euros."
          head={["Housings from", "Lost sales", "Cost of resilience"]}
          rows={[
            ["S-CASE only", "12,600", "12,600"],
            ["70% S-CASE, 30% S-CASE-B", "0", "1,830"],
          ]}
        />
        <P>
          The second supplier takes over while the first one fails, and that costs 210. You pay the other 1,620 in a
          normal year too: 18 orders of 600 housings fall into the year, 30% of them go to S-CASE-B, and there each
          housing costs €0.50 more. It works because
          S-CASE-B can deliver 300 housings a week and the plant needs 200. It does not help if the boards
          fail.
        </P>
        <Bullets
          items={[
            <>
              <strong>It counts for all materials.</strong> Every other material with two suppliers is now
              split as well, into equal parts, unless you type shares for it.
            </>,
            <>
              <strong>Primary still counts.</strong> The levels s and S use the lead time of the main supplier, and the
              extra price is measured against its price. So leave it switched on at S-CASE.
            </>,
            <>
              <strong>The smallest share is 0.2.</strong> With less, the run fails:{" "}
              “… share(s) below min_share_pct=20.0% …”.
            </>,
            <>
              <strong>To go back</strong>, import a file with <Term>single</Term> in the same way. Before
              that, clear the shares with ↺: a typed share goes on counting.
            </>,
            <>
              <strong>If you need the second supplier only in a failure,</strong> you do not need a split.
              Use the response{" "}
              <DocLink to="recovery-playbooks#the-levers">Backup supplier</DocLink> in the Simulation Lab.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="Rows that need you">
        <QA
          items={[
            {
              q: <>A row says <Term>needs supplier</Term></>,
              a: (
                <>
                  The bill of materials uses this material, but no inbound row delivers it. Click{" "}
                  <strong>assign supplier</strong> and pick or type one. This adds a row to your inbound
                  data. Then give it a price and a lead time through the inbound file.
                </>
              ),
            },
            {
              q: <>A row says <Term>pick primary</Term></>,
              a: (
                <>
                  The material has several suppliers and none is the main one. Switch on{" "}
                  <strong>Primary</strong> at exactly one of them.
                </>
              ),
            },
            {
              q: <>A row says <Term>not in BOM</Term></>,
              a: (
                <>
                  The project knows a material that no product uses and no supplier delivers, often an old
                  or misspelled code. The check before a run stops because of it. No screen deletes such a
                  code, but you can{" "}
                  <DocLink to="correcting-data#leftover-codes">make it harmless</DocLink>: click{" "}
                  <strong>assign supplier</strong> and choose any supplier. No product needs the material,
                  so no run orders it.
                </>
              ),
            },
            {
              q: <>A row says <Term>made in-house</Term></>,
              a: (
                <>
                  Another item is built from this one, and it has parts of its own. You buy the parts, not
                  the item, so there is nothing to set.
                </>
              ),
            },
            {
              q: <>The next step says <Term>LOCKED</Term> and <Term>1 line blocking</Term></>,
              a: (
                <>
                  One row is still open: it needs a supplier, a primary, or a lot size Q for the rule
                  (R, Q). The word is a warning. You can still open the step.
                </>
              ),
            },
            {
              q: "I changed Safety stock and nothing happened",
              a: (
                <>
                  Look at the Replenishment cell. If s or S holds a number you typed, the run uses exactly
                  that number and does not add the safety stock. Clear the cell to go back to the
                  calculated level.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["policy-types", "plant-stage"]} />
      </Section>

      <StageNames stage="supplier" />
    </>
  );
}
