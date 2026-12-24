// Films the short clip with a voice: film-short.mjs <work-dir> platform|intro|uc1|uc2|uc3   (work-dir holds voice.wav and voice.json from voice.py)
// It films the real Control Tower as a user does: one page, a camera that scrolls, a pointer that clicks. All names
// and numbers are those of the demo project. On top of the page this file only leaves out messages the story does not need
// (the others keep the number the page gives them), fades the parties that do not talk, and draws a red frame.
// Use case 3 runs the simulation live. The film leaves out the waiting time, and says so on the screen.
// The clip "platform" is the only one without the Control Tower: it moves through Fig. 1 of the paper (<work-dir>/architecture.png).
// PYODIDE_DIR (optional): a folder with the Pyodide release, for a machine that cannot reach the CDN.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], CLIP = process.argv[3] ?? "uc1", voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8")), L = voice.lines;
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5;
const STEPS = [...new Set(L.map((l) => l.name))];

const SETUP = ({ steps }) => {
  const TOP = 104, BOTTOM = 92, BAND = 236, DOWN = 140, css = document.createElement("style");
  css.textContent = `
  html{scrollbar-width:none;overflow:hidden!important} ::-webkit-scrollbar{display:none} html,body{background:#ebebeb!important}
  #root{transform-origin:0 0} .cGone{display:none!important} .cWait{opacity:0!important;animation:none!important} .cNow{opacity:1!important;animation:none!important;transition:opacity .35s}
  #root [data-agent],#root [data-party]{transition:opacity .35s} .cDim{opacity:.22!important}
  #cHead,#cSub{font-family:Calibri,Carlito,sans-serif}
  #cHead{position:fixed;inset:0 0 auto 0;height:${TOP}px;background:#ffebf0;z-index:100010;padding:17px 104px}
  /* the sizes of the slides: 1 pt = 1.333 px. Section 16 pt, title 24 pt bold, text 20 pt, first page 24 and 32 pt */
  #cHead p{margin:0;font-size:21.3px;line-height:1.25;color:#000} #cHead h1{letter-spacing:0;margin:5px 0 0;font-size:32px;line-height:1.1;font-weight:700;color:#e30615}
  #cHead ol{position:absolute;right:104px;top:17px;margin:0;padding:0;list-style:none;display:flex;gap:20px;line-height:1.25;font-size:18.7px;color:#8c7a7e} #cHead li.on{color:#c00000;font-weight:700;border-bottom:3px solid #c00000}
  [data-state].fixed.inset-0:not([data-testid]){background:rgba(235,235,235,.8)!important}
  #cSub{position:fixed;inset:auto 0 0 0;height:${BOTTOM + 24}px;z-index:100010;display:flex;align-items:flex-end;justify-content:center;padding:0 60px 24px;text-align:center;font-size:26.7px;line-height:1.2;color:#000;background:linear-gradient(rgba(235,235,235,0),#ebebeb 26px)}
  #cNote{position:fixed;left:56px;bottom:112px;z-index:100011;padding:4px 12px;background:#fff;border:1px solid #c00000;color:#c00000;font:700 21.3px Calibri,Carlito,sans-serif;opacity:0;transition:opacity .25s} .cHide{visibility:hidden}
  #cTitle{position:fixed;inset:0 0 auto 0;height:${BAND}px;background:#ffebf0;z-index:100012;box-sizing:border-box;padding:0 104px;display:flex;flex-direction:column;justify-content:center;overflow:hidden;font-family:Calibri,Carlito,sans-serif;font-weight:700;color:#c00000;line-height:1.25} #cTitle p,#cTitle h2{margin:0;font:inherit;color:inherit;letter-spacing:0;font-size:32px} #cTitle h2{font-size:42.7px}
  #cVeil{position:fixed;inset:0;background:#ebebeb;z-index:100005;opacity:0;pointer-events:none}
  #cRing{position:fixed;z-index:100004;border:4px solid #c00000;opacity:0;pointer-events:none;transition:opacity .25s}
  #cCur{position:fixed;left:0;top:0;z-index:100006;width:30px;height:30px;opacity:0;transition:opacity .25s;pointer-events:none}
  #cRip{position:fixed;z-index:100006;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:3px solid #c00000;opacity:0;pointer-events:none}
  [data-testid=agent-card]{zoom:1.45;top:${TOP / 1.45}px!important;bottom:0!important;height:auto!important;padding-bottom:${BOTTOM}px!important;padding-top:18px!important}
  [data-testid=agent-card] input:focus-visible{outline:none!important;box-shadow:none!important}`;
  document.head.append(css);
  const add = (id, h = "") => { const e = document.createElement("div"); e.id = id; e.innerHTML = h; document.body.append(e); return e; };
  const head = add("cHead", `<p></p><h1></h1><ol>${steps.map((x) => `<li>${x}</li>`).join("")}</ol>`), sub = add("cSub"), veil = add("cVeil"), ring = add("cRing"), note = add("cNote"), rip = add("cRip"), title = add("cTitle", "<p></p><h2></h2>");
  const cur = add("cCur", '<svg viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9 3.7 7-2.9 1.5-3.6-7L4 21z" fill="#000" stroke="#fff" stroke-width="1.6"/></svg>');
  const root = document.getElementById("root"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const all = (q) => [q].flat().flatMap((s) => { const f = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length); if (!f.length) throw new Error(`not on the page: ${s}`); return f; });
  const box = (q) => { const b = all(q).map((e) => e.getBoundingClientRect()), x = Math.min(...b.map((r) => r.left)), y = Math.min(...b.map((r) => r.top)); return { x, y, w: Math.max(...b.map((r) => r.right)) - x, h: Math.max(...b.map((r) => r.bottom)) - y }; };
  let cam = { x: 0, y: 0, k: 1 }, cx = 900, cy = 560;
  const put = (c) => { cam = c; root.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.k})`; };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const run = (ms, f) => new Promise((r) => { const t0 = performance.now(), k = (n) => { const t = ms ? Math.min(1, (n - t0) / ms) : 1; f(ease(Math.max(0, t))); t < 1 ? requestAnimationFrame(k) : r(); }; requestAnimationFrame(k); });
  window.C = {
    words: (a, b, c, step) => { head.querySelectorAll("li").forEach((e) => { e.className = e.textContent === step ? "on" : ""; }); const [n, ...m] = a.split(": "), s = document.createElement("b"); s.textContent = n; head.children[0].replaceChildren(s, `: ${m.join(": ")}`); head.children[1].textContent = b; sub.textContent = c; },
    /** Move the camera: these elements fill the space between header and subtitle, at most `max` times their size. `top`: start at their upper edge. */
    look: async ({ q, max = 1, ms = 800, top, alone }) => {
      ring.style.opacity = 0; const r = box(q), a = cam, b = { x: (r.x - a.x) / a.k, y: (r.y - a.y) / a.k, w: r.w / a.k, h: r.h / a.k }, free = innerHeight - TOP - BOTTOM - 22;
      const k = Math.min(max, (innerWidth - 72) / b.w, top ? 99 : (free - 28) / b.h), y = top ? TOP + 18 - b.y * k : TOP + free / 2 - (b.y + b.h / 2) * k;
      const z = { k, x: innerWidth / 2 - (b.x + b.w / 2) * k, y };
      // never look past the edge of the page's content (82 to 1198 px wide)
      if (!alone && 1116 * k > innerWidth - 72) z.x = Math.min(36 - 82 * k, Math.max(innerWidth - 36 - 1198 * k, z.x));
      await run(ms, (t) => put({ k: a.k + (z.k - a.k) * t, x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t }));
    },
    /** The short break before a part: its title on the band of the first slide, the real page below, the other use cases faded. */
    title: ({ text, focus }) => { const [a, ...b] = text.split(": "); title.children[0].textContent = a; title.children[1].textContent = b.join(": "); sub.style.visibility = "hidden"; put({ ...cam, y: cam.y + DOWN }); if (focus) document.querySelectorAll("[data-case-card]").forEach((e) => { e.style.transition = "opacity .5s"; e.classList.toggle("cDim", e.dataset.caseCard !== focus); }); },
    begin: async () => { const y = cam.y; document.querySelectorAll("[data-case-card]").forEach((e) => e.classList.remove("cDim")); await run(550, (t) => { title.style.height = `${BAND + (TOP - BAND) * t}px`; title.style.opacity = t < 0.6 ? 1 : (1 - t) / 0.4; put({ ...cam, y: y - DOWN * t }); }); title.style.display = "none"; sub.style.visibility = ""; },
    ring: (q) => { if (!q) { ring.style.opacity = 0; return; } const b = box(q), p = 6; Object.assign(ring.style, { left: `${b.x - p}px`, top: `${b.y - p}px`, width: `${b.w + 2 * p}px`, height: `${b.h + 2 * p}px`, opacity: 1 }); },
    click: async ({ q, ms = 600 }) => { const b = box(q), x = b.x + b.w / 2, y = b.y + b.h / 2, a = cx, c = cy; cur.style.opacity = 1; await run(ms, (t) => { cx = a + (x - a) * t; cy = c + (y - c) * t; cur.style.transform = `translate(${cx - 5}px,${cy - 3}px)`; }); rip.style.left = `${x}px`; rip.style.top = `${y}px`; rip.animate([{ opacity: 1, transform: "scale(.6)" }, { opacity: 0, transform: "scale(3)" }], 450); await wait(120); all(q)[0].click(); setTimeout(() => { cur.style.opacity = 0; }, 500); },
    /** In the picture of the architecture: these parts stay clear, the others fade. Nothing given: all are clear. */
    focus: (q) => { document.querySelectorAll("#aFade").forEach((e) => { e.style.opacity = 0; setTimeout(() => e.remove(), 350); }); if (!q) return;
      const cut = all(q).map((e) => `<rect x="${e.offsetLeft - 4}" y="${e.offsetTop - 4}" width="${e.offsetWidth + 8}" height="${e.offsetHeight + 8}" fill="#000"/>`).join(""), f = document.createElement("div"); f.id = "aFade"; f.style.cssText = "position:absolute;inset:0;opacity:0;transition:opacity .35s";
      f.innerHTML = `<svg width="100%" height="100%"><mask id="m${performance.now() | 0}"><rect width="100%" height="100%" fill="#fff"/>${cut}</mask><rect width="100%" height="100%" fill="#fff" opacity=".8"/></svg>`; f.querySelector("svg > rect").setAttribute("mask", `url(#${f.querySelector("mask").id})`); document.getElementById("arch").append(f); requestAnimationFrame(() => { f.style.opacity = 1; }); },
    note: (t) => { if (t) note.textContent = t; note.style.opacity = t ? 1 : 0; },
    hideNumber: (on) => document.querySelector("[data-testid=case-number]").classList.toggle("cHide", on),
    veil: async (on) => { veil.style.opacity = on ? 0 : 0.01; if (on) ring.style.opacity = 0; else await wait(60); },
    go: (u) => { put({ x: 0, y: 0, k: 1 }); history.pushState({}, "", u); window.dispatchEvent(new PopStateEvent("popstate", { state: {} })); },
    week: (w) => document.querySelector(`[data-week-bar="${w}"]`).click(),
    /** Hide the messages of a picture, to show them in the order they were sent. */
    hide: (row) => document.querySelectorAll(`${row} li[data-line]`).forEach((l) => l.classList.add("cWait")),
    log: (text) => { const o = document.querySelector("[data-testid=log]"), l = [...o.children].find((e) => e.textContent.includes(text)); if (!l) throw new Error(`the log has no "${text}"`); const a = o.scrollTop, b = a + (l.getBoundingClientRect().top - o.getBoundingClientRect().top) / cam.k; return run(1300, (t) => o.scrollTo({ top: a + (b - a) * t, behavior: "instant" })); },
    /** Of this week's messages, keep some for the story, still hidden; the parties that do not talk fade. */
    group: ({ row, keep }) => { const talk = new Set(); document.querySelectorAll(`${row} li[data-line]`).forEach((l) => { const on = keep.includes(Number(l.dataset.line)); l.classList.toggle("cGone", !on); l.classList.toggle("cWait", on); if (on) l.children[0].textContent.match(/^\d+\. (.+) to (.+): $/).slice(1).forEach((p) => talk.add(p)); });
      document.querySelectorAll(`${row} [data-agent],${row} [data-party]`).forEach((e) => { const on = [...talk].some((t) => e.textContent.startsWith(t)); e.classList.toggle("cDim", !on); e.toggleAttribute("data-talk", on); }); if (document.querySelectorAll(`${row} [data-talk]`).length !== talk.size) throw new Error(`parties: ${[...talk]}`); },
    say: ({ row, n }) => { const l = document.querySelector(`${row} li[data-line="${n}"]`); l.classList.remove("cWait"); l.classList.add("cNow"); },
    card: (q) => { document.activeElement?.blur?.(); const c = document.querySelector("[data-testid=agent-card]"), e = all(q)[0], a = c.scrollTop, b = a + (e.getBoundingClientRect().top - c.getBoundingClientRect().top) / 1.45 - 24; return run(600, (t) => c.scrollTo({ top: a + (b - a) * t, behavior: "instant" })); },
    mark: ([q, text, name]) => { const e = [...document.querySelectorAll(q)].filter((x) => x.textContent.includes(text)).at(-1); if (!e) throw new Error(`no ${text}`); e.setAttribute("data-c", name); if (e.tagName === "P") e.style.width = "fit-content"; },
  };
};

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
if (process.env.PYODIDE_DIR) await ctx.route("https://cdn.jsdelivr.net/pyodide/**", (x) => { const f = join(process.env.PYODIDE_DIR, new URL(x.request().url()).pathname.split("/").pop()); if (!existsSync(f)) return x.abort(); return x.fulfill({ body: readFileSync(f), contentType: /js$/.test(f) ? "text/javascript" : /wasm$/.test(f) ? "application/wasm" : /json$/.test(f) ? "application/json" : "application/octet-stream", headers: { "access-control-allow-origin": "*" } }); });
const page = await ctx.newPage();
/** The parts of the architecture picture: left, top, width, height, in pixels of a picture that is 908 px wide. */
const PARTS = { all: [0, 0, 908, 829], user: [42, 6, 331, 82], assistant: [515, 6, 339, 82], trace: [857, 40, 46, 363], advisors: [28, 143, 841, 130], propose: [42, 182, 395, 80], check: [515, 182, 339, 80], team: [28, 305, 841, 196], agents: [42, 355, 810, 84], fipa: [462, 468, 394, 24], cycle: [28, 503, 841, 58], week: [353, 517, 190, 32], engine: [28, 565, 841, 215], chain: [42, 611, 536, 68], suppliers: [42, 611, 158, 68], customers: [420, 611, 158, 68], access: [613, 611, 241, 158] };
if (CLIP === "platform") await page.setContent(`<style>*{box-sizing:border-box} #arch{position:absolute;left:186px;top:0;width:908px;height:829px;background:#fff;box-shadow:0 0 0 22px #fff} #arch img{width:908px;height:829px;display:block} #arch i{position:absolute}</style><div id="root"><div id="arch"><img src="data:image/png;base64,${readFileSync(join(out, "architecture.png")).toString("base64")}">${Object.entries(PARTS).map(([n, [x, y, w, h]]) => `<i data-a="${n}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join("")}</div></div>`);
else { await page.goto(`${BASE}/control-tower`, { waitUntil: "load" }); await page.getByText("The agent team").waitFor(); } await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
await page.evaluate(SETUP, { steps: STEPS });
/** "veil" on: the film keeps the old picture while the page changes; off: it cuts to the new one. So the screen is never empty. */
let hold = false;
const C = async (f, ...a) => { if (f === "veil") hold = a[0]; return page.evaluate(async ([n, x]) => { await window.C[n](...x); }, [f, a]); };
const view = (v) => C("click", { q: `[data-view=${v}]`, ms: 500 });
const mark = (q, text, name) => C("mark", [q, text, name]);
/** Another page of the platform, with a direct cut. */
const go = async (u, ready, prepare) => { await C("veil", true); await C("go", u); await page.locator(ready).first().waitFor(); await prepare(); await C("veil", false); };
if (CLIP === "platform") await C("look", { q: "[data-a=all]", max: 2, ms: 0, alone: true });
else if (CLIP === "intro") await C("look", { q: "[data-section=network]", max: 0.98, ms: 0 });
else await C("look", { q: ["[data-case-card=prepare-react]", "[data-case-card=plan]"], max: 0.98, ms: 0 });
await C("words", voice.head, L[0].title, "", L[0].name); await C("title", { text: voice.head, focus: { uc1: "prepare-react", uc2: "sense", uc3: "plan" }[CLIP] }); await page.waitForTimeout(500);

const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
let t0 = Infinity, cutting = false;
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); if (cutting || hold) return; const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: Math.max(0, metadata.timestamp - t0) }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
t0 = Date.now() / 1000;
const at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
/** Do this without the camera: the clock of the film stands still. */
const cut = async (f) => { const a = Date.now() / 1000; cutting = true; await f(); t0 += Date.now() / 1000 - a; cutting = false; };
/** Wait until this share of line i is spoken. */
const part = (i, p) => at(L[i].start + (L[i].end - L[i].start) * p);
const EX = "[data-testid=every-message]", ROW = `${EX} [data-testid=agent-row]`, REACT = "[data-phase=react]", CARD = "[data-testid=agent-card]";
const input = (k) => `label:has([data-input=${k}])`;
const PREPARE = "[data-phase=prepare]", RUN = "[data-block=run]";
const talk = async (i, keep, from = 0.12, to = 0.85) => { await C("group", { row: ROW, keep }); await C("look", { q: [`${ROW} [data-talk]`, ...keep.map((n) => `${ROW} li[data-line="${n}"] > span:nth-child(3)`)], max: 1.3, ms: 700 }); for (const [k, n] of keep.entries()) { await part(i, from + ((to - from) * k) / Math.max(1, keep.length - 1)); await C("say", { row: ROW, n }); } };
const open = (id) => async (i) => { await part(i, 0.5); await C("click", { q: `[data-case-card=${id}] a[href*=case]`, ms: 800 }); await C("veil", true); };
const settings = (phase, agent, text) => async (i) => { await C("veil", true); await C("look", { q: phase, max: 1.05, ms: 0 }); await C("veil", false); await C("click", { q: `${phase} [data-agent=${agent}]`, ms: 500 }); await page.locator(CARD).waitFor(); await part(i, 0.35); await C("card", `${CARD} ol`); await C("ring", `${CARD} ol`); await part(i, 0.6); await C("ring", null); await mark(`${CARD} [data-setting]`, text, "setting"); await C("card", "[data-c=setting]"); await C("ring", "[data-c=setting]"); };
const closeCard = async () => { await C("veil", true); await page.keyboard.press("Escape"); await page.locator(CARD).waitFor({ state: "detached" }); };
const openLog = async () => { await closeCard(); await C("look", { q: RUN, max: 1.05, ms: 0, top: true }); await C("veil", false); await C("click", { q: "[data-testid=log-toggle]", ms: 450 }); await page.locator("[data-testid=log]").waitFor(); await C("look", { q: "[data-testid=log]", max: 1.08, ms: 500 }); };
const adopt = async () => { await C("look", { q: "[data-block]:has([data-testid=recommendation])", max: 1.05, ms: 900 }); await C("ring", "[data-action=adopt]"); };
const result = async (i) => { await C("veil", true); await C("look", { q: "[data-screen=case]", max: 0.98, ms: 0, top: true }); await C("veil", false); await part(i, 0.3); await C("ring", "[data-testid=case-number]"); };
const TOPVIEW = { q: "[data-screen=case]", max: 0.98, ms: 0, top: true };
const node = (id) => `[data-testid=network] [data-node="${id}"]`;
const a = (...n) => n.map((x) => `[data-a=${x}]`);
/** Move through the architecture: show these parts, fade the rest, and frame one part after the other. */
const layer = (see, clear, ...rings) => async (i) => { await C("ring", null); await C("focus", clear && a(...clear)); await C("look", { q: a(...see), max: 1.45, ms: 900, alone: true }); for (const [p, ...q] of rings) { await part(i, p); await C("ring", a(...q)); } };
const PLATFORM = [
  layer(["all"], null, [0.3, "suppliers"], [0.62, "chain"]),
  layer(["user", "assistant", "advisors"], ["user"], [0.35, "user"]),
  layer(["team", "chain"], ["team", "chain"], [0.25, "agents"], [0.45, "suppliers"], [0.6, "customers"], [0.75, "fipa"]),
  layer(["cycle", "engine"], ["cycle", "engine"], [0.3, "week"], [0.6, "engine"]),
  layer(["advisors", "team"], ["advisors"], [0.4, "propose"]),
  layer(["advisors", "team"], ["advisors", "team"], [0.2, "check"]),
  layer(["user", "assistant", "trace", "team"], ["user", "assistant", "trace"], [0.35, "assistant"]),
  layer(["engine"], ["access"], [0.35, "access"]),
];
const INTRO = [
  async (i) => { await part(i, 0.6); await C("ring", "[data-testid=network] [data-node=PLANT]"); },
  async (i) => { await C("ring", "[data-col=supplier]"); await part(i, 0.42); await C("ring", "[data-col=material] [data-node]"); },
  async (i) => { await C("ring", "[data-col=customer] [data-node]"); await part(i, 0.6); await C("ring", node("C-ASSEMBLY")); },
  async (i) => { await C("ring", ["[data-col=material] [data-node]", node("PLANT")]); },
  async () => { await C("ring", [node("S-MCU"), node("S-MCU2"), node("M-MCU")]); },
  async () => { await C("ring", null); await view("prepare-react"); },
  async () => { await view("sense"); },
  async () => { await view("plan"); },
  async (i) => { await C("look", { q: "[data-section=team]", max: 1, ms: 1000 }); await part(i, 0.4); await C("ring", "[data-testid=team]"); },
  async () => { await C("look", { q: ["[data-case-card=prepare-react]", "[data-case-card=plan]"], max: 0.98, ms: 900 }); },
];
const UC1 = [
  open("prepare-react"),
  async (i) => { await go("/control-tower?case=prepare-react", "#case-title", async () => { await C("hide", PREPARE); await C("look", { q: "[data-screen=case]", max: 0.98, ms: 0, top: true }); }); await part(i, 0.4); await C("click", { q: "[data-input=supplier]", ms: 600 }); },
  async (i) => { await C("ring", input("supplier")); await part(i, 0.6); await C("click", { q: "[data-input=weeks]", ms: 500 }); await C("ring", input("weeks")); },
  async (i) => { await C("look", { q: PREPARE, max: 1.05, ms: 1000 }); await part(i, 0.5); await C("say", { row: PREPARE, n: 1 }); },
  async (i) => { await part(i, 0.15); await C("say", { row: PREPARE, n: 2 }); await part(i, 0.65); await C("say", { row: PREPARE, n: 3 }); },
  async (i) => { await C("week", 30); await C("look", { q: EX, max: 1, ms: 900, top: true }); for (let w = 31; w <= 34; w++) { await part(i, 0.3 + (w - 31) * 0.06); await C("week", w); } await mark(`${EX} p span`, "orders more", "more"); await C("ring", "[data-c=more]"); await part(i, 0.76); await C("ring", null); await page.waitForTimeout(350); for (let w = 35; w <= 39; w++) { await C("week", w); await page.waitForTimeout(110); } },
  (i) => talk(i, [1, 2, 3, 4]), (i) => talk(i, [12, 13, 14]), (i) => talk(i, [15, 16, 18]),
  result,
  async (i) => { await C("veil", true); await C("look", { q: PREPARE, max: 1.05, ms: 0 }); await C("veil", false); await C("click", { q: `${PREPARE} [data-agent=procurement]`, ms: 500 }); await page.locator(CARD).waitFor(); await part(i, 0.42); await C("card", `${CARD} ol`); await C("ring", `${CARD} ol`); await part(i, 0.66); await C("ring", null); await C("card", "[data-setting]:nth-child(2)"); await mark(`${CARD} [data-setting]`, "Highest price", "price"); await C("ring", "[data-c=price]"); },
  openLog,
  async (i) => { await C("log", "asks Orrin for 785"); await mark("[data-testid=log] li", "asks Orrin for 785", "trace"); await C("ring", "[data-c=trace]"); },
];
const SENSE = "[data-phase=sense]", TEST = "[data-phase=test]";
const UC2 = [
  open("sense"),
  async (i) => { await go("/control-tower?case=sense", "#case-title", () => C("look", TOPVIEW)); await part(i, 0.3); await C("click", { q: "[data-input=week]", ms: 500 }); await C("ring", input("week")); },
  async () => { await C("look", { q: SENSE, max: 1.05, ms: 900 }); },
  async (i) => { const n = page.locator("[data-testid=warning-path] [data-node]"); for (let k = 0; k < 4; k++) { await n.nth(k).evaluate((e, k) => e.setAttribute("data-c", `p${k}`), k); } for (const [k, p] of [[0, 0.1], [1, 0.42], [2, 0.8]]) { await part(i, p); await C("ring", `[data-c=p${k}]`); } },
  async (i) => { await C("ring", null); await C("week", 22); await talk(i, [3, 4], 0.3, 0.6); },
  (i) => talk(i, [7, 8, 9, 10, 11], 0.05, 0.92), (i) => talk(i, [12, 13], 0.3, 0.6),
  async (i) => { await C("veil", true); await C("look", { q: ["[data-result=monitor]", "[data-result=figures]"], max: 1.05, ms: 0 }); await C("veil", false); },
  result,
  settings("[data-phase=assess]", "risk", "Act on a risk"),
];
const UC3 = [
  open("plan"),
  async (i) => { await go("/control-tower?case=plan", "#case-title", async () => { await C("hideNumber", true); await C("look", TOPVIEW); }); await part(i, 0.35); await C("ring", "#case-title"); },
  async (i) => { await C("ring", null); await C("click", { q: "[data-input=cycle]", ms: 500 }); await C("ring", input("cycle")); await part(i, 0.6); await C("click", { q: "[data-input=horizon]", ms: 450 }); await C("ring", input("horizon")); },
  async (i) => { await C("look", { q: RUN, max: 1.05, ms: 800, top: true }); await C("click", { q: "[data-testid=run-live]", ms: 500 }); await at(L[i].end); },
  async (i) => { await C("note", "Live run: the waiting time is cut"); await C("veil", true);
    await cut(async () => { await page.locator("[data-testid=live-engine][data-state=done]").waitFor({ timeout: 240000 }); await C("hideNumber", false); const t = await page.locator("[data-testid=live-result]").innerText(), n = await page.locator("[data-testid=case-number]").innerText(); console.log(t.replace(/\n+/g, " | ").slice(0, 300), "||", n.replace(/\n+/g, " ")); if (!t.includes("90.6") || !t.includes("100.0")) throw new Error("the live run gives another result than the script says"); await C("week", 34); await C("look", { q: EX, max: 1, ms: 0, top: true }); });
    await C("veil", false); await part(i, 0.35); for (let w = 35; w <= 42; w++) { await C("week", w); await page.waitForTimeout(130); } },
  async (i) => { await C("note", ""); await talk(i, [1, 2, 3, 4], 0.3, 0.9); }, (i) => talk(i, [12], 0.4),
  async (i) => { await C("look", { q: TEST, max: 1.05, ms: 900 }); await part(i, 0.7); await C("ring", `${TEST} [data-kept=true]`); },
  result,
  async () => { await C("veil", true); await C("look", { q: RUN, max: 1.05, ms: 0, top: true }); await C("veil", false); await mark("[data-testid=live-result] *", "Computed now", "equal"); await C("ring", "[data-c=equal]"); },
  adopt,
];
const SCREEN = { platform: PLATFORM, intro: INTRO, uc1: UC1, uc2: UC2, uc3: UC3 }[CLIP];
if (L.length !== SCREEN.length) throw new Error(`the script has ${L.length} lines, the screens need ${SCREEN.length}`);
await at(L[0].start - 0.7); await C("begin");
for (const [i, l] of L.entries()) {
  const next = i && L[i - 1].step !== l.step; await at(l.start - (next ? 0.3 : 0.1));
  await C("words", voice.head, l.title, l.text, l.name); await SCREEN[i](i); const late = Date.now() / 1000 - t0 - l.end; if (late > 0.25) console.log(`line ${i + 1}: the screen is ${late.toFixed(1)} s late`); await at(l.end);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => x.t);
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, CLIP === "platform" ? "platform.mp4" : CLIP === "intro" ? "introduction.mp4" : `use-case-${CLIP.at(-1)}-short.mp4`)], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
