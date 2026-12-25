// Getting started — Correcting data.
//
// What to do when a stored value is wrong: one number, a whole file, rows that
// should not be there, and a wrong code that stays in the item lists. Labels
// and messages are the ones on the screen (ItemMasterEditor.tsx,
// ProjectDataViewer.tsx, lib/projects/datasetDeletion.ts).
//
// The section ids `one-value` and `leftover-codes` are deep links from the
// input pages.

import {
  DocPageTitle, InShort, Section, P, Callout, DocTable, QA, Steps, DocLink, AppLink,
} from "@/components/docs/prose";

export default function CorrectingData() {
  return (
    <>
      <DocPageTitle slug="correcting-data" />
      <InShort
        items={[
          <>A wrong number of a material, product or supplier: edit it in the app.</>,
          <>Wrong values in a file: correct the file and upload it again.</>,
          <>Rows that should not be there: delete that data set, then upload the corrected file.</>,
        ]}
      />

      <Section id="which-way" title="Find the right way">
        <DocTable
          caption="Five cases and what to do."
          head={["What is wrong", "What to do"]}
          rows={[
            ["One number of a material, product or supplier", <DocLink key="1" to="correcting-data#one-value">Change one value</DocLink>],
            ["Several values, or anything in BOM, Inbound, Outbound or Customers", <DocLink key="2" to="correcting-data#upload-again">Upload a corrected file</DocLink>],
            ["A row too many or a misspelled code in BOM, Inbound or Outbound", <DocLink key="3" to="correcting-data#delete-a-dataset">Delete a data set and start it again</DocLink>],
            [
              "A misspelled code in Materials, Products, Suppliers or Customers",
              <>
                Upload the corrected file. The wrong code stays in the list:{" "}
                <DocLink to="correcting-data#leftover-codes">make it harmless</DocLink>
              </>,
            ],
            [
              "Nothing is wrong; you want to see what another value would do",
              <>
                Leave the data alone. Type the value on the Policies page, where it can be taken
                back: <DocLink to="how-policies-work">How policies work</DocLink>.
              </>,
            ],
          ]}
        />
        <Callout tone="note" title="A validated model keeps its old data">
          <p>
            A <DocLink to="glossary#validated-model">Validated Model</DocLink> runs on the data it
            was validated with. After a correction, validate the model again. Results you already
            have stay as they are.
          </p>
        </Callout>
      </Section>

      <Section id="one-value" title="Change one value">
        <P>Example: the board supplier can deliver only 120 units a week, not 150.</P>
        <Steps
          steps={[
            {
              title: "Open the editor",
              where: "Project Manager",
              body: (
                <>
                  In <AppLink to="/project-manager">Project Manager</AppLink>, choose{" "}
                  <strong>More actions</strong> (…) on the project card, then{" "}
                  <strong>Edit item master</strong>. It opens below the card.
                </>
              ),
            },
            {
              title: "Change the number",
              where: "Item master",
              body: (
                <>
                  Choose <strong>Suppliers</strong>. In the row S-BOARD, type 120 under{" "}
                  <strong>Capacity</strong>.
                </>
              ),
            },
            {
              title: "Save",
              where: "Item master",
              body: (
                <>
                  Choose <strong>Save changes (1)</strong>. The number in brackets counts the rows
                  you changed.
                </>
              ),
              check: <>the message “Saved 1 suppliers row.”</>,
            },
          ]}
        />
        <P>
          The editor covers materials, products and suppliers, but not every column: production lead
          times and finished-goods levels are missing. Empty a cell to remove a stored value; the
          run then uses its assumed value.
        </P>
        <Callout tone="warning" title="The editor accepts almost any number">
          <p>
            It only refuses numbers below 0. Holding cost is a share, so type 20% as 0.2. If you
            type 20, it is stored, and a run then counts with 50%, the highest share it allows.
          </p>
        </Callout>
      </Section>

      <Section id="upload-again" title="Upload a corrected file">
        <P>
          Correct your file and upload it like the first time. Rows with the same codes are updated.
          Send complete rows, because a blank cell can empty a stored value:{" "}
          <DocLink to="uploading-data#uploading-twice">Uploading the same file again</DocLink>.
        </P>
        <P>
          You no longer have the file? Choose <strong>View data</strong> on the project card, then
          the tab, then the download button (<strong>Download CSV</strong>). Delete the last column,{" "}
          <strong>plant_name</strong>, before you upload the file again. Volumes come back per week
          and lead times in weeks, whatever unit you typed first.
        </P>
      </Section>

      <Section id="delete-a-dataset" title="Delete a data set and start it again">
        <P>
          An upload never removes a row. If a row must go, delete the whole data set and upload the
          corrected file. Have that file ready first.
        </P>
        <Steps
          steps={[
            {
              title: "Open the stored data",
              where: "Project Manager",
              body: (
                <>
                  Choose <strong>View data</strong> on the project card, then the tab:{" "}
                  <strong>BOM</strong>, <strong>Inbound</strong> or <strong>Outbound</strong>.
                </>
              ),
            },
            {
              title: "Delete it",
              where: "View data",
              body: (
                <>
                  Choose the red bin and confirm. The question names the rows, for example “This
                  permanently deletes 2 BOM rows.”
                </>
              ),
              check: <>the tab gone and the badge on the card in red.</>,
            },
            {
              title: "Upload the corrected file",
              where: "Upload",
              body: <>Send it and choose <strong>Promote</strong>.</>,
              check: <>the badge in green again.</>,
            },
          ]}
        />
        <P>
          After the first deletion the next tab opens by itself, with its own red bin. Look at the
          tab name before you choose it again.
        </P>
        <P>
          Only the person who created the project, an account with the role Admin, or an owner or admin
          of its organization can delete stored data.
        </P>
      </Section>

      <Section id="leftover-codes" title="A wrong code that will not go away">
        <P>
          Example: one file named the material M-UNKNOWN. You have corrected the file, but the
          checks still say <strong>Material "M-UNKNOWN" has no supplier — assign one.</strong>
        </P>
        <P>
          The app keeps its own list of materials, products and suppliers and adds every code it
          finds in your files. No screen can delete an entry from these lists. If you have only just
          started, the quickest way out is a new project with the corrected files. Otherwise correct
          BOM, Inbound and Outbound <DocLink to="correcting-data#delete-a-dataset">as above</DocLink>, and
          then make the entry harmless.
        </P>
        <Steps
          steps={[
            {
              title: "A leftover material",
              where: "Policies › 1 Supplier",
              body: (
                <>
                  Find the row marked <strong>not in BOM</strong>. Under{" "}
                  <strong>assign supplier</strong> choose any supplier. No product needs the
                  material, so no run orders it. This adds a row to your inbound data: if you
                  delete Inbound one day, assign the supplier again.
                </>
              ),
              check: <>the message “Assigned S-CASE to M-UNKNOWN”.</>,
            },
            {
              title: "A leftover product",
              where: "Project Manager",
              body: (
                <>
                  The check says <strong>"P-OLD" has no products.bom</strong>. Upload a BOM file
                  with one row for it, for example P-OLD, M-BOARD, 1. Then open{" "}
                  <strong>Edit item master</strong>, set its <strong>Capacity</strong> to 1 and empty
                  its <strong>Demand mean</strong>. With a mean, the run counts orders for it that do not
                  exist. With a blank capacity, it shows the plant as far less busy than it is.
                </>
              ),
            },
            {
              title: "A leftover supplier",
              where: "Project Manager › Edit item master › Suppliers",
              body: (
                <>
                  It does no harm, because no inbound row names it. But look at the right supplier. If
                  the wrong code stood in your suppliers file, the right one has no{" "}
                  <strong>Capacity</strong> now, and a run takes that as unlimited. The checks do not say
                  that a code is misspelled, only that a capacity is empty. Type it in the row of the right
                  code.
                </>
              ),
              check: (
                <>
                  the right code under “suppliers with a finite weekly capacity” the next time you run the
                  checks.
                </>
              ),
            },
            {
              title: "Check again",
              where: "Run & validate",
              body: (
                <>
                  Choose <strong>Run checks</strong>. The code may still appear in warnings, but it
                  no longer blocks the run.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="deep-tier" title="Replace the deep-tier network">
        <P>
          Delete <strong>Deep Nodes</strong> and <strong>Deep Edges</strong> under{" "}
          <strong>View data</strong>, both of them. Then upload both files again. If you delete only
          the nodes, every connection is stored twice.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "You confirm the deletion and nothing happens",
              a: (
                <>
                  You may edit the project but not delete its data, and the app does not say so. Ask
                  the person named beside <strong>Modeller</strong> on the card.
                </>
              ),
            },
            {
              q: "The bin is grey: “Nothing to delete”",
              a: <>There is no uploaded data on this tab.</>,
            },
            {
              q: "A run still uses the old value",
              a: (
                <>
                  Either the run belongs to a model validated before the correction, or the same
                  value was typed on the Policies page, which comes first. See{" "}
                  <DocLink to="how-policies-work#precedence">which value counts</DocLink>.
                </>
              ),
            },
            {
              q: "“Numeric fields must be non-negative numbers.”",
              a: <>One cell holds a number below 0 or a word. Correct it and save again.</>,
            },
          ]}
        />
      </Section>

      <Section id="next" title="Next">
        <P>
          Check what a run still needs with <DocLink to="verify-your-inputs">Verify your inputs</DocLink>.
          For the rules of a normal upload, see <DocLink to="uploading-data">Uploading data</DocLink>.
        </P>
      </Section>
    </>
  );
}
