// Experiments, page 6: repeats, seeds and ranges.
//
// The example is the tutorial with its disruption and one change: the customer
// orders up to 30% more or less each week (shape triangular_av, variation 0.3).
// All values come from the engine, seed 42 unless the text says otherwise.

import {
  DocPageTitle, Section, P, Callout, Details, DocTable, QA, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function SeedsReplicationsConfidence() {
  return (
    <>
      <DocPageTitle slug="seeds-replications-confidence" />

      <Section id="replications" title="Why a run is repeated">
        <P>
          In real life no two years are alike. If your demand or your lead times vary (you set that in the{" "}
          <DocLink to="customer-stage">policies</DocLink>), the application plays the same year several times, each time
          with other random values. One such year is a <strong>replication</strong>; this manual also says “repeat”.
        </P>
        <P>
          An example: the disruption of the tutorial, but the customer orders up to 30% more or less each week. The first
          three repeats end with a fill rate of 96.2%, 95.8% and 94.6%. The supply chain is the same in all three, only
          the weekly orders differ.
        </P>
        <DocFigure id="replications" />
        <P>
          If nothing varies, as in the tutorial itself, all repeats are equal. Then 3 are more than enough and every
          range is ± 0.
        </P>
        <P>
          To try the example yourself, open <strong>3 Customer</strong> in Policies and set <strong>Distribution</strong>{" "}
          to <Term>triangular_av</Term>, <strong>Mean / mode</strong> to 100 and <strong>Variation</strong> to 0.3. The
          numbers on this page come from seed 42 and a warm-up of 8 weeks. A new project starts with seed 1, and then 10
          repeats give 95.5% ± 0.7.
        </P>
      </Section>

      <Section id="confidence" title="Read the ±">
        <P>
          “95.5% ± 0.8” means: the average of these 10 repeats is 95.5%, and with more and more repeats the average
          would very likely settle between 94.7% and 96.3%. “Very likely” stands for 95%.
        </P>
        <P>
          It does <strong>not</strong> mean that every year ends between these two values. The ten repeats themselves lie
          between 93.6% and 97.2%. For a single bad year look at the columns <strong>Min</strong> and{" "}
          <strong>Max</strong> in the results.
        </P>
        <Callout tone="warning" title="A narrow range is not a correct result">
          <p>
            The range only tells you how much chance is left in the average. If a capacity or a lead time in your data is
            wrong, 200 repeats give you a very exact wrong number.{" "}
            <DocLink to="model-validation">Model validation</DocLink> is the check for that.
          </p>
        </Callout>
      </Section>

      <Section id="how-many" title="How many repeats do you need?">
        <DocTable
          head={["Repeats", "Fill rate", "Good for"]}
          rows={[
            ["3", "95.5% ± 2.1", "A first look, or when nothing varies"],
            ["10", "95.5% ± 0.8", "Everyday work"],
            ["30", "95.9% ± 0.4", "A decision, or a figure for a report"],
          ]}
        />
        <P>
          For half the range you need about four times as many repeats. The best test is your own question. Is the
          difference between two scenarios larger than its range? Take 7 days of safety stock on the boards: with 3
          repeats it brings +1.4% ± 4.2, which could be nothing at all. With 10 repeats it is +2.0% ± 0.9, and the
          answer is clear.
        </P>
        <P>
          In Policies, in step 2 of <DocLink to="model-validation">Run &amp; validate</DocLink>, you set how many repeats
          are used to check the model. New scenarios do not start with this number, but with one that the application works
          out from it, and that can be as low as 1:{" "}
          <DocLink to="model-validation#what-a-card-adopts">the formula, and why to look at it</DocLink>. To type your own
          number in a scenario, <DocLink to="simulation-lab#change-settings">unlock its settings</DocLink>.
        </P>
      </Section>

      <Section id="seeds" title="What the seed does">
        <P>
          The seed is the number from which the random values are made. <strong>The same seed gives the same result</strong>,
          today and next month, as long as everything else is the same too: data, policies, engine, length of the run,
          warm-up and number of repeats. So write the seed down with your result.{" "}
          <DocLink to="reproducibility-record">The reproducibility record</DocLink> lists all of it for a finished run.
        </P>
        <P>
          Give all scenarios you compare the same seed. Then each of them meets the same good and bad weeks, and the
          difference between them comes from your change, not from luck. New scenarios have the seed of your model.
        </P>
        <P>
          To test whether a finding depends on luck, run it again with another seed. In the example, seed 7 gives 95.8%
          ± 0.9 with 10 repeats, seed 42 gives 95.5% ± 0.8. The two agree.
        </P>
      </Section>

      <Section id="warmup" title="Why the first weeks do not count">
        <P>
          A run begins with the stock you typed, not with the stock your policies would keep. It needs some weeks until
          the supply chain runs in its normal rhythm. These weeks are the{" "}
          <DocLink to="glossary#warm-up">warm-up</DocLink>. They are calculated but left out of every number.
        </P>
        <P>
          <strong>Auto-detect</strong> in step 3 of Run &amp; validate looks for the right week. Let it work with at
          least 10 repeats: in the example it finds week 2 from 10 or 30 repeats, but week 15 from only 3. The week also
          depends on the policies; with Base stock it is week 0. If you compare the two, set the warm-up by hand to the
          same week in both, long enough for the slower one.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>Every range is ± 0</>,
              a: (
                <>
                  Either nothing in your data varies, or the run had one repeat only. In the first case the 0 is right. In
                  the second it means “unknown”: use at least 3 repeats.
                </>
              ),
            },
            {
              q: <>“Need at least 2 completed replications to plot convergence.”</>,
              a: <>The chart shows how the average settles from repeat to repeat, so it needs at least two.</>,
            },
            {
              q: <>Two scenarios differ although I changed nothing</>,
              a: <>They have different seeds, or one of them ran with another version of your data. Compare shows both under <strong>What each run used</strong>.</>,
            },
          ]}
        />
      </Section>

      <Details title="For researchers: intervals, streams and the automatic warm-up">
        <P>
          Results and Compare show Student intervals at 95%: mean ± t · s / √n over the repeats, with n − 1 degrees of
          freedom (t = 2.262 for 10 repeats). The number of repeats is fixed before the run; there is no stopping rule
          that adds more.
        </P>
        <P>
          Demand and lead times are drawn from separate streams that depend on the seed and the number of the repeat, not
          on the policies. So repeat 4 of two scenarios with the same seed meets the same demand (common random numbers),
          and Compare can use paired differences.
        </P>
        <P>
          The automatic warm-up runs the scenario without its events and takes the later week of two methods,{" "}
          <DocLink to="glossary#mser-5">MSER-5 (White, 1997) and Conway's rule</DocLink>. Goods on the way are already in
          the pipeline at the start, so the run does not begin with an empty system. The engine reference has more. It
          belongs to the source code: ask the <DocLink to="glossary#operator">operator</DocLink> for the file{" "}
          <Term>scsim/docs/statistics.md</Term>.
        </P>
      </Details>

      <Section id="next" title="Next">
        <RelatedCards slugs={["experiments-and-comparison", "reading-your-results"]} />
      </Section>
    </>
  );
}
