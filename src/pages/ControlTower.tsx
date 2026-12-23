// The SC Resilience Control Tower: the home of the planning agents
// (docs/design/control-tower-page.md). One company and one quarter, lived twice.
//
// Public, like the story it replaces: it reads the study's committed files and
// nothing else, so it works with no account and no database. A signed-in user
// gets the app's own frame around it.

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageLayout } from "@/components/shared";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { PageHeader } from "@/components/shared/PageHeader";
import { HDR_OUTLINE_BUTTON } from "@/components/shared/headerControls";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { ConversationView } from "@/components/sim/AgentConversation";
import GuidedStory from "@/components/tower/GuidedStory";
import Overview from "@/components/tower/Overview";
import CasePrepareReact from "@/components/tower/CasePrepareReact";
import CaseSense from "@/components/tower/CaseSense";
import CasePlan from "@/components/tower/CasePlan";
import { AgentCard, type Draft } from "@/components/tower/AgentCard";
import { RECORDED_SETTINGS, towerCase } from "@/lib/sim/towerCases";
import { towerStep } from "@/lib/sim/towerSteps";
import { ResultLadder } from "@/components/demo/story/StoryCharts";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import { ACT_LABELS, type Act } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { JUDGEMENTS } from "@/lib/sim/demoJudgements";
import { HONEST_LIMIT, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { CHAPTERS, stepAtWeek, type ChapterId } from "@/lib/sim/storyChapters";
import { moments } from "@/lib/sim/towerReplay";
import { lazyChunk } from "@/lib/lazyChunk";
import ResilienceStory from "./ResilienceStory";

// Only "Your company" reads a project, so only it loads the hooks that do.
const YourCompany = lazyChunk(() => import("@/components/tower/YourCompany"));

type View = "quarter" | "company" | "story";

/** Where we are: the six steps as a progress rail, the current one marked. Also the video's tracker. */
// Only a signed-in user has projects, so only then load the hooks that read them.
const HeaderProject = lazyChunk(() => import("@/components/tower/HeaderProject"));

function ChapterStrip({ at, onStep }: { at: ChapterId; onStep: (id: ChapterId) => void }) {
  const now = CHAPTERS.findIndex((c) => c.id === at);
  return (
    <nav aria-label="Where you are in the quarter" data-testid="chapter-strip" className="-mb-7 md:mb-0">
      <ol className="grid grid-cols-6 gap-1 md:gap-1.5">
        {CHAPTERS.map((c, n) => (
          <li key={c.id} className="min-w-0">
            <button type="button" aria-current={c.id === at ? "step" : undefined} data-chapter={c.id} onClick={() => onStep(c.id)}
              className="flex min-h-11 w-full flex-col justify-start gap-1.5 text-left md:min-h-0">
              <span aria-hidden className={cn("w-full rounded-sm", n === now ? "h-1 bg-foreground" : n < now ? "h-1 bg-[hsl(var(--gray-400))]" : "h-1 bg-[var(--hair-rule)]")} />
              <span className={cn("hidden truncate text-xs md:block", n === now ? "font-semibold text-foreground" : "text-muted-foreground")}>{c.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The result first: one number, then money and the key customer, then why. */
function Result({ onOpen, onStep }: { onOpen: (act: Act, week: number) => void; onStep: (id: ChapterId) => void }) {
  const three = useMemo(() => {
    const all = moments(recordedTrace);
    return (["prepare", "respond", "recover"] as Act[]).map((a) => all.find((m) => m.act === a)).filter((m) => m !== undefined);
  }, []);
  const [open, setOpen] = useState(false);
  return (
    <section id="result" aria-labelledby="result-title" data-screen="result" className="flex flex-col gap-5 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:gap-6 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="result-title" className="text-xl font-semibold tracking-tight md:text-[26px]">
          <span className="text-muted-foreground">The same quarter,</span> two outcomes.
        </h2>
        <Button variant="outline" className="min-h-11 md:h-9 md:min-h-0" onClick={() => onStep("recover")} data-testid="step-back">Back</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="flex flex-col gap-1 rounded-sm bg-foreground p-4 text-background md:p-6">
          <span className="text-sm opacity-90">Orders delivered on time</span>
          <span className="whitespace-nowrap text-3xl font-semibold tabular-nums tracking-tight md:text-5xl" data-testid="before-after">
            <span className="opacity-60">{pct(headline.usual.fill)}</span>
            <span className="mx-2 opacity-60 md:mx-3" aria-label="becomes">{"\u2192"}</span>
            <span>{pct(headline.tower.fill)}</span>
          </span>
        </div>
        <div className="flex flex-col justify-end gap-1 rounded-sm border border-[var(--hair-border)] p-4 md:p-6">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{signedMoney(headline.gain.mean)}</span>
          <span className="text-sm text-muted-foreground">net revenue, after every cost</span>
        </div>
        <div className="flex flex-col justify-end gap-1 rounded-sm border border-[var(--hair-border)] p-4 md:p-6">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{pct(headline.tower.keyFill)}</span>
          <span className="text-sm text-muted-foreground">{"of the key customer\u2019s orders"}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">Three decisions that mattered</h3>
        <ol className="flex flex-col divide-y divide-[var(--hair-divider)] rounded-sm border border-[var(--hair-border)]">
          {three.map((m) => (
            <li key={`${m.week}-${m.label}`}>
              <button type="button" data-decision={m.act} onClick={() => onOpen(m.act, m.week)}
                className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50">
                <span className="w-20 shrink-0 rounded-sm border border-foreground px-2 py-0.5 text-center text-[11px] font-semibold uppercase tracking-wide">
                  {STORY_ACTS.find((x) => x.act === m.act)?.title}
                </span>
                <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{`Week ${m.week}`}</span>
                <span className="min-w-0 flex-1">{m.entry.kind === "message" ? messageSentence(m.entry) : outcomeSentence(m.entry)}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button type="button" className="flex min-h-11 items-center gap-2 text-sm font-medium" data-testid="compare-steps">
            Compare step by step
            <ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent><div className="pt-2"><ResultLadder /></div></CollapsibleContent>
      </Collapsible>
    </section>
  );
}

function Quarter() {
  const [q, setQ] = useSearchParams();
  const step = towerStep(q.get("step"));
  const [open, setOpen] = useState<{ act: Act; week: number } | null>(null);
  const onStep = useCallback((id: ChapterId) => {
    setQ({ step: id }, { replace: true });
    window.scrollTo?.({ top: 0 });
  }, [setQ]);
  // The recorder's handle, as on the story (scripts/demo_video): it goes where a visitor clicks.
  useEffect(() => {
    const w = window as unknown as { __controlTower?: unknown };
    w.__controlTower = { step: onStep, seek: (week: number) => onStep(stepAtWeek(week)), showAll: () => onStep("result") };
    return () => { delete w.__controlTower; };
  }, [onStep]);
  const openAt = (act: Act, week: number) => setOpen({ act, week });
  return (
    <>
      <ChapterStrip at={step.id} onStep={onStep} />
      {step.id === "result" ? <Result onOpen={openAt} onStep={onStep} /> : <GuidedStory step={step} onStep={onStep} onOpen={openAt} />}
      <p className="text-xs leading-relaxed text-muted-foreground" data-provenance>
        Replayed from the study, not a live run: averages of {study.replications} runs, seed {study.seed}, engine{" "}
        {study.engine_version}. The decisions are run {recordedRun.replication} of {recordedRun.ofReplications}.{" "}
        {HONEST_LIMIT}
      </p>
      <Dialog open={open !== null} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto p-4 md:p-6">
          <DialogHeader>
            <DialogTitle>
              {open ? `${STORY_ACTS.find((x) => x.act === open.act)?.title ?? ACT_LABELS[open.act].title}: the conversation` : ""}
            </DialogTitle>
            <DialogDescription>
              Recorded run {recordedRun.replication} of {recordedRun.ofReplications}, replayed. Every agent in it follows fixed rules.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <ConversationView trace={recordedTrace} status="ready" repCountTarget={1}
              initialAct={open.act} initialWeek={open.week} judgements={JUDGEMENTS} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The cockpit and its use cases. The agent card is shared: an agent is the same wherever it is clicked. */
function Tower() {
  const [q] = useSearchParams();
  const uc = towerCase(q.get("case"));
  const [agent, setAgent] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [minds, setMinds] = useState<Record<string, "rules" | "judgement">>({});
  const changed = Object.keys(draft).length > 0 || Object.values(minds).some((m) => m === "judgement");
  return (
    <>
      {uc?.built ? (
        <>
          <Link to="/control-tower" className="flex min-h-11 items-center gap-1 self-start text-[13px] text-muted-foreground hover:text-foreground md:min-h-0" data-testid="to-overview">
            <ArrowLeft className="h-4 w-4" aria-hidden />Overview
          </Link>
          {uc.id === "sense" ? <CaseSense onAgent={setAgent} changed={changed} settings={draft} /> : uc.id === "plan" ? <CasePlan onAgent={setAgent} changed={changed} settings={draft} /> : <CasePrepareReact onAgent={setAgent} changed={changed} settings={draft} />}
        </>
      ) : <Overview onAgent={setAgent} />}
      <AgentCard agent={agent} onClose={() => setAgent(null)} recorded={RECORDED_SETTINGS} draft={draft} onDraft={setDraft}
        minds={minds} onMind={(a, k) => setMinds({ ...minds, [a]: k })} />
    </>
  );
}

function Body() {
  const [q, setQ] = useSearchParams();
  const asked = q.get("view");
  const view: View = asked === "story" ? "story" : asked === "company" ? "company" : "quarter";
  const { user, demo } = useAuth();
  useEffect(() => {
    const previous = document.title;
    document.title = "Control Tower \u00b7 SuReSuite";
    return () => { document.title = previous; };
  }, []);
  const tabs: [View, string][] = [["quarter", "Overview"], ["company", "Your company"], ["story", "How it works"]];
  const phone = useIsMobile();
  const tabRow = (
    <div role="tablist" aria-label="View" className="flex items-center gap-0.5 rounded-[5px] border border-border bg-background p-[3px] md:h-9">
      {tabs.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={view === k} data-view={k}
          onClick={() => setQ(k === "quarter" ? {} : { view: k }, { replace: true })}
          className={cn("whitespace-nowrap rounded-[3px] px-2.5 text-[12px] font-medium md:h-7",
            view === k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
          {label}
        </button>
      ))}
    </div>
  );
  return (
    <div className="min-h-dvh bg-[hsl(var(--surface-sunken))] text-foreground" data-testid="control-tower">
      {/* The product's own header, as on every other page: title, then page controls, the project select, the primary link. */}
      <div className="px-[clamp(0.75rem,4vw,1.125rem)] pt-4 md:px-12 md:pt-6 [&>div]:mb-0">
        <PageHeader title="SC Resilience Control Tower" rightContent={
          <>
            {!phone && tabRow}
            {user && !demo && <Suspense fallback={null}><HeaderProject /></Suspense>}
            {user && !demo && (
              <Button asChild variant="outline" className={cn("hidden h-11 md:inline-flex", HDR_OUTLINE_BUTTON)}>
                <Link to="/simulation-lab">Open the Lab</Link>
              </Button>
            )}
            {!user && (
              <Button asChild variant="outline" className={cn("hidden h-11 md:inline-flex", HDR_OUTLINE_BUTTON)}>
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </>
        } />
      </div>
      {/* On a phone the header keeps the title and the project; the views get their own row. */}
      {phone && <div className="flex px-[clamp(0.75rem,4vw,1.125rem)] pt-3 [&>div]:w-full [&_button]:min-h-11 [&_button]:flex-1">{tabRow}</div>}
      {view === "quarter" ? (
        <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-4 px-4 py-4 md:px-8 md:py-5">{q.get("step") ? <Quarter /> : <Tower />}</main>
      ) : view === "company" ? (
        <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 py-6 md:px-8">
          <section data-screen="company" aria-labelledby="company-title" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="company-title" className="text-2xl font-semibold tracking-tight md:text-3xl">Your company</h2>
              <p className="text-sm text-muted-foreground">Three decisions. Everything else is preset.</p>
            </div>
            <Suspense fallback={<p className="text-sm text-muted-foreground">{"Loading\u2026"}</p>}><YourCompany /></Suspense>
          </section>
        </main>
      ) : (
        <ResilienceStory embedded />
      )}
    </div>
  );
}

export default function ControlTower({ isCollapsed, setIsCollapsed }: { isCollapsed: boolean; setIsCollapsed: (v: boolean) => void }) {
  const { user } = useAuth();
  if (!user) return <Body />;
  return <PageLayout isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed}><Body /></PageLayout>;
}
