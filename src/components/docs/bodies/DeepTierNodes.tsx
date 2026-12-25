// Section 3 — Deep-Tier Nodes.
//
// The rows go straight into the table (`bulk_insert_network_nodes`), so the
// columns are `DIRECT_UPLOADS.network_nodes` joined to the contract's texts. The
// five companies are made up; they are the ones in `public/template/summary.json`
// and were uploaded, drawn and uploaded a second time in the running application.

import {
  PageTitle, Section, P, Bullets, DocTable, QA, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { ForTechnicalReaders, TemplateHeaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function DeepTierNodes() {
  const t = refTable("network_nodes");

  return (
    <>
      <PageTitle lead="One row per company in the network behind your direct suppliers. The firm-level page draws this network. A simulation does not read it.">
        Deep-Tier Nodes
      </PageTitle>

      <Section id="before-you-start" title="Before you start">
        <Bullets
          items={[
            <>
              <strong>Switch the deep tier on.</strong> The upload tab{" "}
              <strong>Deep Tier Network</strong> appears only when the project uses it. On the project
              card, choose <strong>More actions</strong>, then <strong>Edit project</strong>, and switch{" "}
              <strong>Enable Deep Tier Network Analysis</strong> on.
            </>,
            <>
              <strong>Prepare both files.</strong> This file lists the companies. The{" "}
              <DocLink to="deep-tier-edges">edges file</DocLink> says who buys from whom. The panel takes
              the two together.
            </>,
          ]}
        />
      </Section>

      <Section id="what-it-is" title="What this file is">
        <DocTable
          caption="A made-up network behind the example's two suppliers"
          head={["uid", "name", "depth", "country", "is_seed"]}
          rows={[
            ["F-PLANT", "Assembly", "0", "Germany", "true"],
            ["F-BOARD", "Board supplier", "1", "Poland", "false"],
            ["F-CASE", "Case supplier", "1", "Czechia", "false"],
            ["F-CHIP", "Chip maker", "2", "Taiwan", "false"],
            ["F-STEEL", "Steel mill", "2", "Austria", "false"],
          ]}
          verbatimHead
        />
        <P>
          Your own company comes first: <Term>depth</Term> 0 and <Term>is_seed</Term> true. A company
          you buy from directly has depth 1, its suppliers have depth 2, and so on. The file can hold
          more about each company, such as its industry and revenue.
        </P>
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <P>
          When an upload works, the panel closes. When it stays open, nothing was saved, and the
          application shows no message. These are the usual reasons:
        </P>
        <QA
          items={[
            {
              q: "The project already holds these companies.",
              a: (
                <>
                  A second upload of the same <Term>uid</Term> fails. Delete the old network first: on the
                  project card, click <strong>View data</strong>, open the tab{" "}
                  <strong>Deep Nodes</strong> and click the red bin. Do the same on the tab{" "}
                  <strong>Deep Edges</strong>.{" "}
                  <DocLink to="correcting-data">Correcting data</DocLink> shows it step by step.
                </>
              ),
            },
            {
              q: "Two rows of the file have the same uid.",
              a: "Each code may appear once.",
            },
            {
              q: "The project is not yours.",
              a: "Only the person who created the project, or an account with the role Admin, can store a network. An invited editor cannot.",
            },
            {
              q: "Every company sits in the middle, next to your plant.",
              a: "The column depth is blank. The firm-level page draws a company without a depth as the plant.",
            },
          ]}
        />
      </Section>

      <Section id="template" title="The template">
        <TemplateHeaders table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["deep-tier-edges", "firm-level-network"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/network_nodes.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
