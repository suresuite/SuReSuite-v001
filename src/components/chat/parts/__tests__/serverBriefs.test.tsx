/**
 * The SERVER's own briefs, on every surface (ai-agents.md §30.6).
 *
 * The other tests here render hand-written fixtures. This one renders what
 * the decide skill actually wrote: one golden brief per outcome under
 * project-ai-chat/eval/fixtures/decision/briefs/, kept current by a server
 * test. Every file in that directory is read — a new golden is covered the
 * day it lands — and each must be a brief this build can render
 * (isDecisionBrief) that holds the contract's invariants (briefViolations),
 * and then reads, on the page, the phone and the bubble:
 *
 *   - the headline, every figure and every interval exactly as written, each
 *     arm once — a strategy as a row, the baseline and the reference as the
 *     tile of the figure read from their run (briefLayout.ts);
 *   - the word "recommended" on exactly the arms the payload names;
 *   - the primary next step as the one button and every other step quiet,
 *     each a 44px target on a phone;
 *   - without a crash when any optional field is null or empty.
 *
 * Nothing here is copied from the server: the files are read as they are.
 */
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { ChatMessage } from "@/hooks/useProjectChat";
import { MessageStream } from "@/components/intelligence/MessageStream";
import { AnswerBlock } from "@/components/intelligence/mobile/screens/Thread";
import { SC_INTEL } from "@/components/intelligence/mobile/intel";
import { MessageBubble } from "@/components/chat/MessageBubble";
import {
  briefViolations,
  isDecisionBrief,
  type DecisionBriefData,
} from "../../../../../supabase/functions/_shared/decisionBrief";
import { layerOneStrings, rowArms, rowShows, tileDeltas } from "./briefLayout";

const DIR = "../../../../../supabase/functions/project-ai-chat/eval/fixtures/decision/briefs/";

