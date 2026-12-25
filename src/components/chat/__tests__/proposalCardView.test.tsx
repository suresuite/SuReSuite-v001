/**
 * The approval card, shortened (ai-agents.md §4.6, §30.6).
 *
 * An experiment spec shows what a person approving needs — what will run, on
 * which model, the disruption and the length, the total compute, the arms by
 * name with the cost each states, the findings to acknowledge, "Approve and
 * run" / Reject — and puts the spec's full table behind ONE disclosure,
 * collapsed by default (owner design 2026-12-05). What is held here above
 * all: NOTHING THAT GATES THE APPROVAL IS INSIDE THE DISCLOSURE. The findings
 * and the acknowledgment are on the card's face whether it is open or closed,
 * and the approval stays disabled until the acknowledgment is given.
 *
 * Also held: an expired card says expired (it was drawn as rejected), the
 * card is a labelled region whose status is announced, and its colour is the
 * proposal class's, never looked up by agent.
 */
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

// The card reads no database; the client is mocked so that importing the
// view's shared table classes cannot open a connection.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const hook = vi.hoisted(() => ({ proposal: null as Record<string, unknown> | null }));
vi.mock("@/hooks/useProposals", () => ({
  useProposal: () => ({
    proposal: hook.proposal,
    loading: false,
    approve: async () => null,
    reject: async () => null,
    retryApply: async () => null,
    recordViewed: () => {},
  }),
}));

import { ProposalCardView, type Proposal } from "../ProposalCardView";
import { ProposalCard } from "../ProposalCard";
import { CARD_FIXTURES, COMPARISON_PAYLOAD, PROPOSAL_ID, specView } from "../parts/__fixtures__/process";

const noop = () => {};

function mount(proposal: Proposal, on: { approve?: typeof noop; reject?: typeof noop; retry?: typeof noop } = {}): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(
      <ProposalCardView proposal={proposal} onApprove={on.approve ?? noop} onReject={on.reject ?? noop} onRetry={on.retry ?? noop} />,
    );
  });
  return view;
}

function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}

const buttons = (view: ReactTestRenderer) => view.root.findAllByType("button");
const button = (view: ReactTestRenderer, label: string) => {
  const found = buttons(view).find((b) => textIn(b) === label);
  if (!found) throw new Error("no button: " + label + " — have " + buttons(view).map(textIn).join(" | "));
  return found;
};
const disclosure = (view: ReactTestRenderer) => view.root.find((n) => n.type === "button" && n.props["aria-expanded"] !== undefined);
const opened = (view: ReactTestRenderer) => {
  act(() => disclosure(view).props.onClick());
  return view;
};
const checkbox = (view: ReactTestRenderer) => view.root.findByProps({ type: "checkbox" });
const isInside = (node: ReactTestInstance, ancestor: ReactTestInstance) => {
  for (let p: ReactTestInstance | null = node; p; p = p.parent) if (p === ancestor) return true;
  return false;
};

const ARM = "Dual-source S1's two critical parts";
const FINDING = "products.demand_cv is missing for 1 row(s); the run uses the stated default";
const APPROVE = "Approve and run";
const armItems = (view: ReactTestRenderer) => view.root.findAll((n) => n.type === "li" && n.props["data-arm"] !== undefined);
type StoredArm = { label: string; recovery_overrides?: { cost_cap?: number } };

