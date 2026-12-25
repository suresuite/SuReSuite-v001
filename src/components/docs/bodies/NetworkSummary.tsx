// Section 4 — Network Summary: a table nothing fills.
//
// `bulk_insert_network_summary` is the only function that can write a row and it has no
// caller in src/ or supabase/functions/. The data viewer has a tab for the table and shows
// it only when a project holds a row.

import { DocLink, DocPageTitle, P, Provenance, RelatedCards, Section } from "@/components/docs/prose";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

export default function NetworkSummary() {
  const t = refTable("network_summary");

  return (
    <>
      <DocPageTitle slug="network-summary" />

      <Section id="what-it-is" title="An empty table">
        <P>
          The table was meant to hold one row per project: how many companies and links the deep-tier network has. No upload, no
          screen and no analysis writes it, so in your project it is empty. Nothing is missing because of that.
        </P>
        <P>
          The <DocLink to="firm-level-network">Firm-Level view</DocLink> counts the companies and links itself every time you
          open it. Use those numbers.
        </P>
        <P>
          If you see a tab <strong>Deep Summary</strong> under <strong>View data</strong>, the project holds an old row.
          Don&apos;t rely on it: it does not follow your data.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["firm-level-network", "deep-tier-nodes"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/network_summary.contract.yaml, joined to the schema" />
    </>
  );
}
