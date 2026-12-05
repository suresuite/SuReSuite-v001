/**
 * The Decision Brief (ai-agents.md §30.6), as a pure view.
 *
 * What is held here is the brief's one law — the server computes, the client
 * formats and never computes — and its layers: the answer open, and "Show
 * your work" (Steps, Assumptions, Evidence) collapsed until asked for. Where
 * each arm is shown — an option row or a figure tile — is the layout's
 * contract, stated once in `briefLayout.ts`. Every brief comes from
 * `__fixtures__/briefs.ts`; the sentinel brief below is DERIVED from a fixture
 * so it stays a brief of the contract's shape.
 *
 * vitest runs in node with no DOM, so the brief is mounted with
 * react-test-renderer: its host tree answers both "what is printed" and
 * "what happens on a click".
 */
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter } from "react-router-dom";
import { DecisionBrief } from "../DecisionBrief";
import type { DecisionBriefData } from "../../../../../supabase/functions/_shared/decisionBrief";
import { BRIEF_FIXTURES, OUTCOME_FIXTURES } from "../__fixtures__/briefs";
import { printsVerdict, rowArms, tileDeltas } from "./briefLayout";

const {
  recommend,
  tie,
  incomplete,
  impact_only,
  none_meets_target,
  recommendExploratory,
  recommendWithDeviations,
  recommendSixArms,
  recommendLowerIsBetter,
} = BRIEF_FIXTURES;

/* ── rendering helpers ────────────────────────────────────────────────── */

interface Extra {
  onSend?: (message: string) => void;
  toolActivity?: ReactNode;
}

const tree = (brief: DecisionBriefData, extra: Extra = {}) => (
  <MemoryRouter>
    <DecisionBrief brief={brief} {...extra} />
  </MemoryRouter>
);

function mount(brief: DecisionBriefData, extra: Extra = {}): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(tree(brief, extra));
  });
  return view;
}

function textIn(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(textIn).join("");
}

/** The same text with a space wherever one element ends and the next begins. */
function spaced(node: ReactTestInstance | string): string {
  return typeof node === "string" ? node : node.children.map(spaced).join(" ");
}
const read = (view: ReactTestRenderer) => spaced(view.root).replace(/\s+/g, " ").trim();

const host = (view: ReactTestRenderer, pred: (n: ReactTestInstance) => boolean) =>
  view.root.findAll((n) => typeof n.type === "string" && pred(n));

/** Every accessible name in the tree — figures must not hide there either. */
const ariaLabels = (view: ReactTestRenderer) =>
  host(view, (n) => typeof n.props["aria-label"] === "string").map((n) => n.props["aria-label"] as string);

const click = (node: ReactTestInstance) =>
  act(() => {
    node.props.onClick();
  });

const press = (node: ReactTestInstance, key: string) =>
  act(() => {
    node.props.onKeyDown({ key, preventDefault: () => {} });
  });

/** The one control that opens the layers behind the answer. */
const showWork = (view: ReactTestRenderer) => {
  const found = host(view, (n) => n.type === "button" && n.props["aria-expanded"] !== undefined);
  expect(found).toHaveLength(1);
  expect(textIn(found[0]).startsWith("Show your work")).toBe(true);
  return found[0];
};

const tabs = (view: ReactTestRenderer) => host(view, (n) => n.props.role === "tab");

const tab = (view: ReactTestRenderer, label: string) => {
  const found = tabs(view).filter((n) => textIn(n).startsWith(label));
  expect(found).toHaveLength(1);
  return found[0];
};

/** Opens "Show your work" and visits every tab; returns what each state of
 * the card printed — the text, the spaced text and every accessible name. */
function everyLayer(view: ReactTestRenderer): { text: string; spaced: string; names: string } {
  const text: string[] = [textIn(view.root)];
  const words: string[] = [read(view)];
  const names: string[] = [...ariaLabels(view)];
  if (showWork(view).props["aria-expanded"] === false) click(showWork(view));
  for (const label of tabs(view).map(textIn)) {
    click(tab(view, label));
    text.push(textIn(view.root));
    words.push(read(view));
    names.push(...ariaLabels(view));
  }
  return { text: text.join("\n"), spaced: words.join("\n"), names: names.join("\n") };
}

const armRows = (view: ReactTestRenderer) => host(view, (n) => n.props["data-arm-role"] !== undefined);
const tilesOf = (view: ReactTestRenderer) => host(view, (n) => n.props["data-figure"] !== undefined);

