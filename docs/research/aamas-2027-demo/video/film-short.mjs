// Films the short clip with a voice: film-short.mjs <work-dir>   (work-dir holds voice.wav and voice.json from voice.py)
// Everything between the header and the subtitle is the real Control Tower: a camera moves over it, a pointer clicks.
// On top of the page this file only (1) writes neutral names, by NAMES, (2) leaves out messages the story does not
// need; the others keep the number the page gives them, (3) fades what the sentence is not about, and (4) draws a red
// frame. No number is changed.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8")), L = voice.lines;
if (L.length !== 13) throw new Error(`the script has ${L.length} lines, the screens need 13`);
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5;
const NAMES = [["Orrin Semiconductor", "Supplier Y"], ["Supplier S-MCU2", "Supplier Y"], ["Kestrel", "Supplier X"], ["Orrin", "Supplier Y"], ["Dorado", "Supplier Z"], ["Lumora", "Supplier W"],
  ["Microcontroller", "Material X"], ["microcontroller", "material X"], ["M-MCU", "Material X"], ["Assembly customer", "Customer A"], ["Service customer", "Customer B"], ["C-SERVICE", "B"]];

const SETUP = ({ names }) => {
  const TOP = 104, BOTTOM = 92, css = document.createElement("style");
  css.textContent = `
  html{scrollbar-width:none;overflow:hidden!important} ::-webkit-scrollbar{display:none} #root header,[class*="sticky top-0"]{visibility:hidden} html,body{background:#ebebeb!important}
  #root{transform-origin:0 0} .cGone{display:none!important} .cWait{opacity:0!important;animation:none!important} .cNow{opacity:1!important;animation:none!important;transition:opacity .35s}
  #root [data-agent],#root [data-party]{transition:opacity .35s} .cDim{opacity:.22!important} .cOff{opacity:0!important} .cSoft{opacity:.3!important} #root [role=row]{transition:opacity .3s}
  #cHead,#cSub{font-family:Calibri,Carlito,sans-serif}
  #cHead{position:fixed;inset:0 0 auto 0;height:${TOP}px;background:#ffebf0;z-index:100010;padding:16px 56px}
  #cHead p{margin:0;font-size:26px;line-height:1.15;font-weight:700;color:#000} #cHead h1{margin:0;font-size:34px;line-height:1.2;font-weight:700;color:#e30615}
  #cHead.big p{display:none} #cHead.big h1{font-size:46px;line-height:${TOP - 32}px}
  [data-state].fixed.inset-0:not([data-testid]){background:rgba(235,235,235,.8)!important}
  #cSub{position:fixed;inset:auto 0 0 0;height:${BOTTOM + 24}px;z-index:100010;display:flex;align-items:flex-end;justify-content:center;padding:0 60px 24px;text-align:center;font-size:32px;line-height:1.2;color:#111;background:linear-gradient(rgba(235,235,235,0),#ebebeb 26px)}
  #cVeil{position:fixed;inset:0;background:#ebebeb;z-index:100005;opacity:0;pointer-events:none;transition:opacity .2s}
  #cRing{position:fixed;z-index:100004;border:4px solid #c00000;opacity:0;pointer-events:none;transition:opacity .25s}
  #cCur{position:fixed;left:0;top:0;z-index:100006;width:30px;height:30px;opacity:0;transition:opacity .25s;pointer-events:none}
  #cRip{position:fixed;z-index:100006;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:3px solid #c00000;opacity:0;pointer-events:none}
  [data-testid=agent-card]{zoom:1.45;top:${TOP / 1.45}px!important;bottom:0!important;height:auto!important;padding-bottom:${BOTTOM}px!important;padding-top:18px!important}
  [data-testid=agent-card] input:focus-visible{outline:none!important;box-shadow:none!important}`;
  document.head.append(css);
  const add = (id, h = "") => { const e = document.createElement("div"); e.id = id; e.innerHTML = h; document.body.append(e); return e; };
  const head = add("cHead", `<p></p><h1></h1>`), sub = add("cSub"), veil = add("cVeil"), ring = add("cRing"), rip = add("cRip");
  const cur = add("cCur", '<svg viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9 3.7 7-2.9 1.5-3.6-7L4 21z" fill="#000" stroke="#fff" stroke-width="1.6"/></svg>');
  // neutral names, also for what the page draws later
  const rename = (n) => { if (n.nodeType === 3) { const x = names.reduce((v, [a, b]) => v.replaceAll(a, b).replaceAll(a.toUpperCase(), b.toUpperCase()), n.nodeValue); if (x !== n.nodeValue) n.nodeValue = x; } else if (!/^c[A-Z]/.test(n.id ?? "")) n.childNodes.forEach(rename); };
  rename(document.body); new MutationObserver((l) => l.forEach((m) => { m.type === "characterData" ? rename(m.target) : m.addedNodes.forEach(rename); })).observe(document.body, { childList: true, characterData: true, subtree: true });
  const root = document.getElementById("root"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const all = (q) => [q].flat().flatMap((s) => { const f = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length); if (!f.length) throw new Error(`not on the page: ${s}`); return f; });
  const box = (q) => { const b = all(q).map((e) => e.getBoundingClientRect()), x = Math.min(...b.map((r) => r.left)), y = Math.min(...b.map((r) => r.top)); return { x, y, w: Math.max(...b.map((r) => r.right)) - x, h: Math.max(...b.map((r) => r.bottom)) - y }; };
  let cam = { x: 0, y: 0, k: 1 }, cx = 900, cy = 560;
  const put = (c) => { cam = c; root.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.k})`; };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const run = (ms, f) => new Promise((r) => { const t0 = performance.now(), k = (n) => { const t = ms ? Math.min(1, (n - t0) / ms) : 1; f(ease(Math.max(0, t))); t < 1 ? requestAnimationFrame(k) : r(); }; requestAnimationFrame(k); });
  window.C = {
    words: (a, b, c) => { head.children[0].textContent = a; head.children[1].textContent = b; sub.textContent = c; head.className = b.startsWith(a) ? "big" : ""; },
    /** Move the camera: these elements fill the space between header and subtitle, at most `max` times their size. `top`: start at their upper edge. */
    look: async ({ q, max = 1, ms = 800, top, alone }) => {
      ring.style.opacity = 0; const r = box(q), a = cam, b = { x: (r.x - a.x) / a.k, y: (r.y - a.y) / a.k, w: r.w / a.k, h: r.h / a.k }, free = innerHeight - TOP - BOTTOM - 22;
      const k = Math.min(max, (innerWidth - 72) / b.w, top ? 99 : (free - 28) / b.h), y = top ? TOP + 18 - b.y * k : TOP + free / 2 - (b.y + b.h / 2) * k;
      const z = { k, x: innerWidth / 2 - (b.x + b.w / 2) * k, y };
      // never look past the edge of the page's content (82 to 1198 px wide)
      if (!alone && 1116 * k > innerWidth - 72) z.x = Math.min(36 - 82 * k, Math.max(innerWidth - 36 - 1198 * k, z.x));
      await run(ms, (t) => put({ k: a.k + (z.k - a.k) * t, x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t }));
    },
    /** Leave only these elements visible; the page around them fades. No argument: all is back. */
    solo: (q) => { document.querySelectorAll(".cOff").forEach((e) => e.classList.remove("cOff")); if (!q) return; const t = all(q); t.forEach((e) => { for (let a = e; a !== root; a = a.parentElement) [...a.parentElement.children].forEach((b) => { if (!t.some((x) => b.contains(x) || x.contains(b))) b.classList.add("cOff"); }); }); },
    ring: (q) => { if (!q) { ring.style.opacity = 0; return; } const b = box(q), p = 6; Object.assign(ring.style, { left: `${b.x - p}px`, top: `${b.y - p}px`, width: `${b.w + 2 * p}px`, height: `${b.h + 2 * p}px`, opacity: 1 }); },
    click: async ({ q, ms = 600 }) => { const b = box(q), x = b.x + b.w / 2, y = b.y + b.h / 2, a = cx, c = cy; cur.style.opacity = 1; await run(ms, (t) => { cx = a + (x - a) * t; cy = c + (y - c) * t; cur.style.transform = `translate(${cx - 5}px,${cy - 3}px)`; }); rip.style.left = `${x}px`; rip.style.top = `${y}px`; rip.animate([{ opacity: 1, transform: "scale(.6)" }, { opacity: 0, transform: "scale(3)" }], 450); await wait(120); all(q)[0].click(); setTimeout(() => { cur.style.opacity = 0; }, 500); },
    veil: async (on) => { veil.style.opacity = on ? 1 : 0; if (on) { ring.style.opacity = 0; await wait(200); } },
    go: (u) => { put({ x: 0, y: 0, k: 1 }); history.pushState({}, "", u); window.dispatchEvent(new PopStateEvent("popstate", { state: {} })); },
    week: (w) => document.querySelector(`[data-week-bar="${w}"]`).click(),
    /** Of this week's messages, keep some for the story, still hidden; the parties that do not talk fade. */
    group: ({ row, keep }) => { const talk = new Set(); document.querySelectorAll(`${row} li[data-line]`).forEach((l) => { const on = keep.includes(Number(l.dataset.line)); l.classList.toggle("cGone", !on); l.classList.toggle("cWait", on); if (on) l.children[0].textContent.match(/^\d+\. (.+) to (.+): $/).slice(1).forEach((p) => talk.add(p)); });
      document.querySelectorAll(`${row} [data-agent],${row} [data-party]`).forEach((e) => { const on = [...talk].some((t) => e.textContent.startsWith(t)); e.classList.toggle("cDim", !on); e.toggleAttribute("data-talk", on); }); if (document.querySelectorAll(`${row} [data-talk]`).length !== talk.size) throw new Error(`parties: ${[...talk]}`); },
    say: ({ row, n }) => { const l = document.querySelector(`${row} li[data-line="${n}"]`); l.classList.remove("cWait"); l.classList.add("cNow"); },
    card: (q) => { document.activeElement?.blur?.(); const c = document.querySelector("[data-testid=agent-card]"), e = all(q)[0], a = c.scrollTop, b = a + (e.getBoundingClientRect().top - c.getBoundingClientRect().top) / 1.45 - 24; return run(600, (t) => c.scrollTo({ top: a + (b - a) * t, behavior: "instant" })); },
    mark: ([q, text, name]) => { const e = [...document.querySelectorAll(q)].filter((x) => x.textContent.includes(text)).at(-1); if (!e) throw new Error(`no ${text}`); e.setAttribute("data-c", name); if (e.tagName === "P") e.style.width = "fit-content"; },
  };
};

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF }), page = await ctx.newPage();
await page.goto(`${BASE}/control-tower`, { waitUntil: "load" }); await page.getByText("The agent team").waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
await page.evaluate(SETUP, { names: NAMES });
const C = (f, ...a) => page.evaluate(async ([n, x]) => { await window.C[n](...x); }, [f, a]);
const mark = (q, text, name) => C("mark", [q, text, name]);
/** Another page of the platform, behind a short fade. */
const go = async (u, ready, prepare) => { await C("veil", true); await C("go", u); await page.locator(ready).first().waitFor(); await prepare(); await C("veil", false); };
await C("solo", "[data-case-card=prepare-react]"); await C("look", { q: "[data-case-card=prepare-react]", max: 1.3, ms: 0, alone: true });
await C("words", voice.head, L[0].title, ""); await page.waitForTimeout(500);

const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: metadata.timestamp }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
const t0 = Date.now() / 1000, at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
/** Wait until this share of line i is spoken. */
const part = (i, p) => at(L[i].start + (L[i].end - L[i].start) * p);
const EX = "[data-testid=every-message]", ROW = `${EX} [data-testid=agent-row]`, REACT = "[data-phase=react]", CARD = "[data-testid=agent-card]";
const input = (k) => `label:has([data-input=${k}])`;
const talk = async (i, keep, from = 0.12, to = 0.85) => { await C("group", { row: ROW, keep }); await C("look", { q: [`${ROW} [data-talk]`, ...keep.flatMap((n) => [2, 3].map((k) => `${ROW} li[data-line="${n}"] > span:nth-child(${k})`))], max: 1.9, ms: i === 5 ? 700 : 600 }); for (const [k, n] of keep.entries()) { await part(i, from + ((to - from) * k) / (keep.length - 1)); await C("say", { row: ROW, n }); } };
/** One row of the comparison; the others stay readable, but fade. */
const row = async (text) => { await mark("[role=table] > [role=row]", text, text); await page.evaluate((t) => document.querySelectorAll("[role=table] > [role=row]").forEach((e, i) => e.classList.toggle("cSoft", i > 0 && e.dataset.c !== t)), text); await C("ring", `[data-c="${text}"]`); };
/** Another part of the same page, behind a short fade. */
const cut = async (q, max, solo = q) => { await C("veil", true); await C("solo", solo); await C("look", { q, max, ms: 0, alone: true }); await C("veil", false); };
const CASE = "/control-tower?case=prepare-react";
const SCREEN = [
  async (i) => { await part(i, 0.3); await C("click", { q: "[data-case-card=prepare-react] a[href*=case]", ms: 800 }); await C("veil", true); },
  async () => { await go(CASE, "#case-title", async () => { await mark("[data-block=run] div", "Demo project:", "data"); await C("solo", "[data-c=data]"); await C("look", { q: "[data-c=data]", max: 2.6, ms: 0, alone: true }); }); },
  async (i) => { await mark("[data-testid=project-evidence] p", "lead time", "source"); await cut("[data-c=source]", 1.9); await part(i, 0.5); await C("ring", "[data-c=source]"); },
  async (i) => { await cut(["supplier", "week", "weeks"].map(input), 1.75, "[data-block=scenario]"); await C("ring", input("supplier")); await part(i, 0.12); await C("ring", input("week")); await part(i, 0.4); await C("ring", input("supplier")); await part(i, 0.72); await C("ring", input("weeks")); },
  async () => { await cut("[data-testid=deliveries]", 2.1); },
  async (i) => { await cut([1, 2, 3].map((n) => `${REACT} [data-testid=agent-row] > div > :nth-child(${n})`).concat(`${REACT} li[data-line="2"]  > span:nth-child(3)`), 1.75, REACT); await C("ring", `${REACT} [data-party]:nth-child(2)`); await part(i, 0.55); await C("ring", `${REACT} li[data-line="1"] > span:nth-child(2)`); },
  async () => { await go("/control-tower", "[data-testid=team]", async () => { await C("solo", "[data-testid=team]"); await C("look", { q: "[data-testid=team]", max: 1.1, ms: 0 }); }); },
  async (i) => { await go(CASE, EX, async () => { await C("week", 39); await page.waitForTimeout(80); await C("group", { row: ROW, keep: [1, 2, 3, 4] }); await C("look", { q: ROW, max: 1.05, ms: 0 }); }); await talk(i, [1, 2, 3, 4], 0.3); },
  (i) => talk(i, [12, 13, 14]), (i) => talk(i, [15, 16, 18]),
  async (i) => { await go("/control-tower?step=result", "[data-testid=compare-steps]", async () => { await page.locator("[data-testid=compare-steps]").evaluate((e) => e.click()); await page.waitForTimeout(350); await C("look", { q: "[role=table] > [role=row]", max: 1.1, ms: 0 }); await row("Traditional planning"); }); await part(i, 0.45); await row("Planning agents"); },
  async (i) => { await row("+ Overtime"); await part(i, 0.38); await row("+ Negotiation with customers"); },
  async (i) => { await go("/control-tower", "[data-testid=team]", async () => { await C("solo", "[data-testid=team]"); await C("look", { q: "[data-testid=team]", max: 1.1, ms: 0 }); }); await C("click", { q: "[data-testid=team] [data-agent=orchestrator]", ms: 400 }); await page.locator(CARD).waitFor(); await page.waitForTimeout(350); await C("card", "[data-setting]:nth-child(3)"); await C("click", { q: "[data-mind=judgement]", ms: 450 }); await part(i, 0.55); await C("card", `${CARD} h3`); await mark(`${CARD} ol li`, "keeps the best", "best"); await C("ring", "[data-c=best]"); },
];
for (const [i, l] of L.entries()) {
  const next = i && L[i - 1].step !== l.step; await at(l.start - (next ? 0.3 : 0.1));
  await C("words", voice.head, l.title, l.text); await SCREEN[i](i); const late = Date.now() / 1000 - t0 - l.end; if (late > 0.25) console.log(`line ${i + 1}: the screen is ${late.toFixed(1)} s late`); await at(l.end);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => Math.max(0, x.t - t0));
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, "use-case-1-short.mp4")], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
