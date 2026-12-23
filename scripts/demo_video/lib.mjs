// Helpers for recording the product demo with Playwright.
//
// A headless recording shows no mouse pointer, no captions and no callouts, so all of them are drawn
// INTO the page: a pointer that follows the mouse, a ripple on click, a caption bar, title cards, and a
// red highlight with a small definition box under it. The pointer moves along a curved path with a
// little wobble and a short overshoot, at a human speed, so it does not read as a robot. Everything here
// is presentation: it never reads or writes app data, and the demo session itself is read-only.
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

/** The Chromium Playwright cached, whichever flavour is present. */
function findChromium() {
  const root = join(process.env.HOME ?? "", ".cache", "ms-playwright");
  const guesses = [
    "chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
    "chromium-1248/chrome-linux64/chrome",
  ].map((p) => join(root, p));
  return guesses.find(existsSync); // undefined → Playwright's own lookup
}

/**
 * DEMO_SCALE (default 1) records at a higher resolution WITHOUT changing the layout: 1.3333 is 2560x1440, 2 is 4K.
 * A shot can record at its own scale (`scale: 1` in shots.mjs): Mapbox maps do not survive the zoom (their popups come
 * out small and misplaced), so map shots are recorded at 1080p and upscaled to the video's size when encoded.
 * The browser window is SCALE times bigger and the page is zoomed by SCALE, so it looks exactly like the 1920x1080 take,
 * only sharper. Chromium's video recorder ignores display density, which is why the window itself has to grow.
 * Playwright then reports every position in the big window's pixels, and the overlay (drawn inside the zoomed page) works
 * in the layout's pixels: everything that crosses between the two is divided or multiplied by SCALE below.
 */
const ENV_SCALE = Number(process.env.DEMO_SCALE ?? 1) || 1;
/** The scale of the take being recorded (a shot may ask for its own: see `scale` in shots.mjs). */
export let SCALE = ENV_SCALE;

