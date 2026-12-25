// Films the 30-second Project Intelligence clip: film-pi.mjs <work-dir>   (work-dir holds voice.wav and voice.json)
// The picture is the platform's Replay of a recorded conversation (pi/thread.json). This file types the keys a presenter
// would, scrolls, and draws the header, the subtitle and a red frame. It changes no word and no number of the page.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8")), L = voice.lines;
if (L.length !== 7) throw new Error(`the script has ${L.length} lines, the screens need 7`);
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5, TOP = 92, BOTTOM = 68;

const SETUP = ({ steps, TOP, BOTTOM }) => {
  const css = document.createElement("style");
  css.textContent = `
  html,body{margin:0;overflow:hidden;background:#fff} ::-webkit-scrollbar{display:none} *{scrollbar-width:none}
  #root{position:fixed;inset:${TOP}px 0 ${BOTTOM}px 0}
  #cHead,#cSub{font-family:Calibri,Carlito,sans-serif}
  #cHead{position:fixed;inset:0 0 auto 0;height:${TOP}px;background:#ffebf0;padding:12px 56px;box-sizing:border-box}
  #cHead p{margin:0;font-size:24px;line-height:1.15;font-weight:700;color:#000} #cHead h1{margin:0;font-size:34px;line-height:1.2;font-weight:700;color:#e30615}
  #cHead ol{position:absolute;right:56px;top:14px;margin:0;padding:0;list-style:none;display:flex;gap:22px;font-size:20px;color:#8c7a7e} #cHead li.on{color:#c00000;font-weight:700;border-bottom:3px solid #c00000}
  #cSub{position:fixed;inset:auto 0 0 0;height:${BOTTOM}px;display:flex;align-items:center;justify-content:center;font-size:30px;color:#111;background:#ebebeb}
  #cRing{position:fixed;border:4px solid #c00000;opacity:0;pointer-events:none;transition:opacity .25s;z-index:99}`;
  document.head.append(css);
  const add = (id, h = "") => { const e = document.createElement("div"); e.id = id; e.innerHTML = h; document.body.append(e); return e; };
  const head = add("cHead", `<p></p><h1></h1><ol>${steps.map((x) => `<li>${x}</li>`).join("")}</ol>`), sub = add("cSub"), ring = add("cRing");
  /** The smallest elements whose own text holds these words, the last one on the page. */
  const find = (text) => { const e = [...document.querySelectorAll("#root *")].filter((x) => x.textContent.includes(text) && x.getClientRects().length && ![...x.children].some((c) => c.textContent.includes(text))).at(-1); if (!e) throw new Error(`not on the page: ${text}`); return e; };
  const box = ({ text, up = 0 }) => { let e = find(text); for (let i = 0; i < up; i++) e = e.parentElement; return e; };
  window.C = {
    words: (a, l) => { head.querySelectorAll("li").forEach((e) => { e.className = e.textContent === l.name ? "on" : ""; }); head.children[0].textContent = a; head.children[1].textContent = l.title; sub.textContent = l.text; },
    ring: (q) => { if (!q) { ring.style.opacity = 0; return; } const r = box(q).getBoundingClientRect(), p = 5; Object.assign(ring.style, { left: `${r.left - p}px`, top: `${r.top - p}px`, width: `${r.width + 2 * p}px`, height: `${r.height + 2 * p}px`, boxSizing: "border-box", opacity: 1 }); },
    /** Scroll the conversation until these words stand near the upper edge. */
    top: ({ text, gap = 14, ms = 500 }) => { const e = find(text); let s = e.parentElement; while (!(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      const a = s.scrollTop, b = a + e.getBoundingClientRect().top - s.getBoundingClientRect().top - gap, t0 = performance.now();
      return new Promise((r) => { const k = (n) => { const t = Math.min(1, (n - t0) / ms), q = t * t * (3 - 2 * t); s.scrollTo({ top: a + (b - a) * q, behavior: "instant" }); t < 1 ? requestAnimationFrame(k) : r(); }; requestAnimationFrame(k); }); },
    applied: () => { document.documentElement.dataset.card = "applied"; window.dispatchEvent(new Event("card")); },
  };
};

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF }), page = await ctx.newPage();
await page.goto(`${BASE}/docs/research/aamas-2027-demo/video/pi/index.html`, { waitUntil: "load" }); await page.locator("[data-replay]").waitFor();
await page.evaluate(SETUP, { steps: [...new Set(L.map((l) => l.name))], TOP, BOTTOM }); await page.evaluate(() => document.fonts.ready);
const C = (f, ...a) => page.evaluate(async ([n, x]) => { await window.C[n](...x); }, [f, a]);
const next = () => page.keyboard.press("ArrowRight"), see = (text) => page.getByText(text).last().waitFor({ timeout: 8000 });
await C("words", voice.head, L[0]); await page.waitForTimeout(700);

const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: metadata.timestamp }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
const t0 = Date.now() / 1000, at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
const part = (i, p) => at(L[i].start + (L[i].end - L[i].start) * p);
const SCREEN = [
  // The question is typed, then spoken: so the card is on the screen long enough to read.
  async (i) => { await part(i, 0.6); await next(); },
  async () => { await see("Decision study"); await C("top", { text: "Experiment Designer" }); },
  async (i) => { await part(i, 0.62); await C("applied"); await page.waitForTimeout(80); await C("ring", { text: "Applied \u00b7" }); await part(i, 1); await C("ring", null); await next(); },
  async (i) => { await see("Recommend: Planning agents"); await C("top", { text: "Recommend: Planning agents" }); await C("ring", { text: "With the disruption", up: 1 }); await part(i, 1); await C("ring", null); },
  async (i) => { await C("ring", { text: "With Planning agents", up: 1 }); await part(i, 0.95); await C("ring", null); },
  async () => { await next(); },
  async () => { await see("The recorded reason is"); await C("top", { text: "Why did financial control refuse", gap: 20 }); await C("ring", { text: "w32#15", up: 3 }); },
];
for (const [i, l] of L.entries()) {
  await at(l.start - (i && L[i - 1].step !== l.step ? 0.3 : 0.1));
  await C("words", voice.head, l); await SCREEN[i](i);
  const late = Date.now() / 1000 - t0 - l.end; if (late > 0.25) console.log(`line ${i + 1}: the screen is ${late.toFixed(1)} s late`); await at(l.end);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => Math.max(0, x.t - t0));
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, "project-intelligence.mp4")], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
