// Films the three use cases of the Control Tower for the AAMAS 2027 demonstration video.
//
//   npx vite --port 5199 &   node docs/research/aamas-2027-demo/video/film.mjs uc1 <out-dir>
//
// It films the real page. Use cases 1 and 2 replay the recorded run of the study, week by week. Use case 3 runs
// live in the browser; only its waiting time is sped up, and the badge on screen says so. This file adds a pointer,
// a step bar, captions and a highlight on top of the page. It never changes a number or a message.
//
// PYODIDE_DIR (optional): a folder with the Pyodide release, for a machine that cannot reach the CDN.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CASES } from "./storyboard.mjs";

const [, , id, out = "out"] = process.argv;
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199";
const story = CASES[id];
if (!story) throw new Error(`which use case? ${Object.keys(CASES).join(", ")}`);
const W = 1280, H = 720, DSF = 1.5;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const OVERLAY = (o) => {
  const css = document.createElement("style");
  css.textContent = `
  html{scrollbar-width:none} ::-webkit-scrollbar{display:none}
  #vtop{position:fixed;inset:0 0 auto 0;height:54px;z-index:2147483600;background:#171717;color:#fff;display:flex;align-items:center;gap:20px;padding:0 22px;font:600 15px Inter,system-ui,sans-serif}
  #vtop .t{white-space:nowrap} #vtop .t small{color:#a3a3a3;font-weight:500;margin-right:8px;font-size:15px}
  #vtop ol{display:flex;gap:6px;margin:0 auto;list-style:none;padding:0} #vtop li{font-size:13px;font-weight:500;color:#8f8f8f;padding:5px 11px;border-radius:99px;white-space:nowrap;transition:all .3s}
  #vtop li.on{background:#fff;color:#171717;font-weight:600} #vtop li.done{color:#d4d4d4}
  #vmode{white-space:nowrap;font-size:13px;padding:5px 11px;border-radius:4px;background:#404040} #vmode.live{background:#0f8a8f}
  #vcap{position:fixed;inset:auto 0 0 0;height:66px;z-index:2147483600;background:#171717;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font:500 22px/1.25 Inter,system-ui,sans-serif;padding:0 40px}
  #vcap span{transition:opacity .25s}
  #vring{position:fixed;z-index:2147483500;border:3px solid #0f8a8f;border-radius:8px;box-shadow:0 0 0 2000px rgba(23,23,23,.28);opacity:0;pointer-events:none;transition:all .55s cubic-bezier(.4,0,.2,1)}
  #vcur{position:fixed;left:0;top:0;z-index:2147483601;pointer-events:none;width:24px;height:24px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5));opacity:0;transition:opacity .3s}
  #vrip{position:fixed;z-index:2147483601;pointer-events:none;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #0f8a8f;opacity:0}
  .vhide{opacity:0!important;animation:none!important} .vshow{transition:opacity .35s;opacity:1!important;animation:none!important}
  header,[class*="sticky top-0"]{visibility:hidden} html,body{background:#ebebeb!important}
  #root{transition:transform .9s cubic-bezier(.4,0,.2,1);transform-origin:0 0} .vgone{display:none!important} .vsecret{visibility:hidden!important}
  #vring.now{transition:opacity .4s}`;
  document.head.append(css);
  const div = (i, h = "") => { const e = document.createElement("div"); e.id = i; e.innerHTML = h; document.body.append(e); return e; };
  div("vtop", `<span class="t"><small>${o.kicker}</small>${o.title}</span><ol>${o.steps.map((s) => `<li>${s}</li>`).join("")}</ol><span id="vmode"></span>`);
  div("vcap", "<span></span>"); div("vring"); div("vrip");
  div("vcur", '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 2l15 11.5-6.6.9 3.7 7-2.9 1.5-3.6-7L4 21z" fill="#171717" stroke="#fff" stroke-width="1.6"/></svg>');
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const run = (ms, f) => new Promise((r) => { const t0 = performance.now(); const k = (n) => { const t = Math.min(1, (n - t0) / ms); f(ease(t)); t < 1 ? requestAnimationFrame(k) : r(); }; requestAnimationFrame(k); });
  let cx = 1000, cy = 600, ringed = null;
  const cur = document.getElementById("vcur"), ring = document.getElementById("vring");
  const place = () => { cur.style.transform = `translate(${cx - 4}px,${cy - 2}px)`; }; place();
  window.V = {
    mode: (t, live) => { const m = document.getElementById("vmode"); m.textContent = t; m.className = live ? "live" : ""; },
    step: (n) => document.querySelectorAll("#vtop li").forEach((l, i) => { l.className = i === n ? "on" : i < n ? "done" : ""; }),
    cap: async (t) => { const s = document.querySelector("#vcap span"); if (s.textContent === t) return; s.style.opacity = 0; await new Promise((r) => setTimeout(r, 200)); s.textContent = t; s.style.opacity = 1; },
    scroll: (y, ms = 1100) => { ring.style.opacity = 0; const a = window.scrollY, b = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight + 80)); return run(Math.abs(b - a) < 4 ? 1 : ms, (t) => window.scrollTo({ top: a + (b - a) * t, behavior: "instant" })); },
    ring: (rect) => { if (!rect) { ring.style.opacity = 0; return; } ring.className = Number(ring.style.opacity) ? "" : "now"; const p = 7; Object.assign(ring.style, { left: `${rect.x - p}px`, top: `${rect.y - p}px`, width: `${rect.w + 2 * p}px`, height: `${rect.h + 2 * p}px`, opacity: 1 }); },
    /** Move the camera: the rectangle fills the space between the two bars. */
    zoom: async (rect, max) => {
      const root = document.getElementById("root"), now = new DOMMatrix(getComputedStyle(root).transform), top = 54, free = innerHeight - top - 66;
      ring.style.opacity = 0;
      if (!rect) { root.style.transform = "none"; await new Promise((r) => setTimeout(r, 950)); return; }
      const o = root.getBoundingClientRect(), k = Math.min(max, (innerWidth - 40) / rect.w, (free - 24) / rect.h);
      const x = (rect.x - o.x) / now.a, y = (rect.y - o.y) / now.a, w = rect.w / now.a, h = rect.h / now.a, z = k;
      const ox = o.x - now.e, oy = o.y - now.f;
      root.style.transform = `translate(${innerWidth / 2 - ox - (x + w / 2) * z}px, ${top + free / 2 - oy - (y + h / 2) * z}px) scale(${z})`;
      await new Promise((r) => setTimeout(r, 950));
    },
    move: async (x, y, ms = 800) => { clearTimeout(window.vIdle); cur.style.opacity = 1; window.vIdle = setTimeout(() => { cur.style.opacity = 0; }, ms + 1100); const a = cx, b = cy, bend = Math.min(60, Math.hypot(x - a, y - b) / 8); await run(ms, (t) => { cx = a + (x - a) * t; cy = b + (y - b) * t - Math.sin(Math.PI * t) * bend; place(); }); },
    ripple: () => { const r = document.getElementById("vrip"); r.style.left = `${cx}px`; r.style.top = `${cy}px`; r.animate([{ opacity: 1, transform: "scale(.6)" }, { opacity: 0, transform: "scale(3)" }], 500); },
  };
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
if (process.env.PYODIDE_DIR) await ctx.route("https://cdn.jsdelivr.net/pyodide/**", (r) => {
  const f = join(process.env.PYODIDE_DIR, new URL(r.request().url()).pathname.split("/").pop());
  if (!existsSync(f)) return r.abort();
  const type = /js$/.test(f) ? "text/javascript" : /wasm$/.test(f) ? "application/wasm" : /json$/.test(f) ? "application/json" : "application/octet-stream";
  return r.fulfill({ body: readFileSync(f), contentType: type, headers: { "access-control-allow-origin": "*" } });
});
const page = await ctx.newPage();
await page.goto(`${BASE}/control-tower?case=${story.page}`, { waitUntil: "load" });
await page.locator("#case-title").waitFor();
await page.evaluate(() => document.fonts.ready);
await page.evaluate(OVERLAY, { kicker: story.kicker, title: story.title, steps: story.steps });
await wait(800);

