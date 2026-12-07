import { Fragment } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SpecSummary } from "@/lib/chat/experimentSpecCard";

/**
 * What a run card will run (ai-agents.md §30.6; owner design 2026-12-05):
 * the face of the approval card, on the page, in the bubble and on the
 * phone's proposal screen. ONE renderer, so the three cannot drift.
 *
 *   MODEL       Follows Validated Model "2026Q4 baseline" · 1 protocol deviation
 *   DISRUPTION  supplier S1, outage (lead-time delay) · weeks 22–25
 *   SIMULATED   34 weeks
 *   RUNS        30 per arm × 4 arms = 120 (same random numbers in every arm)
 *
 *   1  S1 down, no response                   reference
 *   2  Dual-source S1's two critical parts    stated cost 40,000
 *
 * Every string is `SpecSummary`'s, read from the stored payload: the card
 * never computes. The model comes first (§27: what kind of result a run is,
 * before what it runs), and an exploratory spec says so in words beside a
 * mark that is never the only carrier (§17.2). Nothing here gates the
 * approval — the findings and the acknowledgment are the card's own, on its
 * face — so this block can never hide one.
 */

const KICKER = "pt-px font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground";

export function SpecPlan({ spec, className }: { spec: SpecSummary; className?: string }) {
  const validated = spec.basis.kind === "validated";
  const Mark = validated ? ShieldCheck : AlertTriangle;
  return (
    <div className={cn("mt-2", className)}>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-y border-[--zinc-border] py-2 text-[12.5px] leading-[1.45]">
        <dt className={KICKER}>Model</dt>
        <dd className={cn("m-0 text-foreground [text-wrap:pretty]", !validated && "font-semibold")}>
          <Mark
            aria-hidden="true"
            className={cn(
              "mr-1 inline h-3.5 w-3.5 -translate-y-px",
              validated ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400",
            )}
          />
          {spec.basis.text}
          {spec.deviations > 0 && (
            <span className="font-normal text-muted-foreground">
              <span aria-hidden="true"> · </span>
              {spec.deviations} protocol {spec.deviations === 1 ? "deviation" : "deviations"}
            </span>
          )}
        </dd>
        {spec.events.map((e, i) => (
          <Fragment key={i}>
            {/* One visible label for the group; a second event is still a
                labelled row for a screen reader. */}
            <dt className={KICKER}>
              <span className={cn(i > 0 && "sr-only")}>Disruption</span>
            </dt>
            <dd className="m-0 text-foreground [text-wrap:pretty]">
              {e.what}
              {e.when ? (
                <span className="text-muted-foreground">
                  <span aria-hidden="true"> · </span>
                  {e.when}
                </span>
              ) : null}
            </dd>
          </Fragment>
        ))}
        {spec.horizon && (
          <>
            <dt className={KICKER}>Simulated</dt>
            <dd className="m-0 text-foreground">{spec.horizon}</dd>
          </>
        )}
        {spec.compute && (
          <>
            <dt className={KICKER}>Runs</dt>
            <dd className="m-0 font-mono text-[12px] tabular-nums text-foreground [text-wrap:pretty]">{spec.compute}</dd>
          </>
        )}
      </dl>

      {spec.armList.length > 0 && (
        <ol aria-label="Arms" className="m-0 mt-1 list-none p-0">
          {spec.armList.map((a, i) => (
            <li
              key={i}
              data-arm={i}
              className="flex flex-wrap items-baseline gap-x-2.5 border-b border-[--zinc-border] py-1.5 text-[12.5px] leading-[1.45] last:border-b-0"
            >
              <span aria-hidden="true" className="w-4 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 text-foreground [text-wrap:pretty]">{a.label}</span>
              {a.reference ? (
                <span className={cn(KICKER, "ml-auto")}>reference</span>
              ) : a.cost ? (
                <span className="ml-auto whitespace-nowrap text-[11.5px] text-muted-foreground">
                  stated cost <span className="font-mono tabular-nums text-foreground">{a.cost}</span>
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
