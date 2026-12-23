// What happens on screen in each shot of the planning-agents video ("One bad quarter").
//
// The words come from script.md, by shot id. This file holds only the actions. Read ../README.md (Rules for every video,
// and "A video told in chapters") before changing it.
//
// TWO PLACES ARE FILMED. The story screen (/resilience-story) needs no sign-in and no database: its shots were recorded
// and looked at when this file was written. The product shots (A1, S2, R4, V2: `Needs: signin` in script.md) are
// UNTESTED: they need the super user, the replay project, the database and a language model. Their selectors were
// checked against the page source, not against a running page.
//
// build.mjs draws the story band (chapter, week, score) and the goal line from script.md before `run` starts. A shot
// here only moves them when the story moves: `d.scoreTo(t.score[1])`, `d.weekTo(...)`.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { see, centre, weekBand } from "../common.mjs";

/** Every shot starts on the story screen, reached by its address: it needs no project and no demo session. */
export const startPage = { url: "/resilience-story", ready: "#threat-title" };
/** The project the signed-in shots are filmed in: the one "Replay this quarter" creates. */
export const project = "Control tower demo: one bad quarter";
const SCENARIO = /One bad quarter · \+ test plans first/;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

// ── pacing ───────────────────────────────────────────────────────────────────────────────────────────────────
/** A shot runs for its planned length (script.md `Length`): `hold` waits out what the actions left over. */
const clock = () => { const t0 = Date.now(); return (d, t, tail = 0.7) => d.pause(Math.max(300, t.length * 1000 - (Date.now() - t0) - tail * 1000)); };

// ── the story screen ─────────────────────────────────────────────────────────────────────────────────────────
const story = (d) => d.page.evaluate(() => window.__demoStory);
/** Set-up only (cut from the clip): put the story at a week, or show the whole quarter. */
const seek = (d, week) => d.page.evaluate((w) => (w == null ? window.__demoStory.showAll() : window.__demoStory.seek(w)), week);
/** Set-up only: bring a part of the page under the band and the play bar. */
const top = async (d, selector, offset = 130) => {
  await d.page.locator(selector).first().evaluate((el, off) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off), offset);
  await d.pause(400);
};
const act = (d, name) => d.page.locator(`article[data-act="${name}"]`);
/** One message of an act card, by a part of its words. */
const said = (d, name, words) => see(act(d, name).locator("ol ol > li").filter({ hasText: words }));
/** The result line of an act card: the big value and what it measures. */
const bought = (d, name) => see(act(d, name).locator("p.border-l-2"));
const playBar = (d) => d.page.getByRole("group", { name: "Play the quarter" });
const weekNow = async (d) => Number(((await playBar(d).locator("p").first().innerText()).match(/Week (\d+)/) ?? [])[1] ?? NaN);
/** A big number of the story screen, by its value: the value with its line of text. */
const big = (d, section, value) => see(d.page.locator(`${section} span.tabular-nums`).filter({ hasText: value })).locator("xpath=..");
const judgement = (d, id) => see(d.page.locator(`[data-judgement="${id}"]`));
const ready = async (d) => {
  await d.page.waitForFunction(() => window.__demoStory);
  await story(d);
  // the pointer rests where a chart is: its hover tooltip would pop up over what a box explains
  await d.page.addStyleTag({ content: ".recharts-tooltip-wrapper,.recharts-tooltip-cursor,.recharts-active-dot{display:none !important}" });
};

