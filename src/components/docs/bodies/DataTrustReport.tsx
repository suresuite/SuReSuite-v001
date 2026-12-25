// Checks and trust, page 2: the data trust report.
//
// Every message quoted here was read on the screen, for the example project and
// for a project with a corrected upload behind it. The numbers in the report are
// computed per project, so the page explains how to read them and prints none of
// its own.

import {
  DocPageTitle, Section, P, Defs, DocTable, QA, Steps, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";

export default function DataTrustReport() {
  return (
    <>
      <DocPageTitle slug="data-trust-report" />

      <Section id="what-it-answers" title="Open it">
        <Steps
          steps={[
            {
              title: "Select a scenario",
              where: "Simulation Lab",
              body: <>Without a selected scenario the Lab does not show the stage you need.</>,
            },
            {
              title: "Open the report",
              where: "3 Run › Pre-run check",
              body: (
                <>
                  Choose the link <strong>data trust report</strong>. The small mark to the left of it already gives
                  the short answer: “current”, “out of date”, “nothing computed” or “provenance unknown”. A new project
                  shows “provenance unknown”, and that is nothing to worry about: see{" "}
                  <a href="#the-one-that-changes-a-run" className="docs-link">Unknown</a> below.
                </>
              ),
              check: <>an area with the title “Data trust report” under the link.</>,
            },
          ]}
        />
        <P>
          The report only reads. It changes nothing, and a run does not need it.{" "}
          <strong>Download JSON</strong> saves it as a file.
        </P>
      </Section>

      <Section id="sections" title="What it shows">
        <Defs
          items={[
            {
              term: "The first line",
              def: (
                <>
                  The result in one sentence, for example “No blocking findings, but 7 computed row(s) describe an
                  older version of this dataset.” It is red when something stops a run.
                </>
              ),
            },
            {
              term: "Known limits",
              def: (
                <>
                  What the report cannot know. Some lines are true for every project, some count rows of yours. Read
                  them before you give a figure to someone else.
                </>
              ),
            },
            {
              term: "Per-table freshness",
              def: "For each list that the application calculated: how many rows still fit your present data.",
            },
            {
              term: "Latest analysis runs",
              def: (
                <>
                  When the network measures were last calculated, and whether they are out of date (
                  <Term>stale</Term>).
                </>
              ),
            },
            {
              term: "Ingest history",
              def: "Your last uploads. See below: this part is often empty although there were uploads.",
            },
          ]}
        />
      </Section>

      <Section id="the-one-that-changes-a-run" title="Out of date, or only unknown?">
        <DocTable
          head={["Column", "It means", "What to do"]}
          rows={[
            ["Current", "Calculated from the data you have now", "Nothing"],
            ["Out of date", "Calculated before your data changed", "Calculate it again"],
            ["Unknown", "The row does not say which data it came from. It may be right.", "Nothing, or calculate it again"],
            ["Typed", "You typed it. Your decisions do not go out of date.", "Nothing"],
          ]}
        />
        <P>
          Rows of <Term>node_list</Term>, <Term>network_nodes</Term>, <Term>network_summary</Term> and{" "}
          <Term>supply_chain_data</Term> feed the network pages only. A run does not read them.
        </P>
        <P>
          One line does concern your runs: <Term>policy_overrides</Term>. When a material has several suppliers, the
          application proposes the main one and stores it. If you upload new prices later, that choice stays. The
          report then says “2 policy override(s) were seeded from data this project no longer holds.” Look at{" "}
          <strong>Primary</strong> on the <DocLink to="supplier-stage">Supplier stage</DocLink> and check that it
          still names the supplier you want.
        </P>
      </Section>

      <Section id="cannot-compute" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“No server-side ingestion is recorded for this project.”</>,
              a: (
                <>
                  Your files are not lost. This line also appears after successful uploads, because the report cannot
                  read the list of uploads at the moment. To check that an upload arrived, look at your rows under{" "}
                  <strong>View data</strong> in the Project Manager.
                </>
              ),
            },
            {
              q: <>“This copy has no coverage section — ask for the “Data trust report” document to include it.”</>,
              a: (
                <>
                  The report in the Lab does not count how many values came from your files. Only a report made as a
                  file does, and <DocLink to="reports-and-files">that is switched off at the moment</DocLink>. For a
                  single value, look at the coloured mark in the policy grid:{" "}
                  <DocLink to="where-a-number-came-from">Where a number came from</DocLink>.
                </>
              ),
            },
            {
              q: <>“The data trust report could not be assembled”</>,
              a: (
                <>
                  The application could not read the state of the project. Load the page again. The missing report says
                  nothing about your data, good or bad.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["known-limits", "dataset-versions"]} />
      </Section>
    </>
  );
}