const OVERLAY = `
(() => {
  if (window.__demoOverlay) return;
  window.__demoOverlay = true;
  // The script can run before the document has a root; build the overlay once it does.
  const boot = () => {
  const css = document.createElement('style');
  css.textContent = \`
    #__cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;
      transform:translate(-100px,-100px)}
    #__cur svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}
    #__rip{position:fixed;z-index:2147483646;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;
      border-radius:50%;border:2px solid #BF2330;opacity:0}
    #__rip.go{animation:__rip .5s ease-out}
    @keyframes __rip{0%{opacity:.9;transform:scale(.6)}100%{opacity:0;transform:scale(3.2)}}
    #__cap{position:fixed;left:50%;bottom:44px;transform:translateX(-50%) translateY(8px);z-index:2147483645;
      max-width:min(1100px,86vw);padding:14px 26px;border-radius:8px;background:rgba(24,24,27,.94);color:#fff;
      font:500 22px/1.35 Inter,system-ui,sans-serif;letter-spacing:-.01em;text-align:center;opacity:0;
      transition:opacity .35s ease,transform .35s ease;pointer-events:none}
    #__cap.on{opacity:1;transform:translateX(-50%) translateY(0)}
    #__cap small{display:block;margin-top:4px;font-weight:400;font-size:16px;opacity:.72}
    #__rings,#__lines{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483644;
      opacity:0;transition:opacity .3s ease}
    #__rings.on,#__lines.on{opacity:1}
    #__rings .r{position:absolute;box-sizing:border-box;border:3px solid #BF2330;border-radius:8px}
    #__rings.one .r{box-shadow:0 0 0 6px rgba(191,35,48,.16)}
    #__tip{position:fixed;z-index:2147483644;pointer-events:none;background:#FFF7D6;color:#18181b;
      border:0;border-radius:6px;padding:11px 15px 12px;
      font:400 16px/1.45 Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.12);
      opacity:0;transition:opacity .3s ease}
    #__tip.on{opacity:1}
    #__tip div+div{margin-top:5px}
    #__tip b{display:block;margin-bottom:7px;font-weight:700;font-size:19px;line-height:1.25}
    #__tip strong{font-weight:700}
    #__card{position:fixed;inset:0;z-index:2147483643;display:flex;flex-direction:column;opacity:0;pointer-events:none;
      transition:opacity .55s ease;overflow:hidden;font-family:Inter,system-ui,sans-serif}
    #__card.on{opacity:1}
    #__card .bar{position:relative;display:flex;align-items:center;flex:none;background:#fff}
    #__card .bar .sp{flex:1}
    #__card .bar img{width:auto;display:block}
    #__card .bar .eu{display:flex;align-items:center;gap:14px;font:600 15px/1.25 Inter,system-ui,sans-serif;color:#18181b}
    #__card .bar .flag{width:70px;height:46px;overflow:hidden;flex:none}
    #__card .bar .flag img{height:46px;width:auto;max-width:none}
    /* the cover: the red background, the logos on a white bar, the details in the lower right */
    #__card.cover{background:#BF2330;color:#fff}
    #__card.cover .bg{position:absolute;inset:0;
      background:radial-gradient(1100px 700px at 88% 8%,rgba(255,255,255,.16),transparent 60%),
                 radial-gradient(900px 600px at 0% 110%,rgba(0,0,0,.28),transparent 60%),
                 linear-gradient(135deg,#c9283a 0%,#BF2330 45%,#8a1520 100%)}
    #__card.cover .grid{position:absolute;inset:0;opacity:.10;
      background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);
      background-size:64px 64px;-webkit-mask-image:linear-gradient(90deg,transparent 35%,#000 100%);mask-image:linear-gradient(90deg,transparent 35%,#000 100%)}
    #__card.cover .bar{gap:44px;height:128px;padding:0 90px;box-shadow:0 6px 30px rgba(0,0,0,.25)}
    #__card.cover .bar .l1{height:82px}
    #__card.cover .bar .lh{height:62px}
    #__card.cover .bar .l2{height:50px}
    #__card.cover .hero{position:absolute;left:90px;right:90px;top:50%;transform:translateY(-50%);text-align:left}
    #__card.cover .t{font:700 44px/1.1 Inter,system-ui,sans-serif;letter-spacing:-.02em;color:rgba(255,255,255,.92)}
    #__card.cover .s{font:800 58px/1.1 Inter,system-ui,sans-serif;letter-spacing:-.025em;color:#fff;margin-top:20px;white-space:nowrap}
    #__card.cover .det{position:absolute;right:90px;bottom:100px;width:max-content;max-height:270px;overflow:hidden;font-size:25px;line-height:1.4;color:#fff}
    #__card.cover .det .g{margin-bottom:14px}
    #__card.cover .det .row{display:flex;gap:16px}
    #__card.cover .det .a{width:220px;flex:none;color:rgba(255,255,255,.78)}
    #__card.cover .det .n{width:300px;flex:none}
    #__card.cover .det .lab b{display:block;font-style:italic;font-weight:700}
    #__card.cover .det .lab i{display:block;color:rgba(255,255,255,.88)}
    /* the closing slide: laid out like the author's own slide (1378x768, scaled to 1920x1080) */
    #__card.slide{background:#fff;color:#000}
    #__card.slide .bar{height:86px;justify-content:flex-end;align-items:center;gap:22px;padding:0 53px 0 0}
    #__card.slide .bar .lh{height:57px}
    #__card.slide .bar .l2{height:46px}
    #__card.slide .bar .eu{display:flex;align-items:center;gap:12px;font:600 13px/1.25 Inter,system-ui,sans-serif;color:#18181b}
    #__card.slide .bar .flag{width:60px;height:40px}
    #__card.slide .bar .flag img{height:40px}
    #__card.slide .band{flex:none;height:371px;background:#FFE8EC;display:flex;flex-direction:column;justify-content:flex-end;padding:0 0 25px 170px}
    #__card.slide .t{font:700 47px/1.15 Inter,system-ui,sans-serif;color:#C00000}
    #__card.slide .info{position:relative;flex:1;padding:150px 0 0 170px;font-size:27px;line-height:39px}
    #__card.slide .info .row{display:flex}
    #__card.slide .info .n{width:400px;flex:none;white-space:nowrap}
    #__card.slide .info .em{color:#14149e}
    #__card.slide .info .lab{position:absolute;left:170px;top:318px}
    #__card.slide .info .ack{position:absolute;left:170px;top:528px;width:1560px;font-size:22px;line-height:1.45;color:#27272a;font-style:italic}
    #__card.slide .info .ack b{font-weight:700;color:#000}
    #__card.slide .info .lab b{display:block;color:#14149e;font-style:italic;font-weight:700}
    #__card.slide .info .lab i{display:block}
    /* a card under the story band (a news report inside a chapter): the band stays in view */
    #__card.under{top:57px}
    /* the network picture: who supplies, who makes, who buys (the opening of a story video) */
    #__card.network{background:#fff;color:#18181b}
    #__card.network .nt{position:absolute;left:90px;top:56px;font:700 44px/1.15 Inter,system-ui,sans-serif;letter-spacing:-.02em}
    #__card.network .ns{position:absolute;left:90px;top:116px;font:400 26px/1.3 Inter,system-ui,sans-serif;color:#52525b}
    #__card.network svg{position:absolute;left:0;top:0;width:1920px;height:1080px}
    #__card.network svg text{font-family:Inter,system-ui,sans-serif;fill:#18181b}
    #__card.network svg text.col{font-size:24px;fill:#52525b}
    #__card.network svg text.nm{font-size:26px;font-weight:500}
    #__card.network svg text.pl{font-size:30px;font-weight:700;fill:#fff}
    #__card.network .box{fill:#fff;stroke:#71717a;stroke-width:2;transition:stroke .6s ease,fill .6s ease,stroke-width .6s ease}
    #__card.network .keybox{stroke:#18181b;stroke-width:4}
    #__card.network .flow{stroke:#a1a1aa;stroke-width:3;stroke-dasharray:10 12;fill:none;animation:__flow 1.1s linear infinite;
      transition:stroke .6s ease,stroke-width .6s ease,opacity .6s ease}
    @keyframes __flow{to{stroke-dashoffset:-22}}
    #__card.network svg text.mark{font-size:26px;font-weight:700;opacity:0;transition:opacity .6s ease}
    #__card.network svg text.stop{fill:#BF2330}
    #__card.network svg text.keytag{font-size:22px;font-weight:600}
    #__card.network .cap{position:absolute;left:90px;right:90px;bottom:84px;font:500 32px/1.3 Inter,system-ui,sans-serif;text-align:center;transition:opacity .6s ease}
    #__card.network .cap2{opacity:0;color:#BF2330}
    #__card.network.broken .hit .box{stroke:#BF2330;stroke-width:4;fill:#FDECEE}
    #__card.network.broken .hitline{stroke:#BF2330;animation-play-state:paused;stroke-dasharray:3 12;opacity:.7}
    #__card.network.broken .keyline{stroke:#18181b;stroke-width:8;animation-duration:.45s}
    #__card.network.broken svg text.mark{opacity:1}
    #__card.network.broken .cap1{opacity:0}
    #__card.network.broken .cap2{opacity:1}
    /* a card of rows: the use case (Who / Problem / This video), or a short report */
    #__card.rows{background:#fff;color:#18181b}
    #__card.rows .band{flex:none;min-height:250px;box-sizing:border-box;background:#FFE8EC;display:flex;flex-direction:column;justify-content:flex-end;padding:40px 170px 28px 170px}
    #__card.rows .k{font:600 24px/1.3 Inter,system-ui,sans-serif;color:#18181b;margin-bottom:10px}
    #__card.rows .t{font:700 47px/1.15 Inter,system-ui,sans-serif;color:#C00000}
    #__card.rows .info{padding:56px 170px 0 170px;display:flex;flex-direction:column;gap:34px}
    #__card.rows .row{display:flex;gap:28px;font-size:34px;line-height:1.35}
    #__card.rows .row .a{width:300px;flex:none;font-weight:700}
    #__card.rows .row .v{flex:1}
    /* the story band: where the viewer is (chapter tracker and week, right) and the score (left) */
    #__band{position:fixed;left:0;top:0;right:0;height:57px;box-sizing:border-box;z-index:2147483642;display:none;align-items:center;
      padding:0 24px;background:#fff;border-bottom:1px solid #e4e4e7;font-family:Inter,system-ui,sans-serif;color:#18181b;pointer-events:none}
    #__band.on{display:flex}
    #__band .sc{display:flex;align-items:baseline;gap:12px;opacity:0;transition:opacity .4s ease}
    #__band .sc.on{opacity:1}
    #__band .sc .v{display:inline-block;font:700 30px/1 Inter,system-ui,sans-serif;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    #__band .sc .v.go{animation:__score .9s ease-out}
    @keyframes __score{0%{color:#BF2330;transform:scale(1.18)}100%{color:#18181b;transform:scale(1)}}
    #__band .sc .l{font:500 15px/1.2 Inter,system-ui,sans-serif;color:#3f3f46}
    #__band .sp{flex:1}
    #__band .tr{display:flex;flex-direction:column;align-items:flex-end;gap:3px}
    #__band ol{display:flex;gap:6px;margin:0;padding:0;list-style:none}
    #__band li{font:500 14px/1 Inter,system-ui,sans-serif;padding:5px 9px;border-radius:5px;border:1px solid #a1a1aa;color:#3f3f46;white-space:nowrap}
    #__band li.now{background:#18181b;border-color:#18181b;color:#fff;font-weight:600}
    #__band .wk{font:500 13px/1 Inter,system-ui,sans-serif;color:#3f3f46;font-variant-numeric:tabular-nums;min-height:13px}
    #__goal{position:fixed;right:24px;top:66px;z-index:2147483642;max-width:620px;background:#FFF7D6;color:#18181b;border-radius:6px;
      padding:9px 14px;font:500 17px/1.4 Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.12);opacity:0;transition:opacity .35s ease;pointer-events:none}
    #__goal.on{opacity:1}
    /* an agent's badge: its job title and its kind, in words, beside its message */
    #__badge{position:fixed;z-index:2147483644;background:#FFF7D6;color:#18181b;border-radius:6px;padding:7px 12px;white-space:nowrap;
      font:400 16px/1.3 Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.12);opacity:0;transition:opacity .3s ease;pointer-events:none}
    #__badge.on{opacity:1}
    #__badge b{font-weight:700}
    /* a page with its own bar at the top is moved down by the band's height, so the band covers nothing */
    html.__reserve body{padding-top:57px}
    html.__reserve .sticky.top-0{top:57px !important}
    html.__reserve .fixed.top-0{top:57px !important}
    html.__reserve .fixed.top-0.h-full{height:calc(100% - 57px) !important}
  \`;
  document.documentElement.appendChild(css);
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; if (html) d.innerHTML = html; document.documentElement.appendChild(d); return d; };
  const cur = mk('__cur', '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M3 2l17 8.4-7.2 2.2L9.6 20z" fill="#18181b" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  const rip = mk('__rip'); mk('__cap'); mk('__rings'); mk('__tip'); mk('__card'); mk('__band'); mk('__goal'); mk('__badge');
  const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.id = '__lines'; document.documentElement.appendChild(sv);
  const Z = window.__zoom || 1;
  addEventListener('mousemove', (e) => { cur.style.transform = 'translate(' + (e.clientX / Z - 3) + 'px,' + (e.clientY / Z - 2) + 'px)'; }, true);
  addEventListener('mousedown', (e) => { rip.style.left = e.clientX / Z + 'px'; rip.style.top = e.clientY / Z + 'px'; rip.classList.remove('go'); void rip.offsetWidth; rip.classList.add('go'); }, true);
  };
  if (document.documentElement) boot(); else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();`;