describe("the shortened experiment-spec card", () => {
  it("asks in a few words: the arms, the disruption and the kind of result (section 37)", () => {
    const face = textIn(mount(CARD_FIXTURES.proposed).root);
    for (const a of COMPARISON_PAYLOAD.arms as StoredArm[]) expect(face).toContain(a.label);
    expect(face).toContain("supplier S1, outage (lead-time delay), weeks 22–25");
    expect(face).toContain('Follows Validated Model "2026Q4 baseline"');
    // Words a model wrote are to be checked before anyone approves them.
    expect(face).toContain("AI-drafted — verify");
    expect(face).not.toContain("Which response to a four-week outage");
    expect(face).not.toContain("30 per arm");
  });

  it("opens to what will run, on which model and the total compute — as the payload states them", () => {
    const view = opened(mount(CARD_FIXTURES.proposed));
    const text = textIn(view.root.findByProps({ id: disclosure(view).props["aria-controls"] }));
    expect(text).toContain("Compare three responses to a four-week S1 outage");
    expect(text).toContain("Which response to a four-week outage at supplier S1 protects the fill rate best?");
    expect(text).toContain('Follows Validated Model "2026Q4 baseline"');
    // The stored disruption and horizon, in the words the settings table uses.
    expect(text).toContain("supplier S1, outage (lead-time delay) · weeks 22–25");
    expect(text).toContain("34 weeks");
    expect(text).toContain("30 per arm × 4 arms = 120 (same random numbers in every arm)");
    // The model comes before what it runs (§27).
    expect(text.indexOf("Follows Validated Model")).toBeLessThan(text.indexOf("supplier S1, outage"));
  });

  it("lists every arm in its details in stored order: the first is the reference, each strategy its stated cost", () => {
    const view = opened(mount(CARD_FIXTURES.proposed));
    const stored = COMPARISON_PAYLOAD.arms as StoredArm[];
    const items = armItems(view);
    expect(items).toHaveLength(stored.length);
    items.forEach((li, i) => {
      const text = textIn(li);
      expect(text).toContain(stored[i].label);
      expect(text.includes("reference")).toBe(i === 0);
      const cost = stored[i].recovery_overrides?.cost_cap;
      // Printed by the server's own rule — 40000 reads "40,000", as the answer prints it.
      if (typeof cost === "number") expect(text).toContain("stated cost " + cost.toLocaleString("en-US"));
      else expect(text).not.toContain("stated cost");
    });
    // An arm whose playbook states no cost is not given one.
    expect(stored.some((a, i) => i > 0 && a.recovery_overrides?.cost_cap === undefined)).toBe(true);
  });

  it("an exploratory spec says EXPLORATORY on its face", () => {
    const view = mount(CARD_FIXTURES.exploratory);
    expect(textIn(view.root)).toContain("Exploratory, not a validated result");
    const text = textIn(opened(view).root);
    expect(text).toContain("Exploratory — follows no Validated Model, not a validated result");
    expect(text).not.toContain("Follows Validated Model");
  });

  it("counts protocol deviations on the face; their detail is one click down", () => {
    const payload = { ...COMPARISON_PAYLOAD, deviations: [{ key: "replications", label: "Replications", model: 30, run: 10 }] };
    const view = mount(specView(payload));
    expect(textIn(view.root)).toContain("1 protocol deviation");
    expect(textIn(view.root)).not.toContain("model 30 → this run 10");
    act(() => disclosure(view).props.onClick());
    expect(textIn(view.root)).toContain("model 30 → this run 10");
  });

  it("puts the spec's full table behind ONE disclosure, collapsed by default", () => {
    const view = mount(CARD_FIXTURES.proposed);
    const toggle = disclosure(view);
    expect(textIn(toggle)).toBe("Show details");
    expect(toggle.props["aria-expanded"]).toBe(false);
    expect(view.root.findAll((n) => n.type === "button" && n.props["aria-expanded"] !== undefined)).toHaveLength(1);
    // Collapsed: no table, and nothing of it — the arms' schedules, the
    // policy version — on the face.
    expect(view.root.findAllByType("table")).toHaveLength(0);
    expect(textIn(view.root)).not.toContain("reference arm");
    expect(textIn(view.root)).not.toContain("policy_versions");
    expect(textIn(view.root)).not.toContain("Min, Max S1=90k, S4=25k");
  });

  it("opens to the arms and the rest of the spec", () => {
    const view = mount(CARD_FIXTURES.proposed);
    act(() => disclosure(view).props.onClick());
    const toggle = disclosure(view);
    expect(toggle.props["aria-expanded"]).toBe(true);
    const panel = view.root.findByProps({ id: toggle.props["aria-controls"] });
    const rows = panel.findByType("tbody").findAllByType("tr").map(textIn);
    expect(rows.filter((r) => r.includes("arm"))).toHaveLength(5); // reference arm, arm 2..4, replications per arm
    expect(textIn(panel)).toContain(ARM);
    expect(textIn(panel)).toContain("Min, Max S1=90k, S4=25k");
    expect(textIn(panel)).toContain("scenario 7c1e");
  });

  it("a single run has settings and no arms to count", () => {
    const { arms: _arms, experiment_type: _type, ...single } = COMPARISON_PAYLOAD;
    const view = mount(specView(single));
    expect(textIn(disclosure(view))).toBe("Show details");
    expect(textIn(view.root)).toContain("Compare three responses to a four-week S1 outage");
    opened(view);
    expect(armItems(view)).toHaveLength(0);
    expect(textIn(view.root)).toContain("30 replications");
  });
});

