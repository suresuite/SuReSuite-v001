// Getting started — Uploading data.
//
// How a CSV gets into a project, how the file must look, what each refusal
// means, and what a second upload does. The messages are quoted as the upload
// prints them (supabase/functions/_shared/csvParse.ts, ingestValidate.ts and
// components/ingest/IngestRunReview.tsx); the columns that identify a row are
// read from the data contract (`RowKeyTable`).
//
// Section ids are deep links: `pageDepth.test.tsx` holds four of them, and the
// input pages link to `file-format` and `uploading-twice`.

import {
  DocPageTitle, InShort, Section, P, Callout, Steps, DocTable, QA, Details, DocLink, AppLink, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { RowKeyTable } from "@/components/docs/tableRef";

export default function Guide() { return <>
<DocPageTitle slug="uploading-data" />
<InShort items={[
  <>Each kind of data is one CSV file. You send it, read a review, and accept it with <strong>Promote</strong>.</>,
  <>Until you choose <strong>Promote</strong>, nothing in your project changes.</>,
  <>Sending a file again updates the rows it names. It never deletes the rows it leaves out.</>,
]} />

<Section id="where" title="Upload a file">
  <Steps steps={[
    { title: "Open the upload panel", where: "Project Manager", body: <>In <AppLink to="/project-manager">Project Manager</AppLink> click the card of your project, then <strong>Upload</strong> on that card. The panel opens below it. No card yet? <DocLink to="projects#settle-first">Create the project</DocLink> first.</> },
    { title: "Choose the tab", where: "upload panel", body: <><strong>BOM</strong>, <strong>Inbound</strong>, <strong>Outbound</strong> or <strong>Item Master</strong>. Under Item Master also choose Materials, Products, Suppliers or Customers.</> },
    { title: "Get the template", where: "upload panel", body: <>Choose <strong>Template</strong> at the top right. Keep its first line, delete the example rows and put your own below.</> },
    { title: "Choose your file", where: "upload panel", body: <>The file is checked at once.</>, check: <>“… rows ready for upload”, and for BOM, Inbound and Outbound a preview of the first rows. If a red box appears instead, see <DocLink to="uploading-data#what-is-checked">When the file is refused</DocLink>.</> },
    { title: "Send it", where: "upload panel", body: <>Choose the green <strong>Upload</strong> button. The rows now wait for your decision.</>, check: <>a review marked <strong>staged — nothing has been written yet</strong>.</> },
    { title: "Accept it", where: "review", body: <>Read the review, then choose <strong>Promote … rows</strong>. The panel closes without a message.</>, check: <>the badge of the file in green on the project card. <strong>View data</strong> shows the stored rows.</> },
  ]} />
  <Callout tone="note" title="Closing the panel is not accepting">
    <p>If you close the panel before <strong>Promote</strong>, nothing is stored, and the review cannot be opened again. Upload the file once more.</p>
  </Callout>
  <P>For the four files under <strong>Item Master</strong> the box for the preview stays empty. That is a known fault of the page and says nothing about your file. Go by the number of rows.</P>
</Section>

<Section id="review" title="Read the review">
  <P>The review compares your file with what the project holds now. An example: the project holds S-BOARD with 150 and S-CASE with 300 units a week. Your new suppliers file has these four lines.</P>
  <DocTable
    caption="A corrected suppliers file, and what the review says about each line."
    head={["Line", "In the file", "Counted as", "What Promote does"]}
    rows={[
      ["2", "S-BOARD, 120", "Changed", "Writes 120 instead of 150"],
      ["3", "S-CASE, 300", "Unchanged", "Writes the same values again"],
      ["4", "S-SPARE, 80", "Superseded", "Nothing: a later line has the same code"],
      ["5", "S-SPARE, 90", "New", "Adds the supplier"],
    ]}
  />
  <P>The button reads <strong>Promote 3 rows</strong>. The review does not print the old value of a changed row. To see it, compare with <strong>View data</strong> before you accept. The fifth count, <strong>Held back</strong>, is for rows with an error; it is normally 0, because the panel refuses such a file before you can send it.</P>
  <P>If the count under Changed is higher than you expect, stop and compare. Usually the file is an old version, or a unit was changed by accident.</P>
</Section>

<Section id="dependencies" title="Which files you need">
  <P>Three files make the chain and are required: BOM, Inbound and Outbound. The four lists add prices, stock and capacities. Without them a run still works, but with assumed values.</P>
  <DocTable
    caption="What each file says, and what a run does without it."
    head={["File", "What it says", "Without it"]}
    rows={[
      [<DocLink key="b" to="bom-single-level">BOM</DocLink>, "How much of each material goes into a product", "No run is possible"],
      [<DocLink key="i" to="inbound-logistics">Inbound</DocLink>, "Who delivers each material, at what price, in how many weeks", "No run is possible"],
      [<DocLink key="o" to="outbound-logistics">Outbound</DocLink>, "Who buys each product, and how much", "Demand comes from Demand mean in Products; without that, nothing is sold"],
      [<DocLink key="p" to="products">Products</DocLink>, "Price, weekly capacity, how demand varies", "Price and demand come from Outbound; the capacity is assumed"],
      [<DocLink key="m" to="materials">Materials</DocLink>, "Cost, stock, smallest order", "Cost comes from the inbound price; stock is assumed"],
      [<DocLink key="s" to="suppliers">Suppliers</DocLink>, "How much a supplier can deliver per week", "Unlimited, so a partial capacity cut cannot be tested"],
      [<DocLink key="c" to="customers">Customers</DocLink>, "Who is served first", "No priorities: if something runs short, the order of the codes decides"],
    ]}
  />
  <P>You may send them in any order. The upload does not compare one file with another. If a code is spelled S-BOARD in one file and SBOARD in the other, both files are accepted, and the gap shows up later on the Policies page. So keep codes identical, capital letters included.</P>
  <P>Two more files are optional: the <DocLink to="node-list">Node List</DocLink> puts places on a map, and the <DocLink to="deep-tier-nodes">deep-tier files</DocLink> describe the companies behind your suppliers. Both are stored at once, without a review.</P>
</Section>

<Section id="from-excel" title="From an Excel workbook to CSV files">
  <P>SuReSuite does not read workbooks. A CSV file holds one table, so each kind of data becomes a file of its own.</P>
  <Steps steps={[
    { title: "Sort your data into the files", where: "on paper", body: <><DocLink to="connecting-erp#which-list">Which list goes into which file</DocLink> shows where bills of materials, prices, sales and stock belong.</> },
    { title: "Use the column names of the template", where: "Excel", body: <>One sheet for each file. The first line is the first line of the template, and your rows follow below it. No title above and no total below: a line “Total” would be stored as one more supplier.</> },
    { title: "Format the cells as plain numbers and text", where: "Excel", body: <>Numbers without thousands separator, currency or percent sign. Codes as text, or 000123 becomes 123.</> },
    { title: "Save every sheet as its own file", where: "Excel: Save As", body: <>Choose the type <strong>CSV UTF-8 (Comma delimited)</strong>. It saves only the sheet you are looking at, so repeat this for each one.</> },
  ]} />
  <P>A workbook with suppliers, parts and prices is not enough. Three things are still missing: how many weeks each delivery takes (Inbound requires it), how much of each part goes into a product (BOM), and who buys how much of the product (Outbound).</P>
</Section>

<Section id="file-format" title="How the file must look">
  <DocTable
    caption="The same for every file."
    head={["Part", "Write", "Not"]}
    rows={[
      ["Type", "A text file ending in .csv, one kind of data per file, at most 32 MB", ".xlsx, or an .xlsx renamed to .csv"],
      ["First line", "The column names exactly as in the template, in small letters", "Supplier_ID, “supplier id”"],
      ["Between columns", "A comma", "A semicolon or a tab"],
      ["Decimals", "20.5", "20,5"],
      ["Large numbers", "12000", "12,000 and above all not 12.000"],
      ["Money", "20", "€20"],
      ["Shares", "0.2", "20%"],
      ["Dates", "2026-01-05", "05.01.2026"],
      ["Codes", "000123, the same in every file", "123, after a spreadsheet dropped the zeros"],
      ["ä, é, ß", "Saved as CSV UTF-8", "Saved as plain “CSV”: they arrive as �"],
    ]}
  />
  <P>Spaces around a value are removed. Columns the app does not know are allowed: they are kept with the file and not used. Two columns are refused, because the project already sets them: <strong>project_id</strong> and <strong>plant_name</strong>.</P>
  <Callout tone="warning" title="12.000 is read as 12">
    <p>A point is always a decimal point. If your computer writes twelve thousand as 12.000, the file is accepted without a message and the number is a thousand times too small. Remove thousands separators before you save.</p>
  </Callout>
  <Callout tone="tip" title="Excel writes semicolons and decimal commas?">
    <p>That depends on the region set on your computer. Where a comma is the decimal sign, as in Germany or France, it is normal, also for the type CSV UTF-8. Repair the file in a text editor, for example Notepad: first replace every comma with a point, then every semicolon with a comma, and save. A comma inside a name becomes a point too, which does no harm. Do not save the repaired file in Excel again, or the semicolons are back.</p>
  </Callout>
</Section>

<Section id="what-is-checked" title="When the file is refused">
  <P>A red box lists every problem with its row and column. Row 2 is the first line below the column names. One bad row is enough: the <strong>Upload</strong> button stays away until the file is clean. Correct the file, save it and choose it again.</P>
  <QA items={[
    { q: '“This file is semicolon-separated, not comma-separated.”', a: <>The message recommends <strong>CSV UTF-8 (Comma delimited)</strong>. If your Excel writes semicolons there too, use the tip under <DocLink to="uploading-data#file-format">How the file must look</DocLink>. The message can also say “tab-separated”; then save the sheet as CSV instead of text.</> },
    { q: '“The file has no "lead_time" column, and inbound_logistics requires it.”', a: <>Compare the names after “Columns found” with the template. Capital letters and spaces count: <Term>Lead_time</Term> and <Term>lead time</Term> are other names. If your own title stands there, delete the lines above the column names.</> },
    { q: "“Please upload a CSV file”", a: <>The name of the file does not end in .csv. An Excel workbook must be <DocLink to="uploading-data#from-excel">saved as CSV</DocLink>; renaming it is not enough.</> },
    { q: '“Row 2, column "unit_price": "20,50" is not a number.”', a: <>Write 20.50. Remove thousands separators, currency signs and percent signs.</> },
    { q: '“Row 4, column "supplier_id": required and blank.”', a: <>Fill the cell. If row 4 lies below your last entry, Excel has saved empty rows: delete those rows completely.</> },
    { q: '“Row 2, column "lead_time": 0 must be greater than 0”', a: <>The number is outside its limits. The rest of the message names the limits, and the page of the file explains them.</> },
    { q: '“Row 2, column "lead_time_unit": "fortnight" is not a period this system knows.”', a: <>Use day, week, month, quarter or year. <DocLink to="units-and-time-periods">Units and time periods</DocLink> lists every spelling.</> },
    { q: '“Row 3 has 6 field(s) and the header has 7.”', a: <>A comma is missing or one too many. A name that contains a comma must stand in double quotes.</> },
    { q: '“The file has a "plant_name" column.”', a: <>Delete the column. This happens with files saved from <strong>View data</strong>, which contain it.</> },
  ]} />
  <P>A <strong>warning</strong> stands in a separate box, above the errors: “… warning(s) — these rows will still be uploaded”. It does not stop you, but read it. An inbound price of 0, for example, is accepted with a warning, and a run then counts 1 for each unit.</P>
</Section>

<Section id="uploading-twice" title="Uploading the same file again">
  <DocFigure id="upload-review" />
  <P>To remove a row, delete the stored data first: <DocLink to="correcting-data">Correcting data</DocLink> shows how. The app decides which row is “the same” by these columns.</P>
  <RowKeyTable
    caption="The columns that identify a row. If they match, the row is updated; if not, a new row is added."
    tables={["bom_single_level", "bom_multi_level", "inbound_logistics", "outbound_logistics", "materials", "products", "suppliers", "customers"]}
  />
  <P>Take care with blank cells when you update.</P>
  <DocTable
    caption="What an update does to a value that is already stored."
    head={["In your new file", "The stored value"]}
    rows={[
      ["The column is missing, or blank in every row", "Stays"],
      ["The cell has a value", "Is replaced"],
      ["The cell is blank, but another row has a value in this column", "Is emptied, or set to the column's default"],
    ]}
  />
  <P>So send complete rows. To change a single number, <DocLink to="correcting-data#one-value">edit it in the app</DocLink>.</P>
</Section>

<Section id="what-happens-after" title="After you accept">
  <P>The network pages and the map show the new data straight away. Then do two things:</P>
  <Steps steps={[
    { title: "Check what a run still needs", where: "Policies", body: <>Open <strong>4 Run &amp; validate</strong> and choose <strong>Run checks</strong>. A code that exists in one file only shows up here, for example as “Material "M-UNKNOWN" has no supplier — assign one.” <DocLink to="verify-your-inputs">Verify your inputs</DocLink> explains the list.</> },
    { title: "Run again", where: "Run & validate", body: <>Results you already have are kept, but they belong to the data before the upload. Validate the model again before you compare.</> },
  ]} />
  <Details title="Who may upload and accept">
    <p>You need the project role editor or owner. As viewer or analyst you see no <strong>Upload</strong> button on the card. An account with the role Admin sees the button on every project of its organization, but without a project role the review refuses at the end: “Promoting needs the project role editor or higher”.</p>
    <p>You also need an account that may open <strong>Project Manager</strong>. With the account role User you read “Access restricted” there. Only a super admin can change either of the two: <DocLink to="roles-and-capabilities#project-rights">what to ask for</DocLink>.</p>
  </Details>
</Section>

<Section id="next" title="Next">
  <P>Each file has its own page with an example, starting with <DocLink to="inbound-logistics">Inbound Logistics</DocLink>. When the files are in, set the rules: <DocLink to="how-policies-work">How policies work</DocLink>.</P>
</Section>
</>; }