// ── the product (UNTESTED: see the top of this file) ─────────────────────────────────────────────────────────
const lab = async (d) => {
  await d.page.goto(new URL("/simulation-lab", d.page.url()).href, { waitUntil: "load" });
  await d.page.getByText("Stress-test experiments").first().waitFor({ timeout: 60000 });
  await d.pause(2500);
};
/** One fictional report of docs/demo/news-article.md, as plain text. */
const report = (name) => {
  const md = readFileSync(join(ROOT, "docs", "demo", "news-article.md"), "utf8");
  const m = md.match(new RegExp(`<!-- ${name}:start -->\\n([\\s\\S]*?)\\n<!-- ${name}:end -->`));
  if (!m) throw new Error(`docs/demo/news-article.md has no block "${name}"`);
  return m[1].replace(/\*\*/g, "").replace(/(^|\s)\*([^*]+)\*/g, "$1$2").replace(/\s+/g, " ").trim();
};
const chatPanel = (d) => d.page.getByRole("dialog", { name: "Supply Chain assistant" }).or(d.page.locator('[aria-label="Supply Chain assistant"]')).first();
/** Set-up only: open the assistant with an empty thread, send one message and wait for `done` to be on screen. */
const ask = async (d, message, done, timeout = 240000) => {
  await see(d.page.getByRole("button", { name: "Ask SC assistant" })).click();
  await d.pause(1200);
  const clear = d.page.getByRole("button", { name: "Clear chat" });
  if (await clear.isVisible().catch(() => false)) { await clear.click(); await d.pause(800); }
  const box = see(d.page.getByPlaceholder("Ask about this project…"));
  await box.fill(message);
  await see(d.page.getByRole("button", { name: "Send" })).click();
  await done().waitFor({ timeout });
  await d.pause(1500);
};
/** A proposal card of the assistant, by its title. */
const proposal = (d, title) => see(d.page.locator("div").filter({ has: d.page.getByRole("button", { name: "Approve" }) }).filter({ hasText: title }).last());
const fact = (d, card, label) => see(card.locator("dt").filter({ hasText: label })).locator("xpath=..");

