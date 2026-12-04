/**
 * SC Intelligences — proposal (screen 10, handoff §2/§8).
 *
 * The only path from an intelligence to a policy version or a run queue.
 * Kicker → headline → diff panel → expected effect → why → sources, then the
 * two-button footer with the "nothing changes until you do" sentence.
 *
 * An experiment spec reads as the card does on the page (ai-agents.md §30.6,
 * ProposalCardView): the question, which Validated Model it follows or that
 * it is exploratory, the total compute, the findings to acknowledge — and the
 * arms and the rest of the spec behind ONE disclosure, collapsed by default.
 * The findings and the acknowledgment are never inside it. An expired card
 * says it expired; a card that can no longer be decided keeps its buttons,
 * disabled, with the reason beside them.
 *
 * An approved card is decided the way the page's card decides it (review
 * finding ui-F3). Its apply failed when the server stored `apply_error`: the
 * reason is printed and the actions are Retry and Reject, because the
 * database refuses a second approve on an approved card. With no
 * `apply_error` the apply has not reported back, and there is nothing to
 * decide yet.
 *
 * Only a policy diff writes a policy version, so only a policy diff hands a
 * version label to `onAccepted` (ui-F1). Every other card hands null: an
 * experiment spec's approval has already queued its arms, and its thread is
 * where they are seen to run.
 */
import * as React from "react";
import { MobilePageHeader, MobileActionBar } from "@/components/mobile";
import { DrafterBadge } from "../primitives";
import { drafterOf } from "../intel";
import { versionOrdinal } from "../format";
import { useProposal } from "@/hooks/useProposals";
import { EXPERIMENT_SPEC, experimentSpecRows, specGate, specSummary } from "@/lib/chat/experimentSpecCard";
import { usePolicies } from "@/hooks/usePolicies";
import type { PolicyBundle } from "@/lib/policies/schemas";

interface DiffRow {
  label: string;
  oldValue: string | null;
  newValue: string;
}

type PolicyDiff = {
  defaults?: Record<string, Record<string, unknown>>;
  overrides?: Array<{ scope: "node" | "edge"; target_key: string; family: string; patch: Record<string, unknown> }>;
};

function computeDiffRows(
  diff: PolicyDiff,
  defaults: PolicyBundle,
  overrides: Array<{ scope: string; target_key: string; family: string; patch: Record<string, unknown> }>,
): DiffRow[] {
  const rows: DiffRow[] = [];
  const fam = defaults as unknown as Record<string, Record<string, unknown> | undefined>;

  for (const [family, patch] of Object.entries(diff.defaults ?? {})) {
    for (const [key, newValue] of Object.entries(patch)) {
      const oldValue = fam[family]?.[key];
      rows.push({
        label: `${family} · ${key}`,
        oldValue: oldValue == null ? null : String(oldValue),
        newValue: String(newValue),
      });
    }
  }

  for (const ov of diff.overrides ?? []) {
    const existing = overrides.find(
      (o) => o.scope === ov.scope && o.target_key === ov.target_key && o.family === ov.family,
    );
    for (const [key, newValue] of Object.entries(ov.patch)) {
      const oldValue = existing?.patch?.[key] ?? fam[ov.family]?.[key];
      rows.push({
        label: `${ov.target_key} · ${key}`,
        oldValue: oldValue == null ? null : String(oldValue),
        newValue: String(newValue),
      });
    }
  }

  return rows;
}