/* ── every outcome ────────────────────────────────────────────────────── */

describe("what each outcome renders", () => {
  it.each(OUTCOME_FIXTURES)("%s: its headline, and exactly the arms the payload names", (_outcome, brief) => {
    const view = mount(brief);

    const headings = host(view, (n) => n.type === "h3");
    expect(headings).toHaveLength(1);
    expect(textIn(headings[0])).toBe(brief.headline);
    if (brief.reason) expect(textIn(view.root)).toContain(brief.reason);

    // One row per option, in the payload's order, each with the payload's
    // own label — and its verdict word unless the verdict is "helps".
    const expected = rowArms(brief);
    const rows = armRows(view);
    expect(rows).toHaveLength(expected.length);
    rows.forEach((row, i) => {
      expect(textIn(row)).toContain(expected[i].label);
      expect(textIn(row).includes(expected[i].verdict_text)).toBe(printsVerdict(expected[i]) || expected[i].verdict_text === "");
    });
    // Every other arm is the tile of the figure read from its run.
    expect(tilesOf(view)).toHaveLength(brief.figures.length);

    // The named arms are the payload's, and only the payload's.
    expect(rows.map((r) => r.props["data-recommended"] === "true")).toEqual(
      expected.map((a) => a.recommended === true),
    );
    const tags = host(view, (n) => n.type === "span" && textIn(n) === "recommended");
    expect(tags).toHaveLength(brief.arms.filter((a) => a.recommended).length);
  });

  it("names one arm for a recommendation and each tied arm for a tie", () => {
    const named = (b: DecisionBriefData) =>
      armRows(mount(b))
        .filter((r) => r.props["data-recommended"] === "true")
        .map((r) => textIn(r));
    expect(named(recommend)).toHaveLength(1);
    expect(named(recommend)[0]).toContain("Dual-source S1's two critical parts");
    expect(named(tie)).toHaveLength(2);
  });

  it.each(
    OUTCOME_FIXTURES.filter(([outcome]) => outcome !== "recommend" && outcome !== "tie"),
  )("%s never prints the word recommended, in any layer", (_outcome, brief) => {
    const view = mount(brief, { onSend: () => {} });
    const all = everyLayer(view);
    expect(all.text).not.toMatch(/recommended/i);
    expect(all.names).not.toMatch(/recommended/i);
    expect(armRows(view).some((r) => r.props["data-recommended"] !== undefined)).toBe(false);
  });
});

/* ── the one law: no recomputation ────────────────────────────────────── */

/** Every way a client might print a number it was not handed as text. */
function numberForms(x: number): string[] {
  const forms = new Set<string>();
  for (const v of [x, Math.abs(x), x * 100, Math.abs(x) * 100]) {
    forms.add(String(v));
    forms.add(String(Math.round(v)));
    forms.add(v.toLocaleString("en-US"));
    forms.add(v.toLocaleString("en-US", { maximumFractionDigits: 4 }));
    for (let digits = 0; digits <= 4; digits++) forms.add(v.toFixed(digits));
  }
  // A form with fewer than three digits ("0", "6", "-7") is in every page.
  return [...forms].filter((f) => f.replace(/[^0-9]/g, "").length >= 3);
}

/**
 * A fixture with every text field replaced by a sentinel that has nothing to
 * do with the number beside it. A view that prints the text fields prints the
 * sentinels; a view that formats `raw`, `mean` or `ci` prints a number this
 * brief contains nowhere as text.
 */
