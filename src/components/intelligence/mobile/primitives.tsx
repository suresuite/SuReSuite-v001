/**
 * SC Intelligences — shared mobile primitives (handoff §1, §6.5, §4).
 *
 * Everything else in the flow (root, thread, roster, proposal) consumes these
 * three rather than hand-rolling a badge or a status chip per screen (T2).
 */
import * as React from "react";
import { cn } from "@/lib/utils";
import { drafterOf, getIntel, STATUS, type CredibilityStatus } from "./intel";

/** Two-letter mono badge — never an icon or avatar (§1). 22px in lists and
 *  message headers, 24px on the roster and an intelligence's own screen. */
export function IntelBadge({
  id,
  size = 22,
  className,
}: {
  id: string;
  /** 18px is the handoff marker's own size (mobile handoff §Handoff trace) —
   *  smaller than a list badge because two of them sit side by side around
   *  an arrow rather than leading a row. */
  size?: 18 | 22 | 24;
  className?: string;
}) {
  const intel = getIntel(id);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[3px] font-mono font-semibold",
        size === 24 ? "text-[10px]" : size === 18 ? "text-[8.5px]" : "text-[9.5px]",
        className,
      )}
      style={{ width: size, height: size, background: intel.bg, color: intel.fg }}
      aria-hidden
    >
      {intel.badge}
    </span>
  );
}

/** The badge of whoever DRAFTED a proposal (`proposals.agent_id`): the
 *  intelligence's own badge when the drafter is one of the five, else the
 *  specialist's own initials on a neutral ground. Never another specialist's
 *  badge (intel.ts `drafterOf`). */
export function DrafterBadge({ agentId, className }: { agentId: string | null | undefined; className?: string }) {
  const drafter = drafterOf(agentId);
  return (
    <span
      className={cn(
        "inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[3px] font-mono text-[9.5px] font-semibold",
        className,
      )}
      style={{ background: drafter.bg, color: drafter.fg }}
      aria-hidden
    >
      {drafter.badge}
    </span>
  );
}

/** The status recipe as a chip — validated / stale / rejected / neutral
 *  (§4). Used for a source row's credibility and the read strip. */
export function CredibilityChip({
  status,
  children,
  dot,
  dotColor,
  className,
}: {
  status: CredibilityStatus;
  children: React.ReactNode;
  /** A leading meaning dot, for a caller that has a reported state to mark.
   *  The read strip no longer sets one (§30.1 U4). */
  dot?: boolean;
  dotColor?: string;
  className?: string;
}) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] px-1.5 py-0.5 font-mono text-[10.5px]",
        s.border && "border",
        className,
      )}
      style={{
        background: s.bg,
        borderColor: s.border ?? undefined,
        color: s.text,
      }}
    >
      {dot && (
        <span
          aria-hidden
          className="h-[5px] w-[5px] shrink-0 rounded-full"
          style={{ background: dotColor ?? s.text }}
        />
      )}
      {children}
    </span>
  );
}

/** The answer's read strip (§6.5): mono `cited` label, then one neutral chip
 *  per source the answer cites. A chip is amber only when the caller says
 *  that source is stale. It used to lead every chip with a teal "healthy"
 *  dot — a state no citation carries (ai-agents.md §30.1 finding U4). */
export function ReadStrip({
  items,
  className,
}: {
  items: Array<{ label: string; stale?: boolean }>;
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className={cn("mt-3 flex flex-wrap items-center gap-1.5", className)}>
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8a8a8a]">cited</span>
      {items.map((it, i) => (
        <CredibilityChip key={i} status={it.stale ? "stale" : "neutral"}>
          {it.label}
        </CredibilityChip>
      ))}
    </div>
  );
}
