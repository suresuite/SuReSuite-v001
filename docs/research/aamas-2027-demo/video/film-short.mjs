// Films the short clip with a voice: film-short.mjs <work-dir> <logo.png>   (work-dir holds voice.wav and voice.json from voice.py)
// The look follows the authors' own slides: white, Calibri, a pink band, a red sentence as title, grey and black boxes.
// The agent interactions are the real Control Tower page (week 39 of the study's run). Only names are changed on
// screen, by NAMES below, and messages that the story does not need are left out. No number is changed.
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2], voice = JSON.parse(readFileSync(join(out, "voice.json"), "utf8"));
const BASE = process.env.DEMO_URL ?? "http://127.0.0.1:5199", W = 1280, H = 720, DSF = 1.5;
const NAMES = [["Orrin Semiconductor", "Supplier Y"], ["Kestrel", "Supplier X"], ["Orrin", "Supplier Y"], ["Microcontroller", "Material X"], ["Assembly customer", "Customer A"], ["Service customer", "Customer B"]];
const LANES = ["Supplier Y", "Planning lead", "Procurement", "Financial control", "Production", "Fulfillment", "Customer A", "Customer B"];
const WEEK = 39, KEEP = [1, 2, 3, 4, 12, 13, 14, 15, 16, 18]; // the page's own message numbers
// The fill rates of the paper.
const tex = readFileSync(new URL("../numbers.tex", import.meta.url), "utf8");
const num = (k) => { const m = tex.match(new RegExp(`\\\\${k}}\\{([^}]+)\\}`)); if (!m) throw new Error(`numbers.tex has no ${k}`); return Number(m[1]); };
const FILL = [["Traditional planning", num("FillStatic")], ["Agents replan every week", num("FillVone")], ["+ overtime", num("FillOvertime")], ["+ negotiation with customers", num("FillCustomers")]];
const logo = `data:image/png;base64,${readFileSync(process.argv[3]).toString("base64")}`;

