// Experiments, page 5: comparing scenarios.
//
// The table was read on the screen with the runs of the tutorial. The numbers
// with a varying demand come from the engine: same project, the customer orders
// up to 30% more or less, seed 42, 10 repeats. The rule behind "not
// like-for-like" is `src/lib/sim/comparability.ts`.

import {
  DocPageTitle, Section, P, Bullets, Callout, Defs, Details, DocTable, QA, Steps, DocLink, RelatedCards,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function ExperimentsAndComparison() {
  return (
    <>
      <DocPageTitle slug="experiments-and-comparison" />

      <Section id="what-an-experiment-is" title="One question, one change">
        <P>
          Ask one question per comparison. “What does the disruption cost?” compares the run without the disruption and
          the run with it. “What does the safety stock bring?” compares two runs with the same disruption, one with the
          stock and one without.
        </P>
        <DocFigure id="controlled-comparison" />
        <P>
          Comparing the first run with the third would say “no difference”, although two things changed. You would not
          learn that the disruption costs €12,600, nor that the stock prevents it.
        </P>
      </Section>

      <Section id="review-protocol" title="Compare two scenarios">
        <Steps
          steps={[
            {
              title: "Run every scenario you want to compare",
              where: "Simulation Lab › 3 Run",
              body: <>If you changed a scenario after its last run, run it again. The table always shows the last run.</>,
            },
            {
              title: "Open the comparison and choose what to compare with",
              where: "5 Compare › Baseline",
              body: (
                <>
                  The baseline is the scenario that answers “compared with what?”. For the second question above it is
                  “Board disruption”, not your model.
                </>
              ),
              check: <>one column for the baseline and one for every other scenario.</>,
            },
            {
              title: "Add exploratory runs, if you need them",
              body: (
                <>
                  The table lists the runs of one model. Tick <strong>include other models (labelled)</strong> to see
                  exploratory runs and runs of other models too.
                </>
              ),
            },
            {
              title: "Look at one scenario in detail",
              body: (
                <>
                  Click the heading of its column. The table further down then lists every measure of the baseline and of
                  this scenario side by side.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="reading-the-table" title="Read a column">
        <P>
          Each cell has two numbers: on top the difference from the baseline with its range, below it the average of the
          scenario itself. This is run 3 of the tutorial with run 2 as the baseline:
        </P>
        <DocTable
          head={["Measure", "Difference", "Run 3 itself"]}
          rows={[
            ["Fill rate", "+4.04% ± 0.00%", "100%"],
            ["Lost sales", "−€12,600 ± €0", "€0"],
            ["Material inventory", "+€11,515 ± €0", "€15,940"],
            ["Cost of resilience", "−€10,200 ± €0", "€2,400"],
            ["Time to recover", "−5.0 ± 0.0 weeks", "0 weeks"],
          ]}
        />
        <P>
          So 28 days of safety stock prevent €12,600 of lost sales and cost €2,400 a year to hold, and €11,515 more is
          tied up in material. Whether that is worth it is your decision.
        </P>
        <Defs
          items={[
            {
              term: "± after the difference",
              def: (
                <>
                  How sure the difference is. In the tutorial it is 0, because nothing varies. If the customer orders up
                  to 30% more or less, Base stock instead of Min-max brings +2.5% ± 0.6 with 10 repeats: the true
                  difference very likely lies between 1.9 and 3.1.
                </>
              ),
            },
            {
              term: "Colour",
              def: "Green is better, red is worse. A difference stays grey when its range contains 0, or when more is neither better nor worse.",
            },
            {
              term: "“4 better · 4 changed · 6 within noise”",
              def: (
                <>
                  The summary above a column. <strong>changed</strong> means different, but neither good nor bad, for
                  example more stock. <strong>within noise</strong> means that the difference may be chance. More
                  repeats can settle it: <DocLink to="seeds-replications-confidence">how many?</DocLink>
                </>
              ),
            },
            {
              term: "“not measured”",
              def: "One of the two scenarios has no value here. Without a disruption, for example, there is no time to recover.",
            },
          ]}
        />
      </Section>

      <Section id="the-four-conditions" title="“not like-for-like”">
        <P>
          The application calls two runs like-for-like when they met the same random demand and differ in exactly one of
          four things: data, policies, run window or disruption. If not, it still shows the numbers, but writes{" "}
          <strong>not like-for-like</strong> above the column and why:
        </P>
        <QA
          items={[
            {
              q: <>“… differ — the difference cannot be attributed to one of them; isolate one component for a paired experiment”</>,
              a: (
                <>
                  Two things changed, for example your data and your policies. Make a run in between that has only one of
                  the two changes.
                </>
              ),
            },
            {
              q: <>“both runs share the same data, policies, world and disruptions — nothing to compare”</>,
              a: (
                <>
                  “World” is the application&apos;s word for the run window: length, warm-up and measured weeks. You see the
                  message when the two scenarios differ only in a{" "}
                  <DocLink to="recovery-playbooks">response</DocLink> or in a change of demand. The averages and the
                  differences are right; the application only does not count this as one of the four things. It shows a
                  wider range than necessary and leaves the scenario out when it marks the best one.
                </>
              ),
            },
            {
              q: <>“seed spec differs (1 vs 42) — the runs are not CRN-paired”, or “common random numbers are off”</>,
              a: (
                <>
                  The two scenarios met a different random demand. CRN is short for{" "}
                  <DocLink to="glossary#common-random-numbers">common random numbers</DocLink>. Give both the same seed and
                  leave <strong>Common random numbers</strong> on (<DocLink to="scenarios#each-setting">settings</DocLink>),
                  then run again.
                </>
              ),
            },
            {
              q: <>“No baseline: every scenario with results ran exploratory”</>,
              a: (
                <>
                  An exploratory run cannot be the baseline. Run your model or one of its scenarios without the tick at{" "}
                  <strong>Exploratory run (unvalidated)</strong>, and choose that as the baseline.
                </>
              ),
            },
            {
              q: (
                <>
                  <strong>Policy validation (auto)</strong> is missing in the list <strong>Baseline</strong>
                </>
              ),
              a: (
                <>
                  You made another run in Policies after you had saved the model, so the last result no longer belongs to
                  the model. Select the first row in the list of scenarios and choose <strong>Run this model</strong>.
                  This adds a scenario with “— run” in its name. If the run stops at a warning, set the tick at{" "}
                  <strong>Use engine defaults</strong> and choose <strong>Run</strong>. Then use this scenario as the
                  baseline.
                </>
              ),
            },
            {
              q: <>“… re-run one side for a paired experiment”</>,
              a: <>One result comes from an older version of the engine. Run that scenario again.</>,
            },
          ]}
        />
      </Section>

      <Section id="scope" title="Before you decide">
        <Bullets
          items={[
            <>
              <strong>Look at service and cost together.</strong> A higher fill rate that is paid for with too much stock
              is not a better plan.
            </>,
            <>
              <strong>Try the other disruption, too.</strong> A stock of boards helps when the board supplier fails. It
              does nothing when the plant stops.
            </>,
            <>
              <strong>The comparison is as good as the model.</strong> It says what would happen in your model, with
              your numbers. <DocLink to="known-limits#model-limits">Known limits</DocLink> says what a run leaves out.
            </>,
          ]}
        />
        <Callout tone="note" title="There is no export on this screen">
          <p>
            To take the numbers along, export the results of each run:{" "}
            <DocLink to="verifiable-exports">Verifiable exports</DocLink>.
          </p>
        </Callout>
      </Section>

      <Details title="For researchers: how the range is calculated">
        <P>
          For a like-for-like pair the range is the 95% confidence interval of the mean of the paired differences, one
          per repeat: mean ± t · s / √n with n − 1 degrees of freedom. It needs at least two repeats. For all other pairs
          it is Welch's interval for the difference of two independent means. In the example above, pairing gives ± 0.6
          where the independent interval gives ± 0.8.
        </P>
        <P>
          Each interval stands for itself. If you compare many scenarios and measures, some differences will look sure by
          chance alone.
        </P>
      </Details>

      <Section id="related" title="Next">
        <RelatedCards slugs={["reading-your-results", "seeds-replications-confidence"]} />
      </Section>
    </>
  );
}
