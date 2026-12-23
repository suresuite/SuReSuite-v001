#!/usr/bin/env node
// Builds a demo video from its script, one shot at a time.
//
//   node scripts/demo_video/build.mjs <video> list                 what the shots are, and how long their voice runs
//   node scripts/demo_video/build.mjs <video> record P05 [P06 ..]  record these shots again (or: all; `all --except P13` skips some)
//   node scripts/demo_video/build.mjs <video> assemble             join the recorded shots, in script order; writes <video>.mp4 (clean)
//                                                                  and <video>_script.mp4 (voice text on screen). `--no-script` writes only the clean one
//   node scripts/demo_video/build.mjs <video> voice                write the voice script, as [Voice 01] ...
//   node scripts/demo_video/build.mjs <video> table                write the script as a table (Screen | Box | Voice) to read
//   node scripts/demo_video/build.mjs <video> thumbnail            save the cover card as out/<video>/thumbnail.png
//   node scripts/demo_video/build.mjs <video> srt                  write the captions, out/<video>/<video>.srt, from the voices
//                                                                  and timing.csv (before a recording: from the planned lengths)
//
// <video> is a folder next to this file (today: product_level) holding script.md and shots.mjs.
//
// WHY ONE SHOT AT A TIME. Each shot is its own clip. Change a word in script.md, record that shot
// again, assemble: the other clips are not touched. Nothing is rendered over a finished video.
//
// Environment: DEMO_URL (default http://127.0.0.1:8080)
//              DEMO_USER, DEMO_PASS (optional)  sign in once as that user; shots that need it are skipped without them
//              FFMPEG (optional)               path to a full ffmpeg (needs libx264); default: ffmpeg on the PATH
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseScript } from "./scriptfile.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const [video, cmd = "list", ...rest] = process.argv.slice(2);
if (!video) {
  console.error("usage: build.mjs <video> list | record <ids|all> | assemble | voice | table | thumbnail | srt");
  process.exit(2);
}
const base = process.env.DEMO_URL ?? "http://127.0.0.1:8080";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const out = resolve(process.env.OUT ?? join(here, "out", video));
const clips = join(out, "clips");
mkdirSync(clips, { recursive: true });

const script = parseScript(join(here, video, "script.md"));
const byId = new Map(script.map((s) => [s.id, s]));

function ffmpeg(args) {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr || r.error}`);
}
function durationOf(file) {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-i", file], { encoding: "utf8" });
  const m = (r.stderr ?? "").match(/Duration: (\d+):(\d+):([\d.]+)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}
const mmss = (s) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

function list() {
  let total = 0, voice = 0, planned = 0, late = 0;
  const plan = script.some((s) => s.length != null); // a video whose shots state their planned length
  console.log(`id    needs     voice  ${plan ? "plan   " : ""}clip      title`);
  for (const s of script) {
    const clip = join(clips, `${s.id}.mp4`);
    const len = existsSync(clip) ? durationOf(clip) : 0;
    const have = len ? mmss(len) : "-";
    total += len;
    voice += s.voiceSec;
    planned += s.length ?? 0;
    // a recording may be longer than its voice, never shorter
    const short = (len && len < s.voiceSec) || (s.length != null && s.length < s.voiceSec);
    if (short) late += 1;
    console.log(`${s.id.padEnd(5)} ${(s.needs.join(",") || "-").padEnd(9)} ${String(Math.round(s.voiceSec)).padStart(3)} s  ${plan ? `${String(s.length ?? "-").padStart(3)} s  ` : ""}${have.padEnd(8)}  ${s.title}${short ? "   << shorter than its voice" : ""}`);
  }
  console.log(`\nvoice ${mmss(voice)} (${script.reduce((a, s) => a + s.words, 0)} words)${plan ? ` · planned ${mmss(planned)}` : ""} · recorded ${mmss(total)}`);
  if (late) console.log(`${late} shot(s) shorter than their voice: lengthen them`);
}

function requireFfmpeg() {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-encoders"], { encoding: "utf8" });
  if (r.error || r.status !== 0) {
    console.error(`ffmpeg not found (${FFMPEG}). Install it first:  sudo apt-get install -y ffmpeg   (or set FFMPEG=/path/to/ffmpeg)`);
    process.exit(1);
  }
  if (!/libx264/.test(r.stdout)) {
    console.error(`${FFMPEG} has no libx264 encoder. Use a full build (Ubuntu's ffmpeg package has it).`);
    process.exit(1);
  }
}

