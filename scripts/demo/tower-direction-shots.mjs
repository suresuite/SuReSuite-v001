import { chromium, devices } from "playwright";
const out = "/home/user/SuReSuite-v001/docs/design/control-tower-page";
const base = "http://127.0.0.1:4182/dev/control-tower-directions";
const b = await chromium.launch();
const shots = [
  ["a-replay-week-31", "?d=a", async (p) => { await p.locator('input[type=range]').fill("31"); }],
  ["a-replay-result", "?d=a", null],
  ["b-brief-start", "?d=b", null],
  ["b-brief-result", "?d=b&s=result", null],
];
for (const [kind, ctxOpt] of [["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["phone", { ...devices["iPhone 13"] }]]) {
  const ctx = await b.newContext(ctxOpt);
  for (const [name, q, act] of shots) {
    const p = await ctx.newPage();
    await p.route(/supabase\.co/, (r) => r.abort());
    await p.goto(base + q, { waitUntil: "load" });
    await p.waitForSelector("h1");
    if (act) await act(p);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/${name}-${kind}.png`, fullPage: kind === "phone" });
    await p.close();
  }
  await ctx.close();
}
await b.close();
