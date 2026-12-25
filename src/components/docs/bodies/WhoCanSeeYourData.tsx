// Section 13 — Who can see your data: on the screens, behind them, and at the servers.
//
// Measured in a local copy of the database, table by table, as the role a browser has
// without signing in (`anon`): what it can read and what it can change. The number in the
// technical part is `READ_EXPOSURE`, which gives the same answer from the migrations. The
// class is §4 D28 (reading) and D154 (writing), open and recorded. The page names kinds of
// data and no tables, on purpose: it is for the owner of the data, not for an attacker.
//
// Screens: Projects and My Organization, read as a member without a role on the project.

import {
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  P,
  QA,
  RelatedCards,
  Section,
} from "@/components/docs/prose";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";
import { READ_EXPOSURE } from "@/components/docs/generated/policy.generated";

export default function WhoCanSeeYourData() {
  const rowRules = REFERENCE_TABLES.filter((t) => t.rls?.enabled === true).length;

  return (
    <>
      <DocPageTitle slug="who-can-see-your-data" />

      <Section id="the-short-answer" title="The short answer">
        <Bullets
          items={[
            <>
              <strong>Your organization.</strong> Every member sees every project of it. Nobody has to be invited to a project.
            </>,
            <>
              <strong>Nobody else on the screens,</strong> except the super admins. They can give themselves access to every
              project.
            </>,
            <>
              <strong>Behind the screens, part of the data is not protected.</strong> A person with technical knowledge who can
              reach the site can read it without an account.
            </>,
            <>
              <strong>The <DocLink to="glossary#operator">operator</DocLink></strong>, who runs the servers, can read
              everything.
            </>,
          ]}
        />
        <Callout tone="warning" title="What to do as long as this is so">
          <p>
            Do not enter anything that strangers must not read. Use codes instead of the real names of suppliers, materials and
            customers, and keep the list of the codes outside the application. If that is not enough, ask for an installation of
            your own.
          </p>
        </Callout>
      </Section>

      <Section id="what-is-open" title="Which data is open behind the screens">
        <Defs
          items={[
            {
              term: "Open",
              def: "The rows of your files (BOM, inbound, outbound, materials, products, suppliers, customers, deep-tier network), your policies, scenarios, results and Validated Models. Also the plans, proposals and project memory of the assistant, and the name and e-mail address of whoever saved a version of the policies or a Validated Model.",
            },
            {
              term: "Open and changeable",
              def: "Scenarios and results. A person without an account can also change them.",
            },
            {
              term: "Protected",
              def: "The list of projects with their names, the organizations, the accounts and their roles, your uploaded CSV files, your conversations with the assistant, your reports, the API keys and the audit log.",
            },
          ]}
        />
        <P>
          Open data carries the internal number of the project, not its name. That helps little if your files contain real company
          names.
        </P>
      </Section>

      <Section id="the-three-gates" title="Why it is open">
        <P>
          The application checks your password against a list of its own. It does not pass on to the database who is asking. So the
          database cannot tell a member from a stranger, and for this data it answers both. Closing the gap needs another way to
          sign in. That is planned and not done.
        </P>
        <P>Two other checks exist, and both have limits:</P>
        <Bullets
          items={[
            <>The screens show only the projects of your organization, and only the buttons that your roles allow.</>,
            <>
              For uploads, saved policies, project settings and deletions the server checks the role again. It believes the name
              that the browser sends, and an account with the role Admin passes this check for the projects of every organization.
            </>,
          ]}
        />
      </Section>

      <Section id="people" title="What others see of you">
        <P>
          Every member of your organization can see your name, your e-mail address, your roles and what you may do in each project.
          The page is <strong>My Profile</strong> › <strong>My Organization</strong>.
        </P>
        <P>
          The installation stores your name, your e-mail address, your roles, a phone number if you type one, your sign-ins and
          your questions to the assistant. It also records who uploaded, changed and ran what. If you want to see this data or
          have it deleted, for example under the GDPR (DSGVO), write to the{" "}
          <DocLink to="glossary#operator">operator</DocLink>.
        </P>
      </Section>

      <Section id="outside" title="What leaves the installation">
        <P>
          The installation itself runs at three companies: the database at Supabase, the queue of the runs at Upstash, and the
          simulations at Fly.io in Virginia (USA). <DocLink to="system-boundary#the-layers">System boundary</DocLink> says what
          each of them holds. From there, data goes out in these ways:
        </P>
        <Defs
          items={[
            {
              term: "The AI assistant",
              def: (
                <>
                  Sends your question, and the project data it needs for the answer, to a provider of AI models. For some
                  questions it sends less or nothing. See{" "}
                  <DocLink to="ai-assistant#where-your-words-go">What leaves SuReSuite</DocLink>.
                </>
              ),
            },
            {
              term: "Places on a map",
              def: "On the maps of the network pages, the button Enhance Locations sends the place names of your suppliers and customers to a map service (Mapbox), to find their position.",
            },
            {
              term: "API keys",
              def: (
                <>
                  A key lets a program read data without anybody signing in. It reaches all projects of the organization,
                  unless it was limited to some, and a role such as Viewer does not limit it. See{" "}
                  <DocLink to="getting-an-api-key">Getting an API key</DocLink>.
                </>
              ),
            },
            {
              term: "Downloads",
              def: "What somebody has downloaded is outside the application. No setting takes it back.",
            },
          ]}
        />
      </Section>

      <Section id="what-is-recorded" title="What is recorded">
        <P>
          The <DocLink to="audit-log">audit log</DocLink> records who signed in and who changed data. It does not record who has
          looked at data. If somebody reads your data behind the screens, the application notices nothing.
        </P>
      </Section>

      <Section id="operators" title="Super admins and the operator">
        <P>
          A super admin sees the names of all projects and can add themselves to every organization. The operator, who runs the
          database and the servers, can read everything in it. No setting in the application prevents that, and the data is not encrypted
          against them.
        </P>
      </Section>

      <Section id="questions" title="Common questions">
        <QA
          items={[
            {
              q: "Can another company on the same installation see my project?",
              a: "Not on the screens. With technical knowledge they could read the open data listed above.",
            },
            {
              q: "Can I hide a project from some of my colleagues?",
              a: (
                <>
                  Not inside one organization. See{" "}
                  <DocLink to="project-access#why-separate">Hide a project, or show only one</DocLink>.
                </>
              ),
            },
            {
              q: "Who can read my conversations with the assistant?",
              a: "On the screens only you, not even a super admin. The operator can read them in the database.",
            },
            {
              q: "Is everything gone when I delete the project?",
              a: (
                <>
                  Almost. The CSV files you uploaded stay in the storage.{" "}
                  <DocLink to="exporting-and-deleting#what-stays">What stays</DocLink> has the list.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["what-happens-to-your-data", "roles-and-capabilities"]} />
      </Section>

      <Details title="For technical readers">
        <P>
          {rowRules} of the {READ_EXPOSURE.described} described tables have row-level security switched on. That alone says
          little, because a rule can permit every row: {READ_EXPOSURE.signedOut.length} of the {READ_EXPOSURE.described} tables
          can be read with the public key that every visitor&apos;s browser receives.
        </P>
        <P>
          Both numbers come from the rules and privileges in the migration files, not from a reading of the running database.
        </P>
      </Details>
    </>
  );
}
