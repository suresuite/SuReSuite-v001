// The SC Resilience Control Tower: the home of the planning agents
// (docs/design/control-tower-page.md). One company and one quarter, lived twice.
//
// Public, like the story it replaces: it reads the study's committed files and
// nothing else, so it works with no account and no database. A signed-in user
// gets the app's own frame around it.

import { Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageLayout } from "@/components/shared";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { ConversationView } from "@/components/sim/AgentConversation";
import TwinReplay from "@/components/tower/TwinReplay";
import { ResultLadder } from "@/components/demo/story/StoryCharts";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import { usePlayback } from "@/components/demo/story/usePlayback";
import { ACT_LABELS, type Act } from "@/lib/sim/decisionTrace";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { JUDGEMENTS } from "@/lib/sim/demoJudgements";
import { HONEST_LIMIT, headline, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { recordedRun, recordedTrace } from "@/lib/sim/demoStoryTrace";
import { CHAPTERS, stepAtWeek, firstWeekOf, type ChapterId } from "@/lib/sim/storyChapters";
import { ORDER_WEEKS, moments } from "@/lib/sim/towerReplay";
import { lazyChunk } from "@/lib/lazyChunk";
import ResilienceStory from "./ResilienceStory";

// Only "Your company" reads a project, so only it loads the hooks that do.
const YourCompany = lazyChunk(() => import("@/components/tower/YourCompany"));

type View = "quarter" | "company" | "story";

/** Where we are: the six chapters, the current one marked. Also the video's tracker. */
function ChapterStrip({ at, week, onStep }: { at: ChapterId; week: number | null; onStep: (id: ChapterId) => void }) {
  const current = CHAPTERS.find((c) => c.id === at)!;
  return (
    <nav aria-label="Where you are in the quarter" data-testid="chapter-strip" className="flex min-w-0 items-center gap-2 text-sm">
      <p className="truncate md:hidden" aria-live="polite">
        <span className="font-medium">{current.label}</span>
        {week !== null && <span className="text-muted-foreground">{` \u00b7 Week ${week}`}</span>}
      </p>
      <ol className="hidden items-center md:flex">
        {CHAPTERS.map((c, n) => {
          const done = CHAPTERS.findIndex((x) => x.id === at) > n;
          return (
            <li key={c.id} className="flex items-center">
              {n > 0 && <span aria-hidden className={cn("h-0.5 w-5", done || c.id === at ? "bg-foreground" : "bg-border")} />}
              <button type="button" aria-current={c.id === at ? "step" : undefined} data-chapter={c.id}
                onClick={() => onStep(c.id)}
                className={cn("whitespace-nowrap rounded-full border px-3 py-1 text-[13px]",
                  c.id === at ? "border-foreground bg-foreground font-medium text-background"
                    : done ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                {c.label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The result first: one number, then money and the key customer, then why. */
function Result({ onOpen }: { onOpen: (act: Act, week: number) => void }) {
  const three = useMemo(() => {
    const all = moments(recordedTrace);
    return (["prepare", "respond", "recover"] as Act[]).map((a) => all.find((m) => m.act === a)).filter((m) => m !== undefined);
  }, []);
  const [open, setOpen] = useState(false);
  return (
    <section id="result" aria-labelledby="result-title" data-screen="result" className="flex scroll-mt-20 flex-col gap-6 border-t border-border pt-8">
      <h2 id="result-title" className="text-xl font-semibold tracking-tight md:text-2xl">The result</h2>
      <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="flex flex-col gap-1 rounded-lg p-4 text-white md:p-6" style={{ background: STORY_COLORS.agents }}>
          <span className="text-sm opacity-90">Orders delivered on time</span>
          <span className="whitespace-nowrap text-3xl font-semibold tabular-nums tracking-tight md:text-5xl" data-testid="before-after">
            <span className="opacity-60">{pct(headline.usual.fill)}</span>
            <span className="mx-2 opacity-60 md:mx-3" aria-label="becomes">{"\u2192"}</span>
            <span>{pct(headline.tower.fill)}</span>
          </span>
        </div>
        <div className="flex flex-col justify-end gap-1 rounded-lg border border-border p-4 md:p-6">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{signedMoney(headline.gain.mean)}</span>
          <span className="text-sm text-muted-foreground">net revenue, after every cost</span>
        </div>
        <div className="flex flex-col justify-end gap-1 rounded-lg border border-border p-4 md:p-6">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{pct(headline.tower.keyFill)}</span>
          <span className="text-sm text-muted-foreground">{"of the key customer\u2019s orders"}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">Three decisions that mattered</h3>
        <ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {three.map((m) => (
            <li key={`${m.week}-${m.label}`}>
              <button type="button" data-decision={m.act} onClick={() => onOpen(m.act, m.week)}
                className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50">
                <span className="w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold text-white" style={{ background: STORY_COLORS.agents }}>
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
  const pb = usePlayback(900);
  const [open, setOpen] = useState<{ act: Act; week: number } | null>(null);
  const at: ChapterId = pb.week === null ? "result" : stepAtWeek(pb.week);
  const onStep = (id: ChapterId) => {
    const first = firstWeekOf(id);
    if (first !== null) pb.seek(first);
    else if (id === "problem") pb.seek(study.events.outage.from_week - 1);
    else { pb.showAll(); document.getElementById("result")?.scrollIntoView({ block: "start" }); }
  };
  // The recorder's handle, as on the story (scripts/demo_video): it clicks what a visitor clicks.
  useEffect(() => {
    const w = window as unknown as { __controlTower?: unknown };
    w.__controlTower = { seek: pb.seek, play: pb.play, pause: pb.pause, showAll: pb.showAll };
    return () => { delete w.__controlTower; };
  }, [pb.seek, pb.play, pb.pause, pb.showAll]);
  return (
    <>
      <section data-screen="quarter" aria-labelledby="quarter-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1">
            <h2 id="quarter-title" className="text-2xl font-semibold tracking-tight md:text-3xl">Same storm, two outcomes</h2>
            <p className="text-sm text-muted-foreground">One company, one bad quarter, lived twice. Press play.</p>
          </div>
          <ChapterStrip at={at} week={pb.week} onStep={onStep} />
        </div>
        <TwinReplay pb={pb} onOpen={(act, week) => setOpen({ act, week })} />
        <p className="text-xs leading-relaxed text-muted-foreground" data-provenance>
          Replayed from the study, not a live run: averages of {study.replications} runs, seed {study.seed}, engine{" "}
          {study.engine_version}. The labels on the picture are run {recordedRun.replication} of {recordedRun.ofReplications}.
          Before you press play, the two pictures show week {study.events.surge.from_week + 4}. Line thickness: units ordered from a supplier (average of {ORDER_WEEKS} weeks), share of orders delivered to a customer. {HONEST_LIMIT}
        </p>
      </section>
      <Result onOpen={(act, week) => setOpen({ act, week })} />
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
  const tabs: [View, string][] = [["quarter", "The quarter"], ["company", "Your company"], ["story", "How it works"]];
  return (
    <div className="min-h-dvh bg-background text-foreground" data-testid="control-tower">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 md:px-8">
          <h1 className="text-base font-semibold tracking-tight md:text-lg">SC Resilience Control Tower</h1>
          <div className="flex items-center gap-1">
            <div role="tablist" aria-label="View" className="flex gap-1">
              {tabs.map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={view === k} data-view={k}
                  onClick={() => setQ(k === "quarter" ? {} : { view: k }, { replace: true })}
                  className={cn("min-h-11 whitespace-nowrap rounded-md px-3 text-sm md:min-h-9",
                    view === k ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>
                  {label}
                </button>
              ))}
            </div>
            {user && !demo && (
              <Button asChild size="sm" variant="outline" className="ml-2 hidden md:inline-flex">
                <Link to="/simulation-lab">Open the Lab</Link>
              </Button>
            )}
            {!user && (
              <Button asChild size="sm" variant="outline" className="ml-2 hidden md:inline-flex">
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      {view === "quarter" ? (
        <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 py-6 md:px-8"><Quarter /></main>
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
