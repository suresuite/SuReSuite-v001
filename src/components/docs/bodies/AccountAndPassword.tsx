// Section 13 — Account & password: the first sign-in, the password, and your own settings.
//
// Walked through as a new person: account created by a super admin, first sign-in with the
// temporary password, new password set, signed out, "Forgot password?" sent. Rules of the
// password: `src/lib/auth/passwordPolicy.ts` (8 characters, 90 days, warning 14 days before)
// and `change_own_password`. The form shows no message in either case, because its messages
// go to a toaster the app does not mount; the page says how to tell what happened.

import {
  AppLink,
  Bullets,
  Callout,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
} from "@/components/docs/prose";
import { refTable } from "@/components/docs/tableFacts";
import { ForTechnicalReaders } from "@/components/docs/tableRef";

export default function AccountAndPassword() {
  return (
    <>
      <DocPageTitle slug="account-and-password" />

      <Section id="first-sign-in" title="Sign in for the first time">
        <P>
          You cannot create an account yourself. The <AppLink to="/auth">sign-in page</AppLink> names the address to write to. You
          then receive a temporary password.
        </P>
        <Steps
          steps={[
            {
              title: "Sign in",
              where: "Sign-in page",
              body: (
                <P>
                  Type your e-mail address and the temporary password, and choose <strong>Sign in</strong>.
                </P>
              ),
              check: (
                <>
                  the page <strong>Change Password</strong> with the line “You must set a new password before continuing.”
                </>
              ),
            },
            {
              title: "Choose your own password",
              where: "Change Password",
              body: (
                <P>
                  Under <strong>Current password</strong>, type the temporary password. Type the new one into the two other fields.
                  It needs at least 8 characters and must differ from the temporary one. Choose{" "}
                  <strong>Update password</strong>.
                </P>
              ),
              check: <>the three fields empty. No message appears. From now on, all pages in the menu open.</>,
            },
          ]}
        />
        <P>
          Then go on with <DocLink to="your-first-project">Your first project</DocLink>.
        </P>
      </Section>

      <Section id="change-password" title="Change your password">
        <P>
          Click your initials at the bottom left, then <strong>My Profile</strong> › <strong>Change Password</strong>.
        </P>
        <P>
          A password is valid for 90 days. In the last 14 days, a line at the top of every page tells you when it ends, with the
          link <strong>Change password</strong>. When the time is over you can still sign in, but nothing except this page opens
          before you have set a new one.
        </P>
      </Section>

      <Section id="forgot-password" title="If you forget your password">
        <P>
          On the sign-in page, click <strong>Forgot password?</strong>, type your e-mail address and choose{" "}
          <strong>Request a password reset</strong>. The application sends no e-mail. A super admin sees your request, checks that
          it came from you, and gives you a temporary password. Go on as at the first sign-in.
        </P>
        <P>
          The page answers the same for every address, also for one without an account. If you hear nothing, write to the
          address under <strong>No account yet</strong> on the sign-in page.
        </P>
        <Callout tone="warning" title="Nobody needs your current password">
          <p>A super admin can set a new one without it. If somebody asks you for it, do not give it.</p>
        </Callout>
      </Section>

      <Section id="your-account" title="What you find in My Profile">
        <Defs
          items={[
            {
              term: "Profile",
              def: "Your name, role and organization, and until when the access of the organization is valid. You can change the user name that others see, the phone number and the colour of your initials. Only a super admin changes your first and last name.",
            },
            {
              term: "My Access",
              def: "The pages you can open, the features you can use, and your AI models and AI budget.",
            },
            {
              term: "My Organization",
              def: "Everybody in your organization, and for each project who may do what.",
            },
            { term: "Change Password", def: "When you last changed it, and until when it is valid." },
          ]}
        />
      </Section>

      <Section id="organizations" title="Change to another organization">
        <P>
          If you belong to more than one organization, the account menu lists them under your name. Click one, and the application
          loads again with its projects. Each new sign-in starts in your default organization.
        </P>
      </Section>

      <Section id="sign-out" title="Sign out">
        <P>
          Click your initials, then <strong>Logout</strong>. On a computer that others use, always do this. You stay signed in
          until you log out, even after the browser was closed and even without the tick at “Keep me signed in on this device”.
        </P>
      </Section>

      <Section id="single-sign-on" title="Single sign-on and a second factor">
        <P>
          Neither exists. The application has its own list of accounts, with an e-mail address and a password. It records wrong
          passwords in the <DocLink to="audit-log">audit log</DocLink>, but does not limit how many somebody may try. So choose
          a long password that you use nowhere else.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "“Invalid email or password, or the account is suspended or its organization's access period has ended.”",
              a: "One message for all these cases. Type the password again, slowly. If it still fails, write to the address under No account yet on the sign-in page and ask which of the three it is.",
            },
            {
              q: "You clicked Update password, and nothing seems to happen.",
              a: (
                <>
                  Look at the three fields. If they are empty, the password was changed. If your text is still there, it was not,
                  and the page does not say why. The possible reasons:
                  <Bullets
                    items={[
                      <>The current password is wrong.</>,
                      <>The new one has fewer than 8 characters.</>,
                      <>The two new ones differ.</>,
                      <>The new one is the same as the current one.</>,
                    ]}
                  />
                </>
              ),
            },
            {
              q: "You were signed out in the middle of your work.",
              a: "Your account was suspended, or the access of your organization has ended. Only a super admin can change that. Write to the address on the sign-in page, under No account yet.",
            },
            {
              q: "Your projects are gone.",
              a: "You are probably working in another organization. Look at the account menu, and change to the right one.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["your-first-project", "roles-and-capabilities"]} />
      </Section>

      <div id="columns" className="scroll-mt-20 space-y-4">
        <ForTechnicalReaders table={refTable("approved_users")} />
        <Details title="How sign-in works">
          <P>
            The application keeps its own list of accounts. Passwords are stored as a bcrypt hash, never as text. The sign-in
            is kept in the storage of the browser.
          </P>
          <P>
            After the sign-in, the browser itself tells the server who is asking.{" "}
            <DocLink to="who-can-see-your-data#the-three-gates">Who can see your data</DocLink> explains what follows from this.
          </P>
        </Details>
      </div>
    </>
  );
}
