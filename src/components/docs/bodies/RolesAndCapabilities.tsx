// Section 13 — Roles and capabilities: which of a person's roles decides, and what it allows.
//
// The project roles come from the generated defaults (`PROJECT_ROLE_DEFAULTS`). The rows of
// the account roles, and the rule that joins the two, were read from the database with
// `get_my_project_rights` for every combination (`project_right_decide`, §4 D276/D279), and
// tried on the screens with the roles Viewer and Analyst. What an account role opens is
// `roleGloss.ts`, the text the role picker under Super Admin › Users shows too.

import {
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  DocTable,
  P,
  QA,
  RelatedCards,
  Section,
  Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ACCOUNT_ROLES, ACCOUNT_ROLE_GLOSS, ACCOUNT_ROLE_LABELS } from "@/lib/auth/roleGloss";
import { PROJECT_ROLE_DEFAULTS, type ProjectRole } from "@/lib/capabilities.generated";

/** The four rights in the order of the screens, with the short column headings of the tables. */
const RIGHTS = ["simulation_lab", "data_edit_inputs", "data_edit_policies", "export"] as const;
const HEAD = ["Role", "Run", "Inputs", "Policies", "Export"];

const yes = (ok: boolean) => (ok ? "Yes" : "–");
const projectRow = (label: string, role: ProjectRole) => [
  label,
  ...RIGHTS.map((r) => yes(PROJECT_ROLE_DEFAULTS.some((d) => d.projectRole === role && d.capabilityKey === r && d.allowed))),
];