const rand = (a, b) => a + Math.random() * (b - a);

/** A cubic Bézier from p0 to p3, bent to one side by a random amount, so the path is never a straight line. */
function curve(p0, p3, n) {
  const dx = p3.x - p0.x, dy = p3.y - p0.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d, ny = dx / d; // the perpendicular
  const bend = (Math.random() < 0.5 ? -1 : 1) * d * rand(0.07, 0.17);
  const p1 = { x: p0.x + dx * 0.22 + nx * bend, y: p0.y + dy * 0.22 + ny * bend };
  const p2 = { x: p0.x + dx * 0.78 + nx * bend * 0.55, y: p0.y + dy * 0.78 + ny * bend * 0.55 };
  const phase = rand(0, Math.PI * 2);
  const out = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in, ease out
    const u = 1 - e;
    // a small wobble that dies away as the pointer arrives
    const wob = Math.sin(e * Math.PI * 3 + phase) * 1.6 * (1 - e);
    out.push({
      x: u * u * u * p0.x + 3 * u * u * e * p1.x + 3 * u * e * e * p2.x + e * e * e * p3.x + nx * wob,
      y: u * u * u * p0.y + 3 * u * u * e * p1.y + 3 * u * e * e * p2.y + e * e * e * p3.y + ny * wob,
    });
  }
  return out;
}

/** The first match that is actually on screen — the page also holds a hidden copy for the phone layout. */
export const see = (locator) => locator.filter({ visible: true }).first();

/** A Locator or a plain {x,y,width,height}. A list is the union of its members (used to move the pointer to the middle of a group). */
async function rectOf(target) {
  if (Array.isArray(target)) {
    const rs = await Promise.all(target.map(rectOf));
    const x1 = Math.min(...rs.map((r) => r.x)), y1 = Math.min(...rs.map((r) => r.y));
    const x2 = Math.max(...rs.map((r) => r.x + r.width)), y2 = Math.max(...rs.map((r) => r.y + r.height));
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  }
  if (typeof target.boundingBox === "function") {
    const b = await target.boundingBox();
    if (!b) throw new Error("the target has no box on screen");
    return b;
  }
  return target;
}

/**
 * Sign in ONCE and keep the session in `statePath`, so each shot starts signed in without logging in again.
 * The credentials come from the environment (DEMO_USER, DEMO_PASS, optionally DEMO_PROJECT) and are never
 * written anywhere; the state file holds only the session, and lives under `out/`, which is not committed.
 */