function withSentinels(source: DecisionBriefData) {
  const brief: DecisionBriefData = structuredClone(source);
  // Where each arm is shown, read from the source before any text changes.
  const asRow = new Set(rowArms(source).map((a) => source.arms.indexOf(a)));
  const inTile = new Set(
    tileDeltas(source).flatMap((d, f) =>
      d === null ? [] : [source.arms.findIndex((a) => a.value?.run_id === source.figures[f].run_id && (a.role === "reference" || a.role === "strategy"))],
    ),
  );
  const layer1: string[] = [];
  const layer2: string[] = [];
  const layer3: string[] = [];
  const raws: number[] = [];
  let k = 0;
  const big = () => {
    const v = 7301.618 + 137.251 * k++;
    raws.push(v);
    return v;
  };
  const small = (sign: number) => {
    const v = sign * (0.0613 + 0.0117 * k++);
    raws.push(v);
    return v;
  };

  brief.headline = "HEADLINE-SENTINEL";
  brief.reason = "REASON-SENTINEL";
  brief.interpretation = "INTERPRETATION-SENTINEL";
  brief.rule = "RULE-SENTINEL";
  brief.method_summary = "METHOD-SUMMARY-SENTINEL";
  brief.trust.text = "TRUST-SENTINEL";
  brief.question.target = { text: "TARGET-SENTINEL", raw: big(), op: ">=" };
  layer1.push(brief.headline, brief.reason, brief.interpretation, brief.method_summary, brief.trust.text, "TARGET-SENTINEL");
  layer2.push(brief.rule);

  brief.figures.forEach((f, i) => {
    f.text = "FIGURE-" + i + "-SENTINEL";
    f.raw = big();
    layer1.push(f.text);
  });

  brief.arms.forEach((a, i) => {
    a.verdict_text = "VERDICT-" + i + "-SENTINEL";
    // A row prints its verdict word unless the verdict is "helps".
    if (asRow.has(i) && printsVerdict(a)) layer1.push(a.verdict_text);
    if (a.value) {
      a.value.text = "VALUE-" + i + "-SENTINEL";
      a.value.raw = big();
    }
    if (a.delta) {
      a.delta.text = "INTERVAL-" + i + "-SENTINEL";
      a.delta.basis = "BASIS-" + i + "-SENTINEL";
      a.delta.mean = small(i % 2 === 0 ? 1 : -1);
      a.delta.ci = Math.abs(small(1)) / 4;
      raws.push(a.delta.ci);
      a.delta.n = 4177 + i;
      raws.push(a.delta.n);
      // Printed on its row, on the tile of its figure, or both.
      if (asRow.has(i) || inTile.has(i)) layer1.push(a.delta.text, a.delta.basis);
    } else if (a.value && asRow.has(i)) {
      // A row with no interval shows its value, as given.
      layer1.push(a.value.text);
    }
    if (a.stated_cost) {
      a.stated_cost.text = "COST-" + i + "-SENTINEL";
      a.stated_cost.raw = big();
      if (a.role === "strategy") layer1.push(a.stated_cost.text);
    }
  });

  brief.details.forEach((t, ti) => {
    t.rows = t.rows.map((row, ri) =>
      row.map((_cell, ci) => {
        const cell = "CELL-" + ti + "-" + ri + "-" + ci;
        layer3.push(cell);
        return cell;
      }),
    );
  });
  brief.runs = brief.runs.map((_r, i) => ({ id: "RUN-ID-" + i, label: "RUN-LABEL-" + i }));
  layer3.push(...brief.runs.map((r) => r.label));

  return { brief, layer1, layer2, layer3, raws };
}

/** Every string the payload carries, longest first. */
function payloadStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => payloadStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => payloadStrings(v, out));
  return out;
}

describe("the one law: the client formats and never computes", () => {
  it("prints every text field as given and no number it was not handed as text", () => {
    const { brief, layer1, layer2, layer3, raws } = withSentinels(recommendSixArms);
    const view = mount(brief, { onSend: () => {} });

    // Layer 1 carries every figure, interval, cost and verdict — as given.
    const closed = textIn(view.root);
    expect(layer1.filter((s) => !closed.includes(s))).toEqual([]);

    const all = everyLayer(view);
    expect([...layer1, ...layer2, ...layer3].filter((s) => !all.text.includes(s))).toEqual([]);

    // None of the numbers behind those texts is printed in any form — not in
    // the text, and not in an accessible name or a hover title either.
    const everything = [all.text, all.spaced, all.names].join(" ");
    const leaked = raws.flatMap((x) => numberForms(x).filter((form) => everything.includes(form)));
    expect(leaked).toEqual([]);
  });

  it("an interval plot is named by the printed interval, never by its numbers", () => {
    const { brief } = withSentinels(recommendSixArms);
    const plots = host(mount(brief), (n) => n.type === "svg" && n.props.role === "img");
    expect(plots.map((p) => p.props["aria-label"])).toEqual(
      rowArms(brief).filter((a) => a.delta).map((a) => a.label + ": " + a.delta!.text),
    );
  });

  it.each(Object.entries(BRIEF_FIXTURES))(
    "%s: the only digits the view adds are the zero mark and the counts it is asked to state",
    (_name, brief) => {
      const view = mount(brief, { onSend: () => {} });
      let rest = everyLayer(view).text;
      for (const s of payloadStrings(brief).sort((a, b) => b.length - a.length)) {
        if (s) rest = rest.split(s).join(" ");
      }
      const own = rest.match(/\d+(?:[.,]\d+)*/g) ?? [];
      const allowed = new Set([
        "0", // the zero line's label
        String(brief.trust.replications), // "N replications", the integer as given
        String(brief.assumptions.length), // "Assumptions (n)"
        String(brief.trust.deviations.length), // "k protocol deviations"
      ]);
      expect(own.filter((d) => !allowed.has(d))).toEqual([]);
    },
  );
});

