// Section 1 — How SuReSuite is designed (docs/PLAN.md §6.5).
//
// The six tiers as the journey of a reader's data, each with the screen that
// shows it, and the three laws with the places where they are not kept yet.
// Which server does what belongs to "System boundary".
//
// Checked: the review text and the Promote button in the upload panel; the two
// uploads without a review (node list, deep-tier network) in UploadWizard.tsx;
// the computed links rebuilt by a trigger on the four input tables; the badge
// "stale" of a Validated Model; and the missing caller check in
// supabase/functions/sim-command/index.ts.

import { Bullets, Defs, DocLink, DocPageTitle, InShort, P, RelatedCards, Section } from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function HowItIsDesigned() {
  return (
    <>
      <DocPageTitle slug="how-suresuite-is-designed" />
      <InShort
        items={[
          "A file you send changes nothing until you accept it.",
          "What you upload, what the application calculates, what you decide and what a run finds are kept apart.",
          "So you can always say which data and which rules stand behind a result.",
        ]}
      />

      <Section id="the-journey" title="Six tiers: from your file to your result">
        <P>
          A <DocLink to="glossary#tier">tier</DocLink> is a stage in the life of your data. It has nothing to do with the
          tiers of a supplier network.
        </P>
        <DocFigure id="tiers" />
        <Defs
          items={[
            {
              term: "0 · Landing",
              def: "Your file, exactly as you sent it. It is kept as evidence. No screen shows it again.",
            },
            {
              term: "1 · Staging",
              def: "The rows of the file, checked but not yet part of your project. You see them in the review after the upload, marked “staged — nothing has been written yet”.",
            },
            {
              term: "2 · Accepted inputs (canonical)",
              def: (
                <>
                  The data your project works with. A row gets here when you choose <strong>Promote</strong>. Amounts are now
                  stored per week and times in weeks. You see it under <strong>View data</strong>, and this is the place to{" "}
                  <DocLink to="correcting-data">correct a wrong number</DocLink>.
                </>
              ),
            },
            {
              term: "3 · Computed (derived)",
              def: "What the application calculates from tier 2: the links of your chain, the drawings on the network pages, the scores. If something is wrong here, correct tier 2.",
            },
            {
              term: "4 · Decisions",
              def: (
                <>
                  What you decide: <DocLink to="how-policies-work">policies</DocLink>,{" "}
                  <DocLink to="scenarios">scenarios</DocLink> and Validated Models. You see them on <strong>Policies</strong>{" "}
                  and in the <strong>Simulation Lab</strong>.
                </>
              ),
            },
            {
              term: "5 · Results",
              def: "What a run found, together with the data, the policies and the engine it used. You see it in the Simulation Lab.",
            },
          ]}
        />
      </Section>

      <Section id="laws" title="The three laws, and where they are not kept yet">
        <Defs
          items={[
            {
              term: "External data never lands below staging",
              def: (
                <>
                  Nothing from outside enters your project before you have seen and accepted it. Two uploads are exceptions:
                  the <DocLink to="node-list">Node List</DocLink> and the{" "}
                  <DocLink to="deep-tier-nodes">deep-tier files</DocLink> are stored at once, without a review.
                </>
              ),
            },
            {
              term: "Computed data is always rebuildable",
              def: (
                <>
                  What is calculated can be calculated again from your inputs, so nobody repairs a result by hand. An old
                  network score may not say from which data it came. The{" "}
                  <DocLink to="data-trust-report">Data Trust Report</DocLink> counts such rows as “Unknown”.
                </>
              ),
            },
            {
              term: "Every decision remembers the data it was made on",
              def: (
                <>
                  A run works on its own copy of the data and the policies. If you change them tomorrow, today’s result stays
                  what it was, and a <DocLink to="model-validation#the-badge">Validated Model</DocLink> is marked{" "}
                  <strong>stale</strong>. Very old runs can lack such a copy.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="one-source" title="We never change your numbers silently">
        <P>This is the promise behind the laws. You can check it in three places:</P>
        <Bullets
          items={[
            <>
              <strong>Before you accept a file:</strong> the <DocLink to="uploading-data#review">review</DocLink> counts what it
              would add and change.
            </>,
            <>
              <strong>On Policies:</strong> a <DocLink to="where-a-number-came-from">dot in the cell</DocLink> says whether a
              value is yours, calculated or a standard value.
            </>,
            <>
              <strong>After a run:</strong> the <strong>Engine mapping report</strong> in the Simulation Lab lists what was
              replaced or left out.
            </>,
          ]}
        />
        <P>
          The promise is not kept everywhere yet.{" "}
          <DocLink to="where-a-number-came-from#what-a-mark-misses">Where the screen and the run differ</DocLink> names the
          places we know.
        </P>
      </Section>

      <Section id="components" title="Where all this runs">
        <P>
          In your browser, in a hosted database and on a simulation server.{" "}
          <DocLink to="system-boundary">System boundary</DocLink> shows them, what passes between them, and which outside
          services take part.
        </P>
      </Section>

      <Section id="limits" title="What the design does not give you">
        <Bullets
          items={[
            <>
              <strong>Right data.</strong> A run knows which data it used, not whether the data was right.
            </>,
            <>
              <strong>A complete model.</strong> <DocLink to="known-limits">Known limits</DocLink> lists what a run leaves out.
            </>,
            <>
              <strong>A check of who starts a run.</strong> The server does not check whether the caller may use the project.
              In technical terms: incomplete caller authorization on the browser simulation endpoint. See{" "}
              <DocLink to="roles-and-capabilities#enforcement">What the roles do not protect</DocLink>.
            </>,
          ]}
        />
      </Section>

      <Section id="engineer" title="For developers">
        <P>
          The README in the source code explains how to set up a development copy. To use SuReSuite from a program of your own,
          read <DocLink to="getting-an-api-key">Getting an API key</DocLink>.
        </P>
      </Section>

      <Section id="next" title="Next">
        <RelatedCards slugs={["how-your-data-flows", "your-first-project"]} />
      </Section>
    </>
  );
}
