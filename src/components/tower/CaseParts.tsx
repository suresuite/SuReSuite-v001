import { Suspense, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Download, FileText, Info as InfoIcon, Mail } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { tint } from "@/components/intelligence/piUi";
import { TONE } from "./tone";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { study } from "@/lib/sim/demoStory";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { partyFace } from "@/lib/sim/towerAgents";
import type { LogLine } from "@/lib/sim/towerCases";
import { samePlan } from "@/lib/sim/towerRunView";
import { lazyChunk } from "@/lib/lazyChunk";
import type { LivePlan } from "@/lib/sim/towerLive";
import type { LiveResult } from "@/lib/sim/towerLiveRun";

const LiveEngine = lazyChunk(() => import("./LiveEngine"));

export const Micro = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn("text-[11px] font-medium uppercase tracking-wide text-muted-foreground", className)}>{children}</span>
);

/** A small label on a tint of its colour, for the few things worth marking. */
export function Chip({ tone, children, className }: { tone: string; children: ReactNode; className?: string }) {
  return <span className={cn("w-fit rounded-sm px-1.5 py-0.5 text-[11px] font-semibold", className)} style={{ background: tint(tone, 0.14), color: tone }}>{children}</span>;
}

/** An (i): the explanation a reader may want and most do not need. Opens on click, so it works by touch. */
export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" data-info={label} aria-label={`About: ${label}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground md:h-5 md:w-5">
          <InfoIcon className="h-3.5 w-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 rounded-sm p-3 text-[13px] leading-snug">{children}</PopoverContent>
    </Popover>
  );
}

