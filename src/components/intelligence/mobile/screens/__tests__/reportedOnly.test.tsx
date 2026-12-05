/**
 * The phone shows only what was reported (ai-agents.md §30.1 finding U4,
 * §30.6).
 *
 * Three screens used to draw process that did not happen: the working state
 * advanced "<domain> read" steps on a timer from the persona's DECLARED read
 * domains; the sources sheet stamped every source "validated"; the handoff
 * trace printed "completed read" rows filled in from the same declared
 * domains. Held here: none of it comes back. The working state is one line
 * with the real elapsed seconds and no Stop that cannot stop; a source shows
 * the kind and label its citation carries; the trace shows the tool calls
 * and citations the thread records, and says so when a turn records none.
 *
 * The phone's proposal screen is held to the card's rule as well: nothing
 * that gates the approval is inside the disclosure.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactNode } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

// The sheet portals into document.body and the header and the action bar
// read the window; none of that exists in node, and none of it is under test.
vi.mock("@/components/shared/MobileSheet", () => ({
  MobileSheet: ({ open, title, sub, children, footer }: { open: boolean; title: string; sub?: string; children: ReactNode; footer?: ReactNode }) =>
    open ? (
      <section>
        <h2>{title}</h2>
        <p>{sub}</p>
        {children}
        {footer}
      </section>
    ) : null,
}));
vi.mock("@/components/mobile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/mobile")>();
  interface Action { label: string; onClick: () => void; disabled?: boolean }
  return {
    ...actual,
    MobilePageHeader: ({ title, subtitle }: { title: string; subtitle?: string }) => (
      <header>
        {title}
        {subtitle}
      </header>
    ),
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

const hook = vi.hoisted(() => ({ proposal: null as Record<string, unknown> | null, approve: null as unknown }));
vi.mock("@/hooks/useProposals", () => ({
  useProposal: () => ({
    proposal: hook.proposal,
    loading: false,
    applying: false,
    approve: hook.approve,
    reject: async () => null,
  }),
}));
vi.mock("@/hooks/usePolicies", () => ({ usePolicies: () => ({ defaults: {}, overrides: [], versions: [] }) }));

import type { ChatMessage } from "@/hooks/useProjectChat";
import type { Thread } from "@/hooks/useChatThreads";
import { SC_INTEL } from "../../intel";
import { WorkingState } from "../WorkingState";
import { SourcesSheet } from "../SourcesSheet";
import { HandoffTraceScreen } from "../HandoffTrace";
import { buildSegments, turnRow } from "../handoffSegments";
import { AnswerBlock } from "../Thread";
import { ProposalScreen } from "../ProposalScreen";
import { COMPARISON_PAYLOAD, NOW, PROPOSAL_ID } from "@/components/chat/parts/__fixtures__/process";

function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}
function mount(element: JSX.Element): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(element);
  });
  return view;
}

/** Every read domain any intelligence DECLARES. None may be shown as done. */
const DECLARED = [...new Set(SC_INTEL.flatMap((a) => a.reads.split(" · ")))];

const here = dirname(fileURLToPath(import.meta.url));
const source = (file: string) => readFileSync(join(here, "..", file), "utf8");

afterEach(() => {
  vi.useRealTimers();
});

describe("the working state", () => {
  it("is one line — working, and the seconds that really passed — however long the turn runs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const view = mount(<WorkingState turnStartedAt={NOW} />);
    for (const [advance, seconds] of [[0, "0 s"], [7_000, "7 s"], [6_000, "13 s"], [30_000, "43 s"]] as const) {
      act(() => {
        vi.advanceTimersByTime(advance);
      });
      expect(textIn(view.root)).toBe("Working on it" + seconds);
    }
    act(() => view.unmount());
  });

  it("names no step and synthesises no read from the persona's declared domains", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const view = mount(<WorkingState turnStartedAt={NOW} />);
    act(() => {
      vi.advanceTimersByTime(40_000);
    });
    const text = textIn(view.root);
    expect(text).not.toMatch(/\bread\b|reading|still|elapsed/i);
    for (const domain of DECLARED) expect(text).not.toContain(domain);
    act(() => view.unmount());
  });

  it("offers no Stop: the request cannot be aborted, so there is nothing to press", () => {
    vi.useFakeTimers();
    const view = mount(<WorkingState turnStartedAt={Date.now()} />);
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(view.root.findAllByType("button")).toHaveLength(0);
    act(() => view.unmount());
    // …and the thread's composer has no Stop of its own.
    expect(source("Thread.tsx")).not.toMatch(/aria-label=\{[^}]*"Stop"|setStopped|onStop/);
  });

  it("the thread flow reads no persona's declared domains to fill in a row", () => {
    for (const file of ["WorkingState.tsx", "Thread.tsx", "HandoffTrace.tsx", "handoffSegments.ts", "SourcesSheet.tsx"]) {
      expect(source(file), file).not.toMatch(/\.reads\b/);
    }
    expect(source("WorkingState.tsx")).not.toMatch(/STEP_MS|getIntel/);
  });
});

