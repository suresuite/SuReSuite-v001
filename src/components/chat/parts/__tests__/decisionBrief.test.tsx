/**
 * The Decision Brief (ai-agents.md §30.6), as a pure view.
 *
 * What is held here is the brief's one law — the server computes, the client
 * formats and never computes — and the three layers: the brief open, the
 * method collapsed, the evidence on request. Every brief comes from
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

/** The three disclosure lines, in the order they are printed. */
const disclosures = (view: ReactTestRenderer) =>
  host(view, (n) => n.type === "button" && n.props["aria-expanded"] !== undefined);

const disclosure = (view: ReactTestRenderer, label: string) => {
  const found = disclosures(view).filter((n) => textIn(n).startsWith(label));
  expect(found).toHaveLength(1);
  return found[0];
};

const LAYER_LABELS = ["How this was worked out", "Assumptions and limits", "Full results"];

function openEverything(view: ReactTestRenderer) {
  for (const label of LAYER_LABELS) {
    const line = disclosures(view).find((n) => textIn(n).startsWith(label));
    if (line && line.props["aria-expanded"] === false) click(line);
  }
}

const armRows = (view: ReactTestRenderer) => host(view, (n) => n.props["data-arm-role"] !== undefined);

/* ── every outcome ────────────────────────────────────────────────────── */

