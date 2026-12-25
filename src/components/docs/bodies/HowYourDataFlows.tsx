// Section 1 — How your data flows: one row of the example project in seven steps.
//
// The section ids and the seven headings match the figure `flow`; "Uploading
// data" owns the upload itself, and "Dataset Versions" owns the copies.
//
// Checked on screen with the example project: the review counts, the 200 on the
// line S-CASE → M-CASE, the sheet `reproducibility`. In the code: missing item
// rows are added by `ensure_item_masters`, so a code without a row in the
// materials file is no reason for a refusal.

import { Callout, DocLink, DocPageTitle, InShort, Key, P, RelatedCards, Section, Term } from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function HowYourDataFlows() {
  return (
    <>
      <DocPageTitle slug="how-your-data-flows" />
      <InShort
        items={[
          <>A file you upload changes nothing until you choose <strong>Promote</strong>.</>,
          "From the accepted rows the application builds the network pages. Policies and scenarios are your decisions on top.",
          "A run works on its own copy of both, and its result says which copy that was.",
        ]}
      />

      <Section id="the-shape" title="Follow one row">
        <P>
          The example project says in its <DocLink to="bom-single-level">BOM file</DocLink> that one control unit (
          <Term>P-CONTROL</Term>) needs two housings (<Term>M-CASE</Term>). The line reads{" "}
          <Term>P-CONTROL,M-CASE,2</Term>. Here is what happens to it.
        </P>
        <DocFigure id="flow" />
      </Section>

      <Section id="upload" title="1. Upload: keep the original file">
        <P>
          You choose the file in <strong>Project Manager</strong> › <strong>Upload</strong> and send it. The application
          keeps it exactly as it is, beside everything that is made from it later.
        </P>
      </Section>

      <Section id="check" title="2. Check: prepare rows for review">
        <P>
          Each line is checked by itself: is every required cell filled, is the amount a number? If you had typed{" "}
          <Term>two</Term> instead of 2, you would see the line and the column in a red box and could not send the file.
        </P>
        <P>
          Then the review compares the rows with your project and counts them as <strong>New</strong>,{" "}
          <strong>Changed</strong> or <strong>Unchanged</strong>. They are now{" "}
          <DocLink to="glossary#staged">staged</DocLink>: checked, but not accepted. See{" "}
          <DocLink to="uploading-data#review">Read the review</DocLink>.
        </P>
      </Section>

      <Section id="promote" title="3. Accept: apply the reviewed changes">
        <P>
          With <strong>Promote</strong> the row becomes part of your project. Product and material together are its{" "}
          <DocLink to="glossary#natural-key">key</DocLink>.
        </P>
        <Key>
          Send P-CONTROL,M-CASE again with a 3, and the review says Changed. The old row gets the new number; no second row
          appears.
        </Key>
        <P>
          You need no particular order. If <Term>M-CASE</Term> is not in your materials list yet, the application adds a blank
          row for it. Units are converted here too: 433 units per month are stored as 99.58 per week.
        </P>
      </Section>

      <Section id="compute" title="4. Compute: build views from the inputs">
        <P>
          The row now appears as a line on the network pages. With 100 control units a week and two housings in each, the line
          from the supplier to the housings shows 200. This is what you need, not a promise that the supplier can deliver it.
        </P>
        <Callout title="Two uploads take a shorter way">
          <p>
            The <DocLink to="node-list">Node List</DocLink> and the <DocLink to="deep-tier-nodes">deep-tier files</DocLink> are
            stored at once, without steps 2 and 3.
          </p>
        </Callout>
      </Section>

      <Section id="decide" title="5. Decide: save how the chain will operate">
        <P>
          The file says that you need housings. On <DocLink to="how-policies-work">Policies</DocLink> you say when to order them
          and how many to keep. In a <DocLink to="scenarios">scenario</DocLink> you say what goes wrong, for example that the
          housing supplier delivers nothing for four weeks.
        </P>
      </Section>

      <Section id="freeze" title="6. Simulate: run the saved combination">
        <P>
          When you choose <strong>Run</strong>, the run gets its own copy of the data and the policies. The copy is{" "}
          <DocLink to="glossary#frozen">frozen</DocLink>: if you change the 2 into a 3 tomorrow, today’s result still belongs to
          the 2. See <DocLink to="dataset-versions">Dataset Versions</DocLink>.
        </P>
      </Section>

      <Section id="stamp" title="7. Stamp: keep the evidence with the result">
        <P>
          The result keeps a note of what it rests on: the version of the data, the policies, the scenario, the random numbers
          and the engine. You find this list in the last sheet of the downloaded results. The{" "}
          <DocLink to="reproducibility-record">Reproducibility record</DocLink> explains it line by line.
        </P>
      </Section>

      <Section id="next" title="Next">
        <RelatedCards slugs={["uploading-data", "your-first-project"]} />
      </Section>
    </>
  );
}
