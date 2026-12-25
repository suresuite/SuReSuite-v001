// Films the Project Intelligence clip: film-pi.mjs <work-dir>   (work-dir holds voice.wav and voice.json)
// Right: the platform's Replay of a recorded conversation (pi/thread.json), a little enlarged. Left: the three questions and
// the spoken line. This file presses the presenter's keys, scrolls and draws a red frame. It changes no word and no number of the page.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8")), L = voice.lines;
if (L.length !== 12) throw new Error(`the script has ${L.length} lines, the screens need 12`);
const QUESTIONS = ["What if a supplier is disrupted?", "What did the agents do?", "Why did they refuse more?"];
const messages = JSON.parse(readFileSync(new URL("pi/messages.json", import.meta.url), "utf8"));
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5, LEFT = 364, ZOOM = 1.2;

const SETUP = ({ questions, messages, LEFT, ZOOM }) => {
  const css = document.createElement("style");
  css.textContent = `
  html,body{margin:0;overflow:hidden;background:#fff} ::-webkit-scrollbar{display:none} *{scrollbar-width:none}
  #root{position:fixed;left:${LEFT / ZOOM}px;top:0;width:${(innerWidth - LEFT) / ZOOM}px;height:${innerHeight / ZOOM}px;zoom:${ZOOM}}
  #cSide{position:fixed;inset:0 auto 0 0;width:${LEFT}px;box-sizing:border-box;padding:34px 24px;background:#ffebf0;font-family:Calibri,Carlito,sans-serif;color:#000}
  #cSide h1{margin:0 0 22px;font-size:26px;line-height:1.1;font-weight:700}
  #cSide ol{margin:0;padding:0;list-style:none} #cSide li{display:flex;gap:12px;align-items:center;min-height:46px;font-size:20px;white-space:nowrap;line-height:1.15;color:#a08d91;transition:color .3s}
  #cSide li b{flex:none;width:30px;height:30px;display:grid;place-items:center;font-size:18px;color:#fff;background:#c9b8bc;transition:background .3s}
  #cSide li.done{color:#000} #cSide li.done b{background:#000} #cSide li.on{color:#c00000;font-weight:700} #cSide li.on b{background:#c00000}
  #cSide p{margin:36px 0 0;font-size:35px;line-height:1.14;font-weight:700;color:#e30615}
  #cFig{position:absolute;left:24px;bottom:44px;font-size:76px;line-height:1;font-weight:700}
  #cRaw{position:fixed;inset:0 0 0 ${LEFT}px;overflow:hidden;background:#fff;z-index:50;transition:opacity .5s;font:15px/1.75 ui-monospace,Menlo,"DejaVu Sans Mono",monospace;color:#333;white-space:pre}
  #cRaw>div{padding:0 26px}
  #cRing{position:fixed;border:4px solid #c00000;opacity:0;pointer-events:none;transition:opacity .25s;z-index:99}`;
  document.head.append(css);
  const add = (id, h = "") => { const e = document.createElement("div"); e.id = id; e.innerHTML = h; document.body.append(e); return e; };
  const side = add("cSide", `<h1></h1><ol>${questions.map((q, i) => `<li><b>${i + 1}</b><span>${q}</span></li>`).join("")}</ol><p></p><div id="cFig"></div>`), ring = add("cRing");
  const raw = add("cRaw", "<div></div>"); raw.firstChild.textContent = messages.join("\n");
  /** The smallest elements whose own text holds these words, the last one on the page. */
  const find = (text) => { const e = [...document.querySelectorAll("#root *")].filter((x) => x.textContent.includes(text) && x.getClientRects().length && ![...x.children].some((c) => c.textContent.includes(text))).at(-1); if (!e) throw new Error(`not on the page: ${text}`); return e; };
  const box = ({ text, up = 0 }) => { let e = find(text); for (let i = 0; i < up; i++) e = e.parentElement; return e; };
  window.C = {
    words: (a, l) => { const n = Number(l.name.match(/^Question (\d)/)?.[1] ?? (l.name === "End" ? 4 : 0)); side.querySelectorAll("li").forEach((e, i) => { e.className = i + 1 === n ? "on" : i + 1 < n ? "done" : ""; }); side.querySelector("h1").textContent = a; side.querySelector("p").textContent = l.text; },
    fig: (t, color = "#000") => { const e = document.getElementById("cFig"); e.textContent = t; e.style.color = color; },
    /** One frame around everything from the first to the last of these places. */
    ring: (q) => { if (!q) { ring.style.opacity = 0; return; } const r = [q].flat().map((x) => box(x).getBoundingClientRect()), p = 5, l = Math.min(...r.map((x) => x.left)) - p, t = Math.min(...r.map((x) => x.top)) - p; Object.assign(ring.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(...r.map((x) => x.right)) + p - l}px`, height: `${Math.max(...r.map((x) => x.bottom)) + p - t}px`, boxSizing: "border-box", opacity: 1 }); },
    raw: (on, ms) => { if (!on) { raw.style.opacity = 0; return; } raw.firstChild.animate([{ transform: "none" }, { transform: `translateY(${-(raw.firstChild.scrollHeight - innerHeight)}px)` }], { duration: ms, easing: "ease-in", fill: "forwards" }); },
    /** Scroll the conversation until these words stand near the upper edge. */
    top: ({ text, gap = 14, ms = 500 }) => { const e = find(text); let s = e.parentElement; while (!(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      const a = s.scrollTop, b = a + (e.getBoundingClientRect().top - s.getBoundingClientRect().top - gap) / ZOOM, t0 = performance.now();
      return new Promise((r) => { const k = (n) => { const t = Math.min(1, (n - t0) / ms), q = t * t * (3 - 2 * t); s.scrollTo({ top: a + (b - a) * q, behavior: "instant" }); t < 1 ? requestAnimationFrame(k) : r(); }; requestAnimationFrame(k); }); },
    applied: () => { document.documentElement.dataset.card = "applied"; window.dispatchEvent(new Event("card")); },
  };
};

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF }), page = await ctx.newPage();
await page.goto(`${BASE}/docs/research/aamas-2027-demo/video/pi/index.html?thread=film`, { waitUntil: "load" }); await page.locator("[data-replay]").waitFor();
await page.evaluate(SETUP, { questions: QUESTIONS, messages, LEFT, ZOOM }); await page.evaluate(() => document.fonts.ready);
const C = (f, ...a) => page.evaluate(async ([n, x]) => { await window.C[n](...x); }, [f, a]);
const next = () => page.keyboard.press("ArrowRight"), see = (text) => page.getByText(text).last().waitFor({ timeout: 8000 });
await C("words", voice.head, L[0]); await page.waitForTimeout(700);

const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: metadata.timestamp }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
const t0 = Date.now() / 1000, at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
const part = (i, p) => at(L[i].start + (L[i].end - L[i].start) * p);
const row = (text) => ({ text, up: 1 });
/** One entry a line: [what the screen does, how many seconds before the line it starts]. */
const SCREEN = [
  [async () => { C("raw", true, (L[1].end - L[0].start) * 1000 + 600); }],
  [async () => {}],
  // The question is typed first and then spoken, so that the card is there in time.
  [async () => { await C("raw", false); await next(); }, 0.2],
  [async () => { await see("Decision study"); await C("top", { text: "Experiment Designer" }); }],
  [async (i) => { await C("applied"); await page.waitForTimeout(80); await C("ring", { text: "Applied \u00b7" }); await part(i, 0.5); await next(); await part(i, 0.9); await C("ring", null); }],
  [async (i) => { await see("Recommend: Planning agents"); await C("top", { text: "Recommend: Planning agents" }); await C("ring", { text: "With the disruption", up: 1 }); await C("fig", "80%", "#c00000"); await part(i, 1); }],
  [async () => { await C("ring", { text: "With Planning agents", up: 1 }); await C("fig", "100%"); }],
  [async () => { await C("ring", null); await C("fig", ""); await next(); }, 0.6],
  [async (i) => { await see("steps that matter"); await C("top", { text: "What did the planning agents do?", gap: 20 }); await C("ring", row("Reported that Kestrel")); await part(i, 0.36); await C("ring", row("Asked Orrin")); await part(i, 0.72); await C("ring", row("Approved the extra cost")); }],
  [async () => { await C("ring", null); await next(); await see("The recorded reason is"); await C("top", { text: "Why did financial control refuse", gap: 20 }); }, 1.1],
  [async () => { await C("ring", { text: "w32#15", up: 3 }); }],
  [async () => { await C("ring", null); }],
];
for (const [i, l] of L.entries()) {
  const [show, early = 0.1] = SCREEN[i];
  await at(l.start - early); if (early <= 0.3) await C("words", voice.head, l);
  const shown = show(i); if (early > 0.3) { await at(l.start - 0.1); await C("words", voice.head, l); }
  await shown;
  const late = Date.now() / 1000 - t0 - (L[i + 1]?.start ?? voice.total); if (late > 0.25) console.log(`line ${i + 1}: the screen is ${late.toFixed(1)} s late`);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => Math.max(0, x.t - t0));
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, "project-intelligence.mp4")], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
