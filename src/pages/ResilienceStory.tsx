// The story screen (docs/demo/storyline.md §8; docs/demo/plan.md WP D2):
// "One bad quarter", told top to bottom for a supply chain director.
//
// Public, and it reads nothing but the study's committed files — no project,
// no database. Every number comes through `src/lib/sim/demoStory.ts`; the only
// words written here are the sentences around them.

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ChapterTracker } from "@/components/demo/story/ChapterTracker";
import { JudgementRow } from "@/components/sim/AgentConversation";
import { AGENT_KINDS, KIND_WORDS } from "@/lib/sim/agentKinds";
import { EXAMPLE_LABEL, JUDGEMENTS, strategist } from "@/lib/sim/demoJudgements";
import { chaptersLit, type StorySection } from "@/lib/sim/storyChapters";
import { Link } from "react-router-dom";
import { ChevronDown, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lazyChunk } from "@/lib/lazyChunk";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConversationView } from "@/components/sim/AgentConversation";
import { ACT_LABELS, type Act } from "@/lib/sim/decisionTrace";
import {
  GAIN_SHARE, HONEST_LIMIT, SURGE_MORE, about, arm, headline, money, pct, plusMinusMoney, points, provenanceLine, signedMoney, study, world,
} from "@/lib/sim/demoStory";
import { SAME_MONEY, actAtWeek, STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { ActCards } from "@/components/demo/story/ActCards";
import { BudgetCompare, FillChart, ResultLadder } from "@/components/demo/story/StoryCharts";
import { stepWords, type Who } from "@/components/demo/story/storyWords";
import { NetworkPicture, QuarterTimeline, RosterDiagram } from "@/components/demo/story/StoryPictures";
import { STORY_COLORS, STORY_WEEKS } from "@/components/demo/story/storyTheme";
import { usePlayback } from "@/components/demo/story/usePlayback";

const ReplayPanel = lazyChunk(() => import("@/components/demo/story/ReplayPanel"));

const e = study.events;
const usual = arm("static");

function Section({ id, kicker, title, lead, children }: {
  id: string; kicker: string; title: string; lead?: ReactNode; children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-border py-10 md:py-14">
      <p className="text-xs text-muted-foreground">{kicker}</p>
      <h2 id={`${id}-title`} className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      {lead && <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-foreground/80">{lead}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function BigNumber({ value, label, tone }: { value: string; label: ReactNode; tone?: "agents" | "trouble" }) {
  return (
    <div className="flex flex-col gap-1 border-l-2 pl-4"
      style={{ borderColor: tone === "agents" ? STORY_COLORS.agents : tone === "trouble" ? STORY_COLORS.trouble : "#c9c9c9" }}>
      <span className="text-3xl font-semibold tabular-nums tracking-tight md:text-4xl">{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

function Provenance() {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground" data-testid="provenance">
      {provenanceLine()} {HONEST_LIMIT}
    </p>
  );
}

function WhoToggle({ who, onChange }: { who: Who; onChange: (w: Who) => void }) {
  const options: [Who, string][] = [["all", "All orders"], ["key", `Customer ${e.surge.customer}\u2019s orders`]];
  return (
    <div className="inline-flex rounded-md border border-border p-0.5" role="group" aria-label="Whose orders the chart shows">
      {options.map(([k, label]) => (
        <Button key={k} type="button" size="sm" variant={who === k ? "default" : "ghost"} aria-pressed={who === k}
          className="min-h-11 px-3 text-xs md:min-h-0" onClick={() => onChange(k)}>
          {label}
        </Button>
      ))}
    </div>
  );
}

/** `embedded`: shown inside the Control Tower page, which has the title bar. */
export default function ResilienceStory({ embedded = false }: { embedded?: boolean } = {}) {
  const pb = usePlayback();
  const [who, setWho] = useState<Who>("all");
  const [open, setOpen] = useState<{ act: Act; week: number } | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const litAct = pb.week === null ? null : actAtWeek(pb.week);
  // The section on screen, for the chapter tracker: the last one whose top has
  // passed the header.
  const [section, setSection] = useState<StorySection>("threat");
  useEffect(() => {
    const ids: StorySection[] = ["threat", "acts", "result", "questions", "setup"];
    const read = () => {
      let at: StorySection = "threat";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) at = id;
      }
      setSection(at);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);

  useEffect(() => {
    if (embedded) return undefined;
    const previous = document.title;
    document.title = "One bad quarter \u00b7 SuReSuite";
    return () => { document.title = previous; };
  }, [embedded]);

  // The video's set-up (scripts/demo_video/control_tower/shots.mjs) puts the story
  // at a week with this handle before a shot starts; inside a shot the recorder
  // clicks the same controls a visitor has.
  useEffect(() => {
    const w = window as unknown as { __demoStory?: unknown };
    w.__demoStory = { seek: pb.seek, play: pb.play, pause: pb.pause, showAll: pb.showAll, openSetup: () => setSetupOpen(true) };
    return () => { delete w.__demoStory; };
  }, [pb.seek, pb.play, pb.pause, pb.showAll]);

  const falseAlarm = world("false alarm");
  const calm = world("calm");

  return (
    <div className={embedded ? "bg-background text-foreground" : "min-h-screen bg-background text-foreground"}>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1152px] items-center justify-between gap-3 px-5 md:px-6">
          {embedded
            ? <span className="text-sm font-semibold tracking-tight">One bad quarter</span>
            : <Link to="/" className="text-sm font-semibold tracking-tight">SuReSuite</Link>}
          <div className="flex min-w-0 items-center gap-2">
            <ChapterTracker lit={chaptersLit(section, pb.week)} week={pb.week} onStep={pb.seek} />
            <Button asChild size="sm" variant="outline" className="min-h-11 shrink-0 md:min-h-0">
              <a href="#setup" onClick={() => setSetupOpen(true)}>Run it yourself</a>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1152px] px-5 md:px-6">
        {/* ── 1. The threat ─────────────────────────────────────────────── */}
        <section id="threat" aria-labelledby="threat-title" className="py-10 md:py-14">
          <p className="text-xs text-muted-foreground">A demonstration of SuReSuite{"\u2019"}s planning agents</p>
          <h1 id="threat-title" className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">One bad quarter</h1>
          <p className="mt-4 max-w-[68ch] text-lg leading-relaxed text-foreground/80">
            A mid-sized manufacturer makes three products from parts bought from five suppliers, and sells to three
            customers. Customer {e.surge.customer} is the one it cannot afford to let down. Nobody in the company knows
            what the next quarter holds.
          </p>
          <div className="mt-8 grid grid-cols-1 items-start gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <NetworkPicture week={pb.week ?? e.outage.from_week} />
            <div className="flex min-w-0 flex-col gap-3">
              <h2 className="text-base font-semibold">What is coming, and when the company could know</h2>
              <QuarterTimeline week={pb.week} />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Two warnings arrive first. Then Supplier {e.outage.supplier} stops for {e.outage.weeks} weeks, a rival
                buyer takes the backup supplier{"\u2019"}s spare capacity, and four weeks later the key customer orders{" "}
                {SURGE_MORE} more.
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-md border border-border p-5 md:p-6">
            <h2 className="text-xl font-semibold tracking-tight">Without help, the company keeps its usual plan</h2>
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
              <BigNumber tone="trouble" value={pct(headline.usual.fill)}
                label="of orders filled. More than a quarter of what customers asked for is not delivered." />
              <BigNumber tone="trouble" value={money(headline.usual.lostSales)}
                label={`of sales lost, out of a net revenue of ${money(headline.usual.netRevenue)}.`} />
              <BigNumber tone="trouble" value={pct(headline.usual.keyFill)}
                label={`of customer ${e.surge.customer}\u2019s orders filled. The most important customer is left short too.`} />
            </div>
            <div className="mt-6">
              <h3 className="text-sm font-medium">
                Orders filled each week under the usual plan: deliveries collapse a few weeks after Supplier {e.outage.supplier} stops
              </h3>
              <FillChart arms={["static"]} who="all" upTo={null} height={220} />
            </div>
          </div>
          <div className="mt-4"><Provenance /></div>
        </section>

        {/* ── 2. The four acts ──────────────────────────────────────────── */}
        <Section id="acts" kicker="With the agents" title="Four steps and one rule keep the quarter"
          lead={<>Each department has an agent: procurement, production, logistics, sales and finance, with a risk manager,
            a network analyst and a planning lead. Each supplier and each customer has one too, with its own interests.
            They talk every week. Press play to follow the quarter, or read the steps in any order.</>}>
          <div className="sticky top-14 z-30 -mx-5 border-y border-border bg-background/95 px-5 py-2 backdrop-blur md:mx-0 md:rounded-md md:border md:px-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Play the quarter">
              <Button type="button" size="sm" className="min-h-11 gap-1.5 md:min-h-0"
                aria-label={pb.playing ? "Pause" : pb.reducedMotion ? "Start at the first week" : "Play the quarter"}
                onClick={pb.playing ? pb.pause : pb.play}>
                {pb.playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                {pb.playing ? "Pause" : pb.reducedMotion ? "Start" : "Play"}
              </Button>
              <Button type="button" size="sm" variant="outline" className="min-h-11 min-w-11 px-2 md:min-h-0 md:min-w-0"
                aria-label="Previous step" onClick={() => pb.step(-1)}>
                <SkipBack className="h-4 w-4" aria-hidden />
              </Button>
              <Button type="button" size="sm" variant="outline" className="min-h-11 min-w-11 px-2 md:min-h-0 md:min-w-0"
                aria-label="Next step" onClick={() => pb.step(1)}>
                <SkipForward className="h-4 w-4" aria-hidden />
              </Button>
              <Button type="button" size="sm" variant="ghost" className="min-h-11 md:min-h-0"
                disabled={pb.week === null} onClick={pb.showAll}>
                Show everything
              </Button>
              <p className="ml-auto text-sm tabular-nums" aria-live="polite">
                {pb.week === null
                  ? `Showing the whole quarter, weeks ${STORY_WEEKS.from}\u2013${STORY_WEEKS.to}`
                  : `Week ${pb.week}${litAct ? ` \u00b7 ${ACT_LABELS[litAct].title}` : " \u00b7 before the first step"}`}
              </p>
            </div>
            {pb.reducedMotion && (
              <p className="mt-1 text-xs text-muted-foreground">
                Your device asks for less motion, so nothing moves on its own: use the step buttons.
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h3 className="max-w-[60ch] text-sm font-medium">
                {who === "all"
                  ? `With the agents the line of orders filled barely moves while Supplier ${e.outage.supplier} is down`
                  : `Customer ${e.surge.customer} is served almost in full, even while it orders ${SURGE_MORE} more`}
              </h3>
              <WhoToggle who={who} onChange={setWho} />
            </div>
            <FillChart arms={["static", "tower"]} who={who} upTo={pb.week} />
          </div>

          <div className="mt-6">
            <ActCards trace={recordedTrace} week={pb.week} litAct={litAct}
              onOpen={(act, week) => setOpen({ act, week })} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            The messages are from one recorded run, number {recordedRun.replication} of {recordedRun.ofReplications}: the
            one closest to the average. In that run {pct(recordedRun.result.fill)} of orders were filled. The numbers
            on the cards are averages over all {recordedRun.ofReplications} runs.
          </p>

          <div id="kinds" className="mt-10 flex flex-col gap-4 scroll-mt-20">
            <div>
              <h3 className="text-xl font-semibold tracking-tight">Two kinds of agents: think slowly, act fast</h3>
              <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                Not every agent is a language model. An agent reasons with an LLM where the input is unclear or the
                choice is a judgement, made rarely. It follows fixed rules where the work is arithmetic, repeated
                every week, and must spend money the same way every time. Every number in the steps above comes
                from the agents that follow fixed rules.
              </p>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3" aria-label="The agents, by kind">
              {AGENT_KINDS.map((a) => (
                <li key={a.agents} data-kind={a.kind}
                  className={`flex flex-col gap-1 rounded-md border p-3 ${a.kind === "judgement" ? "border-foreground" : "border-border"}`}>
                  <p className="text-sm font-semibold">{a.agents}</p>
                  <p className="text-xs text-muted-foreground">{KIND_WORDS[a.kind]}, {a.when}</p>
                  <p className="text-sm leading-relaxed">{a.why}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <h4 className="text-base font-semibold">
                The thinking moments: weeks {strategist.moments.join(" and ")}
              </h4>
              <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                The LLM proposes, the simulator disposes. A strategy is chosen from a fixed menu of settings, never
                a quantity, and it is tested in the simulator against the rules{"\u2019"} own plan before it is used.
                If it scores worse, the rules{"\u2019"} plan stays.
              </p>
              {strategist.fixture && (
                <p className="max-w-[70ch] rounded-md border border-foreground p-3 text-sm font-medium" data-testid="llm-example-note">
                  {EXAMPLE_LABEL}. No language model has been asked yet: the three answers below were written by
                  hand to show how a judgement is recorded and tested. They are not a result.
                </p>
              )}
              <ol className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
                {JUDGEMENTS.map((j) => (
                  <li key={j.id} className="list-none">
                    <ol className="m-0 p-0"><JudgementRow j={j} /></ol>
                    <p className="px-3 pb-1.5 text-[11px] text-muted-foreground">Week {j.week}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Section>

        {/* ── 3. The result ─────────────────────────────────────────────── */}
        <Section id="result" kicker="The result" title="Almost every order kept, and the key customer served"
          lead={<>The same quarter, the same demand and the same trouble, lived two ways. Every cost of protecting the
            company is already taken off: safety stock, booking fees, price premiums, overtime, discounts.</>}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <BigNumber tone="agents" value={signedMoney(headline.gain.mean)}
              label={`net revenue against the usual plan (${plusMinusMoney(headline.gain.half_width)}), which is +${GAIN_SHARE}.`} />
            <BigNumber tone="agents" value={pct(headline.tower.fill)}
              label={`of orders filled, up from ${pct(headline.usual.fill)}: ${points(headline.fillGain.mean).slice(1)} points more.`} />
            <BigNumber tone="agents" value={pct(headline.tower.keyFill)}
              label={`of customer ${e.surge.customer}\u2019s orders filled. Lost sales fall from ${money(headline.usual.lostSales)} to ${money(headline.tower.lostSales)}.`} />
          </div>
          <div className="mt-8">
            <h3 className="text-base font-semibold">One step at a time: what each addition was worth</h3>
            <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">
              Each row adds one thing to the row above it, so the difference between two rows is the value of that
              one thing. Against the earlier agents alone, the full set cuts lost sales by another{" "}
              {money(Math.abs(headline.lostSalesVsEarlier.mean))}.
            </p>
            <div className="mt-4"><ResultLadder /></div>
          </div>
          <div className="mt-4"><Provenance /></div>
        </Section>

        {/* ── 4. The sceptic's questions ────────────────────────────────── */}
        <Section id="questions" kicker="Four fair questions" title="What a sceptical director will ask">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
            <article className="flex flex-col gap-3 rounded-md border border-border p-4">
              <h3 className="text-base font-semibold">{"\u201c"}Is it just spending more money?{"\u201d"}</h3>
              <p className="text-sm leading-relaxed">
                No. With the same {money(SAME_MONEY.budget)}, protecting what the stress test ranks first fills{" "}
                {pct(SAME_MONEY.nexus.fill.mean)} of orders; protecting the biggest spend first fills{" "}
                {pct(SAME_MONEY.volume.fill.mean)}. That is {signedMoney(SAME_MONEY.d_net_revenue.mean)} net revenue
                from the same money, aimed differently.
              </p>
              <BudgetCompare />
            </article>
            <article className="flex flex-col gap-3 rounded-md border border-border p-4">
              <h3 className="text-base font-semibold">{"\u201c"}What if the warning is wrong?{"\u201d"}</h3>
              <p className="text-sm leading-relaxed">
                Then preparing costs nothing. Against the earlier agents, the full set still earns slightly more when
                both warnings come and nothing happens, and in a quarter with no trouble at all.
              </p>
              <dl className="flex flex-col gap-3">
                {[[falseAlarm, "A false alarm: both warnings, no trouble"], [calm, "A calm quarter: no warning, no trouble"]].map(([w, label]) => {
                  const ww = w as typeof falseAlarm;
                  return (
                    <div key={ww.key} className="border-l-2 pl-3" style={{ borderColor: STORY_COLORS.agents }}>
                      <dt className="text-xs text-muted-foreground">{label as string}</dt>
                      <dd className="text-lg font-semibold tabular-nums">{stepWords(ww.d_net_revenue)}</dd>
                      <dd className="text-xs text-muted-foreground">
                        net revenue; {pct(ww.fill.control_tower.mean)} of orders filled against {pct(ww.fill.v1_agents.mean)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </article>
            <article className="flex flex-col gap-3 rounded-md border border-border p-4">
              <h3 className="text-base font-semibold">{"\u201c"}Why should I trust a plan from software?{"\u201d"}</h3>
              <p className="text-sm leading-relaxed">
                Because every weekly plan was tested in the simulator before it was used: about{" "}
                {about(arm("tower").activity!.rehearsals)} tests per run, and about{" "}
                {about(arm("tower").activity!.plans_switched)} times the test changed the plan. And because every
                step is written down as a conversation a person can read: who asked whom, for what, and what finance
                said.
              </p>
              <div className="mt-auto">
                <Button type="button" variant="outline" size="sm" className="min-h-11 md:min-h-0"
                  onClick={() => setOpen({ act: "rehearse", week: e.outage.from_week })}>
                  Read the tests the agents ran
                </Button>
              </div>
            </article>
            <article className="flex flex-col gap-3 rounded-md border border-border p-4">
              <h3 className="text-base font-semibold">{"\u201c"}Why not let an LLM run everything?{"\u201d"}</h3>
              <p className="text-sm leading-relaxed">
                Because spending money and making promises to customers must be exact, repeatable and open to
                audit. An LLM can never cause a bad action on its own.
              </p>
              <ol className="flex flex-col gap-2" aria-label="Three layers">
                {[["The LLM thinks", "What matters now: the strategy, from a fixed menu. At a few moments."],
                  ["The rules act", "How much: every quantity, bid and order move. Every week."],
                  ["The simulator checks", "Every plan is tested before it is used."]].map(([name, what], i) => (
                  <li key={name} className="flex items-baseline gap-3 rounded-md border border-border px-3 py-2">
                    <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="flex flex-col">
                      <span className="text-sm font-semibold">{name}</span>
                      <span className="text-xs text-muted-foreground">{what}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-auto">
                <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-0">
                  <a href="#kinds">See which agents think and which calculate</a>
                </Button>
              </div>
            </article>
          </div>
        </Section>

        {/* ── 5. How it works / set it up ───────────────────────────────── */}
        <section id="setup" aria-labelledby="setup-title" className="scroll-mt-20 border-t border-border py-10 md:py-14">
          <Collapsible open={setupOpen} onOpenChange={setSetupOpen}>
            <CollapsibleTrigger asChild>
              <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
                <span>
                  <span className="block text-xs text-muted-foreground">For someone who asks how to set this up</span>
                  <span id="setup-title" className="mt-1 block text-2xl font-semibold tracking-tight md:text-3xl">
                    How it works, and how to run it yourself
                  </span>
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${setupOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-6 flex flex-col gap-8">
                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">Who talks to whom</h3>
                  <RosterDiagram />
                  <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
                    The company{"\u2019"}s agents only know what the company could know. Supplier and customer agents
                    keep their own facts to themselves, as real ones do, and answer when asked.
                  </p>
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">Set it up for your own company</h3>
                  <p className="max-w-[68ch] text-sm leading-relaxed">
                    In the Simulation Lab, open a scenario and the panel {"\u201c"}Agents that plan together{"\u201d"}. One
                    button turns every step on; you choose the key customers, the preparation budget and what to
                    protect first. A second button builds the same seven-step comparison on your own network.
                  </p>
                  <div>
                    <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-0">
                      <Link to="/simulation-lab">Open the Simulation Lab</Link>
                    </Button>
                  </div>
                </div>
                <Suspense fallback={<p className="text-sm text-muted-foreground">Loading{"\u2026"}</p>}>
                  <ReplayPanel />
                </Suspense>
                <div className="flex flex-col gap-2">
                  <h3 className="text-base font-semibold">What this does not show</h3>
                  <ul className="max-w-[72ch] list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
                    <li>One small, invented network. It shows how the agents work, not how much a real company would save.</li>
                    <li>The rival buyer exists only when the agents are on, so the usual plan never meets it.</li>
                    <li>How flexible customers are about dates is an assumption of the scenario.</li>
                    <li>Discounts and fees are counted inside the cost of protecting the company, not on a line of their own.</li>
                  </ul>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1152px] flex-col gap-1 px-5 py-6 md:px-6">
          <Provenance />
          <p className="text-xs text-muted-foreground">
            Every number on this page is read from the study{"\u2019"}s own output and checked against it on every change.
          </p>
        </div>
      </footer>

      <Dialog open={open !== null} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto p-4 md:p-6">
          <DialogHeader>
            <DialogTitle>{open ? `${STORY_ACTS.find((a) => a.act === open.act)?.title ?? ACT_LABELS[open.act].title}: the agents\u2019 conversation` : ""}</DialogTitle>
            <DialogDescription>
              Recorded run {recordedRun.replication} of {recordedRun.ofReplications}, weeks {recordedRun.weeksKept.from}
              {"\u2013"}{recordedRun.weeksKept.to}. Each line is one record of the simulator, from the run in which
              every agent follows fixed rules. The entries marked {"\u201c"}judgement{"\u201d"} are added from the
              LLM strategist{"\u2019"}s study{strategist.fixture ? `; they are examples (${EXAMPLE_LABEL.toLowerCase()})` : ""}.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <ConversationView trace={recordedTrace} status="ready" repCountTarget={1}
              initialAct={open.act} initialWeek={open.week} judgements={JUDGEMENTS} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
