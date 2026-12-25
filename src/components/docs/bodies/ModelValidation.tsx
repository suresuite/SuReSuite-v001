// Checks and trust, page 3: from a run to a Validated Model.
//
// The steps, labels and messages were read on the screen with the example
// project. The two comparisons with observed figures use made-up weeks and the
// results the application gave for them.

import {
  DocPageTitle, Section, P, Bullets, Callout, Code, Defs, Details, QA, Steps, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function ModelValidation() {
  return (
    <>
      <DocPageTitle slug="model-validation" />

      <Section id="what-it-is" title="The four steps">
        <P>
          You do this in <AppLink to="/policies">Policies</AppLink>, on the card <strong>4 Run &amp; validate</strong>.
          The run is always one without a disruption. The{" "}
          <DocLink to="your-first-project#baseline">tutorial</DocLink> goes through the steps with real numbers.
        </P>
        <Steps
          steps={[
            {
              title: "1 Verification",
              body: (
                <>
                  Choose <strong>Run checks</strong> and clear everything that is red;{" "}
                  <DocLink to="verify-your-inputs">Verify your inputs</DocLink> helps.
                </>
              ),
              check: <>“Verification complete — 1 finding(s).”</>,
            },
            {
              title: "2 Run simulation",
              body: (
                <>
                  Choose <strong>Multiple runs</strong>. Type the number of repeats beside <strong>auto</strong> (10
                  is a good start; 3 are enough when nothing varies), and the length of the run in weeks. Under{" "}
                  <strong>Focal KPIs</strong> keep only the measures by which you want to judge the model. If you have{" "}
                  <a href="#verdicts" className="docs-link">real figures</a>, keep only those you have figures for. Choose{" "}
                  <strong>Run replications</strong>.
                </>
              ),
              check: <>“succeeded”, with the fill rate and the revenue.</>,
            },
            {
              title: "3 Warm-up detection",
              body: (
                <>
                  Choose <strong>Auto-detect</strong>. The application looks for the week from which the run no longer
                  depends on the stock you started with. The weeks before it are the{" "}
                  <DocLink to="glossary#warm-up">warm-up</DocLink> and are not counted.
                </>
              ),
              check: (
                <>
                  “Warm-up: week 2 — the latest over 2 KPI(s) and the engine's own estimate from 10 replication(s).”
                </>
              ),
            },
            {
              title: "4 Validation",
              body: (
                <>
                  Compare the run with real figures, or say why it makes sense. Both ways are described below. Then
                  type a <strong>Model name</strong>, pick the <strong>Planning period</strong> and choose{" "}
                  <strong>Save Validated Model</strong>. The period is a quarter such as 2026Q4. It becomes part of the
                  model&apos;s name; no run reads it.
                </>
              ),
              check: <>“Validated Model saved — open it in the Simulation Lab.”</>,
            },
          ]}
        />
      </Section>

      <Section id="verdicts" title="If you have real figures">
        <P>
          Take a measure you know for the past, for example the fill rate of each of the last twelve weeks. Calculate it
          as the run does: the value you delivered in the week it was ordered, divided by the value ordered in that week. A
          late delivery does not count. Leave out weeks in which a supplier or the plant failed, because this run has no
          disruption.
        </P>
        <P>
          Write a CSV file with one line per week. The application reads only the <strong>last column</strong>, so the
          number must stand there. Write it in percent and with a decimal point: 98.4, not 0.984 and not 98,4.
        </P>
        <Code>{"week,fill_rate\nweek 40,100.0\nweek 41,100.0\nweek 42,98.4"}</Code>
        <P>
          In step 4 choose <strong>CSV (%)</strong> beside <strong>Fill rate</strong>, pick the file, then choose{" "}
          <strong>Run validation</strong>. The application compares your weeks with the weeks of the run, twice: once
          the average, once how the values spread. A table then says <strong>pass</strong> or <strong>fail</strong>.
        </P>
        <P>
          An example with made-up weeks. The run delivered 99.6% on average. Twelve real weeks with an average of
          99.55% pass. Twelve real weeks with an average of 92.9% fail: this model is too optimistic.
        </P>
        <Callout tone="note" title="“Pass” is not a proof">
          <p>
            It means that the application found no clear difference. With few weeks, even a wrong model can pass. It
            needs at least five.
          </p>
        </Callout>
      </Section>

      <Section id="no-figures" title="If you have none">
        <P>
          Leave the CSV buttons alone. In the box <strong>Face validation</strong> write in one or two sentences why
          the result makes sense, for example: “Every capacity is above the demand, so every order should arrive on
          time.” The model keeps your sentence and shows <strong>basis face</strong>, so everyone can see that it was
          judged and not measured.
        </P>
      </Section>

      <Section id="the-binding" title="What the model keeps">
        <DocFigure id="validation-binding" />
        <Bullets
          items={[
            <>
              <strong>Your data and your policies</strong>, as they were at that moment. A later upload does not change
              the model.
            </>,
            <>
              <strong>The run settings</strong>: number of repeats, seed, warm-up, length of the run. A new scenario in
              the Simulation Lab starts with them, as long as you did not{" "}
              <DocLink to="scenarios#what-goes-wrong">change your data or your policies</DocLink> since.
            </>,
            <>
              <strong>The engine version</strong>, the results of the check, your sentence, your name and the date.
            </>,
          ]}
        />
      </Section>

      <Section id="what-a-card-adopts" title="How many repeats it takes over">
        <P>
          Not the number you typed, but the number the application worked out from your runs. In step 4 the line{" "}
          <strong>Replication adequacy</strong> shows it, for example “recommend n = 10 for ±5% at 95% confidence”.
          The more your results differ from repeat to repeat, the higher it is.
        </P>
        <Callout tone="warning" title="It can be 1, and then no result has a range">
          <p>
            The application is content when an average is exact to ±5%. For a fill rate that is so generous that one repeat
            is usually enough. So if <strong>Fill rate</strong> is your only measure, you often read “recommend n = 1”, and
            every new scenario starts with one repeat. Then type the number yourself in each scenario:{" "}
            <DocLink to="simulation-lab#change-settings">unlock its settings</DocLink>. 10 repeats are{" "}
            <DocLink to="seeds-replications-confidence#how-many">a good start</DocLink>.
          </p>
        </Callout>
        <P>
          The formula is n* = (t · s / (ε · mean))², rounded up. Here s is the standard deviation over your repeats, and t
          the 97.5% quantile of Student&apos;s t for n − 1 degrees of freedom. ε is the field{" "}
          <strong>Target half-width</strong> in step 3; it starts at 0.05, which is ±5%. The largest n* over the chosen
          measures counts, up to 200. If the mean of a measure is 0, the number you ran counts for it.
        </P>
      </Section>

      <Section id="the-badge" title="Valid or stale?">
        <P>
          After you saved a model you may change policies or upload new files. Two marks then say whether the model still
          fits. One asks only about your data, the other about your data and your policies. So after a changed policy you
          read “valid” beside the model and “stale” beside the Run button, and both are right.
        </P>
        <Defs
          items={[
            {
              term: "valid, beside the model in the Lab",
              def: (
                <>
                  Your data is still the data you validated. A changed policy does not matter here, because a run of the
                  model uses the policies it was saved with. If the data changed, you read “data changed since
                  validation → a run replays the validated data” instead.
                </>
              ),
            },
            {
              term: "stale, beside the Run button and in step 1 on Policies",
              def: (
                <>
                  Your present policies or data are not the ones of the model, or your last run on Policies used another
                  engine version. Point at the word to see which. Beside a result it always means the engine:{" "}
                  <DocLink to="engine-versions#how-to-read">does that change my result?</DocLink>
                </>
              ),
            },
            {
              term: "unvalidated",
              def: "There is no Validated Model yet, or the run was an exploratory one.",
            },
          ]}
        />
        <P>
          You can go on working with a stale model; it answers with the old policies and data. To work with the new ones,
          go through the four steps again and save a new model.{" "}
          <DocLink to="simulation-lab#the-gate">Your scenarios can then run on it</DocLink>. If you change the values
          back, the word “stale” goes away. Only saved changes count, not a cell you typed and did not save.
        </P>
        <P>
          A Validated Model cannot be deleted. The Lab lists them all, and a second model of the same data and policies
          takes the place of the first.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <><strong>Continue</strong> stays grey</>,
              a: (
                <>
                  The step is not finished. Point at the button: “Complete the current step first”. After{" "}
                  <strong>Auto-detect</strong> this happens when the warm-up found is week 0. Type a week yourself, for
                  example 8.
                </>
              ),
            },
            {
              q: <>“max_backlog has no test — every selected KPI must pass, or be deselected.”</>,
              a: (
                <>
                  <Term>max_backlog</Term> is the measure <strong>Max backlog</strong>. You uploaded figures for
                  another measure only. Go back to step 2 and switch the other one off under{" "}
                  <strong>Focal KPIs</strong>, or upload figures for it too.
                </>
              ),
            },
            {
              q: <>“fill_rate failed — a statement does not override a failing test.”</>,
              a: (
                <>
                  The run and reality are too far apart. The usual reasons are a capacity that is too high, a demand
                  that is too smooth, or lead times that are too short. Correct them, save, and start again with step 1.
                </>
              ),
            },
            {
              q: <>“No KPI could be tested — record a face-validation statement to adopt on face validity.”</>,
              a: <>There are no real figures and the box Face validation is empty. Write your reason there.</>,
            },
            {
              q: <>“Run &amp; Validate is part of editing policies. Your role here runs simulations from the Simulation Lab.”</>,
              a: (
                <>
                  Your role in this project may run a model but not make one. Ask someone who edits the project; see{" "}
                  <DocLink to="roles-and-capabilities">Roles and capabilities</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Details title="For researchers: the tests">
        <P>
          The comparison uses a two-sample Kolmogorov–Smirnov test and Welch's t-test. A measure passes when both
          p-values are at least 0.05. For the fill rate the sample is every week after the warm-up in every repeat; for
          the other measures it is one value per repeat. The weeks of one run depend on each other, so read the p-values
          as a guide.
        </P>
      </Details>

      <Section id="related" title="Next">
        <RelatedCards slugs={["simulation-lab", "seeds-replications-confidence"]} />
      </Section>
    </>
  );
}
