#!/usr/bin/env node
// Records the four-minute video of /demo/control-tower, beat by beat.
//
//   npm run demo:record                      build the app, record, write stills and captions
//   node scripts/demo/record-demo.mjs        the same without the build (uses dist/ as it is)
//   node scripts/demo/record-demo.mjs --stills-only   stills only: no waiting out each beat
//   DEMO_URL=http://127.0.0.1:5173 node scripts/demo/record-demo.mjs   record a server you started
//
// What it reads: docs/demo/video-script.md for each beat's timecodes (scripts/demo/script.mjs),
// and the page itself. The page shows only the committed study files, so the recording
// needs no account and no network: every request that does not go to the local
// server is refused.
//
// What it writes:
//   demo-video/control-tower.mp4       the recording, 1920x1080, exactly the script's length (gitignored);
//                                      without ffmpeg, control-tower.webm with the page load still at the front
//   demo-video/control-tower.srt       the captions, copied beside the video (gitignored)
//   demo-video/timing.json             when each beat really started, against the script
//   docs/demo/stills/beat-NN.png       one still per beat (committed)
//
// The video is silent: the voice-over is in the script and the captions; nobody has
// recorded it. Playwright and Chromium are the pre-installed ones (do not install them).
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAPTIONS_PATH, buildSrt, readBeats } from "./script.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "demo-video");
const STILLS = join(ROOT, "docs", "demo", "stills");
const PAGE = "/demo/control-tower";
const SIZE = { width: 1920, height: 1080 };
const PORT = 4179;
const stillsOnly = process.argv.includes("--stills-only");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── the local server ─────────────────────────────────────────────────────────
async function reachable(url) {
  try { return (await fetch(url)).ok; } catch { return false; }
}

async function startPreview() {
  if (process.env.DEMO_URL) return { url: process.env.DEMO_URL.replace(/\/$/, ""), stop: () => undefined };
  if (!existsSync(join(ROOT, "dist", "index.html"))) {
    throw new Error("dist/ is missing: run `npm run demo:record` (it builds first) or `npm run build`.");
  }
  const url = `http://127.0.0.1:${PORT}`;
  if (await reachable(url)) throw new Error(`something already answers on ${url}: stop it, or set DEMO_URL to record it`);
  // vite's own entry, not `npx vite`: stopping npx would leave the server running
  const child = spawn(process.execPath, [join(ROOT, "node_modules", "vite", "bin", "vite.js"), "preview",
    "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 60 && !(await reachable(url)); i += 1) await sleep(250);
  if (!(await reachable(url))) { child.kill(); throw new Error(`the preview server did not start on ${url}`); }
  return { url, stop: () => child.kill() };
}

// ── what happens on screen ───────────────────────────────────────────────────
// Everything goes through controls a visitor has, except `window.__demoStory`,
// which the page offers so the recorder need not click through 36 weeks.
const story = (page, fn, ...args) => page.evaluate(([f, a]) => window.__demoStory[f](...a), [fn, args]);

/** Scroll so `selector` sits `offset` px below the top, smoothly. */
async function scrollTo(page, selector, offset = 72) {
  await page.evaluate(([sel, off]) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`nothing matches ${sel}`);
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - off), behavior: "smooth" });
  }, [selector, offset]);
}

async function openConversation(page, title) {
  await page.getByRole("button", { name: `Read the whole conversation for ${title}` }).click();
  await page.getByRole("dialog").waitFor();
}
async function closeConversation(page) {
  if (await page.getByRole("dialog").count()) {
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }
}

async function closingCard(page) {
  await page.evaluate(() => {
    const card = document.createElement("div");
    card.id = "recorder-closing-card";
    card.style.cssText = "position:fixed;inset:0;z-index:9999;background:#fff;color:#111;display:flex;"
      + "flex-direction:column;align-items:center;justify-content:center;gap:28px;font-family:inherit;";
    const line = (text, css) => { const p = document.createElement("p"); p.textContent = text; p.style.cssText = css; card.appendChild(p); };
    line("SuReSuite", "font-size:96px;font-weight:600;letter-spacing:-0.02em;margin:0");
    line("See trouble early, agree one plan, test it first.", "font-size:40px;margin:0;color:#333");
    line("Try it: /demo/control-tower", "font-size:28px;margin:0;color:#666");
    document.body.appendChild(card);
  });
}

