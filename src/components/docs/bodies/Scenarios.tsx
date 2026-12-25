// Experiments, page 2: what a scenario is and what its settings do.
//
// The run window (52 to 520 weeks, 52 measured, 13 kept free at the end) is the
// engine's own rule in `project_map.py`; the settings without effect were tried
// one by one with the example project.

import {
  DocPageTitle, Section, P, Bullets, Callout, Defs, QA, Steps, DocLink, RelatedCards,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function Scenarios() {
  return (
    <>
      <DocPageTitle slug="scenarios" />

      <Section id="what-a-scenario-is" title="What a scenario holds">
        <P>
          Your files describe the supply chain. Your <DocLink to="how-policies-work">policies</DocLink> describe how
          you run it. A scenario describes the situation it meets:
        </P>
        <Bullets
          items={[
            <>how long the run is and how often it is repeated (<strong>1 Setup</strong>);</>,
            <>
              what goes wrong, and how you answer it (<strong>2 Recovery playbook</strong>):{" "}
              <DocLink to="disruptions">disruptions</DocLink>, changes in demand and{" "}
              <DocLink to="recovery-playbooks">responses</DocLink>.
            </>,
          ]}
        />
        <P>
          In the tutorial, “Board disruption” is a scenario: 65 weeks, 3 repeats, and the board supplier delivers 80%
          less in weeks 16 to 19.
        </P>
      </Section>

      <Section id="templates" title="Make, copy, delete">
        <Steps
          steps={[
            {
              title: "Make one from your model",
              where: "Click your model in the list, then “New scenario from it”",
              body: (
                <>
                  Leave <strong>Start from</strong> on <strong>Validated baseline</strong>. The scenario then has the
                  same run settings as your model, and the two can be compared. This works as long as your data and
                  your policies are still the ones you validated; if not, copy a scenario instead.
                </>
              ),
              check: <>the new name in the list. Click it to open it.</>,
            },
            {
              title: "Or copy one you have",
              where: "The symbol ⧉ in its row",
              body: <>The copy has all settings, but no results. This is the best way to try one change.</>,
            },
            {
              title: "Delete one",
              where: "The symbol ✕ in its row",
              body: (
                <>
                  After the question “Delete scenario …?” the scenario is gone together with the results of all its
                  runs. There is no way back.
                </>
              ),
            },
          ]}
        />
        <Callout tone="tip" title="Change one thing at a time">
          <p>
            In the tutorial, run 2 differs from run 1 only by the disruption, and run 3 differs from run 2 only by the
            safety stock. So each difference has exactly one cause. If you change two things at once, you cannot tell
            which one did it.
          </p>
        </Callout>
      </Section>

      <Section id="the-settings" title="The run window: how many weeks count">
        <P>
          Not every week of a run counts in the results. First comes the{" "}
          <DocLink to="glossary#warm-up">warm-up</DocLink>. After it, at most 52 weeks are measured, and the last weeks
          only make sure that late orders can still arrive. The rule is:
        </P>
        <P>
          <strong>measured weeks = length of the run − 13, but never more than 52</strong>
        </P>
        <DocFigure id="scenario-window" />
        <P>
          So a run of 52 weeks measures 39, a run of 60 weeks 47, and 65 weeks is the shortest run that measures a whole
          year. If your warm-up is longer than 13 weeks, add the weeks above 13 to the length; otherwise the run ends too
          early. The line under the settings says what your run does: “65 wk horizon · measures 52 wk after a 8 wk warm-up
          · 5 wk run, not measured”.
        </P>
      </Section>

      <Section id="each-setting" title="Each setting">
        <P>
          The settings are locked at first, because they come from your model.{" "}
          <DocLink to="simulation-lab#change-settings">Unlock settings</DocLink> opens them.
        </P>
        <Defs
          items={[
            {
              term: "Planning horizon (weeks)",
              def: "The length of the run, 52 to 520 weeks.",
            },
            {
              term: "Steady state starts at (weeks)",
              def: (
                <>
                  The length of the warm-up: 8 means that week 8 is the first one that counts. It is only used when{" "}
                  <strong>Warm-up detection</strong> is on <strong>manual</strong>.
                </>
              ),
            },
            {
              term: "Warm-up detection",
              def: (
                <>
                  <strong>manual</strong> uses your number. <strong>auto</strong> lets the engine find the week by
                  itself, and then two scenarios can get two different warm-ups. For a comparison, manual is better.
                </>
              ),
            },
            {
              term: "Replications (runs)",
              def: (
                <>
                  How often the run is repeated with other random numbers, 1 to 200.{" "}
                  <DocLink to="seeds-replications-confidence">How many repeats?</DocLink> helps you choose.
                </>
              ),
            },
            {
              term: "Seed",
              def: (
                <>
                  The number the random draws start from. The same seed gives the same results. Use the same one in
                  every scenario you compare.
                </>
              ),
            },
            {
              term: "Common random numbers",
              def: "Leave it on. Then the comparison knows that both scenarios met the same demand.",
            },
            {
              term: "Stopping rule",
              def: (
                <>
                  Leave it on <strong>fixed horizon</strong>. The other choice has no effect at the moment.
                </>
              ),
            },
            {
              term: "Primary KPI",
              def: (
                <>
                  Which measure is put first in the results. Leave it on <strong>Fill rate</strong>: the run does not
                  measure <DocLink to="glossary#otif">OTIF</DocLink>, lead time, profit or utilization under these names.
                </>
              ),
            },
          ]}
        />
        <P>
          The word <strong>inherited</strong> beside a value means that it comes from your model;{" "}
          <strong>edited</strong> means that it differs from the application's standard value.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“A different horizon is a different world: this scenario will not inherit the validation and its badge will read stale.”</>,
              a: (
                <>
                  You are about to make a scenario with another length (“horizon”) than your model. Its results cannot be
                  compared one to one. If you need a longer run, make a new{" "}
                  <DocLink to="model-validation">Validated Model</DocLink> with that length.
                </>
              ),
            },
            {
              q: <>My model has 3 repeats, the new scenario has 10</>,
              a: (
                <>
                  You changed your data or your policies after saving the model. Then a new scenario starts with 10
                  repeats and an automatic warm-up, although the window promises the settings “from the validation”. The box above the
                  stages lists the difference: “Deviations (recorded on the run): Replications: 3 → 10”. Delete the
                  scenario and copy one that has the right settings (⧉), or{" "}
                  <DocLink to="simulation-lab#change-settings">unlock the settings</DocLink> and type them.
                </>
              ),
            },
            {
              q: <>“40 weeks is shorter than the engine runs — it runs at least 52 weeks.”</>,
              a: <>Type 52 or more, better 65.</>,
            },
            {
              q: <>“No validated baseline yet — run Run &amp; Validate in Policies.”</>,
              a: (
                <>
                  <strong>Validated baseline</strong> is grey because there is no model. Make one, or choose{" "}
                  <strong>Engine defaults</strong> for a first look.
                </>
              ),
            },
            {
              q: <>The <strong>Library</strong> says “No templates in this category.”</>,
              a: (
                <>
                  The ready-made scenarios are not available at the moment. Two of the{" "}
                  <DocLink to="stress-tests">stress tests</DocLink> are a good replacement.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["disruptions", "seeds-replications-confidence"]} />
      </Section>
    </>
  );
}
