// Getting started — Projects.
//
// What a planner types into the "Create New Project" form, what each answer
// changes later, and which two answers are hard to change once files are in.
// Labels and messages are the ones on the screen (DataManager.tsx,
// ProjectCard.tsx, ProjectWindowLength.tsx).

import {
  DocPageTitle, InShort, Section, P, Callout, DocTable, QA, Steps, DocLink, AppLink,
} from "@/components/docs/prose";

export default function Projects() {
  return (
    <>
      <DocPageTitle slug="projects" />
      <InShort
        items={[
          <>One project is one supply chain around one plant.</>,
          <>Its files, rules, scenarios and results stay together, and no other project reads them.</>,
          <>Decide the plant name and the BOM level before you upload. They are the two that are hard to change.</>,
        ]}
      />

      <Section id="what-a-project-is" title="What belongs to a project">
        <P>
          A project holds the suppliers of one plant, the materials they deliver, the products the
          plant makes and the customers who buy them. It also holds the{" "}
          <DocLink to="how-policies-work">rules</DocLink> you set, the scenarios you try and the
          results you get.
        </P>
        <P>
          Projects do not read each other. Use a second project for practice or for a second plant.
          All of them are in <AppLink to="/project-manager">Project Manager</AppLink>, one card per
          project.
        </P>
      </Section>

      <Section id="the-fields" title="What the form asks">
        <P>
          Choose <strong>New Project</strong> in Project Manager. Only the name and the plant must
          be typed; every other answer is preset.
        </P>
        <DocTable
          caption="The form “Create New Project”. You can change every answer later under More actions › Edit project. For the plant and the BOM level that means uploading files again."
          head={["Field", "What it decides"]}
          rows={[
            ["Project Name", "The title on the card. Renaming it later breaks nothing."],
            ["Plant", "The plant at the centre. Its name is written into every BOM, inbound and outbound row you upload. See “Two answers to settle first”."],
            ["Data", "Curated or uncurated: a note for your colleagues on how far the data has been checked. No calculation reads it."],
            [
              "Supply Chain Model",
              <>
                Make-To-Order starts production when an order arrives. Make-To-Stock produces ahead
                and sells from stock. It counts only for products that do not say it themselves, in
                the column <strong>fulfillment_mode</strong> of the{" "}
                <DocLink to="products">products file</DocLink>.
              </>,
            ],
            [
              "BOM Level",
              <>
                Single: materials go straight into the product. Multiple: materials go into
                sub-assemblies first. It decides which BOM file the upload asks for. Start with
                Single unless you need the levels.
              </>,
            ],
            [
              "Deep Tier Network",
              <>
                Adds the upload tab for the companies behind your suppliers. It feeds the{" "}
                <DocLink to="firm-level-network">Firm-Level</DocLink> page and no simulation.
              </>,
            ],
            [
              "Simulation Start Date",
              <>
                The first day of week 0. The app counts every{" "}
                <DocLink to="glossary#run-week">run week</DocLink> from here.
              </>,
            ],
            ["Simulation End Date, Run length", "How long a run is: 52 to 520 weeks. Change one and the other follows."],
          ]}
        />
      </Section>

      <Section id="settle-first" title="Two answers to settle first">
        <P>
          The plant name and the BOM level belong to your uploaded rows. Change either of them after
          an upload and the old rows stay beside the new ones. A run can then stop with{" "}
          <strong>duplicate (product, material) BoM lines</strong>, or use the wrong BOM.
        </P>
        <Steps
          steps={[
            {
              title: "Delete the old rows first",
              where: "View data",
              body: (
                <>
                  For a new plant name, delete BOM, Inbound and Outbound. For a new BOM level, delete
                  the BOM. <DocLink to="correcting-data#delete-a-dataset">Correcting data</DocLink>{" "}
                  shows how.
                </>
              ),
            },
            {
              title: "Change the project",
              where: "More actions › Edit project",
              body: (
                <>
                  Change the plant or the level and choose <strong>Save</strong>.
                </>
              ),
            },
            {
              title: "Upload the files again",
              where: "Upload",
              body: <>The new rows carry the new plant name.</>,
            },
          ]}
        />
      </Section>

      <Section id="the-card" title="What the project card shows">
        <DocTable
          caption="The parts of a project card."
          head={["On the card", "Meaning"]}
          rows={[
            ["BOM, Inbound, Outbound", "Green when the file is in, red when it is missing. With Deep Tier Network on, Deep Nodes and Deep Edges join them."],
            [
              "Node List",
              <>
                Optional places for the map. Click it to download the list. See{" "}
                <DocLink to="node-list">Node List</DocLink>.
              </>,
            ],
            ["Modeller, Created", "Who created the project, and on which day."],
            ["The switch", "Makes this the active project. Every other page then opens with it."],
            ["View data", "Shows what is stored, one tab per file."],
            [
              "Upload",
              <>
                Opens the upload panel. See <DocLink to="uploading-data">Uploading data</DocLink>.
              </>,
            ],
            ["More actions (…)", "Edit item master, Combine datasets, Edit project, Delete project."],
          ]}
        />
        <P>
          <strong>Combine datasets</strong> builds the network pages from your files again. The app
          does this by itself after each upload, so you need it only if those pages look out of date.
        </P>
      </Section>

      <Section id="completion" title="When a project is complete">
        <P>
          A project counts as complete when BOM, Inbound and Outbound are in, and with Deep Tier
          Network on also the two deep-tier files. In the list of projects at the top right, a
          complete project has a green check.
        </P>
        <P>
          Complete does not mean ready to run. Prices, capacities and rules are checked later, on
          the Policies page. <DocLink to="verify-your-inputs">Verify your inputs</DocLink> explains
          those checks.
        </P>
      </Section>

      <Section id="ownership" title="Who may do what">
        <DocTable
          head={["To do this", "You need to be"]}
          rows={[
            ["Create a project", "An account with the role Modeler or Admin, or an owner or admin of your organization"],
            ["See the project", "Any member of its organization"],
            [
              "Upload files, change values and policies, run, export",
              <>
                Decided by <DocLink to="roles-and-capabilities#project-rights">your role on the project</DocLink>
              </>,
            ],
            ["Upload the Node List or the deep-tier files", "Its creator, or an account with the role Admin"],
            ["Change the project's own settings", "Its creator, or an account with the role Admin that works in its organization"],
            ["Delete the project or its stored data", "Its creator, an account with the role Admin, or an owner or admin of its organization"],
          ]}
        />
        <P>
          A button you may not use is grey or missing.{" "}
          <DocLink to="organizations-and-members">Organizations and members</DocLink> explains the
          roles, and <DocLink to="who-can-see-your-data">Who can see your data</DocLink> says who can
          read a project.
        </P>
      </Section>

      <Section id="demonstration-projects" title="Practice data">
        <P>
          Nothing in the app marks a project as practice. If you load made-up data, say so in the
          project name, for example “Control-unit tutorial”, so that nobody reads its results as
          real.
        </P>
        <Callout tone="tip" title="A second version of the same supply chain">
          <p>
            To try other rules on the same data you do not need a second project: use a scenario in
            the Simulation Lab. For other data, create a new project and upload its files. Super
            admins have a command <strong>Copy…</strong> for projects, but at the moment it stops
            with an error as soon as the project has data.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "There is no New Project button",
              a: (
                <>
                  Your account may not create projects. Ask a{" "}
                  <DocLink to="glossary#super-admin">super admin</DocLink> for the account role Modeler.
                </>
              ),
            },
            {
              q: "“A project with this name already exists”",
              a: <>Names are compared without regard to capital letters. Choose another one.</>,
            },
            {
              q: "“26 weeks is shorter than the engine runs — it runs at least 52 weeks.”",
              a: (
                <>
                  Type 52 or more under <strong>Run length</strong>. For a shorter question, run a
                  year and read only the weeks you need.
                </>
              ),
            },
            {
              q: "The new project is refused because of a limit",
              a: (
                <>
                  Your organization has reached the number of projects in its plan. Delete one you no
                  longer need, or ask a super admin to raise the limit.
                </>
              ),
            },
            {
              q: "You delete a project",
              a: (
                <>
                  The app asks once. Then its data, rules, scenarios and results are gone for good.
                  The CSV files you sent stay in the storage:{" "}
                  <DocLink to="what-happens-to-your-data">What happens to your data</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="next" title="Next">
        <P>
          Fill the project with <DocLink to="uploading-data">Uploading data</DocLink>. If this is
          your first time, <DocLink to="your-first-project">Your first project</DocLink> takes you
          through the whole way with example files.
        </P>
      </Section>
    </>
  );
}