export async function ensureAuth({ base, statePath, force = false, project = null }) {
  const user = process.env.DEMO_USER, pass = process.env.DEMO_PASS;
  if (!user || !pass) return null;
  if (!force && existsSync(statePath)) return statePath;
  const browser = await chromium.launch({ executablePath: findChromium(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.goto(`${base}/auth`, { waitUntil: "load" });
  await page.getByPlaceholder("you@organisation.com").fill(user);
  await page.getByPlaceholder("Enter your password").fill(pass);
  await page.getByRole("button", { name: /^(sign in|log in)/i }).first().click();
  try {
    await page.waitForURL((u) => !/\/auth/.test(u.pathname), { timeout: 45000 });
  } catch {
    // Say WHY, without ever printing the password: the page's own error, and a screenshot to look at.
    const shot = join(dirname(statePath), "signin-failed.png");
    mkdirSync(dirname(statePath), { recursive: true });
    await page.screenshot({ path: shot }).catch(() => {});
    const shown = (await page.getByText(/sign-in failed|invalid|suspended/i).first().locator("xpath=..").innerText({ timeout: 2000 }).catch(() => "no error shown")).replace(/\s+/g, " ").slice(0, 300);
    await browser.close();
    throw new Error(
      `Sign-in did not leave /auth for ${user}. The form says: "${shown}". Screenshot: ${shot}\n` +
        `Check that DEMO_URL (${base}) is the app you sign in to, that the account is active, and quote ` +
        `the password: export DEMO_PASS='...' (an unquoted ! $ & ; or # is changed by the shell).`,
    );
  }
  await page.goto(`${base}/network/product-level`, { waitUntil: "load" });
  await switchOrganization(page, new RegExp(process.env.DEMO_ORG ?? "^\\s*guest\\b", "i"), user, join(dirname(statePath), "organization-not-found.png"));
  await page.goto(`${base}/network/product-level`, { waitUntil: "load" });
  // The project the video is about (there is also a "Large Network" demo project: do not pick that one).
  // a video about another project names it (`export const project` in its shots.mjs); DEMO_PROJECT overrides both
  const name = new RegExp(process.env.DEMO_PROJECT ?? project ?? "Control Unit Supply Network");
  const trigger = page.getByRole("combobox").filter({ visible: true }).first();
  if (!name.test(await trigger.innerText())) {
    await trigger.click();
    const option = page.getByRole("option", { name }).first();
    try {
      await option.waitFor({ timeout: 8000 });
    } catch {
      const names = (await page.getByRole("option").allInnerTexts().catch(() => [])).map((t) => t.replace(/\s+/g, " ").trim());
      const shot = join(dirname(statePath), "project-not-found.png");
      mkdirSync(dirname(statePath), { recursive: true });
      await page.screenshot({ path: shot }).catch(() => {});
      await browser.close();
      throw new Error(
        `Signed in as ${user}, but no project matches ${name}. The project list offers: ${names.length ? names.join(" | ") : "(nothing)"}.\n` +
          `Screenshot: ${shot}\nPick one with  export DEMO_PROJECT='part of its name'  (the video is about the demo control-unit project).`,
      );
    }
    await option.click();
  }
  await page.waitForTimeout(1500);
  mkdirSync(dirname(statePath), { recursive: true });
  await context.storageState({ path: statePath });
  await browser.close();
  return statePath;
}

/**
 * The demo project lives in the GUEST organization, and the super user signs in to another one. The
 * account menu (bottom of the sidebar) lists the organizations; pick the one that matches `want`.
 * Nothing to do when the account has only one organization or is already in it.
 */
async function switchOrganization(page, want, user, shotPath) {
  // The organization list loads after the page does, and the menu animates open: wait for the items, and
  // try again a few times before giving up (a single early look missed GUEST once).
  let seen = [];
  for (let attempt = 1; attempt <= 8; attempt++) {
    await page.waitForTimeout(attempt === 1 ? 2500 : 2000);
    const menus = page.locator('button[aria-haspopup="menu"]').filter({ visible: true });
    for (let i = 0; i < (await menus.count()); i++) {
      await menus.nth(i).click().catch(() => {});
      await page.waitForTimeout(1000);
      const items = page.getByRole("menuitem").filter({ visible: true });
      seen = (await items.allInnerTexts().catch(() => [])).map((t) => t.replace(/\s+/g, " ").trim());
      const target = items.filter({ hasText: want }).first();
      if (await target.isVisible().catch(() => false)) {
        if (await target.isDisabled().catch(() => false)) { await page.keyboard.press("Escape"); return; } // already current
        await target.click();
        await page.waitForTimeout(3500); // the switch reloads what the account may see
        return;
      }
      await page.keyboard.press("Escape");
    }
  }
  if (shotPath) await page.screenshot({ path: shotPath }).catch(() => {});
  console.warn(`no organization matching ${want} in the account menu for ${user}; staying in the current one.\n` +
    `  The menu offered: ${seen.length ? seen.join(" | ") : "(no items)"}${shotPath ? `\n  Screenshot: ${shotPath}` : ""}\n` +
    `  Set DEMO_ORG to part of the right organization's name if it is called something else.`);
}

/** The rectangle of the card a locator sits in: the nearest ancestor that is wide and tall and bordered. */
async function cardRectOf(locator) {
  return await locator.evaluate((el, Z) => {
    let e = el;
    while (e && e.parentElement) {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if (r.width > 380 * Z && r.height > 160 * Z && parseFloat(cs.borderTopWidth) > 0) return { x: r.x, y: r.y, width: r.width, height: r.height };
      e = e.parentElement;
    }
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, SCALE);
}

export async function openDemo({ base, outDir, size = { width: 1920, height: 1080 }, authState = null, startPage = null, scale = null }) {
  SCALE = scale ?? ENV_SCALE;
  const browser = await chromium.launch({ executablePath: findChromium(), headless: true });
  const started = Date.now(); // the recording starts with the context, not with the first useful frame
  const big = { width: Math.round(size.width * SCALE), height: Math.round(size.height * SCALE) };
  const context = await browser.newContext({ viewport: big, recordVideo: { dir: outDir, size: big }, ...(authState ? { storageState: authState } : {}) });
  if (SCALE !== 1) {
    await context.addInitScript(`window.__zoom = ${SCALE};
      (() => { const z = () => { if (document.documentElement) document.documentElement.style.zoom = String(${SCALE}); };
        // Dropdown lists, menus and popovers (Radix) are placed with a transform worked out in WINDOW pixels, which the
        // page zoom then multiplies. Undo the zoom on the positioned wrapper (so the transform lands where it was meant
        // to) and give it back to the content inside (so the list is the same size as the rest of the page).
        const css = document.createElement("style");
        css.textContent = "[data-radix-popper-content-wrapper]{zoom:" + (1 / ${SCALE}) + "} [data-radix-popper-content-wrapper]>*{zoom:${SCALE}}" +
          // React Flow works out where an edge meets a node from getBoundingClientRect (window pixels) but lays nodes out in
          // layout pixels, so under the zoom its edges stop short of the nodes. Undo the zoom inside the graph.
          " .react-flow{zoom:" + (1 / ${SCALE}) + "}";
        document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
        z(); document.addEventListener("DOMContentLoaded", z); new MutationObserver(z).observe(document, { childList: true }); })();`);
  }
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  const pause = (ms) => page.waitForTimeout(ms);
  let at = { x: big.width * 0.58, y: big.height * 0.62 }; // where the pointer is (in the window's own pixels)
  // the story band of this shot (see `story` below); it is drawn again whenever the page loads
  let storySpec = null;
  const weekText = (sp) => (sp.week == null || sp.week === "" ? "" : String(sp.weekLabel ?? "Week {n}").replace("{n}", sp.week));
  const drawStory = async () => {
    await page.evaluate(([sp, wk]) => {
      const band = document.getElementById("__band");
      if (!band) return;
      const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
      if (!sp) { band.classList.remove("on"); document.documentElement.classList.remove("__reserve"); window.__topInset = 0; return; }
      band.innerHTML =
        '<div class="sc' + (sp.score ? " on" : "") + '"><span class="v">' + esc(sp.score ?? "") + '</span><span class="l">' + esc(sp.scoreLabel ?? "") + "</span></div>" +
        '<div class="sp"></div><div class="tr"><ol>' +
        (sp.chapters ?? []).map((c) => "<li" + (c === sp.chapter ? ' class="now"' : "") + ">" + esc(c) + "</li>").join("") +
        '</ol><div class="wk">' + esc(wk) + "</div></div>";
      band.classList.add("on");
      window.__topInset = 57;
      // a page that shows the same tracker in its own top bar keeps its layout: the band sits on that bar
      document.documentElement.classList.toggle("__reserve", !document.querySelector('[data-testid="chapter-tracker"]'));
    }, [storySpec, storySpec ? weekText(storySpec) : ""]).catch(() => {});
  };
  page.on("load", () => { if (storySpec) drawStory(); });

  const api = {
    page,
    scale: SCALE,
    pause,
    /** A pause with a little human variation, so pacing is not metronomic. */
    beat: (ms, spread = 0.18) => pause(Math.round(ms * rand(1 - spread, 1 + spread))),

    /** A caption at the bottom (and an optional smaller second line); `null` hides it. */
    async caption(text, sub) {
      await page.evaluate(([t, s]) => {
        const c = document.getElementById("__cap");
        if (!c) return;
        if (t == null) { c.classList.remove("on"); return; }
        c.innerHTML = t + (s ? "<small>" + s + "</small>" : "");
        c.classList.add("on");
      }, [text, sub ?? null]);
    },

    /** A full-screen title card, for the opening and for each new topic. */
    /**
     * A full-screen title card. `keep` leaves it on at the end (the next shot opens on a card too, so the page
     * underneath never flashes between them); `instant` shows it without the fade (the shot before ended on a card).
     * Layouts: "cover", "slide", "network" (the supply chain picture; `cardState("broken")` makes the first supplier
     * fail and the key customer order more) and "rows" (a title and rows of text; it leaves the story band in view).
     */
    async card(card, ms = 3800, { keep = false, instant = false } = {}) {
      await api.caption(null);
      await page.evaluate(([card, instant]) => {
        const c = document.getElementById("__card");
        const o = location.origin;
        const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
        const rows = (list, f) => (list ?? []).map(f).join("");
        const slide = card.layout === "slide";
        const hwr = o + "/funding/Hochschule_f%C3%BCr_Wirtschaft_und_Recht_Berlin_logo.svg.webp";
        // the address on two lines, as the author's slide has it: after the first comma
        const addr = card.lab?.[0]?.[1] ?? "", cut = addr.indexOf(", ");
        const addr2 = cut < 0 ? [addr] : [addr.slice(0, cut + 1), addr.slice(cut + 2)];
        const lab = card.lab?.length ? '<div class="lab"><b>' + esc(card.lab[0][0]) + "</b>" + addr2.map((l) => "<i>" + esc(l) + "</i>").join("") + "</div>" : "";
        const contact = card.contact?.length ? '<div class="g"><div>Contact:</div>' + rows(card.contact, (r) => '<div class="row"><span class="n">' + esc(r[0]) + '</span><span class="em">' + esc(r[1]) + "</span></div>") + "</div>" : "";
        c.classList.remove("cover", "slide", "network", "rows", "broken", "under");
        c.style.transition = instant ? "none" : "";
        if (card.layout === "network") {
          // Who supplies, who makes, who buys: the first supplier is the one that fails, the first customer is the key one.
          const L = card.labels ?? {};
          const names = (k) => String(L[k] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
          const sup = names("suppliers"), cus = names("customers");
          const PY = 520, sy = (i) => 300 + i * (440 / Math.max(1, sup.length - 1)), cy = (i) => PY + (i - (cus.length - 1) / 2) * 160;
          const t = (x, y, cls, text, anchor) => '<text x="' + x + '" y="' + y + '" class="' + cls + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + esc(text) + "</text>";
          let g = "";
          sup.forEach((n, i) => { g += '<path class="flow' + (i === 0 ? " hitline" : "") + '" d="M510 ' + sy(i) + " L830 " + PY + '"/>'; });
          cus.forEach((n, i) => { g += '<path class="flow' + (i === 0 ? " keyline" : "") + '" d="M1090 ' + PY + " L1410 " + cy(i) + '"/>'; });
          sup.forEach((n, i) => { g += '<g' + (i === 0 ? ' class="hit"' : "") + '><rect class="box" x="250" y="' + (sy(i) - 32) + '" width="260" height="64" rx="8"/>' + t(380, sy(i) + 9, "nm", n, "middle") + "</g>"; });
          cus.forEach((n, i) => { g += '<rect class="box' + (i === 0 ? " keybox" : "") + '" x="1410" y="' + (cy(i) - 32) + '" width="260" height="64" rx="8"/>' + t(1540, cy(i) + 9, "nm", n, "middle"); });
          g += '<rect x="830" y="' + (PY - 100) + '" width="260" height="200" rx="8" fill="#18181b"/>' + t(960, PY + 10, "pl", L.plant ?? "", "middle");
          g += t(380, 200, "col", L.suppliers_title ?? "", "middle") + t(960, 200, "col", L.plant_title ?? "", "middle") + t(1540, 200, "col", L.customers_title ?? "", "middle");
          if (cus.length) g += t(1700, cy(0) + 8, "keytag", L.key ?? "");
          if (sup.length) g += t(250, sy(0) - 46, "mark stop", L.stop ?? "");
          if (cus.length) g += t(1410, cy(0) - 46, "mark", L.surge ?? "");
          c.classList.add("network");
          c.innerHTML = '<div class="nt">' + esc(card.title) + "</div>" + (card.sub ? '<div class="ns">' + esc(card.sub) + "</div>" : "") +
            '<svg viewBox="0 0 1920 1080">' + g + "</svg>" +
            '<div class="cap cap1">' + esc(L.caption ?? "") + '</div><div class="cap cap2">' + esc(L.caption2 ?? "") + "</div>";
        } else if (card.layout === "rows") {
          c.classList.add("rows");
          if (document.getElementById("__band")?.classList.contains("on")) c.classList.add("under");
          c.innerHTML = '<div class="band">' + (card.kicker ? '<div class="k">' + esc(card.kicker) + "</div>" : "") + '<div class="t">' + esc(card.title) + "</div></div>" +
            '<div class="info">' + rows(card.rows, (r) => '<div class="row">' + (r.length > 1 ? '<span class="a">' + esc(r[0]) + '</span><span class="v">' + esc(r[1]) + "</span>" : '<span class="v">' + esc(r[0]) + "</span>") + "</div>") + "</div>";
        } else {
        c.classList.add(slide ? "slide" : "cover");
        if (slide) {
          c.innerHTML =
            '<div class="bar"><img class="lh" src="' + hwr + '" alt="HWR Berlin"><img class="l2" src="' + o + '/logo.png" alt="ACCURATE">' +
            '<div class="eu"><span class="flag"><img src="' + o + '/funding/funded-by-eu.png" alt=""></span><span>Funded by<br>the European Union</span></div></div>' +
            '<div class="band"><div class="t">' + esc(card.title) + "</div></div>" +
            '<div class="info">' + contact + lab + (card.ack ? '<div class="ack"><b>Acknowledgement:</b> ' + esc(card.ack) + "</div>" : "") + "</div>";
        } else {
          c.innerHTML =
            '<div class="bg"></div><div class="grid"></div>' +
            '<div class="bar"><img class="l1" src="' + o + '/logo-lockup.png" alt="SuReSuite"><div class="sp"></div>' +
            '<img class="lh" src="' + hwr + '" alt="HWR Berlin"><img class="l2" src="' + o + '/logo.png" alt="ACCURATE">' +
            '<div class="eu"><span class="flag"><img src="' + o + '/funding/funded-by-eu.png" alt=""></span><span>Funded by<br>the European Union</span></div></div>' +
            '<div class="hero"><div class="t">' + esc(card.title) + "</div>" + (card.sub ? '<div class="s">' + esc(card.sub) + "</div>" : "") + "</div>" +
            '<div class="det">' +
            '<div class="g">' + rows(card.people, (r) => '<div class="row"><span class="a">' + esc(r[0]) + ":</span><span>" + esc(r[1]) + "</span></div>") +
            rows(card.corner, (r) => '<div class="row"><span class="a">' + esc(r[0]) + ":</span><span>" + esc(r[1]) + "</span></div>") + "</div>" +
            lab + "</div>";   // no contact on the cover: it is on the closing slide
        }
        }
        // A long question must not run off the slide: shrink it until it fits on its one line (the cover keeps it on one line).
        const q = c.querySelector(".cover .s, .s");
        if (q && !slide) {
          let fs = parseFloat(getComputedStyle(q).fontSize);
          while (q.scrollWidth > q.clientWidth + 1 && fs > 30) { fs -= 2; q.style.fontSize = fs + "px"; }
        }
        c.classList.add("on");
        document.getElementById("__cur").style.visibility = "hidden"; // no pointer on a title card
        if (instant) { void c.offsetWidth; setTimeout(() => { c.style.transition = ""; }, 60); }
      }, [card, instant]);
      // the logos must have loaded before the card is shown for the viewer
      await page.waitForFunction(() => [...document.querySelectorAll("#__card img")].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
      await pause(ms);
      if (!keep) await api.cardOff();
    },
    /** Take the title card away (after a card shown with `keep`). */
    async cardOff() {
      await page.evaluate(() => { document.getElementById("__card").classList.remove("on"); document.getElementById("__cur").style.visibility = "visible"; });
      await pause(650);
    },
    /** Switch a state of the card that is on: `cardState("broken")` on the network picture. */
    async cardState(name, on = true) {
      await page.evaluate(([n, on]) => document.getElementById("__card").classList.toggle(n, on), [name, on]);
    },

    /**
     * The story band: the chapter tracker and the week (top right) and the score (top left). `spec` is
     * { chapters, chapter, week, weekLabel, score, scoreLabel }; null takes the band away. It stays for the whole shot and
     * is drawn again after a page load. On a page with its own chapter tracker (the story screen) the band takes the place
     * of the page's top bar, which has the same height; on any other page the page is moved down by the band's height.
     */
    async story(spec) {
      storySpec = spec ? { ...spec } : null;
      await drawStory();
    },
    /** Set the score (it pulses once), at the moment the result is shown. */
    async scoreTo(value) {
      if (!storySpec) return;
      storySpec.score = value;
      await page.evaluate((v) => {
        const sc = document.querySelector("#__band .sc"), el = document.querySelector("#__band .sc .v");
        if (!el) return;
        el.textContent = v; sc.classList.add("on");
        el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
      }, value);
      await pause(900);
    },
    /** Set the week under the tracker (a shot that plays the weeks forward). */
    async weekTo(week) {
      if (!storySpec) return;
      storySpec.week = week;
      await page.evaluate((t) => { const el = document.querySelector("#__band .wk"); if (el) el.textContent = t; }, weekText(storySpec));
    },
    /** The chapter's purpose in one sentence, under the tracker, for `ms` (it does not hold the shot up). */
    async goal(text, ms = 3000) {
      await page.evaluate(([t, ms]) => {
        const g = document.getElementById("__goal");
        g.textContent = t; g.classList.add("on");
        setTimeout(() => g.classList.remove("on"), ms);
      }, [text, ms]);
    },
    /**
     * An agent's badge beside its message: the job title in bold and its kind in plain words ("Finance · follows fixed
     * rules"). `side` is where it goes ("right", "left", "above", "below"); it falls back when there is no room.
     */
    async badge(target, { name, kind }, { side = "right", gap = 12 } = {}) {
      await api.reveal(target);
      const r0 = await rectOf(target);
      const r = { x: r0.x / SCALE, y: r0.y / SCALE, width: r0.width / SCALE, height: r0.height / SCALE };
      await page.evaluate(([r, name, kind, side, gap]) => {
        const b = document.getElementById("__badge");
        const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
        b.innerHTML = "<b>" + esc(name) + "</b>" + (kind ? " \u00b7 " + esc(kind) : "");
        const Z = window.__zoom || 1, vw = innerWidth / Z, vh = innerHeight / Z, w = b.offsetWidth, h = b.offsetHeight;
        const top = 8 + (window.__topInset || 0), mid = r.y + r.height / 2 - h / 2;
        const spots = {
          right: { left: r.x + r.width + gap, top: mid }, left: { left: r.x - gap - w, top: mid },
          above: { left: r.x, top: r.y - gap - h }, below: { left: r.x, top: r.y + r.height + gap },
        };
        const ok = (s) => s.left >= 8 && s.left + w <= vw - 8 && s.top >= top && s.top + h <= vh - 120;
        const spot = [side, "right", "above", "below", "left"].map((k) => spots[k]).find(ok) ?? spots[side];
        b.style.left = spot.left + "px"; b.style.top = spot.top + "px";
        b.classList.add("on");
      }, [r, name, kind, side, gap]);
      await pause(350);
    },
    async clearBadge() {
      await page.evaluate(() => document.getElementById("__badge")?.classList.remove("on"));
      await pause(300);
    },

    /** Glide the pointer to a point or to the middle of a target, along a curved, human-speed path. */
    async glideTo(target, { offset = { x: 0, y: 0 } } = {}) {
      const r = await rectOf(target);
      const goal = { x: r.x + r.width / 2 + offset.x + rand(-r.width * 0.12, r.width * 0.12), y: r.y + r.height / 2 + offset.y + rand(-r.height * 0.12, r.height * 0.12) };
      const dist = Math.hypot(goal.x - at.x, goal.y - at.y);
      const ms = Math.round(Math.min(620, 230 + dist * 0.32) * rand(0.9, 1.15));
      const n = Math.max(10, Math.round(ms / 17));
      // a long move overshoots by a few pixels, then settles back, as a hand does
      const dir = { x: (goal.x - at.x) / (dist || 1), y: (goal.y - at.y) / (dist || 1) };
      const over = dist > 260 ? rand(5, 11) : 0;
      const far = { x: goal.x + dir.x * over, y: goal.y + dir.y * over };
      const path = curve(at, far, n);
      if (over) for (let i = 1; i <= 4; i++) path.push({ x: far.x + (goal.x - far.x) * (i / 4), y: far.y + (goal.y - far.y) * (i / 4) });
      for (const p of path) {
        await page.mouse.move(p.x, p.y);
        await pause(ms / n);
      }
      at = goal;
    },

    async click(target, opts) {
      await api.glideTo(target, opts);
      await api.beat(140, 0.4);
      // click where the pointer is drawn, so what the viewer sees and what is clicked are the same place
      await page.mouse.click(at.x, at.y, { delay: rand(50, 95) });
    },

    /** Scroll a target into view, so a highlight is on screen. */
    async reveal(target) {
      const t = Array.isArray(target) ? target[0] : target;
      if (typeof t.scrollIntoViewIfNeeded === "function") await t.scrollIntoViewIfNeeded({ timeout: 6000 });
      await pause(350);
    },

    /**
     * Outline each target in red, with ONE text box that says what they are.
     *  - Targets that are APART get a rectangle EACH (never one big one across the space between them), and the
     *    rectangles never overlap.
     *  - Targets that sit next to each other are ONE area: ONE rectangle around the whole area, and ONE arrow.
     *  - Arrows never overlap or cross: where several reach the same side of the box they are spread along it.
     *  - `side` is where the box goes: "below" (default), "above", "left" or "right"; it falls back when there is no room.
     *    `align` ("center", "end", "start") is where it sits along that side.
     *  - Options: `merge: false` keeps nearby targets as separate rectangles (when their union would cover a control that is
     *    not being explained); `pad` is the space round a rectangle (0 to hug a table row, so it does not cover the header above);
     *    `gap` is the space between the rectangles and the box (raise it to keep the box off a line you want to stay readable).
     *  - The pointer is moved out of the way, so it never sits on what is being explained.
     *  - A line break in the text (a newline) starts a new line in the box: one definition per line.
     */
    async callout(target, { title, text, width = 400, side = "below", align = "center", merge = true, pad = 6, gap: gapOpt = null } = {}, ms = 4200) {
      const list = Array.isArray(target) ? target : [target];
      await api.reveal(list[0]);
      // Playwright's rectangles are in window pixels; the overlay and its maths are in layout pixels
      const rects = (await Promise.all(list.map(rectOf))).map((r) => ({ x: r.x / SCALE, y: r.y / SCALE, width: r.width / SCALE, height: r.height / SCALE }));
      const placed = await page.evaluate(([rects0, t, x, w, side, align, merge, PAD, gapOpt]) => {
        const RED = "#BF2330", NS = "http://www.w3.org/2000/svg";
        const rings = document.getElementById("__rings"), lines = document.getElementById("__lines"), tip = document.getElementById("__tip");
        rings.innerHTML = ""; lines.innerHTML = "";
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        // how far apart two rectangles are (0 when they touch or overlap)
        const apart = (a, b) => {
          const dx = Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width)), dy = Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height));
          return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
        };
        // Targets that sit next to each other are ONE area, outlined ONCE: a row of buttons, a grid of tiles, a set of
        // chips get a single rectangle around the whole area. Only targets that are apart get a rectangle each.
        const root = rects0.map((_, i) => i);
        const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
        if (merge) for (let i = 0; i < rects0.length; i++) for (let j = i + 1; j < rects0.length; j++) if (apart(rects0[i], rects0[j]) <= 24) root[find(i)] = find(j);
        const members = new Map();
        rects0.forEach((r, i) => { const k = find(i); if (!members.has(k)) members.set(k, []); members.get(k).push(r); });
        const rects = [...members.values()].map((rs) => {
          const x1 = Math.min(...rs.map((r) => r.x)), y1 = Math.min(...rs.map((r) => r.y));
          const x2 = Math.max(...rs.map((r) => r.x + r.width)), y2 = Math.max(...rs.map((r) => r.y + r.height));
          return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
        });
        // padding round each area: 6px, less where a neighbour is close, so the rings keep 8px between them
        const pads = rects.map((r, i) => {
          let p = PAD;
          rects.forEach((q, j) => { if (i !== j) p = Math.min(p, (apart(r, q) - 8) / 2); });
          return Math.max(p, -6);
        });
        const boxes = rects.map((r, i) => ({ l: r.x - pads[i], t: r.y - pads[i], r: r.x + r.width + pads[i], b: r.y + r.height + pads[i] }));
        for (const b of boxes) {
          const d = document.createElement("div");
          d.className = "r";
          Object.assign(d.style, { left: b.l + "px", top: b.t + "px", width: b.r - b.l + "px", height: b.b - b.t + "px" });
          rings.appendChild(d);
        }
        rings.classList.toggle("one", boxes.length === 1);
        rings.classList.add("on");
        if (!t && !x) return { rings: boxes, tip: null };
        const bold = (l) => l.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
        tip.innerHTML = (t ? "<b>" + t + "</b>" : "") + (x ?? "").split("\n").map((l) => "<div>" + bold(l) + "</div>").join("");
        tip.style.width = w + "px";
        tip.style.visibility = "hidden";
        tip.classList.add("on");
        const Zm = window.__zoom || 1;
        const h = tip.offsetHeight, vw = innerWidth / Zm, vh = innerHeight / Zm;
        const U = { l: Math.min(...boxes.map((b) => b.l)), t: Math.min(...boxes.map((b) => b.t)), r: Math.max(...boxes.map((b) => b.r)), b: Math.max(...boxes.map((b) => b.b)) };
        const gap = gapOpt ?? (boxes.length > 1 ? 46 : 16); // room for the arrows
        // across: centred on the targets, or lined up with their right ("end") or left ("start") edge
        const across = () => clamp(align === "end" ? U.r - w : align === "start" ? U.l : (U.l + U.r) / 2 - w / 2, 16, vw - w - 16);
        const below = () => ({ left: across(), top: U.b + gap, ok: U.b + gap + h <= vh - 120 });
        const TOP = 8 + (window.__topInset || 0); // the story band, when it is on
        const above = () => ({ left: across(), top: U.t - h - gap, ok: U.t - h - gap >= TOP });
        const left = () => ({ left: U.l - gap - w, top: clamp((U.t + U.b) / 2 - h / 2, TOP, vh - h - 8), ok: U.l - gap - w >= 16 });
        const right = () => ({ left: U.r + gap, top: clamp((U.t + U.b) / 2 - h / 2, TOP, vh - h - 8), ok: U.r + gap + w <= vw - 16 });
        const order = { below: [below, above, right, left], above: [above, below, right, left], left: [left, below, above, right], right: [right, below, above, left] }[side] ?? [below, above, right, left];
        let spot = order.map((f) => f()).find((c) => c.ok) ?? order[0]();
        const T = { l: spot.left, t: spot.top, r: spot.left + w, b: spot.top + h };
        tip.style.left = T.l + "px";
        tip.style.top = T.t + "px";
        tip.style.visibility = "visible";
        if (boxes.length > 1) {
          // targets next to each other are one group, with one arrow
          const parent = rects.map((_, i) => i);
          const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
          for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (apart(rects[i], rects[j]) <= 24) parent[find(i)] = find(j);
          const groups = new Map();
          boxes.forEach((b, i) => { const k = find(i); const g = groups.get(k) ?? { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }; groups.set(k, { l: Math.min(g.l, b.l), t: Math.min(g.t, b.t), r: Math.max(g.r, b.r), b: Math.max(g.b, b.b) }); });
          // which side of the group the box is on, then spread the arrows reaching the same side along it
          const sides = { bottom: [], top: [], right: [], left: [] };
          for (const B of groups.values()) {
            if (T.t >= B.b) sides.bottom.push(B); else if (T.b <= B.t) sides.top.push(B); else if (T.l >= B.r) sides.right.push(B); else sides.left.push(B);
          }
          const spread = (want, lo, hi) => {
            const pos = want.map((v) => clamp(v, lo, hi));
            for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + 30);
            const over = pos.length ? pos[pos.length - 1] - hi : 0;
            return over > 0 ? pos.map((v) => v - over) : pos;
          };
          const arrow = (a, z) => {
            const ln = document.createElementNS(NS, "line");
            ln.setAttribute("x1", a[0]); ln.setAttribute("y1", a[1]); ln.setAttribute("x2", z[0]); ln.setAttribute("y2", z[1]);
            ln.setAttribute("stroke", RED); ln.setAttribute("stroke-width", "2.5"); ln.setAttribute("stroke-linecap", "round");
            const dot = document.createElementNS(NS, "circle");
            dot.setAttribute("cx", a[0]); dot.setAttribute("cy", a[1]); dot.setAttribute("r", "4.5"); dot.setAttribute("fill", RED);
            lines.appendChild(ln); lines.appendChild(dot);
          };
          lines.setAttribute("width", vw); lines.setAttribute("height", vh);
          for (const kind of ["bottom", "top"]) {
            const g = sides[kind].sort((p, q) => p.l + p.r - (q.l + q.r));
            const xs = spread(g.map((B) => (B.l + B.r) / 2), T.l + 16, T.r - 16);
            g.forEach((B, i) => arrow([(B.l + B.r) / 2, kind === "bottom" ? B.b : B.t], [xs[i], kind === "bottom" ? T.t : T.b]));
          }
          for (const kind of ["right", "left"]) {
            const g = sides[kind].sort((p, q) => p.t + p.b - (q.t + q.b));
            const ys = spread(g.map((B) => (B.t + B.b) / 2), T.t + 16, T.b - 16);
            g.forEach((B, i) => arrow([kind === "right" ? B.r : B.l, (B.t + B.b) / 2], [kind === "right" ? T.l : T.r, ys[i]]));
          }
          lines.classList.add("on");
        }
        return { rings: boxes, tip: T };
      }, [rects, title ?? null, text ?? null, width, side, align, merge, pad, gapOpt]);
      // the pointer steps aside: to the nearest spot that is clear of every rectangle and of the box
      if (placed.tip) {
        const clear = (px, py, m, r) => px < r.l - m || px > r.r + m || py < r.t - m || py > r.b + m;
        let best = null;
        const here = { x: at.x / SCALE, y: at.y / SCALE }; // the pointer, in layout pixels
        for (let px = 230; px <= 1880; px += 40) for (let py = 70; py <= 1000; py += 40) {
          if (!placed.rings.every((r) => clear(px, py, 40, r)) || !clear(px, py, 30, placed.tip)) continue;
          const d = Math.hypot(px - here.x, py - here.y);
          if (!best || d < best.d) best = { px, py, d };
        }
        if (best && best.d > 0) await api.glideTo({ x: best.px * SCALE, y: best.py * SCALE, width: 2, height: 2 });
      }
      await api.beat(ms, 0.08);
      await api.clearCallout();
    },

    async clearCallout() {
      await page.evaluate(() => {
        document.getElementById("__rings")?.classList.remove("on");
        document.getElementById("__lines")?.classList.remove("on");
        document.getElementById("__tip")?.classList.remove("on");
      });
      await pause(320);
    },

    /** Where the pointer is, and putting it somewhere (so a shot can start where the one before it ended). */
    getPointer: () => ({ x: at.x, y: at.y }),
    async setPointer(x, y) { at = { x, y }; await page.mouse.move(x, y); },

    /** The rectangle of the card a locator sits in. */
    cardRect: cardRectOf,
    /** Everything before this call is cut from the clip: set-up that the viewer should not see. */
    markStart() { api.trimStart = (Date.now() - started) / 1000; },
    /** Seconds of start-up (blank page, loading spinner) to cut from the front of the clip. */
    trimStart: 0,
    async finish() {
      const video = page.video();
      await context.close();
      const path = video ? await video.path() : null;
      await browser.close();
      return { path, trimStart: api.trimStart };
    },
  };
  api.signedIn = !!authState;
  if (startPage && typeof startPage === "object" && startPage.url) {
    // a video that starts on a page of its own, reached by its address (it needs no project and no demo session)
    await page.goto(`${base}${startPage.url}`, { waitUntil: "load" });
    await page.waitForSelector(startPage.ready ?? "body", { timeout: 60000 });
  } else if (authState) {
    await page.goto(`${base}/network/product-level`, { waitUntil: "load" });
  } else {
    await page.goto(`${base}/demo`, { waitUntil: "load" });
    await page.waitForURL(/network\/product-level/, { timeout: 45000 });
  }
  if (startPage && !startPage.url) {
    // a video about another page: go there through the sidebar (it keeps the demo or the signed-in session).
    // startPage is the sidebar label, or { label, ready } where `ready` is a selector that says the page has loaded.
    const { label, ready = ".react-flow__node" } = typeof startPage === "string" ? { label: startPage } : startPage;
    await page.getByText(label, { exact: true }).first().click();
    await page.waitForSelector(ready, { timeout: 60000 });
  }
  await page.mouse.move(at.x, at.y);
  await pause(5000); // the graph and its figures load
  api.trimStart = Math.max(0, (Date.now() - started) / 1000 - 1);
  return api;
}
