// Section 14 — Rate limits & idempotency: how often a key may call, and how to repeat a request.
//
// The numbers are read from the gateway. The behaviour was tried on a running copy: a second
// run with a test key (429), the same Idempotency-Key with another scenario (the first run
// comes back), the same request while its run is still calculated (the same run comes back),
// and a request for a result that exists (409).

import {
  Bullets,
  Callout,
  Code,
  Defs,
  DocLink,
  DocPageTitle,
  DocTable,
  P,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { ERROR_TEXT } from "@/components/docs/apiText";
import { API_ERRORS, API_LIMITS } from "@/components/docs/generated/policy.generated";

const START = `curl -s -X POST "$SURESUITE_BASE_URL/projects/$PROJECT/runs" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: 3f0c1a52-board-disruption" \\
  -d '{"scenario_id": "…", "policy_version_id": "…"}'`;

/** The codes that can succeed when the same request is sent again, with a link to each. */
function Codes({ repeat, status }: { repeat: "wait" | "later"; status?: (s: number) => boolean }) {
  const codes = API_ERRORS.filter((e) => ERROR_TEXT[e.code].repeat === repeat && (status?.(e.status) ?? true));
  return (
    <>
      {codes.map((e, i) => (
        <span key={e.code}>
          {i > 0 && (i === codes.length - 1 ? " and " : ", ")}
          <DocLink to={`endpoints-and-schemas#${e.code}`}>{e.code}</DocLink>
        </span>
      ))}
    </>
  );
}

export default function RateLimitsAndIdempotency() {
  return (
    <>
      <DocPageTitle slug="rate-limits-and-idempotency" />

      <P>
        A key may send a certain number of requests per minute and per day, and have a certain number of runs at work. At
        a limit you receive the status 429, usually with the time to wait. If you start a run and are not sure that it
        worked, you can send the request again without starting a second run.
      </P>

      <Section id="limits" title="How much a key may do">
        <DocTable
          head={["Key", "Per minute", "Per day", "Runs at once"]}
          rows={API_LIMITS.envs.map((e) => [
            <Term>{`sk_${e.env}_…`}</Term>,
            e.rpm.toLocaleString("en-US"),
            e.rpd.toLocaleString("en-US"),
            String(e.maxConcurrentRuns),
          ])}
        />
        <P>
          These are the usual numbers. The <DocLink to="glossary#operator">operator</DocLink> can set others for a key or an
          organization. “Runs
          at once” counts all runs of the organization, also those that your colleagues started in the application.
        </P>
        <P>The answers tell you where you stand:</P>
        <Defs
          items={[
            { term: <Term>X-RateLimit-Limit</Term>, def: "How many requests per minute your key may send." },
            { term: <Term>X-RateLimit-Remaining</Term>, def: "How many are left in this minute." },
            { term: <Term>X-RateLimit-Reset</Term>, def: "In how many seconds the next minute starts." },
            { term: <Term>Retry-After</Term>, def: "Only with the status 429: how many seconds to wait." },
          ]}
        />
        <P>They are missing when the key, the right or the address was wrong.</P>
      </Section>

      <Section id="the-other-three" title="Other limits">
        <Defs
          items={[
            {
              term: "Repeats in one run",
              def: (
                <>
                  A scenario can have 200 at most. Your organization can have a lower limit. Then the run is refused with{" "}
                  <Term>replications_exceeded</Term>; it is never shortened.
                </>
              ),
            },
            {
              term: "Computing time and storage",
              def: (
                <>
                  Your organization can have a limit per month for computing time and one for stored results. When it is
                  used up, a new run is refused with <Term>quota_exceeded</Term>. Runs on your own computer do not count:{" "}
                  <DocLink to="python-library">Python library</DocLink>.
                </>
              ),
            },
            {
              term: "Size of a request",
              def: (
                <>
                  {API_LIMITS.maxBodyKb} KB. More is refused with <Term>payload_too_large</Term>.
                </>
              ),
            },
            {
              term: "Wrong keys",
              def: (
                <>
                  After {API_LIMITS.failedAuthsPerMinutePerIp} in a minute from the same internet address, the answer is{" "}
                  <Term>too_many_failed_auths</Term> with the status 429. The cause is then the key, not the number of
                  requests.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-to-repeat" title="When to repeat a request">
        <P>Repeat the same request only in these cases. In every other case, change something first.</P>
        <Defs
          items={[
            {
              term: "After the time in Retry-After",
              def: <Codes repeat="wait" />,
            },
            {
              term: "After a few seconds",
              def: (
                <>
                  <Codes repeat="later" status={(s) => s >= 500} />. Wait longer after each attempt and give up after a
                  few. The same goes for a connection that broke off.
                </>
              ),
            },
            {
              term: "After midnight UTC",
              def: (
                <>
                  <Codes repeat="later" status={(s) => s < 500} />. Here <Term>Retry-After</Term> says one hour, although
                  the counting starts again only at midnight.
                </>
              ),
            },
          ]}
        />
        <P>What a repeated request does:</P>
        <Bullets
          items={[
            "Reading, cancelling a run and revoking a key: nothing changes.",
            "Saving data or policies as a version: you receive the version that exists.",
            "Changing policies: the same values are stored again.",
            "Creating a scenario: you get a second scenario with the same name.",
            "Starting a run: see the next section.",
          ]}
        />
      </Section>

      <Section id="idempotency" title="Start a run only once">
        <P>
          A request can reach the platform while the answer gets lost on the way back. Send a header{" "}
          <Term>Idempotency-Key</Term> with a text of your own, and you can repeat the request without risk:
        </P>
        <Code>{START}</Code>
        <P>
          If a request with the same text arrives again within {API_LIMITS.idempotencyTtlHours} hours, you receive the
          first run, and the answer carries the header <Term>Idempotency-Replayed: true</Term>. The text belongs to your
          key, so nobody else can use it up. It can have up to 200 characters.
        </P>
        <Callout tone="warning" title="Take a new text for every new run">
          <p>
            Only the text is compared, not the rest. If you send it with another scenario, or after a new upload, you
            still receive the first run. A random number that your program makes once per run and keeps until the answer
            is there works well. A refused request does not use up its text: correct it and send it again with the same one.
          </p>
        </Callout>
        <P>
          In Python, <Term>run_and_wait</Term> makes this text from the project, the scenario and the policy version. If
          you have uploaded new data since, add your own: <Term>idempotency_key="after-upload-2"</Term>.
        </P>
      </Section>

      <Section id="same-run" title="If the result exists already">
        <P>
          The platform recognizes a run it has done before: same scenario, same data, same policies, same settings, same
          engine. A copy of a scenario is another scenario, so its first run is always calculated. For a run it knows, the
          platform answers <Term>reuse_available</Term> with the status 409 and names the run in{" "}
          <Term>details.reuse_candidate.run_id</Term>. You can read that run at once. With{" "}
          <Term>{'"force_rerun": true'}</Term> it is calculated again and gives the same numbers.
        </P>
        <P>If the same run is still being calculated, you receive that run, as if you had started it.</P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["endpoints-and-schemas", "request-log"]} />
      </Section>
    </>
  );
}