/* ── Show your work ───────────────────────────────────────────────────── */

describe("Show your work is collapsed until asked for", () => {
  it("is one collapsed control carrying the method's summary, with nothing behind it in the page", () => {
    const view = mount(recommend);
    const control = showWork(view);
    expect(control.props["aria-expanded"]).toBe(false);
    expect(textIn(control)).toContain(recommend.method_summary);
    expect(tabs(view)).toHaveLength(0);

    // Nothing of the steps, the assumptions or the evidence is in the page.
    const closed = textIn(view.root);
    expect(closed).not.toContain(recommend.method[0].label);
    expect(closed).not.toContain("Decision rule:");
    expect(closed).not.toContain(recommend.assumptions[0]);
    expect(closed).not.toContain(recommend.details[0].title);
    expect(host(view, (n) => n.type === "table")).toHaveLength(0);
  });

  it("opens on the steps: each with its status word, then the rule, then the surface's tool activity", () => {
    const view = mount(recommend, { toolActivity: <div>TOOL-ACTIVITY-ROW</div> });
    expect(textIn(view.root)).not.toContain("TOOL-ACTIVITY-ROW");

    click(showWork(view));
    expect(showWork(view).props["aria-expanded"]).toBe(true);
    expect(tabs(view).map(textIn)).toEqual(["Steps", "Assumptions (" + recommend.assumptions.length + ")", "Evidence"]);
    expect(tabs(view).map((t) => t.props["aria-selected"])).toEqual([true, false, false]);
    const open = textIn(view.root);
    for (const step of recommend.method) {
      expect(open).toContain(step.label);
      expect(open).toContain(step.detail);
    }
    const items = host(view, (n) => n.type === "li");
    expect(items).toHaveLength(recommend.method.length);
    items.forEach((li, i) => expect(textIn(li).endsWith(recommend.method[i].status)).toBe(true));
    expect(open).toContain("Decision rule: " + recommend.rule);
    // The surface's tool-activity row lives here, after the rule.
    expect(open.indexOf("TOOL-ACTIVITY-ROW")).toBeGreaterThan(open.indexOf("Decision rule:"));

    click(showWork(view));
    expect(showWork(view).props["aria-expanded"]).toBe(false);
    expect(textIn(view.root)).not.toContain(recommend.method[0].label);
  });

  it("never says the rule was applied: a partial study prints the rule beside its skipped step", () => {
    const view = mount(incomplete);
    click(showWork(view));
    const open = read(view);
    expect(open).toContain("Decision rule: " + incomplete.rule);
    expect(open).not.toMatch(/rule applied/i);
    for (const s of incomplete.method) expect(open).toContain(s.status);
  });

  it("the assumptions tab lists every assumption, then the protocol deviations", () => {
    const view = mount(recommendWithDeviations);
    click(showWork(view));
    click(tab(view, "Assumptions"));
    expect(tab(view, "Assumptions").props["aria-selected"]).toBe(true);
    const open = textIn(view.root);
    for (const a of recommendWithDeviations.assumptions) expect(open).toContain(a);
    for (const d of recommendWithDeviations.trust.deviations) expect(open).toContain(d);
    expect(open.indexOf(recommendWithDeviations.trust.deviations[0])).toBeGreaterThan(
      open.indexOf(recommendWithDeviations.assumptions[recommendWithDeviations.assumptions.length - 1]),
    );
    // One panel at a time: the steps went when the tab changed.
    expect(open).not.toContain(recommendWithDeviations.method[0].label);
  });

  it("the evidence tab: tables as given with a frozen first column, and a link per run", () => {
    const view = mount(recommend);
    click(showWork(view));
    click(tab(view, "Evidence"));

    const tables = host(view, (n) => n.type === "table");
    expect(tables).toHaveLength(recommend.details.length);
    tables.forEach((table, t) => {
      const detail = recommend.details[t];
      const header = table.findAll((n) => n.type === "th" && n.props.scope === "col");
      expect(header.map(textIn)).toEqual(detail.columns);
      const body = table.findAll((n) => n.type === "tr").slice(1);
      expect(body.map((tr) => tr.findAll((n) => n.type === "th" || n.type === "td").map(textIn))).toEqual(detail.rows);
      // §2.7: the identifying column stays put while the rest scrolls.
      for (const first of [header[0], ...body.map((tr) => tr.findAll((n) => n.type === "th")[0])]) {
        expect(String(first.props.className)).toContain("sticky left-0");
      }
    });

    const runLinks = host(view, (n) => n.type === "a" && String(n.props.href).startsWith("/simulation-lab?run="));
    const inResults = runLinks.filter((a) => a.props["data-step"] === undefined);
    expect(inResults.map((a) => a.props.href)).toEqual(recommend.runs.map((r) => "/simulation-lab?run=" + r.id));
    expect(inResults.map(textIn)).toEqual(recommend.runs.map((r) => r.label));
  });

  it("leaves out the evidence tab when there is nothing behind it", () => {
    const bare: DecisionBriefData = { ...recommend, details: [], runs: [] };
    const view = mount(bare);
    click(showWork(view));
    expect(tabs(view).map(textIn)).toEqual(["Steps", "Assumptions (" + recommend.assumptions.length + ")"]);
  });

  it("is a tablist: one selected tab in the tab order, each panel labelled by its tab, arrows and Home/End move", () => {
    const view = mount(recommend);
    click(showWork(view));
    const list = host(view, (n) => n.props.role === "tablist");
    expect(list).toHaveLength(1);
    const selected = () => tabs(view).filter((t) => t.props["aria-selected"] === true).map(textIn);
    expect(tabs(view).map((t) => t.props.tabIndex)).toEqual([0, -1, -1]);
    const panel = host(view, (n) => n.props.role === "tabpanel")[0];
    expect(panel.props["aria-labelledby"]).toBe(tab(view, "Steps").props.id);
    expect(panel.props.id).toBe(tab(view, "Steps").props["aria-controls"]);

    press(tab(view, "Steps"), "ArrowRight");
    expect(selected()).toEqual(["Assumptions (" + recommend.assumptions.length + ")"]);
    press(tab(view, "Assumptions"), "End");
    expect(selected()).toEqual(["Evidence"]);
    press(tab(view, "Evidence"), "ArrowRight");
    expect(selected()).toEqual(["Steps"]);
    press(tab(view, "Steps"), "ArrowLeft");
    expect(selected()).toEqual(["Evidence"]);
    press(tab(view, "Evidence"), "Home");
    expect(selected()).toEqual(["Steps"]);
    // Every tab is a 44px target on a phone.
    for (const t of tabs(view)) expect(String(t.props.className)).toContain("min-h-11");
  });
});

