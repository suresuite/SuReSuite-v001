// Experiments, page 3: what a disruption is and how to set one.
//
// Every number is a run of the example project (65 weeks, warm-up 8 weeks,
// S-BOARD cut from week 16) with only the named value changed; the complete stop
// was run both ways, as 99% less and as a delay. The rules for late starts, cuts without a capacity and the limit of five events are the
// engine's, in `project_map.py`.

import {
  DocPageTitle, Section, P, Bullets, Defs, Details, DocTable, QA, Steps, DocLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function Disruptions() {
  return (
    <>
      <DocPageTitle slug="disruptions" />

      <Section id="the-live-one" title="Add a disruption">
        <Steps
          steps={[
            {
              title: "Open the stage",
              where: "Simulation Lab › your scenario › 2 Recovery playbook",
              body: <>Choose <strong>Add disruption event</strong> under <strong>Disruption schedule</strong>.</>,
            },
            {
              title: "Who and what",
              body: (
                <>
                  <strong>Disrupted node</strong>: your plant or one of your suppliers. <strong>Effect</strong>:{" "}
                  <strong>Lead-time delay</strong> or <strong>Capacity reduction</strong>; the next section helps you
                  choose.
                </>
              ),
            },
            {
              title: "When and how long",
              body: (
                <>
                  <strong>Disruption event start time</strong> is a week of the run. Week 0 is the first week of the
                  project, so week 16 of a project that starts on 1 January begins on 23 April.{" "}
                  <strong>Disruption event duration</strong> is 1 to 52 weeks.
                </>
              ),
            },
            {
              title: "How much",
              body: (
                <>
                  Only for a capacity reduction: <strong>Capacity lost</strong>, from 1 to 99%. The line below repeats it
                  the other way round: “20% of the node's weekly capacity remains.” For a supplier that can make
                  nothing at all, take 99.
                </>
              ),
              check: <>the event as one line, for example “Capacity reduction 80% · Supplier S-BOARD · weeks 16–19”.</>,
            },
          ]}
        />
        <P>
          A scenario can have up to five events: <a href="#two-events" className="docs-link">when two things go wrong</a>.
        </P>
      </Section>

      <Section id="the-split" title="Late or less?">
        <Defs
          items={[
            {
              term: "Lead-time delay: the goods exist, but they do not come",
              def: (
                <>
                  A closed port, a strike, a border. Nothing arrives in these weeks, and in the first week afterwards
                  everything arrives at once. For the plant it means that it stands still: nothing is produced in these
                  weeks.
                </>
              ),
            },
            {
              term: "Capacity reduction: less can be made",
              def: (
                <>
                  A fire, a broken machine, missing staff. The supplier ships at most the rest of its weekly capacity.
                  What it owes you follows later, at the speed of its normal capacity.
                </>
              ),
            },
          ]}
        />
        <DocFigure id="disruption-models" />
        <P>
          <strong>Does nothing come at all?</strong> Then ask what happens afterwards. If the goods are only stuck, choose
          the delay. If nothing is made, choose a capacity reduction of 99%, because the goods still have to be made and
          sent. The difference counts: four weeks of S-BOARD cost €12,000 as a delay and €17,730 with 99% less. The
          customer goes short for two weeks in the first case and for three in the second.
        </P>
        <P>
          When a supplier fails, the customer notices it two weeks later: in the first week the last full delivery still
          arrives, in the second your stock helps out. When the plant stops, the customer goes short in the same week,
          because the example project keeps no finished units.
        </P>
      </Section>

      <Section id="the-original" title="How much and how long">
        <P>
          <strong>A cut hurts only when the rest is less than you need.</strong> S-BOARD can ship 150 boards a week and
          you need 100. So a cut of up to one third changes nothing. Above that, lost sales grow in step:
        </P>
        <DocTable
          head={["Capacity lost, 4 weeks", "Fill rate", "Lost sales"]}
          rows={[
            ["30%", "100%", "€0"],
            ["40%", "99.4%", "€1,800"],
            ["60%", "97.7%", "€7,200"],
            ["80%", "96.0%", "€12,600"],
            ["99%", "94.3%", "€17,730"],
          ]}
        />
        <P>
          <strong>Your stock covers one week.</strong> With a cut of 80%, each further week costs €4,200: the customer
          gets 30 units instead of 100, and a unit is worth €60. “Recovery” is the time from the start of the disruption
          until deliveries are back to normal.
        </P>
        <DocTable
          head={["Length", "Fill rate", "Lost sales", "Recovery"]}
          rows={[
            ["1 week", "100%", "€0", "0 weeks"],
            ["2 weeks", "98.7%", "€4,200", "3 weeks"],
            ["4 weeks", "96.0%", "€12,600", "5 weeks"],
            ["8 weeks", "90.6%", "€29,400", "9 weeks"],
            ["12 weeks", "85.2%", "€46,200", "13 weeks"],
          ]}
        />
      </Section>

      <Section id="two-events" title="When two things go wrong">
        <P>
          Put both events into <strong>one</strong> scenario. Do not add up the results of two scenarios, because the losses
          can overlap. Here S-BOARD delivers 50% less in weeks 16 to 23, and the plant stands still for one week:
        </P>
        <DocTable
          head={["What happens", "Fill rate", "Lost sales"]}
          rows={[
            ["Only S-BOARD", "96.6%", "€10,500"],
            ["Only the plant", "98.1%", "€6,000"],
            ["Both, the plant stops in week 20", "96.6%", "€10,500"],
            ["Both, the plant stops in week 26", "94.7%", "€16,500"],
          ]}
        />
        <P>
          In week 20 boards are short anyway. They pile up while the plant stands still, and it uses them afterwards, because
          it can make 150 a week and needs 100. In week 26 S-BOARD delivers in full again, and the stop costs its full
          €6,000.
        </P>
        <P>
          If two events hit the same place in the same week, only the stronger one counts.
        </P>
      </Section>

      <Section id="start-week" title="Choose the start week">
        <Bullets
          items={[
            <>
              <strong>Not in the warm-up.</strong> The engine then moves the start to the first week that counts, and
              cannot tell you how long the recovery takes.
            </>,
            <>
              <strong>A few weeks after the warm-up</strong>, so that the result has a “before” to compare with. A new
              event starts four weeks after it.
            </>,
            <>
              <strong>Not at the end.</strong> A run of 65 weeks with a warm-up of 8 counts the weeks 8 to 59. The same
              cut in weeks 58 to 61 shows a fill rate of 100%, because the customer goes short only from week 60.
            </>,
          ]}
        />
        <P>
          <DocLink to="scenarios#the-settings">Scenarios</DocLink> shows which weeks count.
        </P>
      </Section>

      <Section id="demand" title="When demand changes instead">
        <P>
          Below the schedule there is a second list, <strong>Changes in customer demand</strong>. Pick a product under{" "}
          <strong>Add a change for</strong> and choose <strong>Add</strong>. The card says in words what you set: “All
          customers order 50% more P-CONTROL in weeks 12–19.” You can change the customer, the start week, the length
          and the size: 50 means half as much again, −100 means no orders at all.
        </P>
        <P>
          In the example project the plant can make 150 units a week and the customer normally orders 100. For four
          weeks from week 16, up to 50% more is no problem. With 60% more, sales of €2,400 are lost; with twice the
          demand, €12,000.
        </P>
        <P>A scenario can hold up to ten such changes, together with disruptions or without.</P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>The disruption changes nothing</>,
              a: (
                <>
                  There are four usual reasons. Your stock covers it. The rest of the capacity is still enough. The
                  weeks do not count (see above). Or you are looking at the result from before the change: run again.
                </>
              ),
            },
            {
              q: <>“This supplier has no weekly capacity, so the engine runs a capacity reduction as a lead-time delay.”</>,
              a: (
                <>
                  The capacity of this supplier is blank, which means unlimited, and 80% less of unlimited is still
                  unlimited. So the run holds back everything in these weeks, as if you had chosen the delay. Fill in{" "}
                  <DocLink to="suppliers#blank-capacity">its capacity</DocLink> if you want a partial cut. The pre-run
                  check says the same with other words.
                </>
              ),
            },
            {
              q: <>“Inside the 8 wk warm-up, which no KPI measures — the engine moves it to week 8 and cannot measure recovery for it.”</>,
              a: <>Choose a later start week, for example 12 or 16.</>,
            },
            {
              q: <>“Starts on the first measured week — no pre-disruption week, so recovery (TTR/TTS) is not measured.”</>,
              a: <>There is no normal week before the disruption to compare with. Start at least one week later.</>,
            },
            {
              q: <>“No supplier or plant named “S-OLD” in this project's data — this event is skipped.”</>,
              a: <>The supplier no longer exists under this code. Choose another one under Disrupted node.</>,
            },
            {
              q: <>“The scenario has 6 disruption events; the engine runs the first 5 and drops 1.”</>,
              a: <>Remove an event, or spread the events over two scenarios.</>,
            },
            {
              q: <><strong>Calendar week</strong> and <strong>Date</strong> are grey</>,
              a: (
                <>
                  That is a known fault: they stay grey even when the project has a start date. Count the weeks from the
                  start of the project and type the <strong>Run week</strong>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Details title="For developers: where a disruption is stored">
        <P>
          In the scenario itself, as the list <Term>disruption_schedule</Term>, and in every run as a copy of it. The
          database also holds five older tables whose names start with <Term>disruption_scenario</Term>. No screen
          writes them and no run reads them. <DocLink to="all-tables">All tables</DocLink> lists their columns.
        </P>
      </Details>

      <Section id="related" title="Next">
        <RelatedCards slugs={["recovery-playbooks", "reading-your-results"]} />
      </Section>
    </>
  );
}