export function ProposalScreen({
  proposalId,
  onBack,
  onAccepted,
  onRejected,
}: {
  proposalId: string;
  onBack: () => void;
  /** `versionLabel` is the policy version a policy diff wrote; null for every
   * other artifact, which writes none. */
  onAccepted: (versionLabel: string | null) => void;
  onRejected: () => void;
}) {
  const { proposal, loading, applying, approve, reject, retryApply } = useProposal(proposalId);
  const { defaults, overrides, versions } = usePolicies(proposal?.project_id ?? null);
  const [busy, setBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  // §5.4: an experiment spec's pre-run warnings must be SHOWN and acknowledged
  // by the reviewer; the server honors the acknowledgment only then.
  const [ack, setAck] = React.useState(false);
  const [showDetail, setShowDetail] = React.useState(false);
  const detailId = React.useId() + "-detail";

  if (loading || !proposal) {
    return (
      <div className="flex h-[calc(100svh-var(--pi-chrome,170px))] flex-col bg-white">
        <MobilePageHeader variant="detail" title="Proposal" onBack={onBack} />
        <div className="px-[var(--m-gutter)] py-6 text-[13.5px] text-[#525252]">
          {loading ? "Loading proposal…" : "This proposal is no longer available."}
        </div>
      </div>
    );
  }

  // The drafter the proposal carries — never another specialist's badge.
  const drafter = drafterOf(proposal.agent_id);
  const isPolicyDiff = proposal.artifact_type === "policy_bundle_diff";
  const isSpec = proposal.artifact_type === EXPERIMENT_SPEC;
  const gate = isSpec ? specGate(proposal.payload) : null;
  const spec = isSpec ? specSummary(proposal.payload) : null;
  const specRows = isSpec ? experimentSpecRows(proposal.payload) : [];
  // A card nobody can decide any more. Expired is its own state: nobody
  // rejected it.
  const closed = proposal.status === "applied" || proposal.status === "rejected" || proposal.status === "expired";
  const closedNote =
    proposal.status === "expired"
      ? "Expired — nobody approved or rejected this card in time, and nothing was run. Ask again for a fresh one."
      : `This proposal is ${proposal.status}. There is nothing left to decide.`;
  // The two approved states, read from the row the server wrote (§4.6): the
  // apply failed and said why, or it has not reported back.
  const applyError = proposal.status === "approved" ? proposal.apply_error ?? null : null;
  const applyPending = proposal.status === "approved" && !applyError;
  const payload = proposal.payload as { diff?: PolicyDiff; rationale?: string; base_policy_version_id?: string | null };
  const diffRows = isPolicyDiff && payload.diff ? computeDiffRows(payload.diff, defaults, overrides) : [];

  const baseId = payload.base_policy_version_id ?? null;
  const baseOrdinal = versionOrdinal(versions, baseId);
  const fromLabel = baseOrdinal ? `v${baseOrdinal}` : "current";
  const toOrdinal = (baseOrdinal ?? versions.length) + 1;
  const toLabel = `v${toOrdinal}`;

  // Only a reason the proposal carries. With none, the block is not drawn:
  // it used to say "Computed from this project's own data" whatever the
  // proposal's provenance was.
  const why = payload.rationale ?? proposal.status_reason ?? null;
  const sources = Array.isArray(proposal.citations)
    ? proposal.citations.map((c) => `${String(c.kind ?? "ref")} ${String(c.ref ?? "")}`.trim()).filter(Boolean)
    : [];

  const run = async (fn: () => Promise<string | null>, onOk: () => void) => {
    if (busy || applying) return;
    setBusy(true);
    setActionError(null);
    const err = await fn();
    setBusy(false);
    if (err) setActionError(err);
    else onOk();
  };

  return (
    <div className="flex h-[calc(100svh-var(--pi-chrome,170px))] min-h-[420px] flex-col overflow-hidden bg-white">
      <MobilePageHeader variant="detail" title="Proposal" subtitle={`${drafter.badge} · ${drafter.name.toLowerCase()}`} onBack={onBack} />

      <div className="min-h-0 flex-1 overflow-y-auto px-[var(--m-gutter)] pb-4">
        <div className="mb-1 flex items-center gap-2">
          <DrafterBadge agentId={proposal.agent_id} />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252]">
            {proposal.artifact_type.replace(/_/g, " ")}
          </span>
        </div>
        <h2 className="mb-3 text-[20px] font-semibold leading-tight tracking-[-0.019em] text-[#171717]">
          {proposal.title}
        </h2>

        {closed && (
          <div
            role="status"
            className="mb-4 rounded-[4px] border border-[#d4d4d4] px-3 py-2 text-[12.5px] leading-[1.5] text-[#3f3f46] [text-wrap:pretty]"
          >
            {closedNote}
          </div>
        )}

        {spec && (
          <div className="mb-4">
            {spec.question && (
              <p className="mb-3 text-[13.5px] leading-[1.55] text-[#3f3f46] [text-wrap:pretty]">{spec.question}</p>
            )}
            <div className="overflow-hidden rounded-[4px] border border-[#d4d4d4]">
              <div className="px-3 py-2">
                <div className="mb-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">model</div>
                <div
                  className={
                    spec.basis.kind === "validated"
                      ? "text-[13px] leading-[1.45] text-[#171717] [text-wrap:pretty]"
                      : "text-[13px] font-semibold leading-[1.45] text-[#171717] [text-wrap:pretty]"
                  }
                >
                  {spec.basis.kind !== "validated" ? <span aria-hidden="true">⚠ </span> : null}
                  {spec.basis.text}
                  {spec.deviations > 0 && (
                    <span className="font-normal text-[#525252]">
                      <span aria-hidden="true"> · </span>
                      {spec.deviations} protocol {spec.deviations === 1 ? "deviation" : "deviations"}
                    </span>
                  )}
                </div>
              </div>
              {spec.compute && (
                <div className="border-t border-[#e8e8ea] px-3 py-2">
                  <div className="mb-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">compute</div>
                  <div className="font-mono text-[12px] leading-[1.45] tabular-nums text-[#171717]">{spec.compute}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {isPolicyDiff && (
          <div className="mb-4 overflow-hidden rounded-[4px] border border-[#d4d4d4]">
            <div className="flex items-center justify-between bg-[#fafafa] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252]">
              <span>change</span>
              <span className="tabular-nums normal-case tracking-normal">
                {fromLabel} → {toLabel}
              </span>
            </div>
            {diffRows.length === 0 && (
              <div className="px-3 py-3 text-[12.5px] text-[#525252]">No parameter changes in this diff.</div>
            )}
            {diffRows.map((r, i) => (
              <div key={i} className="flex items-center gap-2 border-t border-[#e8e8ea] px-3 py-2 first:border-t-0">
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#525252]">{r.label}</span>
                {r.oldValue != null && (
                  <>
                    <span className="font-mono text-[12px] text-[#9a9a9a] line-through">{r.oldValue}</span>
                    <span aria-hidden className="text-[#9a9a9a]">→</span>
                  </>
                )}
                <span className="font-mono text-[12px] font-semibold tabular-nums text-[#171717]">{r.newValue}</span>
              </div>
            ))}
            <div className="border-t border-[#e8e8ea] px-3 py-2 font-mono text-[10.5px] text-[#9a9a9a]">
              unchanged — everything else in these families
            </div>
          </div>
        )}

        {why && (
          <div className="mb-4">
            <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">why</div>
            <p className="text-[13.5px] leading-[1.55] text-[#3f3f46] [text-wrap:pretty]">{why}</p>
          </div>
        )}

        {!spec && sources.length > 0 && (
          <div className="mb-4">
            <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">sources</div>
            {sources.map((s, i) => (
              <div key={i} className="flex gap-2 border-t border-[#e8e8ea] py-1.5 text-[12px] first:border-t-0">
                <span className="font-mono text-[#bf2330]">[{i + 1}]</span>
                <span className="font-mono text-[#525252]">{s}</span>
              </div>
            ))}
          </div>
        )}

        {gate && gate.findings.length > 0 && (
          <div className="mb-4 rounded-[4px] border border-[#ecd9a6] bg-[#fdf8ec] px-3 py-2 text-[12.5px] text-[#6b5414]">
            <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em]">pre-run check</div>
            {gate.findings.map((f, i) => (
              <div key={i} className="py-0.5">
                <span className="font-mono">{f.field}</span>: {f.message}
              </div>
            ))}
            {gate.ackRequired && (
              <label className="mt-1.5 flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                <span>I've read these warnings — run anyway with the stated fallbacks.</span>
              </label>
            )}
            {gate.blocked && <div className="mt-1">The run cannot start until the blocking item is fixed.</div>}
          </div>
        )}

        {/* §30.6: the arms and the rest of the spec, one click down. */}
        {spec && (
          <div className="mb-4 border-t border-[#e8e8ea]">
            <button
              type="button"
              onClick={() => setShowDetail((v) => !v)}
              aria-expanded={showDetail}
              aria-controls={detailId}
              className="flex min-h-11 w-full items-center gap-2 text-left text-[13px] font-medium text-[#171717]"
            >
              <span aria-hidden className="w-3 shrink-0 text-[#6b6b6b]">{showDetail ? "▾" : "▸"}</span>
              <span className="min-w-0 flex-1 [text-wrap:pretty]">
                {spec.arms > 0 ? `Show the ${spec.arms} arms and settings` : "Show the settings"}
              </span>
            </button>
            {showDetail && (
              <div id={detailId} className="overflow-hidden rounded-[4px] border border-[#d4d4d4]">
                {specRows.map((r, i) => (
                  <div key={i} className="border-t border-[#e8e8ea] px-3 py-2 first:border-t-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">
                      {r.field}
                      {r.entity && r.entity !== "—" ? <span className="normal-case tracking-normal"> · {r.entity}</span> : null}
                    </div>
                    <div className="mt-0.5 text-[12.5px] leading-[1.45] text-[#171717] [overflow-wrap:anywhere]">{r.value}</div>
                  </div>
                ))}
                {sources.map((src, i) => (
                  <div key={"s" + i} className="border-t border-[#e8e8ea] px-3 py-2 font-mono text-[11px] text-[#525252] [overflow-wrap:anywhere]">
                    {src}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {applyError && (
          <div
            role="alert"
            className="mb-3 rounded-[4px] border border-[#f0c7cb] bg-[#fdf2f3] px-3 py-2 text-[12.5px] text-[#8a2a30] [overflow-wrap:anywhere]"
          >
            {applyError}
          </div>
        )}

        {applyPending && (
          <div role="status" className="mb-3 flex items-center gap-1.5 text-[12.5px] text-[#8a6d1f]">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#e0930b]" />
            applying…
          </div>
        )}

        {actionError && (
          <div className="mb-3 rounded-[4px] border border-[#f0c7cb] bg-[#fdf2f3] px-3 py-2 text-[12.5px] text-[#8a2a30]">
            {actionError}
          </div>
        )}
      </div>

      <MobileActionBar
        secondary={{
          label: "Reject",
          onClick: () => run(() => reject(proposal.id), onRejected),
          disabled: busy || closed || applyPending,
        }}
        primary={{
          label: applyError ? "Retry" : applyPending ? "Applying…" : isPolicyDiff ? `Save ${toLabel} & run` : "Accept",
          loading: busy || applying,
          disabled: closed || applyPending || Boolean(gate && (gate.blocked || (gate.ackRequired && !ack))),
          onClick: () =>
            run(
              () => {
                const opts = gate?.ackRequired && ack ? { acknowledgeWarnings: true } : undefined;
                // A retry re-posts the apply. Approving again is refused by
                // the database once the card is approved.
                return applyError ? retryApply(proposal.id, opts) : approve(proposal.id, opts);
              },
              () => onAccepted(isPolicyDiff ? toLabel : null),
            ),
        }}
        note={
          closed
            ? closedNote
            : applyError
            ? "The apply failed for the reason above. Retry it, or reject the card."
            : applyPending
            ? "Approved. Waiting for the apply to report back; there is nothing to decide."
            : isPolicyDiff
            ? `Accepting writes policy version ${toLabel}. Nothing changes until you do.`
            : "Accepting applies this proposal. Nothing changes until you do."
        }
      />
    </div>
  );
}
