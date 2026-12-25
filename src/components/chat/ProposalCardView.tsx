/**
 * ProposalCardView — PRESENTATIONAL proposal card for an AI-drafted artifact
 * (ai-agents.md §4.5/§4.6).
 *
 * This does NOT replace src/components/chat/ProposalCard.tsx. That component's
 * contract is `{ proposalId, onSuggestUtterance }` — it resolves the proposal
 * itself and MessageBubble renders it by id. Keep that container and have it
 * render THIS view with the resolved data, so existing call sites keep working
 * and only the visuals change.
 *
 * Provenance is never implied: the chip says "AI-drafted — verify" or
 * "computed from your data", the value table always shows [low, high], method
 * and source, and apply failures surface the server's reason with Retry
 * rather than a silent revert. Rejected and expired cards stay in the thread
 * at reduced opacity — the audit trail is the point — and each says which it
 * is: an expired card is not a rejected one.
 *
 * §30.6: an experiment spec is SHORTENED to what a person approving needs —
 * what will run (title and question), on which Validated Model or that it is
 * exploratory, the disruption and the simulated length, the total compute,
 * the arms by name with the cost each states (`SpecPlan`, shared with the
 * phone's proposal screen), the findings to acknowledge, and "Approve and
 * run" / Reject with the sentence that nothing runs until then (owner design
 * 2026-12-05). The spec's full table sits behind ONE disclosure, collapsed by
 * default. Nothing that gates the approval is ever inside it: the findings
 * and the acknowledgment are always on the card's face. Other artifact types
 * render as they always have.
 *
 * The card never computes: every figure is a string the container read from
 * the stored payload.
 */
