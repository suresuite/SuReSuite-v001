import { cn } from "@/lib/utils";
import { partyFace } from "@/lib/sim/towerAgents";
import type { ExchangeLine } from "@/lib/sim/towerSteps";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import { AGENT_ICONS } from "./agentIcons";

const BLUE = STORY_COLORS.agents;
const RED = STORY_COLORS.trouble;

/**
 * One party as a light card, read top to bottom: icon, name, job. Ours carry
 * the agents' blue and open their card; outside parties are grey outlines.
 * `mind` adds how it decides; `lead` fills the card for the agent that leads.
 */
export function AgentBox({ id, note, onOpen, mind, lead, className }: { id: string; note?: string | null; onOpen?: (id: string) => void; mind?: string; lead?: boolean; className?: string }) {
  const f = partyFace(id);
  const Icon = AGENT_ICONS[f.icon];
  const ai = !!mind && /AI/.test(mind);
  const tile = note ? { background: `${RED}14`, color: RED }
    : lead ? { background: "rgba(255,255,255,0.18)", color: "#fff" }
    : f.ours ? { background: `${BLUE}14`, color: BLUE } : undefined;
  const body = (
    <>
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", !tile && "bg-[hsl(var(--surface-sunken))] text-muted-foreground")} style={tile} aria-hidden>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-col text-left">
        <span className="truncate text-[13.5px] font-semibold leading-tight">{f.label}</span>
        <span className={cn("truncate text-xs leading-snug", note ? "font-semibold text-[var(--brand-red)]" : lead ? "text-white/80" : "text-muted-foreground")}>{note ?? f.job}</span>
        {mind && (
          <span className={cn("mt-2.5 hidden w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide md:flex", lead ? "bg-white/20 text-white" : !ai && "bg-[hsl(var(--surface-sunken))] text-muted-foreground")}
            style={ai && !lead ? { background: `${BLUE}14`, color: BLUE } : undefined}>{mind}</span>
        )}
      </span>
    </>
  );
  const box = cn("flex min-h-11 w-full items-center gap-3 rounded-md border p-2.5 md:flex-col md:items-start md:p-3.5",
    lead ? "border-transparent text-white shadow-[var(--shadow-md)]" : f.ours ? "border-[var(--hair-border)] bg-card shadow-[var(--shadow-xs)]"
      : cn(note ? "border-[var(--brand-red)] bg-card" : "border-dashed border-[var(--hair-rule)] bg-transparent"), className);
  return f.ours && onOpen
    ? <button type="button" data-agent={id} onClick={() => onOpen(id)} style={lead ? { background: BLUE } : undefined} className={cn(box, "transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2")} aria-label={`${f.label}: rules and settings`}>{body}</button>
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
            <li key={l.n} data-line={l.n} style={{ animationDelay: `${200 + i * 450}ms`, color: l.refusal ? undefined : BLUE }}
              className={cn("relative h-11 motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500", l.refusal ? "text-[var(--brand-red)]" : "text-foreground")}>
              <span className="sr-only">{`${l.n}. ${name(l.from)} to ${name(l.to)}: `}</span>
              <span className="absolute top-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap bg-card px-1.5 text-[12.5px] font-medium"
                style={{ left: `${((lo + hi + 1) / 2 / n) * 100}%` }}>
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-current" aria-hidden>
                  <span className="text-[10.5px] font-bold text-white">{l.n}</span>
                </span>
                <span className={l.refusal ? undefined : "text-foreground"}>{l.text}</span>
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
