// Section 1 — Known limits (docs/PLAN.md §5.3 T3): what a run leaves out, what the
// files cannot tell it, what a result does not say, and who can reach the data.
//
// Each limit is one line that says what it means for the reader, with a link to
// the page that owns the detail.
//
// Checked in the engine: weekly rounding in scsim/io/project_map.py; one capacity
// per product and none shared (scsim/core/context.py); the BOM multiplied out in
// sim-worker/datamap.py; no scrap, no price change and no reaction of demand
// anywhere in scsim. Checked on screen: the figures of the example, which are
// those of "Your first project". The size limits are the engine's own and belong
// to "Performance & caching".

import { Bullets, Callout, Defs, DocLink, DocPageTitle, InShort, P, RelatedCards, Section } from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function KnownLimits() {
  return (
    <>
      <DocPageTitle slug="known-limits" />
      <InShort
        items={[
          "A result describes a model of your chain, not the future.",
          "The model works in whole weeks and ends at your direct suppliers.",
          "If something it leaves out could turn your decision around, find that out before you decide.",
        ]}
      />

      <Section id="why-at-the-front" title="Five limits to check first">
        <Bullets
          items={[
            <>
              <strong>One plant, one production step, whole weeks.</strong>{" "}
              <a href="#model-limits" className="docs-link">What a run leaves out</a> has the full list.
            </>,
            <>
              <strong>Direct suppliers only.</strong> The companies behind them are drawn, but not simulated.
            </>,
            <>
              <strong>A gap in your files does not stop a run.</strong> It uses{" "}
              <DocLink to="when-a-value-is-missing">another value</DocLink> instead, and that value may flatter your chain.
            </>,
            <>
              <strong>The cost in a result is not your total cost.</strong>{" "}
              <DocLink to="kpis-and-resilience-index#cost">Cost of resilience</DocLink> says what is in it.
            </>,
            <>
              <strong>Part of your data can be read without signing in.</strong> See{" "}
              <DocLink to="who-can-see-your-data">Who can see your data</DocLink>.
            </>,
          ]}
        />
      </Section>

      <Section id="model-limits" title="What a run leaves out">
        <span id="model" />
        <DocFigure id="model-boundary" />
        <Defs
          items={[
            {
              term: "Days",
              def: "A run counts in whole weeks. A delivery time of 10 days becomes 1 week, and a failure shorter than a week becomes a week.",
            },
            {
              term: "Production steps",
              def: "The plant makes a product in one step. Sub-assemblies are only counted through to the parts you buy; they have no stock, no capacity and no building time of their own.",
            },
            {
              term: "Shared machines",
              def: "Each product has a capacity of its own. If two products need the same machine, both may use all of it. Divide the real capacity between them yourself.",
            },
            {
              term: "Companies behind your suppliers",
              def: (
                <>
                  To test a failure there, disrupt the direct supplier that depends on it. The{" "}
                  <DocLink to="firm-level-network#simulation">Firm-Level page</DocLink> helps you find it.
                </>
              ),
            },
            {
              term: "Transport",
              def: "Trucks, ways of transport and freight per km have no effect. A finished product reaches the customer in the week it is shipped.",
            },
            {
              term: "Reactions",
              def: "Prices and costs stay the same for the whole run. Customers who got nothing order as much as before in the next week.",
            },
            {
              term: "Quality",
              def: "Every part that arrives can be used. The reliability of a supplier has no effect.",
            },
            {
              term: "Whole pieces",
              def: "Amounts are not rounded, so half a unit is possible.",
            },
          ]}
        />
      </Section>

      <Section id="size" title="How large and how long">
        <Bullets
          items={[
            <>
              A project may have up to 500 suppliers, 5,000 materials, 500 products and 10,000 customers for a run. Nothing warns
              you before; see <DocLink to="performance-and-caching#how-large">How large a project may be</DocLink>.
            </>,
            <>
              A run lasts 52 to 520 weeks. At most <DocLink to="scenarios#the-settings">52 of them count</DocLink>, however long
              it is.
            </>,
            "A run can be repeated 1 to 200 times.",
            <>
              Weekly values are deleted after 90 days, unless you choose{" "}
              <DocLink to="reading-your-results#what-goes-wrong">Keep series</DocLink>. The averages stay.
            </>,
          ]}
        />
      </Section>

      <Section id="data-limits" title="What your files cannot tell a run">
        <span id="data" />
        <Bullets
          items={[
            <>
              <strong>Files are not compared with each other.</strong> A code spelled in two ways is accepted twice. The gap shows
              up later on <DocLink to="supplier-stage#what-goes-wrong">Policies</DocLink>.
            </>,
            <>
              <strong>Of two BOMs, only one counts.</strong> As soon as a project holds one multi-level row, a run ignores the{" "}
              <DocLink to="bom-single-level#single-or-multi">single-level file</DocLink>.
            </>,
            <>
              <strong>Two uploads have no review.</strong> The <DocLink to="node-list">Node List</DocLink> and the{" "}
              <DocLink to="deep-tier-nodes">deep-tier files</DocLink> are stored at once.
            </>,
            <>
              <strong>Nobody checks currencies.</strong> Use one for all prices. The screens print € whatever you use.
            </>,
          ]}
        />
      </Section>

      <Section id="policies" title="What a result does not say">
        <Bullets
          items={[
            <>
              <strong>Some settings change nothing.</strong> Cells marked <em>not simulated</em> are stored, but{" "}
              <DocLink to="how-policies-work#what-reaches-the-engine">no run reads them</DocLink>.
            </>,
            <>
              <strong>A network score is not a loss.</strong> It says how central a company is in the{" "}
              <DocLink to="network-science-metrics#limits">drawing</DocLink>, not what its failure costs. Only a run tells you
              that.
            </>,
            <>
              <strong>“Not measured” is not zero.</strong> The note beside it says why, for example because the chain{" "}
              <DocLink to="kpis-and-resilience-index#three-as-regions">never recovered</DocLink> before the run ended.
            </>,
            <>
              <strong>There is no single score.</strong> A{" "}
              <DocLink to="kpis-and-resilience-index#index-formula">Resilience Index</DocLink> exists only in the Python library.
            </>,
          ]}
        />
      </Section>

      <Section id="security" title="Who can reach your data">
        <Bullets
          items={[
            <>
              Every member of your organization sees every project of it. A single project{" "}
              <DocLink to="project-access#why-separate">cannot be hidden</DocLink>.
            </>,
            <>
              The rows of your files, your policies and your results{" "}
              <DocLink to="who-can-see-your-data#what-is-open">can be read without an account</DocLink>, by somebody with
              technical knowledge.
            </>,
            <>
              The server does not check who starts or stops a run. In technical terms: incomplete caller authorization on the
              browser simulation endpoint. See{" "}
              <DocLink to="roles-and-capabilities#enforcement">What the roles do not protect</DocLink>.
            </>,
            <>
              You stay signed in until you <DocLink to="account-and-password#sign-out">log out</DocLink>, even after the browser
              was closed.
            </>,
          ]}
        />
      </Section>

      <Section id="documentation-limits" title="What this manual cannot tell you">
        <Bullets
          items={[
            <>
              It describes the software, not your installation. Where your data is stored and how long backups are kept, only
              the <DocLink to="glossary#operator">operator</DocLink> can say.
            </>,
            "Lists of columns, addresses and engine versions are generated from the software. The explanations are written by people: if a page and your screen disagree, trust the screen.",
          ]}
        />
      </Section>

      <Section id="how-to-use" title="What to write next to a result">
        <span id="decision" />
        <P>A figure without its assumptions is misunderstood. Name five things:</P>
        <Bullets
          items={[
            "the data it rests on, with its version or date;",
            "the one thing you changed;",
            <>
              the number of repeats and the <DocLink to="seeds-replications-confidence#confidence">± of the figure</DocLink>;
            </>,
            "the values you assumed;",
            "what the model leaves out that matters here.",
          ]}
        />
        <Callout title="An example, with the figures of the tutorial">
          <p>
            “If our board supplier loses 80% of its capacity for four weeks, we deliver 95.96% of the orders and lose sales of
            €12,600 (data version 7, 3 repeats, ± 0). Assumed: demand is always 100 units a week, and no other supplier can step
            in. Not in the model: customers who leave us after the shortage.”
          </p>
        </Callout>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["reading-your-results", "when-a-value-is-missing"]} />
      </Section>
    </>
  );
}
