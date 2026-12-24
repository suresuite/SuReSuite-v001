/**
 * The chat thread's reading rules (ai-agents.md section 33): quiet
 * questions, the work line above the answer, a plain error with Retry, the
 * next step under a plain answer, the way back to the latest message.
 */
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { ChatMessage } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { ChatError } from "../ChatError";
import { explainChatError, isFailedQuestion } from "@/lib/chat/chatError";

const RAW =
  'openai request failed (400): { "error": { "message": "On this model, function tools conflict with the requested \'reasoning_effort\'", "type": "invalid_request_error" } }';

const mount = (el: JSX.Element, node?: (e: { type: unknown }) => unknown): ReactTestRenderer => {
  let r!: ReactTestRenderer;
  act(() => { r = create(<MemoryRouter>{el}</MemoryRouter>, node ? { createNodeMock: node as never } : undefined); });
  return r;
};
const words = (n: ReactTestInstance | string): string => (typeof n === "string" ? n : n.children.map(words).join(" ")).replace(/\s+/g, " ").trim();
const by = (r: ReactTestRenderer, prop: string) => r.root.findAll((n) => typeof n.type === "string" && n.props[prop] !== undefined);

const ask: ChatMessage = { id: "u1", role: "user", content: "who are our suppliers?", createdAt: 1 };
const reply: ChatMessage = {
  id: "a1", role: "assistant", content: "You have 11 suppliers.", createdAt: 2,
  toolCalls: [{ name: "get_network_structure", ok: true, row_count: 11 } as never],
};
const stream = (p: Partial<React.ComponentProps<typeof MessageStream>> = {}) => (
  <MessageStream messages={[ask, reply]} loading={false} error={null} threadMode="review" onModeChange={() => {}} mergedMeta onSend={() => {}} {...p} />
);

describe("a failed turn, in plain words", () => {
  it("a provider's refusal is one line; its raw text is kept as the detail", () => {
    const v = explainChatError(RAW);
    expect(v).toEqual({ line: "The model refused this request.", detail: RAW, retryable: true });
    expect(v.line).not.toMatch(/[{}]|400|openai/);
  });
  it("names the other causes, and never offers Retry for an account limit", () => {
    expect(explainChatError("openai request failed (429): slow down").line).toBe("The model is busy right now.");
    expect(explainChatError("Chat service error (503).").line).toBe("The model service did not answer.");
    expect(explainChatError("Your AI budget for this period has been reached.")).toEqual({
      line: "Your AI budget for this period has been reached.", detail: null, retryable: false,
    });
  });
  it("shows the detail only when asked, and Retry calls back", () => {
    const onRetry = vi.fn();
    const r = mount(<ChatError error={RAW} onRetry={onRetry} />);
    expect(by(r, "data-error-detail")).toHaveLength(0);
    expect(words(by(r, "data-chat-error")[0])).not.toContain("invalid_request_error");
    act(() => by(r, "data-retry")[0].props.onClick());
    expect(onRetry).toHaveBeenCalledTimes(1);
    act(() => r.root.findAll((n) => n.type === "button" && n.props["aria-expanded"] === false)[0].props.onClick());
    expect(words(by(r, "data-error-detail")[0])).toContain("invalid_request_error");
  });
  it("offers no Retry when there is nothing to ask again", () => {
    expect(by(mount(<ChatError error={RAW} onRetry={null} />), "data-retry")).toHaveLength(0);
  });
  it("the failed question asked again is the same message; any other question is new", () => {
    expect(isFailedQuestion([ask], "boom", " who are our suppliers? ")).toBe(true);
    expect(isFailedQuestion([ask], null, ask.content)).toBe(false);
    expect(isFailedQuestion([ask], "boom", "something else")).toBe(false);
    expect(isFailedQuestion([ask, reply], "boom", ask.content)).toBe(false);
  });
});

describe("the thread", () => {
  it("the question is quiet and the work line stands above the answer", () => {
    const r = mount(stream());
    const bubble = r.root.findAll((n) => n.type === "div" && n.children[0] === ask.content)[0];
    expect(bubble.props.className).not.toMatch(/bg-foreground/);
    expect(by(r, "data-work-line").map((n) => n.props["data-work-line"])).toEqual(["lead"]);
    const all = words(r.root);
    expect(all.indexOf("1 step")).toBeGreaterThan(-1);
    expect(all.indexOf("1 step")).toBeLessThan(all.indexOf(reply.content));
  });
  it("a plain answer ends in at most two next steps, and pressing one sends its question", () => {
    const onSend = vi.fn();
    const r = mount(stream({ onSend }));
    const buttons = by(r, "data-next-steps")[0].findAll((n) => n.type === "button");
    expect(buttons.map(words)).toEqual(["Most critical supplier", "Stress test results"]);
    act(() => buttons[0].props.onClick());
    expect(onSend).toHaveBeenCalledWith("Which supplier is most critical?");
  });
  it("a question about how to run offers its own choices as buttons, not other questions", () => {
    const onSend = vi.fn();
    const stop = { ...reply, content: 'How do you want to run it?\n- "run as validated" (the model)\n- "run as exploratory" (the project now)' };
    const buttons = by(mount(stream({ messages: [ask, stop], onSend })), "data-next-steps")[0].findAll((n) => n.type === "button");
    expect(buttons.map(words)).toEqual(["Run as validated", "Run as exploratory"]);
    act(() => buttons[0].props.onClick());
    expect(onSend).toHaveBeenCalledWith("run as validated");
  });
  it("only the newest answer offers next steps, and none while a turn runs or has failed", () => {
    const older = mount(stream({ messages: [ask, reply, { ...ask, id: "u2" }, { ...reply, id: "a2" }] }));
    expect(by(older, "data-next-steps")).toHaveLength(1);
    expect(by(mount(stream({ loading: true })), "data-next-steps")).toHaveLength(0);
    expect(by(mount(stream({ error: "boom" })), "data-next-steps")).toHaveLength(0);
  });
  it("scrolled up, the arrow appears and returns to the latest; at the bottom there is none", () => {
    const el = { scrollTop: 900, scrollHeight: 2000, clientHeight: 500 };
    const r = mount(stream(), (e) => (e.type === "div" ? el : null));
    expect(by(r, "data-to-latest")).toHaveLength(0);
    el.scrollTop = 200;
    const box = r.root.findAll((n) => n.type === "div" && typeof n.props.onScroll === "function")[0];
    act(() => box.props.onScroll());
    expect(by(r, "data-to-latest")).toHaveLength(1);
    act(() => by(r, "data-to-latest")[0].props.onClick());
    expect(el.scrollTop).toBe(2000);
    expect(by(r, "data-to-latest")).toHaveLength(0);
  });
});