describe("the sources sheet", () => {
  const citations = [
    { kind: "run", label: "Baseline run", ref: "run-a" },
    { kind: "table", label: "supply_chain_lanes" },
    { ref: "policy_version 4e6b" },
  ];

  it("shows what each citation carries: its label, its reference and its kind", () => {
    const view = mount(<SourcesSheet open citations={citations} onClose={() => {}} />);
    const text = textIn(view.root);
    expect(text).toContain("3 sources behind this answer");
    expect(text).toContain("[1]Baseline runrun-arun");
    expect(text).toContain("[2]supply_chain_lanestable");
    // No label: the reference is the row. No kind: no chip.
    expect(text).toContain("[3]policy_version 4e6b");
  });

  it("stamps nothing validated", () => {
    const view = mount(<SourcesSheet open citations={citations} onClose={() => {}} />);
    expect(textIn(view.root)).not.toMatch(/validated/i);
    expect(source("SourcesSheet.tsx")).not.toMatch(/status="validated"/);
  });
});

describe("the handoff trace", () => {
  const message = (id: string, role: "user" | "assistant", at: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
    id,
    role,
    content: role === "user" ? "question" : "answer",
    createdAt: at,
    ...extra,
  });
  const thread = {
    id: "t-1",
    projectId: "p-1",
    agentId: "risk-analyst",
    title: "Trace",
    updatedAt: 0,
    messages: [
      message("u1", "user", 0),
      // Recorded: two tool calls and one citation.
      message("a1", "assistant", 12_000, {
        agentId: "risk-analyst",
        toolCalls: [
          { name: "get_run_kpis", args: {}, ok: true, row_count: 4 },
          { name: "list_scenarios", args: {}, ok: true, row_count: 2 },
        ],
        parts: [{ kind: "evidence", data: { citations: [{ kind: "run", label: "Baseline run", ref: "run-a" }] } }],
      }),
      message("u2", "user", 20_000),
      // Nothing recorded: no tool call, no citation.
      message("a2", "assistant", 29_000, { agentId: "simulation-modeler" }),
    ],
  } as Thread;

  it("a turn shows the tool calls and citations the thread records", () => {
    const [first] = buildSegments(thread);
    expect(first.turns[0].tools).toEqual(["get_run_kpis", "list_scenarios"]);
    expect(first.turns[0].cited).toEqual(["Baseline run"]);
    expect(first.turns[0].durationS).toBe(12);
    expect(turnRow(first.turns[0])).toEqual({
      label: "get_run_kpis · list_scenarios",
      sub: "2 tool calls recorded · 1 source cited",
    });
  });

  it("a turn that records nothing says so — it is not filled in from declared domains", () => {
    const segments = buildSegments(thread);
    const empty = segments[segments.length - 1].turns[0];
    expect(empty.tools).toEqual([]);
    expect(empty.cited).toEqual([]);
    expect(turnRow(empty)).toEqual({ label: "Answered", sub: "no read recorded for this turn" });
  });

  it("the screen prints no completed read and no declared domain", () => {
    const view = mount(<HandoffTraceScreen thread={thread} proposals={[]} onBack={() => {}} />);
    const text = textIn(view.root);
    expect(text).toContain("get_run_kpis · list_scenarios");
    expect(text).toContain("no read recorded for this turn");
    expect(text).toContain("Handed over: the next answer came from the");
    expect(text).not.toMatch(/completed read/i);
    for (const domain of DECLARED) expect(text).not.toContain(domain);
    expect(text).toContain("No proposal has been filed in this thread.");
  });
});

