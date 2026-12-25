// Section 3 — Customers.
//
// The file has had an upload tab since WP 6.2 and no page until the 2026-12
// review. Columns and blank-cell rules come from
// `supabase/contract/customers.contract.yaml`; the table of results was
// calculated with the example project, a second customer and the board
// disruption (engine 0.8.3, three replications, the tutorial's run settings).

import {
  PageTitle, Section, P, Bullets, Callout, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function Customers() {
  const t = refTable("customers");

  return (
    <>
      <PageTitle lead="This file says who is served first when there is not enough for everybody. You need it only when two or more customers buy the same product.">
        Customers
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="customers.csv" />
        <P>
          Read the row like this: <Term>C-ASSEMBLY</Term> belongs to the group{" "}
          <Term>standard</Term>, has the priority 1, and was promised 95% of what it orders.
        </P>
        <P>
          The customers of a run come from the{" "}
          <DocLink to="outbound-logistics">outbound file</DocLink>, not from here. This file only
          describes them. The example has a single customer, so the file changes none of its results.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="who-is-served-first" title="Who is served first">
        <P>
          The <DocLink to="glossary#allocation-rule">allocation rule</DocLink> decides. You choose it
          for the whole project on the Policies page: <strong>Customer</strong> stage, card{" "}
          <strong>Allocation</strong>, field{" "}
          <strong>When stock is short, share it between customers by</strong>. A new project starts
          with <strong>priority (row weights)</strong>.
        </P>
        <P>
          Here is what the rule does. We gave the example a second customer, <Term>C-SPARE</Term>.
          Now <Term>C-ASSEMBLY</Term> takes 60 units per week and <Term>C-SPARE</Term> takes 40. Then
          the board supplier lost 80% of its capacity for four weeks:
        </P>
        <DocTable
          caption="Fill rate per customer in the example with two customers"
          head={["Allocation rule", "C-ASSEMBLY", "C-SPARE", "Both together"]}
          rows={[
            ["fair share", "95.96%", "95.96%", "95.96%"],
            ["priority: C-ASSEMBLY 2, C-SPARE 1", "97.12%", "94.23%", "95.96%"],
            ["priority: C-ASSEMBLY 1, C-SPARE 2", "94.23%", "98.56%", "95.96%"],
            ["priority, both numbers blank", "97.12%", "94.23%", "95.96%"],
          ]}
          verbatimHead
        />
        <P>
          The total loss is the same in every row. The rule only decides who carries it.
        </P>
        <Callout tone="warning" title="Equal priorities are not equal shares">
          <p>
            Look at the last row. Two customers with the same number, or with no number, are served
            one after the other, in the alphabetical order of their codes. If you want them to share a
            shortage, choose <strong>fair share</strong>.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "You wrote 0.95 for a promise of 95%.",
              a: "The upload accepts it, and a run reads it as less than one per cent. Write 95. Every other share that a run reads goes from 0 to 1; this one goes from 0 to 100.",
            },
            {
              q: "A customer is missing from the results.",
              a: (
                <>
                  The customer has no row in the outbound file. Without a product and a volume there is nothing to deliver.
                  The run&apos;s <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink> says how many
                  customer rows it left out.
                </>
              ),
            },
            {
              q: "The promise changes nothing.",
              a: (
                <>
                  Only the rule <strong>SLA tier (row targets)</strong> reads <Term>sla_fill_floor_pct</Term>. (SLA is short
                  for service level agreement: the service you promised a customer.) Only this rule and{" "}
                  <strong>priority (row weights)</strong> read <Term>priority_weight</Term>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="change-one-value" title="Change one value later">
        <Bullets
          items={[
            <>
              Upload the file again with the corrected row. Rows you leave out stay as they are.
            </>,
            <>
              For one customer and product, change the priority on the{" "}
              <DocLink to="customer-stage">Customer stage</DocLink> of the Policies page. The value
              there replaces the file&apos;s value in a run.
            </>,
            <>
              The editor <strong>Edit item master</strong> on the project card covers materials,
              products and suppliers, but not customers.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["customer-stage", "your-first-project"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/customers.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
