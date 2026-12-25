// Section 14 — Request log: what a key did, and where that can be seen.
//
// Checked on a running copy: the list of keys with its counts, the rows the gateway writes
// for a good request, a missing right, a wrong address and a wrong key, and who may read
// `api_request_logs` (its only rule names a super admin, and no screen or address reads it).

import {
  AppLink,
  Bullets,
  Callout,
  Code,
  Defs,
  DocLink,
  DocPageTitle,
  P,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";

const WITH_ID = `curl -i "$SURESUITE_BASE_URL/projects" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY" \\
  -H "X-Request-Id: nightly-import-0412"`;

export default function RequestLog() {
  return (
    <>
      <DocPageTitle slug="request-log" />

      <P>
        The platform notes every request, but there is no screen that shows this log. You can see how often each key was
        used. For a single request, keep its number: the <DocLink to="glossary#operator">operator</DocLink> finds the request
        with it.
      </P>

      <Section id="what-it-is-for" title="See how often a key is used">
        <P>
          Open <AppLink to="/developer">Developer API</AppLink> › <strong>API keys</strong>. For every key the list shows{" "}
          <strong>Req 30d</strong>, the number of requests in the last 30 days, with the number of refused ones after it
          (“err”), and <strong>Last used</strong>.
        </P>
        <Bullets
          items={[
            "A key that nobody has used for months: revoke it.",
            "Requests that nobody can explain: revoke the key at once and create a new one.",
            "Many refused requests: a program probably runs with an old key or a missing right.",
          ]}
        />
      </Section>

      <Section id="reading-a-failure" title="Find out why a request failed">
        <Steps
          steps={[
            {
              title: "Read the code in the answer",
              body: (
                <>
                  It says more than the status: three different limits answer with 429.{" "}
                  <DocLink to="endpoints-and-schemas#errors">All error codes</DocLink> explains each one.
                </>
              ),
            },
            {
              title: "Note the number of the request",
              body: (
                <>
                  <P>
                    Every answer has the header <Term>X-Request-Id</Term>. With curl, <Term>-i</Term> shows the headers.
                    You can also send your own number, with up to 100 characters. It is kept, so it is the same in your
                    records and in the log:
                  </P>
                  <Code>{WITH_ID}</Code>
                </>
              ),
            },
            {
              title: "Ask the operator",
              body: (
                <>
                  Give them the number, the time and the first characters of the key, as the list shows them. Never send
                  the whole key.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-is-recorded" title="What the platform notes">
        <Defs
          items={[
            { term: "Who", def: "The key and its organization, for a personal key also the person, and the internet address the request came from. For a wrong key only the address is known." },
            { term: "What", def: "The method and the path, the project, and the right that was needed." },
            { term: "Result", def: "The status, the error code, the size of the answer and how long it took." },
            { term: "When and which", def: "The time and the number of the request." },
          ]}
        />
        <P>
          It does not note what you sent or received, and not the key itself. Nothing in the log is deleted automatically.
          Only a super admin with direct access to the database can read it.
        </P>
        <Callout tone="note" title="A line can be missing">
          <p>
            The line is written after your answer has been sent. If that fails, your request has still worked. So the log
            helps to explain a request; it is no proof that there was none.
          </p>
        </Callout>
      </Section>

      <Section id="audit" title="What a request changed">
        <P>
          The request log says that a request came, not what it changed. A change of policies through a key is also in the{" "}
          <DocLink to="audit-log">audit log</DocLink>, where it says <strong>no actor</strong>, because a key is not a
          person. Starting or cancelling a run is not in the audit log; the runs themselves are in the project.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["audit-log", "endpoints-and-schemas"]} />
      </Section>
    </>
  );
}
