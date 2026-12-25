// Section 13 — Organizations and members: the group of people who share projects.
//
// Checked on the running screens, as super admin (Super Admin › Organizations, Users, a
// person's page) and as an invited colleague (My Profile › My Organization), and in the
// database: `list_projects`, `project_creation_right`, `project_org_admin`,
// `trg_tenant_allowance`, `admin_delete_organization`. A suspended organization's members
// still sign in (§4 D205); only the public API refuses it.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  P,
  Prose,
  Provenance,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

export default function OrganizationsAndMembers() {
  const organizations = refTable("organizations");
  const members = refTable("organization_members");

  return (
    <>
      <DocPageTitle slug="organizations-and-members" />

      <Section id="the-boundary" title="What an organization is">
        <P>
          Every project belongs to one organization. Everybody in the organization sees all its projects, with their data,
          rules and results. Nobody has to be invited to a single project to see it.
        </P>
        <P>
          What a person may <em>do</em> in a project is another question. Their roles decide that:{" "}
          <DocLink to="roles-and-capabilities">Roles and capabilities</DocLink>.
        </P>
        <Callout tone="tip" title="Two groups that must not see each other's projects">
          <p>
            Give each group its own organization. A single project cannot be hidden from some of the members. The screens keep
            organizations apart, but the server behind them does not protect everything:{" "}
            <DocLink to="who-can-see-your-data">Who can see your data</DocLink> says what is open.
          </p>
        </Callout>
      </Section>

      <Section id="members" title="The roles in an organization">
        <Defs
          items={[
            {
              term: "Member",
              def: "Sees every project. What a member may change depends on the account role and on the role in the project.",
            },
            {
              term: "Admin, Owner",
              def: "May also create projects in this organization, delete its projects, and see its API keys, whatever the account role is. The application treats Admin and Owner alike.",
            },
          ]}
        />
        <P>
          To see who belongs to your organization, click your initials at the bottom left and choose{" "}
          <strong>My Profile</strong> › <strong>My Organization</strong>. The page lists everybody with name, e-mail address
          and role, and what each person may do in each project. Every member can read this list.
        </P>
        <P>
          Only a super admin adds, changes or removes members.{" "}
          <DocLink to="project-access">Project access</DocLink> shows how, step by step.
        </P>
      </Section>

      <Section id="several-organizations" title="If you belong to several organizations">
        <P>
          One account can belong to more than one organization. You work in one at a time and see only the projects of that one.
        </P>
        <P>
          To change, click your initials at the bottom left. Under <strong>ORGANIZATION</strong>, choose the other name. The
          application loads again and shows the other projects. If you see no such list, you belong to one organization only.
        </P>
        <Defs
          items={[
            { term: "The check mark", def: "You work in this organization now." },
            { term: "default", def: "You land here each time you sign in. A super admin sets it." },
            { term: "ended", def: "The period of this organization is over. You cannot change to it until a super admin renews it." },
          ]}
        />
      </Section>

      <Section id="manage" title="Create an organization">
        <P>
          This part is for super admins. Everything happens in{" "}
          <AppLink to="/admin/organizations">Super Admin › Organizations</AppLink>.
        </P>
        <Steps
          steps={[
            {
              title: "Fill in the form",
              where: "Add organization",
              body: (
                <P>
                  Type a <strong>Name</strong>. Leave <strong>Slug</strong> empty; it is a short form of the name, and the
                  application makes it. <strong>Valid for</strong>, <strong>Users</strong> and <strong>Projects</strong> start
                  at 1 month, 1 user and 1 project. Raise them now if you need more.
                </P>
              ),
            },
            {
              title: "Create it",
              where: "Create organization",
              body: <P>The period starts at this moment.</P>,
              check: (
                <>
                  the message <strong>Organization “…” created</strong> and a new row in the list.
                </>
              ),
            },
            {
              title: "Put people in it",
              where: "Super Admin › Users",
              body: (
                <P>
                  For somebody new, choose <strong>Add user</strong> and pick the organization in the form. For an existing
                  account, open <strong>Organizations</strong> in the person&apos;s row and choose{" "}
                  <strong>Add to organization</strong>.
                </P>
              ),
            },
          ]}
        />
      </Section>

      <Section id="change" title="Change, suspend or delete an organization">
        <P>
          The three limits are pickers in the row of the organization. The rest is in the menu at the end of the row.
        </P>
        <Defs
          items={[
            {
              term: "Valid for",
              def: "Choosing a period starts it again from today, also when it is the same one. After the last day, the members cannot sign in. No expiry is possible.",
            },
            {
              term: "Users, Projects",
              def: "The most the organization may have. A lower limit removes nobody and nothing. It only stops new ones until the number is below it.",
            },
            { term: "Rename…", def: "Nothing breaks. All projects and members stay." },
            {
              term: "Access defaults…",
              def: "Allows or denies single pages and features for all members. A setting on the person counts more, and so does a role on the project.",
            },
            {
              term: "Suspend",
              def: "Stops the organization's API keys. It does not stop its members: they still sign in and work. To stop people, suspend their accounts.",
            },
            {
              term: "Delete permanently…",
              def: "Deletes all its projects with their data and results, its API keys and settings, and every account that belongs to no other organization. You type its slug to confirm. It cannot be undone.",
            },
          ]}
        />
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "Nobody in the organization can sign in.",
              a: (
                <>
                  The sign-in page says <strong>Invalid email or password, or the account is suspended or its organization&apos;s
                  access period has ended.</strong> A super admin looks at <strong>Valid for</strong> and chooses the period
                  again.
                </>
              ),
            },
            {
              q: "“… may have 1 user(s) and already has 1 — remove one, or raise the organization's user limit”",
              a: "The limit is reached. Raise it under Users in the row of the organization. A person who belongs to two organizations counts in both.",
            },
            {
              q: "“… may hold 1 project(s) and already holds 1 — delete one, or ask an administrator to raise the limit”",
              a: "The same for projects. Raise it under Projects.",
            },
            {
              q: "A colleague belongs to the organization but sees none of its projects.",
              a: "They are working in another of their organizations. They change with the list in their account menu.",
            },
            {
              q: "Two organizations have the same name.",
              a: "That is allowed, and they stay apart. The application tells them apart by an internal number, not by the name.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["project-access", "roles-and-capabilities"]} />
      </Section>

      <div id="columns" className="scroll-mt-20 space-y-4">
        <ForTechnicalReaders table={organizations} />
        <Details title={`The ${members.columns.length} columns of a membership`}>
          <P>
            One row per person and organization, in the table <Term>organization_members</Term>.
          </P>
          <Bullets
            items={members.columns.map((c) => (
              <span key={c.name}>
                <Term>{c.name}</Term>: <Prose text={c.meaning} />
              </span>
            ))}
          />
        </Details>
      </div>

      <Provenance from="supabase/contract/organizations.contract.yaml and organization_members.contract.yaml, joined to the schema" />
    </>
  );
}
