// Connectors, page 3: files or a connector.
//
// The connector's column of the table repeats, in a few words each, what the page
// "Reviewing and applying a sync" explains.

import { Bullets, DocLink, DocPageTitle, DocTable, P, RelatedCards, Section } from "@/components/docs/prose";

export default function CsvVsConnector() {
  return (
    <>
      <DocPageTitle slug="csv-vs-connector" />

      <Section id="what-each-covers" title="The two ways side by side">
        <span id="what-is-the-same" className="scroll-mt-20" />
        <span id="what-is-not" className="scroll-mt-20" />
        <DocTable
          caption="What a connector is written to do, next to what files do today."
          head={["", "CSV files", "Connector"]}
          rows={[
            ["Can be used", "Yes", "No"],
            ["Brings in", "The whole chain", "Code and name of products"],
            ["Before it writes", "Compares every value", "Counts the products"],
            ["Runs by itself", "Never", "Planned, does not work yet"],
            ["The original", "Your file is kept", "Not kept"],
            ["Who may write", "Checked in the database", "Checked on the screen only"],
          ]}
        />
        <P>
          Two kinds of file are stored at once, without a review: the <DocLink to="node-list">Node List</DocLink> and the{" "}
          <DocLink to="deep-tier-nodes">deep-tier files</DocLink>. The details about the connector are on{" "}
          <DocLink to="reviewing-a-sync">Reviewing and applying a sync</DocLink>.
        </P>
      </Section>

      <Section id="the-trade" title="Would a connector replace your files?">
        <P>
          No, not even when it works. Bills of materials, suppliers, purchase prices, sales and stock would still come as
          files, because the connector does not fetch them. So plan your work with files, and do not wait for the connector.
        </P>
      </Section>

      <Section id="a-routine" title="Make the files a routine">
        <Bullets
          items={[
            <>
              <strong>Export the same columns every time</strong>, in the same order. Then the names of the columns have to be
              changed only once: copy the first line of your last file.
            </>,
            <>
              <strong>Export all files on the same day.</strong> They describe one chain, and codes that are missing in one of
              them only show up at the <DocLink to="verify-your-inputs">check before a run</DocLink>.
            </>,
            <>
              <strong>Name one person</strong> who exports and uploads. The{" "}
              <DocLink to="dataset-versions">data versions</DocLink> show when the data changed, and each run keeps the version
              it used.
            </>,
            <>
              <strong>Look at your settings again after an upload.</strong> A value you typed on the Policies page stays, even
              if the file now holds a newer one: see{" "}
              <DocLink to="how-policies-work#precedence">which value wins</DocLink>.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["connecting-erp", "uploading-data"]} />
      </Section>
    </>
  );
}
