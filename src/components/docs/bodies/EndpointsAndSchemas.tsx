// Section 14 — Endpoints & schemas: every address of the public API, with what to send.
//
// The addresses, rights, fields, limits and error codes are read from the gateway
// (`supabase/functions/api/index.ts`) by `scripts/data-contract/chains.mjs`; the words are in
// `apiText.tsx`, and `apiText.test.ts` holds the two together. Every read address, the two
// ways to start a run and every refusal quoted here were called on a running copy with a key
// made on the Developer API page.

import { Badge } from "@/components/ui/badge";
import {
  AppLink,
  Callout,
  Code,
  Defs,
  DocLink,
  DocPageTitle,
  P,
  Provenance,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { ERROR_TEXT, FIELD_TEXT, ROUTE_GROUPS, ROUTE_TEXT, fieldFacts } from "@/components/docs/apiText";
import {
  API_BODIES,
  API_ERRORS,
  API_LIMITS,
  API_ROUTES,
  type ApiField,
  type ApiRoute,
} from "@/components/docs/generated/policy.generated";

const REFUSAL = `{
  "error": {
    "code": "validation_failed",
    "message": "run rejected by the required-data manifest",
    "details": {
      "ack_required": true,
      "findings": [
        { "severity": "warn", "field": "products.demand_cv", "rows": ["P-CONTROL"], … }
      ],
      …
    }
  }
}`;

const NEXT_PAGE = `curl -s -G "$SURESUITE_BASE_URL/projects/$PROJECT/scenarios" \\
  -H "Authorization: Bearer $SURESUITE_API_KEY" \\
  --data-urlencode "cursor=2026-12-25T09:18:58.283925+00:00"`;

const routeOf = (handler: string) => API_ROUTES.find((r) => r.handler === handler)!;
const right = (r: ApiRoute) => r.scope ?? "any key";

/** The Base URL on the Quickstart tab already ends in `/v1`, so the page leaves it out. */
const pathOf = (r: ApiRoute) => r.path.replace(/^\/v1/, "");

/** A message without its code marks; what the program fills in at the time becomes "…". */
const plain = (message: string) => message.replace(/`/g, "").replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, "…");

/** What a refusal says: every message there is, or one example when there are many. */
function Says({ code, message, also }: { code: string; message: string | null; also: string[] }) {
  const all = message === null ? (ERROR_TEXT[code].says ?? []) : [message, ...also];
  const shown = all.length > 3 ? all.slice(0, 1) : all;
  return (
    <span className="block text-foreground">
      {all.length > 3 && "For example "}
      {shown.map((m, i) => (
        <span key={m}>
          {i > 0 && (i === shown.length - 1 ? " or " : ", ")}“{plain(m)}”
        </span>
      ))}
    </span>
  );
}

function Address({ route }: { route: ApiRoute }) {
  return (
    <>
      <Badge variant={route.method === "GET" ? "outline" : "secondary"} className="font-mono text-[10px]">
        {route.method}
      </Badge>
      <span className="min-w-0 break-words font-mono text-[12.5px] text-foreground">{pathOf(route)}</span>
    </>
  );
}

/** The fields of a body, a list's own fields included, as "list.field". */
function flatFields(body: string, fields: ApiField[], parent = ""): { name: string; field: ApiField; text: React.ReactNode }[] {
  return fields.flatMap((f) => {
    const name = `${parent}${f.name}`;
    return [
      { name, field: f, text: FIELD_TEXT[body][name] },
      ...(f.of ? flatFields(body, f.of, `${name}.`) : []),
    ];
  });
}

function RouteEntry({ route }: { route: ApiRoute }) {
  const text = ROUTE_TEXT[route.handler];
  return (
    <div id={route.handler} className="scroll-mt-20 border-t border-border py-4 first:border-t-0">
      <h3 className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Address route={route} />
      </h3>
      <p className="mt-2 max-w-[68ch] text-[14px] leading-[1.6] text-foreground">{text.what}</p>
      {route.body && (
        <div className="mt-2.5">
          <p className="mb-1.5 text-[13px] text-gray-600">You send:</p>
          <Defs
            items={flatFields(route.body, API_BODIES[route.body]).map(({ name, field, text: words }) => ({
              term: <Term>{name}</Term>,
              def: (
                <>
                  {words}{" "}
                  <span className="text-gray-500">({fieldFacts(field)})</span>
                </>
              ),
            }))}
          />
        </div>
      )}
      <p className="mt-2 max-w-[68ch] text-[13.5px] leading-[1.6] text-gray-600">
        You receive ({route.status}): {text.answer}
      </p>
      <p className="mt-1 text-[13px] text-gray-600">
        Right: {route.scope ? <Term>{route.scope}</Term> : "every valid key may ask this"}
      </p>
    </div>
  );
}

export default function EndpointsAndSchemas() {
  return (
    <>
      <DocPageTitle slug="endpoints-and-schemas" />

      <P>
        The API has {API_ROUTES.length} addresses. With them a program can read a project, save its data and policies as
        versions, create scenarios, start runs and fetch the results. If you work in Python, the{" "}
        <DocLink to="python-library">library</DocLink> calls them for you.
      </P>

      <Section id="the-shape" title="How a request looks">
        <P>
          Every address begins with the <strong>Base URL</strong>, which you can copy under{" "}
          <AppLink to="/developer">Developer API</AppLink> › <strong>Quickstart</strong>. It ends in <Term>/v1</Term>;
          add the path from the list below. Send your <DocLink to="getting-an-api-key">key</DocLink> in the header{" "}
          <Term>Authorization: Bearer sk_…</Term>. What you send and what you receive is JSON.
        </P>
        <P>
          For <Term>{"{id}"}</Term>, put in the id of a project, a run or a key. The ids of your projects, scenarios and
          versions are under <strong>Developer API › Notebook</strong>: choose the project, then click an id to copy it.
        </P>
        <P>
          A refused request always answers like this. Let your program decide by <Term>code</Term>; <Term>message</Term> is for
          people. <Term>details</Term> is only there when there is more to say, as here.
        </P>
        <Code>{REFUSAL}</Code>
        <Callout tone="limit" title="What the API cannot do">
          <p>
            It cannot upload input files, correct data, delete anything, validate a model or calculate the network
            measures. Do that in the application.
          </p>
        </Callout>
      </Section>

      <Section id="the-routes" title="All addresses">
        <P>
          At the end of each line you see the <DocLink to="getting-an-api-key#scopes">right (scope)</DocLink> that your
          key needs. Choose a line for the details.
        </P>
        {ROUTE_GROUPS.map((g) => (
          <div key={g.id} className="rounded-lg border border-border">
            <div className="px-4 pb-1 pt-3 text-[14px] font-semibold text-foreground">{g.title}</div>
            <ul className="divide-y divide-[--hair-divider]">
              {g.routes.map((h) => (
                <li key={h}>
                  <a href={`#${h}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-4 py-2.5 hover:bg-accent">
                    <Address route={routeOf(h)} />
                    <span className="ml-auto font-mono text-[11.5px] text-gray-600">{right(routeOf(h))}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Section>

      {ROUTE_GROUPS.map((g) => (
        <Section key={g.id} id={g.id} title={g.title}>
          <div>
            {g.routes.map((h) => (
              <RouteEntry key={h} route={routeOf(h)} />
            ))}
          </div>
        </Section>
      ))}

      <Section id="paging" title="Read a long list">
        <P>
          The lists of projects, scenarios and repeats come in pages of {API_LIMITS.defaultPageSize}. With{" "}
          <Term>?limit=</Term> you receive up to {API_LIMITS.maxPageSize}; a larger number counts as{" "}
          {API_LIMITS.maxPageSize}. If <Term>next_cursor</Term> in the answer is not <Term>null</Term>, there is more: send
          the same request again with this value as <Term>?cursor=</Term>, until <Term>next_cursor</Term> is{" "}
          <Term>null</Term>.
        </P>
        <P>
          Encode the value, because it contains a <Term>+</Term>. Otherwise you receive <Term>read_failed</Term>. In curl,
          this does it:
        </P>
        <Code>{NEXT_PAGE}</Code>
        <P>All other lists arrive complete.</P>
      </Section>

      <Section id="errors" title="All error codes">
        <P>
          In quotation marks is the message as it is sent; “…” stands for the part that differs. Which of them you may
          simply repeat is explained under{" "}
          <DocLink to="rate-limits-and-idempotency#what-to-repeat">Rate limits &amp; idempotency</DocLink>.
        </P>
        <Defs
          items={API_ERRORS.map((e) => ({
            term: (
              <span id={e.code} className="scroll-mt-20">
                <Term>{e.code}</Term> <span className="font-normal text-gray-600">{e.status}</span>
              </span>
            ),
            def: (
              <>
                <Says code={e.code} message={e.message} also={e.also} />
                {ERROR_TEXT[e.code].means}
              </>
            ),
          }))}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["rate-limits-and-idempotency", "python-library"]} />
      </Section>

      <Provenance from="the addresses, fields, limits and codes in the code of the API gateway" />
    </>
  );
}
