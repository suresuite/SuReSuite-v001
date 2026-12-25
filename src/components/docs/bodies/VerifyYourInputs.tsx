// Checks and trust, page 1: the check before a run.
//
// Which finding stops a run and which only warns was reproduced with the shared
// rule on the example project, one value removed at a time. The standard values
// themselves belong to `when-a-value-is-missing`; this page owns the messages
// and what to do about them.

import {
  DocPageTitle, Section, P, Defs, DocTable, QA, Steps, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";

export default function VerifyYourInputs() {
  return (
    <>
      <DocPageTitle slug="verify-your-inputs" />

      <Section id="what-it-checks" title="Where the check is">
        <P>The application checks the same data in two places.</P>
        <DocTable
          head={["Where", "When it checks"]}
          rows={[
            [
              <>Policies › <strong>4 Run &amp; validate</strong> › <strong>1 Verification</strong></>,
              <>Only when you choose <strong>Run checks</strong>. Choose it again after every change.</>,
            ],
            [
              <>Simulation Lab › <strong>3 Run</strong> › <strong>Pre-run check</strong></>,
              "By itself, as soon as you open the stage. It also checks the disruption you planned.",
            ],
          ]}
        />
        <P>
          Policies shows one line with the numbers, for example “7 finding(s) 2 blocker(s) 2 warning(s)”, and the
          list below it. The tutorial project has one finding, a warning.
        </P>
      </Section>

      <Section id="severities" title="Red, amber and grey">
        <Defs
          items={[
            {
              term: "Red: a blocker",
              def: "The run cannot start. Fix it first.",
            },
            {
              term: "Amber: a warning",
              def: (
                <>
                  The run can start, but it puts a standard value where yours is missing, and the result may be
                  wrong because of it. Policies runs without asking. The Simulation Lab asks you to tick{" "}
                  <strong>Use engine defaults (1 warning)</strong> first.
                </>
              ),
            },
            {
              term: "Grey: a note",
              def: "Usually nothing to do. The run worked the value out from your files, or an empty cell is allowed.",
            },
          ]}
        />
      </Section>

      <Section id="clearing" title="Clear a finding">
        <Steps
          steps={[
            {
              title: "Read which cell is meant",
              body: (
                <>
                  “Cost · Supplier stage is unset for 1 row(s)” means: on the page Policies, stage Supplier, one
                  cell of the column <strong>Cost</strong> is empty.
                </>
              ),
            },
            {
              title: "Go there",
              body: (
                <>
                  Choose the link beside the finding: <strong>set on /policies ↗</strong> or{" "}
                  <strong>fix data ↗</strong>.
                </>
              ),
            },
            {
              title: "Fill it in",
              body: (
                <>
                  A fact, such as a price, belongs in your file: correct the file and upload it again. A decision,
                  such as a safety stock, belongs in the grid: type it and choose <strong>Save changes</strong>.
                </>
              ),
            },
            {
              title: "Check again",
              where: "Policies › 4 Run & validate › 1 Verification",
              body: <>Choose <strong>Run checks</strong>.</>,
              check: <>that the finding is gone and the number is lower.</>,
            },
          ]}
        />
      </Section>

      <Section id="unsourced-bom" title="What stops a run">
        <QA
          items={[
            {
              q: <>“Material "M-FRAME" has no supplier — assign one.”</>,
              a: (
                <>
                  The project knows a material, but no line of the inbound file says who delivers it. First compare the
                  spelling in both files. If the line is missing, add it and upload Inbound again. In the Simulation
                  Lab you can also pick a supplier under the finding and choose <strong>Assign</strong>. If the code is
                  wrong, or if you have corrected it and the message stays, see{" "}
                  <DocLink to="correcting-data#leftover-codes">A wrong code that will not go away</DocLink>.
                </>
              ),
            },
            {
              q: <>“"P-OLD" has no products.bom — required by the engine.”</>,
              a: (
                <>
                  The project has a product without a bill of materials. Upload its BOM lines. If you do not want the
                  product at all, see{" "}
                  <DocLink to="correcting-data#leftover-codes">A wrong code that will not go away</DocLink>.
                </>
              ),
            },
            {
              q: <>“No supplier rows for this project.”</>,
              a: (
                <>
                  The <DocLink to="inbound-logistics">inbound file</DocLink> is not in the project. Either it was
                  never uploaded, or you did not choose <strong>Promote</strong> after the upload.
                </>
              ),
            },
            {
              q: <>“Material "M-BOARD" has 2 suppliers marked primary — pick exactly one.”</>,
              a: (
                <>
                  A material with several suppliers needs one main supplier. On the Supplier stage, switch on{" "}
                  <strong>Primary</strong> at exactly one of them. The message “… has no primary supplier — select
                  one.” is cleared the same way. It appears only when <strong>Primary</strong> was switched off in every
                  row of the material; if you have never chosen, the cheapest supplier is the main one.
                </>
              ),
            },
            {
              q: <>“Customer/product "C-ASSEMBLY::P-CONTROL" has no primary sourcing firm — select one.”</>,
              a: (
                <>
                  On the Customer stage, switch on <strong>Primary</strong> in this row. No run reads it, but the
                  check asks for it.
                </>
              ),
            },
            {
              q: <>“1 customer × product row(s) …”</>,
              a: (
                <>
                  The demand of that row is not complete, for example a shape without a mean.{" "}
                  <DocLink to="customer-stage#what-goes-wrong">Customer stage</DocLink> lists these messages.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="engine-requires" title="What only warns">
        <P>
          With these the run starts, and a standard value takes the place of yours. “Plant stage” in a message means the
          stage <strong>2 Focal plant</strong>.
        </P>
        <Defs
          items={[
            {
              term: "“Cost · Supplier stage is unset”, “inbound_logistics.unit_price is unset”",
              def: "The run counts the material as 1.00 a unit. Stock value and costs are then meaningless.",
            },
            {
              term: "“Sell price · Plant stage is unset”",
              def: "The run counts the product as 1.00 a unit. Revenue and lost sales are then meaningless.",
            },
            {
              term: "“Mean / mode · Customer stage is unset”",
              def: "The application found no demand for this product: no volume in the outbound file and no mean in the products file. The run sells none of it.",
            },
            {
              term: "“Lead time · Supplier stage is unset”",
              def: "The run uses 2 weeks.",
            },
            {
              term: '“"P-CONTROL" has no Variation · Customer stage”',
              def: (
                <>
                  You can usually ignore it. If your file says 0, the run uses 0; that is so in the tutorial, where the
                  customer always orders the same amount. If your file names no shape for the demand either, the run uses{" "}
                  <Term>poisson</Term>, which needs no variation. Only with the shape <Term>triangular</Term> or{" "}
                  <Term>negbin</Term> does the run take 0.3, so that demand goes up and down by about 30%.
                </>
              ),
            },
            {
              term: "“Prod. capacity · Plant stage is not set” (a grey note, but read it)",
              def: "The run uses 850 a day, 5,950 a week. A small plant then never becomes the bottleneck.",
            },
          ]}
        />
        <P>
          <DocLink to="when-a-value-is-missing">When a value is missing</DocLink> says how each standard value is
          found. The Simulation Lab can also warn about a planned disruption;{" "}
          <DocLink to="disruptions#what-goes-wrong">Disruptions</DocLink> explains those messages.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["model-validation", "correcting-data"]} />
      </Section>
    </>
  );
}
