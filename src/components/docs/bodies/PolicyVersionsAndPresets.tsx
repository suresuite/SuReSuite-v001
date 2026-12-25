// Policies: versions. The slug keeps its old name so that links go on working; presets
// no longer exist in the application.

import {
  DocPageTitle, Section, P, Bullets, Callout, Steps, DocTable, QA, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";

export default function PolicyVersionsAndPresets() {
  return (
    <>
      <DocPageTitle slug="policy-versions-and-presets" />

      <Section id="why-version" title="What a version is">
        <P>
          A version is a copy of all your policies at one moment: the three stages and the standard values behind
          them. It never changes. A run keeps the version it used, so you can always see which decisions belong
          to a result.
        </P>
        <P>
          A version does not contain your files. They have versions of their own; see{" "}
          <DocLink to="dataset-versions">Dataset versions</DocLink>.
        </P>
      </Section>

      <Section id="versions" title="Save a version">
        <Steps
          steps={[
            {
              title: "Save what you typed",
              where: "Policies",
              body: (
                <>
                  Open <AppLink to="/policies">Policies</AppLink> and choose <strong>Save changes</strong>. If the
                  button is grey, everything is saved.
                </>
              ),
            },
            {
              title: "Save the version",
              where: "Above the grid, box A: Model version",
              body: (
                <>
                  Choose <strong>Save model version</strong>. Type a name under <strong>Label</strong>, and under{" "}
                  <strong>Notes</strong> why you made it. Choose <strong>Save</strong>.
                </>
              ),
              check: (
                <>
                  “Simulation model version saved”. The box shows the name with the mark <Term>Snapshot</Term>.
                </>
              ),
            },
          ]}
        />
        <P>
          A run and a validation save a version by themselves when there is none for your current policies. Those
          have names such as <Term>Policy 20261225</Term> or <Term>Run: Board disruption</Term>.
        </P>
      </Section>

      <Section id="going-back" title="Go back to an older version">
        <Steps
          steps={[
            {
              title: "Keep what you have",
              where: "Above the grid, box A: Model version",
              body: <>Save the current policies as a version first. Loading another one replaces them.</>,
            },
            {
              title: "Clear unsaved cells",
              where: "above the grid",
              body: (
                <>
                  If the button <strong>Revert</strong> is there, choose it. Otherwise cells you typed and did not
                  save stay in the grid, on top of the version you load.
                </>
              ),
            },
            {
              title: "Load the version",
              where: "History",
              body: (
                <>
                  Choose <strong>History</strong>, find the version and choose <strong>Load</strong>.
                </>
              ),
              check: <>“Model version loaded”, and the name of the version in the box.</>,
            },
          ]}
        />
        <Callout tone="warning" title="Load does not ask">
          <p>
            One click replaces all policies of the project, for everyone who works in it. There is no undo. Only a
            version you saved before brings the old state back.
          </p>
        </Callout>
      </Section>

      <Section id="what-a-version-holds" title="What you can do in the history">
        <DocTable
          head={["On screen", "What it does"]}
          rows={[
            [<strong key="1">Load</strong>, "Makes this version the current policies of the project"],
            [
              <strong key="2">Export</strong>,
              "Writes a workbook with exactly what the simulation receives for this version",
            ],
            [<strong key="3">+ notes</strong>, "Adds or changes the note. The policies stay as they are"],
            [<strong key="4">Delete</strong>, "Removes the version. The page asks first"],
            [<strong key="5">Select multiple</strong>, "Deletes several versions at once"],
            [
              <Term key="6">used by 2 runs · 1 model</Term>,
              "How many runs and Validated Models use this version. Such a version cannot be deleted",
            ],
            [
              <Term key="7">same policies saved 2×</Term>,
              "The same policies were saved under several names",
            ],
          ]}
        />
      </Section>

      <Section id="compare" title="Compare two versions">
        <P>
          There is no list of differences between two versions. Two things help:
        </P>
        <Bullets
          items={[
            <>
              Compare what they <em>do</em>. Run the same scenario with each version and open{" "}
              <strong>5 Compare</strong> in the Simulation Lab; see{" "}
              <DocLink to="experiments-and-comparison">Experiments &amp; comparison</DocLink>.
            </>,
            <>
              Compare what they <em>contain</em>. <strong>Export</strong> both and put the workbooks side by side.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>The mark <Term>unsaved changes</Term> stays after Save changes</>,
              a: (
                <>
                  It means that no version matches your current policies. Choose <strong>Save model version</strong>.
                </>
              ),
            },
            {
              q: <Term>These policies are already saved as … — no new version.</Term>,
              a: "Nothing has changed since that version, so none is needed. Use the one it names.",
            },
            {
              q: <Term>Can&apos;t delete — referenced by 2 run(s) and 1 model card(s)</Term>,
              a: "A run or a Validated Model needs this version as its record, so it stays.",
            },
            {
              q: <Term>You may not change policies on this project.</Term>,
              a: (
                <>
                  Your account does not have the right <strong>Edit Policies</strong>. A super admin can give it
                  to you; see <DocLink to="roles-and-capabilities#project-rights">what to ask for</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="presets" title="There are no presets">
        <P>
          The tab <strong>Guide</strong> on the Policies page still mentions ready-made presets. They have been
          removed. Start from the standard values and change what matters;{" "}
          <DocLink to="how-policies-work#which-settings-matter">How policies work</DocLink> says where to begin.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["model-validation", "dataset-versions"]} />
      </Section>
    </>
  );
}