/* ── trust line ───────────────────────────────────────────────────────── */

describe("the trust line", () => {
  it("prints the persona, the trust text exactly as given and the replications", () => {
    const text = read(mount(recommend));
    expect(text).toContain(recommend.persona.name);
    expect(text).toContain(recommend.trust.text);
    expect(text).toContain(recommend.trust.replications + " replications");
    expect(text).not.toMatch(/exploratory/i);
    expect(text).not.toMatch(/protocol deviation/);
  });

  it("an exploratory brief prints EXPLORATORY", () => {
    expect(read(mount(recommendExploratory))).toContain("EXPLORATORY");
  });

  it("prints the mode as a word even when the payload's own trust text forgot to", () => {
    const silent: DecisionBriefData = {
      ...recommendExploratory,
      trust: { ...recommendExploratory.trust, text: "no model in force" },
    };
    const text = read(mount(silent));
    expect(text).toMatch(/exploratory/i);
    expect(text).toContain("no model in force");
  });

  it("states protocol deviations as a count that opens the limits", () => {
    const view = mount(recommendWithDeviations);
    const count = recommendWithDeviations.trust.deviations.length;
    const link = host(
      view,
      (n) => n.type === "button" && n.props["aria-expanded"] === undefined && /protocol deviations?$/.test(textIn(n)),
    );
    expect(link).toHaveLength(1);
    expect(textIn(link[0])).toBe(count + " protocol deviations");
    expect(textIn(view.root)).not.toContain(recommendWithDeviations.trust.deviations[0]);

    click(link[0]);
    expect(showWork(view).props["aria-expanded"]).toBe(true);
    expect(tab(view, "Assumptions").props["aria-selected"]).toBe(true);
    expect(textIn(view.root)).toContain(recommendWithDeviations.trust.deviations[0]);
  });
});

