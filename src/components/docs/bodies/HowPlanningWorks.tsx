// Policies: how a week is planned, from the customer's demand back to the supplier.
// The worked order is the engine's own reference example (`plan-from-demand`); the
// peak example is the control unit with a forecast of 140 a week in weeks 20 to 23.

import {
  DocPageTitle, Section, P, Bullets, Callout, Details, DocTable, Flow, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";

export default function HowPlanningWorks() {
  return (
    <>
      <DocPageTitle slug="how-planning-works" />

      <Section id="the-flow" title="Five steps, every week">
        <Flow
          caption="A run repeats these five steps for every week, in this order."
          items={[
            { kicker: "1", title: "Demand", detail: "what customers want" },
            { kicker: "2", title: "Production", detail: "what the plant builds" },
            { kicker: "3", title: "Customers", detail: "who gets what" },
            { kicker: "4", title: "Orders", detail: "what you buy" },
            { kicker: "5", title: "Arrivals", detail: "what comes in" },
          ]}
        />
        <Bullets
          items={[
            <>
              <strong>Demand.</strong> Each customer row has a forecast, a delivery schedule or an average. A row
              with none of them takes its part of the product&apos;s demand.
            </>,
            <>
              <strong>Production.</strong> The plant builds what is required, as far as its capacity and the materials
              in stock reach. Made to order, that is this week&apos;s orders and those that still wait. Made to stock, it is what
              is missing on the shelf.
            </>,
            <>
              <strong>Customers.</strong> Made to order, they receive what has just been built. Made to stock, they
              were served from the shelf before production began, and what is built now is there for next week. If
              there is not enough for everyone, the allocation rule decides who is served. The rest waits or is lost.
            </>,
            <>
              <strong>Orders.</strong> Now the run looks at what is left. A material on MRP is ordered for the
              production that is planned. Every other material follows its own rule. With Min-max, the standard, the run
              orders as soon as the stock and the open orders together fall below the level s.{" "}
              <DocLink to="policy-types">Policy types</DocLink> explains all five rules.
            </>,
            <>
              <strong>Arrivals.</strong> At the end of the week, the deliveries that are due come in. The plant can
              use them from the next week on. So an order from week 1 with a lead time of 2 weeks is there for the
              production of week 3. The shortest lead time is one week.
            </>,
          ]}
        />
        <Callout tone="note" title="The plan knows your forecast, not the future">
          <p>
            A run draws the real demand at random around your numbers. The plan sees the demand of the current
            week. For later weeks it sees only what you wrote down. So a peak in your forecast is prepared for,
            and a peak nobody expected is met from stock or not at all.
          </p>
        </Callout>
      </Section>

      <Section id="worked-example" title="One MRP order, step by step">
        <P>
          Say every product needs 2 housings. The supplier needs 2 weeks and sells at least 250 at a time. You
          start with 400 housings in stock and 200 on the way. The plant plans to build 100, 100, 120, 180, 160
          and 140 products in the next six weeks.
        </P>
        <DocTable
          caption="What the run orders at the end of each week."
          head={["Week", "Needed in the next two weeks", "In stock", "On the way", "Missing", "Order"]}
          rows={[
            ["1", "2 × (100 + 120) = 440", "200", "200", "40", "250"],
            ["2", "2 × (120 + 180) = 600", "200", "250", "150", "250"],
            ["3", "2 × (180 + 160) = 680", "210", "250", "220", "250"],
          ]}
        />
        <P>
          In week 1 the plant uses 200 of the 400 housings. The other 200 and the 200 on the way cover 400 of the
          440 needed. 40 are missing, but the supplier sells no fewer than 250. With a lead time of 2 weeks, that order is
          there for the production of week 3.
        </P>
      </Section>

      <Section id="peak" title="What a peak in the forecast does">
        <P>
          The example project once more, this time with a forecast: 100 a week, but 140 in weeks 20 to 23.
        </P>
        <DocTable
          caption="Both rules deliver everything on time."
          head={["", "Min-max", "MRP"]}
          rows={[
            ["Boards ordered in weeks 17 to 23", "0, 0, 300, 0, 280, 0, 280", "100, 100, 140, 140, 140, 140, 100"],
            ["Stock on average, all materials", "476 units, worth 4,756", "309 units, worth 3,092"],
          ]}
        />
        <P>
          MRP orders more in week 19, one lead time before the peak. Min-max does not know about the peak. It
          gets through because it keeps more in stock.
        </P>
        <P>
          In a longer test, both rules held the same average stock, and demand rose by 80% for six weeks. The
          rise was in the forecast. Min-max lost 155 units and MRP 9. In a second test the supplier stopped for
          eight weeks without warning. There the rules did equally well: 93.7% and 93.8% delivered.
        </P>
        <Details title="How that test was made">
          <p>
            One make-to-order product with a capacity of 220 a week, two materials with lead times of 2 and 4
            weeks, demand of 100 a week with a CV of 0.2, unmet demand lost, 104 weeks, 20 replications. Both
            rules saw the same demand in every replication. In the peak, 98.2% ± 0.4 was delivered with Min-max
            and 99.9% ± 0.1 with MRP. The result holds for this chain. It is not a general ranking.
          </p>
        </Details>
      </Section>

      <Section id="one-rule" title="Waiting orders and lost orders">
        <P>
          When the plant cannot build everything, the plan carries over only the orders of customers who wait. A
          lost order is gone: the plant does not build it later, and nobody buys parts for it. That is why{" "}
          <strong>Backorder</strong> changes not only the sales, but also production and purchasing.
        </P>
      </Section>

      <Section id="where-to-set-it" title="Where to set each part">
        <DocTable
          head={["You want to change", "Go to", "Column"]}
          rows={[
            ["How much a customer wants", <DocLink key="c" to="customer-stage">3 Customer</DocLink>, "Demand mode, Mean / mode, Delivery schedule"],
            ["Make to order or to stock", <DocLink key="p" to="plant-stage#finished-goods">2 Focal plant</DocLink>, "FG inventory, FG policy"],
            ["How much the plant can build", <DocLink key="p2" to="plant-stage">2 Focal plant</DocLink>, "Prod. capacity"],
            ["How a material is ordered", <DocLink key="s" to="supplier-stage#inventory">1 Supplier</DocLink>, "Policy type, Safety stock"],
            ["Whether customers wait", <DocLink key="c2" to="customer-stage#backorders">3 Customer</DocLink>, "Backorder"],
            ["Who is served first", <DocLink key="c3" to="customer-stage#allocation">3 Customer</DocLink>, "the line Allocation, with two or more customers"],
          ]}
        />
        <Details title="How far the plan looks ahead">
          <p>
            As far as the longest lead time of a material on <Term>MRP</Term>, plus the current week. Without MRP
            materials the plan covers the current week only. If a product has a production lead time, each week
            plans for the demand of the week in which the product will be ready.
          </p>
        </Details>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["policy-types", "customer-stage"]} />
      </Section>
    </>
  );
}
