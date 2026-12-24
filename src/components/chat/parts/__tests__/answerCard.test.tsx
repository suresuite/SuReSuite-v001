/**
 * The Answer Card (ai-agents.md §30.6; owner design 2026-12-05) — the
 * SERVER's own cards, on every surface.
 *
 * Every file under project-ai-chat/eval/fixtures/answers/ is a card a skill
 * actually wrote (critical, central nodes, stress test, pre-run check, a
 * sweep), kept current by a server test. Each must be a card this build can
 * read (isAnswerCard) that holds its invariants (answerViolations), and then:
 *
 *   - on the page, the phone and the bubble it renders IN PLACE of the
 *     message's text, through the one AnswerCard, and the three read the
 *     same, word for word;
 *   - every figure, bar and row prints exactly the payload's text, and no
 *     number appears that the payload did not print (the card computes
 *     nothing);
 *   - a mark's colour is the payload's tone, and the row says it in words;
 *   - Chart / Table shows the same figures as the payload's table;
 *   - a stale or exploratory card says so in words in its trust line;
 *   - the primary next step is the one button and posts its message;
 *   - a card this build cannot read is not drawn: the prose is.
 *
 * Nothing here is copied from the server: the files are read as they are.
 */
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
import { AnswerCard } from "../AnswerCard";
import { answerOfMessage, plansFoldedIntoBriefs } from "../briefOfMessage";
import {
  answerViolations,
  isAnswerCard,
  type AnswerCardData,
} from "../../../../../supabase/functions/_shared/answerCard";

const GLOBBED = import.meta.glob("../../../../../supabase/functions/project-ai-chat/eval/fixtures/answers/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

const SERVER: Array<[string, AnswerCardData]> = Object.entries(GLOBBED)
  .map(([path, data]) => [path.slice(path.lastIndexOf("/") + 1).replace(/\.json$/, ""), data] as [string, AnswerCardData])
  .sort(([a], [b]) => a.localeCompare(b));
const byName = (name: string) => SERVER.find(([n]) => n === name)![1];

/* ── surfaces ─────────────────────────────────────────────────────────── */

const PROSE = "PROSE-FALLBACK: the reply as plain text.";

const messageWith = (card: unknown, extra: ChatMessage["parts"] = []): ChatMessage => ({
  id: "m-1",
  role: "assistant",
  content: PROSE,
  createdAt: 0,
  parts: [{ kind: "answer", data: card }, ...(extra ?? [])],
  toolCalls: [{ name: "get_critical_nodes", args: {}, ok: true, row_count: 3 }],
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

/* ── helpers ──────────────────────────────────────────────────────────── */

function mount(node: ReactElement): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<MemoryRouter>{node}</MemoryRouter>);
  });
  return view;
}

function spaced(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(spaced).join(" ");
}
const read = (node: ReactTestInstance) => spaced(node).replace(/\s+/g, " ").trim();
const hostIn = (root: ReactTestInstance, pred: (n: ReactTestInstance) => boolean) =>
  root.findAll((n) => typeof n.type === "string" && pred(n));

const cardsIn = (view: ReactTestRenderer) =>
  hostIn(view.root, (n) => n.type === "section" && n.props.role === "region" && String(n.props["aria-label"]).startsWith("Answer: "));

const click = (node: ReactTestInstance) =>
  act(() => {
    node.props.onClick();
  });

/** Every string the closed card prints, exactly as the payload has it. */
function printedStrings(c: AnswerCardData): string[] {
  const out = [c.label, c.headline, c.reason, ...c.figures.flatMap((f) => [f.label, f.text, f.sub]), c.trust.text];
  if (c.chart?.form === "bars") {
    out.push(c.chart.title, c.chart.caption, c.chart.marker?.text, ...c.chart.bars.flatMap((b) => [b.label, b.text, b.note]));
  }
  if (c.chart?.form === "intervals") {
    out.push(c.chart.title, c.chart.caption, ...c.chart.rows.flatMap((r) => [r.label, r.text, r.note]));
  }
  if (c.chart?.form === "line") {
    const low = c.chart.points.reduce((a, p) => (p.raw < a.raw ? p : a), c.chart.points[0]);
    out.push(c.chart.title, c.chart.caption, c.chart.series, c.chart.band?.text, low.text);
  }
  if (c.chart?.form === "pair") {
    out.push(c.chart.title, c.chart.caption, c.chart.change.label, c.chart.change.text, ...c.chart.bars.flatMap((b) => [b.label, b.text]));
  }
  if (!c.chart && c.table) out.push(...c.table.columns, ...c.table.rows.flat());
  return out.filter((s): s is string => typeof s === "string" && s.length > 0);
}

/* ── the server's cards ───────────────────────────────────────────────── */

