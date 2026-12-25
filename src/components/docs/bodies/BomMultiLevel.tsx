// Section 3 — BOM, multi level.
//
// Columns and rules come from `supabase/contract/bom_multi_level.contract.yaml`.
// The three rows are the example's recipe with one sub-assembly added, and the
// template carries the same three. Both variants on this page were simulated
// with the tutorial's settings (engine 0.8.3, three replications): the right
// rows give the tutorial's results, the wrong rate gives 75%.

import {
  PageTitle, Section, P, Bullets, Callout, Defs, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function BomMultiLevel() {
  const t = refTable("bom_multi_level");

  return (
    <>
      <PageTitle lead="This file is the recipe with the parts in between: what goes into what, level by level. Use it when you want to see your sub-assemblies in the network views.">
        BOM — multi level
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <P>
          One row says: this part goes into that part, and this many of them. The example project has
          no parts in between, so we add one here. Say the plant paints each housing (
          <Term>M-CASE</Term>) before it goes into the control unit, and calls the painted housing{" "}
          <Term>A-SHELL</Term>:
        </P>
        <DocTable
          caption="The example's recipe with one sub-assembly"
          head={["level", "material_id", "higher_level_component_id", "consumption_rate"]}
          rows={[
            ["1", "M-BOARD", "P-CONTROL", "1"],
            ["1", "A-SHELL", "P-CONTROL", "2"],
            ["2", "M-CASE", "A-SHELL", "1"],
          ]}
          verbatimHead
        />
        <P>
          Read the last row like this: one painted housing needs one housing. For the simulation, the
          amounts are multiplied from the top down: 2 painted housings × 1 housing = 2 housings per
          control unit. That is what the <DocLink to="bom-single-level">single-level file</DocLink>{" "}
          says directly, and both files give exactly the same results.
        </P>
        <DocFigure id="bom-depth" />
        <P>
          A-SHELL stands only in this file. It needs no row among the materials, the products or the
          inbound rows, because nobody delivers it. M-CASE and M-BOARD need them as before.
        </P>
        <P>
          The upload offers this file only if the project says so: in the Project Manager under{" "}
          <strong>More actions</strong> › <strong>Edit project</strong>, set <strong>BOM Level</strong> to{" "}
          <strong>Multiple</strong>. If the project holds a single-level BOM already,{" "}
          <DocLink to="bom-single-level#single-or-multi">delete it first</DocLink>.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="amounts-per-parent" title="The mistake that costs the most">
        <Callout tone="warning" title="The amount is per one unit of the parent, not of the finished product">
          <p>
            A control unit has two housings, so it is tempting to write 2 in the last row as well. That
            row would then say: every painted housing needs two housings. One control unit would need 2
            × 2 = 4.
          </p>
          <p>
            Nothing warns you. In the example, the case supplier can deliver 300 housings per week, but
            the plant now asks for 400. The fill rate falls from 100% to 75%, although nothing is
            disrupted.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "You left the parent blank on the first level.",
              a: (
                <>
                  The upload accepts the row, and a run leaves it out. Write the product&apos;s code
                  there, as in the table above. If no row names a finished product, the run stops with{" "}
                  <Term>no usable BOM arcs</Term>.
                </>
              ),
            },
            {
              q: <Term>{'"P-CONTROL" has no products.bom — required by the engine.'}</Term>,
              a: "A check before a run says this when a product has no parts. Compare the spelling of the product's code in this file, the products file and the outbound file.",
            },
            {
              q: "The new BOM file seems to change nothing.",
              a: "Look for rows from an earlier upload. Rows you leave out of a file stay in the project. Delete the old BOM first and upload the new one.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="what-reads-it" title="What the application does with these rows">
        <Bullets
          items={[
            <>
              <strong>A simulation</strong> knows only what you buy and what you sell. It works out how much
              of each bought material goes into the finished product, as shown above, and ignores the column{" "}
              <Term>level</Term>. Rows that go round in a circle are left out.
            </>,
            <>
              <strong>The <DocLink to="process-level-network">process-level view</DocLink></strong> places
              each part by its <Term>level</Term>.
            </>,
            <>
              <strong>A disruption</strong> can hit a supplier or the plant, but not a sub-assembly.
            </>,
          ]}
        />
      </Section>

      <Section id="own-step" title="If your own step takes time or slows you down">
        <P>
          In a run, a part you make yourself has no stock, no capacity and no building time. If the
          painting matters, put it on the finished product instead:{" "}
          <strong>Policies</strong> › <strong>2 Focal plant</strong>.
        </P>
        <Defs
          items={[
            {
              term: "It takes time",
              def: (
                <>
                  Add its weeks to{" "}
                  <DocLink to="plant-stage#columns">
                    <strong>Prod. lead time</strong>
                  </DocLink>{" "}
                  of the finished product. All its materials are then used that much earlier, also those you
                  need only at the end.
                </>
              ),
            },
            {
              term: "It is the bottleneck",
              def: (
                <>
                  Type the number of finished products it allows per week under{" "}
                  <strong>Prod. capacity</strong>. If the same step works for several products, divide it
                  between them yourself: the capacity counts for each product alone.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["materials", "process-level-network"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/bom_multi_level.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