const SETUP = ({ logo }) => {
  const css = document.createElement("style");
  css.textContent = `
  @keyframes sIn{from{opacity:0}to{opacity:1}}
  html{scrollbar-width:none} ::-webkit-scrollbar{display:none} header,[class*="sticky top-0"]{visibility:hidden}
  .s,.s *{box-sizing:border-box;font-family:Calibri,Carlito,sans-serif}
  #sHead{position:fixed;inset:0 0 auto 0;height:112px;background:#ffebf0;z-index:100010;padding:20px 64px}
  #sHead p{margin:0;font-size:20px;color:#000} #sHead h1{margin:2px 0 0;font-size:34px;line-height:1.15;font-weight:700;color:#e30615}
  #sHead img{position:absolute;right:64px;top:36px;height:40px}
  #sFoot{position:fixed;inset:618px 0 0 0;background:#fff;z-index:100001} #sStage{position:fixed;inset:112px 0 0 0;background:#fff;z-index:100000} #sStage>svg{position:absolute;inset:0;width:1280px;height:608px}
  #sSub{position:fixed;left:90px;right:90px;bottom:26px;z-index:100020;text-align:center;font-size:32px;line-height:1.2;font-weight:400;color:#1a1a1a}
  .sIn{animation:sIn .45s both}
  #sRow{position:fixed;left:64px;right:64px;top:136px;z-index:100005}
  #sRow li{height:74px!important} #sRow li>span:nth-of-type(2){font-size:25px!important;font-family:Calibri,Carlito,sans-serif!important;font-weight:700!important;background:#fff!important}
  #sRow li>span:nth-of-type(2)>span{width:30px!important;height:30px!important;background:#e30615!important} #sRow li>span:nth-of-type(2)>span>span{font-size:19px!important;color:#fff!important}
  #sRow li>span[aria-hidden]:nth-of-type(n+3){margin-top:15px}
  #sRow [data-agent],#sRow [data-party]{font-family:Calibri,Carlito,sans-serif!important;border-radius:0!important;min-height:104px;transition:opacity .4s;opacity:1} #sRow [data-agent] *,#sRow [data-party] *{font-family:inherit!important}
  #sRow [data-agent]{background:#000!important} #sRow [data-party]{background:#f2f2f2!important;border-color:#bfbfbf!important}
  #sRow [data-agent]>span:nth-child(2)>span:first-child,#sRow [data-party]>span:nth-child(2)>span:first-child{font-size:17.5px!important;font-weight:700;white-space:nowrap} #sRow [data-party]>span:nth-child(2)>span:nth-child(2){font-size:16px!important}`;
  document.head.append(css);
  const add = (id, h = "") => { const e = document.createElement("div"); e.id = id; e.className = "s"; e.innerHTML = h; document.body.append(e); return e; };
  add("sHead", `<p></p><h1></h1><img src="${logo}">`); add("sStage"); add("sFoot"); add("sSub");
  window.S = {
    head: (a, b) => { const h = document.getElementById("sHead"); h.children[0].textContent = a; h.children[1].textContent = b; },
    sub: (t) => { document.getElementById("sSub").textContent = t; },
    stage: (h) => { const s = document.getElementById("sStage"); s.style.display = h === null ? "none" : ""; s.innerHTML = h ?? ""; },
    show: (q) => document.querySelectorAll(q).forEach((e) => { e.style.display = ""; e.classList.add("sIn"); }),
    hide: (q) => document.querySelectorAll(q).forEach((e) => { e.style.display = "none"; }),
    /** The page itself, at 90%, with the story's names; the week moves on. */
    page: ({ week, names }) => {
      document.querySelector(`[data-week-bar="${week}"]`).click();
      return new Promise((ok) => requestAnimationFrame(() => {
        const root = document.getElementById("root"), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const t = w.currentNode, x = names.reduce((v, [a, b]) => v.replaceAll(a, b), t.nodeValue); if (x !== t.nodeValue) t.nodeValue = x; }
        for (let e = document.querySelector("[data-screen=case]").parentElement; e; e = e.parentElement) e.style.setProperty("background", "#fff", "important"); root.style.transform = "none"; const b = document.querySelector("[data-testid=every-message]").getBoundingClientRect(), k = 0.97 * 1152 / b.width;
        document.documentElement.style.background = document.body.style.background = "#fff"; root.style.transformOrigin = "0 0";
        root.style.transform = `translate(${640 - (b.x + b.width / 2) * k}px, ${132 - (b.y) * k}px) scale(${k})`; ok();
      }));
    },
    /** The page's own picture of the week, with only the parties and messages of the story, drawn larger. */
    row: ({ sel, names, lanes, keep }) => {
      const rename = (t) => names.reduce((x, [a, b]) => x.replaceAll(a, b), t);
      const row = document.querySelector(sel).cloneNode(true), box = document.createElement("div"); box.id = "sRow"; box.append(row);
      const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.nodeValue = rename(w.currentNode.nodeValue);
      const grid = row.children[0], boxes = [...grid.children], label = (e) => e.children[1].children[0].textContent.trim();
      const old = boxes.map(label), n = lanes.length;
      for (const l of lanes) if (!old.includes(l)) throw new Error(`week has no party ${l}: ${old.join(", ")}`);
      grid.style.setProperty("--n", n); grid.replaceChildren(...lanes.map((l) => { const e = boxes[old.indexOf(l)]; e.dataset.lane = l; return e; }));
      const ol = row.querySelector("ol"), life = ol.children[0]; life.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`; [...life.children].slice(n).forEach((e) => e.remove());
      row.querySelectorAll("ol")[1]?.remove();
      ol.style.minHeight = "310px";
      ol.querySelectorAll("li[data-line]").forEach((li) => {
        const k = keep.indexOf(Number(li.dataset.line)); if (k < 0) { li.remove(); return; }
        const [, from, to] = li.children[0].textContent.match(/^\d+\. (.+) to (.+): $/), a = lanes.indexOf(from), b = lanes.indexOf(to);
        if (a < 0 || b < 0 || a === b) throw new Error(`message ${li.dataset.line} is ${from} to ${to}`);
        const lo = Math.min(a, b), hi = Math.max(a, b), [, text, line, head] = li.children;
        li.dataset.line = k + 1; li.dataset.parties = `${from}|${to}`; text.children[0].children[0].textContent = k + 1; li.style.display = "none";
        text.style.left = `${((lo + hi + 1) / 2 / n) * 100}%`; line.style.left = `${((lo + 0.5) / n) * 100}%`; line.style.width = `${((hi - lo) / n) * 100}%`;
        head.style.left = b > a ? `calc(${((hi + 0.5) / n) * 100}% - 9px)` : `${((lo + 0.5) / n) * 100}%`;
        // a short arrow cannot hold a long text in its middle: keep the text inside the picture
        text.dataset.mid = "1";
      });
      document.body.append(box);
      return [...ol.querySelectorAll("li")].map((l) => l.textContent);
    },
    /** Show messages a to b; the parties that talk stay clear, the others fade. */
    talk: (a, b) => { const on = new Set(); document.querySelectorAll("#sRow li[data-line]").forEach((l) => { const k = Number(l.dataset.line); if (k >= a && k <= b) l.dataset.parties.split("|").forEach((p) => on.add(p)); else l.style.display = "none"; }); document.querySelectorAll("#sRow [data-lane]").forEach((e) => { e.style.opacity = on.has(e.dataset.lane) ? 1 : 0.18; }); },
    say: (k) => { const l = document.querySelector(`#sRow li[data-line="${k}"]`); l.style.display = ""; l.classList.add("sIn"); const t = l.children[1], r = t.getBoundingClientRect(); if (r.right > 1216) t.style.marginLeft = `${1216 - r.right}px`; if (r.left < 64) t.style.marginLeft = `${64 - r.left}px`; },
    noRow: () => document.getElementById("sRow")?.remove(),
    bar: (i, w) => { document.querySelectorAll(`.b${i}`).forEach((e) => { e.style.display = ""; e.classList.add("sIn"); }); const r = document.querySelector(`rect.b${i}`); r.animate([{ width: "0px" }, { width: `${w}px` }], { duration: 800, easing: "ease-out", fill: "both" }); },
  };
};