describe("the server's answer cards", () => {
  it("are there, one per answer the skills give as a card", () => {
    expect(SERVER.map(([n]) => n)).toEqual(["central-three", "critical", "critical-stale", "readiness", "results-line", "results-pair", "stress", "sweep"]);
  });

  it.each(SERVER)("%s is a card this build reads and holds its invariants", (_name, card) => {
    expect(isAnswerCard(card)).toBe(true);
    expect(answerViolations(card)).toEqual([]);
  });

  it.each(SERVER)("%s prints every figure exactly as the payload wrote it", (_name, card) => {
    const text = read(cardsIn(mount(<AnswerCard card={card} />))[0]);
    expect(printedStrings(card).filter((s) => !text.includes(s))).toEqual([]);
  });

  it.each(SERVER)("%s prints no number the payload did not print", (_name, card) => {
    const text = read(cardsIn(mount(<AnswerCard card={card} />))[0]);
    // Every run of digits on the card is inside a string of the payload.
    const said = JSON.stringify(card);
    const numbers = text.match(/[-+]?\d[\d,.]*%?/g) ?? [];
    expect(numbers.filter((n) => !said.includes(n))).toEqual([]);
  });

  it.each(SURFACES)("%s renders the card in place of the message's text, the same on every surface", (_name, surface) => {
    for (const [, card] of SERVER) {
      const view = mount(surface(messageWith(card)));
      const cards = cardsIn(view);
      expect(cards).toHaveLength(1);
      expect(read(cards[0])).toBe(read(cardsIn(mount(<AnswerCard card={card} />))[0]));
      expect(read(view.root)).not.toContain("PROSE-FALLBACK");
    }
  });

  it.each(SURFACES)("%s falls back to the prose when the card cannot be read", (_name, surface) => {
    const view = mount(surface(messageWith({ ...byName("critical"), version: 99 })));
    expect(cardsIn(view)).toHaveLength(0);
    expect(read(view.root)).toContain("PROSE-FALLBACK");
  });

  it.each(SURFACES)("%s posts the primary next step through its send function", (_name, surface) => {
    const card = byName("critical");
    const onSend = vi.fn();
    const view = mount(surface(messageWith(card), onSend));
    const step = card.next_steps.find((s) => s.primary)!;
    const button = hostIn(cardsIn(view)[0], (n) => n.props["data-step"] === step.id)[0];
    expect(button.props.disabled).toBe(false);
    click(button);
    expect(onSend.mock.calls).toEqual([[step.message]]);
  });
});

/* ── the chart ────────────────────────────────────────────────────────── */

describe("the chart is the payload's", () => {
  it("bars: one per payload bar, in its order, wearing its tone, the marker's words once", () => {
    const card = byName("critical");
    const view = mount(<AnswerCard card={card} />);
    const bars = hostIn(view.root, (n) => n.props["data-bar"] !== undefined);
    expect(card.chart?.form).toBe("bars");
    if (card.chart?.form !== "bars") return;
    expect(bars.map((b) => b.props["data-tone"])).toEqual(card.chart.bars.map((b) => b.tone));
    expect(bars.map((b) => read(b))).toEqual(
      card.chart.bars.map((b) => [b.label, b.note ? "· " + b.note : null, b.text].filter(Boolean).join(" ")),
    );
    const marker = hostIn(view.root, (n) => n.props["data-marker"] !== undefined);
    expect(marker.map(read)).toEqual([card.chart.marker!.text]);
  });

  it("line: one path through every payload point, the disruption marked with the payload's words, the lowest week named", () => {
    const card = byName("results-line");
    if (card.chart?.form !== "line") throw new Error("the results golden is a line");
    const view = mount(<AnswerCard card={card} />);
    const plot = hostIn(view.root, (n) => n.props["data-line"] !== undefined)[0];
    const path = hostIn(plot, (n) => n.type === "path")[0];
    expect(String(path.props.d).split(/[ML]/).filter(Boolean)).toHaveLength(card.chart.points.length);
    const band = hostIn(view.root, (n) => n.props["data-band"] !== undefined);
    expect(band.map(read)).toEqual([card.chart.band!.text]);
    const low = card.chart.points.reduce((a, p) => (p.raw < a.raw ? p : a), card.chart.points[0]);
    const line = hostIn(view.root, (n) => n.props["data-line"] !== undefined)[0];
    expect(read(line)).toContain(`lowest in week ${low.week}: ${low.text}`);
    // The plot draws no number of its own: axis ends are payload texts.
    const hi = card.chart.points.reduce((a, p) => (p.raw > a.raw ? p : a), card.chart.points[0]);
    const svg = hostIn(plot, (n) => n.type === "svg")[0];
    expect(read(svg)).toContain(low.text);
    expect(read(svg)).toContain(hi.text);
  });

  it("pair: the two values in their order on one scale, the difference stated with its tone", () => {
    const card = byName("results-pair");
    if (card.chart?.form !== "pair") throw new Error("the comparison golden is a pair");
    const view = mount(<AnswerCard card={card} />);
    const bars = hostIn(view.root, (n) => n.props["data-bar"] !== undefined);
    expect(bars.map(read)).toEqual(card.chart.bars.map((b) => `${b.label} ${b.text}`));
    expect(bars.map((b) => b.props["data-tone"])).toEqual(card.chart.bars.map((b) => b.tone));
    const change = hostIn(view.root, (n) => n.props["data-change"] !== undefined);
    expect(change.map(read)).toEqual([`${card.chart.change.label} ${card.chart.change.text}`]);
    expect(change[0].props["data-tone"]).toBe(card.chart.change.tone);
  });

  it("intervals: one row per level; a worse level wears the loss tone AND says it in words", () => {
    const card = byName("sweep");
    if (card.chart?.form !== "intervals") throw new Error("the sweep golden is an interval chart");
    const view = mount(<AnswerCard card={card} />);
    const rows = hostIn(view.root, (n) => n.props["data-row"] !== undefined);
    expect(rows.map((r) => r.props["data-tone"])).toEqual(card.chart.rows.map((r) => r.tone));
    const loss = card.chart.rows.findIndex((r) => r.tone === "loss");
    expect(loss).toBeGreaterThan(-1);
    expect(read(rows[loss])).toContain(card.chart.rows[loss].note!);
    // The whisker's accessible name is the payload's printed interval.
    const plots = hostIn(rows[loss], (n) => n.type === "svg" && n.props.role === "img");
    expect(plots[0].props["aria-label"]).toBe(card.chart.rows[loss].label + ": " + card.chart.rows[loss].text);
  });

  it("Chart / Table: the table view is the payload's table, cell for cell", () => {
    const card = byName("stress");
    const view = mount(<AnswerCard card={card} />);
    const toTable = hostIn(view.root, (n) => n.type === "button" && n.props["data-view"] === "table")[0];
    expect(toTable.props["aria-pressed"]).toBe(false);
    click(toTable);
    expect(toTable.props["aria-pressed"]).toBe(true);
    expect(hostIn(view.root, (n) => n.props["data-bar"] !== undefined)).toHaveLength(0);
    const cells = hostIn(view.root, (n) => n.type === "td" || (n.type === "th" && n.props.scope === "row")).map(read);
    expect(cells).toEqual(card.table!.rows.flat());
    const headers = hostIn(view.root, (n) => n.type === "th" && n.props.scope === "col").map(read);
    expect(headers).toEqual(card.table!.columns);
  });

  it("no chart: the table is the body, and there is no switch", () => {
    const card = byName("readiness");
    expect(card.chart).toBeNull();
    const view = mount(<AnswerCard card={card} />);
    expect(hostIn(view.root, (n) => n.props["data-view"] !== undefined)).toHaveLength(0);
    if (card.table) {
      const headers = hostIn(view.root, (n) => n.type === "th" && n.props.scope === "col").map(read);
      expect(headers).toEqual(card.table.columns);
    }
  });
});

