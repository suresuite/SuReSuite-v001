/**
 * The three parts COMPOSED, in the real surfaces (ai-agents.md §30.6).
 *
 * The brief, the process line and the approval card each have tests of their
 * own. This file mounts them together, the way a person meets them: the
 * page's `ChatWorkspaceView`, the phone's `ThreadView` and the bubble's
 * `ChatBubblePanel` — the app's own views, not stand-ins — over one scripted
 * thread (parts/__fixtures__/conversation.tsx) in each state a decision
 * question passes through. What is held is the composition:
 *
 *   - each state shows its process line exactly once, and the answered
 *     state shows none outside the brief (the finished plan is folded in);
 *   - the approval card is drawn once (the phone opens it on its own screen);
 *   - the brief is drawn once, in place of the reply's prose;
 *   - a brief's next step posts through the surface's send — on the bubble
 *     too, and the connected bubble hands its send to the panel (review R3).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRef, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
// The phone's page header listens to the window's scroll, which this
// environment has no window for; its title is all that is read here.
vi.mock("@/components/mobile", async (original) => ({
  ...(await original<typeof import("@/components/mobile")>()),
  MobilePageHeader: ({ title }: { title: string }) => <header>{title}</header>,
}));

import { ChatWorkspaceView } from "@/components/intelligence/ChatWorkspace";
import { ThreadView } from "@/components/intelligence/mobile/screens/Thread";
import { ChatBubblePanel } from "@/components/chat/FloatingChatBubble";
import { BRIEF_FIXTURES } from "../parts/__fixtures__/briefs";
import { CARD_OWNS_REASON } from "../parts/processSummary";
import {
  ANSWER_PROSE,
  CONVERSATION_STATES,
  conversation,
  staticParts,
  type ConversationState,
} from "../parts/__fixtures__/conversation";

type Surface = (state: ConversationState, onSend: (text: string) => void) => ReactElement;

const SURFACES: Array<[string, Surface]> = [
  [
    "the page",
    (state, onSend) => {
      const thread = conversation(state);
      return (
        <ChatWorkspaceView
          agentId="risk-analyst"
          onAgentChange={() => {}}
          userName=""
          messages={thread.messages}
          loading={false}
          error={null}
          threadMode="ask"
          onModeChange={() => {}}
          onSend={onSend}
          liveParts={staticParts(thread)}
          composer={<div />}
        />
      );
    },
  ],
  [
    "the phone",
    (state, onSend) => {
      const thread = conversation(state);
      return (
        <ThreadView
          threadTitle={thread.messages[0].content}
          threadAgentId="risk-analyst"
          messages={thread.messages}
          loading={false}
          turnStartedAt={null}
          error={null}
          input=""
          onInputChange={() => {}}
          onSubmit={() => {}}
          inputRef={createRef<HTMLTextAreaElement>()}
          activeIntelId="disruption-sentinel"
          modelLabel="GPT-5"
          attached={[]}
          onBack={() => {}}
          onOpenAttach={() => {}}
          onOpenIntelSheet={() => {}}
          onOpenSources={() => {}}
          onOpenProposal={() => {}}
          onOpenTrace={() => {}}
          onHandOff={() => {}}
          onSend={onSend}
          liveParts={staticParts(thread)}
        />
      );
    },
  ],
  [
    "the bubble",
    (state, onSend) => {
      const thread = conversation(state);
      return (
        <ChatBubblePanel
          messages={thread.messages}
          loading={false}
          error={null}
          input=""
          onInputChange={() => {}}
          onSubmit={() => {}}
          onSend={onSend}
          hasProject
          liveParts={staticParts(thread)}
        />
      );
    },
  ],
];

function mount(element: ReactElement): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<MemoryRouter>{element}</MemoryRouter>);
  });
  return view;
}

const hostIn = (root: ReactTestInstance, pred: (n: ReactTestInstance) => boolean) =>
  root.findAll((n) => typeof n.type === "string" && pred(n));
const lines = (view: ReactTestRenderer) =>
  hostIn(view.root, (n) => n.props["data-process-state"] !== undefined).map((n) => n.props["data-process-state"]);
const cards = (view: ReactTestRenderer) =>
  hostIn(view.root, (n) => n.props["data-proposal-status"] !== undefined).map((n) => n.props["data-proposal-status"]);
const briefs = (view: ReactTestRenderer) => hostIn(view.root, (n) => n.props["data-brief-outcome"] !== undefined);
function spaced(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(spaced).join(" ");
}

const LINE: Record<ConversationState, string[]> = {
  waiting: ["awaiting_approval"],
  running: ["awaiting_run"],
  failed: ["failed"],
  // Folded into the brief's collapsed "How this was worked out".
  answered: [],
};

describe.each(SURFACES)("the conversation on %s", (surfaceName, surface) => {
  it.each(CONVERSATION_STATES)("%s: one process line, one card, and one brief only once answered", (state) => {
    const view = mount(surface(state, () => {}));
    expect(lines(view)).toEqual(LINE[state]);
    // The phone opens a proposal on its own screen; the page and the bubble draw the card in the turn.
    expect(cards(view)).toEqual(surfaceName === "the phone" ? [] : [conversation(state).card.status]);
    expect(briefs(view)).toHaveLength(state === "answered" ? 1 : 0);
    // A brief is the answer: the prose it replaces is never beside it.
    expect(spaced(view.root)).not.toContain(ANSWER_PROSE);
  });

  it.each(["waiting", "running", "failed"] as ConversationState[])(
    "%s: the turn's tool activity is inside the process line, not a second process row",
    (state) => {
      const view = mount(surface(state, () => {}));
      // The phone never drew an activity row; the page and the bubble did.
      expect(spaced(view.root)).not.toContain("Analyzed project data");
      if (surfaceName === "the phone") return;
      const line = hostIn(view.root, (n) => n.props["data-process-state"] !== undefined)[0];
      act(() => hostIn(line, (n) => n.type === "button" && n.props["aria-expanded"] === false)[0].props.onClick());
      expect(spaced(line)).toContain("Analyzed project data");
    },
  );

  // ui-F2: this used to hold "the card owns the quota reason" over a card
  // carrying an apply_error — a state the daily-quota path never leaves. The
  // refusal writes nothing to the card, so the card says "applying…" and the
  // line is the one place left that can say why. It says it, once, on every
  // surface; and it does not point at a card that is silent.
  it("failed: the daily quota left the card approved with no reason, so the line prints the reason", () => {
    const view = mount(surface("failed", () => {}));
    const reason = conversation("failed").plan.plan.steps.find((s) => s.status === "failed")!.note!;
    expect(conversation("failed").card.applyError).toBeNull();
    const line = hostIn(view.root, (n) => n.props["data-process-state"] === "failed")[0];
    expect(spaced(line)).toContain("Failed");
    expect(spaced(line)).toContain(reason);
    expect(spaced(line)).not.toContain(CARD_OWNS_REASON);
    // The reason is printed exactly once on every surface — by the line.
    expect(spaced(view.root).split(reason).length - 1).toBe(1);
    if (surfaceName === "the phone") {
      expect(hostIn(view.root, (n) => n.props["data-proposal-row"] !== undefined)).toHaveLength(1);
    } else {
      const card = hostIn(view.root, (n) => n.props["data-proposal-status"] !== undefined)[0];
      expect(spaced(card)).not.toContain(reason);
    }
  });

  it.each(["waiting", "running", "failed"] as ConversationState[])(
    "%s: the card comes first and the process line under it",
    (state) => {
      const view = mount(surface(state, () => {}));
      const order = hostIn(
        view.root,
        (n) =>
          n.props["data-process-state"] !== undefined ||
          n.props["data-proposal-status"] !== undefined ||
          n.props["data-proposal-row"] !== undefined,
      ).map((n) => (n.props["data-process-state"] !== undefined ? "line" : "card"));
      expect(order).toEqual(["card", "line"]);
    },
  );

  it("answered: a next step of the brief posts through the surface's send", () => {
    const onSend = vi.fn();
    const view = mount(surface("answered", onSend));
    const step = BRIEF_FIXTURES.recommend.next_steps.find((s) => s.kind === "send")!;
    const button = hostIn(briefs(view)[0], (n) => n.props["data-step"] === step.id)[0];
    expect(button.props.disabled).toBe(false);
    act(() => button.props.onClick());
    expect(onSend.mock.calls).toEqual([[step.message]]);
  });
});

describe("the connected bubble", () => {
  it("hands its send to the panel, so a next step works in the bubble as on the page (review R3)", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(join(here, "..", "FloatingChatBubble.tsx"), "utf8");
    const panel = source.slice(source.indexOf("<ChatBubblePanel"), source.indexOf("/>", source.indexOf("<ChatBubblePanel")));
    expect(panel).toMatch(/\bonSend=\{sendFollowUp\}/);
    // …and that send posts the message through the chat, not into the composer.
    expect(source).toMatch(/const sendFollowUp = \(text: string\) => \{[^}]*void send\(text,/);
  });
});
