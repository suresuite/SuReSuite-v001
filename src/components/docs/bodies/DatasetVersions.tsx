// Section 4 — Dataset Versions: the frozen copies a run reads.
//
// Checked in the tutorial project: seven uploads gave the numbers 1 to 7; a capacity
// changed to 160 gave 8, and back to 150 gave 7 again; a changed name gave no new number
// (all rolled back). Who makes a copy: the trigger `ingest_runs_graph_version`,
// `capture_graph_version` (deep-tier upload), `combine_project_into_supply_chain`,
// dispatch.ts, the exports and the API, all through `snapshot_dataset`.

import {
  Bullets,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  DocTable,
  P,
  Prose,
  Provenance,
  QA,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

export default function DatasetVersions() {
  const t = refTable("dataset_versions");
  const hashes = t.columns.filter((c) => c.name.startsWith("hash_") || c.name === "graph_hash");

  return (
    <>
      <DocPageTitle slug="dataset-versions" />

      <Section id="why" title="What a version is">
        <P>
          A version is a complete copy of the data in your project at one moment. Each one has a number. In the{" "}
          <DocLink to="your-first-project">tutorial</DocLink> you upload seven files, so you get the versions 1 to 7, and
          version 7 is the complete example.
        </P>
        <P>
          Every run reads one version and remembers which. If you upload new prices tomorrow, today&apos;s result does not
          change, and it still belongs to today&apos;s prices.
        </P>
        <P>
          Your policies are not part of it. They have{" "}
          <DocLink to="policy-versions-and-presets">versions of their own</DocLink>. A result needs both, plus the scenario
          and the <DocLink to="engine-versions">engine version</DocLink>.
        </P>
      </Section>

      <Section id="when" title="When the application makes one">
        <P>You have nothing to do. The application makes a version</P>
        <Bullets
          items={[
            <>when you promote an upload,</>,
            <>when you upload a deep-tier network,</>,
            <>when you start a run or export your data, if something has changed since the last version.</>,
          ]}
        />
        <DocTable
          caption="What gives a new number"
          head={["You do this", "Result"]}
          rows={[
            ["Change the capacity of S-BOARD from 150 to 160", "Version 8"],
            ["Change it back to 150", "Version 7 again"],
            ["Upload the same file once more", "Version 7, nothing changed"],
            ["Give S-BOARD another name", "Version 7, no calculation reads names"],
          ]}
        />
      </Section>

      <Section id="where" title="Where you see it">
        <Defs
          items={[
            {
              term: "In the network views",
              def: (
                <>
                  A line such as <Term>Process graph v5 · 81464f0 · metrics computed 09:44 · reused</Term>. It says: this view
                  shows version 5 of its data, and the figures were calculated at 09:44. The badge beside it says{" "}
                  <strong>Analysis current</strong> or <strong>Analysis needs recalculation</strong>. On the Product-Level
                  page, click <strong>Analytics</strong> first, the button with the small bars.
                </>
              ),
            },
            {
              term: "In Policies › Run & validate",
              def: (
                <>
                  Under <strong>Verification</strong>, after the word <strong>Dataset</strong>: <Term>359bbc07</Term> and{" "}
                  <strong>up to date</strong>, or <strong>changed since snapshot</strong> if you changed something since the
                  last version.
                </>
              ),
            },
            {
              term: "In the Simulation Lab",
              def: (
                <>
                  In the name of the <DocLink to="model-validation">Validated Model</DocLink>, for example{" "}
                  <Term>2026Q4 - Data 20261225-7 - Policy 20261225</Term>. <Term>20261225-7</Term> is the seventh version of
                  the simulation&apos;s data on 25 December 2026.
                </>
              ),
            },
            {
              term: "In an export",
              def: (
                <>
                  At the end of the file name, for example <Term>dataset-Tutorial-check-359bbc07.xlsx</Term>. See{" "}
                  <DocLink to="verifiable-exports">Verifiable exports</DocLink>.
                </>
              ),
            },
          ]}
        />
        <P>
          The letters and digits, such as <Term>359bbc07</Term>, are the start of a fingerprint of the data, called a{" "}
          <DocLink to="glossary#hash">hash</DocLink>. If two of them are equal, the data are equal.
        </P>
      </Section>

      <Section id="the-hashes" title="Why the numbers differ between screens">
        <P>
          In the tutorial project the Product-Level view shows version 7 and the Process-Level view version 5. That is right.
          Each view counts only the changes in the data it uses. The Process-Level view uses neither the materials file nor the
          customers file, so those two uploads gave it no new number.
        </P>
        <P>
          This helps you: when you change a price, the figures of the Process-Level view stay valid, and nothing has to be
          calculated again.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "I want to go back to an older version.",
              a: "No screen opens or restores one. Upload the older files again. When all values are as they were, you get the old number back.",
            },
            {
              q: <>The view says “unsaved” instead of a number.</>,
              a: "You changed a value in the application and nothing has made a version yet. The next run or export does.",
            },
            {
              q: "After an upload, the model says “data changed since validation → a run replays the validated data”.",
              a: (
                <>
                  The model belongs to an older version of the data, and its runs go on using that one. Beside the Run button
                  the same model is called “stale”. <DocLink to="model-validation#the-badge">Valid or stale?</DocLink> says
                  when to validate again.
                </>
              ),
            },
            {
              q: "Can I delete a version?",
              a: "No. The versions go when you delete the project.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["model-validation", "reproducibility-record"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Details title={`The ${hashes.length} fingerprints of a version`}>
        {hashes.map((c) => (
          <div key={c.name} id={c.name} className="scroll-mt-20">
            <Term>{c.name}</Term>
            <p className="text-[13px] leading-relaxed text-gray-600">
              <Prose text={c.meaning} />
            </p>
          </div>
        ))}
        <P>
          Each is a SHA-256 value. <Term>GET /projects/&#123;id&#125;/dataset-versions</Term> lists the versions of a project,
          and the same address with a version number returns the copy itself. See{" "}
          <DocLink to="endpoints-and-schemas">Endpoints and schemas</DocLink>.
        </P>
      </Details>

      <Provenance from="supabase/contract/dataset_versions.contract.yaml, joined to the schema" />
    </>
  );
}
