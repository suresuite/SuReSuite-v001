// Experiments: the Control Tower, and the same planning agents on the reader's own scenario.
//
// The figures of the three use cases belong to a recorded study of an invented company;
// `controlTowerPage.test.ts` compares them, the engine's assumptions and the two inputs
// that change nothing with the application. The figures of the tutorial are runs in the
// Simulation Lab (3 repeats, seed 1) of the scenario "Board disruption": agents off, agents
// on, everything on, and everything on with "Biggest spend first" and a budget. The runs
// with a smaller budget, a key customer, a warning and a second board supplier were made with
// the same engine, seed and files.

import {
  AppLink, Bullets, Callout, Defs, Details, DocLink, DocPageTitle, DocTable, P, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";

export default function ControlTower() {
  return (
    <>
      <DocPageTitle slug="control-tower" />

      <Section id="what-it-shows" title="What you see, and whose figures they are">
        <P>
          A planning agent is a small program that plays one department, one supplier or one customer. Every simulated
          week the agents send each other messages and agree on a plan, and the simulation follows it. They work by fixed
          rules. They are not the <DocLink to="ai-assistant">AI assistant</DocLink>, and your runs ask no AI model. The
          Simulation Lab calls them <strong>Coordinating agents</strong>.
        </P>
        <P>
          <AppLink to="/control-tower">Control Tower</AppLink> in the menu shows them at work in an invented company.{" "}
          <strong>None of its figures comes from your project</strong>, although your project’s name stands at the top.
          You choose one of three use cases with <strong>Open</strong>:
        </P>
        <Defs
          items={[
            {
              term: "1 · Prepare and react",
              def: (
                <>
                  A supplier stops for 16 weeks, and a key customer orders more at the same time. The agents have put
                  stock aside and booked capacity at another supplier. The{" "}
                  <DocLink to="glossary#fill-rate">fill rate</DocLink> is 75.8% with traditional planning and 100.0% with
                  the agents.
                </>
              ),
            },
            {
              term: "2 · Sense, assess, monitor",
              def: "A company behind that supplier reports a problem 8 weeks before the stop. With the agents, lost sales are €19,928 without this warning and €11,749 with it.",
            },
            {
              term: "3 · Business as usual",
              def: "No supplier stops, but a key customer orders more. The fill rate is 92.3% with traditional planning and 100.0% with the agents.",
            },
          ]}
        />
        <P>
          These are averages of recorded runs. When you change an input, the figures stay as they are until you press{" "}
          <strong>Run live</strong>. That calculates the invented company again, in your browser.
        </P>
      </Section>

      <Section id="your-own-scenario" title="Let the agents plan your own scenario">
        <P>
          Do this in the <AppLink to="/simulation-lab">Simulation Lab</AppLink>, with a scenario that already has a
          disruption. The example is <strong>Board disruption</strong> from{" "}
          <DocLink to="your-first-project#disrupt">the tutorial</DocLink>.
        </P>
        <Steps
          steps={[
            {
              title: "Copy the scenario",
              where: "Scenarios",
              body: <>Press ⧉ in its row and choose the copy. The original stays as it is, so that you can compare.</>,
            },
            {
              title: "Switch the agents on",
              where: "2 Recovery playbook",
              body: (
                <>
                  Below the responses, switch on <strong>Coordinating agents</strong>. Further down, under{" "}
                  <strong>Control tower setup</strong>, press <strong>Turn everything on</strong>.
                </>
              ),
              check: <>the words <strong>Everything is on</strong> on the button.</>,
            },
            {
              title: "Give them money to prepare",
              where: "1 Prepare",
              body: (
                <>
                  Set <strong>Prepare in advance</strong> to <strong>Biggest spend first</strong>. Open{" "}
                  <strong>Fine-tune</strong> below it and type a <strong>Resilience budget</strong>, for example 5000. It
                  is the total for the whole run.
                </>
              ),
              check: <>“€5,000 in total” below the box.</>,
            },
            {
              title: "Run it and compare",
              where: "3 Run, 5 Compare",
              body: (
                <>
                  Run the copy. Then open <strong>5 Compare</strong> and choose the original as{" "}
                  <strong>Baseline</strong>. The pair is marked “not like-for-like”, because the two scenarios plan
                  differently. That is the difference you want to see.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="worked-example" title="What they change in the tutorial">
        <P>
          The board supplier S-BOARD ships 80% less in weeks 16 to 19. The cost is the result{" "}
          <DocLink to="kpis-and-resilience-index#cost">Cost of resilience</DocLink>, with the lost sales in it.
        </P>
        <DocTable
          head={["The agents", "Fill rate", "Cost"]}
          rows={[
            ["Off", "95.96%", "€12,600"],
            ["On, nothing else changed", "95.96%", "€12,600"],
            ["Everything on", "98.56%", "€5,007"],
            ["Everything on, €5,000 to prepare", "100%", "€2,400"],
          ]}
        />
        <Bullets
          items={[
            <>
              <strong>On alone</strong>, they look for another supplier. The tutorial has only one for boards, so nothing
              changes.
            </>,
            <>
              <strong>With everything on</strong>, they also ask the customer to wait. The customer takes 171 control
              units 4 weeks later, at 5% off. Sales of €4,494 are still lost.
            </>,
            <>
              <strong>With a budget</strong>, they decide in week 8, before anything goes wrong, to hold 400 more boards
              and 800 more housings. This is the same stock as the 28 days of safety stock{" "}
              <DocLink to="your-first-project#buffer">in the tutorial</DocLink>, and it costs the same €2,400.
            </>,
          ]}
        />
        <P>
          If the files name a second board supplier, one week away and €4 more expensive, switching the agents on is
          enough: they order 600 boards there. The fill rate stays at 100%, for €2,400.
        </P>
      </Section>

      <Section id="what-they-need" title="What the agents need from you">
        <Defs
          items={[
            {
              term: "A second supplier",
              def: (
                <>
                  It must be in your <DocLink to="inbound-logistics">inbound logistics</DocLink> file and have capacity
                  to spare. A supplier typed under the response <strong>Backup supplier</strong> does not count here.
                </>
              ),
            },
            {
              term: "A budget that is large enough",
              def: (
                <>
                  Stock is bought for one material after the other until the money is used up. In the tutorial €2,000 pay
                  for the boards, and the fill rate is 100%. €1,500 are too little for the boards, so only the housings
                  are bought, and that does not help.
                </>
              ),
            },
            {
              term: "Customers who can wait",
              def: (
                <>
                  The simulation assumes that a customer lets about half of an order come 4 weeks later. No screen lets
                  you change this share. Ask your customers before you count on it.
                </>
              ),
            },
            {
              term: "Key customers",
              def: (
                <>
                  They are asked last to wait, and they confirm their orders early. That costs 1% of their revenue. In
                  the tutorial this is €3,120, and the fill rate does not rise.
                </>
              ),
            },
            {
              term: "Risk warnings",
              def: (
                <>
                  You type what the agents hear, about which supplier and in which week. A warning helps only if someone
                  can still deliver more. In the tutorial S-BOARD refuses the extra order, because your normal order
                  already fills its capacity.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="read-the-decisions" title="Read what they decided">
        <P>
          For this you need a run with one repeat. Make another copy with ⧉ first:{" "}
          <DocLink to="experiments-and-comparison">Compare</DocLink> always takes the last run of a scenario, and a single
          repeat cannot be compared.
        </P>
        <Steps
          steps={[
            {
              title: "Set one repeat",
              where: "1 Setup",
              body: <>Choose <strong>Unlock settings</strong> and set <strong>Replications</strong> to 1.</>,
            },
            {
              title: "Run the copy",
              where: "3 Run",
              body: <>Tick <strong>Use engine defaults</strong>, if it is shown, and press <strong>Run</strong>.</>,
            },
            {
              title: "Ask for the full record",
              where: "4 Results",
              body: (
                <>
                  Under <strong>What the agents said and did</strong>, press{" "}
                  <strong>Run one replication with the full trace</strong>. When the run is done, open{" "}
                  <strong>4 Results</strong> again and choose <strong>Prepare</strong>.
                </>
              ),
              check: (
                <>
                  “Finance funds a safety stock of 400 units of M-BOARD (€1,754).” That is the stock for all 57 weeks after the
                  warm-up. The results count 52 of them, €1,600.
                </>
              ),
            },
          ]}
        />
        <P>
          Below it, the <strong>Inventory explorer</strong> shows the stock of every material week by week, disruption
          included. The Lab uses other names for some agents: the planning lead is the Orchestrator agent, procurement is
          the Supply agent.
        </P>
      </Section>

      <Section id="your-own-data" title="“Your own data” on the Control Tower">
        <P>
          Each use case has a block <strong>Your own data</strong> with the button <strong>Save to scenario</strong>. It
          writes into your project at once and does not ask. The steps above do the same and leave you in control. If you
          use the button, know this:
        </P>
        <Bullets
          items={[
            <>
              <strong>Choose the scenario yourself.</strong> The list opens with <strong>Policy validation (auto)</strong>.
              The Lab cannot run that one, and your next validation clears it.
            </>,
            <>
              <strong>Prepare and react</strong> replaces the disruption of the supplier you choose. Afterwards the
              supplier ships nothing in those weeks.
            </>,
            <>
              Everything is switched on, and <strong>Prepare in advance</strong> goes back to the stress test. So nothing
              is bought until you choose <strong>Biggest spend first</strong> in the Lab again.
            </>,
            <>
              The other two use cases save only settings. The warning and the larger orders stay with the invented
              company.
            </>,
          ]}
        />
        <P>
          The link <strong>Three decisions only</strong> in the Lab opens a short form for the same settings. There, too,
          choose the scenario yourself, and set <strong>Prepare in advance</strong> again afterwards.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“Preparation needs to know what to protect first. Import the ranking from the stress test below.”</>,
              a: (
                <>
                  Set <strong>Prepare in advance</strong> to <strong>Biggest spend first</strong>. The other order needs a
                  stress test of your project, and no button starts one: <strong>Load from stress test</strong> sends you
                  to a card that only shows results.
                </>
              ),
            },
            {
              q: <>“Preparation is on but its budget is 0, so nothing will be bought in advance.”</>,
              a: <>Type a <strong>Resilience budget</strong> under <strong>1 Prepare</strong>, <strong>Fine-tune</strong>.</>,
            },
            {
              q: "The agents are on, but nothing changes",
              a: (
                <>
                  They had nothing to decide: no second supplier, no budget, and customers who are not asked to wait. Look
                  also for “Recovery is switched off above, so the agents do not run either.”
                </>
              ),
            },
            {
              q: <>“Run paused — acknowledge the warnings in the findings panel to run.”</>,
              a: (
                <>
                  You asked for the full record while the box in <strong>3 Run</strong> was not ticked. Tick{" "}
                  <strong>Use engine defaults</strong> and press the button again.
                </>
              ),
            },
            {
              q: <>“Your inputs differ from the recorded run. Run live to compute them.”</>,
              a: (
                <>
                  The Control Tower still shows the recorded figures. Press <strong>Run live</strong>. Two choices change
                  nothing at the moment: <strong>Other buyers (units a week)</strong>, and{" "}
                  <strong>Generative AI</strong> in an agent’s window.
                </>
              ),
            },
            {
              q: <>“The run failed: Failed to fetch dynamically imported module”</>,
              a: (
                <>
                  <strong>Run live</strong> loads the engine from the internet, from <Term>cdn.jsdelivr.net</Term>, and
                  your network blocks it. The runs in the Lab are not affected, they run on the server.
                </>
              ),
            },
          ]}
        />
        <Details title="For researchers: what the agents’ simulation assumes">
          <p>
            No screen shows these values. A customer lets 50% of an order come later and takes 30% of a later order early,
            on average; both shares differ from customer to customer, with a standard deviation of 15 percentage points. A
            disrupted supplier understates the weeks until it delivers again by 20% on average (standard deviation 10
            percentage points), and by a random error of half a week in each report. The agents act on a warning from a
            probability of 50%; this one you can change under <strong>More settings</strong>. In the engine the agents are
            the policy <Term>coordinated_planning</Term>.
          </p>
        </Details>
      </Section>

      <Callout tone="limit" title="What the figures prove">
        <p>
          The Control Tower says about its own figures: “A small invented network. It shows how the agents work, not how
          much a real company saves.” For your company, only the comparison of your own scenarios counts.
        </p>
      </Callout>

      <Section id="related" title="Next">
        <RelatedCards slugs={["recovery-playbooks", "experiments-and-comparison"]} />
      </Section>
    </>
  );
}
