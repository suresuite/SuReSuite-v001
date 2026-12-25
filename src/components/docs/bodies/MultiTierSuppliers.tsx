// Section 3 — Multi-Tier Suppliers.
//
// The table exists, two pages read it, and nothing in the application writes it
// (§4 D58): the one writer, `bulk_insert_multi_tier_supply_chain`, has no caller,
// and `delete_project_dataset('all')`, which would empty it, has none either.
// `supabase/rehearsal/240` §6 holds the readers. So the page says it is empty and
// sends the reader to the feature that works.

import { PageTitle, Section, P, RelatedCards, DocLink, Provenance } from "@/components/docs/prose";
import { DatabaseRules, SuppliedAndComputed } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function MultiTierSuppliers() {
  const t = refTable("multi_tier_supply_chain");

  return (
    <>
      <PageTitle lead="You cannot fill this table: there is no file for it and no screen that writes it. To load the suppliers behind your suppliers, use the deep-tier network.">
        Multi-Tier Suppliers
      </PageTitle>

      <Section id="what-it-would-be" title="Why the page exists">
        <P>
          The database holds a table for connections between suppliers, with a tier for each. It was
          planned as an upload, and that upload was never built. The application still asks for the table
          when you open the Policies page and the Simulation Lab, and gets nothing back. So you may meet
          its name in a list of tables or in an export.
        </P>
        <P>
          The feature that does this job is the deep-tier network. It has{" "}
          <DocLink to="deep-tier-nodes">a file for the companies</DocLink>,{" "}
          <DocLink to="deep-tier-edges">a file for their connections</DocLink> and a page that draws
          them.
        </P>
      </Section>

      <Section id="columns" title="The columns of the empty table">
        <P>
          Blank means blank here: no screen and no calculation puts another value in place of an empty
          cell.
        </P>
        <SuppliedAndComputed table={t} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["deep-tier-nodes", "firm-level-network"]} />
      </Section>

      <DatabaseRules table={t} />

      <Provenance from="supabase/contract/multi_tier_supply_chain.contract.yaml, joined to the schema" />
    </>
  );
}
