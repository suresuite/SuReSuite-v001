/**
 * The process, on three surfaces (ai-agents.md §30.6).
 *
 * The page (`MessageStream`), the phone thread (`AnswerBlock`) and the
 * floating bubble (`MessageBubble`) each show a plan through the ONE
 * connected line, `PlanCard`; a turn in flight is the one honest line on all
 * of them; and when the brief arrives its finished plan folds into the
 * brief's "How this was worked out" layer — while a plan that still waits
 * keeps its own line under the answer, because a waiting state is never one
 * click down.
 *
 * `PlanCard` reads the database and has its own tests; here it is a marker,
 * so what is held is WHERE each surface puts it.
 */
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactElement } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/chat/PlanCard", () => ({
  PlanCard: ({ data }: { data: { status: string } }) => <div data-plan-line={data.status}>plan line: {data.status}</div>,
}));

import type { ChatMessage, ChatPart } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { AnswerBlock } from "@/components/intelligence/mobile/screens/Thread";
import { SC_INTEL } from "@/components/intelligence/mobile/intel";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { BRIEF_FIXTURES } from "../parts/__fixtures__/briefs";
import { PROCESS_FIXTURES } from "../parts/__fixtures__/process";

const planPart = (name: keyof typeof PROCESS_FIXTURES): ChatPart => ({ kind: "plan", data: PROCESS_FIXTURES[name].plan });
const briefPart: ChatPart = { kind: "brief", data: BRIEF_FIXTURES.recommend };

const message = (parts: ChatPart[]): ChatMessage => ({ id: "m-1", role: "assistant", content: "The reply.", createdAt: 0, parts });

type Surface = (m: ChatMessage, loading?: boolean) => ReactElement;
const SURFACES: Record<string, Surface> = {
  page: (m, loading = false) => (
    <MessageStream messages={[m]} loading={loading} error={null} threadMode="ask" onModeChange={() => {}} mergedMeta />
  ),
  phone: (m) => (
    <AnswerBlock
      msg={m}
      intelId={SC_INTEL[0].id}
      showTrace={false}
      onOpenSources={() => {}}
      onOpenProposal={() => {}}
      onOpenTrace={() => {}}
      onHandOff={() => {}}
    />
  ),
  bubble: (m) => <MessageBubble message={m} />,
};

function mount(element: ReactElement): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<MemoryRouter>{element}</MemoryRouter>);
  });
  return view;
}
function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}
const planLines = (view: ReactTestRenderer) => view.root.findAll((n) => typeof n.type === "string" && n.props["data-plan-line"] !== undefined);
const method = (view: ReactTestRenderer) =>
  view.root.find((n) => n.type === "button" && n.props["aria-expanded"] !== undefined && textIn(n).startsWith("How this was worked out"));

describe.each(Object.entries(SURFACES))("the plan line on the %s", (_name, surface) => {
  it("a waiting plan is a line of its own under the reply", () => {
    const view = mount(surface(message([planPart("awaitingApproval")])));
    expect(planLines(view).map((n) => n.props["data-plan-line"])).toEqual(["active"]);
    expect(textIn(view.root)).toContain("The reply.");
  });

  it("when the brief arrives, its finished plan folds into how it was worked out", () => {
    const view = mount(surface(message([briefPart, planPart("done")])));
    // Folded: not on the face of the answer…
    expect(planLines(view)).toHaveLength(0);
    // …and one click down, inside the brief's method layer.
    act(() => method(view).props.onClick());
    const panel = view.root.findByProps({ id: method(view).props["aria-controls"] });
    expect(panel.findAll((n) => typeof n.type === "string" && n.props["data-plan-line"] === "done")).toHaveLength(1);
    expect(planLines(view)).toHaveLength(1);
  });

  it("a plan that still waits is never folded away, brief or no brief", () => {
    const view = mount(surface(message([briefPart, planPart("runningTwoOfFour")])));
    expect(planLines(view).map((n) => n.props["data-plan-line"])).toEqual(["active"]);
    const face = planLines(view)[0];
    act(() => method(view).props.onClick());
    const panel = view.root.findByProps({ id: method(view).props["aria-controls"] });
    expect(panel.findAll((n) => n === face)).toHaveLength(0);
    expect(planLines(view)).toHaveLength(1);
  });

  it("a failed plan keeps its line too: the reason is not one click down", () => {
    const view = mount(surface(message([briefPart, planPart("failed")])));
    expect(planLines(view).map((n) => n.props["data-plan-line"])).toEqual(["failed"]);
  });
});

describe("a turn in flight", () => {
  it("the page says it is working and how long — and names no step", () => {
    vi.useFakeTimers();
    const view = mount(SURFACES.page(message([]), true));
    const line = view.root.findByProps({ "data-in-flight": "" });
    expect(textIn(line)).toBe("Working on it0 s");
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(textIn(line)).toBe("Working on it9 s");
    expect(textIn(view.root)).not.toMatch(/Thinking/);
    act(() => view.unmount());
    vi.useRealTimers();
  });

  it("no surface still says Thinking", () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
    for (const file of ["chat/FloatingChatBubble.tsx", "intelligence/MessageStream.tsx", "intelligence/mobile/screens/WorkingState.tsx"]) {
      const text = readFileSync(join(root, file), "utf8");
      expect(text, file).not.toMatch(/Thinking/);
      expect(text, file).toMatch(/InFlightLine/);
    }
  });
});