/**
 * One entry per beat of docs/demo/video-script.md. `at` is seconds into the beat;
 * the still is taken at `still` seconds (after the screen has settled).
 */
const ACTIONS = {
  1: { still: 20, steps: [
    [0, (p) => p.evaluate(() => window.scrollTo(0, 0))],
    [9, (p) => story(p, "seek", 22)],
    [11.5, (p) => story(p, "seek", 26)],
    [13.5, (p) => story(p, "seek", 30)],
    [18, (p) => story(p, "seek", 34)],
  ] },
  2: { still: 8, steps: [
    [0, (p) => story(p, "showAll")],
    [0.2, (p) => scrollTo(p, "#threat .rounded-md.border", 76)],
    [14, (p) => scrollTo(p, "#threat .rounded-md.border h3", 300)],
  ] },
  3: { still: 22, steps: [
    [0, (p) => story(p, "seek", 15)],
    [0.2, (p) => scrollTo(p, "#acts", 60)],
    [4, (p) => scrollTo(p, '[data-act="prepare"]', 420)],
    [11.2, (p) => openConversation(p, "Prepare")],
    [29, (p) => closeConversation(p)],
  ] },
  4: { still: 20, steps: [
    [0, (p) => story(p, "seek", 22)],
    [0.2, (p) => scrollTo(p, "#acts h3", 150)],
    [12, (p) => story(p, "seek", 26)],
  ] },
  5: { still: 20, steps: [
    [0, (p) => story(p, "seek", 30)],
    [1.2, (p) => scrollTo(p, '[data-act="respond"]', 420)],
    [3.6, (p) => openConversation(p, "Respond")],
    [39, (p) => closeConversation(p)],
  ] },
  6: { still: 20, steps: [
    [0, (p) => story(p, "seek", 37)],
    [0.2, (p) => scrollTo(p, '[data-act="recover"]', 520)],
    [14, (p) => scrollTo(p, "#acts h3", 150)],
    [14.5, (p) => p.getByRole("button", { name: /Customer K.s orders/ }).click()],
  ] },
  7: { still: 12, steps: [
    [0, (p) => story(p, "seek", 30)],
    [0.5, (p) => scrollTo(p, '[data-act="rehearse"]', 420)],
    [4, (p) => openConversation(p, "The rule: test before acting")],
    [19, (p) => closeConversation(p)],
  ] },
  8: { still: 16, steps: [
    [0, (p) => story(p, "showAll")],
    [0.2, (p) => scrollTo(p, "#result", 60)],
  ] },
  9: { still: 8, steps: [
    [0, (p) => scrollTo(p, "#questions", 60)],
  ] },
  10: { still: 2.5, steps: [
    [0, (p) => closingCard(p)],
  ] },
};

