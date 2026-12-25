// Policies: the Supplier stage. The columns come from the grid itself (`stageRef.tsx`), the
// sentences from `stageText.tsx`; this file holds what is true of the stage as a whole.

import {
  DocPageTitle, Section, P, Callout, DocTable, QA, DocLink, AppLink, RelatedCards, Term,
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
          Start with four columns. They move results the most: <strong>Capacity</strong>,{" "}
          <strong>Lead time</strong>, <strong>Policy type</strong> and <strong>Safety stock</strong>.{" "}
          <DocLink to="how-policies-work#which-settings-matter">Which settings matter</DocLink> shows what
          each one did in the example.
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
            ignores the other. The grid shows both as if both counted. Only the run&apos;s Engine mapping
            report tells you:{" "}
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
              screen. Leave all of this alone if deliveries always take the same time.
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
