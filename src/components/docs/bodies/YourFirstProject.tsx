// Getting started — Your first project.
//
// The one path from an empty account to a result a planner can explain. Every
// label, message and number below was read from the screen while following
// these steps in a fresh project. The numbers are also the ones the example's
// own protocol gives (public/examples/control-unit/verification.json); the
// baseline table leaves the average inventory out on purpose, because the
// validation run measures a slightly different window than the Lab does.
//
// Section ids are deep links: `pageDepth.test.tsx` holds six of them.

import {
  DocPageTitle, InShort, Section, P, Callout, Steps, QA, Details, DocTable, DocLink, AppLink, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ExampleDownloads } from "@/components/docs/ExampleDownloads";

export default function Guide() { return <>
<DocPageTitle slug="your-first-project" />
<InShort items={[
  <>You load seven small files, set three rules, and let the plant run for a year on the computer.</>,
  <>You run it three times: in normal times, with one supplier in trouble, and in the same trouble with more stock.</>,
  <>At the end you can say what the trouble costs, and whether the extra stock is worth its price.</>,
]} />

<Section id="before-you-start" title="Before you start">
  <P>You need an account that may create projects. If you have none, the sign-in page tells you whom to write to, under <strong>No account yet</strong>. If <AppLink to="/project-manager">Project Manager</AppLink> shows no <strong>New Project</strong> button, your account may not create projects: ask a <DocLink to="glossary#super-admin">super admin</DocLink> for the account role Modeler. Your <DocLink to="account-and-password">first sign-in</DocLink> asks for a new password.</P>
  <P>The example is a plant called Assembly. It builds one product, a control unit (<strong>P-CONTROL</strong>), and sells 100 of them a week to one customer. Each unit needs one control board and two housings. All names and numbers are made up.</P>
  <DocTable
    caption="What the plant needs each week, and what each side can deliver."
    head={["Item", "Comes from", "Needed per week", "Possible per week"]}
    rows={[
      ["Control board, M-BOARD", "S-BOARD", "100", "150"],
      ["Housing, M-CASE", "S-CASE", "200", "300"],
      ["Control unit, P-CONTROL", "the plant", "100", "150"],
    ]}
  />
  <ExampleDownloads />
</Section>

<Section id="create" title="Create the project">
  <Steps steps={[
    { title: "Open the form", where: "Project Manager", body: <>Open <AppLink to="/project-manager">Project Manager</AppLink> and choose <strong>New Project</strong>, at the top right.</> },
    { title: "Fill in two boxes", where: "Create New Project", body: <>Type <strong>Control-unit tutorial</strong> as the <strong>Project Name</strong> and <strong>Assembly</strong> as the <strong>Plant</strong>. Leave everything else as it is: Curated data, Make-To-Order, Single Level BOM, and the dates of this year.</> },
    { title: "Create it", where: "Create New Project", body: <>Choose <strong>Create Project</strong>.</>, check: <>a new project card. Its badges <strong>BOM</strong>, <strong>Inbound</strong> and <strong>Outbound</strong> are red: the files are still missing.</> },
    { title: "Make it the active project", where: "project card", body: <>Turn on the switch on the card, left of <strong>View data</strong>. From now on every page opens with this project.</> },
  ]} />
</Section>

<Section id="upload" title="Upload the seven files">
  <P>Do this once per file. The order does not matter; the table is there so that none is forgotten.</P>
  <Steps steps={[
    { title: "Open the upload panel", where: "project card", body: <>Click the card, then <strong>Upload</strong>. The panel opens below the card.</> },
    { title: "Choose the place, then the file", where: "upload panel", body: <>Pick the tab, and for the four lists the option, from the table below. Then choose the file.</>, check: <>a line such as “2 rows ready for upload”. The preview above it stays empty for the first four files. That is a known fault of the page; your file is fine.</> },
    { title: "Send it", where: "upload panel", body: <>Choose the green <strong>Upload</strong> button.</>, check: <>a review headed <strong>staged — nothing has been written yet</strong>, with your rows counted under <strong>New</strong> and 0 under <strong>Held back</strong>.</> },
    { title: "Accept it", where: "review", body: <>Choose <strong>Promote 2 rows</strong>; the number is the number of rows. The panel closes without a message. That is normal: open it again for the next file.</> },
  ]} />
  <DocTable
    caption="Where each file goes."
    head={["File", "Tab", "Option", "Rows"]}
    rows={[
      ["suppliers.csv", "Item Master", "Suppliers", "2"],
      ["materials.csv", "Item Master", "Materials", "2"],
      ["products.csv", "Item Master", "Products", "1"],
      ["customers.csv", "Item Master", "Customers", "1"],
      ["bom_single_level.csv", "BOM", "–", "2"],
      ["inbound_logistics.csv", "Inbound", "–", "2"],
      ["outbound_logistics.csv", "Outbound", "–", "1"],
    ]}
  />
  <Callout tone="tip" title="A file is refused?">
    <p>The panel names the row and the column. <DocLink to="uploading-data#what-is-checked">Uploading data</DocLink> explains each message.</p>
  </Callout>
</Section>

<Section id="inspect" title="Look at the chain">
  <P>Open <AppLink to="/network/product-level">Product-Level</AppLink> in the menu. You see two suppliers, two materials, one product and one customer, joined by five lines. The number on a line is the amount per week: 100 boards and 200 housings go in, 100 control units go out.</P>
  <P>If a line is missing, a code is spelled differently in two files. Compare the codes, correct the file and upload it again.</P>
</Section>

<Section id="policies" title="Set three rules">
  <P>The files say what your chain looks like. The <DocLink to="how-policies-work">policies</DocLink> say how it is run. A new project starts with cautious rules: large orders, a week of extra stock, and customers who wait. With them a failing supplier would never be noticed by the customer, so you change three.</P>
  <Steps steps={[
    { title: "Order less at a time", where: "Policies › 1 Supplier", body: <>Open <AppLink to="/policies">Policies</AppLink>. It starts on the stage <strong>Supplier</strong>, with one row per material. In the column <strong>Replenishment</strong>, κ says for how many weeks an order should last, on top of the delivery time (<DocLink to="glossary#coverage-weeks">coverage weeks</DocLink>). It starts at 8. Change it to <strong>2</strong> in both rows. The next column covers the number: click just right of the κ, select what is there, and type.</>, check: <>s 100 and S 300 for M-BOARD, s 200 and S 600 for M-CASE. When stock and open orders together fall below s, the plant orders up to S.</> },
    { title: "Keep no extra stock", where: "Policies › 1 Supplier", body: <>Change <strong>Safety stock</strong> from 7 to <strong>0</strong> days in both rows. <DocLink to="glossary#safety-stock">Safety stock</DocLink> is what you keep for surprises; you add it back later. Then choose <strong>Save changes</strong>.</>, check: <>the message “Saved 2 line(s)”. It also offers <strong>Save version</strong>. You do not need that now, because a run saves a version by itself.</> },
    { title: "Customers do not wait", where: "Policies › 3 Customer", body: <>Open the stage <strong>Customer</strong>, turn <strong>Backorder</strong> off and choose <strong>Save changes</strong>. What cannot be delivered in its week is now a <DocLink to="glossary#lost-sales">lost sale</DocLink>.</>, check: <>the message “Saved 1 line(s)”.</> },
  ]} />
  <P>The stage <strong>Focal plant</strong> needs no change. It already shows the price of 60 and the capacity of 150 from your file. The red line <Term>1 line use estimated values</Term> <DocLink to="plant-stage#what-goes-wrong">can be ignored</DocLink>.</P>
</Section>

<Section id="baseline" title="Run it in normal times">
  <P>This first run is the <DocLink to="glossary#baseline">baseline</DocLink>: nothing goes wrong. You compare everything else with it, so check it first and then save it as a model. Open the stage <strong>Run &amp; validate</strong>. It has four steps of its own.</P>
  <Steps steps={[
    { title: "Verification", where: "Run & validate › 1", body: <>Choose <strong>Run checks</strong>. One warning appears: P-CONTROL has no variation of demand. That is right here, because this customer buys exactly 100 every week. Choose <strong>Continue</strong>.</>, check: <>“Verification complete — 1 finding(s).”</> },
    { title: "Run simulation", where: "Run & validate › 2", body: <>Choose <strong>Multiple runs</strong>. Under <strong>Seeds</strong> leave <strong>auto</strong> and type <strong>3</strong>. Under <strong>Simulation time (weeks)</strong> type <strong>65</strong>. Choose <strong>Run replications</strong>, wait a few seconds, then <strong>Continue</strong>. A <DocLink to="glossary#replication">replication</DocLink> is one repeat of the same run.</>, check: <>“succeeded” with fill rate 100.0% and revenue €312,000. That is 52 weeks × 100 units × 60.</> },
    { title: "Warm-up detection", where: "Run & validate › 3", body: <>Choose <strong>Auto-detect</strong>, then type <strong>8</strong> under <strong>Warm-up (weeks)</strong> and choose <strong>Continue</strong>. The first weeks depend on the stock you start with, so they are left out of the results. This is the <DocLink to="glossary#warm-up">warm-up</DocLink>.</> },
    { title: "Validation", where: "Run & validate › 4", body: <>Nothing can be compared with real figures here, so say in the box <strong>Face validation</strong> why the result makes sense: “Every capacity is above the demand, so every order should arrive on time.” Type a <strong>Model name</strong> and choose <strong>Save Validated Model</strong>.</>, check: <>“Validated Model saved — open it in the Simulation Lab.”</> },
  ]} />
  <P>The <DocLink to="glossary#validated-model">Validated Model</DocLink> now holds this data, these rules and these run settings together. Later runs start from it.</P>
</Section>

<Section id="disrupt" title="Cut the board supplier">
  <P>Now S-BOARD can deliver only a fifth of its capacity for four weeks: 30 boards a week instead of 150. The plant needs 100.</P>
  <Steps steps={[
    { title: "Start a scenario", where: "Simulation Lab", body: <>Open <AppLink to="/simulation-lab">Simulation Lab</AppLink> and choose <strong>New scenario from it</strong>. Type <strong>Board disruption</strong> as the name and choose <strong>Create</strong>. Then click <strong>Board disruption</strong> in the list on the left. Until you do, the page still shows the baseline and is greyed out.</> },
    { title: "Add the event", where: "2 Recovery playbook", body: <>Choose <strong>Add disruption event</strong>. Set <strong>Disrupted node</strong> to <strong>S-BOARD</strong>, <strong>Effect</strong> to <strong>Capacity reduction</strong>, the start to run week <strong>16</strong>, the duration to <strong>4</strong> weeks and <strong>Capacity lost</strong> to <strong>80</strong>%.</>, check: <>“Capacity reduction 80% · Supplier S-BOARD · weeks 16–19”.</> },
    { title: "Run it", where: "3 Run", body: <>The page asks you to accept the warning you already know: tick <strong>Use engine defaults (1 warning)</strong>. Then choose <strong>Run</strong>.</>, check: <>after a few seconds, <strong>done</strong> under <strong>4 Results</strong>.</> },
  ]} />
</Section>

<Section id="reading-the-first-result" title="Read what happened">
  <P>Open <strong>4 Results</strong>. The <DocLink to="glossary#fill-rate">fill rate</DocLink>, the share of the demand that was delivered on time, is 95.96%. The plant could not deliver 210 control units. At a price of 60, that is 12,600 of lost sales.</P>
  <DocFigure id="first-comparison" />
  <P>The customer notices nothing for two weeks, because the boards in stock and on the way still cover the demand. Then only the 30 boards of each week are left, and 70 units are missing in weeks 18, 19 and 20. Full deliveries return in week 21, five weeks after the trouble began. The results call these two spans <DocLink to="glossary#time-to-survive">time to survive</DocLink> (2.0 weeks) and <DocLink to="glossary#time-to-recover">time to recover</DocLink> (5.0 weeks).</P>
  <P>This is the point to remember: when a supplier fails, you have as much time as your stock gives you.</P>
</Section>

<Section id="buffer" title="Test a remedy: four weeks of extra stock">
  <Steps steps={[
    { title: "Change the rule", where: "Policies › 1 Supplier", body: <>Set <strong>Safety stock</strong> to <strong>28</strong> days in both rows and choose <strong>Save changes</strong>.</> },
    { title: "Copy the scenario", where: "Simulation Lab", body: <>In the list on the left choose the copy button <strong>⧉</strong> of Board disruption. Click the new entry <strong>Board disruption (copy)</strong>.</> },
    { title: "Leave the old model", where: "Simulation Lab", body: <>Tick <strong>Exploratory run (unvalidated)</strong>. Without this tick the Lab uses the saved model, with the old rule, and you get 95.96% again.</> },
    { title: "Run it", where: "3 Run", body: <>Tick <strong>Use engine defaults (1 warning)</strong> and choose <strong>Save version &amp; run</strong>.</>, check: <>a fill rate of 100% under <strong>4 Results</strong>.</> },
    { title: "Compare", where: "5 Compare", body: <>Set <strong>Baseline</strong> to <strong>Board disruption</strong>. Both runs now have the same trouble, and only the stock differs. If the copy is missing in the table, tick <strong>include other models (labelled)</strong>.</>, check: <>lost sales down by €12,600 and the average material inventory up by €11,515.</> },
  ]} />
</Section>

<Section id="local-results" title="What you should have, and what it tells you">
  <DocTable
    caption="The three runs. Each covers 52 weeks after a warm-up of 8 weeks."
    head={["Run", "Fill rate", "Lost sales", "Cost of resilience"]}
    rows={[
      ["Policy validation (auto), the baseline", "100%", "0", "0"],
      ["Board disruption", "95.96%", "12,600", "12,600"],
      ["Board disruption with 28 days of safety stock", "100%", "0", "2,400"],
    ]}
  />
  <P>The <DocLink to="glossary#cost-of-resilience">cost of resilience</DocLink> adds up the sales you lose and what you pay to avoid losing them. The extra stock costs 2,400 a year: 400 boards at 20 and 800 housings at 5 are worth 12,000, and holding stock costs 20% of its value a year.</P>
  <P>So the buffer avoids a loss of 12,600 for 2,400 a year. It pays if you expect such a failure at least once in about five years. That is a decision a planner can explain.</P>
  <Callout tone="tip" title="How many days of extra stock are enough?">
    <p>Only the boards were short, so set the safety stock of M-CASE back to 0. With 28 days on M-BOARD no sales are lost, and the cost falls to 1,600. With 21 days it is 1,200. With 14 days you lose sales of 1,800. The limit lies between 14 and 17 days, and there the timing of a single order decides. So do not plan to the day: 21 days leave a margin.</p>
  </Callout>
  <Details title="Your numbers are different?">
    <p>One of the three rules still has its starting value. In the disruption run you then see:</p>
    <ul className="list-disc space-y-1 pl-5">
      <li>100% and a cost of 600: none of the three rules was changed.</li>
      <li>99.42% and lost sales of 1,800: κ is still 8.</li>
      <li>96.54% and lost sales of 10,800: the safety stock is still 7 days.</li>
      <li>89.62% and no lost sales: <strong>Backorder</strong> is still on. Customers wait, and late deliveries count against the fill rate.</li>
    </ul>
    <p>The average inventory of the baseline (453 units, €4,529) comes from the validation run, which measures from another week. With the same 8 weeks of warm-up it is 450 units and €4,500.</p>
  </Details>
</Section>

<Section id="when-it-stops" title="If something stops you">
  <QA items={[
    { q: "“Queued on the simulation server…” and nothing happens", a: <>The first run after a quiet time waits until the server has started. If nothing has changed after a minute, load the page again: the run may be finished, and only the screen is behind. Open <strong>Run & validate</strong>, choose <strong>Run checks</strong> once more and then <strong>Continue</strong>. Step 2 then shows the result.</> },
    { q: "Continue stays grey in Warm-up detection", a: <>Choose <strong>Auto-detect</strong> first, then type the weeks. The button needs both, and a number above 0.</> },
    { q: "“Acknowledge 1 warning to run.”", a: <>Tick <strong>Use engine defaults (1 warning)</strong>, left of the message. <strong>Run</strong> then becomes active.</> },
    { q: "“provenance unknown” in the stage Run", a: <>You can ignore the mark here. It is about lists that the application calculates for the network pages, and no run reads them. <DocLink to="data-trust-report#the-one-that-changes-a-run">Data Trust Report</DocLink> explains the words.</> },
    { q: "Everything in the Simulation Lab is greyed out", a: <>The baseline is selected, and it is read-only. Click your own scenario in the list on the left.</> },
    { q: "Compare says “not like-for-like”", a: <>Two things differ between the runs, here the event and the stock, so you cannot say which one made the difference. Choose a <strong>Baseline</strong> that differs in one thing only.</> },
    { q: "Your own project loses sales in a normal year", a: <>That is a sign of a wrong number more often than of a weak chain. <DocLink to="reading-your-results#lost-without-disruption">Sales are lost, although nothing was disrupted</DocLink> takes you to the cause in three steps.</> },
    { q: "Every ± is 0", a: <>The demand in this example never changes, so all three repeats are the same. With your own data the repeats differ, and three are usually too few. <DocLink to="seeds-replications-confidence">Seeds, replications and confidence ranges</DocLink> tells you how many you need.</> },
  ]} />
</Section>

<Section id="next" title="Next">
  <P>Read the result in more depth in <DocLink to="reading-your-results">Reading your results</DocLink>. To start with your own supply chain, go to <DocLink to="uploading-data">Uploading data</DocLink>.</P>
</Section>
</>; }