describe("what each outcome renders", () => {
  it.each(OUTCOME_FIXTURES)("%s: its headline, and exactly the arms the payload names", (_outcome, brief) => {
    const view = mount(brief);

    const headings = host(view, (n) => n.type === "h3");
    expect(headings).toHaveLength(1);
    expect(textIn(headings[0])).toBe(brief.headline);
    if (brief.reason) expect(textIn(view.root)).toContain(brief.reason);

    // One row per arm, in the payload's order, each with the payload's own
    // label and verdict word.
    const rows = armRows(view);
    expect(rows).toHaveLength(brief.arms.length);
    rows.forEach((row, i) => {
      expect(textIn(row)).toContain(brief.arms[i].label);
      expect(textIn(row)).toContain(brief.arms[i].verdict_text);
    });

    // The named arms are the payload's, and only the payload's.
    expect(rows.map((r) => r.props["data-recommended"] === "true")).toEqual(
      brief.arms.map((a) => a.recommended === true),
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
    openEverything(view);
    expect(textIn(view.root)).not.toMatch(/recommended/i);
    expect(ariaLabels(view).join(" ")).not.toMatch(/recommended/i);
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
    layer1.push(a.verdict_text);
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
      layer1.push(a.delta.text, a.delta.basis);
    } else if (a.value) {
      // A row with no interval (the baseline) shows its value, as given.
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

    openEverything(view);
    const open = textIn(view.root);
    expect([...layer1, ...layer2, ...layer3].filter((s) => !open.includes(s))).toEqual([]);

    // None of the numbers behind those texts is printed in any form — not in
    // the text, and not in an accessible name or a hover title either.
    const everything = [open, read(view), ...ariaLabels(view)].join(" ");
    const leaked = raws.flatMap((x) => numberForms(x).filter((form) => everything.includes(form)));
    expect(leaked).toEqual([]);
  });

  it("an interval plot is named by the printed interval, never by its numbers", () => {
    const { brief } = withSentinels(recommendSixArms);
    const plots = host(mount(brief), (n) => n.type === "svg" && n.props.role === "img");
    expect(plots.map((p) => p.props["aria-label"])).toEqual(
      brief.arms.filter((a) => a.delta).map((a) => a.label + ": " + a.delta!.text),
    );
  });

  it.each(Object.entries(BRIEF_FIXTURES))(
    "%s: the only digits the view adds are the zero mark and the counts it is asked to state",
    (_name, brief) => {
      const view = mount(brief, { onSend: () => {} });
      openEverything(view);
      let rest = textIn(view.root);
      for (const s of payloadStrings(brief).sort((a, b) => b.length - a.length)) {
        if (s) rest = rest.split(s).join(" ");
      }
      const own = rest.match(/\d+(?:[.,]\d+)*/g) ?? [];
      const allowed = new Set([
        "0", // the zero line's label
        String(brief.trust.replications), // "N replications", the integer as given
        String(brief.assumptions.length), // "Assumptions and limits (n)"
        String(brief.trust.deviations.length), // "k protocol deviations"
      ]);
      expect(own.filter((d) => !allowed.has(d))).toEqual([]);
    },
  );
});

/* ── the three layers ─────────────────────────────────────────────────── */

describe("layers 2 and 3 are collapsed until asked for", () => {
  it("prints one collapsed line each, with the method's summary on the first", () => {
    const view = mount(recommend);
    const lines = disclosures(view);
    expect(lines.map((n) => textIn(n).split(" · ")[0])).toEqual([
      "How this was worked out",
      "Assumptions and limits (" + recommend.assumptions.length + ")",
      "Full results",
    ]);
    expect(lines.map((n) => n.props["aria-expanded"])).toEqual([false, false, false]);
    expect(textIn(lines[0])).toContain(recommend.method_summary);

    // Nothing of layer 2 or 3 is in the page until its line is opened.
    const closed = textIn(view.root);
    expect(closed).not.toContain(recommend.method[0].label);
    expect(closed).not.toContain("Decision rule:");
    expect(closed).not.toContain(recommend.assumptions[0]);
    expect(closed).not.toContain(recommend.details[0].title);
    expect(host(view, (n) => n.type === "table")).toHaveLength(0);
  });

  it("opens the method on click: its steps with their status word, then the rule applied", () => {
    const view = mount(recommend, { toolActivity: <div>TOOL-ACTIVITY-ROW</div> });
    expect(textIn(view.root)).not.toContain("TOOL-ACTIVITY-ROW");

    click(disclosure(view, "How this was worked out"));
    expect(disclosure(view, "How this was worked out").props["aria-expanded"]).toBe(true);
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
    // The other two lines did not move.
    expect(disclosure(view, "Assumptions and limits").props["aria-expanded"]).toBe(false);
    expect(disclosure(view, "Full results").props["aria-expanded"]).toBe(false);

    click(disclosure(view, "How this was worked out"));
    expect(disclosure(view, "How this was worked out").props["aria-expanded"]).toBe(false);
    expect(textIn(view.root)).not.toContain(recommend.method[0].label);
  });

  it("never says the rule was applied: a partial study prints the rule beside its skipped step", () => {
    const view = mount(incomplete);
    click(disclosure(view, "How this was worked out"));
    const open = read(view);
    expect(open).toContain("Decision rule: " + incomplete.rule);
    expect(open).not.toMatch(/rule applied/i);
    for (const s of incomplete.method) expect(open).toContain(s.status);
  });

  it("opens the assumptions on click, then the protocol deviations", () => {
    const view = mount(recommendWithDeviations);
    click(disclosure(view, "Assumptions and limits"));
    expect(disclosure(view, "Assumptions and limits").props["aria-expanded"]).toBe(true);
    const open = textIn(view.root);
    for (const a of recommendWithDeviations.assumptions) expect(open).toContain(a);
    for (const d of recommendWithDeviations.trust.deviations) expect(open).toContain(d);
    expect(open.indexOf(recommendWithDeviations.trust.deviations[0])).toBeGreaterThan(
      open.indexOf(recommendWithDeviations.assumptions[recommendWithDeviations.assumptions.length - 1]),
    );
  });

  it("opens the full results on request: tables as given with a frozen first column, and a link per run", () => {
    const view = mount(recommend);
    click(disclosure(view, "Full results"));
    expect(disclosure(view, "Full results").props["aria-expanded"]).toBe(true);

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

  it("leaves out the full-results line when there is nothing behind it", () => {
    const bare: DecisionBriefData = { ...recommend, details: [], runs: [] };
    expect(disclosures(mount(bare)).map((n) => textIn(n).split(" · ")[0])).toEqual([
      "How this was worked out",
      "Assumptions and limits (" + recommend.assumptions.length + ")",
    ]);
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
    expect(disclosure(view, "Assumptions and limits").props["aria-expanded"]).toBe(true);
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
    expect(zeroLines).toHaveLength(recommendSixArms.arms.length);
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
    mixed.arms.forEach((a, i) => {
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

  it("a strategy row carries its interval, its stated cost and its verdict word", () => {
    const view = mount(recommendSixArms);
    armRows(view).forEach((row, i) => {
      const arm = recommendSixArms.arms[i];
      const text = textIn(row);
      if (arm.delta) expect(text).toContain(arm.delta.text);
      if (arm.role === "strategy") {
        expect(text).toContain("Stated cost");
        expect(text).toContain(arm.stated_cost ? arm.stated_cost.text : "none stated");
      } else {
        expect(text).not.toContain("Stated cost");
      }
      expect(text).toContain(arm.verdict_text);
    });
  });

  it("the baseline row shows its value only; the reference row shows the impact against it", () => {
    const view = mount(recommend);
    const rows = armRows(view);
    const baseline = rows[recommend.arms.findIndex((a) => a.role === "baseline")];
    const reference = rows[recommend.arms.findIndex((a) => a.role === "reference")];
    const baselineArm = recommend.arms.find((a) => a.role === "baseline")!;
    const referenceArm = recommend.arms.find((a) => a.role === "reference")!;
    expect(textIn(baseline)).toContain(baselineArm.value!.text);
    expect(baseline.findAll((n) => n.type === "circle")).toHaveLength(0);
    expect(textIn(reference)).toContain(referenceArm.delta!.text);
    expect(reference.findAll((n) => n.type === "circle")).toHaveLength(1);
  });

  it("a failed arm prints failed and draws no interval", () => {
    const view = mount(incomplete);
    const i = incomplete.arms.findIndex((a) => a.state === "failed");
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
    const text = read(mount(partial));
    expect(text).toContain(recommend.headline);
    expect(text).not.toContain("Full results");
  });
});
