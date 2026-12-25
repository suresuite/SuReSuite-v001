// §6.3 section 11 — report files, and what to send while they are switched off.
//
// WHETHER a report can be made is a switch of the deployment: the specialist who writes
// reports has to be in `AGENT_ENABLED_IDS`. The page reads that switch from the deploy
// workflow (`ASSISTANT.agents[].on`, generated), so it changes with the deployment.
//
// Checked against: supabase/functions/report-render (formats, the sheet Overview, the
// characters a PDF cannot show, the one-hour link), `create_user_file`, `list_user_files`,
// `set_file_retained` and `sweep_expired_files` (14 days, Keep, 500 MB, owner only; the
// clean-up runs when the owner opens the list and deletes database rows, not the stored file:
// PLAN.md D253 — production has no scheduler and the storage refuses such deletes), and
// SidebarPanels.tsx for the labels.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
} from "@/components/docs/prose";
import { ASSISTANT } from "@/components/docs/generated/policy.generated";

const reportsOn = ASSISTANT.agents.some((a) => a.slug === "report-builder" && a.on);

export default function ReportsAndFiles() {
  return (
    <>
      <DocPageTitle slug="reports-and-files" />

      <InShort
        items={[
          "A report is a PDF or Excel file that the assistant puts together from your data and your runs, after you have approved it.",
          reportsOn ? (
            <>
              You find your reports under <strong>My files</strong> in Project Intelligence. Only you can open them.
            </>
          ) : (
            <>
              <strong>This is switched off at the moment.</strong> The assistant cannot make report files.
            </>
          ),
          <>
            A report explains. If somebody has to check your numbers, send an{" "}
            <DocLink to="verifiable-exports">export</DocLink>.
          </>,
        ]}
      />

      <Section id="send-today" title={reportsOn ? "Other files you can send" : "What you can send today"}>
        <Defs
          items={[
            {
              term: "The numbers of a run",
              def: (
                <>
                  As a workbook that also says which data, policies and settings they come from:{" "}
                  <DocLink to="verifiable-exports">Verifiable exports</DocLink>.
                </>
              ),
            },
            {
              term: "Every material week by week",
              def: (
                <>
                  <strong>Download Excel</strong> in the{" "}
                  <DocLink to="per-item-time-series#the-explorer">Inventory explorer</DocLink>.
                </>
              ),
            },
            {
              term: "What is measured in your data and what is assumed",
              def: (
                <>
                  <strong>Download JSON</strong> in the <DocLink to="data-trust-report">data trust report</DocLink>.
                </>
              ),
            },
            {
              term: "A summary in words",
              def: (
                <>
                  Ask the <DocLink to="ai-assistant">assistant</DocLink>, for example “Summarize the last run”. The
                  answer appears in the chat and is not a file. Compare its numbers with the results before you pass
                  them on.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="what-a-report-is" title="How a report is made">
        {!reportsOn && <P>This is how it works as soon as reports are switched on again:</P>}
        <Steps
          steps={[
            {
              title: "Ask for it",
              where: "Project Intelligence",
              body: (
                <>
                  Write for example “Generate a risk-posture report for this project”. Reports about your data need no
                  run. Reports about results need a finished run.
                </>
              ),
            },
            {
              title: "Read the card and approve it",
              body: (
                <>
                  The assistant shows a card with the title and the parts of the report. Nothing is made before you
                  choose <strong>Approve</strong>. The numbers are read at that moment.
                </>
              ),
            },
            {
              title: "Download the file",
              where: "My files, on the left",
              body: (
                <>
                  Choose <strong>Keep</strong> if you need it for longer than two weeks.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="formats" title="PDF or Excel">
        <Bullets
          items={[
            <>With a PDF you always get the Excel file with the same numbers as well.</>,
            <>
              The first sheet of the Excel file, <strong>Overview</strong>, says for each part whether it is “computed
              from your data” or “AI-drafted — verify”. Check the second kind yourself.
            </>,
            <>
              A PDF cannot show every character. €, š, ł, ő and all Greek, Cyrillic and Chinese letters become “?”. The
              Excel file shows them.
            </>,
          ]}
        />
      </Section>

      <Section id="who-can-open-it" title="Who can open a file">
        <P>
          Only you. Your colleagues do not see your files, not even in a project you share, and there is no button to
          share them. Download the file and send it. Apart from you, only the{" "}
          <DocLink to="glossary#operator">operator</DocLink> can open it, because the operator runs the storage.
        </P>
      </Section>

      <Section id="how-long" title="How long a file lasts">
        <Bullets
          items={[
            <>
              A file leaves <strong>My files</strong> after 14 days. You cannot open it any more, but a copy can stay in the
              storage. Only the operator can remove that copy.
            </>,
            <>
              <strong>Keep</strong> stops that. You can keep up to 500 MB.
            </>,
            <>A download link works for one hour. A link that you sent somebody yesterday no longer works.</>,
          ]}
        />
        <Callout tone="note" title="A file does not change any more">
          <p>
            Once a file is on somebody's computer, nothing marks it as out of date when your data changes. Write the
            date and the run into your message.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "The assistant answers with text and shows no card",
              a: reportsOn
                ? "It did not understand that you want a file. Ask again and name the file, for example “as a PDF report”."
                : "Reports are switched off at the moment. Use one of the files above.",
            },
            {
              q: <>“Nothing here yet — approved reports land here.”</>,
              a: "You have made no report, or your files left the list after 14 days.",
            },
            {
              q: (
                <>
                  There is no <strong>My files</strong>
                </>
              ),
              a: "Your account may not use reports. A super admin can change that.",
            },
            {
              q: <>“the cited run … no longer exists as a completed run in this project”</>,
              a: "The run was deleted after the card was written. Ask for a new report.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <P>
          The files are listed in <AppLink to="/project-intelligence">Project Intelligence</AppLink>.
        </P>
        <RelatedCards slugs={["verifiable-exports", "ai-assistant"]} />
      </Section>
    </>
  );
}
