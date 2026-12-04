/**
 * One brief, three surfaces (ai-agents.md §30.6).
 *
 * The page (`MessageStream`, as `ChatWorkspace` mounts it), the phone thread
 * (`AnswerBlock` in mobile/screens/Thread.tsx) and the floating bubble
 * (`MessageBubble`) each receive the same assistant message. A part of kind
 * "brief" that passes isDecisionBrief IS the answer: it renders in place of
 * the message's text, through the one `DecisionBrief` component, and the other
 * parts render as they always have. A brief this build cannot read is not
 * rendered at all — the message's text is.
 *
 * PARITY is the point of the file: three call sites cannot drift into three
 * answers. Every brief comes from `__fixtures__/briefs.ts`.
 */
import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

// No surface under test reads the database to render a brief; the client is
// mocked so that importing the surfaces cannot open a connection.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { ChatMessage, ChatPart } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { AnswerBlock } from "@/components/intelligence/mobile/screens/Thread";
import { SC_INTEL } from "@/components/intelligence/mobile/intel";
import { MessageBubble } from "@/components/chat/MessageBubble";
import type { DecisionBriefData } from "../../../../../supabase/functions/_shared/decisionBrief";
import { BRIEF_FIXTURES } from "../__fixtures__/briefs";

const { recommend, tie, incomplete, recommendSixArms } = BRIEF_FIXTURES;

/** The reply text a brief replaces — and the fallback when it cannot be read. */
const PROSE = "PROSE-FALLBACK: the reply as plain text.";

const EVIDENCE: ChatPart = {
  kind: "evidence",
  data: {
    verified: true,
    fallback: false,
    citations: [
      { kind: "run", ref: "run-a", label: "Baseline run" },
      { kind: "run", ref: "run-b", label: "Outage run" },
    ],
  },
};

const messageWith = (brief: unknown): ChatMessage => ({
  id: "m-1",
  role: "assistant",
  content: PROSE,
  createdAt: 0,
  parts: [{ kind: "brief", data: brief }, EVIDENCE],
  toolCalls: [
    { name: "compare_strategies", args: {}, ok: true, row_count: 5 },
    { name: "get_run_kpis", args: {}, ok: true, row_count: 4 },
  ],
});

type Surface = (message: ChatMessage, onSend?: (text: string) => void) => ReactElement;

const page: Surface = (message, onSend) => (
  <MessageStream
    messages={[message]}
    loading={false}
    error={null}
    threadMode="ask"
    onModeChange={() => {}}
    mergedMeta
    onSend={onSend}
  />
);

const phone: Surface = (message, onSend) => (
  <AnswerBlock
    msg={message}
    intelId={SC_INTEL[0].id}
    showTrace={false}
    onOpenSources={() => {}}
    onOpenProposal={() => {}}
    onOpenTrace={() => {}}
    onHandOff={() => {}}
    onSend={onSend}
  />
);

const bubble: Surface = (message, onSend) => <MessageBubble message={message} onSend={onSend} />;

const SURFACES: Array<[string, Surface]> = [
  ["the page", page],
  ["the phone thread", phone],
  ["the floating bubble", bubble],
];

/* ── helpers ──────────────────────────────────────────────────────────── */

function mount(surface: Surface, message: ChatMessage, onSend?: (text: string) => void): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<MemoryRouter>{surface(message, onSend)}</MemoryRouter>);
  });
  return view;
}

function spaced(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(spaced).join(" ");
}
const read = (node: ReactTestInstance) => spaced(node).replace(/\s+/g, " ").trim();

const hostIn = (root: ReactTestInstance, pred: (n: ReactTestInstance) => boolean) =>
  root.findAll((n) => typeof n.type === "string" && pred(n));

/** The Decision Brief cards a surface rendered. */
const briefs = (view: ReactTestRenderer) =>
  hostIn(
    view.root,
    (n) => n.type === "section" && n.props.role === "region" && String(n.props["aria-label"]).startsWith("Decision brief: "),
  );

const click = (node: ReactTestInstance) =>
  act(() => {
    node.props.onClick();
  });

const disclosure = (root: ReactTestInstance, label: string) =>
  hostIn(root, (n) => n.type === "button" && n.props["aria-expanded"] !== undefined && read(n).startsWith(label))[0];

/* ── the brief is the answer, on every surface ────────────────────────── */