export const shots = {
  // ── the opening: four cards, no software ───────────────────────────────────────────────────────────────────
  O1: {
    async run(d, t) { await d.card(t.card, t.length * 1000 - 900, { keep: true }); },
  },
  O2: {
    async setup(d, t) { await d.card(t.card, 0, { keep: true, instant: true }); },
    async run(d, t) { await d.pause(t.length * 1000 - 1400); },
  },
  O3: {
    async setup(d, t) { await d.card(t.card, 0, { keep: true, instant: true }); },
    async run(d, t) {
      await d.pause(2000);
      await d.cardState("broken"); // Supplier A stops; customer K orders more
      await d.pause(t.length * 1000 - 3400);
    },
  },
  O4: {
    async setup(d, t) { await d.card(t.card, 0, { keep: true, instant: true }); },
    async run(d, t) {
      await d.pause(t.length * 1000 - 1300);
      await d.cardOff(); // onto the story screen, where P1 starts
    },
  },

  // ── the problem ─────────────────────────────────────────────────────────────────────────────────────────────
  P1: {
    async setup(d) { await ready(d); await d.page.evaluate(() => window.scrollTo(0, 0)); },
    async run(d, t) {
      const hold = clock();
      await d.pause(600);
      await d.callout(see(d.page.getByRole("group", { name: "The quarter, week by week" })), { ...t.boxes[0], width: 380, side: "below", align: "end" }, 3400);
      const fill = big(d, "#threat", "73.7 %");
      await centre(fill);
      await d.pause(500);
      await d.scoreTo(t.score[1]);
      await d.callout(fill, { ...t.boxes[1], width: 360, side: "above", gap: 58 }, 2900); // above the card's heading, not on it
      await hold(d, t);
    },
  },
  P2: {
    async setup(d) { await ready(d); await centre(big(d, "#threat", "73.7 %")); },
    async run(d, t) {
      const hold = clock();
      await d.callout([big(d, "#threat", "\u20ac89,378"), big(d, "#threat", "72.3 %")], { ...t.boxes[0], width: 420, side: "above" }, 4400);
      const title = see(d.page.getByText("Orders filled each week under the usual plan"));
      await centre(see(d.page.locator("#threat .recharts-wrapper")));
      await d.pause(500);
      await d.callout(await weekBand(title, 30, 45), { ...t.boxes[1], width: 340, side: "left", pad: 0 }, 3700);
      await hold(d, t);
    },
  },

  // ── 1 Prepare ───────────────────────────────────────────────────────────────────────────────────────────────
  // UNTESTED (the product). Three visible clicks: the sidebar entry, the scenario, the stage.
  A1: {
    async setup(d) { await d.page.goto(new URL("/app", d.page.url()).href, { waitUntil: "load" }); await d.pause(2500); },
    async run(d, t) {
      const hold = clock();
      await d.click(see(d.page.getByText("Simulation Lab", { exact: true })));
      await d.page.getByText("Stress-test experiments").first().waitFor({ timeout: 60000 });
      await d.beat(1600);
      await d.click(see(d.page.getByText(SCENARIO).first()));
      await d.beat(1200);
      const stage = see(d.page.getByRole("button", { name: /^\d\s*Recovery playbook/ }));
      await d.callout(stage, {}, 900);
      await d.click(stage);
      await d.beat(2000);
      const heading = see(d.page.getByText("What to protect first", { exact: true }));
      await centre(heading);
      await d.pause(500);
      const list = heading.locator("xpath=ancestor::div[.//ol or .//ul][1]"); // the heading with its ranked list
      await d.callout(list, { ...t.boxes[0], width: 420, side: "above" }, 5000);
      await hold(d, t);
    },
  },
  A2: {
    async setup(d) { await ready(d); await seek(d, 15); await top(d, 'article[data-act="prepare"]'); },
    async run(d, t) {
      const hold = clock();
      const reserve = said(d, "prepare", "Finance reserves"), refuse = said(d, "prepare", "can't fund safety stock");
      await d.badge(reserve, t.badges[0], { side: "left" });
      await d.callout([reserve, refuse], { ...t.boxes[0], width: 400, side: "right", pad: 0 }, 4400);
      await d.clearBadge();
      await d.scoreTo(t.score[1]);
      await d.callout(bought(d, "prepare"), { ...t.boxes[1], width: 360, side: "right" }, 2600);
      await hold(d, t);
    },
  },

  // ── 2 Sense ─────────────────────────────────────────────────────────────────────────────────────────────────
  S1: {
    async setup(d) { await ready(d); await seek(d, 22); await top(d, 'article[data-act="sense"]'); },
    async run(d, t) {
      const hold = clock();
      await d.card(t.card, t.length * 1000 - 2600); // under the band, which build.mjs has drawn
      await hold(d, t, 0.6);
    },
  },
  // UNTESTED (the product and a language model). The message is sent in the set-up, so the wait is cut.
  S2: {
    async setup(d) {
      await lab(d);
      const text = [
        "Three reports of a strike at Tavora Castings. They supply our Supplier A. Assess it and plan with the agents.", // the wording the offline test sends
        `Report 1 (source demo-report-1): ${report("article")}`,
        `Report 2 (source demo-report-2): ${report("report-2")}`,
        `Report 3 (source demo-report-3): ${report("report-3")}`,
      ].join("\n\n");
      await ask(d, text, () => d.page.getByText(/Risk alert: strike at Tavora Castings/).last());
    },
    async run(d, t) {
      const hold = clock();
      const card = proposal(d, /Risk alert: strike at Tavora Castings/);
      await centre(card);
      await d.pause(600);
      await d.callout([fact(d, card, "How sure"), fact(d, card, "Reaches us at")], { ...t.boxes[0], width: 400, side: "above" }, 3600);
      await d.callout(see(card.getByRole("button", { name: "Approve" })), { ...t.boxes[1], width: 340, side: "right" }, 2600); // outlined, NOT clicked
      await hold(d, t);
    },
  },
  S2B: {
    async setup(d) { await ready(d); await seek(d, 22); await top(d, "#kinds h4"); },
    async run(d, t) {
      const hold = clock();
      const j = judgement(d, "risk-22");
      await d.badge(j, t.badges[0], { side: "left" });
      await d.callout(j, { ...t.boxes[0], width: 420, side: "below", pad: 2 }, 5200);
      await d.clearBadge();
      await hold(d, t);
    },
  },
  S3: {
    async setup(d) { await ready(d); await seek(d, 22); await top(d, 'article[data-act="sense"]', 190); },
    async run(d, t) {
      const hold = clock();
      await d.pause(500);
      // Play is a visible click; the weeks run on their own (one every 450 ms) and Pause stops them at week 28
      await d.click(see(playBar(d).getByRole("button", { name: /Play the quarter|Start at the first week/ })));
      const until = Number(t.week[1]);
      for (let i = 0; i < 60; i++) {
        const w = await weekNow(d);
        if (Number.isFinite(w)) await d.weekTo(w);
        if (w >= until - 1) break;
        await d.pause(120);
      }
      await d.page.waitForFunction((w) => new RegExp(`Week ${w}\\b`).test(document.querySelector('[aria-label="Play the quarter"] p')?.textContent ?? ""), until, { timeout: 5000 }).catch(() => {});
      await see(playBar(d).getByRole("button", { name: "Pause" })).click().catch(() => {});
      await d.page.evaluate((w) => window.__demoStory.seek(w), until); // exactly the week the script names, whatever the timer did
      await d.weekTo(until);
      await d.pause(500);
      await d.callout(said(d, "sense", "confirm their orders"), { ...t.boxes[0], width: 380, side: "below", pad: 0 }, 3000);
      await hold(d, t);
    },
  },

  // ── 3 Respond ───────────────────────────────────────────────────────────────────────────────────────────────
  R1: {
    async setup(d) { await ready(d); await seek(d, 22); await top(d, "#kinds h4"); },
    async run(d, t) {
      const hold = clock();
      const j = judgement(d, "lead-22");
      await centre(j);
      await d.badge(j, t.badges[0], { side: "left" });
      await d.pause(900);
      await d.click(see(j.locator("summary"))); // the reasoning and the simulator's test, opened with a visible click
      await d.pause(700);
      await d.callout(see(j.locator("details p").filter({ hasText: "Tested in the simulator before use" })), { ...t.boxes[0], width: 440, side: "below", pad: 2 }, 4300);
      await d.clearBadge();
      await hold(d, t);
    },
  },
  R2: {
    async setup(d) { await ready(d); await seek(d, 22); await top(d, 'article[data-act="respond"]', 190); },
    async run(d, t) {
      const hold = clock();
      await d.pause(500);
      await d.click(see(playBar(d).getByRole("button", { name: "Next step" }))); // week 22 -> week 30
      await d.weekTo(t.week[1]);
      await d.beat(1400);
      const spare = said(d, "respond", "can spare"), books = said(d, "respond", "Procurement manager books");
      await d.badge(books, t.badges[0], { side: "right" });
      await d.callout([spare, books], { ...t.boxes[0], width: 380, side: "left", pad: 0 }, 5600);
      await d.clearBadge();
      await hold(d, t);
    },
  },
  R3: {
    async setup(d) { await ready(d); await seek(d, 30); await top(d, 'article[data-act="respond"]', 190); },
    async run(d, t) {
      const hold = clock();
      await d.callout(bought(d, "respond"), { ...t.boxes[0], width: 340, side: "right" }, 2400);
      const yes = said(d, "respond", "Finance approves"), no = said(d, "prepare", "can't fund safety stock");
      await d.badge(yes, t.badges[0], { side: "right" });
      await d.callout([yes, no], { ...t.boxes[1], width: 400, side: "below", pad: 0, merge: false }, 3600);
      await d.clearBadge();
      await hold(d, t);
    },
  },
  // UNTESTED (the product). The answer is written by code from the recorded run; the question is sent in the set-up.
  R4: {
    async setup(d) {
      await lab(d);
      await ask(d, "Why did the cost rise in week 31?", () => d.page.getByText(/\[w31#1\]|w31#1/).last(), 120000);
    },
    async run(d, t) {
      const hold = clock();
      const table = see(d.page.locator("table").filter({ hasText: "w31#1" }).last());
      await centre(table);
      await d.pause(600);
      await d.callout(table, { ...t.boxes[0], width: 400, side: "above" }, 6000);
      await hold(d, t);
    },
  },

  // ── 4 Recover ───────────────────────────────────────────────────────────────────────────────────────────────
  V1: {
    async setup(d) { await ready(d); await seek(d, 30); await top(d, 'article[data-act="recover"]', 190); },
    async run(d, t) {
      const hold = clock();
      await d.pause(500);
      await d.click(see(playBar(d).getByRole("button", { name: "Next step" }))); // week 30 -> week 37
      await d.weekTo(t.week[1]);
      await d.beat(1400);
      const asks = said(d, "recover", "Sales manager asks"), agrees = said(d, "recover", "agrees to receive");
      await d.badge(asks, t.badges[0], { side: "left" });
      await d.callout([asks, agrees], { ...t.boxes[0], width: 400, side: "right", pad: 0 }, 3400);
      await d.clearBadge();
      await d.scoreTo(t.score[1]);
      await d.callout(bought(d, "recover"), { ...t.boxes[1], width: 320, side: "left" }, 1700);
      await hold(d, t);
    },
  },
  // UNTESTED (the product and a language model). The request is sent in the set-up, so the wait is cut.
  V2: {
    async setup(d) {
      await lab(d);
      await ask(d, "In week 10 of the latest run finance refused requests. Draft an escalation for the director with 3 options.",
        () => d.page.getByText("Options for the director").last());
    },
    async run(d, t) {
      const hold = clock();
      const card = see(d.page.locator("div").filter({ has: d.page.getByRole("button", { name: "Approve" }) }).filter({ hasText: "Options for the director" }).last());
      await centre(card);
      await d.pause(600);
      await d.callout(fact(d, card, "What happened"), { ...t.boxes[0], width: 400, side: "above" }, 4000);
      const options = see(card.getByText("Options for the director", { exact: true })).locator("xpath=..");
      await d.badge(options, t.badges[0], { side: "above" });
      await d.callout(options, { ...t.boxes[1], width: 400, side: "right" }, 4400);
      await d.clearBadge();
      await hold(d, t);
    },
  },

  // ── the result ──────────────────────────────────────────────────────────────────────────────────────────────
  E1: {
    async setup(d) { await ready(d); await seek(d, null); await top(d, "#result h3", 110); },
    async run(d, t) {
      const hold = clock();
      // one rectangle round the whole table: a box per row would put its arrows across the rows between
      const table = see(d.page.locator('#result [role="table"]'));
      await d.pause(800);
      await d.callout(table, { ...t.boxes[0], width: 360, side: "right" }, 9000);
      await d.scoreTo(t.score[1]);
      await hold(d, t);
    },
  },
  E2: {
    async setup(d) { await ready(d); await seek(d, null); await top(d, "#result", 70); },
    async run(d, t) {
      const hold = clock();
      await d.pause(900);
      await d.callout(big(d, "#result", "+\u20ac83,813"), { ...t.boxes[0], width: 440, side: "below" }, 8000);
      await hold(d, t);
    },
  },
  E3: {
    async setup(d) { await ready(d); await seek(d, null); await top(d, "#questions", 70); },
    async run(d, t) {
      const hold = clock();
      const q = (words) => see(d.page.locator("#questions article").filter({ hasText: words }));
      await d.pause(600);
      await d.callout([q("Is it just spending more money?"), q("What if the warning is wrong?")], { ...t.boxes[0], width: 420, side: "below" }, 4000);
      const layers = see(d.page.getByRole("list", { name: "Three layers" }));
      await centre(layers);
      await d.pause(500);
      await d.callout(layers, { ...t.boxes[1], width: 400, side: "right" }, 3900);
      await hold(d, t);
    },
  },
  C1: {
    async run(d, t) { await d.card(t.card, Math.max(3400, t.length * 1000 - 1700)); },
  },
};

