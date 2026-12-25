// Section 3 — BOM, single level.
//
// Columns and rules come from `supabase/contract/bom_single_level.contract.yaml`,
// the rows from the example file. The two messages are the ones the checks
// before a run write (`gradeManifest` in `supabase/functions/_shared/grading.ts`
// and `src/lib/policies/verification.ts`).

import {
  PageTitle, Section, P, Callout, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function BomSingleLevel() {
  const t = refTable("bom_single_level");

  return (
    <>
      <PageTitle lead="This file is the recipe: how much of each material goes into one unit of a product. It connects what you buy with what you sell.">
        BOM — single level
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="bom_single_level.csv" />
        <P>
          Read it like this: one control unit needs 1 control board and 2 housings. To make 100
          control units per week, the plant needs 100 boards and 200 housings per week.
        </P>
        <P>
          BOM stands for <DocLink to="glossary#bom">bill of materials</DocLink>. Every product you
          sell needs at least one row here, and every material in this file needs a supplier in the{" "}
          <DocLink to="inbound-logistics">inbound file</DocLink>.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns
          table={t}
          notes={{
            consumption_rate: (
              <>
                If your recipe is written for a batch of 100, divide every amount by 100. A wrong
                amount gives no message.
              </>
            ),
          }}
        />
      </Section>

      <Section id="single-or-multi" title="Single level or multi level?">
        <P>
          Use this file when every material goes straight into a finished product, or when the parts
          in between do not matter to you. Use{" "}
          <DocLink to="bom-multi-level">BOM — multi level</DocLink> when you want to see your{" "}
          <DocLink to="glossary#sub-assembly">sub-assemblies</DocLink> in the network views. A
          simulation gives the same result with either file.
        </P>
        <P>
          The project setting <strong>BOM Level</strong> decides which of the two files the{" "}
          <strong>BOM</strong> tab takes.
        </P>
        <Callout tone="warning" title="Never keep both">
          <p>
            As soon as a project holds one multi-level row, a run ignores the single-level rows. Before
            you change the setting, delete the old BOM.{" "}
            <DocLink to="correcting-data">Correcting data</DocLink> shows how.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'Row 2, column "consumption_rate": 0 must be greater than 0'}</Term>,
              a: "The product does not use this material, or the amount is missing. Delete the row or write the amount.",
            },
            {
              q: <Term>{'"P-CONTROL" has no products.bom — required by the engine.'}</Term>,
              a: "A check before a run says this when a product has no row in this file. Compare the spelling of the product's code in the BOM, the products file and the outbound file.",
            },
            {
              q: <Term>{'Material "M-FRAME" has no supplier — assign one.'}</Term>,
              a: "The BOM names a material that no supplier delivers. Add a row to the inbound file, or correct the material's code.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["materials", "inbound-logistics"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/bom_single_level.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
