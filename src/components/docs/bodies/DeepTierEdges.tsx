// Section 3 — Deep-Tier Edges.
//
// The rows go straight into the table (`bulk_insert_network_edges`), so the
// columns are `DIRECT_UPLOADS.network_edges` joined to the contract's texts. The
// JSON block is the shape of `public/template/summary.json`, which was uploaded
// in the running application.

import {
  PageTitle, Section, P, Callout, Code, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function DeepTierEdges() {
  const t = refTable("network_edges");

  return (
    <>
      <PageTitle lead="One row per connection between two companies of the deep-tier network: who buys from whom. You upload it together with the nodes file.">
        Deep-Tier Edges
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <DocTable
          caption="The connections of the made-up network"
          head={["src_uid", "dst_uid", "relation_type", "relative_revenue", "depth", "direction"]}
          rows={[
            ["F-PLANT", "F-BOARD", "Supplier", "100000", "1", "suppliers"],
            ["F-PLANT", "F-CASE", "Supplier", "50000", "1", "suppliers"],
            ["F-BOARD", "F-CHIP", "Supplier", "30000", "2", "suppliers"],
            ["F-CASE", "F-STEEL", "Supplier", "20000", "2", "suppliers"],
          ]}
          verbatimHead
        />
        <P>
          Read the third row like this: the board supplier buys from the chip maker, and this business is
          worth 30,000. <Term>src_uid</Term> is always the company nearer to you, and{" "}
          <Term>dst_uid</Term> the one behind it. Both codes must be in the{" "}
          <DocLink to="deep-tier-nodes">nodes file</DocLink>.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "Every connection appears twice.",
              a: (
                <>
                  The project already held these connections. An upload adds them again instead of replacing
                  them. Delete the old ones first, then upload both files:{" "}
                  <DocLink to="correcting-data">Correcting data</DocLink>.
                </>
              ),
            },
            {
              q: "A connection is missing on the page.",
              a: "One of its two codes is not in the nodes file, or it is spelled differently there. Nothing tells you.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
        <Callout title="The Template button gives you the nodes file only">
          <p>
            In the upload panel, the button <strong>Template</strong> downloads{" "}
            <Term>nodes.csv</Term>. Get the edges template from this page.
          </p>
        </Callout>
      </Section>

      <Section id="json" title="One JSON file instead of two CSV files">
        <P>
          Choose <strong>JSON File (single combined file)</strong> in the panel when your network comes
          from another system. The file holds both lists, with the same names as the columns above:
        </P>
        <Code>{`{
  "nodes": [
    { "uid": "F-PLANT", "name": "Assembly", "depth": 0, "is_seed": true },
    { "uid": "F-BOARD", "name": "Board supplier", "depth": 1, "is_seed": false }
  ],
  "edges": [
    { "src_uid": "F-PLANT", "dst_uid": "F-BOARD", "relative_revenue": 100000 }
  ]
}`}</Code>
        <P>
          <a href="/template/summary.json" download className="docs-link">
            Download summary.json
          </a>
          , a complete example with the five made-up companies.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["firm-level-network", "network-science-metrics"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/network_edges.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
