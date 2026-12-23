// Screenshots of the Control Tower page, every state, desktop and phone, from a
// local server with no database (docs/design/control-tower-page.md).
//   npx vite --port 4182 --host 127.0.0.1 &   then   node scripts/demo/tower-shots.mjs [outDir]
import { chromium, devices } from "playwright";
const out = process.argv[2] ?? "demo-screenshots";
const base = process.env.TOWER_URL ?? "http://127.0.0.1:4182";
const seek = (w) => async (p) => { await p.evaluate((x) => window.__controlTower.seek(x), w); };
const shots = [
  ["1-quarter-start", "/control-tower", null],
  ["2-week-22-sense", "/control-tower", seek(22)],
  ["3-week-31-respond", "/control-tower", seek(31)],
  ["4-week-38-recover", "/control-tower", seek(38)],
  ["5-week-50-end", "/control-tower", seek(50)],
  ["6-step-earlier-agents", "/control-tower", async (p) => { await p.getByRole("button", { name: "Earlier agents" }).click(); }],
  ["7-result", "/control-tower", async (p) => { await p.locator("#result").scrollIntoViewIfNeeded(); await p.getByTestId("compare-steps").click(); await p.locator("#result").evaluate((el) => el.scrollIntoView()); }],
  ["8-conversation", "/control-tower", async (p) => { await p.locator('#result [data-decision="respond"]').click(); }],
  ["9-how-it-works", "/control-tower?view=story", null],
];
const b = await chromium.launch();
for (const [kind, opt] of [["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["phone", { ...devices["iPhone 13"] }]]) {
  const ctx = await b.newContext(opt);
  for (const [name, path, act] of shots) {
    const p = await ctx.newPage();
    await p.route(/supabase\.co/, (r) => r.abort());
    await p.goto(base + path, { waitUntil: "load" });
    await p.waitForSelector("h1");
    await p.waitForTimeout(400);
    if (act) await act(p);
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${out}/${name}-${kind}.png` });
    await p.close();
  }
  await ctx.close();
}
await b.close();
