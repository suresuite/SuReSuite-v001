// §6.3 section 12 — the three Excel files that let somebody check a result.
//
// Checked against files exported from the tutorial project: `run-results-…` and
// `dataset-…` from the panel VERIFIABLE EXPORTS, and `simulation-input-…` built by the
// same code (`engineInputWorkbook.ts`) from the stored versions. The three sums on this
// page were recomputed from the exported sheets.
//
// Sources: useVerifiableExports.tsx, VerifiableExportsSection.tsx, verifiableExports.ts,
// engineInputExport.ts, usePolicies.tsx (`exportVersion`).

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";

export default function VerifiableExports() {
  return (
    <>
      <DocPageTitle slug="verifiable-exports" />

      <InShort
        items={[
          "Three Excel files let somebody check your result without an account: what went in, what the engine made of it, and what came out.",
          <>
            All three are under <strong>Policies</strong> › <strong>History</strong>.
          </>,
          "The files carry a code for the data. The same code in two files means the same data.",
        ]}
      />

      <Section id="where" title="Download the files">
        <Steps
          steps={[
            {
              title: "Open the history",
              where: "Policies › History (on a phone: Version history)",
              body: (
                <>
                  The panel <strong>Model version history</strong> opens. The box{" "}
                  <strong>Verifiable exports</strong> is at the top, your saved versions are below it.
                </>
              ),
            },
            {
              title: "The results",
              body: (
                <>
                  Open the list “Pick a completed run…”. It shows the scenario, the time and the number of repeats of
                  your last 25 runs. Choose one, then <strong>Export results</strong>.
                </>
              ),
              check: "“Run results exported”, and a file run-results-….xlsx.",
            },
            {
              title: "The data",
              body: (
                <>
                  Choose <strong>Export dataset (graph_hash-stamped)</strong>. The graph_hash is a{" "}
                  <DocLink to="glossary#hash">code for your data</DocLink>: it changes as soon as one value changes, and it
                  is written into the file. The file has the data of <strong>today</strong>, so export it before you upload
                  something new.
                </>
              ),
              check: "“Dataset exported (graph_hash 359bbc07…)”. The file name ends with the same eight characters.",
            },
            {
              title: "What the engine received",
              body: (
                <>
                  Choose <strong>Export</strong> beside the policy version your run used. The first time your browser
                  loads the engine, which takes about 20 seconds.
                </>
              ),
              check: "“Exported: exactly what the engine receives for this version”, and a file simulation-input-….xlsx.",
            },
          ]}
        />
      </Section>

      <Section id="the-three" title="What is in them">
        <Defs
          items={[
            {
              term: "Results (run-results-….xlsx)",
              def: (
                <>
                  <Term>run_meta</Term> says which data, policies, scenario and engine the run used.{" "}
                  <Term>aggregate_kpis</Term> has the averages, <Term>replication_kpis</Term> one row per repeat, and
                  each <Term>series_…</Term> sheet one row per week. The last sheet is the{" "}
                  <DocLink to="reproducibility-record">reproducibility record</DocLink>.
                </>
              ),
            },
            {
              term: "Data (dataset-….xlsx)",
              def: (
                <>
                  One sheet per input table. <Term>_provenance</Term> says which uploaded file and which line each row
                  came from. <Term>_meta</Term> has the code of the data.
                </>
              ),
            },
            {
              term: "What the engine received (simulation-input-….xlsx)",
              def: (
                <>
                  The inputs and policies after all rules have been applied, with units. Open the sheet{" "}
                  <strong>Where values came from</strong> to see which numbers are yours and which are a default, and{" "}
                  <strong>Mapping notes</strong> for everything the engine replaced.
                </>
              ),
            },
          ]}
        />
        <Callout tone="note" title="Before you send the files outside your company">
          <p>
            The sheet <Term>_provenance</Term> contains the email address of everybody who uploaded a file. The policy
            file names the person who saved the version.
          </p>
        </Callout>
      </Section>

      <Section id="the-idea" title="Check a result yourself">
        <P>
          Try it with the run <strong>Board disruption</strong> of the{" "}
          <DocLink to="your-first-project">tutorial</DocLink>. The run counts weeks 8 to 59. In the weekly sheets these
          are rows 10 to 61.
        </P>
        <Defs
          items={[
            {
              term: "Revenue",
              def: (
                <>
                  Open the sheet <Term>series_revenue_value</Term> and type <Term>=SUM(B10:B61)</Term> in a free cell. You
                  get 299,400.
                </>
              ),
            },
            {
              term: "Fill rate",
              def: (
                <>
                  Sheet <Term>series_fill_rate</Term>, <Term>=AVERAGE(B10:B61)</Term>. You get 0.9596, which is 95.96%.
                </>
              ),
            },
            {
              term: "Average material inventory (value)",
              def: (
                <>
                  Sheet <Term>series_on_hand_value</Term>, <Term>=AVERAGE(B10:B61)</Term>. You get 4,425.
                </>
              ),
            },
          ]}
        />
        <P>
          Column B is the first repeat, so you find the same three numbers in the first row of{" "}
          <Term>replication_kpis</Term>, under <Term>revenue</Term>, <Term>fill_rate</Term> and{" "}
          <Term>avg_on_hand_value</Term>. The average of all its rows is the number in <Term>aggregate_kpis</Term>.
        </P>
        <Bullets
          items={[
            <>
              <strong>The same data?</strong> <Term>graph_hash (SHA-256)</Term> must be equal in <Term>run_meta</Term>{" "}
              of the results and in <Term>_meta</Term> of the data.
            </>,
            <>
              <strong>Your fill rate differs?</strong> The average of the weeks is only right when the demand is the same
              every week. If your customers do not wait (<strong>Backorder</strong> off), divide{" "}
              <Term>revenue</Term> by <Term>demand_value</Term> in a row of <Term>replication_kpis</Term>: 299,400 ÷
              312,000 = 95.96%. If they wait, late deliveries are in the revenue but not in the fill rate. Then check the
              revenue only.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "The code of the data is not the one in the results",
              a: (
                <>
                  Your data changed after the run. Use <strong>Export</strong> beside the policy version instead: it
                  takes the data of the last run with that version. The{" "}
                  <DocLink to="python-library">Python library</DocLink> can read any older version of the data.
                </>
              ),
            },
            {
              q: <>The disruption in run_meta is not the one I simulated</>,
              a: (
                <>
                  <Term>run_meta</Term> shows the scenario as it is today. If you changed the scenario after the run,
                  the file has the new settings and the old results. Export right after the run, and make changes in a
                  copy (⧉) of the scenario.
                </>
              ),
            },
            {
              q: "The file does not say which responses were switched on",
              a: (
                <>
                  Right. It names the disruption, but not the responses, and not a change in customer demand. Put both into
                  the name of the scenario before you run it, or write them down beside the file.
                </>
              ),
            },
            {
              q: "My run is not in the list",
              a: (
                <>
                  The list has the last 25 finished runs of the project. For an older run use{" "}
                  <Term>export_run_workbook</Term> in the{" "}
                  <DocLink to="python-library#on-the-platform">Python library</DocLink>.
                </>
              ),
            },
            {
              q: <>“Could not export this version: Failed to fetch dynamically imported module …”</>,
              a: (
                <>
                  Your browser could not load the engine. Many company networks block its address. Ask your IT to allow{" "}
                  <Term>cdn.jsdelivr.net</Term>. The other two files do not need it.
                </>
              ),
            },
            {
              q: "The sheets series_… are missing",
              a: (
                <>
                  Weekly values are normally deleted after 90 days. Repeat the run, or choose{" "}
                  <strong>Keep series</strong> on the <DocLink to="reading-your-results#the-panels">Results</DocLink>{" "}
                  screen next time.
                </>
              ),
            },
            {
              q: "A column I uploaded is not in the data file",
              a: (
                <>
                  The data file leaves out production lead times, stock rules of finished goods, varying lead times,
                  demand per customer and product, and forecasts. All of them are in the simulation input file.
                </>
              ),
            },
            {
              q: "The buttons are grey",
              a: (
                <>
                  A line above them says that <strong>Export</strong> is not enabled for you. A super admin can change
                  that.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <P>
          The exports are on the <AppLink to="/policies">Policies</AppLink> screen.
        </P>
        <RelatedCards slugs={["reproducibility-record", "exporting-and-deleting"]} />
      </Section>
    </>
  );
}
