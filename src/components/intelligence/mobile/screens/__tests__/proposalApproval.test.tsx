/**
 * The phone's proposal screen decides a card the way the page's card does
 * (ai-agents.md §30.6, §30.9; review findings ui-F1 and ui-F3).
 *
 * ui-F1: approving the decide skill's study card on the phone used to toast
 * "Saved v3. Queue a run from the Lab." and route to the Lab. An
 * experiment_spec writes no policy version (the "v3" was a number the client
 * made up) and its approval has already dispatched the arms, so the toast
 * told the user to start runs that were running and spend the daily cap a
 * second time. It also took the user away from the thread, where the
 * process line and then the Decision Brief arrive. Only a policy diff writes
 * a version; every other card returns to where the user came from.
 *
 * ui-F3: a card whose apply failed is `approved` with `apply_error` set. The
 * phone screen read neither: it hid the reason the thread's line points to
 * and offered Accept, which the database refuses on an approved card with
 * a raw "approve requires status=proposed". The page's card prints the
 * reason beside Retry and Reject; the phone does the same, and an approved
 * card whose apply has not reported back offers nothing to decide.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/shared/MobileSheet", () => ({ MobileSheet: () => null }));

const toasts = vi.hoisted(() => ({ said: [] as string[] }));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, {
    success: (m: string) => toasts.said.push(m),
    error: (m: string) => toasts.said.push(m),
  }),
}));

// The header and the action bar read the window; neither is under test.
vi.mock("@/components/mobile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/mobile")>();
  interface Action { label: string; onClick: () => void; disabled?: boolean }
  return {
    ...actual,
    MobilePageHeader: ({ title }: { title: string }) => <header>{title}</header>,
    MobileActionBar: ({ primary, secondary, note }: { primary: Action; secondary?: Action; note?: ReactNode }) => (
      <footer>
        {secondary && (
          <button type="button" data-action="secondary" disabled={secondary.disabled} onClick={secondary.onClick}>
            {secondary.label}
          </button>
        )}
        <button type="button" data-action="primary" disabled={primary.disabled} onClick={primary.onClick}>
          {primary.label}
        </button>
        <p data-note="">{note}</p>
      </footer>
    ),
  };
});

const hook = vi.hoisted(() => ({
  proposal: null as Record<string, unknown> | null,
  approve: null as unknown as (id: string, opts?: unknown) => Promise<string | null>,
  retryApply: null as unknown as (id: string, opts?: unknown) => Promise<string | null>,
}));
vi.mock("@/hooks/useProposals", () => ({
  useProposals: () => ({ proposals: [] }),
  useProposal: () => ({
    proposal: hook.proposal,
    loading: false,
    applying: false,
    approve: hook.approve,
    reject: async () => null,
    retryApply: hook.retryApply,
  }),
}));
vi.mock("@/hooks/usePolicies", () => ({
  usePolicies: () => ({ defaults: {}, overrides: [], versions: [{ id: "v-a" }, { id: "v-b" }] }),
}));

import { ScIntelMobile } from "../../ScIntelMobile";
import { ProposalScreen } from "../ProposalScreen";
import { COMPARISON_PAYLOAD, PROPOSAL_ID } from "@/components/chat/parts/__fixtures__/process";

const textIn = (n: ReactTestInstance | string): string => (typeof n === "string" ? n : n.children.map(textIn).join(""));
const primary = (view: ReactTestRenderer) => view.root.findByProps({ "data-action": "primary" });
const secondary = (view: ReactTestRenderer) => view.root.findByProps({ "data-action": "secondary" });
const tickAck = (view: ReactTestRenderer) =>
  act(() => view.root.findByProps({ type: "checkbox" }).props.onChange({ target: { checked: true } }));

const studyCard = (over: Record<string, unknown> = {}) => ({
  id: PROPOSAL_ID,
  project_id: "p-1",
  agent_id: "experiment-designer",
  artifact_type: "experiment_spec",
  title: "Compare three responses to a four-week S1 outage",
  payload: COMPARISON_PAYLOAD,
  citations: [],
  provenance: "llm_drafted",
  status: "proposed",
  status_reason: null,
  apply_error: null,
  ...over,
});

beforeEach(() => {
  toasts.said = [];
  hook.approve = vi.fn(async () => null);
  hook.retryApply = vi.fn(async () => null);
});

let where = "";
function Where() {
  where = useLocation().pathname;
  return null;
}

/** The real phone route: the thread the user came from, then the proposal. */
function mountRoute(): ReactTestRenderer {
  const props = {
    projects: [],
    projectId: "p-1",
    onProjectChange: () => {},
    threads: [],
    model: "m",
    onModelChange: () => {},
    newThread: () => "t",
    updateThread: () => {},
    chat: {},
  } as unknown as Parameters<typeof ScIntelMobile>[0];
  let view!: ReactTestRenderer;
  act(() => {
    view = create(
      <MemoryRouter initialEntries={["/project-intelligence/thread/t-1", `/project-intelligence/proposal/${PROPOSAL_ID}`]} initialIndex={1}>
        <Where />
        <Routes>
          {/* The thread screen is not under test; its place in history is. */}
          <Route path="/project-intelligence/thread/:threadId" element={<div data-thread="" />} />
          <Route path="/project-intelligence/*" element={<ScIntelMobile {...props} />} />
          <Route path="/simulation-lab" element={<div data-lab="" />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  return view;
}

describe("ui-F1: what accepting a card on the phone says and where it leads", () => {
  it("the study card: back to the thread, and no policy version is named", async () => {
    hook.proposal = studyCard();
    const view = mountRoute();
    expect(where).toBe(`/project-intelligence/proposal/${PROPOSAL_ID}`);
    tickAck(view);
    await act(async () => {
      primary(view).props.onClick();
    });
    expect(hook.approve).toHaveBeenCalledWith(PROPOSAL_ID, { acknowledgeWarnings: true });
    // The thread is where the line says "Running n of N" and the brief lands.
    expect(where).toBe("/project-intelligence/thread/t-1");
    // A spec writes no policy version and has already queued its arms.
    expect(toasts.said.join(" ")).not.toMatch(/Saved v\d/);
    expect(toasts.said.join(" ")).not.toContain("Queue a run");
  });

  it("the study card's note names no version either", () => {
    hook.proposal = studyCard();
    const view = mountRoute();
    expect(textIn(view.root)).not.toMatch(/v\d\b/);
  });

  it("a policy diff still writes its version and lands in the Lab", async () => {
    hook.proposal = studyCard({
      agent_id: "policy-configurator",
      artifact_type: "policy_bundle_diff",
      title: "Raise the safety stock",
      payload: { diff: { defaults: { inventory: { safety_stock_weeks: 3 } } }, base_policy_version_id: "v-b" },
    });
    const view = mountRoute();
    await act(async () => {
      primary(view).props.onClick();
    });
    // Which ordinal it names is the policy screen's business, not this test's.
    expect(toasts.said).toHaveLength(1);
    expect(toasts.said[0]).toMatch(/^Saved v\d+\. Queue a run from the Lab\.$/);
    expect(where).toBe("/simulation-lab");
  });
});

describe("ui-F3: an approved card on the phone, as the server left it", () => {
  const REASON = "quota_exceeded: Organization capacity: 3 of 3 runs in flight";
  const screen = (onAccepted: (label: string | null) => void = () => {}) => (
    <ProposalScreen proposalId={PROPOSAL_ID} onBack={() => {}} onAccepted={onAccepted} onRejected={() => {}} />
  );
  const mount = (el: JSX.Element) => {
    let view!: ReactTestRenderer;
    act(() => {
      view = create(el);
    });
    return view;
  };

  it("an apply that failed: the reason is printed, Retry and Reject are offered, Accept is not", async () => {
    hook.proposal = studyCard({ status: "approved", apply_error: REASON, apply_attempts: 1 });
    const onAccepted = vi.fn();
    const view = mount(screen(onAccepted));
    expect(textIn(view.root)).toContain(REASON);
    expect(primary(view).props.children).toBe("Retry");
    expect(secondary(view).props.children).toBe("Reject");
    expect(secondary(view).props.disabled).toBe(false);
    // The warnings still gate a retry, exactly as they gated the approval.
    expect(primary(view).props.disabled).toBe(true);
    tickAck(view);
    expect(primary(view).props.disabled).toBe(false);
    await act(async () => {
      primary(view).props.onClick();
    });
    // A retry re-posts the apply; it never re-approves an approved card.
    expect(hook.retryApply).toHaveBeenCalledWith(PROPOSAL_ID, { acknowledgeWarnings: true });
    expect(hook.approve).not.toHaveBeenCalled();
    expect(onAccepted).toHaveBeenCalledWith(null);
  });

  it("a retry that fails again prints the new reason and stays", async () => {
    hook.proposal = studyCard({ status: "approved", apply_error: REASON, apply_attempts: 1 });
    hook.retryApply = vi.fn(async () => "rpc_error: the queue refused the run");
    const onAccepted = vi.fn();
    const view = mount(screen(onAccepted));
    tickAck(view);
    await act(async () => {
      primary(view).props.onClick();
    });
    expect(textIn(view.root)).toContain("rpc_error: the queue refused the run");
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it("an apply that has not reported back: nothing to decide, and no Accept the database would refuse", () => {
    hook.proposal = studyCard({ status: "approved", apply_error: null });
    const view = mount(screen());
    expect(primary(view).props.children).not.toBe("Accept");
    expect(primary(view).props.disabled).toBe(true);
    expect(secondary(view).props.disabled).toBe(true);
    expect(textIn(view.root)).toContain("applying");
    expect(textIn(view.root.findByProps({ "data-note": "" }))).not.toContain("Nothing changes until you do");
  });
});
