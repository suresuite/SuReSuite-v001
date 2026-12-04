/**
 * The client halves of ai-agents.md §30.5 DF-13 (N2) and DF-14 (N3), pinned
 * in the two hooks that own them.
 *
 *  - DF-13: a rejected card fails its bound plan step AND posts the resume
 *    turn, so the server closes the plan with the rejection reply and the
 *    exact Lab steps (useProposals.tsx advanceBoundStep, the failed branch).
 *    Any other failed apply (a quota refusal) fails the step and posts
 *    nothing: the card says why, and the plan waits for Retry or Reject.
 *  - DF-14: a resume the server answers `noop` (the plan was already
 *    answered) renders nothing and appends nothing (useProjectChat.ts
 *    sendResume).
 */
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CARD = "11111111-1111-4111-8111-111111111111";
const THREAD = "22222222-2222-4222-8222-222222222222";
const PLAN = "plan-1";

const h = vi.hoisted(() => {
  const log: string[] = [];
  const rpc = vi.fn();
  const invoke = vi.fn();
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: { thread_id: "22222222-2222-4222-8222-222222222222" }, error: null }),
  };
  const channel = { on: () => channel, subscribe: () => channel };
  const threads = {
    threads: [{ id: "t1", messages: [], projectId: "p1", agentId: "vv-analyst" }],
    getServerThreadId: () => "22222222-2222-4222-8222-222222222222",
    setThreadMessages: vi.fn(),
    clearThread: vi.fn(),
    appendMessageToStore: vi.fn(),
  };
  return { log, rpc, invoke, query, channel, threads };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: h.rpc,
    from: () => h.query,
    channel: () => h.channel,
    removeChannel: () => undefined,
    functions: { invoke: h.invoke },
  },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1", email: "u1@example.com" } }) }));
vi.mock("@/hooks/useCapabilities", () => ({
  useCapabilities: () => ({ can: () => true, isModelAllowed: () => ({ ok: true }), checkBudget: () => ({ ok: true }) }),
}));
vi.mock("@/hooks/useChatThreads", () => ({ useChatThreads: () => h.threads }));
vi.mock("@/components/chat/ModeSwitch", () => ({ chatModesUiEnabled: () => false }));
vi.mock("@/components/chat/ModelPicker", () => ({ DEFAULT_MODEL_ID: "gpt-5" }));

import { useProposals } from "@/hooks/useProposals";
import { useProjectChat } from "@/hooks/useProjectChat";
import { _resetPlanResumeState, postPlanResume, registerPlanResumePoster } from "@/lib/chat/planResume";

let view: ReactTestRenderer | null = null;

beforeEach(() => {
  _resetPlanResumeState();
  h.log.length = 0;
  h.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    h.log.push(`rpc:${name}${args?.p_status ? `:${String(args.p_status)}` : ""}`);
    if (name === "list_chat_plans") {
      return { data: [{ id: PLAN, status: "active", steps: [{ id: "approve", status: "awaiting_approval", ref: { proposal_id: CARD } }] }], error: null };
    }
    if (name === "list_agent_proposals") return { data: [], error: null };
    return { data: null, error: null };
  });
});

afterEach(() => {
  if (view) act(() => view!.unmount());
  view = null;
  h.rpc.mockReset();
  h.invoke.mockReset();
  vi.clearAllMocks();
});

describe("DF-13 (N2): a rejected card closes its plan", () => {
  let actions: ReturnType<typeof useProposals>;
  function Probe() {
    actions = useProposals("p1");
    return null;
  }

  it("fails the bound step with the note `rejected`, THEN posts the resume", async () => {
    const poster = vi.fn(() => { h.log.push("resume"); });
    registerPlanResumePoster(THREAD, poster);
    await act(async () => { view = create(createElement(Probe)); });
    await act(async () => { await actions.reject(CARD); });

    const advance = h.rpc.mock.calls.find(([n]) => n === "advance_chat_plan_step");
    expect(advance?.[1]).toMatchObject({ p_plan_id: PLAN, p_step_id: "approve", p_status: "failed", p_note: "rejected" });
    expect(poster).toHaveBeenCalledTimes(1);
    expect(poster).toHaveBeenCalledWith(PLAN);
    // The server reads a FAILED step: the resume follows the RPC, never precedes it.
    expect(h.log.indexOf("rpc:advance_chat_plan_step:failed")).toBeLessThan(h.log.indexOf("resume"));
  });

  it("a failed apply (the quota) fails the step and posts no resume: the card owns the reason", async () => {
    const poster = vi.fn();
    registerPlanResumePoster(THREAD, poster);
    h.invoke.mockResolvedValue({ data: { error: "Daily run quota reached: 8 of 10 used." }, error: null });
    await act(async () => { view = create(createElement(Probe)); });
    let msg: string | null = null;
    await act(async () => { msg = await actions.approve(CARD); });

    expect(msg).toBe("Daily run quota reached: 8 of 10 used.");
    const advance = h.rpc.mock.calls.find(([n]) => n === "advance_chat_plan_step");
    expect(advance?.[1]).toMatchObject({ p_status: "failed", p_note: "Daily run quota reached: 8 of 10 used." });
    expect(poster).not.toHaveBeenCalled();
  });
});

describe("DF-14 (N3): a second completion event posts nothing", () => {
  let chat: ReturnType<typeof useProjectChat>;
  function Probe() {
    chat = useProjectChat("t1");
    return null;
  }

  async function resume() {
    await act(async () => {
      expect(postPlanResume(THREAD, PLAN)).toBe(true);
      await new Promise((r) => setTimeout(r, 0));
    });
  }

  it("a resume answered `noop` renders nothing and appends nothing", async () => {
    h.invoke.mockResolvedValue({ data: { reply: "", parts: [], noop: true }, error: null });
    await act(async () => { view = create(createElement(Probe)); });
    await resume();

    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(h.invoke.mock.calls[0][1].body).toMatchObject({ resume_plan_id: PLAN });
    expect(chat.messages).toHaveLength(0);
    expect(chat.error).toBeNull();
    expect(h.threads.setThreadMessages).not.toHaveBeenCalled();
    expect(h.threads.appendMessageToStore).not.toHaveBeenCalled();
  });

  it("control: an answered resume is rendered once", async () => {
    h.invoke.mockResolvedValue({ data: { reply: "The study is done.", parts: [] }, error: null });
    await act(async () => { view = create(createElement(Probe)); });
    await resume();

    expect(chat.messages).toHaveLength(1);
    expect(chat.messages[0].content).toBe("The study is done.");
    expect(h.threads.appendMessageToStore).toHaveBeenCalledTimes(1);
  });
});