/* ── figures and rows ─────────────────────────────────────────────────── */

describe("the figures and the rows", () => {
  it("prints each figure as a tile: its label over its text", () => {
    const text = read(mount(recommend));
    for (const f of recommend.figures) expect(text).toContain(f.label + " " + f.text);
  });

  it("states the helpful direction in words, once, from the KPI's declared direction", () => {
    const count = (text: string, phrase: string) => text.split(phrase).length - 1;
    const higher = read(mount(recommend));
    expect(count(higher, "higher is better")).toBe(1);
    expect(count(higher, "lower is better")).toBe(0);
    const lower = read(mount(recommendLowerIsBetter));
    expect(count(lower, "lower is better")).toBe(1);
    expect(count(lower, "higher is better")).toBe(0);
  });

  it("draws every row against one zero line, labelled 0", () => {
    const view = mount(recommendSixArms);
    const zeroLines = host(view, (n) => n.type === "line" && n.props.y2 === "100%");
    expect(zeroLines).toHaveLength(rowArms(recommendSixArms).length);
    expect(new Set(zeroLines.map((l) => l.props.x1)).size).toBe(1);
    const zeroLabel = host(view, (n) => n.type === "span" && textIn(n) === "0" && n.props.style?.left !== undefined);
    expect(zeroLabel).toHaveLength(1);
    expect(zeroLabel[0].props.style.left).toBe(zeroLines[0].props.x1);
  });

  it("a basis every row shares is printed once, as given; rows that differ each print their own", () => {
    const basis = recommend.arms.find((a) => a.delta)!.delta!.basis;
    const shared = mount(recommend);
    expect(textIn(shared.root).split(basis)).toHaveLength(2);
    expect(armRows(shared).some((r) => textIn(r).includes(basis))).toBe(false);

    // Derived from the fixture: one arm's difference is descriptive, so "how
    // each difference was formed" is no longer one statement for the table.
    const mixed: DecisionBriefData = structuredClone(recommend);
    const odd = mixed.arms.find((a) => a.role === "strategy" && !a.recommended)!;
    odd.delta!.paired = false;
    odd.delta!.basis = "descriptive \u2014 not like-for-like";
    const view = mount(mixed);
    const rows = armRows(view);
    rowArms(mixed).forEach((a, i) => {
      if (a.delta) expect(textIn(rows[i])).toContain(a.delta.basis);
    });
  });

  it("draws every whisker on its row's first line, the printed interval beside it", () => {
    const plots = host(mount(recommendSixArms), (n) => n.type === "svg" && n.props.role === "img");
    const ys = plots.map((p) => p.findAll((n) => n.type === "circle")[0].props.cy);
    expect(ys.length).toBeGreaterThan(1);
    expect(typeof ys[0]).toBe("number");
    expect(new Set(ys).size).toBe(1);
  });

  it("one named arm wears the ink chip; tied arms wear the outlined one, with the same word", () => {
    const chips = (b: DecisionBriefData) =>
      host(mount(b), (n) => n.type === "span" && textIn(n) === "recommended").map((n) => String(n.props.className));
    const solo = chips(recommend);
    expect(solo).toHaveLength(1);
    expect(solo[0]).toContain("bg-foreground");
    const tied = chips(tie);
    expect(tied).toHaveLength(tie.arms.filter((a) => a.recommended).length);
    for (const c of tied) {
      expect(c).not.toContain("bg-foreground");
      expect(c).toContain("border-foreground");
    }
  });

  it("prints no stated-cost column where there is no strategy to cost", () => {
    const headers = (b: DecisionBriefData) => host(mount(b), (n) => n.props.role === "columnheader").map(textIn);
    expect(headers(recommend)).toContain("Stated cost");
    expect(headers(impact_only)).not.toContain("Stated cost");
    expect(textIn(mount(impact_only).root)).not.toContain("Stated cost");
  });

  it("a strategy row carries its interval and its stated cost, and its verdict word unless it helps", () => {
    const view = mount(recommendSixArms);
    const expected = rowArms(recommendSixArms);
    expect(expected.every((a) => a.role === "strategy")).toBe(true);
    armRows(view).forEach((row, i) => {
      const arm = expected[i];
      const text = textIn(row);
      if (arm.delta) expect(text).toContain(arm.delta.text);
      expect(text).toContain("Stated cost");
      expect(text).toContain(arm.stated_cost ? arm.stated_cost.text : "none stated");
      expect(text.includes(arm.verdict_text)).toBe(printsVerdict(arm));
    });
    // No verdict column: no header says "Verdict".
    expect(host(view, (n) => n.props.role === "columnheader").map(textIn)).not.toContain("Verdict");
  });

  it("the baseline and the reference are the tiles of their figures; the disruption's tile carries the impact", () => {
    const view = mount(recommend);
    // No row for either: the options are the strategies.
    expect(armRows(view).map((r) => r.props["data-arm-role"])).toEqual(
      recommend.arms.filter((a) => a.role === "strategy").map(() => "strategy"),
    );
    const tiles = tilesOf(view);
    const referenceArm = recommend.arms.find((a) => a.role === "reference")!;
    const named = recommend.arms.find((a) => a.recommended)!;
    recommend.figures.forEach((f, i) => {
      const text = textIn(tiles[i]);
      expect(text).toContain(f.label);
      expect(text).toContain(f.text);
      if (f.run_id === referenceArm.value!.run_id) {
        expect(read(mount(recommend))).toContain(referenceArm.delta!.text + " against the baseline");
        expect(text).toContain(referenceArm.delta!.text);
      } else if (f.run_id === named.value!.run_id) {
        expect(text).toContain(named.delta!.text + " against no response");
      } else {
        // The baseline has no difference of its own.
        expect(text).not.toMatch(/against/);
      }
    });
    expect(tileDeltas(recommend).filter(Boolean)).toHaveLength(2);
  });

  it("a reference no figure carries is a row of its own, with the impact against the baseline and its whisker", () => {
    const referenceArm = recommend.arms.find((a) => a.role === "reference")!;
    const noTile: DecisionBriefData = {
      ...recommend,
      figures: recommend.figures.filter((f) => f.run_id !== referenceArm.value!.run_id),
    };
    const view = mount(noTile);
    const rows = armRows(view);
    const row = rows.find((r) => r.props["data-arm-role"] === "reference")!;
    expect(textIn(row)).toContain(referenceArm.label);
    expect(textIn(row)).toContain(referenceArm.delta!.text);
    expect(textIn(row)).toContain(referenceArm.verdict_text);
    expect(row.findAll((n) => n.type === "circle")).toHaveLength(1);
    expect(read(view)).toContain("of no response against the baseline");
  });

  it("the pick's whisker is indigo, a worsening arm's red, every other grey — read from the payload's fields", () => {
    const tones = (b: DecisionBriefData) =>
      host(mount(b), (n) => n.type === "line" && n.props["data-tone"] !== undefined).map((n) => n.props["data-tone"]);
    const expected = (b: DecisionBriefData) => {
      const sole = b.arms.filter((a) => a.recommended).length === 1;
      return rowArms(b)
        .filter((a) => a.delta)
        .map((a) => (a.recommended && sole ? "pick" : a.verdict === "worsens" ? "loss" : "rest"));
    };
    expect(tones(recommendSixArms)).toEqual(expected(recommendSixArms));
    expect(tones(recommendSixArms).filter((t) => t === "pick")).toHaveLength(1);
    // A tie is never drawn as a pick.
    expect(tones(tie)).not.toContain("pick");
    const worse = OUTCOME_FIXTURES.find(([o]) => o === "none_helps")![1];
    expect(tones(worse)).toEqual(expected(worse));
    expect(tones(worse)).toContain("loss");
  });

  it("a failed arm prints failed and draws no interval", () => {
    const view = mount(incomplete);
    const i = rowArms(incomplete).findIndex((a) => a.state === "failed");
    expect(i).toBeGreaterThan(-1);
    const row = armRows(view)[i];
    expect(textIn(row)).toContain("failed");
    expect(row.findAll((n) => n.type === "circle")).toHaveLength(0);
    expect(row.props["data-recommended"]).toBeUndefined();
  });

  it("says whether an arm meets the target only when the question has one", () => {
    const withTarget = read(mount(none_meets_target));
    expect(withTarget).toContain("target " + none_meets_target.question.target!.text);
    expect(withTarget).toMatch(/misses the target/);
    expect(read(mount(recommend))).not.toMatch(/the target/);
  });
});

