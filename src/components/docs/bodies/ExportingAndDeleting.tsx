// §6.3 section 12 — taking data out, deleting it, and what a deletion does not reach.
//
// Checked in the running application: a project deleted from its card, one table deleted
// in the data viewer, and both ways of deleting a project compared in a test that was
// rolled back (the card's leaves nothing; Admin › Projects left nodes, edges and
// multi-tier rows, §4 D208).
//
// Sources: ProjectCard.tsx, DataManager.tsx, projectDeletion.ts, datasetDeletion.ts,
// `delete_project`, `admin_delete_project`, `delete_project_dataset`, and
// ingest-file/index.ts for the uploaded files, which no deletion removes.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  Provenance,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";
import { PROJECT_DELETION } from "@/components/docs/generated/policy.generated";

const names = (list: string[]) =>
  list.map((t, i) => (
    <span key={t}>
      {i > 0 ? ", " : ""}
      <Term>{t}</Term>
    </span>
  ));

export default function ExportingAndDeleting() {
  const d = PROJECT_DELETION;
  return (
    <>
      <DocPageTitle slug="exporting-and-deleting" />

      <InShort
        items={[
          "You can download your inputs, policies and results as ordinary Excel and CSV files.",
          "A deleted project is gone at once and cannot be brought back.",
          "Your original upload files, your conversations and the usage records stay. The list is below.",
        ]}
      />

      <Section id="getting-it-out" title="Take your data out">
        <Defs
          items={[
            {
              term: "Inputs",
              def: (
                <>
                  <strong>Project Manager</strong> › <strong>View data</strong>: every table has the button{" "}
                  <strong>Download CSV</strong>. For all tables in one file, use the{" "}
                  <DocLink to="verifiable-exports#where">data export</DocLink>.
                </>
              ),
            },
            {
              term: "Policies",
              def: (
                <>
                  <strong>Policies</strong> › <strong>Excel ▾</strong> › <strong>Export</strong>, once per stage.
                </>
              ),
            },
            {
              term: "Results",
              def: (
                <>
                  One Excel file per run, from the <DocLink to="verifiable-exports#where">history of your policies</DocLink>.
                </>
              ),
            },
          ]}
        />
        <P>
          There is no button that exports everything at once. Conversations with the assistant cannot be downloaded.
        </P>
      </Section>

      <Section id="deleting" title="Delete a project">
        <Steps
          steps={[
            {
              title: "Open the menu of the project",
              where: "Project Manager › the three dots on the project's card",
              body: (
                <>
                  Choose <strong>Delete project</strong>. The entry is grey if you may not delete it. You may if you
                  created the project, if your account has the role Admin, or if you are Owner or Admin of its
                  organization.
                </>
              ),
            },
            {
              title: "Read the question and confirm",
              body: <>It names what is deleted and what is kept. There is no way back after this.</>,
              check: '“Project "…" deleted.” The card is gone.',
            },
          ]}
        />
        <P>
          Everything goes in one step: data, network, policies, scenarios, runs and results, the list of uploads, and the
          notes and cards of the assistant. It is gone for all members. If something fails, nothing is deleted.
        </P>
        <Callout tone="warning" title="For super admins: do not use Super Admin › Projects for this">
          <p>
            The delete button there leaves parts of the project in the database, such as its deep-tier network. Delete the project on
            its card in Project Manager.
          </p>
        </Callout>
      </Section>

      <Section id="one-table" title="Delete one table">
        <Steps
          steps={[
            {
              title: "Open the data",
              where: "Project Manager › View data",
              body: (
                <>
                  If another project was selected, the first click only selects this one. Click a second time. Then choose
                  the tab of the table.
                </>
              ),
            },
            {
              title: "Delete the table",
              body: (
                <>
                  Choose for example <strong>Delete Outbound data</strong> and confirm.
                </>
              ),
              check: "that the tab is gone. There is no message.",
            },
          ]}
        />
        <Bullets
          items={[
            <>
              Suppliers, materials, products and customers have no such button.{" "}
              <DocLink to="correcting-data">Correct them</DocLink> instead.
            </>,
            <>On the tab Node List the button only clears the places and descriptions you uploaded.</>,
            <>Earlier runs keep the deleted rows, because every run has its own copy of the data.</>,
          ]}
        />
      </Section>

      <Section id="what-stays" title="What a deletion does not reach">
        <Defs
          items={[
            {
              term: "The CSV files you uploaded",
              def: "The original files stay in the storage of the platform. No screen shows or removes them. Only the operator can.",
            },
            {
              term: "Jobs of earlier runs",
              def: (
                <>
                  The queue in front of the simulation server keeps about the last 1,000 jobs of a project, each with the
                  scenario and the policies of its run. Only the operator can remove them. See{" "}
                  <DocLink to="system-boundary#what-crosses">What passes between the parts</DocLink>.
                </>
              ),
            },
            {
              term: "Your conversations with the assistant",
              def: (
                <>
                  They belong to you and stay in Project Intelligence. Delete them there: one with{" "}
                  <strong>Delete</strong> in its menu, or several with <strong>Select</strong>, <strong>Delete</strong> and{" "}
                  <strong>Confirm delete</strong>. Your colleagues must delete theirs themselves.
                </>
              ),
            },
            {
              term: "Your report files",
              def: (
                <>
                  They stay under <DocLink to="reports-and-files#how-long">My files</DocLink> for 14 days, or longer
                  if you chose <strong>Keep</strong>. A copy can stay in the storage after that, also when you delete a
                  file by hand. Only the operator can remove it.
                </>
              ),
            },
            {
              term: "Usage records",
              def: "Who used the assistant and the programming interface, and when. They have no end date.",
            },
            {
              term: "The audit log",
              def: (
                <>
                  Who changed which table, when, and how many rows. The values are in it only for changes that super admins
                  make to accounts, organizations and settings. It has no end date either. See{" "}
                  <DocLink to="audit-log">Audit log</DocLink>.
                </>
              ),
            },
            {
              term: "Files somebody has downloaded",
              def: "They are outside the application.",
            },
          ]}
        />
        <Callout tone="limit" title="If data must be removed completely">
          <p>
            Delete the project on its card. Everybody who asked the assistant about it deletes their own conversations. Then
            ask the <DocLink to="glossary#operator">operator</DocLink> to remove the uploaded files, the copies of your reports,
            the old jobs and the usage records, and ask how long backups are kept. This manual cannot tell you that.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“Could not delete "…": … Nothing was deleted.”</>,
              a: "The middle part names the reason. If it is that you may not delete this project, ask the person who created it.",
            },
            {
              q: <>“No answer from the server while deleting …”</>,
              a: "Look whether the project is still in the list. If it is, nothing was deleted. Try again.",
            },
            {
              q: "Codes of the deleted table still appear in the node list",
              a: (
                <>
                  The node list keeps codes that are no longer used. See{" "}
                  <DocLink to="correcting-data#leftover-codes">leftover codes</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Details title="For technical readers: the tables behind this">
        <P>
          {d.projectScoped} tables hold rows of a project. {d.cascade} follow it through a foreign key with ON DELETE
          CASCADE. {d.sweptOnly.length} have no such key and are emptied by name in <Term>delete_project</Term>:{" "}
          {names(d.sweptOnly)}. <Term>admin_delete_project</Term> deletes only the project row, so these keep theirs.
        </P>
        <P>
          {d.detached.length} lose their link to the project and stay: {names(d.detached)}. {d.neither.length} are not
          touched: {names(d.neither)}. The last one is a list of stored weekly values that the simulation server removes
          the next time it runs.
        </P>
        <Provenance from="the foreign keys and the deletion's own list" />
      </Details>

      <Section id="related" title="Next">
        <P>
          Projects are deleted in <AppLink to="/project-manager">Project Manager</AppLink>.
        </P>
        <RelatedCards slugs={["what-happens-to-your-data", "who-can-see-your-data"]} />
      </Section>
    </>
  );
}
