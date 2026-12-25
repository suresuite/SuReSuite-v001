// Experiments, page 7: the ready-made stress tests.
//
// Which presets work is read from the engine's own rule (`STRESS_PRESETS`), so
// this page cannot promise one that the application has switched off. The
// results are runs of the example project, 65 weeks, warm-up 8.

import {
  DocPageTitle, Section, P, Bullets, Callout, Defs, QA, Steps, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { STRESS_PRESETS, STRESS_TESTS } from "@/components/docs/generated/policy.generated";

/** What each preset is for, and how to build it by hand while it is switched off. */
const BY_HAND: Record<string, { by: JSX.Element; result: string }> = {
  material_shortage: {
    by: (
      <>
        <strong>Capacity reduction</strong> 50%, 3 weeks from week 17, on the supplier of that material
      </>
    ),
    result: "98.6%, when S-BOARD is the supplier",
  },
  lead_time_shock: {
    by: (
      <>
        <strong>Lead-time delay</strong>, 4 weeks from week 17, one event for each supplier (at most five)
      </>
    ),
    result: "94.2%, with both suppliers late",
  },
  demand_surge: {
    by: (
      <>
        <strong>Changes in customer demand</strong>, +40%, 3 weeks from week 17
      </>
    ),
    result: "99.2%",
  },
  multi_hit: {
    by: (
      <>
        <strong>Lead-time delay</strong> on your largest supplier, 2 weeks from week 17, and{" "}
        <strong>Changes in customer demand</strong>, +30%, 2 weeks from week 19
      </>
    ),
    result: "98.1%",
  },
  nexus_attack: {
    by: (
      <>
        <strong>Lead-time delay</strong>, 2 weeks from week 17, on the supplier that is most important in your{" "}
        <DocLink to="network-science-metrics">network</DocLink>
      </>
    ),
    result: "98.1%, when it is S-BOARD",
  },
};

export default function StressTests() {
  const usable = STRESS_PRESETS.filter((p) => p.reachesEngine).length;
  const off = STRESS_PRESETS.filter((p) => BY_HAND[p.id]);

  return (
    <>
      <DocPageTitle slug="stress-tests" />

      <Section id="what-the-button-does" title="Start one">
        <Steps
          steps={[
            {
              title: "Open the list",
              where: "Simulation Lab › Stress-test experiments",
              body: <>The box is above your scenarios, on the left.</>,
            },
            {
              title: "Choose a test",
              body: (
                <>
                  <strong>Single-supplier outage</strong> or <strong>Plant shutdown</strong>. The others are grey, and a
                  line in red says why.
                </>
              ),
              check: (
                <>
                  “Stress test ready: Single-supplier outage”, and a new scenario in the list. Its name begins with{" "}
                  <Term>[Stress]</Term>.
                </>
              ),
            },
            {
              title: "Open the new scenario and run it",
              body: (
                <>
                  Click it in the list; it does not open by itself. The disruption is already filled in, and you can
                  change it in <strong>2 Recovery playbook</strong>. Then go to <strong>3 Run</strong>.
                </>
              ),
            },
          ]}
        />
        <Callout tone="warning" title="Look at the number of repeats first">
          <p>
            If you changed your policies after saving your model, the new scenario has 10 repeats and an automatic
            warm-up instead of the settings of your model.{" "}
            <DocLink to="scenarios#what-goes-wrong">What to do then</DocLink>.
          </p>
        </Callout>
      </Section>

      <Section id="the-presets" title={`The ${usable === 2 ? "two" : usable} tests that work`}>
        <Defs
          items={[
            {
              term: "Single-supplier outage",
              def: "Your largest supplier delivers nothing in weeks 17 and 18, and everything in week 19. In the example project S-CASE is late: fill rate 98.1%, lost sales €6,000, back to normal after 2 weeks.",
            },
            {
              term: "Plant shutdown",
              def: "The plant makes nothing in weeks 17 and 18. In the example project: fill rate 96.2%, lost sales €12,000, back to normal after 2 weeks.",
            },
          ]}
        />
        <P>
          “Largest” means: the most units per week in your inbound file. That is not always the most important supplier.
          In the example S-CASE is chosen because it ships 200 housings a week and S-BOARD only 100 boards, although the
          product needs both.
        </P>
      </Section>

      <Section id="making-one-real" title="Build the others by hand">
        <P>
          The other five are switched off, because the engine cannot carry them out as they are written. You get the
          same question answered with a scenario of your own. The application can disturb suppliers, the plant and the
          demand:
        </P>
        <Defs
          items={off.map((p) => ({
            term: p.label,
            def: (
              <>
                {BY_HAND[p.id].by}. In the example project the fill rate is then {BY_HAND[p.id].result}.
              </>
            ),
          }))}
        />
        <P>
          <DocLink to="disruptions">Disruptions</DocLink> explains the fields.
        </P>
      </Section>

      <Section id="what-the-numbers-mean" title="Good to know">
        <Bullets
          items={[
            <>
              <strong>One test answers one question:</strong> what happens if exactly this fails for exactly this long.
              It does not tell you which failure is the worst.
            </>,
            <>
              <strong>To find your weakest supplier</strong>, make one scenario per supplier with the same disruption, run
              them all and put them side by side in{" "}
              <DocLink to="experiments-and-comparison">Compare</DocLink>. There is no button that does this for all
              suppliers at once.
            </>,
            <>
              <strong>Start weeks matter.</strong> The same outage can cost more or less when it hits just before or
              just after a delivery. Try two or three start weeks before you trust a small difference.
            </>,
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“The engine cannot disrupt material targets yet — this run would complete with no disruption at all.”</>,
              a: <>This test is switched off. Build it by hand, as shown above.</>,
            },
            {
              q: <>“Cannot launch this stress test: this project has no inbound lanes to resolve a primary supplier from — upload inbound logistics first.”</>,
              a: (
                <>
                  The application does not know your largest supplier. Upload{" "}
                  <DocLink to="inbound-logistics">inbound logistics</DocLink> first.
                </>
              ),
            },
            {
              q: <>The fill rate stays at 100%</>,
              a: (
                <>
                  Your stock covers the outage. That is a good result, not an error. Make the disruption longer, week by
                  week, until you see what your supply chain can take.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-a-sweep-would-be" title="The Nexus stress test">
        <P>
          On the network pages there is a card with the name <strong>Nexus node prediction</strong>. It shows results
          that were calculated outside the application, for one project at a time. If it says “Not prepared for this
          project yet.”, there is nothing to see, and you cannot start it yourself.
        </P>
      </Section>

      <Section id="the-engine-battery" title="For researchers: test series in the engine library">
        <P>
          The Python library of the engine can run whole series, for example every supplier with several lengths. No
          screen of the application uses them. Of the {STRESS_TESTS.length} series that are planned,{" "}
          {STRESS_TESTS.filter((t) => t.runnable).length} exist:
        </P>
        <Bullets
          items={STRESS_TESTS.filter((t) => t.runnable).map((t) => (
            <>
              <strong>{t.id}</strong> <Term>{t.entrypoint}</Term>:{" "}
              {t.id === "ST-1"
                ? "every supplier delivers late, for 5, 8 and 10 weeks."
                : "every supplier loses 25, 50, 75 and 100% of its capacity, for 4 and 8 weeks."}
            </>
          ))}
        />
        <P>
          They return one line per case with all measures and a list of the suppliers from the most to the least
          vulnerable. The engine reference describes them in <Term>scsim/docs/stress-tests.md</Term>.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["disruptions", "experiments-and-comparison"]} />
      </Section>
    </>
  );
}
