/**
 * WP D7: what a proposal card says about an alert, an escalation and a run
 * brief. The payloads are the records the Deno tests produce
 * (scripts/demo/review-harness/data, written by eval/harness/review_dump.ts).
 */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

import { proposalFacts } from "../proposalFacts";
import { ProposalCardView, type Proposal } from "@/components/chat/ProposalCardView";
import sentinel from "../../../../scripts/demo/review-harness/data/sentinel.json";
import escalation from "../../../../scripts/demo/review-harness/data/escalation.json";
import brief from "../../../../scripts/demo/review-harness/data/run-brief.json";

const payload = (p: unknown) => (p as { payload: Record<string, unknown> }).payload;
const card = (artifactType: string, p: Record<string, unknown>) => {
  const proposal: Proposal = {
    id: "p1", title: "T", agent: "Report Builder", artifactType, provenance: "AI-drafted", status: "proposed",
    rows: [], facts: proposalFacts(artifactType, p) ?? undefined,
  };
  return renderToStaticMarkup(createElement(ProposalCardView, { proposal, onApprove: () => {}, onReject: () => {}, onRetry: () => {} }));
};

describe("proposalFacts", () => {
  it("an alert: the event, how sure, where it reaches us, the agents' warning, and what approving runs", () => {
    const f = proposalFacts("risk_alert", payload(sentinel.alert))!;
    expect(f.lines).toEqual([
      { label: "Event", value: "strike at Tavora Castings" },
      { label: "How sure", value: "verified (3 independent sources)" },
      { label: "Fictional", value: "The reports behind this alert were written for a demonstration. They describe no real event." },
      { label: "Reaches us at", value: "Supplier A, through the approved supplier map" },
      { label: "Warning for the agents", value: "Tavora Castings: expected to last 14 days, starting 0 days after it is sensed" },
    ]);
    expect(f.onApprove).toContain("Approving runs 2 simulations to compare: Current policies, and Coordinating agents (P-X.2).");
    // A feed's name is never printed as the publisher of a report.
    expect(JSON.stringify(f)).not.toMatch(/-wire|gdelt/);
    // The made-up reports sit under the demonstration sources, and the title says so.
    expect(sentinel.alert.title).toContain("(fictional, for demonstration)");
  });

  it("an escalation: the refusal with its refs, the drafted recommendation under its own heading, and the options", () => {
    const f = proposalFacts("decision_report", payload(escalation.proposal))!;
    expect(f.lines[0]).toEqual({
      label: "What happened",
      value: "In week 10 the finance agent, which follows fixed rules, refused 2 requests ([w10#7], [w10#8]).",
    });
    expect(f.text?.heading).toBe("Recommendation, drafted by an LLM");
    expect(f.options).toHaveLength(3);
    expect(f.onApprove).toContain("changes no plan and runs nothing");
    const html = card("decision_report", payload(escalation.proposal));
    expect(html).toContain("Options for the director");
    expect(html).not.toContain("<table");
  });

  it("a run brief: what the document reads, and that the numbers are read when it is made", () => {
    const f = proposalFacts("decision_report", payload(brief.proposal))!;
    expect(f.lines.map((l) => l.label)).toEqual(["Document", "Run", "Read from the run when the document is made"]);
    expect(f.lines[2].value).toBe("What the run achieved; What the agents said and did");
    expect(f.options).toBeUndefined();
    expect(f.text).toBeUndefined();
  });

  it("says nothing for an artifact whose rows already describe it, and nothing for an empty payload", () => {
    expect(proposalFacts("parameter_estimate", { rows: [] })).toBeNull();
    expect(proposalFacts("risk_alert", {})).toBeNull();
    expect(proposalFacts("decision_report", undefined)).toBeNull();
  });

  it("a card without facts still draws its value table", () => {
    const proposal: Proposal = { id: "p", title: "T", agent: "A", artifactType: "item_master_diff", provenance: "x", status: "proposed", rows: [] };
    expect(renderToStaticMarkup(createElement(ProposalCardView, { proposal, onApprove: () => {}, onReject: () => {}, onRetry: () => {} }))).toContain("<table");
  });
});
