// Section 8 — the Process-Level screen.
//
// Read from the screen: the tutorial project (single-level recipe), and the same project with
// the recipe of the multi-level BOM page (M-BOARD 1, A-SHELL 2, M-CASE 1 into A-SHELL), plus a
// material no recipe uses and a product without demand. Code: src/pages/ProcessLevelNetwork.tsx.

import {
  AppLink,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function ProcessLevelNetwork() {
  return (
    <>
      <DocPageTitle slug="process-level-network" />

      <Section id="what-you-see" title="What the drawing shows">
        <P>
          Open <AppLink to="/network/process-level">Process-Level</AppLink> in the menu. Read the drawing from left to
          right: suppliers, materials, finished products, customers. The materials stand in as many columns as your recipe
          has levels. Depth 1 goes straight into the product, depth 2 goes into a part of depth 1, and so on.
        </P>
        <DocFigure id="process-network" />
        <P>
          The number on a line is the amount per week, as on the{" "}
          <DocLink to="product-level-network">Product-Level Network</DocLink>.
        </P>
        <P>
          The example files have no part in between, so in the tutorial project both pages show the same five lines. The
          figure uses the recipe with the painted housing <strong>A-SHELL</strong> from{" "}
          <DocLink to="bom-multi-level#what-it-is">BOM, multi-level</DocLink>.
        </P>
      </Section>

      <Section id="worked-example" title="Follow one sub-assembly">
        <Steps
          steps={[
            {
              title: "Choose it in the list",
              body: (
                <P>
                  Open the list <strong>All Nodes</strong> at the top and choose A-SHELL. The list holds only the parts of
                  depth 1.
                </P>
              ),
              check: (
                <>
                  “Filtered to show nodes reachable from Level 1 node: A-SHELL”. S-CASE, M-CASE, A-SHELL, P-CONTROL and
                  C-ASSEMBLY remain.
                </>
              ),
            },
            {
              title: "Bring everything back",
              body: (
                <P>
                  Click <strong>Clear Filter</strong>.
                </P>
              ),
            },
            {
              title: "Click a part",
              body: (
                <P>
                  Click M-CASE and read <strong>Chain position</strong> on the card <strong>Component details</strong>.
                </P>
              ),
              check: (
                <>
                  “Material · BOM depth 2”. For A-SHELL it says “Sub-assembly · BOM depth 1”. This is the only place that
                  calls it a sub-assembly: the heading above the drawing counts it among the materials.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="focus" title="Which numbers to trust">
        <Defs
          items={[
            {
              term: "The numbers on the lines",
              def: (
                <>
                  Trust them. One exception: if nobody orders the product, its lines carry no weekly amount. They then show
                  the quantity per product instead, such as 3.0.
                </>
              ),
            },
            {
              term: "Flow volume, on the card",
              def: (
                <>
                  It adds what comes in and what goes out. M-CASE shows 400, although 200 housings a week pass through it.
                </>
              ),
            },
            {
              term: "Consumption rate, on the card",
              def: <>Ignore it. It adds quantities per product and amounts per week.</>,
            },
            {
              term: "Focus process chain",
              def: (
                <>
                  Leaves only what the chosen part comes from and what it goes into. <strong>Show all</strong> brings the
                  rest back.
                </>
              ),
            },
            {
              term: "Analytics",
              def: (
                <>
                  <strong>Top nodes by flow volume</strong> ranks by the same sum as the card. The buttons above it change
                  only this list, not the drawing. In <strong>Level connectivity summary</strong> the suppliers are counted
                  as one more depth.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="tiers" title="Depth is not the tier of a company">
        <P>
          Depth counts the steps inside your own recipe. A tier counts companies: the firm you buy from is tier 1, its own
          supplier is tier 2. S-CASE delivers a part of depth 2 here, and it is still your direct supplier. The{" "}
          <DocLink to="firm-level-network">Firm-Level Network</DocLink> shows the companies behind it.
        </P>
      </Section>

      <Section id="disruption" title="What can fail">
        <P>
          Click a supplier and choose <strong>Add disruption event</strong>. The form is the same as on the Product-Level
          page, and so is the trap with{" "}
          <DocLink to="product-level-network#disrupt">the start week it proposes</DocLink>. A material or a sub-assembly
          cannot fail on its own. To stop M-CASE, stop S-CASE.
        </P>
        <Callout tone="notsim" title="A run knows no sub-assemblies">
          <p>
            It reduces the recipe to purchased materials and finished products. A-SHELL has no stock, no capacity and no
            production time of its own. <DocLink to="bom-multi-level#own-step">What you can do about it</DocLink>
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "“No process network data available. Please upload and combine your project datasets.”",
              a: (
                <>
                  The project has no lines yet. <DocLink to="uploading-data">Upload</DocLink> the bill of materials, the
                  inbound and the outbound file. The page needs no other step.
                </>
              ),
            },
            {
              q: "BOM depth shows “—”",
              a: (
                <>
                  The project uses the <DocLink to="bom-single-level">single-level</DocLink> bill of materials, so there is
                  only one depth. Nothing is missing.
                </>
              ),
            },
            {
              q: "There is a column “Materials · depth 0”",
              a: (
                <>
                  Somebody delivers these materials, but no recipe uses them. Add them to the bill of materials, or{" "}
                  <DocLink to="correcting-data#delete-a-dataset">remove them</DocLink> from the inbound data.
                </>
              ),
            },
            {
              q: "A part stands in the wrong column",
              a: (
                <>
                  The page trusts the column <strong>level</strong> in your file. Correct it there and{" "}
                  <DocLink to="correcting-data">upload the file again</DocLink>.
                </>
              ),
            },
            {
              q: "“Reachability is still being computed for this graph; try again in a moment.”",
              a: <>The page has just opened and prepares the list. Wait a few seconds and choose the part again.</>,
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["bom-multi-level", "firm-level-network"]} />
      </Section>
    </>
  );
}