const GLOBBED = import.meta.glob("../../../../../supabase/functions/project-ai-chat/eval/fixtures/decision/briefs/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

const SERVER: Array<[string, unknown]> = Object.entries(GLOBBED)
  .map(([path, data]) => [path.slice(path.lastIndexOf("/") + 1), data] as [string, unknown])
  .sort(([a], [b]) => a.localeCompare(b));

/** The server's briefs as typed data — only after the first test vouched for them. */
const BRIEFS = SERVER as Array<[string, DecisionBriefData]>;

/* ── surfaces ─────────────────────────────────────────────────────────── */

const PROSE = "PROSE-FALLBACK: the reply as plain text.";

const messageWith = (brief: unknown): ChatMessage => ({
  id: "m-1",
  role: "assistant",
  content: PROSE,
  createdAt: 0,
  parts: [{ kind: "brief", data: brief }],
  toolCalls: [{ name: "compare_strategies", args: {}, ok: true, row_count: 4 }],
});

type Surface = (message: ChatMessage, onSend?: (text: string) => void) => ReactElement;

const SURFACES: Array<[string, Surface]> = [
  [
    "the page",
    (message, onSend) => (
      <MessageStream messages={[message]} loading={false} error={null} threadMode="ask" onModeChange={() => {}} mergedMeta onSend={onSend} />
    ),
  ],
  [
    "the phone thread",
    (message, onSend) => (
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
    ),
  ],
  ["the floating bubble", (message, onSend) => <MessageBubble message={message} onSend={onSend} />],
];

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
const briefCards = (view: ReactTestRenderer) =>
  hostIn(view.root, (n) => n.type === "section" && String(n.props["aria-label"] ?? "").startsWith("Decision brief: "));

/* ── the files ────────────────────────────────────────────────────────── */

describe("the server's golden briefs", () => {
  it("every file in the directory is read, one per outcome at least", () => {
    const onDisk = readdirSync(fileURLToPath(new URL(DIR, import.meta.url)))
      .filter((f) => f.endsWith(".json"))
      .sort();
    expect(SERVER.map(([name]) => name).sort()).toEqual(onDisk);
    expect(onDisk.length).toBeGreaterThanOrEqual(8);
    const outcomes = new Set(SERVER.map(([, b]) => (b as { outcome?: string }).outcome));
    expect([...outcomes].sort()).toEqual(
      ["impact_only", "incomplete", "none_helps", "none_meets_target", "none_needed", "none_resolved", "recommend", "tie"],
    );
  });

  it.each(SERVER)("%s is a brief this build renders, and holds every invariant", (_name, data) => {
    expect(isDecisionBrief(data)).toBe(true);
    expect(briefViolations(data as DecisionBriefData)).toEqual([]);
  });
});

describe.each(SURFACES)("%s renders the server's briefs as written", (_surfaceName, surface) => {
  it.each(BRIEFS)("%s: the headline, every figure and every interval, as given", (_name, brief) => {
    const view = mount(surface, messageWith(brief));
    const cards = briefCards(view);
    expect(cards).toHaveLength(1);
    expect(cards[0].props["data-brief-outcome"]).toBe(brief.outcome);
    // In place of the prose.
    expect(read(view.root)).not.toContain("PROSE-FALLBACK");

    expect(hostIn(cards[0], (n) => n.type === "h3").map(read)).toEqual([brief.headline]);
    const text = read(cards[0]);
    const printed = [
      brief.reason,
      brief.trust.text,
      ...layerOneStrings(brief),
      ...brief.next_steps.map((s) => s.label),
    ].filter((s): s is string => typeof s === "string" && s.length > 0);
    expect(printed.filter((s) => !text.includes(s))).toEqual([]);

    // Each figure and each interval is an element of its own whose text is
    // EXACTLY the payload's — not a number the client formatted that happens
    // to sit beside the plot's accessible name.
    const exact = (root: ReactTestInstance, s: string) =>
      hostIn(root, (n) => n.type !== "title" && n.children.length > 0 && read(n) === s).length > 0;
    expect(brief.figures.filter((f) => !exact(cards[0], f.text)).map((f) => f.text)).toEqual([]);
    const rows = hostIn(cards[0], (n) => n.props["data-arm-role"] !== undefined);
    const expectedRows = rowArms(brief);
    expect(rows).toHaveLength(expectedRows.length);
    const missing = expectedRows.flatMap((a, i) => {
      const shown = rowShows(a);
      return shown && !exact(rows[i], shown) ? [a.label + ": " + shown] : [];
    });
    expect(missing).toEqual([]);
    // A tile's difference is the payload's text too, in an element of its own.
    const tiles = hostIn(cards[0], (n) => n.props["data-figure"] !== undefined);
    expect(tiles).toHaveLength(brief.figures.length);
    const tileMissing = tileDeltas(brief).flatMap((d, i) => (d && !exact(tiles[i], d) ? [brief.figures[i].label + ": " + d] : []));
    expect(tileMissing).toEqual([]);
  });

  it.each(BRIEFS)("%s: \"recommended\" only on the arms the payload names", (_name, brief) => {
    const card = briefCards(mount(surface, messageWith(brief)))[0];
    const rows = hostIn(card, (n) => n.props["data-arm-role"] !== undefined);
    const expected = rowArms(brief);
    expect(rows).toHaveLength(expected.length);
    rows.forEach((row, i) => {
      const named = expected[i].recommended === true;
      expect(row.props["data-recommended"] === "true").toBe(named);
      expect(/\brecommended\b/i.test(read(row))).toBe(named);
    });
  });

  it.each(BRIEFS)("%s: the primary step is the one button, every other step quiet and live", (_name, brief) => {
    const onSend = vi.fn();
    const card = briefCards(mount(surface, messageWith(brief), onSend))[0];
    const steps = hostIn(card, (n) => n.props["data-step"] !== undefined);
    expect(steps.map((s) => s.props["data-step"])).toEqual(
      [...brief.next_steps.filter((s) => s.primary), ...brief.next_steps.filter((s) => !s.primary)].map((s) => s.id),
    );
    for (const step of steps) {
      const spec = brief.next_steps.find((s) => s.id === step.props["data-step"])!;
      const cls = String(step.props.className);
      // A filled button for the primary step only; a 44px target on a phone for every one.
      expect(cls.includes("bg-foreground")).toBe(spec.primary === true);
      expect(cls).toContain("min-h-11");
      if (spec.kind === "link") {
        expect(step.type).toBe("a");
        expect(step.props.href).toBe(spec.href);
      } else {
        expect(step.props.disabled).toBe(false);
        act(() => step.props.onClick());
        expect(onSend).toHaveBeenLastCalledWith(spec.message);
      }
    }
  });

  it.each(BRIEFS)("%s: no crash when any optional field is null or empty", (_name, brief) => {
    const thin: Array<[string, unknown]> = [
      ["no persona", { ...brief, persona: null }],
      ["no interpretation", { ...brief, interpretation: null }],
      ["an empty rule and method summary", { ...brief, rule: "", method_summary: "" }],
      ["no target", { ...brief, question: { ...brief.question, target: null } }],
      ["no deviations", { ...brief, trust: { ...brief.trust, deviations: [] } }],
      ["no figures, steps, method or limits", { ...brief, figures: [], next_steps: [], method: [], assumptions: [] }],
      ["no details and no runs", { ...brief, details: [], runs: [] }],
      ["details and runs missing", { ...brief, details: null, runs: null, next_steps: null }],
      [
        "every arm without a value, an interval or a cost",
        { ...brief, arms: brief.arms.map((a) => ({ ...a, value: null, delta: null, stated_cost: null })) },
      ],
      ["no arms", { ...brief, arms: [] }],
    ];
    for (const [what, data] of thin) {
      const view = mount(surface, messageWith(data));
      const cards = briefCards(view);
      expect(cards, what).toHaveLength(1);
      expect(hostIn(cards[0], (n) => n.type === "h3").map(read), what).toEqual([brief.headline]);
    }
  });
});
