// Section 8 — the scores on the network pages.
//
// This page owns the formulas and the words "nexus", "critical" and "demand at risk"; other
// pages link here. Formulas: supabase/functions/_shared/centrality.ts (Product-Level) and
// supabase/functions/calculate-node-prominence (Firm-Level). The values of the tutorial are the
// ones the Product-Level page shows; those of the product and the customer come from the stored
// run. The comparison of the two suppliers is two engine runs with the example's own settings
// (80% less for four weeks from week 16, once for S-BOARD, once for S-CASE). The figure's values
// were recalculated from its lines. The list for technical readers is generated.

import {
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  DocTable,
  P,
  Prose,
  Provenance,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ANALYSIS_KINDS } from "@/components/docs/generated/policy.generated";

/** A term with an address of its own, so that a link can point at one score. */
const at = (id: string, label: string) => (
  <span id={id} className="scroll-mt-20">
    {label}
  </span>
);

export default function NetworkScienceMetrics() {
  return (
    <>
      <DocPageTitle slug="network-science-metrics" />

      <Section id="what-they-are" title="What a score can tell you">
        <P>
          The scores look only at who is joined to whom, and at how much flows between them. They know nothing about stock,
          lead times, capacity or prices. Use them to decide what to test. What a failure costs, only a scenario can tell
          you: <DocLink to="stress-tests#weakest-supplier">Find your weakest supplier</DocLink>.
        </P>
        <DocTable
          caption="The tutorial project, sorted by prominence"
          head={["Node", "Betweenness", "Prominence"]}
          rows={[
            [<Term key="p">P-CONTROL</Term>, "0.80", "0.65"],
            [<Term key="mc">M-CASE</Term>, "0.40", "0.51"],
            [<Term key="mb">M-BOARD</Term>, "0.40", "0.36"],
            [<Term key="sc">S-CASE</Term>, "0.00", "0.26"],
            [<Term key="c">C-ASSEMBLY</Term>, "0.00", "0.18"],
            [<Term key="sb">S-BOARD</Term>, "0.00", "0.13"],
          ]}
        />
        <Callout tone="warning" title="A higher score does not mean a higher loss">
          <p>
            By prominence S-CASE scores twice as high as S-BOARD, because it delivers 200 pieces a week and not 100. But a control unit
            needs both parts. If either supplier delivers 80% less for four weeks, the simulation shows the same result: a
            fill rate of 95.96% and lost sales of €12,600.
          </p>
        </Callout>
        <P>
          You find the scores under <strong>Analytics</strong> on the{" "}
          <DocLink to="product-level-network">Product-Level Network</DocLink>, in one table for materials and one for
          suppliers. The product and the customer are calculated too, but the page does not list them. The tables show names
          instead of codes.
        </P>
      </Section>

      <Section id="which-one" title="Why the scores disagree">
        <P>
          Each score asks another question, so each can put another node first. In this made-up network four scores name four
          different companies:
        </P>
        <DocFigure id="centralities" />
      </Section>

      <Section id="the-measures" title="What each score means">
        <Defs
          items={[
            {
              term: at("degree_centrality", "Degree"),
              def: (
                <>
                  How many direct partners a node has, as a share of all other nodes. P-CONTROL is joined to 3 of 5 others:
                  0.60. A failure of a node with a high degree is felt in many places at once.
                </>
              ),
            },
            {
              term: at("weighted_degree_centrality", "Wtd. Degree"),
              def: (
                <>
                  The same with amounts: everything that comes in and goes out, compared with the busiest node, which has
                  1.00. M-CASE has 1.00 and M-BOARD 0.50.
                </>
              ),
            },
            {
              term: at("eigenvector_centrality", "Eigenvector"),
              def: <>A node scores high when its partners score high. It finds nodes close to the busy part of the network.</>,
            },
            {
              term: at("betweenness_centrality", "Betweenness"),
              def: (
                <>
                  How often the shortest way between two other nodes leads through this one. High means bottleneck. A
                  supplier at the end of the chain always has 0, because no way leads through it. So 0 does not mean
                  unimportant.
                </>
              ),
            },
            {
              term: at("closeness_centrality", "Closeness"),
              def: (
                <>
                  How few steps lead to the nodes it can reach. A high value means that a problem spreads quickly. Two nodes
                  that are joined only to each other get the best value, 1.00, so check first whether a node belongs to your
                  chain at all.
                </>
              ),
            },
            {
              term: at("prominence", "Prominence"),
              def: (
                <>
                  One number made of several, for a first ranking. The two pages calculate it differently, so never compare
                  a score from one page with a score from the other:
                  <Bullets
                    items={[
                      <>
                        <strong>Product-Level</strong>: 35% eigenvector, 25% degree, 25% betweenness, 15% closeness.
                      </>,
                      <>
                        <strong>Firm-Level</strong>: 80% number of connections, 10% number of partners, 5% revenue, 5%
                        balance between customers and suppliers.
                      </>,
                    ]}
                  />
                </>
              ),
            },
          ]}
        />
        <Details title="The exact formulas">
          <P>
            The network is read without direction. <Term>n</Term> is the number of nodes, the weight of a line is its amount
            divided by the largest amount.
          </P>
          <Defs
            items={[
              { term: "Degree", def: <>partners ÷ (n − 1)</> },
              { term: "Wtd. Degree", def: <>sum of the node&apos;s line weights ÷ the largest such sum</> },
              {
                term: "Eigenvector",
                def: <>the leading eigenvector of the weighted network, scaled to length 1</>,
              },
              {
                term: "Betweenness",
                def: (
                  <>
                    for every pair of other nodes the share of shortest ways through the node, added up and divided by the
                    number of pairs, (n − 1)(n − 2) ÷ 2
                  </>
                ),
              },
              { term: "Closeness", def: <>nodes it can reach ÷ the sum of the steps to them</> },
              {
                term: "Prominence, Product-Level",
                def: (
                  <>
                    0.25 × degree + 0.35 × eigenvector + 0.25 × betweenness + 0.15 × closeness. P-CONTROL: 0.25 × 0.60 +
                    0.35 × 0.558 + 0.25 × 0.80 + 0.15 × 0.714 = 0.652
                  </>
                ),
              },
              {
                term: "Prominence, Firm-Level",
                def: (
                  <>
                    0.8 × connections ÷ 20 + 0.1 × partners ÷ 15 + 0.05 × revenue ÷ 1,000,000 + 0.05 × (1 − difference
                    between incoming and outgoing ÷ connections). Each part counts at most fully, so 20 connections, 15
                    partners or a revenue of 1,000,000 give the maximum.
                  </>
                ),
              },
            ]}
          />
        </Details>
      </Section>

      <Section id="nexus" title="Critical, nexus, demand at risk">
        <P>The application uses three more words for an important node. They are not the same:</P>
        <Defs
          items={[
            {
              term: "Nexus node",
              def: (
                <>
                  A supplier or a material whose failure, on its own, costs you the most sales. To find it, every failure is
                  simulated one by one. That calculation is made outside the application, and{" "}
                  <DocLink to="stress-tests#what-a-sweep-would-be">you cannot start it yourself</DocLink>. For your
                  suppliers you can do it by hand:{" "}
                  <DocLink to="stress-tests#weakest-supplier">Find your weakest supplier</DocLink>.
                </>
              ),
            },
            {
              term: "Demand at risk",
              def: (
                <>
                  The share of your customers&apos; demand that you cannot serve if this one node fails and nothing replaces
                  it. It ignores stock and time. In the tutorial it is 100% for both suppliers, both materials and the
                  product, because every control unit needs all of them.
                </>
              ),
            },
            {
              term: "Critical node",
              def: (
                <>
                  A node with a demand at risk of 50% or more. No button in the application starts this calculation at the
                  moment.
                </>
              ),
            },
          ]}
        />
        <Callout tone="note" title="On a phone the word means something else">
          <p>
            There the Product-Level page calls a material “nexus” when its prominence is 0.800 or more. That is a statement
            about connections, not about lost sales.
          </p>
        </Callout>
      </Section>

      <Section id="the-analyses" title="When the scores are calculated">
        <Defs
          items={[
            {
              term: at("product-level", "Product-Level"),
              def: (
                <>
                  When you open <strong>Analytics</strong> and nothing current is stored, or when you click{" "}
                  <strong>Refresh</strong>.
                </>
              ),
            },
            {
              term: "Firm-Level",
              def: (
                <>
                  Right after you upload a company network, or when you click <strong>Recalculate prominence</strong>.
                </>
              ),
            },
            {
              term: "Process-Level",
              def: <>This page has no scores. When you open it, it works out which part goes into which.</>,
            },
          ]}
        />
        <P>
          The result is stored. If you change a price, it stays valid, because no score reads prices. If you change a bill of
          materials or a volume, the page shows <strong>Analysis needs recalculation</strong>.{" "}
          <DocLink to="performance-and-caching#networks">Which change affects what</DocLink>
        </P>
        <Details title="For technical readers: all stored analyses">
          <Defs
            items={ANALYSIS_KINDS.map((k) => ({
              term: (
                <span id={`kind-${k.kind}`} className="scroll-mt-20">
                  <Term>{k.kind}</Term>
                </span>
              ),
              def: (
                <>
                  Calculated by {k.computedBy}
                  {k.codeVersion ? (
                    <>
                      , version <Term>{k.codeVersion}</Term>
                    </>
                  ) : null}
                  . One result per {k.entityType.split(" | ").join(", ")}.
                  {k.params.map((prm) => (
                    <span key={prm.name} className="mt-1 block">
                      <Term>{prm.name}</Term> (
                      {prm.default === null ? "no default" : `default ${String(prm.default)}`}):{" "}
                      <Prose text={prm.meaning} />
                    </span>
                  ))}
                </>
              ),
            }))}
          />
        </Details>
      </Section>

      <Section id="limits" title="What the scores cannot see">
        <Bullets
          items={[
            <>
              <strong>What you have not uploaded.</strong> A company that is missing in your files lowers nobody&apos;s
              score. The numbers look just as exact.
            </>,
            <>
              <strong>Whether a node can be replaced.</strong> A bottleneck with a second source ready is harmless.
            </>,
            <>
              <strong>Other networks.</strong> Every score is relative to its own network. Do not compare the scores of two
              projects.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["disruptions", "stress-tests"]} />
      </Section>

      <Provenance from="the list of analyses in the data contract" />
    </>
  );
}
