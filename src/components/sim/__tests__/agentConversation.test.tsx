/**
 * G23 WP X2.3b — the agents' conversation panel, rendered to static markup.
 */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

import { ConversationView } from "../AgentConversation";
import { normalizeTrace } from "@/lib/sim/decisionTrace";
import { RAW } from "@/lib/sim/__tests__/fixtures/decisionTraceRaw";

type P = Parameters<typeof ConversationView>[0];
const render = (p: Partial<P>) =>
  renderToStaticMarkup(createElement(ConversationView, { trace: null, status: "ready", ...p } as P));

describe("ConversationView", () => {
  it("shows the first week the agents spoke in, with who said what to whom", () => {
    const html = render({ trace: normalizeTrace(RAW, "r1"), repCountTarget: 1 });
    expect(html).toContain("3 messages and 1 decision over");
    expect(html).toContain("Week 12 · 1 message");
    expect(html).toContain("<span class=\"font-medium\">Risk manager</span> shares this week");
    expect(html).toContain("2 decisions of other policies");
  });

  it("offers an inspection run when the run has no trace, or says why it cannot", () => {
    const none = normalizeTrace({ weeks: [] }, "r");
    const offered = render({ trace: none, repCountTarget: 1, onTraceRun: () => {} });
    expect(offered).toContain("Run one replication with the full trace");
    const refused = render({ trace: none, repCountTarget: 5, traceRunNote: "Set this scenario to 1 replication" });
    expect(refused).toContain("only for an inspection run");
    expect(refused).toContain("Set this scenario to 1 replication");
    expect(refused).not.toContain("Run one replication with the full trace");
  });

  it("a trace without the agents says so; a partial one says it is partial", () => {
    const other = normalizeTrace({ weeks: [{ week: 3, records: [{ policy: "backup_supplier", rationale: "x" }] }],
      record_count: 1, dropped: 7 }, "r");
    const html = render({ trace: other, repCountTarget: 1 });
    expect(html).toContain("none is the coordinating agents");
    expect(html).toContain("7");
    expect(html).toContain("Partial");
  });

  it("a refused read is an error, not an empty panel", () => {
    expect(render({ status: "error", error: "cannot read project" })).toContain("could not be read: cannot read project");
  });

  it("tells the story by act: one card per act, with what happened in it", () => {
    const html = render({ trace: normalizeTrace(RAW, "r1"), repCountTarget: 1 });
    for (const act of ["Prepare", "Sense", "Respond", "Recover", "Rehearse"]) expect(html).toContain(act);
    expect(html).toContain("1 entry, from week 12");
    expect(html).toContain("nothing this run");
  });
});
