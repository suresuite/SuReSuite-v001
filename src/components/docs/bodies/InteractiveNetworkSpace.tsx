// Section 8 — the screen at /network/interactive-space.
//
// It shows no project today: `checkDataAvailability` in src/pages/InteractiveNetworkSpace.tsx
// asks the database for a row count and then tests the empty `data` field of the answer, so the
// answer is always "no data" (docs/PLAN.md, D193, open). Tried with a complete project. The
// page keeps its address, because links to it exist, and says so until the screen is repaired.

import {
  AppLink,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  P,
  RelatedCards,
  Section,
} from "@/components/docs/prose";

export default function InteractiveNetworkSpace() {
  return (
    <>
      <DocPageTitle slug="interactive-network-space" />

      <Section id="what-it-is-for" title="What happens when you open it">
        <P>
          <AppLink to="/network/interactive-space">The screen</AppLink> was meant for moving suppliers, materials and
          products around freely. At the moment it says the same for every project, also for a complete one:
        </P>
        <Callout tone="warning" title="“No Network Data”">
          <p>“Select a project and upload your supply chain data to start exploring.”</p>
          <p>
            This is a fault of the screen, not of your files. Do not upload them again. If the{" "}
            <DocLink to="product-level-network">Product-Level Network</DocLink> shows your chain, your data is fine.
          </p>
        </Callout>
        <P>The screen is not in the menu. You reach it only through a link or by typing its address.</P>
      </Section>

      <Section id="what-you-can-do" title="Use one of these instead">
        <Defs
          items={[
            {
              term: "Who delivers which material for which product?",
              def: (
                <>
                  <DocLink to="product-level-network">Product-Level Network</DocLink>. You can drag the nodes there as well,
                  search for one and focus on its path.
                </>
              ),
            },
            {
              term: "Which sub-assembly does a material go into?",
              def: <DocLink to="process-level-network">Process-Level Network</DocLink>,
            },
            {
              term: "Who stands behind my suppliers?",
              def: <DocLink to="firm-level-network">Firm-Level Network</DocLink>,
            },
          ]}
        />
      </Section>

      <Section id="reads" title="For technical readers">
        <Details title="Why the screen finds no data">
          <P>
            Before it draws anything, the screen asks the database how many rows the project has. The answer arrives as a
            count, but the screen looks at the list of rows, which is empty in such an answer. So it always concludes that
            there is no data. The fault is known and recorded in the project plan.
          </P>
        </Details>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["product-level-network", "process-level-network"]} />
      </Section>
    </>
  );
}
