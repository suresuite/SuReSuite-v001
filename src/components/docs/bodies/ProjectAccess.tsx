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
            {
              term: "Only look at it",
              def: (
                <>
                  No role is needed. Being in the organization is enough, and it allows downloads too. The role Viewer takes
                  away the download buttons. It does not stop everything: a Viewer can still create, change and delete
                  scenarios, and <a href="#no-setting" className="docs-link">read the project with an API key</a>.
                </>
              ),
            },
            { term: "Run scenarios of a model that is ready", def: "Analyst" },
            {
              term: "Upload data, change policies, validate a model",
              def: (
                <>
                  Editor. An account with the role User cannot open the page for the upload by itself: see step 2 below.
                </>
              ),
            },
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
                <>
                  <P>
                    Skip this step if your colleague should only look. Otherwise click the icon with the people in the row of
                    the project. Under <strong>ADD A MEMBER</strong>, choose the person and the role. The date is the last day of
                    the role; leave it empty if there is none. Then choose <strong>Add</strong>.
                  </P>
                  <P>
                    If an Editor or Owner is to upload files and the role of the account is user, one more click is needed:{" "}
                    <strong>Users</strong> › their name › <strong>Pages</strong> › <strong>Project Manager</strong> ›{" "}
                    <strong>Allow</strong>. Without it they read “Access restricted” where the upload is.
                  </P>
                </>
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

      <Section id="why-separate" title="Hide a project, or show only one">
        <P>
          Inside one organization that is not possible. A role decides what somebody may do, not what they see: all members see
          all projects. The way round it is a second organization. An example: an outside consultant should see one project and
          nothing else. A super admin does this:
        </P>
        <Steps
          steps={[
            {
              title: "Create an organization",
              where: "Super Admin › Organizations › Add organization",
              body: (
                <P>
                  It starts with one month, one user and one project, so raise <strong>Users</strong> now. When the period is
                  over, nobody in it can sign in any more. <DocLink to="organizations-and-members#manage">All steps</DocLink>
                </P>
              ),
            },
            {
              title: "Add the people",
              where: "Super Admin › Users",
              body: (
                <P>
                  The consultant, your own people who work on this project, and in any case the person it belongs to. Everybody
                  works in one organization at a time and changes it in the account menu.
                </P>
              ),
            },
            {
              title: "Move the project",
              where: "Super Admin › Projects › Transfer or change owner…",
              body: (
                <P>
                  From now on only the members of the new organization see it. Everybody else loses the project and their role on
                  it.
                </P>
              ),
            },
            {
              title: "Give the consultant the role Viewer",
              where: "Super Admin › Projects › Members & access",
              body: <P>Do not leave this out: without a role on the project, every account may download.</P>,
            },
          ]}
        />
        <P>
          This hides the project on the screens. It does not protect it from somebody who knows the technology:{" "}
          <DocLink to="who-can-see-your-data">Who can see your data</DocLink>.
        </P>
      </Section>

      <Section id="delegation" title="Give a role for a limited time">
        <P>
          Set the date when you add the person, or later under <strong>UNTIL</strong> in their row. The role works to the end of
          that day. After it, the person is treated like somebody without a role on the project: they still see it, and the role
          of their account decides what they may do. So a Viewer can download again from the next day. If that must not happen,
          suspend the account, or click the name under <strong>Users</strong> and set <strong>Export</strong> to{" "}
          <strong>Deny</strong>.
        </P>
        <P>An Editor or Owner of a project cannot pass their role on to somebody else.</P>
      </Section>

      <Section id="remove" title="When somebody leaves, or should do less">
        <P>When a person leaves, a super admin does three things, in this order:</P>
        <Steps
          steps={[
            {
              title: "Suspend the account",
              where: "Super Admin › Users",
              body: (
                <P>
                  Choose <strong>Suspend</strong> in the person&apos;s row. An open page signs out as soon as they return to it,
                  or within five minutes. Their personal API keys stop too. <strong>Enable</strong> gives everything back.
                </P>
              ),
            },
            {
              title: "Revoke the keys of the organization that they knew",
              where: "Developer API › API keys",
              body: (
                <P>
                  A key that <DocLink to="getting-an-api-key#personal-keys">acts as the organization</DocLink> goes on working
                  without them. Give your programs a new key, then{" "}
                  <DocLink to="getting-an-api-key#losing-one">revoke the old one</DocLink>.
                </P>
              ),
            },
            {
              title: "Hand over their projects",
              where: "Super Admin › Projects",
              body: (
                <P>
                  Choose <strong>Transfer or change owner…</strong> in the menu of the row. Until then, only Admin accounts can
                  change the settings of these projects.
                </P>
              ),
            },
          ]}
        />
        <P>
          Projects, uploads, policies and results stay, and all members see them as before. You need not delete the account.{" "}
          <strong>Delete permanently…</strong> cannot be undone, it is refused while the person owns projects, and the audit log
          then says only “deleted user”.
        </P>
        <P>If somebody stays but should do less:</P>
        <Defs
          items={[
            {
              term: "Stop the work in one project",
              def: "In Members & access, choose Viewer. The person can still look, but not run, not change data or policies, and not download. If you choose Remove instead, the role of their account decides again, and that can be more than before.",
            },
            {
              term: "Hide all projects of the organization",
              def: "Remove the person from it: Super Admin › Users, the icon Organizations in their row.",
            },
          ]}
        />
        <span id="no-setting" className="block scroll-mt-20" />
        <Callout tone="note" title="What no setting here reaches">
          <Bullets
            items={[
              <>
                <strong>API keys.</strong> The roles and rights on this page do not limit them. Everybody with an account can
                make <DocLink to="getting-an-api-key#personal-keys">a key of their own</DocLink> that reads the data, policies
                and results of every project of the organization, also a Viewer. An admin or a modeler can revoke the key, but
                the person can make a new one. What stops it is suspending the account, or removing the person from the
                organization.
              </>,
              <>
                <strong>Files</strong> the person has downloaded.
              </>,
              <>
                The <DocLink to="who-can-see-your-data#what-is-open">open part of the data</DocLink>, which somebody with
                technical knowledge can read without an account.
              </>,
            ]}
          />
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
