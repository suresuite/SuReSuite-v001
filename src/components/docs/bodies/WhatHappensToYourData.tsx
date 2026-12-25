// Section 1 — What happens to your data: where it is, who sees it, how it goes;
// then the five commitments of docs/PLAN.md §5.3 (T1–T5) in a reader's words.
//
// A commitment without its exceptions would be a claim nobody can check, so each
// one says how to check it and where it is not kept yet. The facts about access,
// outside services and deletion belong to the pages linked here.
//
// Checked on screen: the dots on Policies, the Engine mapping report, the Data
// Trust Report ("Unknown", the empty upload history), the sheets
// `reproducibility` and `run_meta` of a downloaded result.

import { Defs, DocLink, DocPageTitle, InShort, Key, P, RelatedCards, Section, Term } from "@/components/docs/prose";
import type { ReactNode } from "react";

/** One promise: the statement, how to check it, where it is not kept yet. */
function Promised({ id, title, says, check, not }: { id: string; title: string; says: ReactNode; check: ReactNode; not: ReactNode }) {
  return (
    <Section id={id} title={title}>
      <Key>{says}</Key>
      <Defs
        items={[
          { term: "Check it yourself", def: check },
          { term: "Not kept yet", def: not },
        ]}
      />
    </Section>
  );
}

export default function WhatHappensToYourData() {
  return (
    <>
      <DocPageTitle slug="what-happens-to-your-data" />
      <InShort
        items={[
          "Your data is stored on servers and belongs to your organization. Every member of it sees your projects.",
          "You can download it and delete it. Some copies stay after that, above all the CSV files you sent. Only the operator can remove those.",
          "Five promises tell you what to expect of every number, and this page says where they are not kept yet.",
        ]}
      />

      <Section id="ownership" title="Where it is, who sees it, how it goes">
        <Defs
          items={[
            {
              term: "Where it is",
              def: (
                <>
                  In a hosted database and a file store at Supabase. Runs are calculated on a server at Fly.io, set up to run in
                  Virginia (USA). <DocLink to="system-boundary">System boundary</DocLink> names all services, and what to ask
                  the <DocLink to="glossary#operator">operator</DocLink>.
                </>
              ),
            },
            {
              term: "Who sees it",
              def: (
                <>
                  On the screens, the members of your organization and the super admins. Behind the screens, part of it can be
                  read without signing in. Read <DocLink to="who-can-see-your-data">Who can see your data</DocLink> before you
                  upload anything confidential.
                </>
              ),
            },
            {
              term: "What is changed",
              def: (
                <>
                  Amounts are converted to units per week and times to weeks when you accept a file (
                  <DocLink to="units-and-time-periods#after-the-upload">an example</DocLink>). An empty cell stays empty; a run
                  uses <DocLink to="when-a-value-is-missing">another value</DocLink> for it.
                </>
              ),
            },
            {
              term: "What leaves SuReSuite",
              def: (
                <>
                  Questions to the assistant, with the data needed for the answer, and place names for the map.{" "}
                  <DocLink to="who-can-see-your-data#outside">What leaves the installation</DocLink> has the details.
                </>
              ),
            },
            {
              term: "How to take it out",
              def: (
                <>
                  Every table as a CSV file and every run as an Excel file:{" "}
                  <DocLink to="exporting-and-deleting#getting-it-out">Take your data out</DocLink>.
                </>
              ),
            },
            {
              term: "How to delete it",
              def: (
                <>
                  Deleting a project removes its data, policies, scenarios and results at once.{" "}
                  <DocLink to="exporting-and-deleting#what-stays">Some copies stay</DocLink>, above all the CSV files you sent.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="why-this-page" title="Five promises about every number">
        <P>
          A result is worth something only if you can say where it comes from. That is why SuReSuite makes five promises. For
          each one you see how to check it, and where it is not kept yet.
        </P>
      </Section>

      <Promised
        id="t1"
        title="1. No number without a source"
        says="Every value comes from your data, from a calculation, or is a stated standard value. There is no fourth kind."
        check={
          <>
            On <strong>Policies</strong>, a dot in the cell says which of them it is. See{" "}
            <DocLink to="where-a-number-came-from">Where a number came from</DocLink>.
          </>
        }
        not={
          <>
            An old network score may not say from which data it was calculated. The{" "}
            <DocLink to="data-trust-report#the-one-that-changes-a-run">Data Trust Report</DocLink> counts it as “Unknown”.
          </>
        }
      />
      <Promised
        id="t2"
        title="2. Substitution is always visible"
        says="When something is missing and another value takes its place, you are told."
        check={
          <>
            Open the <strong>Engine mapping report</strong> after a run, in the Simulation Lab under <strong>3 Run</strong>. It
            lists what was replaced or left out.
          </>
        }
        not={
          <>
            In a few places the grid on Policies shows another value than the run uses:{" "}
            <DocLink to="where-a-number-came-from#what-a-mark-misses">Where the screen and the run differ</DocLink>.
          </>
        }
      />
      <Promised
        id="t3"
        title="3. We publish our own blind spots"
        says="Every report says what it cannot know."
        check={
          <>
            <DocLink to="known-limits">Known limits</DocLink> covers the model and the application. The Data Trust Report has a
            list of its own for your project.
          </>
        }
        not="The upload history in the Data Trust Report is often empty, although files were uploaded."
      />
      <Promised
        id="t4"
        title="4. Reproducible or not published"
        says="A figure that leaves the application names the data, the policies, the scenario and the engine behind it."
        check={
          <>
            Download the results of a run and open the last sheet, <Term>reproducibility</Term>. See{" "}
            <DocLink to="reproducibility-record">Reproducibility record</DocLink>.
          </>
        }
        not={
          <>
            Two faults: every record calls itself <DocLink to="reproducibility-record#verdict">“NOT reproducible”</DocLink>, and
            the sheet <Term>run_meta</Term> shows a scenario as it is today, also when you{" "}
            <DocLink to="verifiable-exports#what-goes-wrong">changed it after the run</DocLink>.
          </>
        }
      />
      <Promised
        id="t5"
        title="5. Transparency survives handover"
        says="The descriptions stay true when the people who wrote them have moved on."
        check="Lists of columns, addresses and engine versions in this manual are generated from the software, and every change of the software is compared with them automatically. The last line of such a page says so."
        not="The explanations around these lists are written by people. If a page and your screen disagree, trust the screen."
      />

      <Section id="next" title="Next">
        <RelatedCards slugs={["who-can-see-your-data", "exporting-and-deleting"]} />
      </Section>
    </>
  );
}