// ── the recorder: every frame Chromium paints, with its time ────────────────
const dir = join(out, `${id}-frames`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const cdp = await ctx.newCDPSession(page);
const frames = []; let speed = 1, clock = 0, last = null;
/** Clip time now. A still screen sends no frames, so the time since the last one counts too. */
const now = () => clock + (last === null ? 0 : Math.max(0, Date.now() / 1000 - last) / speed);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  if (last !== null) clock += Math.max(0, metadata.timestamp - last) / speed;
  last = metadata.timestamp;
  const f = `${String(frames.length).padStart(5, "0")}.jpg`;
  writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: clock });
});
const el = (s) => (typeof s === "string" ? page.locator(s).filter({ visible: true }).first() : s);
const box = async (list) => {
  const b = (await Promise.all([list].flat().map((s) => el(s).boundingBox()))).filter(Boolean);
  if (!b.length) throw new Error(`not on the page: ${list}`);
  const x = Math.min(...b.map((r) => r.x)), y = Math.min(...b.map((r) => r.y));
  return { x, y, w: Math.max(...b.map((r) => r.x + r.width)) - x, h: Math.max(...b.map((r) => r.y + r.height)) - y };
};
const d = {
  page, wait,
  cap: (t) => page.evaluate((x) => window.V.cap(x), t),
  step: (n) => page.evaluate((x) => window.V.step(x), n),
  mode: (t, live) => page.evaluate(([a, b]) => window.V.mode(a, b), [t, live]),
  /** Bring an element under the step bar. */
  to: async (s, offset = 74, ms) => { const b = await box(s); await page.evaluate(([y, m]) => window.V.scroll(window.scrollY + y, m), [b.y - offset, ms]); },
  zoom: async (s, max = 1.6) => page.evaluate(([r, m]) => window.V.zoom(r, m), [s ? await box(s) : null, max]),
  /** Only the messages the story needs; they keep their numbers, so a gap shows that some are left out. */
  only: (s, keep) => page.evaluate(([q, k]) => document.querySelectorAll(`${q} li[data-line]`).forEach((l) => { if (!k.includes(Number(l.dataset.line))) l.classList.add("vgone"); }), [s, keep]),
  /** The words quote these numbers. If the page shows others, stop: the script is out of date. */
  expect: async (s, numbers) => { const t = await page.locator(s).first().textContent(); const gone = numbers.filter((n) => !t.includes(n)); if (gone.length) throw new Error(`${id}: the page no longer shows ${gone.join(", ")} in ${s}; it shows "${t.trim().slice(0, 300)}". Update storyboard.mjs.`); },
  /** The result is not told before the end of the story. */
  secret: (on) => page.evaluate((x) => document.querySelector("[data-testid=case-number]").parentElement.classList.toggle("vsecret", x), on),
  ring: async (s) => page.evaluate((r) => window.V.ring(r), s ? await box(s) : null),
  click: async (s, ms = 800) => {
    const b = await box(s); await page.evaluate(([x, y, m]) => window.V.move(x, y, m), [b.x + b.w / 2, b.y + b.h / 2, ms]);
    await page.evaluate(() => window.V.ripple()); await el(s).evaluate((e) => e.click());
  },
  point: async (s, ms = 700) => { const b = await box(s); await page.evaluate(([x, y, m]) => window.V.move(x, y, m), [b.x + b.w * 0.6, b.y + b.h * 0.7, ms]); },
  /** Hide the messages of a picture, then show them in the order they were sent. */
  hide: (s) => page.evaluate((q) => document.querySelectorAll(`${q} li[data-line]`).forEach((l) => l.classList.add("vhide")), s),
  say: async (s, each, from = 1, to = 99) => {
    const n = await page.locator(`${s} li[data-line]`).count();
    for (let i = from; i <= Math.min(to, n); i++) { await page.evaluate(([q, k]) => { const l = document.querySelector(`${q} li[data-line="${k}"]`); l?.classList.remove("vhide"); l?.classList.add("vshow"); }, [s, i]); await wait(each); }
  },
  week: (w) => page.locator(`[data-week-bar="${w}"]`).evaluate((e) => e.click()),
  /** Speed up what follows: the frames keep their order, only their time is divided. */
  speed: (x) => { clock = now(); last = Date.now() / 1000; speed = x; },
};
const t0 = Date.now(); const marks = [];
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
for (const [i, b] of story.beats.entries()) {
  const start = now(), s = Date.now();
  await b.run(d);
  // a beat lasts as long as its words need; a sped-up one ends when its work ends
  if (!b.free) await wait(Math.max(0, b.seconds * 1000 - (Date.now() - s)));
  marks.push({ beat: i + 1, from: +start.toFixed(1), to: +now().toFixed(1), voice: b.voice });
}
const end = now(); await cdp.send("Page.stopScreencast"); await browser.close();

const list = frames.map((x, i) => `file '${id}-frames/${x.f}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? Math.max(end, x.t + 0.1)) - x.t).toFixed(4)}`).join("\n") + `\nfile '${id}-frames/${frames.at(-1).f}'\n`;
writeFileSync(join(out, `${id}.txt`), list); writeFileSync(join(out, `${id}.json`), JSON.stringify(marks, null, 1));
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, `${id}.txt`), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-video_track_timescale", "15360", "-movflags", "+faststart", join(out, `${id}.mp4`)], { stdio: "inherit" });
console.log(id, `${frames.length} frames, ${end.toFixed(1)} s in the clip, ${((Date.now() - t0) / 1000).toFixed(0)} s of filming, ffmpeg ${r.status}`); console.log(marks.map((m) => `${m.from}-${m.to}`).join("  "));