import React, { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import { LAYER, TD, TH, tint } from "../intelligence/piUi";
import { cn } from "@/lib/utils";
import { drafterInitials } from "@/lib/chat/drafters";
import { DARK_HAIRLINES } from "@/lib/chat/partStyles";
import { FROZEN_CELL, FROZEN_CELL_ON_TINT } from '@/components/shared';
import { SpecFace, SpecPlan } from "./parts/SpecPlan";
import type { SpecSummary } from "@/lib/chat/experimentSpecCard";
import type { ProposalFacts } from "@/lib/chat/proposalFacts";

export interface ProposalRow {
  table?: string;
  entity: string;
  field: string;
  value: string;
  low?: string;
  high?: string;
  method?: string;
  source?: string;
}

export interface Proposal {
  id: string;
  title: string;
  agent: string;
  agentId?: string;
  artifactType: "parameter_estimate" | "item_master_diff" | string;
  provenance: string;
  status: "proposed" | "approved" | "applied" | "rejected" | "expired";
  applyError?: string | null;
  appliedAt?: string | null;
  expiresLabel?: string;
  rows: ProposalRow[];
  citations?: string[];
  /** The pre-run check stored on the card at draft time (experiment specs,
   * §5.4 `findings_preview`): block + warn findings only. */
  findings?: Array<{ severity: string; field: string; message: string }>;
  /** Warnings and no block: the reviewer must acknowledge them to run. The
   * server honors the acknowledgment only because the card displayed them. */
  ackRequired?: boolean;
  /** Experiment specs only: the card's short form (§30.6 — see
   * `specSummary` in lib/chat/experimentSpecCard.ts). When present, `rows`
   * and `citations` go behind the one disclosure. */
  spec?: SpecSummary;
  /** Alerts and reports only: what the card says about them, read from the
   * stored payload (`proposalFacts`). When present and there are no rows, the
   * empty value table is not drawn. */
  facts?: ProposalFacts;
}

/** What the reviewer decided on the card, sent with the apply request. */
export interface ReviewOptions {
  acknowledgeWarnings?: boolean;
}

/**
 * Wear the mobile skin (v2 §4C). The card is already the panel's shape — a
 * hairline box with a 2px agent rule down its left edge — so `skin` only
 * moves it onto the separation model: the outer rule weight, the 4px radius,
 * a chip that is a chip rather than a grey wash, and a container query on the
 * value table so it sizes to the bubble it is inside. Desktop passes nothing
 * and renders exactly what it rendered before.
 */
/**
 * The status word's ink. A layer hex is a rail and tint colour, not a text
 * colour: PROPOSED in the amber rail's #e0930b was 2.5:1 on the card, and
 * APPLIED in the teal was 2.4:1. Each ink here is the darker one of its
 * family that the card already uses for body text (the pre-run panel's
 * #6b5414, the applied line's #0f6b60, the failure panel's #8a2a30) and
 * clears 4.5:1; on a dark ground the family's light ink does. The phone skin
 * is a white card in either theme, so it keeps the dark inks.
 */
/** The pre-run warning and the failure panel under the `.dark` tokens: the
 * same family on a dark ground, not a light panel glaring out of a dark card.
 * The phone skin keeps its white card, and with it the light panels. */
const DARK_WARN = "dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200";
const DARK_FAIL = "dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300";

const statusInk = (p: Proposal, skin: boolean) => {
  const pick = (light: string, dark: string) => (skin ? light : light + " " + dark);
  if (p.status === "applied") return pick("text-[#0f6b60]", "dark:text-teal-300");
  if (p.status === "rejected" || p.status === "expired") return pick("text-[#6b6b6b]", "dark:text-neutral-400");
  if (p.status === "approved" && p.applyError) return pick("text-[#8a2a30]", "dark:text-red-400");
  return pick("text-[#6b5414]", "dark:text-amber-400");
};

export function ProposalCardView({
  proposal,
  onApprove,
  onReject,
  onRetry,
  skin = false,
  readOnly = false,
}: {
  proposal: Proposal;
  onApprove: (id: string, opts?: ReviewOptions) => void;
  onReject: (id: string) => void;
  onRetry: (id: string, opts?: ReviewOptions) => void;
  skin?: boolean;
  /** Shown, not decided: the card draws no button that acts on it. */
  readOnly?: boolean;
}) {
  const [ack, setAck] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const detailId = useId() + "-detail";
  // §17.2: colour encodes the CLASS of content, never the agent. A proposal
  // wears the proposal colour whoever drafted it. (This used to look the
  // drafting specialist up in a table keyed by PERSONA ids, which no
  // specialist id is in, so it fell back to this colour every time — and to
  // the first two letters of the name for the badge, "V&" for the V&V
  // Analyst.) The badge is the drafter's initials.
  const color = LAYER.firm;
  const mono = drafterInitials(proposal.agent);
  const spec = proposal.spec;
  const closed = proposal.status === "rejected" || proposal.status === "expired";
  const isParam = proposal.artifactType === "parameter_estimate";
  const applying = proposal.status === "approved" && !proposal.applyError;
  const failed = proposal.status === "approved" && Boolean(proposal.applyError);
  const findings = proposal.findings ?? [];
  const blocked = findings.some((f) => f.severity === "block");
  const needsAck = Boolean(proposal.ackRequired) && (proposal.status === "proposed" || failed);
  const runOpts: ReviewOptions | undefined = proposal.ackRequired && ack ? { acknowledgeWarnings: true } : undefined;

  // The spec in full: the value table and the citations. On an experiment
  // spec this is the ONE disclosure's content; on any other card it is the
  // card's body, as it has always been.
  const facts = proposal.facts;
  const detail = (
    <>
      {facts && (
        <div className="mt-2 text-[13px] leading-[1.45] text-foreground">
          <dl className="grid grid-cols-1 gap-x-3 gap-y-1 md:grid-cols-[11rem_1fr]">
            {facts.lines.map((l) => (
              <React.Fragment key={l.label}>
                <dt className="text-muted-foreground">{l.label}</dt>
                <dd>{l.value}</dd>
              </React.Fragment>
            ))}
          </dl>
          {facts.text && (
            <div className="mt-2">
              <div className="text-[12px] font-semibold text-muted-foreground">{facts.text.heading}</div>
              <p className="mt-0.5 whitespace-pre-line">{facts.text.body}</p>
            </div>
          )}
          {facts.options && (
            <div className="mt-2">
              <div className="text-[12px] font-semibold text-muted-foreground">Options for the director</div>
              <ol className="mt-0.5 list-decimal space-y-0.5 pl-5">
                {facts.options.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ol>
            </div>
          )}
          {facts.onApprove && <p className="mt-2 text-[12px] text-muted-foreground">{facts.onApprove}</p>}
        </div>
      )}
      {(!facts || proposal.rows.length > 0) && (
      <div className="mt-2 overflow-x-auto">
        {/* A spec's rows are sentences: in a narrow card the table keeps a
            readable width and scrolls under its frozen first column instead
            of crushing every value to a word a line. */}
        <table className={cn("w-full border-collapse", spec && "min-w-[38rem]")}>
          <thead>
            <tr>
              {!isParam && <th className={cn(TH, FROZEN_CELL_ON_TINT)}>Table</th>}
              <th className={cn(TH, isParam && FROZEN_CELL_ON_TINT)}>Entity</th>
              <th className={TH}>Field</th>
              <th className={TH}>Value</th>
              {isParam && <th className={TH}>[low, high]</th>}
              {isParam && <th className={TH}>Method</th>}
              <th className={TH}>Source</th>
            </tr>
          </thead>
          <tbody>
            {proposal.rows.map((r, i) => (
              <tr key={i} className="hover:bg-[#fcfcfc]">
                {!isParam && <td className={cn(TD, "font-mono", FROZEN_CELL)}>{r.table}</td>}
                <td className={cn(TD, "font-mono", isParam && FROZEN_CELL)}>{r.entity}</td>
                <td className={TD}>{r.field}</td>
                <td className={cn(TD, "font-mono")}>{r.value}</td>
                {isParam && (
                  <td className={cn(TD, "font-mono")}>
                    [{r.low}, {r.high}]
                  </td>
                )}
                {isParam && <td className={cn(TD, "font-mono")}>{r.method}</td>}
                <td className={TD}>{r.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {Boolean(proposal.citations?.length) && (
        <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
          {proposal.citations!.map((c) => (
            <span key={c} className="mr-2">
              {c}
            </span>
          ))}
        </div>
      )}
    </>
  );

  const expiry = proposal.status === "proposed" && proposal.expiresLabel
    ? <div className="mt-1.5 text-[11px] text-muted-foreground">{proposal.expiresLabel}</div>
    : null;
  // Inside a two-column wide band this card can be narrower than 320px, and
  // the viewport no longer says so — the container query does (v2 §5.5).
  // Below that width the head stacks rather than wrapping the status onto a
  // line of its own.
  const head = (
    <div className={cn('flex flex-wrap items-center gap-2', skin && 'm-cq-stack')}>
      {/* The initials are text: the proposal class's dark ink on its tint
          (the rail's own amber was 2.3:1 here). */}
      <span
        className={cn(
          "flex h-[22px] w-[22px] items-center justify-center rounded-sm font-mono text-[9px] font-semibold",
          skin ? "text-[#6b5414]" : "text-[#6b5414] dark:text-amber-400",
        )}
        style={{ background: tint(color, 0.12) }}
      >
        {mono}
      </span>
      <span className="text-[13px] font-semibold text-foreground">{proposal.agent}</span>
      <span
        className={cn(
          "px-[7px] py-px text-[10.5px] font-medium",
          skin
            ? "rounded-[3px] border border-[#d4d4d4] font-mono text-[#525252]"
            : "rounded-sm bg-[#f4f4f4] text-muted-foreground dark:bg-muted dark:text-neutral-300",
        )}
      >
        {proposal.provenance}
      </span>
      {/* aria-live: a status change (applied, expired, from another tab)
          is announced. The status is always this printed word. */}
      <span
        aria-live="polite"
        className={cn("ml-auto font-mono text-[10px] uppercase tracking-[0.08em]", statusInk(proposal, skin))}
      >
        {proposal.status}
      </span>
    </div>
  );

  return (
    <div
      role="region"
      aria-label={"Proposal: " + proposal.title}
      data-proposal-status={proposal.status}
      className={cn(
        "mt-2 border px-3 py-2.5",
        skin ? "m-cq rounded-[4px] border-[#d4d4d4] bg-white" : cn("rounded-sm border-[--hair-border]", DARK_HAIRLINES),
        // A closed card steps back. An expired one less far than a rejected
        // one: its one sentence still has to be read (4.5:1 at 0.7 on white;
        // on the dark ground the quiet ink needs 0.8 for the same).
        proposal.status === "rejected" ? "opacity-[0.55]" : closed ? (skin ? "opacity-70" : "opacity-70 dark:opacity-80") : "",
      )}
      style={{ borderLeft: "2px solid " + color }}
    >
      {spec && (
        <SpecFace
          spec={spec}
          title={proposal.title}
          provenance={proposal.provenance}
          status={proposal.status === "proposed" ? null : (
            <span aria-live="polite" className={cn("ml-auto font-mono text-[10px] uppercase tracking-[0.08em]", statusInk(proposal, skin))}>
              {proposal.status}
            </span>
          )}
        />
      )}
      {!spec && head}

      {!spec && (
        <>
          <div className="mt-1.5 text-[13.5px] font-medium text-foreground">{proposal.title}</div>
          {detail}
        </>
      )}

      {findings.length > 0 && (
        <div className={cn("mt-2 rounded-sm border border-[#ecd9a6] bg-[#fdf8ec] px-2.5 py-1.5 text-[12px] text-[#6b5414]", !skin && DARK_WARN)}>
          <div className="font-medium">
            Pre-run check: {blocked ? "blocked" : `${findings.length} warning${findings.length === 1 ? "" : "s"}`}
          </div>
          <ul className="mt-1 list-disc pl-4">
            {findings.map((f, i) => (
              <li key={i}>
                <span className="font-mono">{f.field}</span>: {f.message}
              </li>
            ))}
          </ul>
          {needsAck && (
            <label className="mt-1.5 flex min-h-11 items-center gap-2 md:min-h-0 md:items-start md:gap-1.5">
              <input
                type="checkbox"
                className="shrink-0 md:mt-[3px]"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />
              <span>I've read these warnings — run anyway with the stated fallbacks.</span>
            </label>
          )}
          {blocked && (
            <div className="mt-1">The run cannot start until the blocking item is fixed. Reject this card, fix the data, and ask again.</div>
          )}
        </div>
      )}

      {!spec && expiry}

      {/* An expired card is not a rejected one: nobody decided against it. */}
      {proposal.status === "expired" && (
        <div aria-live="polite" className="mt-2 rounded-sm border border-[--hair-border] px-2.5 py-1.5 text-[12px] text-foreground">
          Expired — nobody approved or rejected this card in time, and nothing was run. Ask again for a fresh one.
        </div>
      )}

      {applying && (
        <div className={cn("mt-2 flex items-center gap-1.5 text-[12px] text-[#8a6d1f]", !skin && "dark:text-amber-300")}>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: LAYER.firm }} />
          applying…
        </div>
      )}

      {failed && (
        <div className={cn("mt-2 rounded-sm border border-[#f0c7cb] bg-[#fdf2f3] px-2.5 py-1.5 text-[12px] text-[#8a2a30]", !skin && DARK_FAIL)}>
          {proposal.applyError}
        </div>
      )}

      {proposal.status === "applied" && (
        <div
          className={cn("mt-2 rounded-sm px-2.5 py-1.5 text-[12px] text-[#0f6b60]", !skin && "dark:text-teal-300")}
          style={{ background: tint(LAYER.process, 0.12) }}
        >
          Applied · {proposal.appliedAt}
        </div>
      )}

      {!readOnly && <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {proposal.status === "proposed" && (
          <>
            <button
              type="button"
              onClick={() => onApprove(proposal.id, runOpts)}
              disabled={blocked || (Boolean(proposal.ackRequired) && !ack)}
              title={proposal.ackRequired && !ack ? "Tick the box above to run with these warnings" : undefined}
              className="min-h-11 rounded-sm bg-foreground px-3 py-1.5 text-[12.5px] text-background disabled:opacity-40 md:min-h-0"
            >
              {/* A spec's approval dispatches its runs: the button says so. */}
              {spec ? "Approve and run" : "Approve"}
            </button>
            <button
              type="button"
              onClick={() => onReject(proposal.id)}
              className="min-h-11 rounded-sm border border-[--hair-border] bg-background px-3 py-1.5 text-[12.5px] text-foreground md:min-h-0"
            >
              Reject
            </button>
            {spec && <span className="text-[11.5px] leading-[1.4] text-muted-foreground">Nothing runs until you approve.</span>}
          </>
        )}
        {failed && (
          <>
            <button
              type="button"
              onClick={() => onRetry(proposal.id, runOpts)}
              disabled={blocked || (Boolean(proposal.ackRequired) && !ack)}
              title={proposal.ackRequired && !ack ? "Tick the box above to run with these warnings" : undefined}
              className="min-h-11 rounded-sm bg-foreground px-3 py-1.5 text-[12.5px] text-background disabled:opacity-40 md:min-h-0"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => onReject(proposal.id)}
              className="min-h-11 rounded-sm border border-[--hair-border] bg-background px-3 py-1.5 text-[12.5px] text-foreground md:min-h-0"
            >
              Reject
            </button>
          </>
        )}
      </div>}

      {/* Section 37: who drafted it, the question, the plan, the expiry and
          the spec's full table, one click down. */}
      {spec && (
        <div className="mt-2.5 border-t border-[--zinc-border]">
          <button
            type="button"
            onClick={() => setShowDetail((v) => !v)}
            aria-expanded={showDetail}
            aria-controls={detailId}
            className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left text-[12.5px] leading-[1.45] text-muted-foreground hover:text-foreground md:min-h-0 md:py-1"
          >
            <ChevronRight aria-hidden="true" className={cn("h-3 w-3 shrink-0 transition-transform", showDetail && "rotate-90")} />
            <span className="min-w-0 flex-1 font-medium [text-wrap:pretty]">
              {showDetail ? "Hide details" : "Show details"}
            </span>
          </button>
          {showDetail && (
            <div id={detailId}>
              {head}
              <div className="mt-1.5 text-[14px] font-semibold leading-[1.35] text-foreground">{proposal.title}</div>
              {spec.question && (
                <p className="mb-0 mt-1 text-[13px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{spec.question}</p>
              )}
              <SpecPlan spec={spec} />
              {expiry}
              {detail}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
