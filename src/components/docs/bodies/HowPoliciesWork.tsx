// Policies: how they work. The page a planner reads before touching the grid.
// `pageDepth.test.tsx` holds four of the section ids.

import {
  DocPageTitle, InShort, Section, P, Bullets, Callout, Steps, Defs, DocTable, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function HowPoliciesWork() {
  return (
    <>
      <DocPageTitle slug="how-policies-work" />
      <InShort
        items={[
          <>You set policies on the page <AppLink to="/policies">Policies</AppLink>, in three stages: Supplier, Focal plant and Customer.</>,
          <>For every cell the run takes the first value it finds: what you typed there, then your file, then a standard value.</>,
          <>Start with the few settings that change the result most: the two capacities, safety stock and Backorder.</>,
        ]}
      />

      <Section id="what-a-policy-is" title="What policies decide">
        <P>
          The files say what your supply chain is: who delivers what, and how much customers buy. Policies say
          what you do with it.
        </P>
        <DocTable
          head={["Stage", "Decides", "Example"]}
          rows={[
            [
              <DocLink key="s" to="supplier-stage">1 Supplier</DocLink>,
              "Who delivers each material, when you order, how much stock you keep",
              "Keep 28 days of safety stock of control boards",
            ],
            [
              <DocLink key="p" to="plant-stage">2 Focal plant</DocLink>,
              "How much the plant can make, and whether finished goods wait on the shelf",
              "The plant makes at most 150 units a week",
            ],
            [
              <DocLink key="c" to="customer-stage">3 Customer</DocLink>,
              "How much each customer wants, and what happens when you cannot deliver",
              "Customers do not wait: a late order is a lost sale",
            ],
          ]}
        />
        <P>
          A fourth step, <strong>4 Run &amp; validate</strong>, checks everything and runs the model. It has its
          own page, <DocLink to="verify-your-inputs">Verify your inputs</DocLink>.
        </P>
      </Section>

      <Section id="precedence" title="Which value counts">
        <DocFigure id="resolution-order" />
        <P>
          An example. Your materials file says a control board costs 20. You type 25 in the column{" "}
          <strong>Cost</strong> and save. Runs now use 25. The file still says 20, and a new upload does not
          remove your 25. To go back, click the small arrow <strong>{"\u21BA"}</strong> in the cell and save
          again.
        </P>
        <Callout tone="note" title="Empty is not zero">
          <p>
            An empty cell means: use my file, or the standard value. A typed 0 means zero. For safety stock, 0
            days is a decision to keep none; an empty cell gives you the standard of 7 days.
          </p>
        </Callout>
        <P>
          The coloured marks in the grid show where each value came from.{" "}
          <DocLink to="where-a-number-came-from">Where a number came from</DocLink> explains them, and{" "}
          <DocLink to="when-a-value-is-missing">When a value is missing</DocLink> lists the standard values.
        </P>
      </Section>

      <Section id="which-settings-matter" title="Which settings to look at first">
        <P>
          The grid has many columns, and most can stay as they are. This is the disruption of the{" "}
          <DocLink to="your-first-project">tutorial</DocLink>, run again with one change at a time:
        </P>
        <DocTable
          caption="One change each. The chain needs 100 boards a week."
          head={["Change", "Delivered on time", "Lost sales"]}
          rows={[
            ["Nothing, as in the tutorial", "95.96%", "12,600"],
            ["Prod. capacity 80 instead of 150", "78.27%", "67,800"],
            ["Board supplier: Capacity 90 instead of 150", "84.46%", "48,480"],
            ["Boards: Safety stock 28 days instead of 0", "100%", "0"],
            ["Backorder on instead of off", "89.62%", "0, customers wait"],
            ["Boards: κ 8 weeks instead of 2", "99.42%", "1,800"],
            ["Boards: Policy type Base stock", "98.46%", "4,800"],
            ["Boards: Lead time 4 weeks instead of 1", "95.96%, but 8 weeks to recover, not 5", "12,600"],
            ["MOQ 500, Cost 25, Holding 0.4 or Reliability 0.2", "95.96%", "12,600"],
          ]}
        />
        <P>So check in this order:</P>
        <Bullets
          items={[
            <>
              <strong>Capacity</strong> of the plant and of each supplier. It must be above the weekly need, or
              nothing else matters.
            </>,
            <>
              <strong>Safety stock</strong> and <strong>κ</strong>. They decide how long you last when a supplier
              fails.
            </>,
            <>
              <strong>Backorder</strong>. It decides whether a shortage costs you sales or makes customers wait.
            </>,
            <>
              <strong>Lead time</strong>. The longer it is, the longer the chain needs to recover.
            </>,
          ]}
        />
      </Section>

      <Section id="replenishment" title="How materials are ordered">
        <P>
          Every material starts with the rule Min-max: when the stock falls below the level <strong>s</strong>,
          the run orders up to the level <strong>S</strong>. You do not have to type either number. The run works
          them out from the weekly need, the lead time, the weeks of coverage κ and the safety stock. There are
          four other rules; <DocLink to="policy-types">Policy types</DocLink> says when to use which.
        </P>
      </Section>

      <Section id="worked-response" title="Try it: does more stock help?">
        <P>
          Testing a policy always works the same way: change one thing, run it against the same trouble, and
          compare. In the tutorial, the last part does this with a safety stock of 28 days.
        </P>
        <DocTable
          caption="The same disruption, before and after."
          head={["", "Without safety stock", "With 28 days"]}
          rows={[
            ["Delivered on time", "95.96%", "100%"],
            ["Lost sales", "12,600", "0"],
            ["Money tied up in stock, on average", "4,425", "15,940"],
            ["Cost of holding the extra stock", "0", "2,400"],
          ]}
        />
        <P>
          The extra stock costs 2,400 a year and saves 12,600 in this one disruption. Whether it is worth it
          depends on how often you expect such a disruption. The steps are in{" "}
          <DocLink to="your-first-project#buffer">Your first project</DocLink>.
        </P>
      </Section>

      <Section id="save" title="Save your changes, then keep a version">
        <Steps
          steps={[
            {
              title: "Type",
              where: "Policies",
              body: <>A cell you changed gets a black mark. It is only on your screen so far.</>,
            },
            {
              title: "Save changes",
              where: "above the grid",
              body: (
                <>
                  Choose <strong>Save changes</strong>. The project now uses the new values, for everyone who
                  works in it.
                </>
              ),
              check: <>a message such as “Saved 1 line(s)”, and a purple mark in the cell.</>,
            },
            {
              title: "Save model version",
              where: "Above the grid, box A: Model version",
              body: (
                <>
                  Choose <strong>Save model version</strong> and give it a name you will recognise. This keeps a
                  copy you can come back to. A run also makes one by itself.
                </>
              ),
              check: <>“Simulation model version saved”.</>,
            },
          ]}
        />
        <P>
          <DocLink to="policy-versions-and-presets">Policy versions</DocLink> explains how to go back to an
          older version. A <strong>Validated Model</strong> is one step further: it fixes a version together with
          the data and the checks you did; see <DocLink to="model-validation">Model validation</DocLink>.
        </P>
      </Section>

      <Section id="many-rows" title="Change many rows at once">
        <P>
          The menu <strong>Excel</strong> above the grid writes the policies of the stage you are looking at into a
          workbook (<strong>Export</strong>) and reads it back (<strong>Import</strong>). Each sheet has a line{" "}
          <Term>default</Term>, the standard value for every row, and one line for each row you changed.
        </P>
        <Callout tone="warning" title="Importing deletes some of what you typed">
          <p>
            The workbook does not contain every column. An import deletes the values you typed in the missing
            ones, even if you did not touch the file: Cost, MOQ, Capacity, Reliability, Lead time and Initial
            stock on the Supplier stage, everything on the Focal plant stage, Priority and Service target on the
            Customer stage. The workbook of the Supplier stage also holds the rows of your plant, so importing it
            deletes on both stages. Save a model version first.
          </p>
        </Callout>
        <P>
          There is a safe use. To change a standard value for all rows, for example κ, delete all lines except{" "}
          <Term>default</Term>, change that line and import the file. Your other values then stay as they are.
        </P>
      </Section>

      <Section id="other-controls" title="Other buttons and tabs">
        <P>You can leave all of these alone. This is what they do.</P>
        <Defs
          items={[
            {
              term: "Apply prefill",
              def: "Saves what the grid suggests by itself, for example the main supplier of a material. You do not need it, because the checks accept a suggestion as it is. Save your own changes first: the button throws away what you typed, but did not save, in Cost, Capacity and every other column that starts from your files.",
            },
            {
              term: <>“7 folded · 8/15”</>,
              def: "Seven columns are hidden so that the table fits your screen. Click these words to see all columns; the table then scrolls sideways.",
            },
            { term: "Planning unit", def: "Always week. Day and month cannot be chosen." },
            {
              term: "Guide",
              def: "A second tab of the page, with an overview of the stages and rules. It still recommends ready-made presets, which no longer exist.",
            },
            {
              term: "Data map",
              def: "A third tab, for specialists. It lists for every column where a change is stored and whether a run reads it.",
            },
          ]}
        />
      </Section>

      <Section id="what-reaches-the-engine" title="What a run does not read">
        <Bullets
          items={[
            <>
              Cells marked <Term>not simulated</Term> or <Term>pending</Term>: <strong>Mode</strong> and{" "}
              <strong>Cost / km</strong> on the Supplier stage, <strong>Primary</strong> and{" "}
              <strong>Sourcing firm</strong> on the Customer stage.
            </>,
            <>
              <strong>Reliability</strong>. A run receives it, but no rule uses it.
            </>,
            <>
              The cost of ordinary stock. <strong>Holding</strong> is charged on the safety stock only. The stock
              you order for κ costs nothing in the results, although it fills your store.
            </>,
            <>
              Production steps inside the plant. A run has one plant with one production step;{" "}
              <DocLink to="known-limits#model-limits">Known limits</DocLink> has the details.
            </>,
          ]}
        />
      </Section>

      <Section id="next" title="Next">
        <RelatedCards slugs={["supplier-stage", "verify-your-inputs"]} />
      </Section>
    </>
  );
}