describe("nothing that gates the approval is inside the disclosure", () => {
  it("collapsed: the finding and the acknowledgment are on the face", () => {
    const view = mount(CARD_FIXTURES.proposed);
    expect(disclosure(view).props["aria-expanded"]).toBe(false);
    expect(textIn(view.root)).toContain("Pre-run check: 1 warning");
    expect(textIn(view.root)).toContain(FINDING);
    expect(checkbox(view).props.checked).toBe(false);
  });

  it("open: the finding and the acknowledgment are still outside the panel", () => {
    const view = mount(CARD_FIXTURES.proposed);
    act(() => disclosure(view).props.onClick());
    const panel = view.root.findByProps({ id: disclosure(view).props["aria-controls"] });
    expect(panel.findAllByProps({ type: "checkbox" })).toHaveLength(0);
    expect(isInside(checkbox(view), panel)).toBe(false);
    expect(textIn(panel)).not.toContain(FINDING);
    expect(textIn(panel)).not.toContain("Pre-run check");
    // Approve and Reject are not in it either.
    expect(isInside(button(view, APPROVE), panel)).toBe(false);
    expect(isInside(button(view, "Reject"), panel)).toBe(false);
  });

  it("Approve stays disabled until the warnings are acknowledged, then sends the acknowledgment", () => {
    const approve = vi.fn();
    const view = mount(CARD_FIXTURES.proposed, { approve });
    expect(button(view, APPROVE).props.disabled).toBe(true);
    // Opening the disclosure is not an acknowledgment.
    act(() => disclosure(view).props.onClick());
    expect(button(view, APPROVE).props.disabled).toBe(true);
    act(() => checkbox(view).props.onChange({ target: { checked: true } }));
    expect(button(view, APPROVE).props.disabled).toBe(false);
    act(() => button(view, APPROVE).props.onClick());
    expect(approve).toHaveBeenCalledWith(PROPOSAL_ID, { acknowledgeWarnings: true });
  });

  it("a clean pre-run check asks nothing and Approve is live", () => {
    const approve = vi.fn();
    const view = mount(CARD_FIXTURES.exploratory, { approve });
    expect(view.root.findAllByProps({ type: "checkbox" })).toHaveLength(0);
    expect(button(view, APPROVE).props.disabled).toBe(false);
    // The sentence beside it says what the button does not do.
    expect(textIn(view.root)).toContain("Nothing runs until you approve.");
    act(() => button(view, APPROVE).props.onClick());
    expect(approve).toHaveBeenCalledWith(PROPOSAL_ID, undefined);
  });

  it("a blocking finding cannot be acknowledged away", () => {
    const payload = { ...COMPARISON_PAYLOAD, findings_preview: [{ severity: "block", field: "lanes", message: "no lane reaches the plant" }] };
    const view = mount(specView(payload));
    expect(textIn(view.root)).toContain("Pre-run check: blocked");
    expect(textIn(view.root)).toContain("no lane reaches the plant");
    expect(view.root.findAllByProps({ type: "checkbox" })).toHaveLength(0);
    expect(button(view, APPROVE).props.disabled).toBe(true);
  });
});

