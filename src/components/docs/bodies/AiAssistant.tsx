// §6.3 section 9 — the AI assistant. Deepened in WP 5.2j.
//
// 344 rendered words, and the one thing a reader of the picker most needs was
// missing: a PERSONA IS A PROMPT PREAMBLE AND NOTHING ELSE. All five share one
// tool surface, one model and one prompt body, and the specialist agents that
// actually do the work are chosen by a router from what you asked — never from
// what you picked. `src/lib/chat/agents.ts` says so in its own header; no page
// said it to a user.
//
// The chat tables are deferred in the contract, which is why this page had
// nothing generated to render. The three vocabularies that ARE declared —
// personas, modes, the router's roster — are now derived, including the
// disabled Auto mode's unlock conditions verbatim, because a commitment about
// when software may change things on its own is not a thing to paraphrase.

//
// Phase D (ai-agents.md §30) added "Asking for a decision" and rewrote the
// closing law. That callout said NOTHING the assistant says is a result. It
// stopped being true when what-if answers began to be read from finished runs
// of the Validated Model, and a manual that tells a reader to distrust a
// figure with a run behind it teaches them to distrust the wrong thing.
//
// The answer design (ai-agents.md §30.11, 2026-12-05) re-laid out the brief —
// no verdict column, one "Show your work" — and gave five other answers the
// same card, so "Answers with a chart" says which questions answer that way
// and what each chart is drawn from.

import { PageTitle, Section, P, Key, Callout, Term, DocLink, AppLink, Provenance } from "@/components/docs/prose";
import { Badge } from "@/components/ui/badge";
import { ReadsFrom } from "@/components/docs/lineage";
import { ASSISTANT } from "@/components/docs/generated/policy.generated";

