// DEVELOPMENT ONLY (registered in App.tsx under import.meta.env.DEV): the two
// directions weighed in docs/design/control-tower-page.md §"Two directions",
// as wireframes on the study's own data. Not a product screen.
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import TwinReplay from "@/components/tower/TwinReplay";
import { ResultLadder } from "@/components/demo/story/StoryCharts";
import { headline, money, pct, signedMoney, study } from "@/lib/sim/demoStory";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { moments } from "@/lib/sim/towerReplay";
import { messageSentence, outcomeSentence } from "@/lib/sim/conversationText";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";

const SITUATIONS = [
  "A supplier is in trouble", "A customer wants more", "Get ready before trouble", "An alert came in", "See how it works",
];
const ACTS = ["Prepare", "Sense", "Respond", "Recover", "Test plans first"];

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground">SC Resilience Control Tower</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
      </header>
      {children}
    </main>
  );
}

function Brief() {
  const key = study.network.customers.find((c) => c.key)!.id;
  return (
    <Shell title="What is happening?">
      <div className="grid gap-2 md:grid-cols-5">
        {SITUATIONS.map((s, i) => (
          <button key={s} type="button" aria-pressed={i === 0}
            className={cn("min-h-11 rounded-lg border p-3 text-left text-sm", i === 0 ? "border-foreground font-medium" : "border-border text-muted-foreground")}>
            {s}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Which supplier?</span>
          <select className="min-h-11 rounded-md border border-border bg-background px-2" defaultValue="A">
            {study.network.suppliers.map((s) => <option key={s.id} value={s.id}>{`Supplier ${s.id}`}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Key customer</span>
          <select className="min-h-11 rounded-md border border-border bg-background px-2" defaultValue={key}>
            {study.network.customers.map((c) => <option key={c.id} value={c.id}>{`Customer ${c.id}`}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Preparation budget</span>
          <input className="min-h-11 rounded-md border border-border bg-background px-2 tabular-nums" defaultValue={money(study.preparedness_budget)} />
        </label>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">The agents may</p>
        <div className="flex flex-wrap gap-2">
          {ACTS.map((a) => (
            <span key={a} className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-foreground px-3 text-sm md:min-h-9">
              <Check className="h-4 w-4" />{a}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Everything else is preset. Fine-tune: 11 settings.</p>
      </div>
      <div><Button className="min-h-11">Run the quarter<ArrowRight className="ml-1.5 h-4 w-4" /></Button></div>
    </Shell>
  );
}

function BriefResult() {
  const three = useMemo(() => moments(recordedTrace).filter((m) => ["prepare", "respond", "recover"].includes(m.act)).slice(0, 3), []);
  return (
    <Shell title="The quarter, with the agents">
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
        <div className="flex flex-col">
          <span className="text-sm text-muted-foreground">Orders delivered on time</span>
          <span className="text-5xl font-semibold tabular-nums tracking-tight md:text-6xl">
            <span style={{ color: STORY_COLORS.usual }}>{pct(headline.usual.fill)}</span>
            <span className="mx-3 text-muted-foreground">{"\u2192"}</span>
            <span>{pct(headline.tower.fill)}</span>
          </span>
        </div>
        <div className="flex flex-col border-l-2 border-border pl-4">
          <span className="text-2xl font-semibold tabular-nums">{signedMoney(headline.gain.mean)}</span>
          <span className="text-sm text-muted-foreground">net revenue, after every cost</span>
        </div>
        <div className="flex flex-col border-l-2 border-border pl-4">
          <span className="text-2xl font-semibold tabular-nums">{pct(headline.tower.keyFill)}</span>
          <span className="text-sm text-muted-foreground">{"of the key customer\u2019s orders"}</span>
        </div>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Three decisions that mattered</h2>
        <ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {three.map((m) => (
            <li key={m.week + m.label} className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm">
              <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{`Week ${m.week}`}</span>
              <span className="min-w-0 flex-1">{m.entry.kind === "message" ? messageSentence(m.entry) : outcomeSentence(m.entry)}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Compare step by step</h2>
        <ResultLadder />
      </section>
      <p className="text-xs text-muted-foreground">Replayed from the study, not a live run. A small invented company.</p>
    </Shell>
  );
}

export default function TowerDirections() {
  const [q] = useSearchParams();
  const d = q.get("d") ?? "a";
  if (d === "b") return q.get("s") === "result" ? <BriefResult /> : <Brief />;
  return (
    <Shell title="Same storm, two outcomes">
      <TwinReplay />
    </Shell>
  );
}