// ── the drawn pictures, in the symbols of the authors' network slides ───────
const T = (x, y, t, o = "") => `<text x="${x}" y="${y}" text-anchor="middle" font-size="24" ${o}>${t}</text>`;
const ARROW = `<defs>${[["k", "#000"], ["r", "#c00000"], ["g", "#8c8c8c"]].map(([i, c]) => `<marker id="${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join("")}</defs>`;
const hid = 'style="display:none"';
const context = `<svg viewBox="0 0 1280 608">${ARROW}<g transform="translate(70 -28) scale(1.08)">
  <g class="plain"><path d="M352 150L596 214" stroke="#000" stroke-width="3" marker-end="url(#k)"/></g>
  <path class="alt" ${hid} d="M352 372L596 262" stroke="#000" stroke-width="3" marker-end="url(#k)"/>
  <path d="M702 238H918" stroke="#000" stroke-width="3" marker-end="url(#k)"/>
  <circle cx="310" cy="138" r="42" fill="#66bb44" stroke="#000" stroke-width="2.5"/>${T(310, 76, "Supplier X", 'font-weight="700"')}${T(170, 146, "main supplier", 'fill="#595959"')}
  
  <rect x="604" y="190" width="96" height="96" fill="#d9d9d9" stroke="#000" stroke-width="2.5"/>${T(652, 322, "Manufacturer", 'font-weight="700"')}
  <circle cx="964" cy="238" r="42" fill="#f58220" stroke="#000" stroke-width="2.5"/>${T(964, 322, "Customers", 'font-weight="700"')}
  <g class="cut" ${hid}><path d="M352 150L596 214" stroke="#c00000" stroke-width="3" stroke-dasharray="9 8"/>
    <path d="M284 112L336 164M336 112L284 164" stroke="#c00000" stroke-width="9"/><rect x="56" y="164" width="218" height="38" fill="#c00000"/>${T(165, 191, "disrupted, 16 weeks", 'fill="#fff" font-weight="700" font-size="23"')}</g>
  <g><rect x="446" y="150" width="40" height="40" fill="#ffee00" stroke="#000" stroke-width="2"/>${T(466, 136, "Material X", 'font-weight="700"')}</g>
  <g class="alt" ${hid}><circle cx="310" cy="384" r="42" fill="#66bb44" stroke="#000" stroke-width="2.5"/>${T(310, 456, "Supplier Y", 'font-weight="700"')}${T(150, 392, "alternative supplier", 'fill="#595959"')}</g>
  <g class="buy" ${hid}><path d="M354 392H590" stroke="#8c8c8c" stroke-width="3" marker-end="url(#g)"/>${[0, 1, 2].map((i) => `<rect x="${600 + i * 44}" y="376" width="34" height="34" fill="#f2f2f2" stroke="#8c8c8c" stroke-width="2"/>`).join("")}${T(806, 401, "other buyers", 'fill="#595959"')}</g></g></svg>`;
