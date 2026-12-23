import { useMemo, useState, type ReactNode } from "react";
import { Download, Info as InfoIcon, Play } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { tint } from "@/components/intelligence/piUi";
import { TONE } from "./tone";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { study } from "@/lib/sim/demoStory";
import { recordedRun } from "@/lib/sim/demoStoryTrace";
import { partyFace } from "@/lib/sim/towerAgents";
import type { LogLine } from "@/lib/sim/towerCases";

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
export function RunBar({ stale, log, onRan }: { stale: boolean; log: LogLine[]; onRan?: () => void }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState("");
  const agents = useMemo(() => [...new Set(log.map((l) => l.from))], [log]);
  const shown = who ? log.filter((l) => l.from === who || l.to === who) : log;
  const facts: [string, string][] = [
    ["Data", `Demo network: ${study.network.products.length} products, ${study.network.suppliers.length} suppliers, ${study.network.customers.length} customers`],
    ["Baseline", "Usual plan, no agents"],
    ["Engine", `scsim ${study.engine_version}`],
    ["Runs", `${study.replications}, seed ${study.seed}`],
  ];
  const download = () => {
    const blob = new Blob([JSON.stringify({ engine: study.engine_version, seed: study.seed, run: recordedRun.replication, lines: shown }, null, 2)], { type: "application/json" });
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
        <Button className="min-h-11 md:h-9 md:min-h-0" data-testid="run" onClick={() => { setOpen(true); onRan?.(); }}>
          <Play className="mr-1.5 h-4 w-4" aria-hidden />Replay run
        </Button>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-provenance>
        <Chip tone={TONE.pending}>Replay</Chip>Replayed from the study, not a live run.
        <Info label="the replay">Averages of {study.replications} runs; the log is run {recordedRun.replication} of {recordedRun.ofReplications}. A live run on your own data needs a signed-in project.</Info>
      </p>
      {stale && (
        <p role="status" data-testid="stale" className="rounded-sm border border-[var(--brand-red)] px-3 py-2 text-[13px] text-[var(--brand-red)]">
          Your inputs differ from the recorded run. The figures below are still the recorded ones until a live run is made.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--hair-divider)] pt-3">
        <button type="button" className="min-h-11 text-sm font-medium underline-offset-2 hover:underline md:min-h-0" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="log-toggle">
          {open ? "Hide the log" : `Show the log (${log.length} lines)`}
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
