// Screenshots for the review pack (docs/demo/review-pack.md): every demo screen
// that can be shown without a database, on a desktop (1440x900) and on an
// iPhone 13. It serves the production build locally and refuses every request
// that is not local, so nothing here touches an account or a live project.
//
//   npm run build && node scripts/demo/review-shots.mjs
//
// Writes docs/demo/review/<name>-desktop.png and <name>-phone.png.
//
// Shots 01 to 08 are the story screen from the production build. Shots 09 to
// 13 are the agents' settings panel and the chat cards, drawn by
// scripts/demo/review-harness from recorded data: the product's own
// components, with no database behind them.

import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = resolve(ROOT, "docs/demo/review");
const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;

const SHOTS = [
  { name: "01-problem", go: async (p) => { await p.evaluate(() => window.scrollTo(0, 0)); } },
  { name: "02-steps-week-26", go: async (p) => { await seek(p, 26); await top(p, "#acts"); } },
  { name: "03-agent-kinds", go: async (p) => { await p.evaluate(() => window.__demoStory.showAll()); await top(p, "#kinds"); } },
  { name: "04-thinking-moments", go: async (p) => {
    await p.locator("#kinds details summary").first().click();
    await p.locator("#kinds details summary").nth(1).click();
    await top(p, "#kinds h4");
  } },
  { name: "05-conversation-week-22", go: async (p) => {
    await p.getByRole("button", { name: "Read the whole conversation for Sense" }).click();
    await p.getByRole("dialog").waitFor();
    await p.getByRole("dialog").locator("details summary").nth(1).click();
  }, after: async (p) => { await p.keyboard.press("Escape"); } },
  { name: "06-result", go: async (p) => { await top(p, "#result"); } },
  { name: "07-questions", go: async (p) => { await top(p, "#questions"); } },
  { name: "08-setup", go: async (p) => { await p.evaluate(() => window.__demoStory.openSetup()); await top(p, "#setup"); } },
];

async function seek(page, week) { await page.evaluate((w) => window.__demoStory.seek(w), week); }
async function top(page, selector) {
  await page.locator(selector).first().evaluate((el) => {
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64);
  });
  await page.waitForTimeout(350);
}

async function serve() {
  try { await fetch(BASE); throw new Error(`port ${PORT} already answers: stop that server first`); }
  catch (e) { if (String(e.message).includes("already answers")) throw e; }
  const child = spawn(process.execPath, [resolve(ROOT, "node_modules/vite/bin/vite.js"), "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE)).ok) return child; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error("the preview server did not start: run `npm run build` first");
}

const CARDS = [
  ["09-agent-settings", "settings"],
  ["10-sentinel-alert", "sentinel"],
  ["11-why", "why"],
  ["12-escalation", "escalation"],
  ["13-run-brief", "brief"],
];
const HARNESS_PORT = 4182;
const HARNESS = `http://127.0.0.1:${HARNESS_PORT}`;
const { createServer } = await import(resolve(ROOT, "node_modules/vite/dist/node/index.js"));
const harness = await createServer({ configFile: resolve(ROOT, "scripts/demo/review-harness/vite.config.mjs"), server: { port: HARNESS_PORT }, logLevel: "error" });
await harness.listen();

const server = await serve();
const refused = new Set();
try {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [kind, options] of [
    ["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
    ["phone", { ...devices["iPhone 13"] }],
  ]) {
    const context = await browser.newContext({ ...options, reducedMotion: "reduce" });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "127.0.0.1" || url.protocol === "data:") return route.continue();
      refused.add(url.hostname);
      return route.abort();
    });
    const page = await context.newPage();
    await page.goto(`${BASE}/resilience-story`);
    await page.locator("#threat-title").waitFor();
    await page.waitForFunction(() => window.__demoStory);
    for (const shot of SHOTS) {
      await shot.go(page);
      await page.waitForTimeout(300);
      await page.screenshot({ path: resolve(OUT, `${shot.name}-${kind}.png`) });
      if (shot.after) await shot.after(page);
      console.log(`${shot.name}-${kind}.png`);
    }
    // The chat cards and the settings panel, from recorded data (review-harness).
    const card = await context.newPage();
    for (const [name, screen] of CARDS) {
      await card.goto(`${HARNESS}/?screen=${screen}`);
      await card.locator("#screen > *").first().waitFor();
      await card.waitForTimeout(400);
      await card.screenshot({ path: resolve(OUT, `${name}-${kind}.png`), fullPage: true });
      console.log(`${name}-${kind}.png`);
    }
    await context.close();
  }
  await browser.close();
} finally {
  server.kill();
  await harness.close();
}
if (refused.size) console.log(`refused (not local): ${[...refused].join(", ")}`);
