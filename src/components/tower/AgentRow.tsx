import { cn } from "@/lib/utils";
import { partyFace } from "@/lib/sim/towerAgents";
import type { ExchangeLine } from "@/lib/sim/towerSteps";
import { AGENT_ICONS } from "./agentIcons";

/**
 * One party as a box, read top to bottom: icon, name, job. Ours are solid and
 * open their card; outside parties are outlined. `mind` adds how it decides.
 */
export function AgentBox({ id, note, onOpen, mind, compact, className }: { id: string; note?: string | null; onOpen?: (id: string) => void; mind?: string; /** The name only, on two lines if needed: many parties share the row. */ compact?: boolean; className?: string }) {
  const f = partyFace(id);
  const Icon = AGENT_ICONS[f.icon];
  const body = (
    <>
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-sm", f.ours ? "bg-background/15" : "bg-[hsl(var(--surface-sunken))]")} aria-hidden>
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 max-w-full flex-col text-left">
        <span className={cn("text-[13px] font-semibold leading-tight", compact ? "truncate md:overflow-visible md:whitespace-normal md:text-[11px]" : "truncate")}>{f.label}</span>
        <span className={cn("truncate text-[11.5px] leading-snug md:whitespace-normal", compact && !note && "md:hidden", note ? "font-semibold text-[var(--brand-red)]" : f.ours ? "opacity-70" : "text-muted-foreground")}>{note ?? f.job}</span>
        {mind && <span className={cn("mt-2 hidden w-fit rounded-sm px-1.5 py-0.5 text-[11px] font-semibold md:block", mind === "Rules" ? "border border-background/25 opacity-70" : "bg-[#7c3aed] text-white")}>{mind}</span>}
      </span>
    </>
  );
  const box = cn("flex min-h-11 w-full items-center gap-2.5 rounded-sm p-2.5 md:flex-col md:items-start md:gap-2 md:p-3",
    f.ours ? "bg-foreground text-background" : cn("border bg-card", note ? "border-[var(--brand-red)]" : "border-[var(--hair-rule)]"), className);
  return f.ours && onOpen
    ? <button type="button" data-agent={id} onClick={() => onOpen(id)} className={cn(box, "transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2")} aria-label={`${f.label}: rules and settings`}>{body}</button>
    : <div data-party={id} className={box}>{body}</div>;
}

interface Props {
  /** Many parties in one picture: smaller boxes, the name only. */
  dense?: boolean;
  lanes: string[];
  lines: ExchangeLine[];
  notes?: Record<string, string>;
  onAgent: (id: string) => void;
}

/**
 * Who talks to whom, left to right: one column per party, one numbered arrow
 * per recorded message, in order. On a phone the arrows become a numbered list.
 */
export function AgentRow({ lanes, lines, notes = {}, onAgent, dense }: Props) {
  const n = lanes.length;
  const at = (id: string) => lanes.indexOf(id);
  const name = (id: string) => partyFace(id).label;
  return (
    <div className="flex flex-col gap-2" data-testid="agent-row">
      <div className="grid grid-cols-2 gap-2 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ "--n": n } as React.CSSProperties}>
        {lanes.map((id) => <AgentBox key={id} id={id} note={notes[id]} onOpen={onAgent} compact={dense} className={dense ? "md:p-2" : undefined} />)}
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
            <li key={l.n} data-line={l.n} style={dense ? undefined : { animationDelay: `${200 + i * 450}ms` }}
              className={cn("relative h-11", !dense && "motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500", l.refusal ? "text-[var(--brand-red)]" : "text-foreground")}>
              <span className="sr-only">{`${l.n}. ${name(l.from)} to ${name(l.to)}: `}</span>
              <span className="absolute top-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap bg-card px-1.5 text-[12.5px] font-medium"
                style={{ left: `${((lo + hi + 1) / 2 / n) * 100}%` }}>
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-current" aria-hidden>
                  <span className="text-[10.5px] font-bold text-background">{l.n}</span>
                </span>
                {l.text}
              </span>
              {a === b ? (
                <span aria-hidden className="absolute top-[26px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-current" style={{ left: `${((a + 0.5) / n) * 100}%` }} />
              ) : (
                <>
                  <span aria-hidden className={cn("absolute top-[30px] border-t-2 border-current", l.refusal && "border-dashed")}
                    style={{ left: `${((lo + 0.5) / n) * 100}%`, width: `${((hi - lo) / n) * 100}%` }} />
                  <span aria-hidden className="absolute top-[26px] h-0 w-0 border-y-[5px] border-y-transparent"
                    style={right
                      ? { left: `calc(${((hi + 0.5) / n) * 100}% - 9px)`, borderLeft: "9px solid currentColor" }
                      : { left: `${((lo + 0.5) / n) * 100}%`, borderRight: "9px solid currentColor" }} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      <ol className="divide-y divide-[var(--hair-divider)] rounded-sm border border-[var(--hair-border)] md:hidden" data-testid="exchange-list">
        {lines.map((l) => (
          <li key={l.n} className="flex min-h-11 items-start gap-3 px-3 py-2">
            <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-background", l.refusal ? "bg-[var(--brand-red)]" : "bg-foreground")}>{l.n}</span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[11px] text-muted-foreground">{l.from === l.to ? name(l.from) : `${name(l.from)} \u2192 ${name(l.to)}`}</span>
              <span className={cn("text-sm font-medium", l.refusal && "text-[var(--brand-red)]")}>{l.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
