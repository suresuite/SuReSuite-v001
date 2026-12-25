// Section 3 — Products.
//
// Columns and blank-cell rules come from `supabase/contract/products.contract.yaml`,
// the rows from the example file. The results named here were calculated with the
// example project and the tutorial's run settings (engine 0.8.3, three
// replications), changing only the value the sentence names.

import {
  PageTitle, Section, P, Bullets, Callout, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function Products() {
  const t = refTable("products");

  return (
    <>
      <PageTitle lead="One row per finished product: its price, how many the plant can make, and what its demand looks like. Only the code is required.">
        Products
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="products.csv" />
        <P>
          Read the row like this: one control unit sells for 60. The plant can make 150 per week and
          starts only when an order comes in (<Term>mto</Term>, make to order). Customers want 100
          units every week.
        </P>
        <P>
          The application adds a blank row by itself for every product in your outbound file and in a
          single-level bill of materials. You only fill in what you know.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns
          table={t}
          groups={[
            {
              title: "Price and capacity",
              columns: ["product_id", "name", "sell_price", "production_capacity", "fulfillment_mode"],
            },
            {
              title: "Demand",
              intro: "Leave these five blank and a run works out the demand from the volumes in your outbound file.",
              columns: ["demand_distribution", "demand_mean", "demand_cv", "demand_min", "demand_max"],
            },
            {
              title: "Production time",
              intro: "Leave these seven blank when a product is finished in the week its production starts.",
              columns: [
                "production_lead_time", "production_lead_time_unit", "production_lead_time_dist",
                "production_lead_time_cv", "production_lead_time_min", "production_lead_time_mode",
                "production_lead_time_max",
              ],
            },
            {
              title: "Finished-goods stock",
              intro: "Only a product made to stock (mts) reads these five.",
              columns: ["fg_policy", "fg_base_stock", "fg_reorder_point", "fg_cover_days", "fg_initial_on_hand"],
            },
          ]}
        />
      </Section>

      <Section id="demand" title="Choose a demand shape">
        <P>
          The <DocLink to="glossary#demand-shape">demand shape</DocLink> says how much the demand
          differs from week to week. The examples use an average of 100 units per week:
        </P>
        <DocTable
          caption="What each demand shape needs"
          head={["Shape", "Fill in", "The weekly demand"]}
          rows={[
            [<Term key="s">deterministic</Term>, <Term key="f">demand_mean</Term>, "is 100 every week"],
            [
              <Term key="s">poisson</Term>,
              <Term key="f">demand_mean</Term>,
              "varies a little: about two weeks in three lie between 90 and 110",
            ],
            [
              <Term key="s">negbin</Term>,
              <span key="f"><Term>demand_mean</Term>, <Term>demand_cv</Term></span>,
              "varies as much as you say; high peaks are possible",
            ],
            [
              <Term key="s">triangular</Term>,
              <span key="f"><Term>demand_mean</Term>, <Term>demand_cv</Term></span>,
              "stays between two limits: 0.3 gives 70 to 130, most often near 100",
            ],
          ]}
        />
        <P>
          For <Term>triangular</Term> you can state the two limits yourself, in{" "}
          <Term>demand_min</Term> and <Term>demand_max</Term>. When one customer&apos;s demand has a
          shape of its own, write it in the{" "}
          <DocLink to="outbound-logistics#demand-per-row">outbound file</DocLink>.
        </P>
      </Section>

      <Section id="fg-policy" title="Choose a rule for finished goods">
        <P>
          A product made to stock waits on a shelf until a customer buys it.{" "}
          <Term>fg_policy</Term> says when the plant fills the shelf up again:
        </P>
        <DocTable
          caption="The three rules for finished goods"
          head={["Rule", "Fill in", "What the plant does"]}
          rows={[
            [
              <Term key="s">base_stock</Term>,
              <Term key="f">fg_base_stock</Term>,
              "fills the shelf up to this number every week",
            ],
            [
              <Term key="s">min_max</Term>,
              <span key="f"><Term>fg_base_stock</Term>, <Term>fg_reorder_point</Term></span>,
              "waits until the stock falls below the second number, then fills it up to the first",
            ],
            [
              <Term key="s">days_of_cover</Term>,
              <Term key="f">fg_cover_days</Term>,
              "keeps enough for this many days: 14 days at 100 units per week are 200 units",
            ],
          ]}
        />
        <P>
          Leave all five columns blank and the plant keeps one week of expected demand. A target you
          state is used as it is, without an extra safety stock on top.
        </P>
      </Section>

      <Section id="what-reads-it" title="What a run does with these rows">
        <Bullets
          items={[
            <>
              <strong>The price counts revenue and lost sales.</strong> 52 weeks × 100 units × 60 =
              312,000: that is the revenue the example shows.
            </>,
            <>
              <strong>The capacity limits production.</strong> If the plant could make only 80 control
              units per week, the example would deliver 80% of the demand.
            </>,
          ]}
        />
        <Callout tone="warning" title="A stated demand counts even without a customer">
          <p>
            A product with a <Term>demand_mean</Term> has demand in every run, also when no row of the
            outbound file sells it. When you stop selling a product, empty its{" "}
            <Term>demand_mean</Term> as well.{" "}
            <DocLink to="correcting-data#one-value">Change one value</DocLink> shows how.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'"normal" is not one of triangular, deterministic, poisson, negbin.'}</Term>,
              a: "A product does not know the normal shape. Use negbin, or write the shape in the outbound file, where normal is allowed.",
            },
            {
              q: <Term>{'"P-CONTROL" has no products.bom — required by the engine.'}</Term>,
              a: (
                <>
                  A check before a run says this when a product has no{" "}
                  <DocLink to="bom-single-level">bill of materials</DocLink>. Compare the spelling of the
                  code in the two files. If the code is a typing error that you have already corrected,
                  read{" "}
                  <DocLink to="correcting-data#leftover-codes">A wrong code that will not go away</DocLink>.
                </>
              ),
            },
            {
              q: "The plant never runs out of capacity.",
              a: "The capacity is blank. A run then uses a number that is far too high for most plants: 5,950 units per week. Fill in the real one.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["suppliers", "plant-stage"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/products.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
