// Films the Project Intelligence clip: film-pi.mjs <work-dir>   (work-dir holds voice.wav and voice.json)
// One question and its answer at a time, on white: the platform's own chat over a recorded conversation (pi/thread.json).
// This file types the questions and presses the buttons. It changes no word and no number of an answer.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8")), L = voice.lines;
const thread = JSON.parse(readFileSync(new URL("pi/thread.json", import.meta.url), "utf8")), Q = (id) => thread.find((m) => m.id === id).content;
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5, ZOOM = 1.9, COL = 600;

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF }), page = await ctx.newPage();
await page.goto(`${BASE}/docs/research/aamas-2027-demo/video/pi/index.html`, { waitUntil: "load" }); await page.locator("html[data-ready]").waitFor({ state: "attached" });
await page.addStyleTag({ content: `
  html,body{margin:0;overflow:hidden;background:#fff} ::-webkit-scrollbar{display:none} *{scrollbar-width:none}
  #root{position:fixed;left:50%;top:0;margin-left:${-(COL * ZOOM) / 2}px;width:${COL * ZOOM}px;height:${H}px;zoom:1;opacity:1;transition:opacity .25s}
  #root>div{zoom:${ZOOM};width:${COL}px;height:${H / ZOOM}px;padding-top:44px;box-sizing:border-box}
  #cNote{position:fixed;right:28px;bottom:18px;font:15px Calibri,Carlito,sans-serif;color:#767676}
  #cHand{position:fixed;left:0;top:0;width:34px;transform:translate(1180px,760px);transition:transform .55s cubic-bezier(.4,0,.2,1);z-index:9}
  #cEnd{position:fixed;inset:0;display:grid;place-content:center;text-align:center;background:#fff;opacity:0;transition:opacity .4s;font-family:Calibri,Carlito,sans-serif;color:#000;z-index:10}
  #cEnd b{font-size:64px;line-height:1.1} #cEnd span{margin-top:14px;font-size:30px;color:#555}` });
await page.evaluate(() => {
  const add = (id, html) => { const e = document.createElement("div"); e.id = id; e.innerHTML = html; document.body.append(e); return e; };
  add("cNote", "Recorded conversation, waiting time shortened");
  add("cEnd", "<b>Just ask.</b><span>SuReSuite, Project Intelligence</span>");
  const hand = add("cHand", '<svg viewBox="0 0 24 24" width="34"><path d="M5 2l14 11-6 1 4 7-3 1.5-4-7-5 4z" fill="#000" stroke="#fff" stroke-width="1.5"/></svg>');
  window.C = {
    fade: (v) => { document.getElementById("root").style.opacity = v; },
    hand: (x, y) => { hand.style.transform = `translate(${x}px,${y}px)`; },
    end: () => { document.getElementById("cEnd").style.opacity = 1; },
    applied: () => { document.documentElement.dataset.card = "applied"; window.dispatchEvent(new Event("card")); },
  };
});
await page.evaluate(() => document.fonts.ready);
const C = (f, ...a) => page.evaluate(([n, x]) => { window.C[n](...x); }, [f, a]), wait = (ms) => page.waitForTimeout(ms);
const shot = (ids, typed) => page.evaluate((s) => window.shot(s), { ids, ...(typed === undefined ? {} : { typed }) });
/** The question before leaves, and this one is typed. */
const ask = async (id, ms) => {
  await C("fade", 0); await wait(250); await shot([id], ""); await C("fade", 1);
  const q = Q(id), t0 = Date.now(); for (let n = 0; n < q.length;) { n = Math.min(q.length, Math.max(1, Math.round((q.length * (Date.now() - t0)) / ms))); await shot([id], q.slice(0, n)); await wait(30); }
};
const press = async (name) => {
  const b = await page.getByRole("button", { name }).boundingBox(); await C("hand", b.x + b.width * 0.6, b.y + b.height * 0.55); await wait(650);
  await page.getByRole("button", { name }).evaluate((e) => e.animate([{ transform: "scale(1)" }, { transform: "scale(.93)" }, { transform: "scale(1)" }], 220)); await wait(260);
  await C("hand", 1180, 760);
};

const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: metadata.timestamp }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
const t0 = Date.now() / 1000, at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
const part = (i, p) => at(L[i].start + (L[i].end - L[i].start) * p);
/** One entry a line of pi.md: what the screen does, and how many seconds before the line it starts. */
const SCREEN = [
  [async (i) => { await ask("m0", (L[i].end - L[i].start) * 800); }, 0.3],
  [async (i) => { await shot(["m0", "m1"]); await part(i, 0.75); await press("Take a rough look"); }, 0.3],
  [async () => { await shot(["m2", "m3"]); }, 0.2],
  [async () => { await press("Approve and run"); await C("applied"); }, 0.7],
  [async () => { await shot(["m0", "m4"]); }, 0.3],
  [async () => {}],
  [async (i) => { await ask("m5", (L[i].end - L[i].start) * 800); }, 0.4],
  [async () => { await shot(["m5", "m6"]); }, 0.1],
  [async (i) => { await ask("m7", (L[i].end - L[i].start) * 800); }, 0.4],
  [async () => { await shot(["m7", "m8"]); }, 0.1],
  [async () => { await C("end"); }, 0.4],
];
if (L.length !== SCREEN.length) throw new Error(`the script has ${L.length} lines, the screens need ${SCREEN.length}`);
for (const [i, l] of L.entries()) {
  const [show, early = 0] = SCREEN[i];
  await at(l.start - early); await show(i);
  const late = Date.now() / 1000 - t0 - ((L[i + 1]?.start ?? voice.total) - (SCREEN[i + 1]?.[1] ?? 0)); if (late > 0.25) console.log(`line ${i + 1}: the screen is ${late.toFixed(1)} s late`);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => Math.max(0, x.t - t0));
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, "project-intelligence.mp4")], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