describe("the answer's cited strip", () => {
  it("lists what the answer cites, with no health mark and no validated stamp", () => {
    const msg: ChatMessage = {
      id: "a1",
      role: "assistant",
      content: "The fill rate holds.",
      createdAt: 0,
      parts: [{ kind: "evidence", data: { citations: [{ kind: "run", label: "Baseline run", ref: "run-a" }] } }],
    };
    const view = mount(
      <AnswerBlock
        msg={msg}
        intelId={SC_INTEL[0].id}
        showTrace={false}
        onOpenSources={() => {}}
        onOpenProposal={() => {}}
        onOpenTrace={() => {}}
        onHandOff={() => {}}
      />,
    );
    const text = textIn(view.root);
    expect(text).toContain("citedBaseline run");
    expect(text).not.toMatch(/validated/i);
    // The teal "healthy" dot is gone: no chip carries a status the citation lacks.
    const dots = view.root.findAll((n) => n.props.style?.background === "#14b8c4");
    expect(dots).toHaveLength(0);
  });
});

describe("the phone's proposal screen follows the card", () => {
  const proposal = (over: Record<string, unknown> = {}) => ({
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
    ...over,
  });
  const screen = () => <ProposalScreen proposalId={PROPOSAL_ID} onBack={() => {}} onAccepted={() => {}} onRejected={() => {}} />;
  const disclosure = (view: ReactTestRenderer) => view.root.find((n) => n.type === "button" && n.props["aria-expanded"] !== undefined);
  const primary = (view: ReactTestRenderer) => view.root.findByProps({ "data-action": "primary" });

  it("shows the question, the model, the compute, the arms and the findings; the full table is one click down", () => {
    hook.proposal = proposal();
    const view = mount(screen());
    const text = textIn(view.root);
    expect(text).toContain("Which response to a four-week outage at supplier S1 protects the fill rate best?");
    expect(text).toContain('Follows Validated Model "2026Q4 baseline"');
    expect(text).toContain("30 per arm × 4 arms = 120 (same random numbers in every arm)");
    expect(text).toContain("products.demand_cv is missing for 1 row(s)");
    expect(textIn(disclosure(view))).toContain("Show all settings");
    expect(disclosure(view).props["aria-expanded"]).toBe(false);
    // The arms by name, as the page's card names them (one SpecPlan).
    expect(text).toContain("Expedite inbound freight");
    expect(text).toContain("stated cost 65,000");
    expect(text).not.toContain("reference arm");
    expect(primary(view).props.children).toBe("Approve and run");
    expect(textIn(view.root.findByProps({ "data-note": "" }))).toContain("Nothing runs until you approve.");
    // No reason is invented for a proposal that carries none.
    expect(text).not.toContain("Computed from this project's own data");
  });

  it("the acknowledgment is outside the disclosure and Accept waits for it", async () => {
    hook.proposal = proposal();
    const approve = vi.fn(async () => null);
    hook.approve = approve;
    const view = mount(screen());
    expect(primary(view).props.disabled).toBe(true);
    act(() => disclosure(view).props.onClick());
    const panel = view.root.findByProps({ id: disclosure(view).props["aria-controls"] });
    expect(textIn(panel)).toContain("Expedite inbound freight");
    expect(panel.findAllByProps({ type: "checkbox" })).toHaveLength(0);
    expect(textIn(panel)).not.toContain("products.demand_cv is missing");
    expect(primary(view).props.disabled).toBe(true);
    act(() => view.root.findByProps({ type: "checkbox" }).props.onChange({ target: { checked: true } }));
    expect(primary(view).props.disabled).toBe(false);
    await act(async () => {
      primary(view).props.onClick();
    });
    expect(approve).toHaveBeenCalledWith(PROPOSAL_ID, { acknowledgeWarnings: true });
  });

  it("an expired card says expired, and its buttons are shown, disabled, with the reason", () => {
    hook.proposal = proposal({ status: "expired" });
    const view = mount(screen());
    expect(textIn(view.root.findByProps({ role: "status" }))).toContain("Expired — nobody approved or rejected this card in time");
    expect(primary(view).props.disabled).toBe(true);
    expect(view.root.findByProps({ "data-action": "secondary" }).props.disabled).toBe(true);
    expect(textIn(view.root.findByProps({ "data-note": "" }))).toContain("Expired");
  });
});
