// Section 3 — Suppliers.
//
// Columns and blank-cell rules come from `supabase/contract/suppliers.contract.yaml`,
// the rows from the example file. The results named here were calculated with the
// example project and the tutorial's run settings (engine 0.8.3, three
// replications), changing only the value the sentence names.

import {
  PageTitle, Section, P, Bullets, Callout, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function Suppliers() {
  const t = refTable("suppliers");

  return (
    <>
      <PageTitle lead="One row per supplier: how much it can ship in a week. You need this number when you want to test what happens if a supplier can deliver only part of it.">
        Suppliers
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="suppliers.csv" />
        <P>
          Read the first row like this: the board supplier can ship at most 150 units per week, all
          its materials together. All its deliveries arrive as promised.
        </P>
        <P>
          What a supplier delivers, at what price and how fast, is not in this file. It belongs in the{" "}
          <DocLink to="inbound-logistics">inbound file</DocLink>.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="blank-capacity" title="Why the capacity matters">
        <Callout tone="warning" title="Without a capacity, every cut is a full stop">
          <p>
            Say the board supplier loses 40% of its capacity for four weeks. With a capacity of 150 in
            this file, the example loses 1,800 in sales. With a blank capacity, there is no number to
            take 40% from. The run then holds back everything for these four weeks, and the example loses
            12,000.
          </p>
          <p>
            The <strong>Pre-run check</strong> in the Simulation Lab warns you. It says that the engine{" "}
            <Term>runs this event as a lead-time delay</Term>.
          </p>
        </Callout>
      </Section>

      <Section id="what-reads-it" title="What a run does with these rows">
        <Bullets
          items={[
            <>
              <strong>The capacity holds for all materials of a supplier together.</strong> If the
              case supplier could ship 150 instead of 300 housings per week, the example would deliver
              only 75% of the demand.
            </>,
            <>
              <strong>The reliability changes nothing.</strong> The value is stored and shown, but it
              has no effect on a run. To let deliveries vary, use a{" "}
              <DocLink to="inbound-logistics#varying-lead-times">varying delivery time</DocLink>.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'Row 2, column "capacity_per_week": 0 must be greater than 0'}</Term>,
              a: (
                <>
                  Leave the cell blank for a supplier without a limit. To test a supplier that delivers
                  nothing, add a <DocLink to="disruptions">disruption</DocLink>.
                </>
              ),
            },
            {
              q: <Term>{'Row 2, column "reliability_score": 98 must be at most 1'}</Term>,
              a: "Write 0.98 for 98%.",
            },
          ]}
        />
      </Section>

      <Section id="no-master-row" title="A supplier without a row here">
        <P>
          A supplier that appears only in the inbound file is still used in a run. It has no capacity
          limit. The application adds a blank row for it by itself, so that you can fill it in later.
        </P>
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["customers", "supplier-stage"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/suppliers.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
