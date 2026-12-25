// §6.3 section 11 — how to read a result: four numbers, then the week and the cause, then
// how sure it is. `pageDepth.test.tsx` holds five of the section ids.
//
// The numbers are the three runs of the tutorial, read from the engine. The note about the
// removed heatmap is read from the generated replication facts, so it appears exactly while
// the engine drops the series (`runKpiVocabulary.test.ts`).

import { REPLICATION_SERIES_FACTS as SERIES } from "@/components/docs/generated/policy.generated";
import {
  DocPageTitle, InShort, Section, P, Callout, Steps, Defs, Details, DocTable, QA, DocLink, AppLink, Term, RelatedCards,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function ReadingYourResults() {
  return (
    <>
      <DocPageTitle slug="reading-your-results" />

      <InShort
        items={[
          <>
            Read four rows of the table first: <strong>Fill rate</strong>, <strong>Lost sales (value)</strong>,{" "}
            <strong>Cost of resilience</strong> and <strong>Time to recover</strong>.
          </>,
          <>Then use the charts to find the week in which it happened, and the supplier or plant behind it.</>,
          <>
            A result always belongs to the last run. If you changed the scenario afterwards, run it again before you
            read.
          </>,
        ]}
      />

      <Section id="the-order" title="Read a result in four steps">
        <Steps
          steps={[
            {
              title: "Check that it is a result",
              where: "Simulation Lab › your scenario › 4 Results",
              body: (
                <>
                  Open <AppLink to="/simulation-lab">Simulation Lab</AppLink> and look at the line at the top.
                </>
              ),
              check: (
                <>
                  “Monte Carlo result · 3 replications” and the version of the engine. If you read “Failed”,
                  “Cancelled” or “No progress” instead, go to{" "}
                  <DocLink to="reading-your-results#what-goes-wrong">What goes wrong</DocLink>.
                </>
              ),
            },
            {
              title: "Read the four numbers",
              where: "KPI summary across replications",
              body: (
                <>
                  The table stands below the charts, so scroll down. How good is the service, what does the trouble
                  cost, and how long does it last? <DocLink to="kpis-and-resilience-index">KPIs</DocLink> explains
                  every other row.
                </>
              ),
            },
            {
              title: "Find the week and the cause",
              where: "The charts above the table",
              body: (
                <>
                  <strong>Weekly traces by replication</strong> shows when service dropped, and{" "}
                  <strong>Capacity utilization</strong> › <strong>Suppliers</strong> shows who was too small.
                </>
              ),
            },
            {
              title: "Ask how sure it is",
              where: "The column ± 95% CI",
              body: (
                <>
                  If two scenarios differ by less than this range, the difference may be chance. Then{" "}
                  <DocLink to="seeds-replications-confidence#how-many">run more repeats</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="worked-reading" title="The results of the tutorial, read aloud">
        <DocTable
          caption="The three runs of Your first project"
          head={["Row of the table", "Undisturbed", "Disruption", "28 days of stock"]}
          rows={[
            ["Fill rate", "100%", "95.96%", "100%"],
            ["Lost sales", "€0", "€12,600", "€0"],
            ["Cost of resilience", "€0", "€12,600", "€2,400"],
            ["Time to recover", "–", "5 weeks", "0 weeks"],
          ]}
        />
        <P>
          “If S-BOARD delivers 80% less for four weeks, we lose sales of €12,600, and it takes five weeks until our
          customer gets everything again. With 28 days of safety stock the customer notices nothing. Holding that
          stock costs €2,400 a year.” That is the whole result, in words a manager understands.
        </P>
        <DocFigure id="kpi-vocabulary-gap" />
        <P>
          The customer goes short two weeks later than the supplier. First the boards in stock are used up. From week
          18 on, the plant can only use the 30 boards that arrived the week before. After the disruption it needs one
          more week until enough boards are there.
        </P>
        <Callout tone="warning" title="Do not count a loss twice">
          <p>
            The cost of resilience of the disruption is the lost sales, and nothing else. The two rows show the same
            €12,600. Never add them up.
          </p>
        </Callout>
      </Section>

      <Section id="the-panels" title="What each chart tells you">
        <P>From top to bottom. The dashed red line marks the end of the warm-up; what lies left of it does not count.</P>
        <Defs
          items={[
            {
              term: "Inventory over time",
              def: (
                <>
                  How much is in stock each week, in money or in units. It adds all materials together, so a full
                  warehouse can hide one missing part. In week 18 of the disruption the example has 570 pieces in
                  stock, more than usual, and the plant still stands: 540 of them are housings.
                </>
              ),
            },
            {
              term: "Capacity utilization",
              def: (
                <>
                  How busy the plant or the suppliers were. The dashed line is what they could have done. Under{" "}
                  <strong>Suppliers</strong> a table names every supplier that could not ship everything at once, and
                  in how many weeks. A few such weeks are normal when you order in large lots.
                </>
              ),
            },
            {
              term: "Convergence",
              def: (
                <>
                  Whether you ran enough repeats. The line shows the average after each repeat, and it should become
                  flat towards the right.
                </>
              ),
            },
            {
              term: "Weekly traces by replication",
              def: (
                <>
                  When it happened. Choose <strong>Fill rate</strong>, then one repeat or all of them. In the example
                  the line drops to 30% in weeks 18, 19 and 20.
                </>
              ),
            },
            {
              term: "KPI summary across replications",
              def: (
                <>
                  All numbers. <DocLink to="kpis-and-resilience-index">KPIs</DocLink> explains them row by row.
                </>
              ),
            },
            {
              term: "Inventory explorer",
              def: (
                <>
                  Each material on its own, week by week. It is empty after a normal run.{" "}
                  <DocLink to="per-item-time-series">Per-item time series</DocLink> tells you how to fill it.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="window" title="Which weeks are measured">
        <P>
          Every number covers the <DocLink to="glossary#measured-weeks">measured weeks</DocLink> only, in the example
          the 52 weeks after a warm-up of 8. A disruption must begin and end inside them, and leave room to recover.{" "}
          <DocLink to="scenarios#the-settings">Scenarios</DocLink> shows how to choose these weeks.
        </P>
      </Section>

      <Section id="trust" title="What a result cannot tell you">
        <P>
          A narrow range means that chance plays no big part any more. It does not mean that your data is right. If a
          supplier is missing in your files, or a lead time is too short, you get a very exact wrong number.
        </P>
        <P>
          So before you use a result for a decision, write down what you assumed, change the most uncertain assumption
          and run again. If your conclusion stays the same, it is a good one. If it changes, say so.{" "}
          <DocLink to="known-limits#model-limits">Known limits</DocLink> lists what the model leaves out in every
          project.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“Failed — … Not a result.”</>,
              a: (
                <>
                  The run stopped, and the text between the dashes gives the reason. Often it is a response that cannot
                  work with your data: see{" "}
                  <DocLink to="recovery-playbooks#what-goes-wrong">Recovery playbooks</DocLink>. Change the scenario and
                  run again.
                </>
              ),
            },
            {
              q: <>“Running — 1 of 3 replications so far; figures are partial.”</>,
              a: <>Wait until the stage says <strong>done</strong>. The averages still move with every repeat.</>,
            },
            {
              q: <>“Cancelled — 1 of 3 replications ran before the cancel; not a result.”</>,
              a: <>Somebody stopped the run. Start it again; do not use what is on the screen.</>,
            },
            {
              q: <>“No progress for 12 min — …; the worker may have stopped.”</>,
              a: (
                <>
                  The service that computes the runs does not answer. Open <strong>3 Run</strong>, choose{" "}
                  <strong>Cancel</strong> beside <strong>Latest run</strong>, and then run again. If the message comes
                  back, tell your administrator.
                </>
              ),
            },
            {
              q: <>The numbers are the same as before my change</>,
              a: (
                <>
                  You are looking at the old run. Nothing marks it when you change a disruption or a setting. The words{" "}
                  <strong>older version</strong> appear only when your policies have changed. Run again.
                </>
              ),
            },
            {
              q: <>The disruption is there, and nothing happened</>,
              a: (
                <>
                  Usually the stock covers it, or it lies outside the measured weeks.{" "}
                  <DocLink to="disruptions#what-goes-wrong">Disruptions</DocLink> lists the reasons.
                </>
              ),
            },
            {
              q: <>“Unchecked — the pre-run data check did not run …”</>,
              a: (
                <>
                  The run started without looking for missing values, so some of them may have been replaced by standard
                  values. Open <strong>3 Run</strong>, wait for the check, and run again.
                </>
              ),
            },
            {
              q: <>“Series expired — re-run reproduces it …”</>,
              a: (
                <>
                  The weekly values behind the charts are deleted 90 days after the run. The table stays. Choose{" "}
                  <strong>Keep series</strong> above the charts if you need them longer. To get them back, run the
                  scenario again.
                </>
              ),
            },
            {
              q: <>“stale” or “unvalidated” beside the result</>,
              a: (
                <>
                  <strong>stale</strong>: the run used another version of the engine than your model.{" "}
                  <strong>unvalidated</strong>: it was an exploratory run. See{" "}
                  <DocLink to="model-validation#the-badge">Valid or stale?</DocLink>
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["experiments-and-comparison", "verifiable-exports"]} />
      </Section>

      {SERIES.heatmapRemoved ? (
        <Details title="Utilization heatmap — removed">
          <P>
            Older versions had one more chart, a heatmap of the utilization of every node. It read a weekly{" "}
            <Term>capacity_utilization</Term> per node that the engine never writes, so it was always empty. The two
            rows and the chart on capacity take its place.
          </P>
        </Details>
      ) : null}
    </>
  );
}
