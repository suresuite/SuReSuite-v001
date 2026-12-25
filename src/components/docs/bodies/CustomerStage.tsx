// Policies: the Customer stage. The columns come from the grid itself (`stageRef.tsx`), the
// sentences from `stageText.tsx`; this file holds what is true of the stage as a whole.

import {
  DocPageTitle, Section, P, Callout, DocTable, QA, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { StageColumnSections, StageNames } from "@/components/docs/stageRef";

export default function CustomerStage() {
  return (
    <>
      <DocPageTitle slug="customer-stage" />

      <Section id="the-grain" title="What you see">
        <P>
          On <AppLink to="/policies">Policies</AppLink>, click <strong>3 Customer</strong>. Each row is one
          customer who buys one product: one row of your{" "}
          <DocLink to="outbound-logistics">outbound file</DocLink>. The example project has one,{" "}
          <Term>C-ASSEMBLY</Term> buying <Term>P-CONTROL</Term>.
        </P>
        <P>
          Decide one thing first: <strong>Backorder</strong>. It is on for every new project, so customers
          wait for what you cannot ship. If your customers buy elsewhere instead, switch it off. The two
          settings give very different results for the same shortage.
        </P>
        <DocTable
          caption="The disruption of the tutorial, with the same stock and the same shortage."
          head={["Backorder", "Delivered on time", "Lost sales", "Weeks until service is back to normal"]}
          rows={[
            ["Off", "95.96%", "12,600", "5"],
            ["On", "89.62%", "0", "9"],
          ]}
        />
        <P>
          With Backorder on, no sale is lost. But the waiting orders must be made as well, so more later
          orders are late too.
        </P>
      </Section>

      <StageColumnSections
        stage="customer"
        intros={{
          columns: (
            <P>
              With nothing typed here, a row takes its part of the product&apos;s demand, split by the
              volumes in your outbound file. That is enough for a first model. Only the columns your choice
              needs are on screen.
            </P>
          ),
          allocation: (
            <>
              <P>
                When there is not enough for everyone, one rule decides for the whole project. You find it
                above the grid, in the line <strong>Allocation</strong>. The line has its own{" "}
                <strong>Save</strong> button. It is on screen only when the grid has at least two customers.
              </P>
              <DocTable
                caption="The five rules, and the column each one reads."
                head={["Rule", "Who is served first", "Reads"]}
                rows={[
                  ["priority (row weights)", "The customer with the highest priority, then the next", "Priority"],
                  ["fair share", "Nobody: everyone gets the same percentage of what they want", "\u2014"],
                  ["proportional to demand", "The same result as fair share", "\u2014"],
                  ["revenue max (row price)", "The customer who pays most", "Price"],
                  [
                    "SLA tier (row targets)",
                    "Everyone gets their service target first (SLA is short for service level agreement); the rest goes by priority",
                    "Service target, Priority",
                  ],
                ]}
              />
            </>
          ),
          "not-simulated": (
            <P>
              The grid marks both cells <Term>not simulated</Term>. They are kept for projects with several
              plants, which the simulation cannot run yet.
            </P>
          ),
        }}
      />

      <Section id="where-the-decisions-are" title="An example with two customers">
        <P>
          Say the example project sells to two customers, one with 60% of the volume and one with 40%. In the
          tutorial&apos;s disruption the plant can deliver the same total under every rule. The rule only
          decides who feels the shortage.
        </P>
        <DocTable
          caption="Delivered on time, per customer. The total is 95.96% in every row."
          head={["Rule", "Large customer", "Small customer"]}
          rows={[
            ["fair share", "95.96%", "95.96%"],
            ["priority, large customer 2, small customer 1", "97.12%", "94.23%"],
            ["priority, large customer 1, small customer 2", "94.23%", "98.56%"],
            ["priority, both empty", "97.12%", "94.23%"],
          ]}
        />
        <Callout tone="warning" title="Equal priorities do not mean equal treatment">
          <p>
            The standard rule is <strong>priority</strong>. With no priorities typed, customers are served one
            after the other in the order of their codes, as the last row shows. If nobody should come first,
            choose <strong>fair share</strong>.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <P>
          The check before a run reads every row. The first four messages stop the run until the row is
          complete.
        </P>
        <QA
          items={[
            {
              q: <Term>states demand parameters but no distribution</Term>,
              a: (
                <>
                  The row has an average or a limit, but no shape. Choose one under{" "}
                  <strong>Distribution</strong>, for example <Term>deterministic</Term>.
                </>
              ),
            },
            {
              q: <Term>is normal with no variation (its CV)</Term>,
              a: (
                <>
                  Type how much the demand varies under <strong>Variation</strong>, for example 0.2. The same
                  goes for <Term>triangular_av</Term>.
                </>
              ),
            },
            {
              q: <Term>is triangular without its min, mean (mode) and max</Term>,
              a: "Fill in all three. Min must not be larger than Mean / mode, and Mean / mode not larger than Max.",
            },
            {
              q: <Term>has no primary sourcing firm — select one</Term>,
              a: (
                <>
                  Switch on <strong>Primary</strong> in this row. No run reads it, but the check asks for it.
                </>
              ),
            },
            {
              q: "The demand is zero in the last weeks",
              a: (
                <>
                  A typed schedule ends before the run does. The check warns about it. Open the schedule and
                  type or fill the missing weeks. A <DocLink to="demand-forecasts">forecast</DocLink> that
                  ends early is different: after it, the run goes on with the row&apos;s average, or with the
                  last forecast value if the row has none.
                </>
              ),
            },
            {
              q: <>I cannot switch Demand mode to <strong>forecast</strong></>,
              a: (
                <>
                  This row has no uploaded series. No tab of the upload panel takes a forecast yet;{" "}
                  <DocLink to="demand-forecasts">Demand forecasts</DocLink> says what you can do instead.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["policy-types", "verify-your-inputs"]} />
      </Section>

      <StageNames stage="customer" />
    </>
  );
}
