// Project Intelligence, page 1: the assistant.
//
// Checked on screen with the switches of the hosted application (the step "Set
// AI-agent GA flags" of the functions workflow), and in the code:
//   questions with fixed steps ......... supabase/functions/project-ai-chat/skills/
//   the study, its card, its rule ...... skills/study.ts, skills/decisionRule.ts
//   what goes to an outside provider ... providers.ts, router.ts, summaries.ts, memory.ts
//   which specialists are on ........... ASSISTANT.agents[].on (read from the workflow)
// Every figure in the examples is an answer to the quoted question in the
// tutorial project. Answers written by an AI model were not seen: the check ran
// without a provider key.

import {
  AppLink, Bullets, Callout, Defs, DocLink, DocPageTitle, P, Provenance, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";
import { ASSISTANT } from "@/components/docs/generated/policy.generated";

export default function AiAssistant() {
  const { personas } = ASSISTANT;
  return (
    <>
      <DocPageTitle slug="ai-assistant" />

      <Section id="what-it-is" title="Ask a first question">
        <Steps
          steps={[
            {
              title: "Choose an agent",
              where: "Project Intelligence",
              body: (
                <>
                  Click <strong>Simulation Modeler</strong>. The five agents read the same data, so any of them will do.
                </>
              ),
            },
            {
              title: "Choose your project",
              body: (
                <>
                  Click <strong>+ Project</strong> below the text box and pick it.
                </>
              ),
            },
            {
              title: "Ask",
              body: (
                <>
                  Type <Term>can I run my model?</Term> and press Enter.
                </>
              ),
              check: (
                <>
                  an answer that begins with “Yes” or “Not yet”, then a list of what stops a run, what is only a warning, and
                  how to fix each. The tutorial project has one warning: the variation of demand is not given.
                </>
              ),
            },
          ]}
        />
        <P>
          Next, type <Term>what can you do?</Term>. The answer lists example questions.
        </P>
      </Section>

      <Section id="answers" title="Questions it answers well">
        <Defs
          items={[
            {
              term: "“describe my supply chain network”",
              def: (
                <>
                  The size of your chain in a few sentences. In the tutorial: 1 product from 2 purchased parts, 2 suppliers,
                  1 customer, and each part has exactly one supplier.
                </>
              ),
            },
            {
              term: "“what did the last run show?”",
              def: (
                <>
                  The main results of the last finished run. Each is explained on{" "}
                  <DocLink to="reading-your-results">Reading your results</DocLink>.
                </>
              ),
            },
            {
              term: "“why did fill rate drop at week 16 in the last run?”",
              def: "What happened around that week, step by step.",
            },
            {
              term: "“how many replications do I need?”",
              def: "The warm-up, the number of repeats and the length of a run that fit your project. In the tutorial: 8 weeks, 3 repeats and at least 60 weeks.",
            },
            {
              term: "“what if S-BOARD is down for 4 weeks from week 16?”",
              def: (
                <>
                  A card for one simulation run. You approve it, the run is made, and the answer follows. In the tutorial the
                  fill rate falls to 96.15%.
                </>
              ),
            },
            { term: "“what is TTR?”", def: "The meaning of a term, a result or a policy, quoted from this documentation." },
          ]}
        />
        <Callout tone="tip" title="Name things as your files do">
          <p>
            Give the code of the supplier, the first{" "}
            <DocLink to="glossary#run-week">run week</DocLink> and the length. “Is down” means that nothing arrives. If less
            arrives than usual, say how much: “S-BOARD loses 80%”.
          </p>
        </Callout>
      </Section>

      <Section id="decisions" title="Ask what to do about a disruption">
        <P>
          The assistant can simulate a disruption once without any response and once with each strategy you name, and then
          compare them.
        </P>
        <Steps
          steps={[
            {
              title: "Ask, and name the strategies",
              body: (
                <>
                  <Term>
                    S-BOARD loses 80% for 4 weeks from week 16. What happens to fill rate, and what should we do: Safety
                    Buffer Drawdown, Capacity Surge or Expedite Shipments?
                  </Term>
                </>
              ),
            },
            {
              title: "Choose what the runs use",
              body: (
                <>
                  This question comes only when your data or policies have changed since the last{" "}
                  <DocLink to="glossary#validated-model">Validated Model</DocLink>. <strong>Run as validated</strong> uses
                  the data and policies of that model. <strong>Run as exploratory</strong> uses today's.
                </>
              ),
            },
            {
              title: "Read the card and approve it",
              body: (
                <>
                  Tick “I've read these warnings — run anyway with the stated fallbacks.”, then click{" "}
                  <strong>Approve and run</strong>.
                </>
              ),
              check: (
                <>
                  “Waiting on” and the number of runs. Runs that already exist are used again. The answer appears in the same
                  chat when the last run is done.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="decision-answer" title="What the recommendation is worth">
        <P>
          For this question the tutorial project gets the answer “No strategy shows a measurable effect at 3 replications.”
          The fill rate is 100% without the disruption and 96% with it, whichever of the three strategies is used.
        </P>
        <P>
          That is a correct answer, but only about these strategies. A strategy is a ready-made set of responses with fixed
          settings. The same disruption costs no sales at all when you switch on the response Safety stock yourself, with 28
          days of boards in weeks 10 to 19. See <DocLink to="recovery-playbooks">Recovery playbooks</DocLink>.
        </P>
        <Defs
          items={[
            {
              term: "What it recommends",
              def: "The strategy with the lowest stated cost among those that measurably help. If none does, it recommends nothing.",
            },
            {
              term: "Stated cost",
              def: "A fixed amount stored in SuReSuite, the same for every project: 50,000 for Expedite Shipments, for example. It is neither your cost nor a simulated one. Compare it with your own cost before you decide.",
            },
            {
              term: "Show details",
              def: (
                <>
                  The difference each strategy makes, with its{" "}
                  <DocLink to="glossary#confidence-interval">confidence range</DocLink>, and a link to every run.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="modes" title="Ask or Review">
        <Defs
          items={[
            { term: "Review", def: "The assistant may prepare a card. Nothing runs until you approve it. Every new chat starts here." },
            { term: "Ask", def: "Answers only. Where a run is missing, it tells you how to make it in the Simulation Lab." },
            { term: "Auto", def: "Grey. It cannot be chosen, so nothing ever runs without your approval." },
          ]}
        />
        <P>
          The switch is below the text box and holds for one chat. On a phone, and in the small window of the button{" "}
          <strong>Ask SC assistant</strong>, there is no switch: those chats are in Review.
        </P>
      </Section>

      <Section id="personas" title="The five agents">
        <P>
          They are one assistant with five starting points. Each reads the same data and the same runs. One thing differs: if
          your question names no result, the Logistics Planner compares by the largest backlog and the others by the fill rate.
        </P>
        <Defs items={personas.map((p) => ({ term: p.name, def: p.blurb }))} />
        <P>
          <span id="agents" className="scroll-mt-20" />
          Whichever you choose, the assistant can prepare only simulation runs and validation cards. It cannot change your
          data, your policies or your network. See{" "}
          <DocLink to="plans-and-proposals#artifacts">what it can prepare</DocLink>.
        </P>
      </Section>

      <Section id="where-your-words-go" title="What leaves SuReSuite">
        <P>
          The questions above follow fixed steps inside SuReSuite. Their figures are read from your data or from a finished
          run, and no AI model takes part.
        </P>
        <P>
          <span id="reads" className="scroll-mt-20" />
          Every other question is answered by an AI model of an outside provider. Unless the operator has changed it, that is
          OpenAI. The provider receives:
        </P>
        <Bullets
          items={[
            "your question and the chat before it;",
            <>
              the notes in <DocLink to="project-memory">project memory</DocLink>;
            </>,
            "the data the model looks up for the answer: names, places, amounts, prices, policies and results.",
          ]}
        />
        <P>A long chat is also sent to be summarized. Do not write anything here that must not leave your company.</P>
        <Callout tone="warning" title="Which figures you can use">
          <p>
            Use a figure only if the answer names where it comes from: a run, the pre-run check or a stored analysis. Then
            quote the run, not the chat. Any other statement is the reading of an AI model and can be wrong.
          </p>
        </Callout>
      </Section>

      <Section id="conversations" title="Find a chat again">
        <P>
          Chats are kept in the list on the left, by project. Only you can see yours. After you reopen the page, each one is
          called “New chat”, so give the important ones a name: <strong>⋯</strong> next to the chat, then{" "}
          <strong>Rename</strong>.
        </P>
        <P>
          The same menu has <strong>Pin</strong>, <strong>Archive</strong>, <strong>Delete</strong> and a list to move the
          chat to another project. With <strong>Select</strong> you handle several chats at once. A chat that waits for you
          is listed first, under <strong>Needs you</strong>.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="When the answer does not help">
        <QA
          items={[
            {
              q: "“I couldn't draft the run for you (the Experiment Designer agent isn't enabled for your account).”",
              a: (
                <>
                  An account with the role User can ask, but not prepare runs. Ask a colleague with the role Modeler or Admin.
                  See <DocLink to="roles-and-capabilities">Roles and capabilities</DocLink>.
                </>
              ),
            },
            {
              q: "“No critical-node analysis has been run for this project yet, so I have no ranking to read …”",
              a: (
                <>
                  This is the answer to “which supplier is most critical?”. No screen starts that analysis, so ignore the
                  advice in the message. Test your suppliers one by one instead:{" "}
                  <DocLink to="stress-tests#weakest-supplier">Find your weakest supplier</DocLink>.
                </>
              ),
            },
            {
              q: "“This platform simulates your supply chain; it does not search for an optimal value …”",
              a: (
                <>
                  It does not calculate a best stock or a best order size. Try several values and compare the runs:{" "}
                  <DocLink to="experiments-and-comparison">Experiments and comparison</DocLink>. It does not forecast your
                  next quarter either.
                </>
              ),
            },
            {
              q: "“The study is incomplete …”, or the chat waits for a run and never answers",
              a: (
                <>
                  One of the runs failed. The usual cause is a strategy that needs a second supplier which your data does not
                  have. See <DocLink to="plans-and-proposals#what-goes-wrong">When a card goes wrong</DocLink>.
                </>
              ),
            },
            {
              q: "A message says that a budget or a limit is reached",
              a: (
                <>
                  See <DocLink to="models-budgets-limits#stopped">Why the assistant refuses</DocLink>.
                </>
              ),
            },
          ]}
        />
        <P>
          Open the assistant at <AppLink to="/project-intelligence">Project Intelligence</AppLink>, or with the round button
          at the bottom right of any screen.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["plans-and-proposals", "recovery-playbooks"]} />
      </Section>

      <Provenance from="src/lib/chat/agents.ts for the names and descriptions of the five agents" />
    </>
  );
}
