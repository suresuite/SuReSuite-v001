// Experiments, page 1: how to work in the Simulation Lab.
//
// Labels, states and messages were read on the screen with the example project.
// The page owns the way through the five stages. What a disruption or a response
// does is on its own page.

import {
  DocPageTitle, Section, P, Bullets, Callout, Defs, QA, Steps, DocLink, AppLink, RelatedCards,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function SimulationLab() {
  return (
    <>
      <DocPageTitle slug="simulation-lab" />

      <Section id="the-rail" title="The five stages">
        <P>
          The <AppLink to="/simulation-lab">Simulation Lab</AppLink> works from a saved{" "}
          <DocLink to="model-validation">Validated Model</DocLink>. It is the starting point: a run without a
          disruption whose result you accepted. Everything you try here is a{" "}
          <DocLink to="glossary#scenario">scenario</DocLink>: it says what is different, for example a disruption, and runs
          on the model that is chosen in the box <strong>Model</strong> above the stages. If you have no model yet, you can
          still take a first look with an <a href="#the-gate" className="docs-link">exploratory run</a>.
        </P>
        <DocFigure id="run-sequence" />
      </Section>

      <Section id="setup" title="Run your first scenario">
        <Steps
          steps={[
            {
              title: "Make a scenario",
              where: "Click your model in the list on the left",
              body: (
                <>
                  Choose <strong>New scenario from it</strong>, type a name and choose <strong>Create</strong>. The new
                  scenario is not opened by itself: click it in the list.
                </>
              ),
              check: <>its name at the top and the five stages below it.</>,
            },
            {
              title: "Look at the settings",
              where: "1 Setup",
              body: (
                <>
                  Nothing to do here at first. Length of the run, warm-up and number of repeats come from your model
                  and are locked. <DocLink to="scenarios">Scenarios</DocLink> explains each of them. Only if the box
                  above lists “Deviations”, read{" "}
                  <DocLink to="scenarios#what-goes-wrong">why they differ from your model</DocLink>.
                </>
              ),
            },
            {
              title: "Say what goes wrong",
              where: "2 Recovery playbook",
              body: (
                <>
                  Choose <strong>Add disruption event</strong> and fill in who, when, how long and how much. The{" "}
                  <DocLink to="your-first-project#disrupt">tutorial</DocLink> shows it with numbers, and{" "}
                  <DocLink to="disruptions">Disruptions</DocLink> explains the choices.
                </>
              ),
              check: <>“1 event” in the row of the stage.</>,
            },
            {
              title: "Run it",
              where: "3 Run",
              body: (
                <>
                  Read the findings under <strong>Pre-run check</strong>. If there are only warnings and you accept
                  them, tick <strong>Use engine defaults (1 warning)</strong>. Then choose <strong>Run</strong>.
                </>
              ),
              check: <>“running”, a counter such as “2 / 3 replications”, then “done”.</>,
            },
            {
              title: "Read the result and compare",
              where: "4 Results and 5 Compare",
              body: (
                <>
                  <DocLink to="reading-your-results">Reading your results</DocLink> and{" "}
                  <DocLink to="experiments-and-comparison">Comparing scenarios</DocLink> go through both.
                </>
              ),
            },
          ]}
        />
        <P>
          There is no save button. Every change to a scenario is stored at once.
        </P>
      </Section>

      <Section id="how-a-run-goes" title="While it runs">
        <Defs
          items={[
            { term: "queued", def: "The run waits for a free place. If nobody ran anything for a while, the first run can take a little longer. If the word stays for more than a minute, load the page again: the run may be finished, and only the screen is behind." },
            {
              term: "running",
              def: (
                <>
                  The repeats arrive one after another. Wait for “done” before you read a number. The label “preliminary
                  (stub)” only says that the engine version is not written down yet. <strong>Cancel</strong> stops the
                  run.
                </>
              ),
            },
            { term: "done", def: "All repeats are there." },
            { term: "failed", def: "The run stopped, and a message says why. The usual reason is a setting without the data it needs." },
            { term: "cancelled", def: "You stopped it." },
          ]}
        />
        <P>
          You can close the page while a run is under way. It goes on, and the result is there when you come back.
        </P>
      </Section>

      <Section id="the-gate" title="Try something without a new model">
        <P>
          A run of your model always uses the data and policies you validated. To see what a changed policy or a new
          upload does, you do not need to validate again first:
        </P>
        <Steps
          steps={[
            {
              title: "Tick “Exploratory run (unvalidated)”",
              where: "In the box “Model”, above the stages",
              body: <>The run now uses your present data and your present policies.</>,
            },
            {
              title: "Choose Save version & run",
              where: "3 Run",
              body: (
                <>
                  If there are policy changes without a saved version, the button has this name. It saves the version and
                  starts the run.
                </>
              ),
              check: <>the mark “exploratory — unvalidated” on the run and its result.</>,
            },
          ]}
        />
        <P>
          The third run of the tutorial works like this. The mark stays with the result, so that nobody takes a trial
          for a checked model.
        </P>
        <P>
          Do you want to keep the change? Then <DocLink to="model-validation">save a new model</DocLink>. You need not
          make your scenarios again: open one, check that the box <strong>Model</strong> shows the new model, and run it
          again. The scenario keeps its own repeats and its own warm-up; the box lists them if they differ from the
          model.
        </P>
      </Section>

      <Section id="change-settings" title="Change the length, the repeats or the warm-up">
        <P>
          Choose <strong>Unlock settings</strong> in the box above the stages, then change the value in{" "}
          <strong>1 Setup</strong>. The box notes the difference, for example “Deviations (recorded on the run):
          Replications: 3 → 10”. <strong>Lock to the model</strong> closes the settings again, but does not take a
          change back; type the old value yourself.
        </P>
        <Callout tone="tip" title="Change it for every scenario you compare">
          <p>
            If one scenario has 3 repeats and the other 30, the comparison uses only the 3 that both have. So raise the
            number in both. To compare with a run without a disruption, make one more scenario from your model, set the
            same number there, and add nothing in stage 2.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“There is no Validated Model to run.”</>,
              a: (
                <>
                  Make one first: <DocLink to="model-validation">Model validation</DocLink>. Or tick{" "}
                  <strong>Exploratory run (unvalidated)</strong>.
                </>
              ),
            },
            {
              q: <>“Acknowledge 1 warning to run.”</>,
              a: (
                <>
                  The run would use a standard value for something you left blank. Open <strong>Details</strong> to see
                  which. Tick <strong>Use engine defaults (1 warning)</strong> if you accept it.
                </>
              ),
            },
            {
              q: <>“Fix 1 blocking finding to run.”</>,
              a: (
                <>
                  Something is missing that a run cannot do without.{" "}
                  <DocLink to="verify-your-inputs">Verify your inputs</DocLink> lists each message with its cure.
                </>
              ),
            },
            {
              q: <>“Identical results already exist from … OK — reuse the stored results. Cancel — re-run the simulation from scratch.”</>,
              a: (
                <>
                  You ran exactly the same thing before. Choose <strong>OK</strong>: a second calculation gives the same
                  numbers.
                </>
              ),
            },
            {
              q: <>“Your project's data changed since this model was validated.”</>,
              a: (
                <>
                  A run of the model still uses the old data. For the new data, tick{" "}
                  <strong>Exploratory run (unvalidated)</strong>, or save a new model.
                </>
              ),
            },
            {
              q: <>“Over capacity: …”</>,
              a: (
                <>
                  You or your organization reached a limit, and the rest of the line names it, for example the number of
                  runs at the same time. Wait for a run to finish, or run fewer repeats.
                </>
              ),
            },
            {
              q: <><strong>+10 reps</strong> does nothing</>,
              a: (
                <>
                  That is a known fault: the button does not add repeats at the moment. Unlock the settings, raise{" "}
                  <strong>Replications</strong> and run again.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="results" title="Good to know">
        <Bullets
          items={[
            <>
              <strong>Results always belong to the last run.</strong> If you change a scenario afterwards, the old
              result stays on the screen, and nothing marks it. Run again before you read or compare.
            </>,
            <>
              <strong>Results: older version</strong> in the list of stages means that your policies have changed since
              that run. It does not tell you about a changed disruption.
            </>,
            <>
              The first row in the list is your model. It is read-only, so a run of it (<strong>Run this model</strong>)
              appears as a new scenario.
            </>,
            <>
              The small symbol ⧉ in a row copies a scenario with all its settings but without its results. The copy gets
              “(copy)” after its name.
            </>,
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["disruptions", "reading-your-results"]} />
      </Section>
    </>
  );
}
