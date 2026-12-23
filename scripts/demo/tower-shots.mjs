// Screenshots of the Control Tower page, every state, desktop and phone, from a
// local server with no database (docs/design/control-tower-page.md).
//   npx vite --port 4182 --host 127.0.0.1 &   then   node scripts/demo/tower-shots.mjs [outDir]
import { chromium, devices } from "playwright";
const out = process.argv[2] ?? "demo-screenshots";
const base = process.env.TOWER_URL ?? "http://127.0.0.1:4182";
const shots = [
  ["1-the-problem", "/control-tower", null],
  ["2-prepare", "/control-tower?step=prepare", null],
  ["3-sense", "/control-tower?step=sense", null],
  ["4-respond", "/control-tower?step=respond", null],
  ["5-recover", "/control-tower?step=recover", null],
  ["6-result", "/control-tower?step=result", null],
  ["7-result-steps", "/control-tower?step=result", async (p) => { await p.getByTestId("compare-steps").click(); await p.getByTestId("compare-steps").scrollIntoViewIfNeeded(); }],
  ["8-conversation", "/control-tower?step=respond", async (p) => { await p.locator("[data-decision]").first().click(); }],
  ["9-how-it-works", "/control-tower?view=story", null],
];
const b = await chromium.launch();
for (const [kind, opt] of [["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["phone", { ...devices["iPhone 13"] }]]) {
  const ctx = await b.newContext({ ...opt, reducedMotion: "reduce" });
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
