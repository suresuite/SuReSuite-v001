/**
 * Short answers (ai-agents.md section 37), on the page, the phone and the
 * bubble: the sentence first, the full answer one press away, and never
 * hidden: what waits for the user and what kind of result this is.
 */
import { createRef, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/mobile", async (original) => ({
  ...(await original<typeof import("@/components/mobile")>()),
  MobilePageHeader: ({ title }: { title: string }) => <header>{title}</header>,
}));

import type { ChatMessage } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { ThreadView } from "@/components/intelligence/mobile/screens/Thread";
import { ChatBubblePanel } from "@/components/chat/FloatingChatBubble";
import type { LiveParts } from "../parts/liveParts";
import { ProcessLine } from "../parts/ProcessLine";
import { BRIEF_FIXTURES } from "../parts/__fixtures__/briefs";

const PROSE = "The whole reply, with every assumption in it.";
const short = (data: object = {}) => ({
  kind: "short" as const,
  data: {
    version: 1, text: "Let the planning agents respond.", note: "Exploratory, not a validated result",
    bars: { title: "Demand delivered", rows: [{ label: "No response", text: "80%", fill: 0.8 }, { label: "With the planning agents", text: "100%", fill: 1 }] },
    ...data,
  },
});
const plan = (status: string) => ({
  kind: "plan" as const,
  data: { plan_id: "p", title: "Study", status: "active", steps: [{ id: "run", label: "Run", status }, { id: "answer", label: "Answer", status: "pending" }] },
});
const liveParts: LiveParts = {
  plan: (d, activity, opts) => <ProcessLine plan={d} now={0} toolActivity={activity} quiet={opts?.quiet} />,
  proposal: (id) => <div data-proposal={id}>the card</div>,
};
const thread = (parts: unknown[], after = false) => [
  { id: "u", role: "user", content: "What should we do?", createdAt: 1 },
  { id: "a", role: "assistant", content: PROSE, createdAt: 2, parts },
  ...(after ? [{ id: "u2", role: "user", content: "Thanks", createdAt: 3 }] : []),
] as ChatMessage[];

const no = () => {};
const SURFACES: Array<[string, (m: ChatMessage[], onSend: (t: string) => void) => ReactElement]> = [
  ["page", (messages, onSend) => <MessageStream messages={messages} loading={false} error={null} threadMode="ask" onModeChange={no} mergedMeta onSend={onSend} liveParts={liveParts} />],
  ["phone", (messages, onSend) => (
    <ThreadView
      threadTitle="t" threadAgentId="risk-analyst" messages={messages} loading={false} turnStartedAt={null} error={null}
      input="" onInputChange={no} onSubmit={no} inputRef={createRef<HTMLTextAreaElement>()} activeIntelId="disruption-sentinel" modelLabel="m" attached={[]}
      onBack={no} onOpenAttach={no} onOpenIntelSheet={no} onOpenSources={no} onOpenProposal={no} onOpenTrace={no} onHandOff={no} onSend={onSend} liveParts={liveParts}
    />
  )],
  ["bubble", (messages, onSend) => (
    <ChatBubblePanel messages={messages} loading={false} error={null} input="" onInputChange={no} onSubmit={no} onSend={onSend} hasProject liveParts={liveParts} />
  )],
];

const textIn = (n: ReactTestInstance | string): string => (typeof n === "string" ? n : n.children.map(textIn).join(""));
const has = (v: ReactTestRenderer, prop: string) => v.root.findAll((n) => typeof n.type === "string" && n.props[prop] !== undefined);
function mount(el: ReactElement) {
  let v!: ReactTestRenderer;
  act(() => { v = create(<MemoryRouter>{el}</MemoryRouter>); });
  return v;
}
const press = (n: ReactTestInstance) => act(() => n.props.onClick());

describe.each(SURFACES)("a short answer on the %s", (_name, draw) => {
  it("shows the sentence, the bars and what the result is; the full answer opens on a press", () => {
    const v = mount(draw(thread([short(), { kind: "brief", data: BRIEF_FIXTURES.recommend }]), no));
    const all = textIn(v.root);
    for (const t of ["Let the planning agents respond.", "Demand delivered", "80%", "100%", "Exploratory, not a validated result"]) expect(all).toContain(t);
    expect(all).not.toContain(BRIEF_FIXTURES.recommend.headline);
    press(has(v, "data-short-toggle")[0]);
    expect(textIn(v.root)).toContain(BRIEF_FIXTURES.recommend.headline);
    expect(has(v, "data-brief-outcome")).toHaveLength(1);
  });

  it("keeps the approval card in view, says nothing twice, and has the whole reply in the details", () => {
    const v = mount(draw(thread([short({ bars: undefined }), { kind: "proposal", data: { proposal_id: "p1", agent: "Experiment Designer" } }, plan("awaiting_approval")]), no));
    expect(textIn(v.root)).toMatch(/the card|See the proposal/);
    expect(textIn(v.root)).not.toContain(PROSE);
    expect(has(v, "data-process-state")).toHaveLength(0);
    press(has(v, "data-short-toggle")[0]);
    expect(textIn(v.root)).toContain(PROSE);
  });

  it("shows the progress of a study that runs, without a press", () => {
    const v = mount(draw(thread([short(), plan("awaiting_run")]), no));
    expect(has(v, "data-process-state").map((n) => n.props["data-process-state"])).toEqual(["awaiting_run"]);
  });

  it("offers its reply only while it is the newest message", () => {
    const send = vi.fn();
    const ask = short({ bars: undefined, actions: [{ id: "x", label: "Take a rough look", kind: "send", message: "Run it anyway as exploratory" }] });
    press(has(mount(draw(thread([ask]), send)), "data-step")[0]);
    expect(send).toHaveBeenCalledWith("Run it anyway as exploratory");
    expect(has(mount(draw(thread([ask], true), send)), "data-step")).toHaveLength(0);
  });

  it("a short form it cannot vouch for leaves the full answer", () => {
    const v = mount(draw(thread([short({ version: 2 })]), no));
    expect(has(v, "data-short-answer")).toHaveLength(0);
    expect(textIn(v.root)).toContain(PROSE);
  });
});
