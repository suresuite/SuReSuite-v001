// Section 13 — Project access: give a colleague a role on a project, and take it away.
//
// Walked through on the running screens: account created (Super Admin › Users › Add user),
// role given (Super Admin › Projects › Members & access), first sign-in, then every page as
// that colleague with the roles Analyst and Viewer. Only a super admin can do this:
// `admin_set_project_member` asserts it, and no screen calls the delegation functions.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
} from "@/components/docs/prose";

export default function ProjectAccess() {
  return (
    <>
      <DocPageTitle slug="project-access" />

      <Section id="roles" title="Before you start">
        <P>
          Only a super admin can add people and give roles. Everybody else asks one. Say who, which project and which task, for
          example: “Please let Nina run scenarios in Control-unit tutorial.”
        </P>
        <Defs
          items={[
            { term: "Only look at it", def: "No role is needed. Being in the organization is enough, and it allows downloads too. The role Viewer shows the same and stops downloads." },
            { term: "Run scenarios of a model that is ready", def: "Analyst" },
            { term: "Upload data, change policies, validate a model", def: "Editor" },
            { term: "The same, listed as an owner", def: "Owner. It allows no more than Editor." },
          ]}
        />
        <P>
          <DocLink to="roles-and-capabilities#project-rights">Roles and capabilities</DocLink> lists what each role may do.
        </P>
      </Section>

      <Section id="members" title="Give a colleague access">
        <P>These steps are for a super admin.</P>
        <Steps
          steps={[
            {
              title: "Create the account",
              where: "Super Admin › Users › Add user",
              body: (
                <>
                  <P>
                    Fill in <strong>Full name</strong>, <strong>Email</strong> and a <strong>Temporary password</strong> of at
                    least 8 characters. Under <strong>Organization</strong>, choose the organization of the project; the field
                    starts at “None”. Leave <strong>Role</strong> at user, unless this person will create projects. Then choose{" "}
                    <strong>Create user</strong>.
                  </P>
                  <P>
                    The application sends no e-mail. Tell your colleague the address of the site and the temporary password
                    yourself.
                  </P>
                  <P>
                    Your colleague already has an account? Then open <strong>Organizations</strong> in their row instead, and
                    add the organization of the project if it is not in the list.
                  </P>
                </>
              ),
              check: (
                <>
                  the message <strong>User nina@example.test created</strong>, with your colleague&apos;s address, and a new row
                  in the list.
                </>
              ),
            },
            {
              title: "Give the role",
              where: "Super Admin › Projects › Members & access",
              body: (
                <P>
                  Skip this step if your colleague should only look. Otherwise click the icon with the people in the row of the
                  project. Under <strong>ADD A MEMBER</strong>, choose the person and the role. The date is the last day of the
                  role; leave it empty if there is none. Then choose <strong>Add</strong>.
                </P>
              ),
              check: (
                <>
                  the message <strong>Added as analyst</strong>. The person is now in the group{" "}
                  <strong>With a project role</strong>, with a mark for each right.
                </>
              ),
            },
            {
              title: "Your colleague signs in",
              where: "Sign in",
              body: (
                <P>
                  The first sign-in opens <strong>Change Password</strong>, and nothing else works before a new password is set.{" "}
                  <DocLink to="account-and-password">Account &amp; password</DocLink> describes this step.
                </P>
              ),
              check: (
                <>
                  the project in the list of projects, at the top right of <AppLink to="/policies">Policies</AppLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="check" title="What your colleague sees">
        <P>An example: an account with the role User, and the role Analyst on the project.</P>
        <Bullets
          items={[
            <>All pages are in the menu, except Project Manager.</>,
            <>
              Policies shows every value, with the line <strong>View only — Your role on this project (Analyst) does not include
              Edit Policies.</strong>
            </>,
            <>In the Simulation Lab they can create scenarios and run them with the Validated Model.</>,
            <>Downloads are refused: this role does not include Export.</>,
            <>They also see all other projects of the organization, and there they may only look and download.</>,
          ]}
        />
        <P>
          Every member can check this for each project under <strong>My Profile</strong> › <strong>My Organization</strong>.
        </P>
      </Section>

      <Section id="why-separate" title="Hide a project from a colleague">
        <P>
          That is not possible inside one organization. A role decides what somebody may do, not what they see: all members see
          all projects. If a project must stay hidden, a super admin puts it into another organization, to which only the right
          people belong. See <DocLink to="organizations-and-members">Organizations and members</DocLink>.
        </P>
      </Section>

      <Section id="delegation" title="Give a role for a limited time">
        <P>
          Set the date when you add the person, or later under <strong>UNTIL</strong> in their row. The role works to the end of
          that day. After it, the person is treated like somebody without a role on the project: they still see it, and the role
          of their account decides what they may do.
        </P>
        <P>An Editor or Owner of a project cannot pass their role on to somebody else.</P>
      </Section>

      <Section id="remove" title="Take access away">
        <Defs
          items={[
            {
              term: "Stop only the work in one project",
              def: "In Members & access, choose Viewer. The person can still look, but not run, change or download. If you choose Remove instead, the role of their account decides again, and that can be more than before.",
            },
            {
              term: "Hide all projects of the organization",
              def: "Remove the person from it: Super Admin › Users, the icon Organizations in their row.",
            },
            {
              term: "Stop the person completely",
              def: "Suspend the account in Users. An open page signs out as soon as they return to it, or within five minutes. Enable gives everything back.",
            },
            {
              term: "Delete the account",
              def: "Delete permanently… in Users. It cannot be undone, and it is refused while the person owns projects. What they uploaded stays.",
            },
          ]}
        />
        <Callout tone="note" title="Files on their computer stay">
          <p>What a person has downloaded is outside the application. No setting takes it back.</p>
        </Callout>
      </Section>

      <Section id="errors" title="What goes wrong">
        <QA
          items={[
            {
              q: "Your colleague does not see the project.",
              a: "They do not belong to its organization, or they are working in another one at the moment. In Members & access, their row says “not in …” or “working in another organization”. Add them to the organization, or ask them to change with the list in their account menu.",
            },
            {
              q: "“Someone outside … is recorded but does not see the project until they belong to it.”",
              a: "The list of people shows everybody, also accounts of other organizations. The role is stored, but it works only once the person is in the organization of the project.",
            },
            {
              q: "Your colleague could download before, and now cannot.",
              a: "They received the role Viewer or Analyst. Both leave out Export. Without a role, the account decided, and every account may export.",
            },
            {
              q: "You created the project, but you cannot find Members & access.",
              a: "The page belongs to the super admins. The creator of a project cannot give roles.",
            },
            {
              q: "“… may have 5 user(s) and already has 5 — remove one, or raise the organization's user limit”",
              a: "The organization is full. A super admin raises the number under Organizations › Users.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["roles-and-capabilities", "account-and-password"]} />
      </Section>
    </>
  );
}