/** One numbered block of a use case: the same five, in the same order, on every page. */
export function Block({ n, title, aside, children, id }: { n: number; title: string; aside?: ReactNode; children: ReactNode; id: string }) {
  return (
    <section data-block={id} aria-labelledby={`block-${id}`} className="flex flex-col gap-4 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[11px] font-bold tabular-nums text-background" aria-hidden>{n}</span>
        <h3 id={`block-${id}`} className="text-sm font-semibold">{title}</h3>
        {aside && <span className="ml-auto text-xs text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** What the figures rest on, and the one way to run. A replay says that it is one. */
export function RunBar({ stale, log, plan, live, onLive }: { stale: boolean; log: LogLine[]; plan: LivePlan; live: LiveResult | null; onLive: (r: LiveResult | null) => void }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState("");
  const current = live ? samePlan(live.plan, plan) : false;
  const agents = useMemo(() => [...new Set(log.map((l) => l.from))], [log]);
  const shown = who ? log.filter((l) => l.from === who || l.to === who) : log;
  const facts: [string, string][] = [
    ["Data", `Demo project: ${study.network.suppliers.length} suppliers, ${study.network.materials.length} materials, ${study.network.customers.length} customers`],
    ["Baseline", "Traditional planning, no agents"],
    ["Engine", `scsim ${study.engine_version}`],
    ["Runs", `${study.replications}, seed ${study.seed}`],
  ];
  const download = () => {
    const blob = new Blob([JSON.stringify(live ? { live: true, engine: live.engine, seed: live.seed, lines: shown } : { engine: study.engine_version, seed: study.seed, run: recordedRun.replication, lines: shown }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "control-tower-log.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="flex flex-col gap-3" data-testid="run-bar">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col"><dt><Micro>{k}</Micro></dt><dd className="text-[13px]">{v}</dd></div>
          ))}
        </dl>
      </div>
      <Suspense fallback={null}><LiveEngine plan={plan} recorded={!stale} onResult={onLive} /></Suspense>
      {live ? (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-provenance="live-page">
          <Chip tone={TONE.agents}>Live</Chip>This page now shows your live run.
          <Info label="the live run">Agent exchanges, charts, figures and the recommendation are this run{"\u2019"}s. Only the comparison block under the result is a separate recorded study.</Info>
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-provenance>
          <Chip tone={TONE.pending}>Recorded</Chip>The rest of this page shows the recorded run.
          <Info label="the recorded run">Averages of {study.replications} runs; the log is run {recordedRun.replication} of {recordedRun.ofReplications}. Run live computes the same project now, with your inputs, and redraws this page from it.</Info>
        </p>
      )}
      {live && !current && (
        <p role="status" data-testid="stale" className="rounded-sm border border-[var(--brand-red)] px-3 py-2 text-[13px] text-[var(--brand-red)]">
          Your inputs changed since this run. Run again.
        </p>
      )}
      {stale && !live && (
        <p role="status" data-testid="stale" className="rounded-sm border border-[var(--brand-red)] px-3 py-2 text-[13px] text-[var(--brand-red)]">
          Your inputs differ from the recorded run. Run live to compute them.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--hair-divider)] pt-3">
        <button type="button" className="min-h-11 text-sm font-medium underline-offset-2 hover:underline md:min-h-0" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="log-toggle">
          {open ? "Hide the log" : `Show the ${live ? "live " : ""}log (${log.length} lines)`}
        </button>
        {open && (
          <>
            <select aria-label="Filter the log by agent" value={who} onChange={(ev) => setWho(ev.target.value)}
              className="ml-auto h-11 rounded-sm border border-[var(--hair-rule)] bg-card px-2 text-[13px] md:h-8">
              <option value="">All agents</option>
              {agents.map((a) => <option key={a} value={a}>{partyFace(a).label}</option>)}
            </select>
            <Button variant="outline" className="min-h-11 md:h-8 md:min-h-0" onClick={download}><Download className="mr-1.5 h-4 w-4" aria-hidden />Download</Button>
          </>
        )}
      </div>
      {open && (
        <ol className="max-h-80 overflow-y-auto rounded-sm border border-[var(--hair-border)] font-mono text-[12px] leading-relaxed" data-testid="log">
          {shown.map((l, i) => (
            <li key={i} className="grid grid-cols-[3.5rem_1fr] gap-x-3 border-b border-[var(--hair-divider)] px-3 py-1.5 last:border-0 md:grid-cols-[4.5rem_15rem_1fr]">
              <span className="tabular-nums text-muted-foreground">{`wk ${l.week}`}</span>
              <span className="truncate text-muted-foreground">{l.to ? `${partyFace(l.from).label} \u2192 ${partyFace(l.to).label}` : partyFace(l.from).label}</span>
              <span className="col-span-2 md:col-span-1">{l.text}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export const FIELD = "h-11 rounded-sm border border-[var(--hair-rule)] bg-card px-2 text-sm tabular-nums md:h-8";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1"><Micro>{label}</Micro>{children}</label>;
}

/** The top of a use case: what happens, what the agents do, and the one number. */
export function TopBand({ n, name, problem, answer, label, before, after }: { n: number; name: string; problem: string; answer: string; label: string; before: string; after: string }) {
  return (
    <section aria-labelledby="case-title" data-testid="top-band" className="flex flex-col gap-4 rounded-sm border border-[var(--hair-border)] bg-card p-4 md:flex-row md:items-end md:justify-between md:p-6">
      <div className="flex flex-col gap-1.5">
        <Micro>{`Use case ${n} \u00b7 ${name}`}</Micro>
        <div className="max-w-[40rem] text-xl font-semibold leading-snug tracking-tight md:text-[26px]">
          <h2 id="case-title" className="inline text-[length:inherit] font-semibold text-muted-foreground">{problem}</h2>{" "}
          <p className="inline text-foreground">{answer}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col md:items-end">
        <Micro>{label}</Micro>
        <span className="whitespace-nowrap text-3xl font-semibold tabular-nums tracking-tight md:text-[40px] md:leading-none" data-testid="case-number">
          <span className="text-[var(--brand-red)]">{before}</span>
          <span className="mx-2 text-muted-foreground" aria-label="becomes">{"\u2192"}</span>
          <span style={{ color: TONE.agents }}>{after}</span>
        </span>
      </div>
    </section>
  );
}

/** A big figure with its label, for a result. */
export function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-col"><dt><Micro>{label}</Micro></dt>
      <dd className="text-[26px] font-semibold leading-tight tabular-nums" style={strong ? { color: TONE.agents } : undefined}>{value}</dd></div>
  );
}

/** What to do next: the recommendation, then adopt, message, report. Nothing is sent from here. */
export function Actions({ recommend, message, reportName, report }: { recommend: string[]; message: string; reportName: string; report: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([report], { type: "text/markdown" }));
    a.download = reportName;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const B = "min-h-11 md:h-9 md:min-h-0";
  return (
    <>
      <ul className="flex flex-col gap-1.5 text-sm" data-testid="recommendation">
        {recommend.map((r) => <li key={r} className="flex gap-2"><ArrowRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{r}</li>)}
      </ul>
      <div className="flex flex-col gap-2 md:flex-row">
        <Button asChild className={B}><a href="#own-data" data-action="adopt">Adopt for next cycle</a></Button>
        <Button variant="outline" className={B} onClick={() => setDraft(message)} data-action="message"><Mail className="mr-1.5 h-4 w-4" aria-hidden />Draft a message</Button>
        <Button variant="outline" className={B} onClick={save} data-action="report"><FileText className="mr-1.5 h-4 w-4" aria-hidden />Stakeholder report</Button>
      </div>
      <Dialog open={draft !== null} onOpenChange={(o) => { if (!o) setDraft(null); }}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-2xl p-4 md:p-6">
          <DialogHeader><DialogTitle>Draft message</DialogTitle><DialogDescription>Edit and copy. Nothing is sent from here.</DialogDescription></DialogHeader>
          <Textarea value={draft ?? ""} onChange={(ev) => setDraft(ev.target.value)} rows={12} className="text-sm" aria-label="Message" />
          <Button className={cn(B, "self-end")} onClick={() => { void navigator.clipboard?.writeText(draft ?? ""); }}>Copy</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** A heading for one phase of how the agents work. */
export function Phase({ name, when, ask }: { name: string; when: string; ask: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3"><span className="text-sm font-semibold">{name}</span><Micro>{when}</Micro>
      <span className="text-[13px] text-muted-foreground">{ask}</span></div>
  );
}