export default function AiAssistant() {
  const { personas, modes, autoTooltip, defaultMode, agents } = ASSISTANT;
  const dflt = modes.find((m) => m.id === defaultMode);

  return (
    <>
      <PageTitle lead="What it can see, what it can do, what the picker actually changes, and what it cannot do without you.">
        The AI assistant
      </PageTitle>

      <Section id="what-it-is" title="What it is for">
        <P>
          A conversation about your project, with the project in front of it. You can ask what your
          data says, what a policy would change, or what a result means, without leaving the tool
          and without knowing which screen holds the answer.
        </P>
        <Key>
          It can read and it can propose. It cannot change your project on its own — every change it
          suggests arrives as something you approve or discard.
        </Key>
      </Section>

      <Section id="modes" title="The two modes, and the third one that is switched off">
        <P>
          Beside the model picker is a mode switch. It is per thread, and it decides whether the
          assistant may draft a change at all.
        </P>
        <div className="divide-y divide-border rounded-sm border border-border bg-card shadow-xs">
          {modes.map((m) => (
            <div key={m.id} className="p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-[13px] font-semibold text-foreground">{m.label}</span>
                {m.id === defaultMode && (
                  <Badge variant="secondary" className="text-[10px]">default</Badge>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{m.hint}</p>
            </div>
          ))}
          <div className="p-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[13px] font-semibold text-muted-foreground">Auto</span>
              <Badge variant="outline" className="text-[10px]">disabled</Badge>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              Visible and not selectable. Its tooltip states the conditions under which it could
              ever unlock, and they are reproduced word for word below rather than summarised.
            </p>
          </div>
        </div>
        <Callout tone="law" title="What would have to be true before anything runs unattended">
          <p className="italic">{autoTooltip}</p>
          <p>
            Quoted exactly. A commitment about when software may act without a person is the last
            thing a manual should paraphrase, and the point of printing it is that you can hold the
            product to it.
          </p>
        </Callout>
        <P>
          A new thread starts in <Term>{dflt?.label ?? defaultMode}</Term>. The mode switch is
          behind a deployment setting, so where it is not turned on you will not see it and every
          thread behaves as {dflt?.label ?? defaultMode} — the server enforces the mode regardless
          of what the control shows.
        </P>
      </Section>

      <Section id="personas" title={`The ${personas.length} personas — and what picking one actually changes`}>
        <Key>
          A persona is a sentence added to the prompt. It is not a different assistant.
        </Key>
        <P>
          All {personas.length} share one tool surface, one model and one prompt body. The only
          difference is a preference — <em>prefer the risk tools first</em> — so a question the
          Risk Analyst can answer is a question the Logistics Planner can answer, slightly less
          eagerly. <strong>Pick one to steer, not to unlock.</strong>
        </P>
        <P>
          A persona also carries one default: the measure a decision question is answered on when
          you name none (the Risk Analyst reads fill rate first). The answer says which measure it
          used and why. A persona never changes a number: the same question under any of them reads
          the same runs and reaches the same recommendation.
        </P>
        <div className="divide-y divide-border rounded-sm border border-border bg-card shadow-xs">
          {personas.map((p) => (
            <div key={p.id} className="p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-[13px] font-semibold text-foreground">{p.name}</span>
                {!p.requiresProject && (
                  <Badge variant="outline" className="text-[10px]">no project needed</Badge>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{p.blurb}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="agents" title={`The ${agents.length} specialists, which you do not choose`}>
        <P>
          Behind the conversation is a router. It reads what you asked and hands the work to one of{" "}
          {agents.length} specialists, each with its own prompt, its own narrowed set of tools and
          its own kind of proposal. <strong>None of them is in the picker</strong>, and the picker's
          names map onto none of these — so the way to reach the policy configurator is to ask about
          a policy, not to select a persona.
        </P>
        <div className="divide-y divide-border rounded-sm border border-border bg-card shadow-xs">
          {agents.map((a) => (
            <div key={a.slug} className="p-4">
              <div className="font-mono text-[12px] font-semibold text-foreground">{a.slug}</div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {a.mission.charAt(0).toUpperCase() + a.mission.slice(1)}.
              </p>
            </div>
          ))}
        </div>
        <P>
          The order above is the tie-break order, and it encodes a rule worth knowing: when two
          specialists could both answer, <strong>your own data beats an estimate, an estimate beats
          mined external structure, and mined structure beats a sensed event.</strong> Internal
          ground truth always outranks something read off the internet.
        </P>
        <P>
          Which specialists a deployment runs at all is an administrator's setting, and the router
          itself can be switched off — with it off, every question is answered advisorily and
          nothing drafts a change.
        </P>
      </Section>

      <Section id="decisions" title="Asking for a decision">
        <P>
          Ask what a disruption does and what to do about it in one sentence, under any persona:{" "}
          <em>
            what happens to fill rate if S1 is down 4 weeks from week 22, and what should we do?
          </em>{" "}
          The assistant works through one fixed procedure, and each step is carried out by code, not
          by a language model.
        </P>
        <div className="divide-y divide-border rounded-sm border border-border bg-card shadow-xs">
          {[
            [
              "It reads the question",
              "The disruption, the measure you asked about, and a target if you stated one. What it could not read it asks for; it does not guess a supplier.",
            ],
            [
              "It finds the Validated Model",
              "Every run follows the project's Validated Model. With none, or with data or policies changed since validation, it stops and says so. You can ask for the study anyway as exploratory, and then every surface says exploratory.",
            ],
            [
              "It reuses what has already been run",
              "A finished run of the same content is read, not repeated. When everything has been run, the answer comes at once and nothing is asked of you.",
            ],
            [
              "It asks for one approval",
              "One card lists the runs still missing: the disruption with no response, one per recovery playbook, and a baseline when no finished one exists. All use the same random numbers. Nothing runs until you approve.",
            ],
            [
              "It compares, and applies a stated rule",
              "Each strategy is compared with no response, replication by replication, with a 95% interval. The rule and the figures it used are printed with the answer.",
            ],
          ].map(([title, body]) => (
            <div key={title} className="p-4">
              <div className="text-[13px] font-semibold text-foreground">{title}</div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
        <Key>
          The rule: of the strategies whose interval shows a measurable improvement, the one with
          the lowest stated cost. With a target, the cheapest one that also meets it.
        </Key>
        <P>
          The rule has outcomes other than a recommendation, and the assistant says which one it
          reached. Strategies that cannot be told apart are named as a tie and none is picked. When
          no difference is measurable it says so, names no winner, and says how many replications a
          difference of that size would take. When one run failed the study is incomplete: the
          finished runs are shown and nothing is recommended.
        </P>
        <P>
          The answer is a <Term>Decision Brief</Term>. It leads with the recommendation and its
          reason, then three figures — the measure at baseline, with the disruption and with the
          recommended strategy — and one row per strategy with its interval drawn against zero and
          its stated cost. A strategy that does not measurably help says so in words on its row.
          Below it is what the answer stands on. <em>Show your work</em>, above the answer, opens
          on request: the steps taken, the assumptions and limits, and the evidence — the table for
          every measure and a link to each run.
        </P>
        <Callout tone="limit" title="What a brief does not tell you">
          <p>
            The strategies compared are this project's recovery playbooks, or the ones you name. No
            other response is tested. A stated cost is the playbook's cost cap, not a simulated
            cost. The brief recommends; it applies nothing, and adopting a strategy is still your
            change to make.
          </p>
        </Callout>
        <P>
          Drafting the card needs Review mode and the experiment designer switched on for the
          deployment. In Ask mode a decision question is still answered from finished runs, and
          where a run is missing the assistant gives the steps to run the study in the Simulation
          Lab.
        </P>
      </Section>

      <Section id="answers" title="Answers with a chart">
        <P>
          Five other kinds of question get an answer of the same shape: the answer in one sentence,
          up to three figures, one chart with a switch to the same figures as a table, one next
          step, and <em>Show your work</em>.
        </P>
        <div className="divide-y divide-border rounded-sm border border-border bg-card shadow-xs">
          {[
            [
              "Which supplier is most critical?",
              "The share of finished-goods demand at risk if each node alone is lost, ranked and read against the threshold for a nexus node. A node that is the only source of some materials says so.",
            ],
            [
              "Which nodes are the most central?",
              "The nodes ranked by the measure you name, or by betweenness, degree and eigenvector centrality together when you name none, on the network you asked about.",
            ],
            [
              "What did the stress test show?",
              "The average lost sales when each supplier or material is delayed, ranked, from the stored stress test.",
            ],
            [
              "How sensitive is fill rate to how long an outage lasts?",
              "From the finished runs of a sweep of a disruption's length, severity or start week: each level's difference from the first, with its 95% interval, read against zero.",
            ],
            [
              "Is the model ready to run?",
              "The check the Simulation Lab runs before every run: what blocks a run, what only warns, and how to fix each.",
            ],
          ].map(([title, body]) => (
            <div key={title} className="p-4">
              <div className="text-[13px] font-semibold text-foreground">{title}</div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
        <P>
          The last line of the answer says what its figures come from: a stored analysis and
          whether it is still current, the stored stress test, finished runs and the Validated Model
          they follow, or the pre-run check. An analysis the project has moved on from is marked out
          of date. The bar the answer names is drawn in indigo, context in grey, and red is kept for
          a measured worsening, which is also said in words. Other questions are answered in text
          and tables.
        </P>
      </Section>

      <Callout tone="law" title="A reading is not a result — and how to tell which you got">
        <p>
          A prose answer with no run behind it is a reading of your data. It carries no dataset
          fingerprint, no policy version and no engine version, so it cannot be reproduced and it
          should not be quoted as a finding.
        </p>
        <p>
          A what-if answer and a Decision Brief are different in kind. Every figure in them is read
          from a finished simulation run, the answer names the Validated Model those runs follow or
          says exploratory, and each run is linked. The record that makes a figure reproducible
          belongs to the run, so quote the run, not the conversation.{" "}
          <DocLink to="reproducibility-record">Reproducibility record</DocLink> is what that
          difference is called.
        </p>
      </Callout>

      <Section id="conversations" title="Conversations and folders">
        <P>
          Threads are kept, so a line of enquiry can be picked up later, and can be organised into
          folders when there are enough of them to need it. A thread belongs to a project — asking
          the assistant about one project from inside another is not something the tool lets you do
          by accident.
        </P>
        <P>
          The list leads with the threads that need you — a plan waiting for your approval — and
          those with runs in progress. Both are read from the thread's plan, so a thread waiting on
          nothing stays in its usual place.
        </P>
        <P>
          The mode is a property of the <em>thread</em>, not of your account. A thread you started
          in Ask stays in Ask, which is the right way to keep a read-only line of enquiry read-only.
        </P>
      </Section>

      <Section id="reads" title="What this screen reads">
        <ReadsFrom page="ProjectIntelligence.tsx" />
      </Section>

      <Section id="related" title="Related">
        <P>
          <DocLink to="plans-and-proposals">Plans and proposals</DocLink> is what Review mode
          produces · <DocLink to="project-memory">Project memory</DocLink> is what it remembers
          between threads ·{" "}
          <DocLink to="models-budgets-limits">Models, budgets and limits</DocLink> is which model
          answers and what it costs ·{" "}
          <DocLink to="reports-and-files">Reports &amp; files</DocLink> is what the report builder
          produces · <DocLink to="who-can-see-your-data">Who can see your data</DocLink>.
        </P>
        <P>
          Open it at <AppLink to="/project-intelligence">/project-intelligence</AppLink>.
        </P>
      </Section>

      <Provenance from="docs/design/ai-agents.md §30 for the decision procedure and its rule, src/lib/chat/agents.ts for the personas, ModeSwitch.tsx for the modes and the Auto unlock conditions verbatim, and project-ai-chat/router.ts's AGENT_ROSTER for the specialists — the chat tables themselves are deferred in the contract. Plus WP 5.1's confirmed table-grain lineage for the reads block" />
    </>
  );
}
