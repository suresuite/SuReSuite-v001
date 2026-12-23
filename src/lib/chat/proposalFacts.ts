/**
 * What a proposal card says about an alert or a report, read from the stored
 * payload and never computed (docs/design/multi-agent-coordination.md §11 WP D7).
 *
 * A risk alert and a decision report carry no value rows, so their cards
 * showed a title and an empty table: a person was asked to approve something
 * the card did not describe. These are the few lines that describe it. Every
 * value is a field of the payload, printed as stored; a field that is absent
 * is a line that is absent.
 */

export interface ProposalFacts {
  /** Label and value pairs, in reading order. */
  lines: Array<{ label: string; value: string }>;
  /** A drafted text the reviewer must read, under its own heading. */
  text?: { heading: string; body: string };
  /** The choices a person is asked to make between. */
  options?: string[];
  /** One sentence on what approving does. */
  onApprove?: string;
}

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

const EVENT_STATUS: Record<string, string> = {
  verified: "verified",
  corroborated: "corroborated, not yet verified",
  provisional: "one report only, not verified",
};

function alertFacts(p: Record<string, unknown>): ProposalFacts {
  const event = rec(p.event);
  const corroboration = rec(event.corroboration);
  const lines: ProposalFacts["lines"] = [];
  const subject = str(rec(event.subject).name);
  if (str(event.event_type) || subject) {
    lines.push({ label: "Event", value: [str(event.event_type), subject && `at ${subject}`].filter(Boolean).join(" ") });
  }
  const status = str(corroboration.status);
  if (status) {
    const n = str(corroboration.independent_sources);
    lines.push({
      label: "How sure",
      value: `${EVENT_STATUS[status] ?? status}${n ? ` (${n} independent ${n === "1" ? "source" : "sources"})` : ""}`,
    });
    if (corroboration.demonstration === true) {
      lines.push({ label: "Fictional", value: "The reports behind this alert were written for a demonstration. They describe no real event." });
    }
  }
  const matched = list(p.matched_entities).map(rec);
  if (matched.length > 0) {
    lines.push({
      label: "Reaches us at",
      value: matched
        .map((m) => {
          const name = str(m.entity_name) || str(m.entity_id);
          return str(m.kind) === "deep_tier_supplier" ? `${name}, through the approved supplier map` : name;
        })
        .join("; "),
    });
  }
  const signals = list(rec(p.coordination).risk_signals).map(rec);
  if (signals.length > 0) {
    lines.push({
      label: "Warning for the agents",
      value: signals
        .map((s) => `${str(s.target)}: expected to last ${str(s.duration_days)} days, starting ${str(s.onset_delay_days)} days after it is sensed`)
        .join("; "),
    });
  }
  const linked = rec(p.linked_experiment);
  const arms = list(linked.arms).map(str).filter(Boolean);
  const impact = str(rec(p.impact).note);
  return {
    lines,
    ...(arms.length > 0 ? { onApprove: `Approving runs ${arms.length} simulations to compare: ${arms.join(", and ")}. ${impact}`.trim() } : {}),
  };
}

function reportFacts(p: Record<string, unknown>): ProposalFacts {
  const lines: ProposalFacts["lines"] = [];
  if (str(p.template_label)) lines.push({ label: "Document", value: `${str(p.template_label)} (${str(p.format) || "pdf"})` });
  const runs = list(p.evidence_runs).map(str).filter(Boolean);
  if (runs.length > 0) lines.push({ label: runs.length === 1 ? "Run" : "Runs", value: runs.map((r) => r.slice(0, 8)).join(", ") });
  const sections = list(p.sections).map(rec);
  const read = sections
    .filter((s) => str(s.kind) !== "narrative")
    .map((s) => `${str(s.title)}`)
    .filter(Boolean);
  if (read.length > 0) lines.push({ label: "Read from the run when the document is made", value: read.join("; ") });
  const esc = rec(p.escalation);
  const options = list(esc.options).map(str).filter(Boolean);
  if (options.length > 0) {
    const refs = list(esc.refused_refs).map(str).filter(Boolean);
    if (str(esc.week)) {
      lines.unshift({
        label: "What happened",
        value: `In week ${str(esc.week)} the finance agent, which follows fixed rules, refused ${refs.length} ${refs.length === 1 ? "request" : "requests"}${refs.length ? ` (${refs.map((r) => `[${r}]`).join(", ")})` : ""}.`,
      });
    }
    return {
      lines,
      ...(str(esc.recommendation) ? { text: { heading: "Recommendation, drafted by an LLM", body: str(esc.recommendation) } } : {}),
      options,
      onApprove: "Approving files this page for the director. It changes no plan and runs nothing.",
    };
  }
  const narrative = sections.find((s) => str(s.kind) === "narrative");
  return {
    lines,
    ...(narrative && str(narrative.narrative_md) ? { text: { heading: "Commentary, drafted by an LLM", body: str(narrative.narrative_md) } } : {}),
    onApprove: "Approving makes the document. Every number in it is read from the run at that moment.",
  };
}

/** The card's description of an alert or a report, or null for every other
 * artifact (whose rows already say what will change). */
export function proposalFacts(artifactType: string, payload: Record<string, unknown> | undefined): ProposalFacts | null {
  const p = rec(payload);
  const facts = artifactType === "risk_alert" ? alertFacts(p) : artifactType === "decision_report" ? reportFacts(p) : null;
  if (!facts || (facts.lines.length === 0 && !facts.text && !facts.options)) return null;
  return facts;
}
