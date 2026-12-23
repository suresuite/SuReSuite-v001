// G23 WP X2.3b — the decision trace read back for the agents' conversation.
// The record shape is the engine's (`scsim/core/decisions.py`), pinned on the
// Python side by `test_inspection_run_with_agents_returns_their_messages`.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import {
  agentConversation,
  agentLabel,
  conversationEntry,
  emptyReason,
  fieldsLine,
  filterByAgent,
  normalizeTrace,
  otherPolicyRecords,
  summarizeConversation,
} from "@/lib/sim/decisionTrace";

import { RAW } from "./fixtures/decisionTraceRaw";

describe("normalizeTrace", () => {
  it("orders weeks, keeps emission order, drops what it cannot read", () => {
    const t = normalizeTrace(RAW, "r1");
    expect(t.weeks.map((w) => w.week)).toEqual([12, 13, 14]);
    expect(t.weeks[1].records.map((r) => r.rationale)).toEqual(
      ["msg_cfp", "msg_propose", "alt_confirmed", "coverage_above_threshold"]);
    expect(t.record_count).toBe(6);
  });
  it("a missing or malformed payload is an empty trace, not a crash", () => {
    expect(normalizeTrace(null, "r9")).toMatchObject({ run_id: "r9", weeks: [], record_count: 0, expired: false });
  });
});

describe("the conversation", () => {
  const t = normalizeTrace(RAW, "r1");

  it("reads a message as sender, performative, receiver, subject and round", () => {
    expect(conversationEntry(t.weeks[1].records[0])).toEqual({
      kind: "message", week: 13, round: 1, sender: "orchestrator", receiver: "supplier:S2",
      performative: "cfp", subject: "spare_capacity", content: { units: 40 },
    });
    expect(conversationEntry(t.weeks[1].records[2])).toMatchObject({ kind: "outcome", rationale: "alt_confirmed" });
    expect(conversationEntry(t.weeks[1].records[3])).toBeNull();
  });

  it("keeps only the weeks the agents spoke or acted in, and counts the rest", () => {
    const conv = agentConversation(t);
    expect(conv.map((w) => [w.week, w.messages, w.entries.length])).toEqual([[12, 1, 1], [13, 2, 3]]);
    expect(otherPolicyRecords(t)).toBe(2);
    expect(summarizeConversation(conv)).toEqual({
      weeks: 2, messages: 3, outcomes: 1,
      byPerformative: { inform: 1, cfp: 1, propose: 1 },
      agents: ["orchestrator", "risk", "supplier:S2"],
    });
  });

  it("follows one agent through what it sent, received or did", () => {
    const conv = agentConversation(t);
    expect(filterByAgent(conv, "supplier:S2").map((w) => [w.week, w.entries.length])).toEqual([[13, 2]]);
    expect(filterByAgent(conv, "M1").map((w) => w.entries[0].kind)).toEqual(["outcome"]);
    expect(filterByAgent(conv, null)).toBe(conv);
  });
});

describe("display", () => {
  it("names agents and fields", () => {
    expect(agentLabel("supplier:S2")).toBe("Supplier S2");
    expect(agentLabel("central_planner")).toBe("Central planner");
    expect(agentLabel("rival-1")).toBe("rival-1");
    expect(fieldsLine({ units: 30, bid_pct: 12.5, ok: true, none: null })).toBe("units 30 · bid pct 12.50 · ok yes · none —");
    expect(fieldsLine({ a: 1, b: 2, c: 3 }, 2)).toBe("a 1 · b 2 · +1 more");
  });

  it("says why there is nothing to show", () => {
    const none = normalizeTrace({ weeks: [] }, "r");
    expect(emptyReason(none, { rep_count_target: 10 })).toMatch(/only for an inspection run/);
    expect(emptyReason(none, { rep_count_target: 1 })).toMatch(/computed in the browser/);
    expect(emptyReason({ ...none, expired: true }, { rep_count_target: 1 })).toMatch(/retention/);
    expect(emptyReason(normalizeTrace(RAW, "r1"), { rep_count_target: 1 })).toBeNull();
    expect(emptyReason(null, {})).toBeNull();
  });
});