async function record(ids) {
  requireFfmpeg();
  // Playwright is only needed to record; list, voice and assemble run without it.
  let lib;
  try {
    lib = await import("./lib.mjs");
  } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
    console.error("Playwright is not installed (it is only needed to record, so it is not a project dependency). Once:\n" +
      "  npm i --no-save playwright && npx playwright install chromium\n" +
      "Then run this command again.");
    process.exit(1);
  }
  const { ensureAuth, openDemo } = lib;
  const { shots, startPage, project } = await import(`./${video}/shots.mjs`);
  // `record all --except P13` records every shot but those named after --except
  const cut = ids.indexOf("--except");
  const skip = new Set(cut < 0 ? [] : ids.slice(cut + 1));
  const named = cut < 0 ? ids : ids.slice(0, cut);
  const want = (named.includes("all") || named.length === 0 ? script.map((s) => s.id) : named).filter((id) => !skip.has(id));
  if (skip.size) console.log(`not recording: ${[...skip].join(", ")}`);
  const statePath = join(out, "auth.json");
  // Where the pointer was when each shot started and ended. A shot starts where the one before it ended, so the
  // cut between two clips does not make the pointer jump.
  const cursorFile = join(out, "cursor.json");
  const cursors = existsSync(cursorFile) ? JSON.parse(readFileSync(cursorFile, "utf8")) : {};
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const auth = await ensureAuth({ base, statePath, project });
  if (!auth) console.log("not signed in (set DEMO_USER and DEMO_PASS to record the shots that need it)");
  for (const id of want) {
    const t = byId.get(id);
    const shot = shots[id];
    if (!t || !shot) { console.warn(`${id}: not in the script or in shots.mjs`); continue; }
    if (t.needs.includes("signin") && !auth) { console.warn(`${id}: needs sign-in, skipped`); continue; }
    process.stdout.write(`${id} ${t.title} ... `);
    const raw = join(out, "raw", id);
    rmSync(raw, { recursive: true, force: true });
    mkdirSync(raw, { recursive: true });
    const d = await openDemo({ base, outDir: raw, authState: auth, startPage, scale: shot.scale ?? null });
    const prev = script[script.findIndex((x) => x.id === id) - 1];
    const startAt = prev ? cursors[prev.id]?.end ?? null : null;
    try {
      if (shot.setup) await shot.setup(d, t);
      // a shot inside a chapter carries the story band: the tracker, the week and the score (drawn after the set-up,
      // which may load a page); the chapter's goal line shows for its first 3 seconds
      await d.story(t.chapter ? { chapters: script.meta.tracker, chapter: t.chapter, week: t.week[0] ?? null, weekLabel: script.meta.weekLabel, score: t.score[0] && t.score[0] !== "-" ? t.score[0] : null, scoreLabel: script.meta.scoreLabel } : null);
      if (startAt) await d.setPointer(startAt.x, startAt.y); // after the set-up, which moves the pointer around
      d.markStart();
      if (t.goal) await d.goal(t.goal);
      const startedAt = d.getPointer();
      await shot.run(d, t);
      cursors[id] = { start: startedAt, end: d.getPointer() };
      await d.clearCallout();
      await d.pause(500);
    } catch (e) {
      console.log(`FAILED\n  ${String(e.message).split("\n")[0]}`);
      // closing the browser after a failure has hung before: never wait more than 20 s for it
      await Promise.race([d.finish().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
      continue;
    }
    const { path, trimStart } = await d.finish();
    const mp4 = join(clips, `${id}.mp4`);
    // every clip of a video has the video's size: a shot recorded at its own (lower) scale is scaled up here
    const k = Number(process.env.DEMO_SCALE ?? 1) || 1;
    const vf = k === 1 ? [] : ["-vf", `scale=${Math.round(1920 * k)}:${Math.round(1080 * k)}:flags=lanczos`];
    ffmpeg(["-ss", trimStart.toFixed(2), "-i", path, ...vf, "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", "25", "-an", "-movflags", "+faststart", mp4]);
    console.log(`${mmss(durationOf(mp4))} (voice ${Math.round(t.voiceSec)} s)`);
    writeFileSync(cursorFile, JSON.stringify(cursors, null, 1));
    const next = script[script.findIndex((x) => x.id === id) + 1];
    if (next && cursors[next.id]?.start && dist(cursors[id].end, cursors[next.id].start) > 40) {
      console.log(`  note: ${next.id} was recorded when this shot ended elsewhere; record ${next.id} again so the pointer carries over`);
    }
  }
}

function assemble() {
  requireFfmpeg();
  const present = script.filter((s) => existsSync(join(clips, `${s.id}.mp4`)));
  const missing = script.filter((s) => !existsSync(join(clips, `${s.id}.mp4`)));
  for (const s of missing) console.warn(`missing clip: ${s.id} ${s.title}${s.needs.length ? " (needs " + s.needs.join(",") + ")" : ""}`);
  if (present.length === 0) { console.error("no clips recorded yet"); process.exit(1); }
  const listFile = join(out, "concat.txt");
  writeFileSync(listFile, present.map((s) => `file '${join(clips, s.id + ".mp4").replace(/'/g, "'\\''")}'`).join("\n") + "\n");
  const final = join(out, `${video}.mp4`);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", final]);
  // a timing sheet: where each shot starts, how long it runs, and how long its voice-over takes
  let at = 0;
  const rows = ["shot,start,length_s,voice_s,voice_words,planned_s,title"];
  for (const s of present) {
    const len = durationOf(join(clips, `${s.id}.mp4`));
    rows.push(`${s.id},${mmss(at)},${len.toFixed(1)},${s.voiceSec.toFixed(1)},${s.words},${s.length ?? ""},"${s.title}"`);
    at += len;
  }
  writeFileSync(join(out, "timing.csv"), rows.join("\n") + "\n");
  console.log(`${final}  (${present.length} of ${script.length} shots, ${mmss(at)})`);
  voice();
  if (missing.length === 0) srt();
  // `assemble --no-script` leaves the on-screen-script video alone (and skips its slow encode)
  if (rest.includes("--no-script")) console.log(`${video}_script.mp4 left as it was (--no-script)`);
  else guide(present, final);
}

/**
 * Cut a voice line into short pieces that each fit on ONE line: first at the sentence ends, then, for a
 * sentence still too long, at the comma or conjunction nearest its middle, and only then at a space.
 */
function pieces(text, max = 74) {
  const split = (t) => {
    if (t.length <= max) return [t];
    const mid = t.length / 2;
    const near = (idxs) => idxs.sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0];
    const at = (re) => [...t.matchAll(re)].map((m) => m.index + m[0].length).filter((i) => i > 12 && i < t.length - 12);
    const cut = near(at(/[,;:]\s+/g)) ?? near(at(/\s(?=(?:and|which|while|but|so|where|then|to|for|that|across|from|with|than|by|how)\s)/g)) ?? near(at(/\s+/g));
    return cut ? [...split(t.slice(0, cut).trim()), ...split(t.slice(cut).trim())] : [t];
  };
  return text.split(/(?<=[.!?])\s+/).flatMap(split);
}

