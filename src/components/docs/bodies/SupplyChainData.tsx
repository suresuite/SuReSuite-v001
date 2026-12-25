// Section 4 — Supply Chain Data, the list of links the network views draw.
//
// Built by the database function `rebuild_supply_chain_lanes`, which a trigger on
// the four BOM and logistics tables starts. The rows on this page were read from the
// tutorial project; the second supplier and the missing customer row were tried in
// the same project and rolled back.

import {
  DocLink,
  DocPageTitle,
  DocTable,
  Defs,
  P,
  Provenance,
  QA,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

const code = (id: string) => <Term>{id}</Term>;

export default function SupplyChainData() {
  const t = refTable("supply_chain_data");

  return (
    <>
      <DocPageTitle slug="supply-chain-data" />

      <Section id="what-it-is" title="What this list is">
        <DocTable
          caption="The five links of the example project"
          head={["From", "To", "Per week"]}
          rows={[
            [code("P-CONTROL"), code("C-ASSEMBLY"), "100"],
            [code("M-BOARD"), code("P-CONTROL"), "100"],
            [code("M-CASE"), code("P-CONTROL"), "200"],
            [code("S-BOARD"), code("M-BOARD"), "100"],
            [code("S-CASE"), code("M-CASE"), "200"],
          ]}
        />
        <P>
          Read it from the customer back to the supplier. The customer takes 100 control units per week. Each one needs 2
          housings, so the plant needs 200 housings per week. S-CASE is the only supplier of housings, so all 200 come from
          there.
        </P>
        <P>
          The <DocLink to="product-level-network">Product-Level view</DocLink> draws this list: one line per link, with the
          weekly amount on it. If your recipe has several levels, the parts in between are left out here.{" "}
          <DocLink to="multi-tier-data">Multi-Tier Data</DocLink> has them.
        </P>
        <P>
          You never edit this list. The application builds it again whenever you change the BOM, the inbound or the outbound
          file. If a number looks wrong, correct the file it comes from.
        </P>
      </Section>

      <Section id="two-suppliers" title="When a material has two suppliers">
        <P>
          Say S-CASE also offers control boards: 300 per week, next to the 100 per week of S-BOARD. Together they offer 400,
          so S-BOARD has a share of 25% and S-CASE has 75%. The plant still needs only 100 boards.
        </P>
        <DocTable
          caption="Boards per week, with two suppliers"
          head={["From", "In your file", "Share", "Per week"]}
          rows={[
            [code("S-BOARD"), "100", "25%", "25"],
            [code("S-CASE"), "300", "75%", "75"],
          ]}
        />
        <P>
          So the number on a supplier&apos;s line is not the volume in your file. It is what the plant needs, divided in the
          same proportion as the volumes in your file.
        </P>
        <P>
          <strong>A simulation does not use these shares.</strong> In a run, one supplier gets all the orders:{" "}
          <DocLink to="inbound-logistics#what-reads-it">the cheapest one</DocLink>, unless you choose another. If the run
          should split them too, <DocLink to="supplier-stage#split">switch that on</DocLink>.
        </P>
      </Section>

      <Section id="the-three-numbers" title="The three numbers of a link">
        <P>You meet these names in an export or through the programming interface. Two of them change with the kind of link.</P>
        <Defs
          items={[
            {
              term: <Term>weighted</Term>,
              def: "The amount per week. It is the number on the line.",
            },
            {
              term: <Term>sourcing_ratio</Term>,
              def: "The share, from 0 to 1. For a supplier: its part of all the volume offered for this material. For a customer: its part of all sales of this product. For a recipe line it is always 1.",
            },
            {
              term: <Term>material_consumption_rate</Term>,
              def: "For a recipe line: how much of the material one finished product needs. For a supplier or a customer: the volume in your file, per week.",
            },
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "The line of a supplier shows 0.",
              a: (
                <>
                  Nobody needs this material. Either no recipe names it, or its product has no row in the{" "}
                  <DocLink to="outbound-logistics">outbound file</DocLink>. Compare the spelling of the codes first.
                </>
              ),
            },
            {
              q: "A finished product and its recipe are missing.",
              a: "The product has no row in the outbound file. Without a customer there is no demand to pass down, so its recipe lines are left out.",
            },
            {
              q: "The number is not the one I typed.",
              a: (
                <>
                  All amounts here are per week. 100 per month become 23 per week. See{" "}
                  <DocLink to="units-and-time-periods">Units and time periods</DocLink>. If the material has two suppliers, see
                  the example above.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["product-level-network", "multi-tier-data"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/supply_chain_data.contract.yaml, joined to the schema" />
    </>
  );
}