export default function RolesAndCapabilities() {
  return (
    <>
      <DocPageTitle slug="roles-and-capabilities" />

      <Section id="layers" title="Which role decides">
        <P>You can have three roles at the same time. Each answers another question.</P>
        <Defs
          items={[
            {
              term: "The role of your account",
              def: "User, Modeler, Admin or Super admin. It decides which pages you can open, and what you may do in projects where you have no role.",
            },
            {
              term: "Your role in the organization",
              def: (
                <>
                  Member, Admin or Owner. All three see every project of the organization. An Admin or Owner may also create and
                  delete projects. See <DocLink to="organizations-and-members">Organizations and members</DocLink>.
                </>
              ),
            },
            {
              term: "Your role on a project",
              def: "Viewer, Analyst, Editor or Owner. It decides what you may do in this one project.",
            },
          ]}
        />
        <P>
          For everything you do inside a project, the application looks in this order and stops at the first answer:
        </P>
        <DocFigure id="capability-layers" />
        <Callout tone="warning" title="A role can also take something away">
          <p>
            An account with the role User may export from every project of its organization. Give this person the role Viewer on
            a project, and they can no longer export from it.
          </p>
        </Callout>
      </Section>

      <Section id="project-rights" title="The four rights in a project">
        <Defs
          items={[
            { term: "Run Simulations", def: "Run the scenarios of a Validated Model in the Simulation Lab." },
            { term: "Edit Input Data", def: "Upload and promote files, and change the values of items." },
            {
              term: "Edit Policies",
              def: "Save changes on the Policies page. Together with Run Simulations: validate a model and start exploratory runs.",
            },
            { term: "Export", def: "Download data, policies and results as CSV or Excel files." },
          ]}
        />
        <DocTable
          caption="With a role on the project"
          head={HEAD}
          rows={[
            projectRow("Viewer", "viewer"),
            projectRow("Analyst", "analyst"),
            projectRow("Editor", "editor"),
            projectRow("Owner", "owner"),
          ]}
        />
        <DocTable
          caption="Without a role on the project, by account role"
          head={HEAD}
          rows={[
            ["User", yes(false), yes(false), yes(false), yes(true)],
            ["Modeler", yes(true), yes(false), yes(true), yes(true)],
            ["Admin", yes(true), yes(true), yes(true), yes(true)],
          ]}
        />
        <P>
          Two cases are different when it comes to uploading files:
        </P>
        <Bullets
          items={[
            <>
              <strong>An Editor or Owner whose account has the role User</strong> may upload, but cannot open the page{" "}
              <strong>Project Manager</strong>, where the upload is. A super admin opens it for them: <strong>Users</strong> ›
              their name › <strong>Pages</strong> › <strong>Project Manager</strong> › <strong>Allow</strong>. The account role
              Modeler opens it too, but it also allows changes in every other project of the organization.
            </>,
            <>
              <strong>An Admin without a role on the project</strong> can upload a file, but the last step,{" "}
              <strong>Promote</strong>, is refused. For that they need the role Editor or Owner.
            </>,
          ]}
        />
        <P>
          The settings of a project (name, plant, dates) are a right of their own. Only the person the project belongs to and Admin accounts may change them. That person is the one who created it, unless it was handed to somebody else. These people, and the admins and owners of the organization, may also delete the project.
        </P>
      </Section>

      <Section id="account-roles" title="What the account role opens">
        <Defs
          items={[...ACCOUNT_ROLES].reverse().map((role) => ({
            term: ACCOUNT_ROLE_LABELS[role],
            def: ACCOUNT_ROLE_GLOSS[role],
          }))}
        />
        <P>
          The administration area is the entry <strong>Super Admin</strong> in the menu.{" "}
          <DocLink to="admin-screens">Admin screens</DocLink> describes it.
        </P>
      </Section>

      <Section id="find-rights" title="See your own rights">
        <P>
          Click your initials at the bottom left and choose <strong>My Profile</strong>.
        </P>
        <Defs
          items={[
            {
              term: "My Organization",
              def: "For one project, look here. Open the project in the list: every person is shown with their role and a mark for each right.",
            },
            {
              term: "My Access",
              def: "Shows what your account allows: pages, features, AI models and your AI budget.",
            },
          ]}
        />
        <P>
          On <strong>My Access</strong> you read that you hold a project right “only when both allow it”. That sentence is wrong:
          if you have a role on the project, this role alone decides.
        </P>
        <P>
          Only a super admin can change your rights. Tell them the project and the task, for example: “I want to run scenarios in
          Control-unit tutorial.” That is the role Analyst.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What the messages mean">
        <QA
          items={[
            {
              q: "“View only — Your role on this project (Analyst) does not include Edit Policies.”",
              a: "You see the policies but cannot save. You need the role Editor on this project.",
            },
            {
              q: "“Your role on this project (Viewer) does not include Run Simulations.”",
              a: "You need the role Analyst or Editor.",
            },
            {
              q: "“You hold no role on this project, and your account role (User) does not include Run Simulations.”",
              a: "Here your account role decided. A role on this project solves it.",
            },
            {
              q: "“Export has been switched off for your account by an administrator.”",
              a: "A super admin has set an exception for you. It counts in every project.",
            },
            {
              q: "“Your access allows Edit Input Data, but uploads to this project are accepted only from its owner, an Editor or Owner on it, or an app admin.”",
              a: "A Modeler can upload only to projects where they are Editor or Owner.",
            },
            {
              q: "“Promoting needs the project role editor or higher on this project.”",
              a: "The upload is stored, but not yet part of the project. An Editor or Owner of the project can promote it.",
            },
            {
              q: "“There is no Validated Model to run.”",
              a: (
                <>
                  An Analyst can only run a model that somebody else has validated. Ask an Editor to do{" "}
                  <DocLink to="model-validation">Model validation</DocLink> first.
                </>
              ),
            },
            {
              q: "“You don't have permission to view this page.”",
              a: "Your account role does not open this page. For a User that is Project Manager.",
            },
          ]}
        />
      </Section>

      <Section id="enforcement" title="What the roles do not protect">
        <P>
          The roles prevent mistakes. They do not stop a person who knows the technology and wants to get around them. The server
          checks your role again when you promote an upload, save policies, change the settings of a project or delete it. It does
          not check it everywhere: not when a run is started, and not when a scenario is changed.
        </P>
        <P>
          You can see one gap on the screen. A Viewer cannot start a run, but can create, change and delete scenarios.{" "}
          <DocLink to="who-can-see-your-data">Who can see your data</DocLink> tells you what else is open.
        </P>
      </Section>

      <Section id="next" title="Next">
        <RelatedCards slugs={["project-access", "who-can-see-your-data"]} />
      </Section>

      <Details title="For technical readers">
        <P>
          The rights are stored as <Term>simulation_lab</Term>, <Term>data_edit_inputs</Term>, <Term>data_edit_policies</Term>{" "}
          and <Term>export</Term>. The database function <Term>project_right_decide</Term> gives the answer, together with the
          layer that decided. A super admin can see the same rule and its result for each pair of roles under{" "}
          <strong>Super Admin</strong> › <strong>Role Defaults</strong>.
        </P>
      </Details>
    </>
  );
}