describe("the card's states", () => {
  it("an expired card says expired — not rejected — and offers no decision", () => {
    const view = mount(CARD_FIXTURES.expired);
    const region = view.root.findByProps({ role: "region" });
    expect(region.props["data-proposal-status"]).toBe("expired");
    expect(textIn(view.root)).toContain("expired");
    expect(textIn(view.root)).toContain("Expired — nobody approved or rejected this card in time, and nothing was run.");
    expect(textIn(view.root)).not.toMatch(/rejected\b(?! this card)/);
    expect(buttons(view).map(textIn)).toEqual(["Show details"]);
    expect(textIn(view.root)).not.toContain("Nothing runs until you approve.");
  });

  it("the container passes an expired proposal through as expired", () => {
    hook.proposal = {
      id: PROPOSAL_ID,
      title: "Compare three responses to a four-week S1 outage",
      agent_id: "experiment-designer",
      artifact_type: "experiment_spec",
      provenance: "llm_drafted",
      status: "expired",
      payload: COMPARISON_PAYLOAD,
      citations: [],
      expires_at: "2026-11-01T00:00:00Z",
      apply_error: null,
      applied_at: null,
    };
    let view!: ReactTestRenderer;
    act(() => {
      view = create(<ProposalCard proposalId={PROPOSAL_ID} />);
    });
    const region = view.root.findByProps({ role: "region" });
    expect(region.props["data-proposal-status"]).toBe("expired");
    opened(view);
    expect(textIn(region)).toContain("Experiment Designer");
    expect(textIn(region)).toContain("30 per arm × 4 arms = 120");
    expect(view.root.findAll((n) => n.type === "button" && textIn(n).startsWith("Approve"))).toHaveLength(0);
  });

  it("is a labelled region and announces its status politely", () => {
    const view = mount(CARD_FIXTURES.applied);
    const region = view.root.findByProps({ role: "region" });
    expect(region.props["aria-label"]).toBe("Proposal: Compare three responses to a four-week S1 outage");
    const live = region.findAllByProps({ "aria-live": "polite" });
    expect(live.map(textIn)).toContain("applied");
  });

  it("wears the proposal class's colour whoever drafted it, and the drafter's initials", () => {
    const rail = (p: Proposal) => mount(p).root.findByProps({ role: "region" }).props.style.borderLeft;
    const designer = rail(CARD_FIXTURES.proposed);
    // A persona id used to resolve to that persona's colour; a specialist id never did.
    expect(rail({ ...CARD_FIXTURES.proposed, agentId: "risk-analyst" })).toBe(designer);
    expect(rail({ ...CARD_FIXTURES.proposed, agentId: "vv-analyst", agent: "V&V Analyst" })).toBe(designer);
    const head = (p: Proposal) => {
      const view = opened(mount(p));
      return textIn(view.root.findByProps({ id: disclosure(view).props["aria-controls"] }));
    };
    expect(head(CARD_FIXTURES.proposed)).toMatch(/^ED/);
    // Initials of the name's words — it used to be the first two characters, "V&".
    expect(head({ ...CARD_FIXTURES.proposed, agent: "V&V Analyst" })).toMatch(/^VVV&V Analyst/);
    expect(head({ ...CARD_FIXTURES.proposed, agent: "Data Steward" })).toMatch(/^DSData Steward/);
  });

  it("every other artifact type renders as before: its table on the face, no disclosure", () => {
    const estimate: Proposal = {
      id: "p-2",
      title: "Lead time for S1",
      agent: "Cost Estimator",
      artifactType: "parameter_estimate",
      provenance: "computed from your data",
      status: "proposed",
      rows: [{ entity: "S1", field: "lead_time_weeks", value: "4", low: "3", high: "6", method: "median", source: "orders (2026)" }],
    };
    const view = mount(estimate);
    expect(view.root.findAllByType("table")).toHaveLength(1);
    expect(view.root.findAll((n) => n.type === "button" && n.props["aria-expanded"] !== undefined)).toHaveLength(0);
    expect(textIn(view.root)).toContain("[3, 6]");
    expect(buttons(view).map(textIn)).toEqual(["Approve", "Reject"]);
  });
});
