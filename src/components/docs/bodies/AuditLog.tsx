// Section 13 — Audit log: what is in it, what is not, and how to check it.
//
// Read on the running screen (Super Admin › Audit Log) after a day of work in the test
// projects, and compared with the rows in the database. What is missing was checked in the
// code: `record_export` has one caller, the CSV button of the data viewer; `useScenarios`
// writes its table without a person; no entry is written when a project is created or
// changed or a run is started. The log itself: `audit_logs_guard`, `admin_audit_log_verify`.

import {
  AppLink,
  Bullets,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  P,
  Provenance,
  QA,
  RelatedCards,
  Section,
} from "@/components/docs/prose";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

export default function AuditLog() {
  const audited = REFERENCE_TABLES.filter((t) => t.governance?.audited);

  return (
    <>
      <DocPageTitle slug="audit-log" />

      <Section id="read-it" title="Read the log">
        <P>
          Open <AppLink to="/admin/audit">Super Admin › Audit Log</AppLink>. Only a super admin can. At the top, choose the time
          (<strong>Last 24 hours</strong>, <strong>Last 7 days</strong> or <strong>Last 30 days</strong>) and the kind (
          <strong>All</strong>, <strong>Sign-ins &amp; exports</strong>, <strong>Data changes</strong> or{" "}
          <strong>Admin</strong>).
        </P>
        <Defs
          items={[
            { term: "Who is using it", def: "One line per person: how often they signed in, how much they changed, and when they were last active." },
            { term: "What they do", def: "One line per kind of action, with the number of times and of people." },
            {
              term: "The list",
              def: "One line per entry, for example “added 2 rows in materials · Control-unit tutorial”, with the time and the person. Each column has a filter.",
            },
          ]}
        />
      </Section>

      <Section id="what-is-recorded" title="What is recorded">
        <Defs
          items={[
            {
              term: "Sign-ins & exports",
              def: "Sign-ins, at most one per person and minute. A wrong password for an existing account. A changed password, and a request for a new one. A change to another organization. Every CSV download from the data viewer, also a refused one.",
            },
            {
              term: "Data changes",
              def: "Which table was changed, in which project, how many rows, when and by whom. The old and the new values are not in it. Two thousand rows of one upload are one entry, not two thousand.",
            },
            {
              term: "Admin",
              def: "What super admins change: accounts, roles, organizations, projects, API keys, settings. Here you do see the old and the new values. One screen is missing: changes under AI Models are not recorded.",
            },
          ]}
        />
      </Section>

      <Section id="coverage" title="What is missing in it">
        <Bullets
          items={[
            <>
              <strong>Reading.</strong> Nothing records who has looked at data.
            </>,
            <>
              <strong>Projects and runs.</strong> There is no entry when somebody creates a project, changes its settings, or
              starts or cancels a run.
            </>,
            <>
              <strong>Excel files and reports.</strong> Only the CSV download from the data viewer is recorded.
            </>,
            <>
              <strong>Entries older than 30 days, on the screen.</strong> They are kept, but no screen shows them. Ask somebody
              with access to the database.
            </>,
            <>
              <strong>The person, in some entries.</strong> Changes of scenarios and changes made through the{" "}
              <DocLink to="getting-an-api-key">API</DocLink> say <strong>no actor</strong>.
            </>,
            <>
              <strong>Proof of who it was.</strong> The application believes the name that the browser sends.{" "}
              <DocLink to="who-can-see-your-data#the-three-gates">Why it is open</DocLink> explains this.
            </>,
          ]}
        />
      </Section>

      <Section id="proof" title="Check that nobody has changed the log">
        <P>
          No one can edit or delete an entry in the application, not even a super admin. Entries also stay when the project or the
          account is deleted.
        </P>
        <P>
          Each entry carries a fingerprint of itself and of the entry before it. If somebody changes or removes one, the chain
          breaks at that place. The page checks the whole chain when it opens and says{" "}
          <strong>Chain intact — … entries verified</strong>. <strong>Verify now</strong> repeats the check.
        </P>
        <P>
          One thing the check cannot find: a person with full control of the database who writes the whole chain anew. Against
          this, click <strong>Copy head</strong> now and then and keep the line outside the application, for example in an
          e-mail. It holds the number and the fingerprint of the newest entry. To compare it later, ask somebody with access to
          the database, because no screen shows the fingerprint of an older entry.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What the words mean">
        <QA
          items={[
            { q: "“no actor”", a: "The application does not know who did it: a failed sign-in, a change of a scenario, a call of the API, or work of the system itself." },
            { q: "“deleted user”", a: "The account was deleted. Its entries stay, but the name is gone with the account." },
            {
              q: "“Showing the newest 1,000 of … entries.”",
              a: "The list ends at 1,000. The counts above it cover all entries. To reach older ones, choose one kind.",
            },
            {
              q: "“Chain broken at entry #…”",
              a: (
                <>
                  An entry was changed, removed or inserted outside the application. Tell the{" "}
                  <DocLink to="glossary#operator">operator</DocLink>, and give them this number and your last copied line.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["who-can-see-your-data", "admin-screens"]} />
      </Section>

      <ForTechnicalReaders table={refTable("audit_logs")} />
      <Details title={`The ${audited.length} tables whose changes are recorded`}>
        <p>
          The database itself records these changes, whoever makes them. {REFERENCE_TABLES.length} tables are described; changes
          that super admins make to the others are recorded by the functions they use.
        </p>
        <p className="break-words font-mono text-[12px]">{audited.map((t) => t.table).join(", ")}</p>
      </Details>

      <Provenance from="supabase/contract/audit_logs.contract.yaml, joined to the schema" />
    </>
  );
}
