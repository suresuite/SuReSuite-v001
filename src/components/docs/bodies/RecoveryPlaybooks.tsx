// Experiments, page 4: the responses, and which one helps against what.
//
// Every number is a run of the example project with the disruption of the
// tutorial (S-BOARD ships 80% less in weeks 16 to 19) or with the trouble named
// in the row, and exactly one response switched on. The row "all year" is the
// tutorial's third run with the safety stock on the boards only. Starting values
// and limits are the form's and the engine's own.

import {
  DocPageTitle, Section, P, Callout, Defs, DocTable, QA, Steps, DocLink, RelatedCards,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { RECOVERY_LEVERS } from "@/components/docs/generated/policy.generated";

/** The value a field of the form starts with, read from the screen's own list. */
function start(response: string, field: string): string {
  const lever = RECOVERY_LEVERS.levers.find((l) => l.key === response);
  const value = lever?.params.find((p) => p.key === field)?.default;
  return value == null ? "" : value.toLocaleString("en-US");
}

export default function RecoveryPlaybooks() {
  return (
    <>
      <DocPageTitle slug="recovery-playbooks" />

      <Section id="what-it-is" title="Which response helps against what">
        <DocTable
          head={["What goes wrong", "What helps"]}
          rows={[
            ["A supplier ships less", "Backup supplier, Safety stock"],
            ["A supplier ships late", "Backup supplier, Safety stock, Expedite"],
            ["Two products need the same scarce material", "The same, and Material reallocation"],
            ["Customers order more than the plant can make", "Overtime"],
            [
              "The plant stops",
              <>
                None of the five. Only finished units in stock help; you set them on the{" "}
                <DocLink to="plant-stage#finished-goods">plant stage</DocLink>.
              </>,
            ],
          ]}
        />
        <P>
          The numbers for the disruption of the tutorial, S-BOARD ships 80% less in weeks 16 to 19. One response is
          switched on at a time. The result <strong>Cost of resilience</strong> is the sum of both columns.
        </P>
        <DocTable
          head={["Response", "Lost sales", "It costs"]}
          rows={[
            ["None", "€12,600", "€0"],
            ["Backup supplier, 1 week away", "€0", "€1,200"],
            ["Backup supplier, 2 weeks away", "€6,000", "€1,200"],
            ["Safety stock, 28 days of boards in weeks 10 to 19", "€0", "€308"],
            ["21 days of boards all year, typed in Policies", "€0", "€1,200"],
            ["Overtime production", "€12,600", "€0"],
            ["Expedite shipments", "€12,600", "€0"],
          ]}
        />
        <P>
          <strong>Do not plan with the €308.</strong> They are enough only if you know the week of the trouble{" "}
          <a href="#start-early" className="docs-link">six weeks ahead</a>. Nobody knows when a supplier will fail. Then the
          stock has to be there all year, and you set it on the{" "}
          <DocLink to="supplier-stage">Supplier stage</DocLink>.
        </P>
        <P>
          The backup supplier sells a board for €24 instead of €20. If the plant stops for the same four weeks, sales of
          €24,000 are lost, whatever you switch on here. If the product is made to stock, with 500 finished units on the
          shelf, nothing is lost.
        </P>
      </Section>

      <Section id="turn-on" title="Switch a response on">
        <Steps
          steps={[
            {
              title: "Open the stage",
              where: "Simulation Lab › your scenario › 2 Recovery playbook",
              body: (
                <>
                  Scroll down to <strong>Response strategies</strong>. <strong>Recovery enabled</strong> above it must be
                  on; when it is off, no response works.
                </>
              ),
            },
            {
              title: "Click the name of a response",
              body: <>For example <strong>Safety stock</strong>. Its fields open.</>,
              check: <>a tick in the small box beside the name.</>,
            },
            {
              title: "Fill in the fields and run",
              body: (
                <>
                  Switch on one response at a time, each in its own copy of the scenario. Then you see what each of them
                  is worth. <strong>5 Compare</strong> writes “nothing to compare” above such copies. Read the numbers
                  all the same, they are right:{" "}
                  <DocLink to="experiments-and-comparison#the-four-conditions">why it says so</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="the-levers" title="The five responses">
        <Defs
          items={[
            {
              term: "Backup supplier",
              def: (
                <>
                  While a supplier is disrupted, the orders go to another supplier of the same material. If your files
                  hold no second supplier, choose <strong>Enter a backup supplier</strong> and type its name, lead time,
                  unit price and capacity. <strong>Backup supplier lead time</strong> replaces the lead time of every
                  backup, 1 to 26 weeks; leave it empty to keep each one's own.
                </>
              ),
            },
            {
              term: "Safety stock",
              def: (
                <>
                  Extra stock of one material between two weeks, on top of the safety stock in your policies. Type{" "}
                  <strong>Days of cover</strong> (up to 84), then <strong>Start week</strong> and{" "}
                  <strong>End week (excl.)</strong>; the end week itself does not count any more, so 10 and 20 mean the
                  weeks 10 to 19. You pay for holding it only in
                  these weeks. It does nothing for a material that is ordered by MRP.
                </>
              ),
            },
            {
              term: "Overtime production",
              def: (
                <>
                  The plant makes up to half as much again as its capacity when the extra sales are worth more than the
                  overtime. It helps during a peak in demand, and most of all when customers wait (
                  <DocLink to="customer-stage#backorders">Backorder</DocLink> on), because the plant can then catch up.{" "}
                  <strong>Overtime cost</strong> starts at {start("capacity_flex", "overtime_cost_pct")}% of the product
                  price; 1 to 25% are possible.
                </>
              ),
            },
            {
              term: "Material reallocation",
              def: (
                <>
                  When a material is scarce, it goes to the products that bring the most money. Without this response it
                  goes to <DocLink to="plant-stage#how-much-is-built">the first product in the list</DocLink>. It needs at
                  least two products that share a material. <strong>Planning horizon</strong> starts at{" "}
                  {start("allocate_materials", "allocation_horizon_weeks")} weeks (1 to 13), and{" "}
                  <strong>Annual planning labor cost</strong> at €{start("allocate_materials", "annual_labor_cost")};
                  the part for the disrupted weeks is added to the cost.
                </>
              ),
            },
            {
              term: "Expedite shipments",
              def: (
                <>
                  Goods that are already on their way come faster, for an extra price. It helps when a supplier is late,
                  not when it makes less: there is nothing on the way that could be faster.{" "}
                  <strong>Expedite cost</strong> starts at {start("mode_shift", "expedite_cost_pct")}% of the material cost;
                  1 to 50% are possible.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="start-early" title="Extra stock needs time">
        <P>
          The safety stock of the table above works only because it starts in week 10, six weeks before the trouble.
          S-BOARD can ship 150 boards a week and you use 100, so at most 50 a week can be put aside.
        </P>
        <DocFigure id="lever-map" />
        <Callout tone="warning" title="The form proposes a start that is too late here">
          <p>
            For a disruption in week 16 it fills in week 15, one lead time before. In the example project that saves only
            €1,800 of €12,600. Move the start week forward until the result no longer improves.
          </p>
        </Callout>
      </Section>

      <Section id="agents" title="Coordinating agents">
        <P>
          Below the responses there is one more switch, <strong>Coordinating agents</strong>. Small programs then play
          your departments and suppliers and agree on a new plan every week. Leave it off for your first scenarios.{" "}
          <DocLink to="control-tower">Control Tower</DocLink> shows what the agents change in the tutorial, step by step.
        </P>
        <P>
          While they are on, the response <strong>Backup supplier</strong> is not used: the agents order only from
          suppliers in your files.
        </P>
      </Section>

      <Section id="playbooks" title="Use the same responses again">
        <P>
          Copy the scenario: the symbol ⧉ in its row makes a copy with all its responses. The page also offers{" "}
          <strong>Save as new</strong>, which should store your choice as a playbook for other scenarios. At the moment
          this does not work: the application answers “Not signed in”, and the list of ready-made playbooks is empty.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>The run fails: “backup_supplier is infeasible: no enabled material has an alternative qualified source (all single-sourced)”</>,
              a: (
                <>
                  <strong>Backup supplier</strong> is on, but there is no second supplier. The form already says so: “No
                  backup supplier on file.” Choose <strong>Enter a backup supplier</strong>, or switch the response off.
                </>
              ),
            },
            {
              q: <>“Safety stock is on but no material has a buffer window — nothing changes”</>,
              a: <>Type the days of cover and both weeks for at least one material, then run again.</>,
            },
            {
              q: <>“the inventory policy is MRP, which plans from the BOM and does not read reorder levels”</>,
              a: (
                <>
                  The extra stock has no effect on materials that are ordered by MRP. Raise their safety stock on the{" "}
                  <DocLink to="supplier-stage#inventory">supplier stage</DocLink> instead.
                </>
              ),
            },
            {
              q: <>A response changes nothing</>,
              a: (
                <>
                  Look at the first table: it may be the wrong one for this trouble. Then check that{" "}
                  <strong>Recovery enabled</strong> is on, and that you ran the scenario again after the change.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["experiments-and-comparison", "reading-your-results"]} />
      </Section>
    </>
  );
}
