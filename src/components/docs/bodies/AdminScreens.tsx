// Section 13 — Admin screens: where a super admin finds what, and what to know first.
//
// The list of screens is derived (`ADMIN_SCREENS`, from the router); `SCREENS` below gives
// each one its name in the menu and its sentences, and `adminScreens.test.ts` fails when a
// screen is added without them. Every screen was opened as a super admin. The refusals were
// read in the database functions behind them (`admin_set_user_role`, `admin_delete_user`,
// `admin_delete_organization`, `admin_transfer_project`), and Copy was tried and failed.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  DocLink,
  DocPageTitle,
  InShort,
  P,
  RelatedCards,
  Section,
} from "@/components/docs/prose";
import { ADMIN_SCREENS } from "@/components/docs/generated/policy.generated";
import { SCREENS } from "@/components/docs/adminScreens";

export default function AdminScreens() {
  return (
    <>
      <DocPageTitle slug="admin-screens" />

      <InShort
        items={[
          "Only super admins can open these pages. The account role Admin opens none of them.",
          "What you change here counts for other people. A new account role reaches them within five minutes, everything else when they load a page again.",
          "The audit log records what you change, except on the page AI Models.",
        ]}
      />

      <Section id="tasks" title="What you want to do">
        <Defs
          items={[
            {
              term: "Give a colleague access to a project",
              def: (
                <>
                  <AppLink to="/admin/users">Users</AppLink>, then <AppLink to="/admin/projects">Projects</AppLink>.{" "}
                  <DocLink to="project-access">Project access</DocLink> has the steps.
                </>
              ),
            },
            {
              term: "Set a new password for somebody",
              def: (
                <>
                  <AppLink to="/admin/users">Users</AppLink>, <strong>Reset password…</strong> in the row. Requests are shown at
                  the top of the page.
                </>
              ),
            },
            {
              term: "Stop somebody",
              def: (
                <>
                  <AppLink to="/admin/users">Users</AppLink>, <strong>Suspend</strong>. It can be undone. If the person leaves
                  for good, <DocLink to="project-access#remove">there are two more steps</DocLink>.
                </>
              ),
            },
            {
              term: "Allow or forbid one thing for one person",
              def: (
                <>
                  <AppLink to="/admin/users">Users</AppLink>, click the name, then <strong>Allow</strong> or{" "}
                  <strong>Deny</strong>. It counts in every project.
                </>
              ),
            },
            {
              term: "Hand a project to another owner or organization",
              def: (
                <>
                  <AppLink to="/admin/projects">Projects</AppLink>, <strong>Transfer or change owner…</strong> in the menu of the
                  row.
                </>
              ),
            },
            {
              term: "Set up a new organization",
              def: (
                <>
                  <AppLink to="/admin/organizations">Organizations</AppLink>, <strong>Add organization</strong>. Raise{" "}
                  <strong>Users</strong> and <strong>Projects</strong> there: both start at 1.
                </>
              ),
            },
            {
              term: "Limit what the AI assistant may cost",
              def: (
                <>
                  <AppLink to="/admin/users">Users</AppLink>, click the name, then <strong>Budgets &amp; limits</strong>. See{" "}
                  <DocLink to="models-budgets-limits#budgets">Models, budgets and limits</DocLink>.
                </>
              ),
            },
            {
              term: "Let people read this manual",
              def: (
                <>
                  <AppLink to="/admin/docs">Documentation</AppLink>, choose who may read each section.
                </>
              ),
            },
            {
              term: "Find out who did what",
              def: (
                <>
                  <AppLink to="/admin/audit">Audit Log</AppLink>. See <DocLink to="audit-log">Audit log</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="the-screens" title="The pages one by one">
        <Defs
          items={ADMIN_SCREENS.routes.map((r) => {
            const s = SCREENS[r.path];
            return {
              term: !s ? r.path : r.path.includes(":") ? s.name : <AppLink to={r.path}>{s.name}</AppLink>,
              def: s?.text ?? "This page has no description yet.",
            };
          })}
        />
      </Section>

      <Section id="who-gets-here" title="Who can open them">
        <P>
          Only super admins see the entry <strong>Super Admin</strong> in the menu. There is no smaller share: whoever may open
          one of these pages may open and change all of them.
        </P>
        <P>
          Have at least two super admins. If one forgets the password, only another super admin can set a new one. To make
          somebody a super admin, choose <strong>super_admin</strong> in their row under{" "}
          <AppLink to="/admin/users">Users</AppLink>. You cannot take this role from yourself, and not from the last one.
        </P>
      </Section>

      <Section id="surprises" title="What surprises people">
        <Bullets
          items={[
            <>
              <strong>The manual starts closed.</strong> Every section is Confidential until you change it under{" "}
              <AppLink to="/admin/docs">Documentation</AppLink>. Until then a normal account reads “Access restricted” instead of
              the page.
            </>,
            <>
              <strong>An empty list of AI models allows every model.</strong> On a person&apos;s page, removing all models from the
              list does not forbid them; it lifts the limit. To allow only some, list those.
            </>,
            <>
              <strong>A suspended organization still works.</strong> Its people can sign in as before; only its API keys stop. To
              stop the people, suspend their accounts, or let the access period end under <strong>Valid for</strong>.
            </>,
            <>
              <strong>Deleting an organization deletes its projects</strong> with all their data, and every account that belongs
              to no other organization.
            </>,
            <>
              <strong>A new owner replaces the old one.</strong> The person who owned the project before keeps no role on it. If
              the project moves to another organization, everybody who does not belong to that one loses their role too.
            </>,
          ]}
        />
        <Callout tone="warning" title="Copying a project does not work at the moment">
          <p>
            <strong>Copy…</strong> under Projects stops with “duplicate key value violates unique constraint…” as soon as the
            project has data. Nothing is copied. Create a new project and upload the files instead.
          </p>
        </Callout>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["project-access", "audit-log"]} />
      </Section>
    </>
  );
}
