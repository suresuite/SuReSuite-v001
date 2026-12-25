// Project Intelligence, page 2: the cards the assistant prepares.
//
// Checked on screen in the tutorial project (approve, wait, a run that fails)
// and in the code:
//   what a card shows and its buttons ... src/components/chat/ProposalCardView.tsx
//   who may approve, daily limits ....... supabase/functions/agent-apply/index.ts
//   what an approval writes ............. agent-apply/experimentSpecApply.ts, modelCardApply.ts
//   which kinds are switched on ......... ASSISTANT.agents[].on (read from the workflow)
//   states, origin, 14 days ............. INTELLIGENCE.proposal (read from the database rules)

import {
  Callout, Defs, Details, DocLink, DocPageTitle, P, Provenance, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ASSISTANT, INTELLIGENCE } from "@/components/docs/generated/policy.generated";
import { CARD_KINDS, CARD_ORIGINS } from "@/components/docs/assistantText";

export default function PlansAndProposals() {
  const { proposal } = INTELLIGENCE;
  const switchedOn = new Set(ASSISTANT.agents.filter((a) => a.on).map((a) => a.slug));
  // In the order of CARD_KINDS: what a reader meets first comes first.
  const kinds = Object.keys(CARD_KINDS).flatMap((k) => proposal.pairs.filter((p) => p.artifact === k));
  const on = kinds.filter((p) => switchedOn.has(p.agent));
  const off = kinds.filter((p) => !switchedOn.has(p.agent));
  const days = proposal.expiresAfter ?? "14 days";

  return (
    <>
      <DocPageTitle slug="plans-and-proposals" />

      <Section id="the-shape" title="What happens to a card">
        <span id="lifecycle" className="scroll-mt-20" />
        <DocFigure id="proposal-lifecycle" />
        <P>
          The assistant never starts a run by itself. It puts a card into the chat that says what it wants to do, and waits.
          A card you ignore closes after {days}.
        </P>
      </Section>

      <Section id="artifacts" title="What it can prepare">
        <Defs items={on.map((p) => ({ term: CARD_KINDS[p.artifact].name, def: CARD_KINDS[p.artifact].text }))} />
        <P>
          It cannot prepare a change to your data, your policies or your network. If you ask for one, it can only explain how
          to make it yourself.
        </P>
        {off.length > 0 && (
          <Details title="Kinds of card that exist but are switched off">
            {off.map((p) => (
              <p key={p.artifact}>
                <strong>{CARD_KINDS[p.artifact].name}:</strong> {CARD_KINDS[p.artifact].text}
              </p>
            ))}
            <p>Only the <DocLink to="glossary#operator">operator</DocLink> can switch them on, not a super admin.</p>
          </Details>
        )}
      </Section>

      <Section id="how-it-goes" title="Read a card before you approve it">
        <P>The lines of a card for simulation runs, from top to bottom:</P>
        <Defs
          items={[
            {
              term: "The disruption",
              def: "Check the code, the size and the weeks: “supplier S-BOARD, 80% capacity reduction, weeks 16–19”. If one is wrong, reject the card and ask again. You cannot edit it.",
            },
            {
              term: "Follows Validated Model …",
              def: "The runs use the data, the policies and the run settings stored with that model, not today's.",
            },
            {
              term: "Pre-run check",
              def: (
                <>
                  The same check as in the Simulation Lab. For each warning, read which value the simulation uses instead:{" "}
                  <DocLink to="verify-your-inputs">Verify your inputs</DocLink>.
                </>
              ),
            },
            {
              term: "Show details",
              def: "How many runs start. “3 per arm × 4 arms = 12” means: four variants (an arm is one variant), each repeated three times.",
            },
          ]}
        />
      </Section>

      <Section id="approve" title="Approve or reject">
        <Steps
          steps={[
            {
              title: "Accept the warnings",
              body: (
                <>
                  Tick “I've read these warnings — run anyway with the stated fallbacks.” Until then the button is grey. A card
                  without warnings has no box.
                </>
              ),
            },
            {
              title: "Approve",
              body: (
                <>
                  Click <strong>Approve and run</strong>. On a validation card the button is called <strong>Approve</strong>.
                </>
              ),
              check: (
                <>
                  “Applied” with the time on the card, and “Waiting on 4 runs” (or your number). You can leave the page; the
                  answer appears in the chat when the last run is done.
                </>
              ),
            },
            {
              title: "Find the runs",
              where: "Simulation Lab",
              body: (
                <>
                  Each run belongs to a new scenario whose name starts with “Decision:” or “What-if:”. You can open, compare
                  and delete it there like any other scenario.
                </>
              ),
            },
          ]}
        />
        <P>
          <strong>Reject</strong> closes the card, and nothing runs. The closed card stays in the chat. There is no button to
          undo an approval: delete the scenarios you do not want.
        </P>
      </Section>

      <Section id="provenance" title="Where the values on a card come from">
        <P>Each card carries one of these labels.</P>
        <Defs items={proposal.provenance.map((k) => ({ term: CARD_ORIGINS[k].label, def: CARD_ORIGINS[k].text }))} />
      </Section>

      <Section id="plans" title="What “Step 2 of 3” means">
        <P>
          A question about a disruption takes three steps: prepare the card, wait for the runs, give the answer. The chat
          shows which step it is at. Such a list of steps is called a plan. The next step starts by itself, but only if every
          run finishes.
        </P>
      </Section>

      <Section id="who-may-approve" title="Who may approve, and how often">
        <P>
          Your account needs the right <strong>Agent Apply</strong>, which the roles Modeler and Admin have and User does not.
          On the project you also need the right to run simulations:{" "}
          <DocLink to="roles-and-capabilities#project-rights">Rights on a project</DocLink>.
        </P>
        <P>
          One person can start 10 runs a day on one project from cards. Each run counts, so a study can use four or five of
          them. The count starts again at midnight UTC. Runs you start yourself in the Simulation Lab do not count.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="When a card goes wrong">
        <QA
          items={[
            {
              q: "The chat stays at “Waiting on … runs”, or says “The study is incomplete”",
              a: (
                <>
                  <p>
                    One run failed, and the runs behind it can stay “queued” for good. The usual cause is a strategy that needs
                    a second supplier, such as Activate Backup Supplier or Full Resilience Response, in a project where every
                    material has one supplier.
                  </p>
                  <p className="mt-2">
                    In the Simulation Lab, open each “Decision:” scenario that is still queued, go to stage 3 Run, click{" "}
                    <strong>Cancel</strong> and then <strong>Run</strong>. When they are done, ask again and name only
                    strategies that can work. The old chat does not continue.
                  </p>
                </>
              ),
            },
            {
              q: "“The run cannot start until the blocking item is fixed. Reject this card, fix the data, and ask again.”",
              a: (
                <>
                  The check found something that stops every run. See{" "}
                  <DocLink to="verify-your-inputs">Verify your inputs</DocLink>.
                </>
              ),
            },
            {
              q: "“… ask again so the card follows the model in force”, or “… ask for a fresh draft”",
              a: "While the card waited, the Validated Model or the policy version it uses was replaced. Nothing was run. Reject the card and ask the same question again.",
            },
            {
              q: "“Agent-run quota: 3 agent-applied runs are already queued or running …”",
              a: "At most three cards can run at the same time. Wait for one to finish. If a run has been “queued” for a long time, cancel it in the Simulation Lab.",
            },
            {
              q: "“Daily agent-run quota reached …” or “… this card does not fit”",
              a: "The runs on this card would exceed the 10 runs of the day. Nothing was started. Ask for fewer strategies, wait until tomorrow, or make the runs in the Simulation Lab.",
            },
            {
              q: "“Apply retry limit reached (3). Reject the card and ask for a fresh draft.”",
              a: (
                <>
                  Three attempts failed. The red text on the card gives the reason. Click <strong>Reject</strong> and ask again.
                </>
              ),
            },
            {
              q: "“Expired — nobody approved or rejected this card in time, and nothing was run.”",
              a: `The card was older than ${days}. Ask again.`,
            },
          ]}
        />
      </Section>

      <Callout tone="tip" title="For a study you want to control yourself">
        <p>
          The assistant tests ready-made strategies with fixed settings. To choose amounts and weeks yourself, build the
          scenarios in the Simulation Lab. <Term>⧉</Term> copies a scenario, so that only one thing differs between two.
        </p>
      </Callout>

      <Section id="related" title="Next">
        <RelatedCards slugs={["experiments-and-comparison", "recovery-playbooks"]} />
      </Section>

      <Provenance from="the deploy workflow for which kinds of card are switched on, and the database rules of proposals for the labels and the time limit" />
    </>
  );
}
