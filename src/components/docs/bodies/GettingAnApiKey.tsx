// Section 14 — Getting an API key: create a key, prove it, start a run with it.
//
// Every step was done on a running copy with the tutorial's project: the dialog field by
// field, then each command as printed. The answers are the ones that came back, with the ids
// shortened. The messages under "If a request fails" were all received.

import {
  AppLink,
  Callout,
  Code,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { SCOPE_TEXT } from "@/components/docs/apiText";

const SETUP = `export SURESUITE_API_KEY="sk_test_…"
export SURESUITE_BASE_URL="https://…/functions/v1/api/v1"`;

const ASK_KEY = `curl -s "$SURESUITE_BASE_URL/key" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY"`;

const KEY_ANSWER = `{
  "key_prefix": "df8e453c",
  "env": "test",
  "principal": "personal",
  "scopes": ["read:data", "read:policies", "read:runs", "write:runs"],
  "project_ids": ["2d2e57f0-…"]
}`;

const ASK_PROJECTS = `curl -s "$SURESUITE_BASE_URL/projects" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY"`;

const PROJECTS_ANSWER = `{
  "data": [
    {
      "id": "2d2e57f0-…",
      "name": "Control-unit tutorial",
      "plant_name": "Assembly",
      "supply_chain_model": "Make-To-Order",
      …
    }
  ],
  "next_cursor": null
}`;

const START_RUN = `PROJECT="…"
SCENARIO="…"
POLICY="…"

curl -s -X POST "$SURESUITE_BASE_URL/projects/$PROJECT/runs" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: board-disruption-1" \\
  -d "{\\"scenario_id\\": \\"$SCENARIO\\", \\"policy_version_id\\": \\"$POLICY\\"}"`;

const ACCEPT = `  -d "{\\"scenario_id\\": \\"$SCENARIO\\", \\"policy_version_id\\": \\"$POLICY\\", \\"acknowledge_warnings\\": true}"`;

const READ_RUN = `RUN="…"
curl -s "$SURESUITE_BASE_URL/runs/$RUN" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY"`;

const RUN_ANSWER = `{
  "status": "done",
  "rep_count_done": 3,
  "aggregate_kpis": {
    "fill_rate": 0.9596,
    "lost_sales_value": 12600,
    "ttr_weeks": 5,
    …
  },
  …
}`;

export default function GettingAnApiKey() {
  return (
    <>
      <DocPageTitle slug="getting-an-api-key" />

      <InShort
        items={[
          <>
            Create the key under <strong>Developer API › API keys</strong> and copy it at once. It is shown only once.
          </>,
          <>Give it only the rights and projects it needs. They cannot be changed later.</>,
          <>
            To start a run, a program needs two ids: a scenario and a saved policy version. Both are under{" "}
            <strong>Developer API › Notebook</strong>.
          </>,
        ]}
      />

      <Section id="what-a-key-is" title="What a key is">
        <P>
          A program cannot sign in with your password. It sends a key instead: a long text that begins with{" "}
          <Term>sk_test_</Term> or <Term>sk_live_</Term>. Whoever has the key can do everything the key may do, so treat
          it like a password.
        </P>
        <P>
          You need a key to call the platform from a program of your own, or from{" "}
          <DocLink to="python-library">Python</DocLink>. To work in the application, you need none.
        </P>
      </Section>

      <Section id="creating-one" title="Create a key">
        <Steps
          steps={[
            {
              title: "Open the dialog",
              where: "Developer API › API keys",
              body: (
                <>
                  Open <AppLink to="/developer">Developer API</AppLink>, stay on the tab <strong>API keys</strong> and
                  choose <strong>Create API key</strong>.
                </>
              ),
            },
            {
              title: "Say what it is for",
              where: "Create API key",
              body: (
                <>
                  Under <strong>Name</strong>, type what will use the key, for example “Weekly report”. Leave{" "}
                  <strong>Environment</strong> on <strong>test</strong> and <strong>Acts as</strong> on{" "}
                  <strong>you</strong>. <a href="#environments" className="docs-link">What these two mean</a> is explained below.
                </>
              ),
            },
            {
              title: "Choose the rights",
              where: "Scopes",
              body: (
                <>
                  <Term>read:data</Term> and <Term>read:runs</Term> are already ticked. For the example on this page, also
                  tick <Term>read:policies</Term> and <Term>write:runs</Term>.
                </>
              ),
            },
            {
              title: "Choose the projects",
              where: "Project access",
              body: (
                <>
                  Remove the tick at <strong>All projects in my organization</strong>, then tick the projects the program
                  needs. Tick at least one: without a tick, the key works for all projects.
                </>
              ),
            },
            {
              title: "Set the last day",
              where: "Expiry",
              body: (
                <>
                  Choose 30 days, 90 days or 1 year instead of <strong>Never expires</strong>, and note the date. The
                  application does not show it again.
                </>
              ),
            },
            {
              title: "Copy the key",
              where: "Copy your API key now",
              body: (
                <>
                  Choose <strong>Create key</strong>, copy the text and keep it in a password manager. Then choose{" "}
                  <strong>I've stored it safely</strong>.
                </>
              ),
              check: "the key in the list, with its first characters and the status active.",
            },
          ]}
        />
      </Section>

      <Section id="scopes" title="What each right allows">
        <Defs items={Object.entries(SCOPE_TEXT).map(([id, text]) => ({ term: <Term>{id}</Term>, def: text }))} />
        <P>
          These rights alone decide what a key may do. Your role on a project does not limit it: a{" "}
          <DocLink to="project-access#no-setting">Viewer&apos;s key</DocLink> reads the data as well.
        </P>
        <P>
          Which address needs which right is on{" "}
          <DocLink to="endpoints-and-schemas#the-routes">Endpoints &amp; schemas</DocLink>.
        </P>
      </Section>

      <Section id="who-can-create" title="Who can create which key">
        <Defs
          items={[
            {
              term: "User",
              def: "A key for yourself that can only read: read:data, read:policies and read:runs. That is enough to fetch data and to simulate on your own computer.",
            },
            {
              term: "Modeler, Admin",
              def: (
                <>
                  Keys with all rights. Only these accounts see <strong>Acts as</strong> and the keys of the whole
                  organization.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="personal-keys" title="Acts as: you or the organization">
        <P>
          <strong>You</strong>: the key stops working when your account is switched off or leaves the organization. If you
          are no longer a modeler or admin, it can only read. The request log names you. Take this for your own work.
        </P>
        <P>
          <strong>The organization</strong>: the key keeps working when you leave, and the request log names no person.
          Take this for a program that several people rely on, and agree on who looks after the key.
        </P>
      </Section>

      <Section id="environments" title="Test or live">
        <P>
          The two differ only in <DocLink to="rate-limits-and-idempotency#limits">how much a key may do</DocLink>. A test
          key works on the same projects as a live key. What it creates there is real, and your colleagues see it.
        </P>
      </Section>

      <Section id="first-request" title="Make your first request">
        <P>
          Store the key and the address where your program can read them, not in the program itself. You find the address
          under <strong>Developer API › Quickstart › Base URL</strong>.
        </P>
        <Code>{SETUP}</Code>
        <P>First ask what the key may do. Every valid key can ask this.</P>
        <Code>{ASK_KEY}</Code>
        <Code>{KEY_ANSWER}</Code>
        <P>
          Then ask for the projects. This needs <Term>read:data</Term>.
        </P>
        <Code>{ASK_PROJECTS}</Code>
        <Code>{PROJECTS_ANSWER}</Code>
        <P>
          If you see your project, the key works. The commands are for a terminal on macOS or Linux. On Windows, use Git
          Bash or the <DocLink to="python-library">Python library</DocLink>.
        </P>
      </Section>

      <Section id="submit" title="Start a run and read the result">
        <P>
          The example starts <strong>Board disruption</strong> from{" "}
          <DocLink to="your-first-project#disrupt">Your first project</DocLink> again, this time from a program.
        </P>
        <Steps
          steps={[
            {
              title: "Copy the three ids",
              where: "Developer API › Notebook",
              body: (
                <>
                  Under <strong>Project</strong>, choose your project. Copy the <strong>Project ID</strong>. In the table{" "}
                  <strong>Scenarios</strong>, click the id of <strong>Board disruption</strong>. In the table{" "}
                  <strong>Policy versions</strong>, click the id of <strong>Validate ×3</strong>, which was saved when you
                  chose Run replications.
                </>
              ),
            },
            {
              title: "Send the run",
              where: "write:runs",
              body: (
                <>
                  <Code>{START_RUN}</Code>
                  <P>
                    The answer is a refusal with the status 422, because your data has a warning that you have not
                    accepted: the variation of the demand is missing. It is the warning you know from the tutorial. There,
                    nothing is wrong, because the customer buys exactly 100 every week.
                  </P>
                </>
              ),
            },
            {
              title: "Accept the warning",
              where: "write:runs",
              body: (
                <>
                  <P>Send the same command again, only with this last line. The rest stays as it is:</P>
                  <Code>{ACCEPT}</Code>
                  <P>
                    If you did the tutorial, the answer is 409 <Term>reuse_available</Term>: this result exists already.
                    Take its id from <Term>error.details.reuse_candidate.run_id</Term> for the next step. For a new run,
                    the answer is 202 with a <Term>run_id</Term>. It means that the run was accepted, not that it is
                    finished.
                  </P>
                </>
              ),
            },
            {
              title: "Ask for the result",
              where: "read:runs",
              body: (
                <>
                  <P>
                    Repeat this every few seconds until <Term>status</Term> is <Term>done</Term>, <Term>failed</Term> or{" "}
                    <Term>cancelled</Term>:
                  </P>
                  <Code>{READ_RUN}</Code>
                </>
              ),
              check: "the numbers of the tutorial: a fill rate of 95.96%, 12,600 of lost sales and five weeks to recover.",
            },
          ]}
        />
        <Code>{RUN_ANSWER}</Code>
        <DocFigure id="api-request" />
        <P>
          Shares come as fractions, so <Term>0.9596</Term> is 95.96%. What each name in <Term>aggregate_kpis</Term> means
          is on <DocLink to="kpis-and-resilience-index#internal-names">KPIs &amp; Resilience Index</DocLink>.
        </P>
        <Callout tone="warning" title="Check that the event was used">
          <p>
            The engine skips an event it cannot use, for example one for a supplier that does not exist. The API does not
            tell you. Look at the run in the Simulation Lab under <strong>3 Run</strong>, in the{" "}
            <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink>, or simulate in{" "}
            <DocLink to="python-library#what-goes-wrong">Python</DocLink>, which stops with an error.
          </p>
        </Callout>
      </Section>

      <Section id="errors" title="If a request fails">
        <QA
          items={[
            {
              q: "“missing or malformed API key …” (401)",
              a: (
                <>
                  The header is missing or the key is not complete. Check that <Term>SURESUITE_API_KEY</Term> is set in
                  the same terminal.
                </>
              ),
            },
            {
              q: "“invalid API key” (401)",
              a: "The platform does not know this key. Usually something was lost or added when it was copied.",
            },
            {
              q: "“this API key has expired” or “this API key has been revoked” (401)",
              a: "Create a new key. An expired key cannot be made valid again, not even with Rotate.",
            },
            {
              q: "“this key does not have the write:runs scope” (403)",
              a: "The right is missing. Rights cannot be added, so create a new key.",
            },
            {
              q: "“project not found” (404)",
              a: "The id is wrong, or the key is not allowed to use this project. Ask for the list of projects: it shows all that the key can reach.",
            },
            {
              q: "“scenario not found” or “policy version not found” (500)",
              a: "The id is wrong. Copy it again from the tab Notebook.",
            },
            {
              q: "“run rejected by the required-data manifest” (422)",
              a: (
                <>
                  The check of the data found something, and <Term>details.findings</Term> lists it. If{" "}
                  <Term>ack_required</Term> is <Term>true</Term>, you may accept it. Otherwise{" "}
                  <DocLink to="correcting-data">correct the data</DocLink> first.
                </>
              ),
            },
            {
              q: "“the organization has 1 runs queued or running; the limit is 1” (429)",
              a: "A test key can start a run only when no other run of your organization is at work. Wait a minute.",
            },
          ]}
        />
        <P>
          All other codes are on <DocLink to="endpoints-and-schemas#errors">Endpoints &amp; schemas</DocLink>. If you
          need help, note the header <Term>X-Request-Id</Term> of the answer:{" "}
          <DocLink to="request-log#reading-a-failure">Request log</DocLink>.
        </P>
      </Section>

      <Section id="losing-one" title="Replace or stop a key">
        <Defs
          items={[
            {
              term: "You lost the key, or it is due for a change",
              def: (
                <>
                  Choose the icon with the two arrows in its row, then <strong>Rotate key</strong>. You get a new key with
                  the same rights and projects. The old one keeps working for 72 hours, so you have time to change your
                  programs.
                </>
              ),
            },
            {
              term: "Somebody else may have seen it",
              def: (
                <>
                  Choose the icon with the crossed-out shield, then <strong>Revoke key</strong>. The key stops at once and
                  for good. Do not use Rotate here, because the old key would work for three more days.
                </>
              ),
            },
            {
              term: "It needs other rights or projects",
              def: "Create a new key, change your programs, and revoke the old one.",
            },
          ]}
        />
        <Details title="What else to know about rotating">
          <p>The new key has the same last day as the old one, so rotating does not extend it.</p>
          <p>Only its owner can rotate a personal key. A modeler or admin of the organization can revoke it.</p>
        </Details>
      </Section>

      <Section id="notebook" title="Work in Python instead">
        <P>
          Under <strong>Developer API › Notebook</strong> you find six ready-made notebooks. They and the library are
          described on <DocLink to="python-library">Python library &amp; notebooks</DocLink>.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["python-library", "endpoints-and-schemas"]} />
      </Section>
    </>
  );
}
