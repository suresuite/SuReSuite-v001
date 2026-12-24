#!/usr/bin/env node
// The paper's three figures, drawn from the study's own output.
//
//   node scripts/demo/paper-figures.mjs            write docs/demo/figures/*.svg
//   node scripts/demo/paper-figures.mjs --check    fail if a committed figure is out of date
//   node scripts/demo/paper-figures.mjs --pdf      also write a PDF of each beside it
//                                                  (docs/demo/figures/pdf/, not in git: a PDF carries its creation time)
//
// Every mark and every printed number is read from docs/research/control-tower.json
// (written by scsim/scripts/study_control_tower.py). Nothing here is typed in: the
// only words are the plans' and steps' names, which `demoClaims.test.ts` holds equal
// to the names the story screen uses. Static figures for print: one accent, one
// neutral, every bar labelled with its value, so nothing is told by colour alone.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const STUDY_PATH = join(ROOT, "docs", "research", "control-tower.json");
export const FIGURES_DIR = join(ROOT, "docs", "demo", "figures");

// The page's colours (src/components/demo/story/storyTheme.ts).
const C = { agents: "#257de0", usual: "#8a8a8a", trouble: "#bf2330", ink: "#171717", soft: "#5c5c5c", grid: "#e2e2e2", band: "#f6e3e4" };
const FONT = "Helvetica, Arial, sans-serif";

/** The plans' names, as the story screen says them (ARM_WORDS in src/lib/sim/demoStory.ts). */
export const ARM_NAMES = {
  static: "Traditional planning",
  central: "One central planner",
  agents_v1: "Planning agents",
  prepare: "+ Resilience budget",
  internal: "+ Overtime",
  revenue: "+ Negotiation with customers",
  tower: "+ Plan tests",
};

