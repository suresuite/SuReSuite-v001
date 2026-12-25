// Section 8 — the Firm-Level screen.
//
// Read from the screen with the made-up network of the deep-tier pages. The prominence values
// were recalculated by hand from the formula. Two faults of the screen are named here instead
// of being hidden: the card "Single-source exposure" counts the customers of a company and not
// its suppliers, and some figures keep the previous project's values after a switch. The three
// answers of the disruption form (supplier with the same name, another name, the plant) were
// tried on the screen. Code: src/pages/FirmLevelNetwork.tsx, lib/sim/disruptionEvents.ts.

import {
  AppLink,
  Bullets,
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

export default function FirmLevelNetwork() {
  return (
    <>
      <DocPageTitle slug="firm-level-network" />

      <Section id="what-you-see" title="What the drawing shows">
        <P>
          Open <AppLink to="/network/firm-level">Firm-Level</AppLink> in the menu. Each circle is a company, each line says
          that one buys from the other. The colour shows how far away the company is: your plant, your direct suppliers
          (tier 1), their suppliers (tier 2) and everybody behind them (tier 3).
        </P>
        <P>
          A larger and darker circle has a higher <strong>prominence</strong>, a score for how many connections a company
          has. The circles carry no names, and the lines carry no arrows and no numbers. Click a circle to see which company
          it is.
        </P>
        <DocFigure id="firm-network" />
      </Section>

      <Section id="upload" title="Where the companies come from">
        <P>
          From two extra files, a <DocLink to="deep-tier-nodes">list of companies</DocLink> and a{" "}
          <DocLink to="deep-tier-edges">list of who buys from whom</DocLink>. Without them the page is empty. The example
          project has none, so the figure uses the five made-up companies of those two pages.
        </P>
        <P>
          The project must have the deep tier{" "}
          <DocLink to="deep-tier-nodes#before-you-start">switched on</DocLink>, and only the person who created the project
          or an account with the role Admin can upload the files. The application calculates the prominence right after the upload.
        </P>
      </Section>

      <Section id="worked-example" title="Read one company">
        <Steps
          steps={[
            {
              title: "Click a circle, or search for the name",
              body: (
                <P>
                  The card <strong>Firm details</strong> on the right shows the company. Take the Board supplier.
                </P>
              ),
              check: <>Incoming 1, Outgoing 1, prominence 0.193.</>,
            },
            {
              title: "Know which way to read it",
              body: (
                <P>
                  <strong>Incoming</strong> counts the companies that buy from it: here the Assembly.{" "}
                  <strong>Outgoing</strong> counts the companies it buys from: here the Chip maker.
                </P>
              ),
            },
            {
              title: "Go one step further",
              body: (
                <P>
                  Click <strong>Focus connections</strong>. Only its direct partners remain. Click one of them, and focus
                  again.
                </P>
              ),
              check: (
                <>
                  the Assembly, the Board supplier and the Chip maker. <strong>Show all</strong> brings the others back.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="questions" title="Questions it answers">
        <P>
          Click the chart icon <strong>Analytics</strong>. The cards appear under the drawing.
        </P>
        <Defs
          items={[
            {
              term: "In which countries are they?",
              def: (
                <>
                  <strong>Geographic concentration</strong> counts companies per country.{" "}
                  <strong>Industry breakdown</strong> does the same per industry.
                </>
              ),
            },
            {
              term: "Do several suppliers buy from the same company?",
              def: (
                <>
                  Look for a tier 2 company with more than one incoming connection. Two suppliers that share a source can
                  fail together.
                </>
              ),
            },
            {
              term: "Who has the most connections?",
              def: (
                <>
                  <strong>Prominence statistics</strong> shows the average and the highest score.{" "}
                  <DocLink to="network-science-metrics#prominence">How it is calculated</DocLink>
                </>
              ),
            },
            {
              term: "How much do I know?",
              def: (
                <>
                  <strong>Revenue coverage</strong> shows for how many companies you have a revenue. The page cannot know
                  which companies are missing from your files.
                </>
              ),
            },
          ]}
        />
        <Callout tone="warning" title="“Single-source exposure” counts the wrong side">
          <p>
            The card says that its companies have “only one upstream supplier”. The list holds companies with only one{" "}
            <em>customer</em> in the network. This is a fault of the page. To find a company with a single supplier, look for{" "}
            <strong>Outgoing</strong> 1 on its card.
          </p>
        </Callout>
      </Section>

      <Section id="simulation" title="What a simulation takes from it">
        <P>
          Nothing. A run knows only your direct suppliers. To simulate a failure further away, decide which of your direct
          suppliers it would stop, and for how long.
        </P>
        <P>
          The button <strong>Add disruption event</strong> works for two kinds of circles:
        </P>
        <Bullets
          items={[
            <>your plant,</>,
            <>
              a company with exactly the same name as a supplier in your{" "}
              <DocLink to="suppliers">suppliers file</DocLink>. In the example that is the Board supplier. The Case supplier
              is called Housing supplier there, so the form refuses it: “Case supplier cannot be disrupted. …”
            </>,
          ]}
        />
        <P>
          The rest of the form is described on the page{" "}
          <DocLink to="product-level-network#disrupt">Product-Level Network</DocLink>.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "The page shows 0 firms",
              a: (
                <>
                  The project has no deep-tier files. The page says nothing about it. See{" "}
                  <a href="#upload" className="docs-link">
                    where the companies come from
                  </a>
                  .
                </>
              ),
            },
            {
              q: "A company stands in the wrong tier",
              a: (
                <>
                  The tier comes from the column <strong>depth</strong>. A blank or 0 makes the company your plant. Every
                  depth above 2 is shown as tier 3.
                </>
              ),
            },
            {
              q: "The figures belong to another project",
              a: (
                <>
                  If you switch to a project without a company network, <strong>Peak prominence</strong> and{" "}
                  <strong>Prominence statistics</strong> keep the old values. Reload the page in your browser.
                </>
              ),
            },
            {
              q: "“Prominence shown is a local approximation …”",
              a: (
                <>
                  No score is stored for this network yet, and the page shows an estimate from another formula. Click the
                  round arrow <strong>Recalculate prominence</strong>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["deep-tier-nodes", "network-science-metrics"]} />
      </Section>
    </>
  );
}