/* ── what it stands on ────────────────────────────────────────────────── */

describe("the trust line", () => {
  it("a stale card says OUT OF DATE in words", () => {
    const card = byName("critical-stale");
    const view = mount(<AnswerCard card={card} />);
    expect(cardsIn(view)[0].props["data-trust-state"]).toBe("stale");
    expect(read(hostIn(view.root, (n) => n.props["data-trust"] !== undefined)[0])).toMatch(/OUT OF DATE/);
  });

  it("a state the text forgot to say is still said in words", () => {
    const card = { ...byName("critical"), trust: { state: "stale" as const, text: "Source: an analysis." } };
    const view = mount(<AnswerCard card={card} />);
    expect(read(hostIn(view.root, (n) => n.props["data-trust"] !== undefined)[0])).toBe("Out of date — Source: an analysis.");
  });

  it("the persona it was asked under is named", () => {
    const card = byName("stress");
    expect(read(cardsIn(mount(<AnswerCard card={card} />))[0])).toContain(card.persona!.name);
  });

  it("Show your work: steps, the assumptions counted, Evidence only when there are runs", () => {
    const withRuns = byName("sweep");
    const view = mount(<AnswerCard card={withRuns} />);
    click(hostIn(view.root, (n) => n.type === "button" && n.props["data-show-work"] !== undefined)[0]);
    const tabs = hostIn(view.root, (n) => n.props.role === "tab").map(read);
    expect(tabs).toEqual(["Steps", "Assumptions (" + withRuns.assumptions.length + ")", "Evidence"]);
    for (const s of withRuns.method) expect(read(view.root)).toContain(s.label);

    const noRuns = mount(<AnswerCard card={byName("critical")} />);
    click(hostIn(noRuns.root, (n) => n.type === "button" && n.props["data-show-work"] !== undefined)[0]);
    expect(hostIn(noRuns.root, (n) => n.props.role === "tab").map(read)).not.toContain("Evidence");
  });
});

/* ── finding the card on a message ────────────────────────────────────── */

describe("answerOfMessage", () => {
  it("finds a card it can read, and nothing else", () => {
    expect(answerOfMessage(messageWith(byName("critical")))).toEqual(byName("critical"));
    expect(answerOfMessage(messageWith({ version: 1 }))).toBeNull();
    expect(answerOfMessage({ parts: [] })).toBeNull();
  });

  it("a sweep's answer folds its finished plan, as a brief does", () => {
    const plan = { kind: "plan" as const, data: { plan_id: "p-1", status: "done", steps: [{ id: "answer", status: "done", label: "Answer" }] } };
    expect([...plansFoldedIntoBriefs([messageWith(byName("sweep"), [plan])])]).toEqual(["p-1"]);
  });
});
