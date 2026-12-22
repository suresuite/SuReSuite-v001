// The video script, parsed: docs/demo/video-script.md is the single source for the
// beats' timecodes and the voice-over; this module reads it for the recorder
// (record-demo.mjs), writes the captions, and is what the tests check.
//
//   node scripts/demo/script.mjs            write docs/demo/video-captions.srt
//   node scripts/demo/script.mjs --check    fail if the captions are out of date
//   node scripts/demo/script.mjs --list     the beats, with words and speaking rate
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SCRIPT_PATH = join(ROOT, "docs", "demo", "video-script.md");
export const CAPTIONS_PATH = join(ROOT, "docs", "demo", "video-captions.srt");

/** Speaking rate the script is written for, and the most a beat may ask of a voice. */
export const WORDS_PER_MINUTE = 150;
export const MAX_WORDS_PER_MINUTE = 160;

const seconds = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
export const countWords = (text) => text.trim().split(/\s+/).filter(Boolean).length;

/** The beats of a script: [{ n, start, end, title, screen, voice, words, statedWords }]. */
export function parseScript(md) {
  const beats = [];
  const parts = md.split(/^## Beat /m).slice(1);
  for (const part of parts) {
    const head = /^(\d+) · (\d+:\d{2})[–-](\d+:\d{2}) · (.+)$/m.exec(part);
    const screen = /^\*\*Screen:\*\* (.+)$/m.exec(part);
    const voice = /^\*\*Voice \((\d+) words\):\*\* (.+)$/m.exec(part);
    if (!head || !screen || !voice) throw new Error(`video-script.md: beat "${part.slice(0, 40)}" is not in the documented format`);
    beats.push({
      n: Number(head[1]), start: seconds(head[2]), end: seconds(head[3]), title: head[4].trim(),
      screen: screen[1].trim(), voice: voice[2].trim(), words: countWords(voice[2]), statedWords: Number(voice[1]),
    });
  }
  return beats;
}

export function readBeats() {
  return parseScript(readFileSync(SCRIPT_PATH, "utf8"));
}

/** A beat's voice-over as caption cues: whole sentences, split at a clause when a
 *  sentence is longer than two lines of 42 characters. */
export function captionChunks(voice, maxChars = 84) {
  const out = [];
  // A sentence ends at . ? ! followed by a space and a capital: "73.7" is not an end.
  for (const sentence of voice.split(/(?<=[.?!])\s+(?=[A-Z])/)) {
    let rest = sentence.trim();
    while (rest.length > maxChars) {
      const window = rest.slice(0, maxChars + 1);
      let cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf(": "), window.lastIndexOf("; "));
      cut = cut > maxChars * 0.4 ? cut + 1 : window.lastIndexOf(" ");
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  // A cue of one or two words flashes by: join it to the next when both fit.
  for (let i = 0; i < out.length - 1; i += 1) {
    if (countWords(out[i]) < 3 && out[i].length + 1 + out[i + 1].length <= maxChars) {
      out.splice(i, 2, `${out[i]} ${out[i + 1]}`);
      i -= 1;
    }
  }
  return out;
}

/** Break a cue into at most two balanced lines. */
function twoLines(text, max = 42) {
  if (text.length <= max) return text;
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  }
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

const stamp = (t) => {
  const ms = Math.round(t * 1000);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

/** The cues of the whole video: each beat's chunks share the beat's time by their words. */
export function buildCues(beats) {
  const cues = [];
  for (const b of beats) {
    const chunks = captionChunks(b.voice);
    const total = chunks.reduce((n, c) => n + countWords(c), 0);
    // The voice runs at the script's rate from the beat's start; what is left of the
    // beat is silence, so a caption never stays up after its words are spoken.
    const spoken = Math.min(b.end - b.start, (total / WORDS_PER_MINUTE) * 60);
    let t = b.start;
    for (const c of chunks) {
      const d = (countWords(c) / total) * spoken;
      cues.push({ beat: b.n, start: t, end: t + d, text: twoLines(c) });
      t += d;
    }
  }
  return cues;
}

export function buildSrt(beats) {
  return buildCues(beats).map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join("\n");
}

function main() {
  const beats = readBeats();
  const srt = buildSrt(beats);
  if (process.argv.includes("--list")) {
    for (const b of beats) {
      const rate = Math.round(b.words / ((b.end - b.start) / 60));
      console.log(`${String(b.n).padStart(2)}  ${stamp(b.start).slice(3, 8)}–${stamp(b.end).slice(3, 8)}  ${String(b.words).padStart(3)} words  ${rate} wpm  ${b.title}`);
    }
    console.log(`    total ${beats.at(-1).end}s, ${beats.reduce((n, b) => n + b.words, 0)} words`);
    return 0;
  }
  if (process.argv.includes("--check")) {
    if (!existsSync(CAPTIONS_PATH) || readFileSync(CAPTIONS_PATH, "utf8") !== srt) {
      console.error("\u2717 docs/demo/video-captions.srt is stale: run `npm run demo:captions`");
      return 1;
    }
    console.log("\u2713 docs/demo/video-captions.srt matches the script");
    return 0;
  }
  writeFileSync(CAPTIONS_PATH, srt);
  console.log(`wrote docs/demo/video-captions.srt (${buildCues(beats).length} cues)`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main());
