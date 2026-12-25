// Section 4 — Multi-Tier Data: the same links, with every level of the recipe.
//
// Built by `rebuild_supply_chain_lanes` from the four BOM and logistics files. Nothing
// from the deep-tier upload enters it, which is what this page used to say. The rows are
// the example with one sub-assembly (the recipe of `bom-multi-level`), computed in the
// tutorial project and rolled back.

import {
  Callout,
  DocLink,
  DocPageTitle,
  DocTable,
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

export default function MultiTierData() {
  const t = refTable("supply_chain_data_multi_tier");

  return (
    <>
      <DocPageTitle slug="multi-tier-data" />

      <Section id="what-it-is" title="What this list is">
        <P>
          Here is the example with one part in between: the plant paints each housing and calls the result{" "}
          <Term>A-SHELL</Term>. <DocLink to="bom-multi-level">BOM — multi level</DocLink> shows the file.
        </P>
        <DocTable
          caption="The six links of the example with one sub-assembly"
          head={["From", "To", "Per week", "Depth"]}
          rows={[
            [code("P-CONTROL"), code("C-ASSEMBLY"), "100", "0"],
            [code("M-BOARD"), code("P-CONTROL"), "100", "1"],
            [code("A-SHELL"), code("P-CONTROL"), "200", "1"],
            [code("M-CASE"), code("A-SHELL"), "200", "2"],
            [code("S-BOARD"), code("M-BOARD"), "100", "2"],
            [code("S-CASE"), code("M-CASE"), "200", "3"],
          ]}
        />
        <P>
          <strong>Depth</strong> counts the steps down from the finished product to the start of the link. The product itself
          has depth 0 and a part that goes straight into it has depth 1. A supplier has the depth of its material plus one.
        </P>
        <P>
          The <DocLink to="process-level-network">Process-Level view</DocLink> draws this list. The application builds it from
          your BOM, inbound and outbound files and builds it again after every change. You never edit it.
        </P>
        <Callout title="“Multi-tier” means the levels of your recipe">
          <p>
            It does not mean the suppliers behind your suppliers. You upload those as a separate network, and the{" "}
            <DocLink to="firm-level-network">Firm-Level view</DocLink> shows them. See{" "}
            <DocLink to="deep-tier-nodes">Deep-Tier Nodes</DocLink>.
          </p>
        </Callout>
      </Section>

      <Section id="path-root" title="One part in two products">
        <P>
          If a part goes into two finished products, the list has two rows for it, one per product. The column{" "}
          <Term>path_root</Term> says which product a row belongs to. In a supplier&apos;s row it holds the material instead.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "A part shows no depth.",
              a: "The material is in no recipe, so there is no product to count from. Add it to the BOM or remove its supplier row.",
            },
            {
              q: "The view shows a part that a run leaves out.",
              a: (
                <>
                  The part has no parent in your file. This view places it under every product you sell. A run ignores the row.
                  Write the code of the parent, as <DocLink to="bom-multi-level#what-goes-wrong">BOM — multi level</DocLink>{" "}
                  explains.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-reads-it" title="Does a simulation use it?">
        <P>
          No. A run reads your files directly and multiplies the levels of the recipe itself. The result is the same as with a
          recipe of one level.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["process-level-network", "bom-multi-level"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/supply_chain_data_multi_tier.contract.yaml, joined to the schema" />
    </>
  );
}
