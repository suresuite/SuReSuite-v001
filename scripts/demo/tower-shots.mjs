// Screenshots of the Control Tower page, every state, desktop and phone, from a
// local server with no database (docs/design/control-tower-page.md).
//   npx vite --port 4182 --host 127.0.0.1 &   then   node scripts/demo/tower-shots.mjs [outDir]
import { chromium, devices } from "playwright";
const out = process.argv[2] ?? "demo-screenshots";
const base = process.env.TOWER_URL ?? "http://127.0.0.1:4182";
const full = async (p) => { await p.evaluate(() => window.scrollTo(0, 0)); };
const shots = [
  ["1-overview", "/control-tower", null],
  ["1-overview-full", "/control-tower", full, true],
  ["2-prepare-react", "/control-tower?case=prepare-react", null],
  ["2-prepare-react-full", "/control-tower?case=prepare-react", full, true],
  ["3-agent-card", "/control-tower?case=prepare-react", async (p) => { await p.locator('[data-agent="finance"]').first().click(); }],
  ["4-run-log", "/control-tower?case=prepare-react", async (p) => { await p.getByTestId("run").click(); await p.getByTestId("run-bar").scrollIntoViewIfNeeded(); }],
  ["5-draft-message", "/control-tower?case=prepare-react", async (p) => { await p.locator('[data-action="message"]').click(); }],
  ["6-sense-full", "/control-tower?case=sense", full, true],
  ["7-plan-full", "/control-tower?case=plan", full, true],
  ["8-info", "/control-tower", async (p) => { await p.locator('[data-info="Guardrails"]').click(); }],
  ["10-your-company", "/control-tower?view=company", null],
  ["9-how-it-works", "/control-tower?view=story", null],
];
const b = await chromium.launch();
for (const [kind, opt] of [["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["phone", { ...devices["iPhone 13"] }]]) {
  const ctx = await b.newContext({ ...opt, reducedMotion: "reduce" });
  for (const [name, path, act, whole] of shots) {
    const p = await ctx.newPage();
    await p.route(/supabase\.co/, (r) => r.abort());
    await p.goto(base + path, { waitUntil: "load" });
    await p.waitForSelector("h1");
    await p.waitForTimeout(400);
    if (act) await act(p);
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${out}/${name}-${kind}.png`, fullPage: !!whole });
    await p.close();
  }
  await ctx.close();
}
await b.close();