// ── formatting (the same rules as src/lib/sim/demoStory.ts) ──────────────────
const pct = (x) => `${(x * 100).toFixed(1)} %`;
const euro = (x) => `\u20ac${Math.round(Math.abs(x)).toLocaleString("en-GB")}`;
const signed = (x) => `${x < 0 ? "\u2212" : "+"}${euro(x)}`;
const n = (x) => (Math.round(x * 100) / 100).toString();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function text(x, y, s, o = {}) {
  const { size = 11, fill = C.ink, anchor = "start", weight = 400 } = o;
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${weight !== 400 ? ` font-weight="${weight}"` : ""}>${esc(s)}</text>`;
}
const rect = (x, y, w, h, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(h)}" fill="${fill}"${extra}/>`;
const line = (x1, y1, x2, y2, stroke, width = 1, extra = "") => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${width}"${extra}/>`;

function svg(width, height, title, desc, body) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="${FONT}" role="img" aria-labelledby="t d">`,
    `<title id="t">${esc(title)}</title>`,
    `<desc id="d">${esc(desc)}</desc>`,
    rect(0, 0, width, height, "#ffffff"),
    ...body,
    "</svg>",
    "",
  ].join("\n");
}

/** A whisker for a 95 % interval around `mean`, on a horizontal scale. */
function whisker(sx, y, mean, half) {
  const a = sx(mean - half); const b = sx(mean + half);
  return [line(a, y, b, y, C.ink, 1), line(a, y - 3, a, y + 3, C.ink, 1), line(b, y - 3, b, y + 3, C.ink, 1)].join("");
}

// ── figure 1: the ladder ─────────────────────────────────────────────────────
export function ladderFigure(study) {
  const W = 720; const rowH = 30; const top = 44; const H = top + study.ladder.length * rowH + 40;
  const x0 = 190; const x1 = 430; const sx = (v) => x0 + v * (x1 - x0);
  const body = [
    text(0, 14, "Fill rate and net revenue, one step at a time", { size: 12, weight: 700 }),
    text(0, 36, "Plan", { size: 10, fill: C.soft }),
    text(x0, 36, "Fill rate", { size: 10, fill: C.soft }),
    text(560, 36, "Net revenue", { size: 10, fill: C.soft, anchor: "end" }),
    text(W, 36, "Added by this step", { size: 10, fill: C.soft, anchor: "end" }),
    line(0, top - 2, W, top - 2, C.grid),
  ];
  study.ladder.forEach((row, i) => {
    const y = top + i * rowH; const mid = y + rowH / 2;
    const d = row.d_net_revenue;
    const added = d === null ? "start" : d.significant ? `${signed(d.mean)} \u00b1${euro(d.half_width)}` : `${signed(d.mean)} (n.s.)`;
    body.push(
      text(0, mid + 4, ARM_NAMES[row.key]),
      rect(x0, mid - 6, x1 - x0, 12, "#f1f1f1"),
      rect(x0, mid - 6, sx(row.fill.mean) - x0, 12, row.key === "static" ? C.usual : C.agents),
      whisker(sx, mid, row.fill.mean, row.fill.half_width),
      text(x1 + 8, mid + 4, pct(row.fill.mean)),
      text(560, mid + 4, euro(row.net_revenue.mean), { anchor: "end" }),
      text(W, mid + 4, added, { anchor: "end", fill: d !== null && d.significant ? C.ink : C.soft }),
      line(0, y + rowH, W, y + rowH, C.grid),
    );
  });
  const e = study.end_to_end.vs_static;
  const foot = top + study.ladder.length * rowH + 16;
  body.push(
    text(0, foot, `Full set against the usual plan: ${signed(e.net_revenue.mean)} \u00b1${euro(e.net_revenue.half_width)} net revenue. Bars start at zero; whiskers and \u00b1 are 95 % intervals`, { size: 9.5, fill: C.soft }),
    text(0, foot + 13, `over ${study.replications} paired runs (seed ${study.seed}, engine ${study.engine_version}). n.s.: the interval includes zero.`, { size: 9.5, fill: C.soft }),
  );
  return svg(W, H, "The result ladder",
    `The fill rate rises from ${pct(study.ladder[0].fill.mean)} with traditional planning to ${pct(study.ladder.at(-1).fill.mean)} with the full set of agents.`, body);
}

// ── figure 2: the same budget, aimed two ways ────────────────────────────────
export function budgetFigure(study) {
  const W = 720; const groupH = 74; const top = 52; const H = top + study.budgets.length * groupH + 36;
  const lo = 0.9; const hi = 1.0; // the scale is cut at 90 %: said on the axis and in the note
  const x0 = 170; const x1 = 470; const sx = (v) => x0 + ((Math.max(lo, v) - lo) / (hi - lo)) * (x1 - x0);
  const body = [
    text(0, 14, "The same preparation budget, aimed two ways", { size: 12, weight: 700 }),
    rect(0, 26, 10, 10, C.agents), text(15, 35, "aimed by the stress test", { size: 10 }),
    rect(150, 26, 10, 10, C.usual), text(165, 35, "aimed at the biggest spend", { size: 10 }),
    text(W, 35, "Difference in net revenue", { size: 10, fill: C.soft, anchor: "end" }),
  ];
  for (let t = lo; t <= hi + 1e-9; t += 0.02) {
    const x = sx(t);
    body.push(line(x, top - 4, x, top + study.budgets.length * groupH - 14, C.grid),
      text(x, top + study.budgets.length * groupH, `${(t * 100).toFixed(0)} %`, { size: 9.5, fill: C.soft, anchor: "middle" }));
  }
  study.budgets.forEach((b, i) => {
    const y = top + i * groupH;
    const d = b.d_net_revenue;
    body.push(
      text(0, y + 22, `Budget ${euro(b.budget)}`, { weight: 700 }),
      text(0, y + 36, d.identical ? "no difference" : `${b.d_fill.mean < 0 ? "\u2212" : "+"}${Math.abs(b.d_fill.mean * 100).toFixed(1)} points of orders filled`, { size: 9.5, fill: C.soft }),
      rect(x0, y + 6, sx(b.nexus.fill.mean) - x0, 14, C.agents), whisker(sx, y + 13, b.nexus.fill.mean, b.nexus.fill.half_width),
      text(sx(b.nexus.fill.mean + b.nexus.fill.half_width) + 6, y + 17, pct(b.nexus.fill.mean), { size: 10 }),
      rect(x0, y + 24, sx(b.volume.fill.mean) - x0, 14, C.usual), whisker(sx, y + 31, b.volume.fill.mean, b.volume.fill.half_width),
      text(sx(b.volume.fill.mean + b.volume.fill.half_width) + 6, y + 35, pct(b.volume.fill.mean), { size: 10 }),
      text(W, y + 26, d.identical ? "none" : `${signed(d.mean)} \u00b1${euro(d.half_width)}`, { anchor: "end", fill: d.identical ? C.soft : C.ink }),
    );
  });
  body.push(text(0, H - 6, `Orders filled; the scale starts at ${(lo * 100).toFixed(0)} %, not zero. Whiskers and \u00b1 are 95 % intervals over ${study.replications} paired runs.`, { size: 9.5, fill: C.soft }));
  const mid = study.budgets.find((b) => b.budget === study.preparedness_budget) ?? study.budgets[0];
  return svg(W, H, "The same budget, aimed two ways",
    `With ${euro(mid.budget)}, protecting what the stress test ranks first fills ${pct(mid.nexus.fill.mean)} of orders; protecting the biggest spend fills ${pct(mid.volume.fill.mean)}.`, body);
}

/** When each step acts, from the study's events (the same rule as STORY_ACTS in src/lib/sim/demoStoryActs.ts). */
export function actSpans(study) {
  const e = study.events; const first = study.measured_weeks.from;
  return [
    { title: "1 Prepare", when: `Week ${first}, before any warning`, points: [first] },
    { title: "2 Sense", when: `Weeks ${e.supply_warning.week} and ${e.demand_forecast.week}`, points: [e.supply_warning.week, e.demand_forecast.week] },
    { title: "3 Respond", when: `Weeks ${e.supply_warning.week}\u2013${e.outage.to_week}`, span: [e.supply_warning.week, e.outage.to_week] },
    { title: "4 Recover", when: `Weeks ${e.outage.from_week}\u2013${e.outage.to_week}`, span: [e.outage.from_week, e.outage.to_week] },
    { title: "Rule: test before acting", when: "Every week", span: [first, 50] },
  ];
}

// ── figure 3: the quarter and the four steps ─────────────────────────────────
export function timelineFigure(study) {
  const e = study.events; const from = study.measured_weeks.from; const to = 50;
  const W = 720; const x0 = 150; const x1 = W - 12; const sx = (w) => x0 + ((w - from) / (to - from)) * (x1 - x0);
  const body = [text(0, 14, "The quarter, the four steps, and orders filled each week", { size: 12, weight: 700 })];
  // events
  const evTop = 30; const lane = 18;
  const bars = [
    [`Supplier ${e.outage.supplier} stops`, e.outage.from_week, e.outage.to_week + 1],
    [`Rival buyer at Supplier ${e.rival.supplier}`, e.rival.from_week, e.rival.to_week + 1],
    [`Customer ${e.surge.customer} orders ${Math.round((e.surge.factor - 1) * 100)} % more ${e.surge.product}`, e.surge.from_week, e.surge.to_week + 1],
  ];
  body.push(text(0, evTop + 12, "What happens", { size: 10, fill: C.soft }));
  bars.forEach(([label, a, b], i) => {
    const y = evTop + i * lane;
    body.push(rect(sx(a), y + 2, sx(b) - sx(a), 12, C.trouble), text(sx(a) - 6, y + 12, label, { size: 9.5, anchor: "end" }));
  });
  const warnY = evTop + bars.length * lane;
  [[e.supply_warning.week, `Week ${e.supply_warning.week}: warning, trouble upstream of Supplier ${e.supply_warning.supplier}`],
    [e.demand_forecast.week, `Week ${e.demand_forecast.week}: Customer ${e.demand_forecast.customer} confirms orders ${e.demand_forecast.weeks_ahead} weeks ahead`]].forEach(([w, label], i) => {
    const y = warnY + i * lane + 8; const x = sx(w);
    body.push(`<path d="M${n(x)} ${n(y - 5)}L${n(x + 5)} ${n(y)}L${n(x)} ${n(y + 5)}L${n(x - 5)} ${n(y)}Z" fill="#ffffff" stroke="${C.ink}" stroke-width="1.5"/>`,
      text(x - 10, y + 4, label, { size: 9.5, anchor: "end" }));
  });
  // steps
  const actTop = warnY + 2 * lane + 14;
  body.push(line(0, actTop - 6, W, actTop - 6, C.grid), text(0, actTop + 12, "What the agents do", { size: 10, fill: C.soft }));
  const spans = actSpans(study);
  spans.forEach((a, i) => {
    const y = actTop + 20 + i * lane;
    body.push(text(0, y + 10, a.title, { size: 10 }));
    if (a.span) body.push(rect(sx(a.span[0]), y + 2, sx(a.span[1] + (a.span[1] === to ? 0 : 1)) - sx(a.span[0]), 10, C.agents, ' rx="2"'));
    for (const w of a.points ?? []) body.push(`<circle cx="${n(sx(w))}" cy="${n(y + 7)}" r="5" fill="${C.agents}"/>`);
  });
  // weekly fill
  const chTop = actTop + 20 + spans.length * lane + 22; const chH = 110; const sy = (v) => chTop + (1 - v) * chH;
  body.push(line(0, chTop - 14, W, chTop - 14, C.grid), text(0, chTop + 4, "Orders filled", { size: 10, fill: C.soft }),
    rect(sx(e.outage.from_week), chTop, sx(e.outage.to_week + 1) - sx(e.outage.from_week), chH, C.band));
  for (const v of [0, 0.5, 1]) body.push(line(x0, sy(v), x1, sy(v), C.grid), text(x0 - 6, sy(v) + 3, `${v * 100} %`, { size: 9.5, fill: C.soft, anchor: "end" }));
  const series = (key) => {
    const row = study.ladder.find((r) => r.key === key);
    // weekly.fill holds one value per week of the run, from week 0
    const pts = [];
    for (let w = from; w <= to; w += 1) pts.push(`${n(sx(w))},${n(sy(row.weekly.fill[w]))}`);
    return pts.join(" ");
  };
  body.push(
    `<polyline points="${series("static")}" fill="none" stroke="${C.usual}" stroke-width="2" stroke-dasharray="5 3"/>`,
    `<polyline points="${series("tower")}" fill="none" stroke="${C.agents}" stroke-width="2"/>`,
    text(sx(38), sy(0.08), "the usual plan", { size: 9.5, fill: C.soft, anchor: "middle" }),
    text(sx(38), sy(0.84), "with the agents", { size: 9.5, anchor: "middle" }),
  );
  const axY = chTop + chH;
  for (let w = from; w <= to; w += 5) body.push(line(sx(w), axY, sx(w), axY + 4, C.soft), text(sx(w), axY + 15, String(w), { size: 9.5, fill: C.soft, anchor: "middle" }));
  body.push(text(x0 - 14, axY + 15, "Week", { size: 9.5, fill: C.soft, anchor: "end" }),
    text(0, axY + 34, `Weekly averages over ${study.replications} runs; week numbers count from the start of the run. Shaded: Supplier ${e.outage.supplier} down, weeks ${e.outage.from_week}\u2013${e.outage.to_week}.`, { size: 9.5, fill: C.soft }));
  return svg(W, axY + 42, "The quarter and the four steps",
    `Two warnings in weeks ${e.supply_warning.week} and ${e.demand_forecast.week}, then Supplier ${e.outage.supplier} stops for ${e.outage.weeks} weeks from week ${e.outage.from_week}.`, body);
}

export const FIGURES = [
  ["ladder.svg", ladderFigure],
  ["same-budget.svg", budgetFigure],
  ["timeline.svg", timelineFigure],
];

export function buildFigures(study) {
  return FIGURES.map(([file, draw]) => ({ file, svg: draw(study) }));
}

async function main() {
  const study = JSON.parse(readFileSync(STUDY_PATH, "utf8"));
  const figures = buildFigures(study);
  if (process.argv.includes("--check")) {
    const stale = figures.filter((f) => !existsSync(join(FIGURES_DIR, f.file)) || readFileSync(join(FIGURES_DIR, f.file), "utf8") !== f.svg);
    if (stale.length) {
      console.error(`\u2717 out of date: ${stale.map((f) => `docs/demo/figures/${f.file}`).join(", ")}. Run \`npm run demo:figures\`.`);
      return 1;
    }
    console.log(`\u2713 ${figures.length} figures match docs/research/control-tower.json`);
    return 0;
  }
  mkdirSync(FIGURES_DIR, { recursive: true });
  for (const f of figures) writeFileSync(join(FIGURES_DIR, f.file), f.svg);
  console.log(`wrote ${figures.map((f) => `docs/demo/figures/${f.file}`).join(", ")}`);
  if (process.argv.includes("--pdf")) {
    const { chromium } = createRequire(import.meta.url)("playwright");
    const out = join(FIGURES_DIR, "pdf");
    mkdirSync(out, { recursive: true });
    const browser = await chromium.launch();
    const page = await browser.newPage();
    for (const f of figures) {
      const [, , w, h] = /viewBox="(\d+) (\d+) (\d+) ([\d.]+)"/.exec(f.svg);
      await page.goto(pathToFileURL(join(FIGURES_DIR, f.file)).href);
      await page.pdf({ path: join(out, f.file.replace(".svg", ".pdf")), width: `${w}px`, height: `${h}px`, printBackground: true, pageRanges: "1" });
    }
    await browser.close();
    console.log(`wrote ${figures.length} PDFs to docs/demo/figures/pdf/ (not in git)`);
  }
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().then((c) => process.exit(c));