const AGENTS = [["Risk sensor", "Monitors disruption signals"], ["Network analyst", "Knows the network"], ["Planning lead", "Coordinates the plan"], ["Procurement", "Plans the materials"], ["Production", "Runs the factory"], ["Financial control", "Approves the spend"], ["Fulfillment", "Manages customer orders"]];
const agents = `<div style="position:absolute;left:64px;right:64px;top:56px;display:grid;grid-template-columns:repeat(7,1fr);gap:14px">${AGENTS.map(([a, b], i) => `<div class="ag a${i}" style="position:relative;display:none"><span style="position:absolute;left:-10px;top:-12px;width:28px;height:28px;border-radius:50%;background:#e30615;color:#fff;font-weight:700;font-size:18px;line-height:28px;text-align:center">${i + 1}</span><div style="background:#000;color:#fff;font-weight:700;font-size:20px;height:66px;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.1;padding:0 12px">${a}</div><div style="background:#f2f2f2;font-size:20px;height:116px;padding:16px 12px;line-height:1.2">${b}</div></div>`).join("")}</div>
  <svg class="bus" ${hid} viewBox="0 0 1280 608">${ARROW}${AGENTS.map((_, i) => `<path d="M${136 + i * 168} 292V242" stroke="#000" stroke-width="2.5" marker-end="url(#k)"/>`).join("")}<path d="M136 292H1144" stroke="#000" stroke-width="2.5"/>
  ${[["asks", 370], ["offers", 640], ["accepts", 910]].map(([t, x]) => `<rect x="${x - 90}" y="336" width="180" height="56" fill="#ffebf0"/>${T(x, 372, t, 'font-weight="700" font-style="italic" fill="#0e08a0" font-size="26"')}`).join("")}${[[470, 540], [740, 810]].map(([a, b]) => `<path d="M${a} 364H${b}" stroke="#000" stroke-width="3" marker-end="url(#k)"/>`).join("")}${T(640, 324, "messages", 'font-size="22"')}</svg>`;
const X0 = 430, SCALE = 6.4;
const result = `<svg viewBox="0 0 1280 608">${FILL.map(([t, v], i) => { const y = 48 + i * 88, c = i === 0 ? "#a6a6a6" : i === 3 ? "#0e08a0" : "#000"; return `<text class="b${i}" ${hid} x="${X0 - 20}" y="${y + 38}" text-anchor="end" font-size="26" font-weight="${i === 3 ? 700 : 400}">${t}</text><rect class="b${i}" ${hid} x="${X0}" y="${y}" width="${v * SCALE}" height="58" fill="${c}"/><text class="b${i}" ${hid} x="${X0 + v * SCALE + 16}" y="${y + 40}" font-size="34" font-weight="700" fill="${c === "#a6a6a6" ? "#595959" : c}">${v.toFixed(1)}%</text>`; }).join("")}
  <text x="${X0}" y="420" font-size="19" fill="#595959">Fill rate. Average of ${num("Reps")} simulation runs, fictional manufacturer.</text></svg>`;
const B = (x, y, w, h, f, t, o = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>${t.map((l, i) => T(x + w / 2, y + h / 2 + 9 + (i - (t.length - 1) / 2) * 32, l, o)).join("")}`;
const chevron = (x, y) => [0, 11, 22].map((d) => `<path d="M${x + d} ${y - 34}l30 34l-30 34" fill="none" stroke="#000" stroke-width="5"/>`).join("");
const ai = `<svg viewBox="0 0 1280 608">${ARROW}
  ${B(90, 66, 290, 96, "#d9d9d9", ["Rule-based plan"], 'font-weight="700" font-size="26"')}
  <g class="llm" ${hid}>${B(90, 246, 290, 96, "#0e08a0", ["LLM proposal"], 'font-weight="700" font-size="26" fill="#fff"')}</g>
  <g class="chk" ${hid}>${chevron(422, 204)}${B(520, 120, 290, 168, "#000", ["Simulation", "check"], 'font-weight="700" font-size="28" fill="#fff"')}${T(665, 326, "tests both plans", 'font-style="italic"')}</g>
  <g class="ok" ${hid}><path d="M822 168L906 118" stroke="#000" stroke-width="3" marker-end="url(#k)"/><path d="M822 240L906 290" stroke="#000" stroke-width="3" marker-end="url(#k)"/>${B(918, 60, 300, 112, "#ffebf0", ["better:", "accepted"], 'font-weight="700" font-size="26" fill="#0e08a0"')}${B(918, 236, 300, 112, "#f2f2f2", ["not better:", "keep the rule-based plan"], 'font-size="24"')}</g></svg>`;

