// Project Intelligence, page 4: models, refusals and limits.
//
// Checked on screen (a spent budget, the assistant taken away, the user's page
// of the administration, the profile page) and in the code:
//   the check before every question ... supabase/functions/project-ai-chat/index.ts
//   its twin in the browser ........... src/lib/capabilities.ts (checkModel, checkBudget)
//   limits of one question ............ project-ai-chat/budgets.ts
//   the counted cost .................. logAiUsage in index.ts; the price list was
//     created by 20260709000002_super_admin_phase1.sql with prices per million tokens
//   stored but read by nothing ........ default and fallback model, monthly tokens,
//     requests per minute, budgets of an organization or a project

import {
  AppLink, Bullets, Callout, Defs, DocLink, DocPageTitle, P, QA, RelatedCards, Section, Steps,
} from "@/components/docs/prose";

export default function ModelsBudgetsLimits() {
  return (
    <>
      <DocPageTitle slug="models-budgets-limits" />

      <Section id="the-three-layers" title="Choose a model">
        <P>
          The button below the text box shows the AI model that answers, GPT-5.5 at first. Click it to choose another one. A
          new chat starts with the model you used last in this browser.
        </P>
        <P>
          The choice matters only for questions that an AI model answers. Many questions about a project follow{" "}
          <DocLink to="ai-assistant#where-your-words-go">fixed steps</DocLink>. There a model adds a few sentences at most.
        </P>
      </Section>

      <Section id="stopped" title="Why the assistant refuses">
        <QA
          items={[
            {
              q: "“The AI assistant isn't enabled for your account. Contact an administrator.”",
              a: "A super admin has taken the right AI Assistant away from your account, and only a super admin can give it back.",
            },
            {
              q: "“Daily AI budget reached …” or “Monthly AI budget reached …”",
              a: (
                <>
                  The cost counted for you is above your limit. The days and months are counted in UTC. The counted cost is far
                  too high, so show your super admin <a href="#budgets" className="docs-link">the section below</a>.
                </>
              ),
            },
            {
              q: "“Daily request limit reached …”",
              a: "You have asked as many questions as you may ask in one day. The count starts again at midnight UTC.",
            },
            {
              q: "“This model isn't enabled for your account …”, “… isn't available in this deployment …” or “… is temporarily unavailable …”",
              a: "Choose another model with the button below the text box.",
            },
            {
              q: "“I stopped at this request's time budget — the remaining work is not done …”",
              a: "One question may take about 60 seconds. Ask a narrower question, or ask again to continue. The same kind of message exists for the number of steps.",
            },
          ]}
        />
      </Section>

      <Section id="check-your-own" title="See your own use">
        <P>
          Click your initials at the bottom left, then <strong>My Profile</strong> and <strong>My Access</strong>. Two blocks
          matter:
        </P>
        <Defs
          items={[
            {
              term: "AI models you can use",
              def: "“All enabled models are available to you.” means that nobody has limited you. Otherwise it lists the models you may choose.",
            },
            {
              term: "AI budget & usage",
              def: "The cost and the number of questions counted for you today and this month, with your limits if you have any.",
            },
          ]}
        />
      </Section>

      <Section id="budgets" title="For super admins: limit how much a person can ask">
        <Steps
          steps={[
            { title: "Open the person", where: "Super Admin › Users", body: "Click the name." },
            {
              title: "Set a number of questions",
              body: (
                <>
                  Under <strong>Budgets &amp; limits</strong>, fill in <strong>Requests / day</strong> and click{" "}
                  <strong>Save budgets &amp; limits</strong>.
                </>
              ),
              check: <>your number below the figure “Req today”, for example “of 20”.</>,
            },
          ]}
        />
        <Callout tone="warning" title="Do not limit by US dollars for now">
          <p>
            The counted cost is about 1,000 times too high. The price list holds the providers' prices for one million tokens
            (a token is a piece of text of about four characters), but SuReSuite uses them as prices for one thousand. It also
            counts questions that no AI model answered. One short question counts as 1 to 3 dollars, so a daily budget of 2
            dollars ends after one or two questions.
          </p>
        </Callout>
        <P>
          Two more fields have no effect: <strong>Monthly token limit</strong> and <strong>Requests / min</strong> are stored,
          but nothing checks them. There is no limit for a whole organization or a project, and none applies to a super admin.
        </P>
      </Section>

      <Section id="entitlements" title="For super admins: take the assistant away, or limit the models">
        <Defs
          items={[
            {
              term: "Take it away from a person",
              def: (
                <>
                  On the same page, under <strong>Features</strong>, set <strong>AI Assistant</strong> to{" "}
                  <strong>Deny</strong>. The row <strong>AI Assistant Button</strong> hides only the round button.
                </>
              ),
            },
            {
              term: "Take it away from a whole organization",
              def: (
                <>
                  Under Super Admin › Organizations, open <strong>Access defaults…</strong> and deny it there:{" "}
                  <DocLink to="organizations-and-members#change">Change an organization</DocLink>. A person who is allowed it
                  by name keeps it.
                </>
              ),
            },
            {
              term: "Allow only some models",
              def: (
                <>
                  Tick them under <strong>AI models</strong>. If no box is ticked, every model is allowed. So clearing the list
                  gives access to all models; it does not take any away.
                </>
              ),
            },
            {
              term: "Switch a model off for everyone",
              def: (
                <>
                  <span id="where" className="scroll-mt-20" />
                  Not possible in one step. The switch <strong>Enabled</strong> under{" "}
                  <AppLink to="/admin/models">Super Admin › AI Models</AppLink> counts only for people who have ticks in their
                  own list. Everyone else can go on using the model.
                </>
              ),
            },
            {
              term: "Default model, Fallback model",
              def: "Shown on the person's profile page, but the assistant does not use them.",
            },
          ]}
        />
      </Section>

      <Section id="usage" title="For super admins: see who used it">
        <P>
          <AppLink to="/admin/usage">Super Admin › AI Usage</AppLink> has one line per question: the time, the person, the
          model, the tokens, the cost and the status.
        </P>
        <Bullets
          items={[
            "The tokens are an estimate from the length of the question and of the answer. The data the model looked up is not counted.",
            "The cost is too high, as described above. Use the lines to compare people or days, not to check a bill.",
            "A question refused because of a limit leaves no line.",
          ]}
        />
      </Section>

      <Section id="fixed-limits" title="Limits that apply to everyone">
        <Defs
          items={[
            { term: "Length of a question", def: "4,000 characters. The assistant does not read the rest and does not say so." },
            { term: "Time for one answer", def: "About 60 seconds." },
            {
              term: "Runs started from cards",
              def: (
                <>
                  10 a day for one person on one project. See{" "}
                  <DocLink to="plans-and-proposals#who-may-approve">Who may approve, and how often</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["ai-assistant", "admin-screens"]} />
      </Section>
    </>
  );
}