describe("a valid brief is the answer on every surface", () => {
  it.each(SURFACES)("%s renders the brief in place of the message's text", (_name, surface) => {
    const view = mount(surface, messageWith(recommend));
    const cards = briefs(view);
    expect(cards).toHaveLength(1);
    expect(cards[0].props["data-brief-outcome"]).toBe("recommend");
    expect(read(cards[0])).toContain(recommend.headline);
    // In place of the prose — not above it, not beside it.
    expect(read(view.root)).not.toContain("PROSE-FALLBACK");
  });

  it.each([
    ["recommend", recommend],
    ["tie", tie],
    ["incomplete", incomplete],
    ["recommendSixArms", recommendSixArms],
  ] as Array<[string, DecisionBriefData]>)(
    "PARITY · %s: the page, the phone and the bubble print the same headline and the same figures",
    (_name, brief) => {
      const cards = SURFACES.map(([, surface]) => briefs(mount(surface, messageWith(brief)))[0]);
      expect(cards.every(Boolean)).toBe(true);

      // The same headline, in the one heading the card has.
      const headlines = cards.map((card) => hostIn(card, (n) => n.type === "h3").map(read));
      expect(headlines).toEqual([[brief.headline], [brief.headline], [brief.headline]]);

      // The same figures: every tile, every interval, every stated cost and
      // every verdict word, exactly as the payload printed them.
      const printed = [
        ...brief.figures.map((f) => f.label + " " + f.text),
        ...brief.arms.flatMap((a) => [
          a.delta ? a.delta.text : a.value ? a.value.text : null,
          a.role === "strategy" && a.stated_cost ? a.stated_cost.text : null,
          a.verdict_text,
        ]),
      ].filter((s): s is string => s !== null);
      for (const card of cards) {
        const text = read(card);
        expect(printed.filter((s) => !text.includes(s))).toEqual([]);
      }

      // And nothing else differs: layer 1 reads the same, word for word.
      const [onPage, onPhone, inBubble] = cards.map(read);
      expect(onPhone).toBe(onPage);
      expect(inBubble).toBe(onPage);

      // The same arms named — the payload's.
      const named = cards.map((card) =>
        hostIn(card, (n) => n.props["data-arm-role"] !== undefined).map((row) => row.props["data-recommended"] === "true"),
      );
      const expected = brief.arms.map((a) => a.recommended === true);
      expect(named).toEqual([expected, expected, expected]);
    },
  );

  it.each(SURFACES)("%s posts a next step through the send function it was given", (_name, surface) => {
    const onSend = vi.fn();
    const view = mount(surface, messageWith(recommend), onSend);
    const step = recommend.next_steps.find((s) => s.kind === "send")!;
    const button = hostIn(briefs(view)[0], (n) => n.props["data-step"] === step.id)[0];
    expect(button.props.disabled).toBe(false);
    click(button);
    expect(onSend.mock.calls).toEqual([[step.message]]);
  });

  it.each(SURFACES)("%s keeps rendering the message's other parts", (_name, surface) => {
    // The grounding chip (page, bubble) or the sources row (phone) is still there.
    expect(read(mount(surface, messageWith(recommend)).root)).toMatch(/2 sources|Sources · 2/);
  });

  it.each([
    ["the page", page],
    ["the floating bubble", bubble],
  ] as Array<[string, Surface]>)(
    "%s moves the tool-activity row inside the brief's method layer",
    (_name, surface) => {
      const view = mount(surface, messageWith(recommend));
      // No row of its own under the answer any more.
      expect(read(view.root)).not.toContain("Analyzed project data");

      const card = briefs(view)[0];
      click(disclosure(card, "How this was worked out"));
      expect(read(briefs(view)[0])).toContain("Analyzed project data · 2 steps");
    },
  );
});

/* ── a brief this build cannot read ───────────────────────────────────── */

describe("an invalid brief falls back to the message's text", () => {
  const INVALID: Array<[string, unknown]> = [
    ["a later contract version", { ...recommend, version: 2 }],
    ["an outcome this build does not know", { ...recommend, outcome: "maybe" }],
    ["a truncated payload", { version: 1, headline: "Recommend: something" }],
    ["no payload", null],
  ];

  describe.each(SURFACES)("%s", (_name, surface) => {
    it.each(INVALID)("renders the text, and no brief, for %s", (_what, data) => {
      const view = mount(surface, messageWith(data));
      expect(briefs(view)).toHaveLength(0);
      const text = read(view.root);
      expect(text).toContain(PROSE);
      // Nothing of the unreadable brief leaks out as a half-rendered card.
      expect(text).not.toContain("How this was worked out");
      // The other parts are untouched.
      expect(text).toMatch(/2 sources|Sources · 2/);
    });
  });

  it.each([
    ["the page", page],
    ["the floating bubble", bubble],
  ] as Array<[string, Surface]>)("%s keeps its own tool-activity row when there is no brief to hold it", (_name, surface) => {
    expect(read(mount(surface, messageWith({ ...recommend, version: 2 })).root)).toContain("Analyzed project data");
  });

  it.each(SURFACES)("%s renders a message with no brief part exactly as text", (_name, surface) => {
    const plain: ChatMessage = { id: "m-2", role: "assistant", content: PROSE, createdAt: 0, parts: [EVIDENCE] };
    const view = mount(surface, plain);
    expect(briefs(view)).toHaveLength(0);
    expect(read(view.root)).toContain(PROSE);
  });
});
