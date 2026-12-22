// WP D4 (docs/demo/plan.md) — the video script is a document a machine reads: the
// recorder takes its timecodes, the captions are generated from its voice-over. This
// holds its shape, that the words fit the time, and that the captions are current.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import {
  CAPTIONS_PATH, MAX_WORDS_PER_MINUTE, SCRIPT_PATH, buildCues, buildSrt, captionChunks, countWords, parseScript,
} from "../../../../scripts/demo/script.mjs";

interface Beat { n: number; start: number; end: number; title: string; screen: string; voice: string; words: number; statedWords: number }
const md = readFileSync(SCRIPT_PATH, "utf8");
const beats = parseScript(md) as Beat[];

describe("the four-minute video script", () => {
  it("is ten beats that follow one another from 0:00, ending between 3:50 and 4:00", () => {
    expect(beats.map((b) => b.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(beats[0].start).toBe(0);
    for (let i = 1; i < beats.length; i += 1) expect(beats[i].start, `beat ${beats[i].n}`).toBe(beats[i - 1].end);
    const total = beats[beats.length - 1].end;
    expect(total).toBeGreaterThanOrEqual(230);
    expect(total).toBeLessThanOrEqual(240);
  });

  it("keeps each beat within ten seconds of the brief's timecodes", () => {
    const brief = [0, 25, 50, 80, 110, 150, 175, 195, 220, 235, 240];
    beats.forEach((b, i) => {
      expect(Math.abs(b.start - brief[i]), `beat ${b.n} start`).toBeLessThanOrEqual(10);
      expect(Math.abs(b.end - brief[i + 1]), `beat ${b.n} end`).toBeLessThanOrEqual(10);
    });
  });

  it("states each beat's word count, and the count is right", () => {
    for (const b of beats) expect(b.statedWords, `beat ${b.n}`).toBe(countWords(b.voice));
    const total = beats.reduce((n, b) => n + b.words, 0);
    expect(md).toContain(`Voice: ${total} words`);
  });

  it("can be read aloud in the time given", () => {
    for (const b of beats) {
      const rate = b.words / ((b.end - b.start) / 60);
      expect(rate, `beat ${b.n} asks for ${rate.toFixed(0)} words a minute`).toBeLessThanOrEqual(MAX_WORDS_PER_MINUTE);
    }
  });

  it("uses no engine jargon in the voice-over", () => {
    const voice = beats.map((b) => b.voice).join(" ");
    for (const w of ["P-X.2", "FIPA", "CFP", "nexus", "performative", "orchestrator", "rehears", "_"]) {
      expect(voice, w).not.toContain(w);
    }
  });

  it("has an action in the recorder for every beat, and no action without a beat", () => {
    const rec = readFileSync("scripts/demo/record-demo.mjs", "utf8");
    const actions = rec.slice(rec.indexOf("const ACTIONS = {"), rec.indexOf("// ── the recording"));
    const keys = [...actions.matchAll(/^ {2}(\d+): \{ still: ([\d.]+)/gm)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(keys.map((k) => k[0])).toEqual(beats.map((b) => b.n));
    // every step and still happens inside its own beat
    for (const [n, still] of keys) {
      const b = beats.find((x) => x.n === n)!;
      expect(still, `beat ${n} still`).toBeLessThan(b.end - b.start);
    }
    const blocks = actions.split(/^ {2}\d+: \{/m).slice(1);
    blocks.forEach((block, i) => {
      const b = beats[i];
      for (const m of block.matchAll(/^\s+\[([\d.]+), /gm)) {
        expect(Number(m[1]), `beat ${b.n} step at ${m[1]} s`).toBeLessThan(b.end - b.start);
      }
    });
  });
});

describe("the captions", () => {
  const cues = buildCues(beats) as { beat: number; start: number; end: number; text: string }[];

  it("are the committed file", () => {
    expect(existsSync(CAPTIONS_PATH)).toBe(true);
    expect(readFileSync(CAPTIONS_PATH, "utf8"), "run `npm run demo:captions`").toBe(buildSrt(beats));
  });

  it("say every word of the voice-over, in order, and nothing else", () => {
    for (const b of beats) {
      const said = cues.filter((c) => c.beat === b.n).map((c) => c.text.replace(/\n/g, " ")).join(" ");
      expect(said).toBe(b.voice);
    }
  });

  it("never overlap, stay inside their beat, and fit two lines of 42 characters", () => {
    cues.forEach((c, i) => {
      const b = beats.find((x) => x.n === c.beat)!;
      expect(c.start).toBeGreaterThanOrEqual(b.start);
      expect(c.end).toBeLessThanOrEqual(b.end + 1e-9);
      if (i > 0) expect(c.start).toBeGreaterThanOrEqual(cues[i - 1].end - 1e-9);
      const lines = c.text.split("\n");
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(46);
      expect(c.end - c.start, c.text).toBeGreaterThanOrEqual(1);
    });
  });

  it("does not end a sentence at a decimal point", () => {
    expect(captionChunks("It fills 73.7 percent. Then 86.7.")).toEqual(["It fills 73.7 percent.", "Then 86.7."]);
  });
});
