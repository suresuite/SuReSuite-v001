// §6.3 section 12 — the sheet `reproducibility` and how a run is repeated from it.
//
// Checked by doing it: the tutorial's run "Board disruption" was exported, and the Python
// lines on this page, with the values from its `run_meta`, gave the same results (fill rate
// 0.9596, revenue 299,400, lost sales 12,600, stock value 4,425, recover 5, survive 2).
//
// THE VERDICT LINE IS WRONG AT THE MOMENT and the page says so: `assembleRunRecord.ts`
// asks for `dataset_versions.schema_version`, a column that does not exist, so
// `dataset.hash_schema_version` is missing in every record. Delete the section `verdict`
// when that is repaired.
//
// Sources: src/lib/trust/reproducibilityRecord.ts (the entries and the verdict),
// src/lib/policies/verifiableExports.ts (`run_meta`), python/suresuite/local.py.

import {
  Bullets,
  Callout,
  Code,
  Defs,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";

const PYTHON = `import suresuite as ss

api = ss.connect(api_key="sk_…")            # your own key
project = "2d2e57f0-…"                      # project_id
ss.install_engine(api, version="scsim-0.8.3+e04ac1c45198")   # code_version
data = ss.dataset(api, project, "5843632c-…")    # dataset_version_id
policy = ss.policy(api, project, "e35ce988-…")   # policy_version_id

run = ss.simulate(
    data, policy,
    project_model=api.project(project)["supply_chain_model"],
    seed=1, replications=3, horizon_days=455,
    warmup_mode="manual", warmup_days=56,
    disruptions=[{"target": "supplier:S-BOARD", "target_type": "node",
                  "start_day": 112, "duration_days": 28,
                  "magnitude_pct": 80}],    # disruption_schedule
)
print(ss.kpi_table(run["run"]))`;

export default function ReproducibilityRecord() {
  return (
    <>
      <DocPageTitle slug="reproducibility-record" />

      <InShort
        items={[
          "The last sheet of the results file lists what a result depends on: data, policies, scenario, random numbers and engine.",
          "Somebody who uses the same five gets exactly the same numbers.",
          "Its first lines say “NOT reproducible” at the moment. That is a fault of the application, not of your run.",
        ]}
      />

      <Section id="where" title="Where to find it">
        <P>
          Download the results of a run as described in{" "}
          <DocLink to="verifiable-exports#where">Verifiable exports</DocLink> and open the sheet{" "}
          <Term>reproducibility</Term>. The workbook of the{" "}
          <DocLink to="per-item-time-series#the-explorer">Inventory explorer</DocLink> has the same list on its first
          sheet.
        </P>
      </Section>

      <Section id="what-it-would-be" title="What it lists">
        <P>These are the entries that decide the numbers, with the values of the tutorial's run “Board disruption”.</P>
        <Defs
          items={[
            {
              term: "Dataset hash",
              def: (
                <>
                  <Term>359bbc07…</Term>. A code calculated from your data. Change one number and the code is another
                  one.
                </>
              ),
            },
            {
              term: "Policy hash",
              def: (
                <>
                  <Term>1cdf6219…</Term>. The same for all policy settings.
                </>
              ),
            },
            {
              term: "Root seed",
              def: (
                <>
                  <Term>1</Term>. The start of the <DocLink to="seeds-replications-confidence#seeds">random numbers</DocLink>.
                </>
              ),
            },
            {
              term: "Disruption schedule",
              def: (
                <>
                  <Term>1 event(s)</Term> and a code. The event itself is in the sheet <Term>run_meta</Term>.
                </>
              ),
            },
            {
              term: "Engine version (worker)",
              def: (
                <>
                  <Term>scsim-0.8.3+e04ac1c45198</Term>. Another version can give other numbers. See{" "}
                  <DocLink to="engine-versions">Engine versions</DocLink>.
                </>
              ),
            },
          ]}
        />
        <P>
          Below them are the analyses that had been run for the project, and the known limits of the numbers.
        </P>
      </Section>

      <Section id="verdict" title="Why it says “NOT reproducible”">
        <P>
          Every file says at the moment: “NOT reproducible: 1 required binding(s) missing
          (dataset.hash_schema_version).” A binding is one entry of the list, something that the result depends on. The
          missing one is the number of the method by which the code of your data was calculated. The application looks for
          it in the wrong place.
        </P>
        <P>
          The number itself is not lost. It is in the data file, sheet <Term>_meta</Term>, row{" "}
          <Term>Snapshot schema_version</Term>.
        </P>
        <Bullets
          items={[
            <>
              If this is the only entry with “MISSING (required)”, your record is complete.
            </>,
            <>If another entry is missing, the last column says why. The run is then usually an old one.</>,
            <>“MISSING (recommended)” does not matter for repeating the run.</>,
          ]}
        />
      </Section>

      <Section id="what-to-do" title="Repeat a run">
        <P>
          <strong>In the application:</strong> open the scenario in the Simulation Lab and choose <strong>Run</strong>.
          If nothing has changed, you get the stored result. If your data or policies have changed since, a scenario
          that belongs to a <DocLink to="model-validation">Validated Model</DocLink> offers{" "}
          <strong>Run validated versions</strong>. The application always uses the current engine.
        </P>
        <P>
          <strong>On another computer:</strong> use the <DocLink to="python-library#install">Python library</DocLink> with
          the values from <Term>run_meta</Term>. This also works with an older engine. You need a{" "}
          <DocLink to="getting-an-api-key">key</DocLink> that may read data and policies.
        </P>
        <Code>{PYTHON}</Code>
        <P>For the tutorial this prints a fill rate of 0.9596 and lost sales of 12,600, as in the exported file.</P>
        <P>
          <strong>A group without an account:</strong> <DocLink to="getting-an-api-key#creating-one">create a key</DocLink>{" "}
          only for them, with the rights <Term>read:data</Term> and <Term>read:policies</Term>, only for this project, and
          with a last day. Send it separately from the file, and{" "}
          <DocLink to="getting-an-api-key#losing-one">revoke it</DocLink> when they are done. The Excel files alone are not
          enough: they are made for reading and checking, and the library cannot load them.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="When the numbers differ">
        <QA
          items={[
            {
              q: "The scenario has a response, or a change in customer demand",
              a: (
                <>
                  The file names neither the responses nor the changes in demand that you chose in stage 2 of the
                  Simulation Lab. Tell the other person which ones you used. In Python you find them with <Term>api.scenarios(project)</Term> under{" "}
                  <Term>recovery_overrides</Term>, and pass them on as <Term>recovery_overrides=…</Term>.
                </>
              ),
            },
            {
              q: "The scenario was changed after the run",
              a: (
                <>
                  The settings in <Term>run_meta</Term> are those of today. Compare the code of the disruption schedule
                  with that of an earlier file: if it is the same, the run was the same.
                </>
              ),
            },
            {
              q: "The engine is another one",
              a: (
                <>
                  Compare the engine version, then read on{" "}
                  <DocLink to="engine-versions">Engine versions</DocLink> whether the change concerns your model.
                </>
              ),
            },
            {
              q: "The averages differ a little",
              a: "The number of repeats is not the same. The first repeats are equal, the average is taken over more or fewer of them.",
            },
          ]}
        />
        <Callout tone="tip" title="For a paper or a decision that must last">
          <p>
            Keep the three exported files together, and choose <strong>Keep series</strong> beside the result. Then the
            weekly values are not deleted after 90 days.
          </p>
        </Callout>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["engine-versions", "verifiable-exports"]} />
      </Section>
    </>
  );
}
