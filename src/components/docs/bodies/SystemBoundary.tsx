// Section 1 — System boundary: what runs where, and what each part receives.
//
// For the person who has to approve the tool. Checked in the source: storage
// buckets and server functions in supabase/; the queued job in
// supabase/functions/_shared/dispatch.ts (scenario, policies, version numbers;
// about the last 1,000 jobs per project, removed by nothing); region, idle and
// shutdown times in sim-worker/fly.toml; the browser engine's downloads in
// src/lib/sim/engine.worker.ts; the map in MapView.tsx and geocode-locations;
// the videos in Landing.tsx and DemoVideos.tsx; the AI providers in
// project-ai-chat/providers.ts. No analytics or advertising service was found in
// src/, supabase/functions/ or sim-worker/.
//
// What a stranger can read belongs to "Who can see your data"; what stays after
// a deletion belongs to "Exporting and deleting your data".

import { AppLink, Bullets, Defs, DocLink, DocPageTitle, InShort, P, RelatedCards, Section, Term } from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";

export default function SystemBoundary() {
  return (
    <>
      <DocPageTitle slug="system-boundary" />
      <InShort
        items={[
          "You work in the browser. Supabase stores the data. A server at Fly.io, set up to run in Virginia (USA), calculates the runs.",
          "The assistant, the maps and the videos use further services. This page says what each of them receives.",
          <>
            Part of the stored data can be read without signing in. Read{" "}
            <DocLink to="who-can-see-your-data">Who can see your data</DocLink> before you approve the tool.
          </>,
        ]}
      />

      <Section id="who-this-is-for" title="Before you approve the tool">
        <P>
          This page describes what the software does. It cannot know everything about your installation, for example in which
          country the database is. <a href="#verifying" className="docs-link">Questions for the operator</a> lists what you have
          to ask. The operator is whoever runs your installation. You reach them at the address on the{" "}
          <AppLink to="/auth">sign-in page</AppLink>.
        </P>
      </Section>

      <Section id="the-layers" title="The parts">
        <DocFigure id="boundary" />
        <Defs
          items={[
            {
              term: "Your browser",
              def: "Shows the application, reads your CSV file and sends it. Changes you have not saved exist only here. If you choose so, it also calculates a run itself.",
            },
            {
              term: "Supabase",
              def: "The hosted database, the file store and the server functions that answer the browser. Everything that lasts is here: your data, the files you sent, policies, results and accounts.",
            },
            {
              term: "Queue (Upstash)",
              def: "A run waits here until the simulation server takes it. The same service counts the requests of API keys.",
            },
            {
              term: "Simulation server (Fly.io)",
              def: "Takes a run from the queue, loads its data from Supabase, calculates and writes the result back. It keeps data in memory for ten minutes after the last use, and switches itself off after 15 minutes without work. It is set up to run in Ashburn, Virginia (USA).",
            },
            {
              term: "The engine",
              def: (
                <>
                  The program that calculates the weeks (<Term>scsim</Term>). It works inside the simulation server or the
                  browser and has no access to the database.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-crosses" title="What passes between them">
        <Defs
          items={[
            {
              term: "Browser → Supabase",
              def: "Your files, every saved change, and requests to read or run. Each request names the user, and the server believes it without proof.",
            },
            {
              term: "Supabase → queue → simulation server",
              def: "One job per run: the scenario, the policies, and the numbers of the project and of its data version. Codes such as S-BOARD are in the policies. The rows of your files are not in the job.",
            },
            {
              term: "Supabase → simulation server",
              def: "The data of the run: a copy that was fixed when the run was started, not the project as it is now.",
            },
            {
              term: "Simulation server → Supabase",
              def: "The progress, the figures and the weekly values.",
            },
            {
              term: "Supabase → browser",
              def: "The rows and results a screen shows.",
            },
          ]}
        />
      </Section>

      <Section id="what-never-leaves" title="Other services, and when they are used">
        <Defs
          items={[
            {
              term: "A provider of AI models",
              def: (
                <>
                  Only when somebody asks the assistant a question that needs a model. It receives the question, the chat before
                  it, the project memory and the data looked up for the answer. For questions that follow fixed steps it receives
                  less or nothing. OpenAI unless the operator has changed it; Google,
                  DeepSeek or a model on a server of your own are possible too. See{" "}
                  <DocLink to="ai-assistant#where-your-words-go">What leaves SuReSuite</DocLink>.
                </>
              ),
            },
            {
              term: "Mapbox",
              def: (
                <>
                  Draws the maps on the network pages, and learns which area somebody looks at. It receives the place names of
                  your suppliers and customers only when somebody chooses <strong>Enhance Locations</strong>.
                </>
              ),
            },
            {
              term: "jsDelivr",
              def: (
                <>
                  Delivers the files a browser needs to calculate a run itself, from <Term>cdn.jsdelivr.net</Term>. No project
                  data is sent. Many company networks block the address; runs on the simulation server work without it.
                </>
              ),
            },
            {
              term: "YouTube",
              def: (
                <>
                  Plays the videos on the public start page and on <AppLink to="/app">Getting Started</AppLink>. The
                  player and its preview pictures load as soon as one of these pages is opened. No project data is sent.
                </>
              ),
            },
            {
              term: "Google Colab",
              def: (
                <>
                  Only when somebody opens one of the <DocLink to="python-library#notebooks">notebooks</DocLink> there. The
                  notebook then reads project data with an API key.
                </>
              ),
            },
          ]}
        />
        <P>
          The software contains no analytics and no advertising service, and it sends no e-mails. It can also look up company
          names in GLEIF, a public register of companies, but that function is switched off.
        </P>
      </Section>

      <Section id="the-honest-parts" title="Weak points to know before you decide">
        <Bullets
          items={[
            <>
              <strong>Open data.</strong> The rows of your files, policies and results can be read without an account.{" "}
              <DocLink to="who-can-see-your-data#what-is-open">Which data is open</DocLink> has the list.
            </>,
            <>
              <strong>Runs without a check.</strong> The server does not check who starts or stops a run or fetches its detailed
              result. See <DocLink to="roles-and-capabilities#enforcement">What the roles do not protect</DocLink>.
            </>,
            <>
              <strong>One key opens everything.</strong> The server functions and the simulation server use a key that may read
              and change every row of the database. Whoever holds it has full access.
            </>,
            <>
              <strong>Copies that stay.</strong> Uploaded files and jobs in the queue are not removed when a project is deleted.
              See <DocLink to="exporting-and-deleting#what-stays">What a deletion does not reach</DocLink>.
            </>,
            <>
              <strong>Only a password.</strong> There is no single sign-on (SSO) and no second factor, and wrong passwords are
              recorded but not limited. See <DocLink to="account-and-password#single-sign-on">Account &amp; password</DocLink>.
            </>,
            <>
              <strong>No record of reading.</strong> The <DocLink to="audit-log">audit log</DocLink> says who changed data, not
              who looked at it.
            </>,
          ]}
        />
      </Section>

      <Section id="verifying" title="Questions for the operator">
        <Bullets
          items={[
            "In which country are the database and the uploaded files stored?",
            "Who holds the key that opens the whole database?",
            "How long are backups kept, and are deleted projects still in them?",
            "Which AI provider is used, and may it keep our questions or train with them?",
            "Are there contracts for data processing with Supabase, Upstash, Fly.io, Mapbox and the AI provider?",
            "Has the open access described above been closed in our installation?",
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["who-can-see-your-data", "exporting-and-deleting"]} />
      </Section>
    </>
  );
}