/**
 * A second video with the voice-over on screen, for the person recording the voice: one short line at a
 * time, black and bold, spread over the shot it belongs to. The clips stay clean, so the text is rendered
 * here, from script.md, and a changed word needs only `assemble`.
 */
function guide(present, final) {
  // ASS (not SRT): it states the video size, so the font is in real pixels and cannot balloon.
  const clock = (t) => {
    const cs = Math.round(t * 100), p = (n) => String(n).padStart(2, "0");
    return `${Math.floor(cs / 360000)}:${p(Math.floor(cs / 6000) % 60)}:${p(Math.floor(cs / 100) % 60)}.${p(cs % 100)}`;
  };
  let at = 0;
  const lines = [];
  for (const s of present) {
    const len = durationOf(join(clips, `${s.id}.mp4`));
    if (s.voice) {
      const parts = pieces(s.voice.replace(/[{}]/g, ""));
      const total = parts.reduce((a, x) => a + x.length, 0);
      let t = at + 0.3;
      const span = Math.max(1, len - 0.6);
      for (const x of parts) {
        const d = (span * x.length) / total;
        lines.push(`Dialogue: 0,${clock(t)},${clock(t + d)},Voice,,0,0,0,,${x}`);
        t += d;
      }
    }
    at += len;
  }
  const header = [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 2", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
    // black, bold, no box: a thin white edge keeps it readable over the grey footer and the map, and is not a background
    "Style: Voice,DejaVu Sans,34,&H00000000,&H00000000,&H00FFFFFF,&H00000000,-1,0,0,0,100,100,0,0,1,3,0,2,120,120,64,1",
    "", "[Events]", "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
  ];
  const ass = join(out, "voice_script.ass");
  writeFileSync(ass, header.concat(lines).join("\n") + "\n");
  const withText = join(out, `${video}_script.mp4`);
  // run from the output folder so the file name needs no escaping
  const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", final, "-vf", "ass=voice_script.ass", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", withText], { encoding: "utf8", cwd: out });
  if (r.status !== 0) {
    console.warn(`the on-screen-script video was not made (this ffmpeg has no ass/libass filter?): ${String(r.stderr || r.error).split("\n")[0]}`);
    return;
  }
  console.log(`${withText}  (the same video with the voice text on screen)`);
}