// ── film ────────────────────────────────────────────────────────────────────
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF }), page = await ctx.newPage();
await page.goto(`${BASE}/control-tower?case=prepare-react`, { waitUntil: "load" }); await page.locator("#case-title").waitFor(); await page.evaluate(() => document.fonts.ready);
await page.locator(`[data-week-bar="${WEEK}"]`).evaluate((e) => e.click()); await page.waitForTimeout(400);
await page.evaluate(SETUP, { logo });
const S = (f, ...a) => page.evaluate(([n, x]) => { const r = window.S[n](...x); return r === undefined ? null : r; }, [f, a]);
const L = voice.lines; if (L.length !== 13) throw new Error(`the script has ${L.length} lines, the pictures need 13`);
await S("head", L[0].name, L[0].title); await S("stage", context); await page.waitForTimeout(500);
const dir = join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const frames = [], cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); const f = `${String(frames.length).padStart(5, "0")}.jpg`; writeFileSync(join(dir, f), Buffer.from(data, "base64")); frames.push({ f, t: metadata.timestamp }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
const t0 = Date.now() / 1000, at = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t0 + t) * 1000 - Date.now())));
const show = (q) => S("show", q);
/** The picture of line i, `n` things spread over the time the line is spoken. */
const spread = async (i, n, f) => { const { start, end } = L[i]; for (let k = 0; k < n; k++) { await at(start + ((end - start) * k) / n); await f(k); } };
const talk = async (i, a, b) => { await S("talk", a, b); await spread(i, b - a + 1, (k) => S("say", a + k)); };
const PICTURE = [
  async () => {},
  async (i) => { await at(L[i].start + 1.6); await S("hide", ".plain"); await show(".cut"); },
  async (i) => { await show(".alt"); await at(L[i].start + 2.6); await show(".buy"); },
  async (i) => { await S("stage", null); for (let w = 30; w <= WEEK - 1; w++) { await at(L[i].start - 0.2 + (w - 30) * 0.38); await S("page", { week: w, names: NAMES }); } },
  async (i) => { await S("page", { week: WEEK, names: NAMES }); await S("stage", agents); for (let k = 0; k < 7; k++) { await show(`.a${k}`); await at(L[i].start + 0.2 * (k + 1)); } await at(L[i].start + 1.9); await show(".bus"); },
  async (i) => { await S("stage", null); await S("row", { sel: "[data-testid=every-message] [data-testid=agent-row]", names: NAMES, lanes: LANES, keep: KEEP }); await S("stage", ""); await talk(i, 1, 4); },
  (i) => talk(i, 5, 7), (i) => talk(i, 8, 10),
  async (i) => { await S("noRow"); await S("stage", result); await at(L[i].start + 1); await S("bar", 0, FILL[0][1] * SCALE); },
  async (i) => { await at(L[i].start + 1); await S("bar", 1, FILL[1][1] * SCALE); },
  async (i) => { await S("bar", 2, FILL[2][1] * SCALE); await at(L[i].start + 1.3); await S("bar", 3, FILL[3][1] * SCALE); },
  async (i) => { await S("stage", ai); await at(L[i].start + 1.2); await show(".llm"); },
  async (i) => { await show(".chk"); await at(L[i].start + 1.3); await show(".ok"); },
];
for (const [i, l] of L.entries()) {
  await at(l.start - (i && L[i - 1].step !== l.step ? 0.25 : 0.05));
  await S("head", l.name, l.title); await S("sub", l.text); await PICTURE[i](i);
  await at(l.end);
}
await at(voice.total); await cdp.send("Page.stopScreencast"); await browser.close();
const rel = frames.map((x) => Math.max(0, x.t - t0));
writeFileSync(join(out, "frames.txt"), frames.map((x, i) => `file 'frames/${x.f}'\nduration ${Math.max(0.001, (rel[i + 1] ?? voice.total) - rel[i]).toFixed(4)}`).join("\n") + `\nfile 'frames/${frames.at(-1).f}'\n`);
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(out, "frames.txt"), "-i", join(out, "voice.wav"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(voice.total), "-movflags", "+faststart", join(out, "use-case-1-short.mp4")], { stdio: "inherit" });
console.log(`${frames.length} frames, ${voice.total} s, ffmpeg ${r.status}`); process.exit(r.status);
