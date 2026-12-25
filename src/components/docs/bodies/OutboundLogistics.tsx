// Section 3 — Outbound Logistics.
//
// Columns, units, accepted values and blank-cell rules come from
// `supabase/contract/outbound_logistics.contract.yaml`; the rows come from the
// example file. The two "check before a run" messages are the ones
// `demandRowFindings` in `supabase/functions/_shared/grading.ts` writes.

import {
  PageTitle, Section, P, Bullets, Callout, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function OutboundLogistics() {
  const t = refTable("outbound_logistics");

  return (
    <>
      <PageTitle lead="One row says how much of a product one customer takes, and what that customer pays. These rows are the demand your simulation has to serve.">
        Outbound Logistics
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="outbound_logistics.csv" />
        <P>
          Read the row like this: customer <Term>C-ASSEMBLY</Term> takes 100 units of{" "}
          <Term>P-CONTROL</Term> per week and pays 60 for each. A product that two customers buy has
          two rows.
        </P>
        <P>
          The example leaves the five <Term>demand_…</Term> columns out. That is enough for a first
          model: the demand then comes from the volumes and from what the{" "}
          <DocLink to="products">products file</DocLink> says about how it varies.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns
          table={t}
          groups={[
            {
              title: "The sale",
              columns: ["customer_id", "product_id", "volume", "time_unit", "expected_lead_time", "unit_price"],
            },
            {
              title: "This customer's own demand",
              intro: "Leave these five blank when the volume is all you know about this customer.",
              columns: ["demand_distribution", "demand_mean", "demand_variation", "demand_min", "demand_max"],
            },
          ]}
        />
      </Section>

      <Section id="demand-per-row" title="Demand that varies per customer">
        <P>
          Fill in the five <Term>demand_…</Term> columns when one customer&apos;s demand behaves
          differently from the rest. Choose a <DocLink to="glossary#demand-shape">shape</DocLink>,
          fill in what it needs, and leave the other cells blank:
        </P>
        <DocTable
          caption="What each demand shape needs"
          head={["Shape", "Fill in", "An average of 100 per week then means"]}
          rows={[
            [<Term key="s">deterministic</Term>, <Term key="f">demand_mean</Term>, "100 every week"],
            [<Term key="s">poisson</Term>, <Term key="f">demand_mean</Term>, "100 single orders arriving at random: about two weeks in three between 90 and 110"],
            [
              <Term key="s">normal</Term>,
              <span key="f"><Term>demand_mean</Term>, <Term>demand_variation</Term></span>,
              "with a variation of 0.2, about two weeks in three between 80 and 120",
            ],
            [
              <Term key="s">triangular_av</Term>,
              <span key="f"><Term>demand_mean</Term>, <Term>demand_variation</Term></span>,
              "with a variation of 0.3, never below 70 or above 130",
            ],
            [
              <Term key="s">triangular</Term>,
              <span key="f"><Term>demand_min</Term>, <Term>demand_mean</Term>, <Term>demand_max</Term></span>,
              "a lowest, a most likely and a highest value of your own",
            ],
          ]}
        />
        <Callout tone="warning" title="Too much is as wrong as too little">
          <p>
            The upload accepts a row with missing or extra demand values. The check before a run does
            not. A <Term>demand_min</Term> beside <Term>normal</Term>, or a{" "}
            <Term>demand_mean</Term> without a shape, stops the run.
          </p>
        </Callout>
        <P>
          You can also set these values on the <DocLink to="customer-stage">Customer stage</DocLink>{" "}
          of the Policies page. They then replace the file&apos;s values in a run. The file&apos;s
          values stay stored.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'Row 2, column "volume": required and blank.'}</Term>,
              a: "Every row needs a volume. Write 0 when a customer takes nothing at the moment.",
            },
            {
              q: <Term>{'Row 2, column "unit_price": 0 must be greater than 0'}</Term>,
              a: "A price of 0 is refused here. The inbound file accepts it, with a warning.",
            },
            {
              q: <Term>1 customer × product row(s) states demand parameters but no distribution.</Term>,
              a: (
                <>
                  The check before a run shows this one. Choose a shape in{" "}
                  <Term>demand_distribution</Term>. To remove the values instead, delete the outbound
                  rows and upload the file again without them:{" "}
                  <DocLink to="uploading-data#uploading-twice">a second upload</DocLink> alone does not
                  clear a column that is empty in the whole file.
                </>
              ),
            },
            {
              q: <Term>1 customer × product row(s) is normal and states a min or max, which only triangular reads.</Term>,
              a: "Clear the two limits, or choose triangular.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="what-reads-it" title="What a run does with these rows">
        <Bullets
          items={[
            <>
              <strong>The volumes give the average demand.</strong> The volumes of all customers are
              added up per week. If the products file states a <Term>demand_mean</Term>, that number
              counts instead, and the volumes only divide it between the customers.
            </>,
            <>
              <strong>A forecast comes first.</strong> When a customer and product have a{" "}
              <DocLink to="demand-forecasts">demand forecast</DocLink>, the run follows the forecast
              week by week.
            </>,
            <>
              <strong>Prices fill a gap.</strong> Revenue counts at the product&apos;s{" "}
              <Term>sell_price</Term>. When that is blank, it is the average of these prices, weighted
              by demand.
            </>,
            <>
              <strong>The expected lead time changes nothing.</strong> The column is required, but no
              run reads it: with 1 week or 20 weeks, the results are the same. If you do not know it, write 1. It must be
              above 0.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["products", "customers"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/outbound_logistics.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
