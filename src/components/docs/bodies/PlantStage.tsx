// Policies: the Focal plant stage. The columns come from the grid itself (`stageRef.tsx`), the
// sentences from `stageText.tsx`; this file holds what is true of the stage as a whole.

import {
  DocPageTitle, Section, P, Callout, DocTable, QA, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { StageColumnSections, StageNames } from "@/components/docs/stageRef";

export default function PlantStage() {
  return (
    <>
      <DocPageTitle slug="plant-stage" />

      <Section id="the-grain" title="What you see">
        <P>
          On <AppLink to="/policies">Policies</AppLink>, click <strong>2 Focal plant</strong>. Each row is one
          finished product. The example project has one: <Term>P-CONTROL</Term>, made at the plant{" "}
          <Term>Assembly</Term>. A project has exactly one plant, the one you named when you created it.
        </P>
        <P>
          The cell to check first is <strong>Prod. capacity</strong>. If it is empty, the run uses a number
          so high that the plant never holds anything back, and your results look better than your plant.
        </P>
        <Callout tone="note" title="Sub-assemblies are not planned">
          <p>
            The simulation plans one production step. If one of your products is also a part of another
            product, the run leaves it out as a product of its own and says so in its{" "}
            <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink>.
            More on this in <DocLink to="known-limits#model-limits">Known limits</DocLink>.
          </p>
        </Callout>
      </Section>

      <StageColumnSections
        stage="plant"
        intros={{
          columns: (
            <P>
              In the small line under a heading, <strong>master</strong> means that the value starts from
              your <DocLink to="products">products file</DocLink>.
            </P>
          ),
          "varying-lead-time": (
            <P>
              <strong>LT</strong> is short for lead time. Only the numbers the chosen shape needs are on
              screen. Leave all of this alone if production always takes the same time. If a number is missing, the run
              says so in its <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink>.
            </P>
          ),
          "finished-goods": (
            <P>
              While every product is made to order, only the first column is on screen. The others appear as
              soon as one product holds stock. A product that is still made to order then shows{" "}
              <Term>made to order · no FG inventory</Term> in their place.
            </P>
          ),
        }}
      />

      <Section id="how-much-is-built" title="How much the plant builds">
        <P>
          Each week the run works out what is required and builds that, up to Prod. capacity and as far as the materials
          reach. If two products need the same scarce material, the product whose code comes first in the alphabet takes
          what it needs, and the other one gets the rest. To share it by what each product earns, switch on the response{" "}
          <DocLink to="recovery-playbooks#the-levers">Material reallocation</DocLink>.
        </P>
        <DocTable
          caption="What is required in a week."
          head={["FG inventory", "Required"]}
          rows={[
            ["MTO", "The demand of the week in which the product will be ready, plus orders that still wait"],
            [
              <>MTS with <Term>base_stock</Term></>,
              "What is missing on the shelf up to S, plus orders that still wait",
            ],
            [
              <>MTS with <Term>min_max</Term></>,
              "The same, but only in a week in which the shelf falls below s",
            ],
            [
              <>MTS with <Term>days_of_cover</Term></>,
              "What is missing up to D days of expected demand, plus orders that still wait",
            ],
          ]}
        />
        <P>
          For the current week the plant knows the real demand. For every later week it plans with your
          forecast or your average, never with the random demand the run draws later.{" "}
          <DocLink to="how-planning-works">How planning works</DocLink> follows this from the customer to the
          supplier.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>The page says <Term>1 line use estimated values</Term></>,
              a: (
                <>
                  On this stage you can ignore the red line. It counts a value that has no column here and
                  that no run reads. Trust the marks in the cells: only a cell with a red mark holds an
                  estimate.
                </>
              ),
            },
            {
              q: "Line capacity is struck through",
              a: (
                <>
                  Prod. capacity holds a number, and that number counts. The two struck-through cells would
                  only be used if it were empty.
                </>
              ),
            },
            {
              q: "Line capacity shows 142.86",
              a: (
                <>
                  This is a fault in the display. The value is 1,000 units a day, and a run uses 1,000. With
                  an empty Prod. capacity that gives 1,000 × 7 × 85% = 5,950 units a week.
                </>
              ),
            },
            {
              q: "The plant never delivers everything",
              a: (
                <>
                  Compare Prod. capacity with the demand per week. A plant that can make less than customers
                  want falls behind for good, with or without a disruption.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["customer-stage", "how-planning-works"]} />
      </Section>

      <StageNames stage="plant" />
    </>
  );
}
