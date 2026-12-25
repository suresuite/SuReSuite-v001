// Section 3 — Inbound Logistics.
//
// Every column, unit, accepted value and blank-cell rule comes from
// `supabase/contract/inbound_logistics.contract.yaml` through
// `generated/reference.generated.ts`, and the rows come from the example file.
// The page adds what neither can say: what one row means, which columns belong
// together, what goes wrong, and what a run does with the rows.

import {
  PageTitle, Section, P, Bullets, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ExampleRows } from "@/components/docs/ExampleRows";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function InboundLogistics() {
  const t = refTable("inbound_logistics");

  return (
    <>
      <PageTitle lead="One row says that a supplier can deliver a material: at what price, how fast, and how much you buy. Every material in your bill of materials needs at least one row here.">
        Inbound Logistics
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <ExampleRows file="inbound_logistics.csv" />
        <P>
          Read the first row like this: supplier <Term>S-BOARD</Term> delivers material{" "}
          <Term>M-BOARD</Term>. You buy 100 units per week. A delivery takes 1 week. One unit costs
          20.
        </P>
        <P>
          Such a row is called a <DocLink to="glossary#lane">lane</DocLink>. A material you buy from
          two suppliers has two rows. What is true of a supplier whatever it delivers, such as how
          much it can ship in a week, belongs in the <DocLink to="suppliers">Suppliers</DocLink>{" "}
          file.
        </P>
        <DocFigure id="chain-shape" />
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns
          table={t}
          groups={[
            {
              title: "The lane",
              columns: ["supplier_id", "material_id", "volume", "time_unit", "lead_time", "lead_time_unit", "unit_price"],
            },
            {
              title: "How the delivery time varies",
              intro: "Leave these five blank when a delivery always takes the same time.",
              columns: ["lead_time_dist", "lead_time_cv", "lead_time_min", "lead_time_mode", "lead_time_max"],
            },
          ]}
        />
      </Section>

      <Section id="varying-lead-times" title="Delivery times that vary">
        <P>
          Choose a <DocLink to="glossary#demand-shape">shape</DocLink> in{" "}
          <Term>lead_time_dist</Term> and fill in what it needs:
        </P>
        <DocTable
          caption="What each delivery-time shape needs"
          head={["Shape", "Fill in", "The delivery time"]}
          rows={[
            [<Term key="s">deterministic</Term>, "nothing more", <>is always <Term>lead_time</Term></>],
            [
              <span key="s"><Term>normal</Term>, <Term>lognormal</Term>, <Term>gamma</Term></span>,
              <Term key="f">lead_time_cv</Term>,
              <>varies around <Term>lead_time</Term></>,
            ],
            [
              <Term key="s">triangular</Term>,
              <span key="f"><Term>lead_time_min</Term>, <Term>lead_time_mode</Term>, <Term>lead_time_max</Term></span>,
              "lies between the two limits, most often near the middle value",
            ],
            [
              <Term key="s">uniform</Term>,
              <span key="f"><Term>lead_time_min</Term>, <Term>lead_time_max</Term></span>,
              "lies anywhere between the two limits, each equally likely",
            ],
          ]}
        />
        <P>
          With <Term>triangular</Term> and <Term>uniform</Term>, the plant plans its orders with the
          average of the limits, not with <Term>lead_time</Term>. When a value a shape needs is
          missing, the upload still accepts the row. The run then uses a fixed delivery time and
          says so in its <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink>.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <Term>{'The file has no "lead_time" column, and inbound_logistics requires it.'}</Term>,
              a: "The heading is missing or spelled differently. Lead_time with a capital L does not count. The message lists the headings it found: compare them with the first line under “The template” below.",
            },
            {
              q: <Term>{'Row 2, column "unit_price": "20,50" is not a number.'}</Term>,
              a: "Write a decimal point and no currency sign: 20.50. The same rule holds for every number in every file.",
            },
            {
              q: <Term>{'Row 2, column "lead_time_unit": "fortnight" is not a period this system knows.'}</Term>,
              a: "Write day, week, month, quarter or year. For two weeks, write 2 in lead_time and week here.",
            },
            {
              q: <Term>{'Material "M-FRAME" has no supplier — assign one.'}</Term>,
              a: (
                <>
                  This one appears later, in the checks on the Policies page. The bill of materials
                  names a material that no inbound row delivers. Add a row for it, or correct the
                  spelling: <Term>M-Frame</Term> and <Term>M-FRAME</Term> are two different
                  materials.
                </>
              ),
            },
          ]}
        />
        <P>
          <DocLink to="uploading-data">Uploading data</DocLink> explains the messages every file can
          give.
        </P>
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="what-reads-it" title="What a run does with these rows">
        <Bullets
          items={[
            <>
              <strong>The cheapest supplier gets the orders.</strong> When two rows have the same
              price, the one with the shorter lead time does. You can choose another{" "}
              <DocLink to="glossary#main-supplier">main supplier</DocLink> on the{" "}
              <DocLink to="supplier-stage">Supplier stage</DocLink> of the Policies page. The application stores the
              choice the first time somebody opens that page and may edit it. From then on new prices do not change it:
              after an upload, check <strong>Primary</strong> there.
            </>,
            <>
              <strong>Delivery times count in whole weeks.</strong> 10 days become 1 week, and so
              does 1 day. The shortest is 1 week, the longest 51.
            </>,
            <>
              <strong>Volumes do not divide the orders.</strong> Buying 70 from one supplier and 30
              from another in this file does not split a run&apos;s orders 70 to 30: it buys
              everything from one of them. If you want the split,{" "}
              <DocLink to="supplier-stage#split">switch it on for the run</DocLink>. The volumes only
              decide how much weight each price gets when the material&apos;s cost is worked out from this
              file.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["suppliers", "units-and-time-periods"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/inbound_logistics.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
