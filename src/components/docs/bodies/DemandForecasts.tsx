// Section 3 — Demand Forecast.
//
// The dataset has a template, a parser and a table, and the upload panel offers
// no tab for it (`UPLOAD_ROUTES.demand_forecasts` is null, held against the
// panel by `uploadRoute.test.ts`). So the page leads with what a planner can do
// today and describes the file second. When a tab arrives, that test fails and
// this page has to change with it.

import {
  PageTitle, Section, P, Bullets, Callout, DocTable, RelatedCards, Steps, Term, DocLink, AppLink, Provenance,
} from "@/components/docs/prose";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function DemandForecasts() {
  const t = refTable("demand_forecasts");

  return (
    <>
      <PageTitle lead="A forecast states what a customer will take in each week or month. You cannot upload it yet: the upload panel has no tab for this file. Until it has one, type the weekly amounts on the Policies page.">
        Demand Forecast
      </PageTitle>

      <Section id="type-it-instead" title="What to do today: type a delivery schedule">
        <P>
          A delivery schedule is a row of weekly amounts for one customer and one product. You can
          paste it from a spreadsheet.
        </P>
        <Steps
          steps={[
            {
              title: "Open the customer's row",
              body: (
                <>
                  Open <AppLink to="/policies">Policies</AppLink>, choose your project and click{" "}
                  <strong>Customer</strong> under <strong>Configure SC policies</strong>.
                </>
              ),
            },
            {
              title: "Switch the row to a schedule",
              body: (
                <>
                  In the row of your customer and product, click <strong>schedule</strong> in the
                  column <strong>Demand mode</strong>. A new column, <strong>Delivery schedule</strong>,
                  appears.
                </>
              ),
            },
            {
              title: "Enter the amounts",
              body: (
                <>
                  Click <strong>enter schedule…</strong>. First set <strong>Weeks</strong> to the full
                  length of your run; the first project in this manual runs 65 weeks. Paste one number
                  per week into the box at the bottom and click <strong>Paste</strong>, or type into the
                  weeks. The first number is week 0, the week your project starts. Click{" "}
                  <strong>Use schedule</strong>.
                </>
              ),
              check: "the number of weeks, the total and the first amounts in the cell.",
            },
            {
              title: "Save",
              body: (
                <>
                  Click <strong>Save changes</strong>.
                </>
              ),
            },
          ]}
        />
        <Callout tone="warning" title="A schedule is exact">
          <p>
            The run uses these amounts as they are, with no variation around them. After the last week
            you typed, this customer&apos;s demand is 0. If the schedule is too short, the check before a
            run says: “row(s) have a delivery schedule shorter than the run. Past its last week the row
            has no demand.”
          </p>
        </Callout>
      </Section>

      <Section id="what-it-is" title="What the file would contain">
        <P>
          One row is one period: from <Term>period_start</Term>, for one week or one calendar month,
          this customer is expected to take <Term>quantity</Term> of this product. A forecast of 1,000
          units for November looks like this:
        </P>
        <DocTable
          caption="One month of a forecast"
          head={["customer_id", "product_id", "period_start", "time_unit", "quantity"]}
          rows={[["C-ASSEMBLY", "P-CONTROL", "2026-11-01", "month", "1000"]]}
          verbatimHead
        />
        <P>
          The rest of this page describes the file and what a run does with a stored forecast.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="spread" title="How months become weeks">
        <P>
          A run works in weeks, so the amount of a month is spread evenly over its days. 1,000 units
          in November, with 30 days, are 233.33 per week. In December, with 31 days, they are 225.81.
          A week that lies in two months takes some days from each.
        </P>
        <Bullets
          items={[
            <>
              <strong>The first period counts as week 0 of the run</strong>, even when the project
              starts on another date.
            </>,
            <>
              <strong>A gap counts as no demand.</strong> The check before a run warns you: “row(s)
              have days no forecast bucket covers”.
            </>,
            <>
              <strong>When the forecast ends before the run does</strong>, the run continues with the
              row&apos;s <Term>demand_mean</Term> from the outbound file. Without one, it repeats the
              forecast&apos;s last value. The check warns you: “row(s) have a forecast shorter than the
              run”.
            </>,
            <>
              <strong>The forecast is the centre, not the result.</strong> The demand of each week
              varies around it as the shape in the outbound file says. Without a shape, the demand is
              exactly the forecast.
            </>,
          ]}
        />
        <P>
          To leave a stored forecast out of a run, click <strong>model</strong> in the column{" "}
          <strong>Demand mode</strong> of that row.
        </P>
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["customer-stage", "outbound-logistics"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/demand_forecasts.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