// ── the recording ────────────────────────────────────────────────────────────
async function main() {
  const beats = readBeats();
  for (const b of beats) if (!ACTIONS[b.n]) throw new Error(`no action for beat ${b.n} of the script`);
  mkdirSync(OUT, { recursive: true });
  mkdirSync(STILLS, { recursive: true });
  const server = await startPreview();
  const browser = await chromium.launch();
  const raw = join(OUT, "raw");
  rmSync(raw, { recursive: true, force: true });
  const context = await browser.newContext({
    viewport: SIZE, deviceScaleFactor: 2, reducedMotion: "no-preference", locale: "en-GB", timezoneId: "UTC",
    ...(stillsOnly ? {} : { recordVideo: { dir: raw, size: SIZE } }),
  });
  const opened = Date.now();
  const page = await context.newPage();
  // No network: only the local server answers. The page needs nothing else.
  const refused = [];
  await context.route((url) => !url.href.startsWith(server.url), (route) => { refused.push(route.request().url()); return route.abort(); });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(server.url + PAGE);
  await page.waitForSelector("h1");
  await page.waitForFunction(() => !!window.__demoStory);
  await page.evaluate(() => document.fonts.ready);
  await sleep(500);

  const t0 = Date.now();
  const lead = (t0 - opened) / 1000;
  const timing = [];
  for (const b of beats) {
    const beatStart = t0 + (stillsOnly ? 0 : b.start * 1000);
    if (!stillsOnly) await sleep(Math.max(0, beatStart - Date.now()));
    const began = Date.now();
    timing.push({ beat: b.n, title: b.title, planned_start: b.start, actual_start: +((began - t0) / 1000).toFixed(2) });
    const { steps, still } = ACTIONS[b.n];
    const events = [...steps.map(([at, run]) => ({ at, run })), { at: still, run: async (p) => {
      await p.screenshot({ path: join(STILLS, `beat-${String(b.n).padStart(2, "0")}.png`) });
    } }].sort((x, y) => x.at - y.at);
    for (const ev of events) {
      if (!stillsOnly) await sleep(Math.max(0, began + ev.at * 1000 - Date.now()));
      await ev.run(page);
      if (stillsOnly) await sleep(900); // let a scroll or a dialog settle before the next step
    }
  }
  const total = beats.at(-1).end;
  if (!stillsOnly) await sleep(Math.max(0, t0 + total * 1000 - Date.now()));
  await context.close();
  await browser.close();
  server.stop();

  if (errors.length) throw new Error(`the page threw while recording:\n${errors.join("\n")}`);
  console.log(`stills: docs/demo/stills/beat-01.png … beat-${String(beats.length).padStart(2, "0")}.png`);
  if (stillsOnly) return;

  // Captions beside the video, from the same script.
  const srt = buildSrt(beats);
  if (!existsSync(CAPTIONS_PATH) || srt !== readFileSync(CAPTIONS_PATH, "utf8")) {
    throw new Error("docs/demo/video-captions.srt is stale: run `npm run demo:captions` and record again");
  }
  copyFileSync(CAPTIONS_PATH, join(OUT, "control-tower.srt"));

  // The raw recording starts when the browser opens; cut the load time off the front
  // so the file is the script's length. Without ffmpeg the raw file is kept as it is.
  const rawFile = join(raw, readdirSync(raw).find((f) => f.endsWith(".webm")));
  const mp4 = join(OUT, "control-tower.mp4");
  const haveFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
  let duration = null;
  let written = "demo-video/control-tower.mp4";
  if (haveFfmpeg) {
    const made = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", lead.toFixed(3), "-i", rawFile, "-t", String(total),
      "-r", "25", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", "-an", mp4], { stdio: "inherit" });
    if (made.status !== 0) throw new Error("ffmpeg could not write the video");
    const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]);
    duration = Number(String(probe.stdout).trim());
    rmSync(raw, { recursive: true, force: true });
  } else {
    written = "demo-video/control-tower.webm";
    renameSync(rawFile, join(OUT, "control-tower.webm"));
    rmSync(raw, { recursive: true, force: true });
    console.log(`ffmpeg not found: ${written} keeps ${lead.toFixed(1)} s of page load at the front.`);
  }

  const drift = Math.max(...timing.map((t) => Math.abs(t.actual_start - t.planned_start)));
  writeFileSync(join(OUT, "timing.json"), JSON.stringify(
    { planned_total: total, video_duration: duration, lead_cut: +lead.toFixed(3), worst_beat_drift: +drift.toFixed(2), refused_hosts: [...new Set(refused.map((u) => new URL(u).host))], beats: timing }, null, 2) + "\n");
  console.log(`video: ${written}  (${duration ?? "?"} s; script ${total} s; worst beat drift ${drift.toFixed(2)} s)`);
  // The recorder's own timing check: a beat that starts late puts the captions out of step.
  if (drift > 0.75) throw new Error(`a beat started ${drift.toFixed(2)} s off its timecode: an action overran its beat`);
  if (duration !== null && Math.abs(duration - total) > 0.5) throw new Error(`the video is ${duration} s, the script ${total} s`);
}

main().catch((e) => { console.error(`\u2717 ${e.message}`); process.exit(1); });
