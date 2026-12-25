// Project Intelligence, page 3: project memory.
//
// Checked on screen (add with +, archive with ✕, the message "remember …") and
// in the code:
//   what counts as "remember", the cut at 500 characters, what the model gets
//     ...................... supabase/functions/project-ai-chat/memory.ts
//   the panel and the chip ... SidebarPanels.tsx, MessageParts.tsx, chat/MemoryChip.tsx
//   who can read a note ...... the row rules of project_memory in the migrations
// The kinds and the length come from INTELLIGENCE.memory (the database rules).

import {
  Callout, Defs, DocLink, DocPageTitle, P, Provenance, QA, RelatedCards, Section, Steps, Term,
} from "@/components/docs/prose";
import { INTELLIGENCE } from "@/components/docs/generated/policy.generated";
import { NOTE_KINDS } from "@/components/docs/assistantText";

export default function ProjectMemory() {
  const { memory } = INTELLIGENCE;
  return (
    <>
      <DocPageTitle slug="project-memory" />

      <Section id="what-it-is" title="What a note is for">
        <P>
          Your files do not say everything. A note tells the assistant the rest, for example: “The board supplier closes for
          two weeks every August.” The assistant gets your notes with every question that an AI model answers, so you do not
          have to repeat them in each chat.
        </P>
        <P>
          A note changes nothing else. No simulation, no policy and no result reads it. To simulate the closure in August, add
          it as a <DocLink to="disruptions">disruption</DocLink>.
        </P>
      </Section>

      <Section id="how-one-is-written" title="Save a note">
        <Steps
          steps={[
            {
              title: "Open the list of notes",
              where: "Project Intelligence",
              body: (
                <>
                  Choose the project in the text box. Then click <strong>Project memory</strong> at the bottom of the list on
                  the left.
                </>
              ),
            },
            {
              title: "Write the note",
              body: (
                <>
                  Click <strong>+</strong>, type one or two sentences and click <strong>Save</strong>.
                </>
              ),
              check: <>your note at the top of the list, with the word “fact” in front of it.</>,
            },
          ]}
        />
        <P>
          Or begin a message in a chat with “remember”, for example <Term>remember that we never buy from two sources</Term>.
          The assistant saves only what you ask it to save.
        </P>
        <Callout tone="warning" title="“Save this for the project?” does not save in Project Intelligence">
          <p>
            When a message sounds like a decision, a box with this question can appear below it. On the Project Intelligence
            screen its <strong>Save</strong> button answers “Saved to project memory.”, but nothing is stored. Use{" "}
            <strong>+</strong> instead. In the small window of the button <strong>Ask SC assistant</strong>, the box works.
          </p>
        </Callout>
      </Section>

      <Section id="staleness" title="Keep the notes correct">
        <P>
          Nobody checks a note against your data. After you change the data or the policies, read the list and remove what is
          no longer true. The assistant is told when a note is older than your current data, but the list on the screen does not
          show it.
        </P>
        <P>
          To remove a note, click <strong>✕</strong> next to it. It disappears at once, without a question, and no screen
          brings it back.
        </P>
        <P>
          A note holds up to {memory.contentCap} characters; the rest is cut off without a message. The assistant receives the
          newest 50 notes, and fewer if they are long.
        </P>
      </Section>

      <Section id="scope" title="Who can read a note">
        <P>
          Everyone who can open the project sees its notes, and anyone who can open it can add and remove them. The notes also
          go to the provider of the AI model. And they belong to the data that can be read without signing in, by someone who
          knows how: see <DocLink to="who-can-see-your-data#what-is-open">What is open</DocLink>.
        </P>
        <P>So do not write names of people, prices under negotiation or anything else confidential.</P>
      </Section>

      <Section id="kinds" title="The word in front of a note">
        <P>
          The assistant chooses it from your wording. It only helps you to read the list. A note saved with <strong>+</strong>{" "}
          is always a fact.
        </P>
        <Defs items={memory.kinds.map((k) => ({ term: k, def: NOTE_KINDS[k] }))} />
      </Section>

      <Section id="what-goes-wrong" title="When a note is missing or ignored">
        <QA
          items={[
            {
              q: "My note is not in the list",
              a: (
                <>
                  Check that the right project is chosen in the text box: the list shows one project at a time. Or you saved it
                  with the box “Save this for the project?”, which does not work on this screen.
                </>
              ),
            },
            {
              q: "The assistant ignores my note",
              a: "Questions that follow fixed steps do not read notes: whether the model can run, what the last run shows, the comparison of strategies. Only answers of an AI model use them.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["ai-assistant", "who-can-see-your-data"]} />
      </Section>

      <Provenance from="the database rules of project_memory for the three kinds and the length of a note" />
    </>
  );
}