/* ── next steps ───────────────────────────────────────────────────────── */

describe("next steps", () => {
  const steps = (view: ReactTestRenderer) => host(view, (n) => n.props["data-step"] !== undefined);
  const filled = (view: ReactTestRenderer) => steps(view).filter((n) => String(n.props.className).includes("bg-foreground"));

  it("a send step posts its message, exactly, through onSend", () => {
    const onSend = vi.fn();
    const view = mount(recommend, { onSend });
    const report = recommend.next_steps.find((s) => s.kind === "send")!;
    const button = steps(view).find((n) => n.props["data-step"] === report.id)!;
    expect(button.type).toBe("button");
    expect(textIn(button)).toBe(report.label);
    expect(onSend).not.toHaveBeenCalled();
    click(button);
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith(report.message);
  });

  it.each(Object.entries(BRIEF_FIXTURES))("%s: every send step sends its own message and nothing else", (_n, brief) => {
    const onSend = vi.fn();
    const view = mount(brief, { onSend });
    for (const step of brief.next_steps.filter((s) => s.kind === "send")) {
      onSend.mockClear();
      click(steps(view).find((n) => n.props["data-step"] === step.id)!);
      expect(onSend.mock.calls).toEqual([[step.message]]);
    }
  });

  it("a link step is an in-app link to its href", () => {
    const view = mount(recommend, { onSend: () => {} });
    const lab = recommend.next_steps.find((s) => s.kind === "link")!;
    const link = steps(view).find((n) => n.props["data-step"] === lab.id)!;
    expect(link.type).toBe("a");
    expect(link.props.href).toBe(lab.href);
    expect(textIn(link)).toContain(lab.label);
  });

  it("the first primary step is the one button; every other step is quiet", () => {
    const view = mount(recommend, { onSend: () => {} });
    const primary = recommend.next_steps.find((s) => s.primary)!;
    expect(filled(view).map((n) => n.props["data-step"])).toEqual([primary.id]);

    const twoPrimaries: DecisionBriefData = {
      ...recommend,
      next_steps: [
        ...recommend.next_steps,
        { id: "second", label: "A second primary", kind: "send", message: "second", primary: true },
      ],
    };
    expect(filled(mount(twoPrimaries, { onSend: () => {} })).map((n) => n.props["data-step"])).toEqual([primary.id]);
  });

  it("never renders a link that leaves the app", () => {
    const outside: DecisionBriefData = {
      ...recommend,
      next_steps: [
        { id: "abs", label: "Absolute", kind: "link", href: "https://example.org/x" },
        { id: "proto", label: "Protocol-relative", kind: "link", href: "//example.org/x" },
        { id: "empty", label: "Nothing to send", kind: "send", message: "" },
      ],
    };
    expect(steps(mount(outside, { onSend: () => {} }))).toHaveLength(0);
  });

  it("without a send function a send step is shown disabled and says why; a link still works", () => {
    const view = mount(recommend);
    const report = recommend.next_steps.find((s) => s.kind === "send")!;
    const lab = recommend.next_steps.find((s) => s.kind === "link")!;
    expect(steps(view).find((n) => n.props["data-step"] === report.id)!.props.disabled).toBe(true);
    expect(steps(view).find((n) => n.props["data-step"] === lab.id)!.props.href).toBe(lab.href);
    expect(textIn(view.root)).toContain("A follow-up cannot be sent from this view.");
    expect(textIn(mount(recommend, { onSend: () => {} }).root)).not.toContain("A follow-up cannot be sent");
  });
});

/* ── a brief this build cannot read ───────────────────────────────────── */

describe("a brief this build cannot read", () => {
  it.each([
    ["a later contract version", { ...recommend, version: 2 }],
    ["an outcome it does not know", { ...recommend, outcome: "maybe" }],
    ["no arms", { ...recommend, arms: undefined }],
    ["no trust block", { ...recommend, trust: undefined }],
    ["not an object", "a brief"],
    ["nothing", null],
  ])("renders nothing for %s", (_what, data) => {
    expect(mount(data as unknown as DecisionBriefData).toJSON()).toBeNull();
  });

  it("tolerates the optional lists being absent", () => {
    const partial = { ...recommend, next_steps: undefined, details: undefined, runs: undefined } as unknown as DecisionBriefData;
    const view = mount(partial);
    expect(read(view)).toContain(recommend.headline);
    click(showWork(view));
    expect(tabs(view).map(textIn)).not.toContain("Evidence");
  });
});
