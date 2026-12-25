// Section 3 — Materials.
//
// Columns and blank-cell rules come from `supabase/contract/materials.contract.yaml`,
// the rows from the example file. Every result on this page was calculated with
// the example project and the tutorial's run settings (engine 0.8.3, three
// replications), changing only the value the sentence names.

import {
  PageTitle, Section, P, Bullets, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function Materials() {
  const t = refTable("materials");

  return (
    <>
      <PageTitle lead="One row per material: what it costs, how much is in stock, and the smallest amount you can order. Only the code is required.">
        Materials
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="materials.csv" />
        <P>
          Read the first row like this: one control board costs 20. Keeping it for a year costs 20%
          of that. You can order any amount from 1 unit up, and 200 boards are in stock on the first
          day. A delivery always takes the same time.
        </P>
        <P>
          You do not have to start from an empty file. The application adds a blank row by itself for
          every material in your inbound file and in a single-level bill of materials. You only fill
          in what you know.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="what-reads-it" title="What a run does with these rows">
        <Bullets
          items={[
            <>
              <strong>The storage cost counts for the safety stock only.</strong> With a{" "}
              <DocLink to="glossary#safety-stock">safety stock</DocLink> of 28 days, the example keeps
              400 boards and 800 housings in reserve. They are worth 12,000. At 20% per year, that
              costs 2,400.
            </>,
            <>
              <strong>A minimum order fills the store.</strong> When the plant needs 200 units and{" "}
              <Term>moq</Term> says 1000, it orders 1000. With that minimum for both materials, the
              average stock in the example rises from 450 to 632 units.
            </>,
            <>
              <strong>A varying delivery time costs deliveries.</strong> With{" "}
              <Term>lognormal</Term> and a <Term>lead_time_cv</Term> of 0.5 for both materials, the
              fill rate in the example falls from 100% to 88%. A safety stock of 14 days brings it
              back to 100%.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'Row 2, column "holding_cost_pct": 20 must be at most 1'}</Term>,
              a: (
                <>
                  Write 0.2 for 20%. The editor <strong>Edit item master</strong> does not
                  check this: it accepts 20, and a run then counts 50%, the highest rate it allows.
                </>
              ),
            },
            {
              q: <Term>{'"triangular" is not one of deterministic, lognormal, gamma.'}</Term>,
              a: (
                <>
                  A material knows three shapes. The other three belong to one supplier and one
                  material: write them in the{" "}
                  <DocLink to="inbound-logistics#varying-lead-times">inbound file</DocLink>.
                </>
              ),
            },
            {
              q: <Term>{'Material "M-UNKNOWN" has no supplier — assign one.'}</Term>,
              a: (
                <>
                  Every material in this list needs a supplier before a run can start, even one that no
                  product uses. If the code is a typing error that you have already corrected in your
                  files, read{" "}
                  <DocLink to="correcting-data#leftover-codes">A wrong code that will not go away</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
        <P>
          To change one value later, you do not need a file.{" "}
          <DocLink to="correcting-data#one-value">Change one value</DocLink> shows how.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["products", "when-a-value-is-missing"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/materials.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
