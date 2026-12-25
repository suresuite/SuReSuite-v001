// Policies: what a run uses for an empty cell.
//
// The list per file is generated from the data contract's `substitutions` blocks, the
// same declarations the reference pages print. The two short tables at the top are the
// ones a planner meets; the policy numbers in them are read from the policy schema.

import {
  DocPageTitle, Section, P, Callout, Defs, Prose, DocTable, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";
import { ALL_PAGES } from "@/components/docs/registry";
import { typed } from "@/components/docs/tableFacts";
import { DEFAULT_BUNDLE } from "@/lib/policies/schemas";

/** Every file with an empty-cell rule, in the manual's order of the files. */
function files() {
  return ALL_PAGES.filter((p) => p.section === 3 && p.table)
    .map((page) => {
      const table = REFERENCE_TABLES.find((t) => t.table === page.table);
      return { page, columns: table ? typed(table).filter((c) => c.substitutions.length > 0) : [] };
    })
    .filter((f) => f.columns.length > 0);
}

/** A contract clause as the end of a sentence. */
const stop = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

export default function WhenAValueIsMissing() {
  const { inventory, fulfillment, production } = DEFAULT_BUNDLE;
  const line = (production.capacity_units_per_day * 7 * production.utilization_cap_pct) / 100;

  return (
    <>
      <DocPageTitle slug="when-a-value-is-missing" />

      <Section id="the-rule" title="The ones you will meet most">
        <DocTable
          caption="An empty cell in a file."
          head={["Empty", "The run uses"]}
          rows={[
            [<Term key="a">capacity_per_week</Term>, "No limit: this supplier can always send everything"],
            [<Term key="b">production_capacity</Term>, `${line.toLocaleString("en-US")} units a week, the capacity of a standard line`],
            [<Term key="c">cost</Term>, "The average price you pay in the inbound file"],
            [<Term key="d">unit_price, inbound</Term>, "1.0, so this supplier looks almost free"],
            [<Term key="e">sell_price</Term>, "The average price in the outbound file"],
            [<Term key="f">demand_mean</Term>, "The volumes in the outbound file, added up per week"],
            [
              <Term key="g">demand_distribution</Term>,
              <>
                <Term>poisson</Term>: orders come at random. An average of 100 gives 90 to 110 in about two weeks of three
              </>,
            ],
            [
              <Term key="j">demand_cv</Term>,
              <>
                0.3, but only the shapes <Term>triangular</Term> and <Term>negbin</Term> use it. The check before a run
                warns you in any case
              </>,
            ],
            [<Term key="h">initial_on_hand</Term>, "A comfortable stock, as if the plant had been running for a while"],
            [<Term key="i">moq</Term>, "No minimum order"],
          ]}
        />
        <DocTable
          caption="A policy nobody has set."
          head={["Policy", "The run uses"]}
          rows={[
            ["Policy type", "Min-max"],
            ["Coverage \u03BA", `${inventory.coverage_weeks} weeks`],
            ["Safety stock", `${inventory.safety_stock_days} days`],
            ["Holding cost", `${inventory.holding_cost_pct * 100}% of the material's cost per year`],
            [
              "Backorder",
              `${fulfillment.backorder_allowed ? "On" : "Off"}: customers wait up to ${fulfillment.max_backorder_days} days, at a cost of ${fulfillment.backorder_cost_per_day.toFixed(2)} per unit and day`,
            ],
            ["Priority of a customer", "1 for everyone"],
            ["Prod. lead time", "0 weeks: finished in the week it starts"],
          ]}
        />
        <P>
          One gap does stop a run: a customer row that names the shape of its demand but not the numbers for it.{" "}
          <DocLink to="verify-your-inputs#unsourced-bom">What stops a run</DocLink> lists it with the other cases.
        </P>
        <Callout tone="warning" title="Two of them make a chain look stronger than it is">
          <p>
            An empty supplier capacity and an empty production capacity are generous. If you do not know the real
            number, type a careful estimate. Otherwise a run finds no shortage that has to do with capacity.
          </p>
        </Callout>
      </Section>

      <Section id="where-you-see-it" title="Where you see that a value was filled in">
        <P>
          In the grid, by a coloured dot: <DocLink to="where-a-number-came-from">Where a number came from</DocLink>.
          Before a run, in the list of findings: <DocLink to="verify-your-inputs">Verify your inputs</DocLink>.
          After a run, in its <strong>Engine mapping report</strong>: below the run on Policies, and under{" "}
          <strong>3 Run</strong> in the <DocLink to="simulation-lab">Simulation Lab</DocLink>.
        </P>
        <P>
          Below is the full list, file by file. It is made from the same declarations the software checks itself
          against.
        </P>
      </Section>

      {files().map(({ page, columns }) => (
        <Section key={page.slug} id={`file-${page.table}`} title={page.title}>
          <Defs
            items={columns.map((c) => ({
              term: <Term>{c.csvHeader ?? c.name}</Term>,
              def: c.substitutions.map((rule, i) => (
                <p key={i} id={`${page.table}.${c.name}.${i}`} className="scroll-mt-20 [&+&]:mt-2">
                  <span className="text-foreground">
                    {rule.when === "blank" ? "Empty" : <>When <Prose text={rule.when} /></>}:
                  </span>{" "}
                  <Prose text={stop(rule.value)} />
                  {rule.visibleAs && (
                    <>
                      {" "}You see it in <Prose text={stop(rule.visibleAs)} />
                    </>
                  )}
                </p>
              )),
            }))}
          />
          <P>
            All columns of this file: <DocLink to={page.slug}>{page.title}</DocLink>.
          </P>
        </Section>
      ))}

      <Section id="related" title="Next">
        <RelatedCards slugs={["verify-your-inputs", "where-a-number-came-from"]} />
      </Section>
    </>
  );
}
