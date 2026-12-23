import { cn } from "@/lib/utils";
import { partyFace } from "@/lib/sim/towerAgents";
import type { ExchangeLine } from "@/lib/sim/towerSteps";
import { AGENT_ICONS } from "./agentIcons";

/**
 * One party as a light card, read top to bottom: icon, name, job. Ours carry
 * an ink rule on top and open their card; outside parties sit on the canvas.
 * `mind` adds how it decides.
 */
export function AgentBox({ id, note, onOpen, mind, className }: { id: string; note?: string | null; onOpen?: (id: string) => void; mind?: string; className?: string }) {
  const f = partyFace(id);
  const Icon = AGENT_ICONS[f.icon];
  const ai = !!mind && /AI/.test(mind);
  const body = (
    <>
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
        note ? "border-[var(--brand-red)] text-[var(--brand-red)]" : f.ours ? "border-foreground bg-card" : "border-[var(--hair-rule)] bg-card text-muted-foreground")} aria-hidden>
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-col text-left">
        <span className="truncate text-[13px] font-semibold leading-tight">{f.label}</span>
        <span className={cn("truncate text-[11.5px] leading-snug", note ? "font-semibold text-[var(--brand-red)]" : "text-muted-foreground")}>{note ?? f.job}</span>
        {mind && (
          <span className="mt-2 hidden items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground md:flex">
            <span className={cn("h-1.5 w-1.5 rounded-full", ai ? "bg-foreground" : "border border-foreground")} aria-hidden />{mind}
          </span>
        )}
      </span>
    </>
  );
  const box = cn("flex min-h-11 w-full items-center gap-2.5 rounded-sm border p-2.5 md:flex-col md:items-start md:gap-2.5 md:p-3",
    f.ours ? "border-[var(--hair-border)] bg-card shadow-[inset_0_2px_0_0_hsl(var(--foreground))]"
      : cn("bg-transparent", note ? "border-[var(--brand-red)] bg-card" : "border-dashed border-[var(--hair-rule)]"), className);
  return f.ours && onOpen
    ? <button type="button" data-agent={id} onClick={() => onOpen(id)} className={cn(box, "transition-shadow hover:shadow-[inset_0_2px_0_0_hsl(var(--foreground)),var(--shadow-md)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2")} aria-label={`${f.label}: rules and settings`}>{body}</button>
    : <div data-party={id} className={box}>{body}</div>;
}

interface Props {
  lanes: string[];
  lines: ExchangeLine[];
  notes?: Record<string, string>;
  onAgent: (id: string) => void;
}

/**
 * Who talks to whom, left to right: one column per party, one numbered arrow
 * per recorded message, in order. On a phone the arrows become a numbered list.
 */
export function AgentRow({ lanes, lines, notes = {}, onAgent }: Props) {
  const n = lanes.length;
  const at = (id: string) => lanes.indexOf(id);
  const name = (id: string) => partyFace(id).label;
  return (
    <div className="flex flex-col gap-2" data-testid="agent-row">
      <div className="grid grid-cols-2 gap-2 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ "--n": n } as React.CSSProperties}>
        {lanes.map((id) => <AgentBox key={id} id={id} note={notes[id]} onOpen={onAgent} className="md:flex-row md:items-center" />)}
      </div>
      <ol className="relative hidden flex-col md:flex" aria-label="Messages, in order">
        {/* a lifeline under every party */}
        <div className="pointer-events-none absolute inset-0 grid gap-2" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-hidden>
          {lanes.map((id) => <span key={id} className="mx-auto w-px bg-[var(--hair-divider)]" />)}
        </div>
        {lines.map((l, i) => {
          const a = at(l.from);
          const b = at(l.to);
          const right = b > a;
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          return (
            <li key={l.n} data-line={l.n} style={{ animationDelay: `${200 + i * 450}ms` }}
              className={cn("relative h-11 motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500", l.refusal ? "text-[var(--brand-red)]" : "text-foreground")}>
              <span className="sr-only">{`${l.n}. ${name(l.from)} to ${name(l.to)}: `}</span>
              <span className="absolute top-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap bg-card px-1.5 text-[12.5px] font-medium"
                style={{ left: `${((lo + hi + 1) / 2 / n) * 100}%` }}>
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-current" aria-hidden>
                  <span className="text-[10.5px] font-bold text-background">{l.n}</span>
                </span>
                {l.text}
              </span>
              <span aria-hidden className={cn("absolute top-[30px] border-t-2 border-current", l.refusal && "border-dashed")}
                style={{ left: `${((lo + 0.5) / n) * 100}%`, width: `${((hi - lo) / n) * 100}%` }} />
              <span aria-hidden className="absolute top-[26px] h-0 w-0 border-y-[5px] border-y-transparent"
                style={right
                  ? { left: `calc(${((hi + 0.5) / n) * 100}% - 9px)`, borderLeft: "9px solid currentColor" }
                  : { left: `${((lo + 0.5) / n) * 100}%`, borderRight: "9px solid currentColor" }} />
            </li>
          );
        })}
      </ol>
      <ol className="divide-y divide-[var(--hair-divider)] rounded-sm border border-[var(--hair-border)] md:hidden" data-testid="exchange-list">
        {lines.map((l) => (
          <li key={l.n} className="flex min-h-11 items-start gap-3 px-3 py-2">
            <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-background", l.refusal ? "bg-[var(--brand-red)]" : "bg-foreground")}>{l.n}</span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[11px] text-muted-foreground">{`${name(l.from)} \u2192 ${name(l.to)}`}</span>
              <span className={cn("text-sm font-medium", l.refusal && "text-[var(--brand-red)]")}>{l.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