/**
 * The script as a table (Screen | Box | Voice), one row per shot, for reading. It is GENERATED from script.md, which
 * stays the only place to edit: change a word there and run `table` again.
 */
function table() {
  const cell = (t) => String(t ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
  const rows = [];
  for (const s of script) {
    const screen = [`**${s.id} · ${s.title}**`];
    if (s.card) {
      const c = s.card;
      screen.push(`Card (${c.layout ?? "cover"}): ${[c.kicker, c.title, c.sub].filter(Boolean).join(" / ")}`);
      for (const [k, label] of [["people", ""], ["contact", "Contact: "], ["lab", ""], ["corner", ""]]) for (const r of c[k] ?? []) screen.push(label + r.filter(Boolean).join(": "));
    }
    if (s.screen) screen.push(s.screen);
    if (s.needs.length) screen.push(`Needs: ${s.needs.join(", ")}`);
    if (s.check) screen.push(`TO CHECK: ${s.check}`);
    const boxes = s.boxes.map((b) => (b.title ? `**${b.title}**<br>` : "") + cell(b.text)).join("<br><br>");
    const voice = s.voice ? `${cell(s.voice)}<br><br>(${Math.round(s.voiceSec)} s, ${s.words} words)` : "";
    rows.push(`| ${screen.map(cell).join("<br>")} | ${boxes} | ${voice} |`);
  }
  const head = `# ${video} - script as a table\n\n**Generated from \`${video}/script.md\` by \`build ${video} table\`. Do not edit this file: edit script.md and run the command again.**\n\n`;
  const body = ["| Screen | Box | Voice |", "|---|---|---|", ...rows].join("\n");
  const total = script.reduce((a, s) => a + s.voiceSec, 0);
  const file = join(out, "script_table.md");
  writeFileSync(file, `${head}${body}\n\nVoice: ${mmss(total)} (${script.reduce((a, s) => a + s.words, 0)} words).\n`);
  console.log(`${file}  (${script.length} shots)`);
}

/**
 * The cover card of this video (P01), saved as a picture: out/<video>/thumbnail.png. It is drawn by the same code the recording
 * uses, from the same script.md, so the thumbnail and the first frame of the video are the same image. It needs the app running
 * (the card prints the logos from the app's /public). DEMO_SCALE sets its size (1.3333333 gives 2560x1440).
 */
async function thumbnail() {
  let lib;
  try { lib = await import("./lib.mjs"); } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
    console.error("Playwright is not installed: npm i --no-save playwright && npx playwright install chromium");
    process.exit(1);
  }
  const first = script[0];
  if (!first?.card) { console.error(`${video}: the first shot (${first?.id}) has no **Card:**`); process.exit(1); }
  const raw = join(out, "raw", "thumbnail");
  mkdirSync(raw, { recursive: true });
  const d = await lib.openDemo({ base, outDir: raw });
  try {
    const shown = d.card(first.card, 6000); // the card fades in over half a second; the logos must have loaded
    await d.pause(2800);
    const file = join(out, "thumbnail.png");
    await d.page.screenshot({ path: file });
    await shown;
    console.log(`${file}`);
  } finally {
    await Promise.race([d.finish().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
  }
}

/**
 * The captions as an .srt file, for viewers who watch muted. Each shot's voice is cut into short pieces (as the
 * on-screen script is) and spread over the shot. The times come from the recorded clips; before anything is recorded
 * they come from the planned lengths in script.md, and the command says so.
 */
function srt() {
  const have = (s) => existsSync(join(clips, `${s.id}.mp4`));
  const recorded = script.every(have);
  if (!recorded && script.some((s) => s.length == null)) {
    console.error("not every shot is recorded, and script.md gives no **Length:** to plan from: record first");
    process.exit(1);
  }
  const stamp = (t) => {
    const ms = Math.round(t * 1000), p = (n, w = 2) => String(n).padStart(w, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  // one caption is at most two lines of about 42 characters
  const two = (x) => {
    if (x.length <= 42) return x;
    const mid = x.length / 2, cuts = [...x.matchAll(/\s+/g)].map((m) => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    return cuts.length ? `${x.slice(0, cuts[0])}\n${x.slice(cuts[0]).trim()}` : x;
  };
  let at = 0, n = 0;
  const cues = [];
  for (const s of script) {
    const len = recorded ? durationOf(join(clips, `${s.id}.mp4`)) : s.length;
    if (s.voice) {
      const parts = pieces(s.voice, 84);
      const total = parts.reduce((a, x) => a + x.length, 0);
      // the voice starts 0.3 s into the shot and runs at its own pace; a shot longer than its voice ends in silence
      const span = Math.min(Math.max(1, len - 0.6), s.voiceSec + 0.8);
      let t = at + 0.3;
      for (const x of parts) {
        const d = (span * x.length) / total;
        cues.push(`${++n}\n${stamp(t)} --> ${stamp(t + d)}\n${two(x)}\n`);
        t += d;
      }
    }
    at += len;
  }
  const file = join(out, `${video}.srt`);
  writeFileSync(file, cues.join("\n"));
  console.log(`${file}  (${n} captions over ${mmss(at)}, ${recorded ? "timed from the recorded clips" : "timed from the PLANNED lengths: run it again after recording"})`);
}

function voice() {
  const lines = [];
  script.filter((s) => s.voice).forEach((s, i) => lines.push(`[Voice ${String(i + 1).padStart(2, "0")}]\n${s.voice}\n`));
  writeFileSync(join(out, "voice_script.txt"), lines.join("\n"));
  console.log(`${join(out, "voice_script.txt")}  (${lines.length} voice parts)`);
}

if (cmd === "list") list();
else if (cmd === "record") await record(rest.length ? rest : ["all"]);
else if (cmd === "assemble") assemble();
else if (cmd === "voice") voice();
else if (cmd === "table") table();
else if (cmd === "thumbnail") await thumbnail();
else if (cmd === "srt") srt();
else { console.error(`unknown command ${cmd}`); process.exit(2); }
