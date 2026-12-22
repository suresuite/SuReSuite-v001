// WP D5 (docs/demo/plan.md) — a number the video or the paper states is a claim, and a
// claim has an owner: a path into one of the three committed result files. This fails
// when the value at a path is not what the sentence says, when the video says a number
// no row covers, and when a paper figure no longer matches the study it is drawn from.
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CLAIMS_PATH, checkClaim, loadSources, parseClaims, resolve } from "../../../../scripts/demo/claims.mjs";
import { SCRIPT_PATH, parseScript } from "../../../../scripts/demo/script.mjs";
import { ARM_NAMES, FIGURES_DIR, actSpans, buildFigures } from "../../../../scripts/demo/paper-figures.mjs";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { ARM_WORDS, study } from "@/lib/sim/demoStory";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";

interface Claim { id: string; sentence: string; says: string; source: string; path: string; as: string }
interface Beat { n: number; voice: string }

const claims = parseClaims(readFileSync(CLAIMS_PATH, "utf8")) as Claim[];
const sources = loadSources() as Record<string, unknown>;
const beats = parseScript(readFileSync(SCRIPT_PATH, "utf8")) as Beat[];

describe("docs/demo/claims.md", () => {
  it("has rows for the video, the paper and the replay, with unique ids", () => {
    expect(claims.filter((c) => c.id.startsWith("V")).length).toBeGreaterThan(40);
    expect(claims.filter((c) => c.id.startsWith("P")).length).toBeGreaterThan(40);
    expect(claims.filter((c) => c.id.startsWith("R")).length).toBeGreaterThan(2);
    expect(new Set(claims.map((c) => c.id)).size).toBe(claims.length);
    // every table row of the three sections parsed: none was skipped for its shape
    const rows = readFileSync(CLAIMS_PATH, "utf8").split("\n").filter((l) => /^\| [VPR]\d/.test(l));
    expect(rows.length).toBe(claims.length);
  });

  it.each(claims.map((c) => [c.id, c] as const))("%s says what its path holds", (_id, c) => {
    const r = checkClaim(sources, c) as { ok: boolean; why?: string };
    expect(r.why ?? "", `${c.sentence}`).toBe("");
    expect(r.ok).toBe(true);
  });

  it("fails when a number differs from its path (the check is not vacuous)", () => {
    const c = claims.find((x) => x.id === "V8.6")!;
    expect(c.says).toBe("83,813");
    const moved = JSON.parse(JSON.stringify(sources)) as { study: { end_to_end: { vs_static: { net_revenue: { mean: number } } } } };
    moved.study.end_to_end.vs_static.net_revenue.mean += 1;
    expect((checkClaim(moved, c) as { ok: boolean }).ok).toBe(false);
    // …and when the sentence is edited without its row
    expect((checkClaim(sources, { ...c, sentence: c.sentence.replace("83,813", "84,000") }) as { ok: boolean }).ok).toBe(false);
    // …and when a selector stops matching exactly one element
    expect(() => resolve(sources, { ...c, path: "ladder[key=nobody].fill.mean" })).toThrow(/matches 0/);
  });
});

describe("the video's numbers", () => {
  const video = claims.filter((c) => c.id.startsWith("V"));
  const beatOf = (c: Claim) => Number(c.id.slice(1).split(".")[0]);

  it("quotes the script word for word", () => {
    for (const c of video) {
      const beat = beats.find((b) => b.n === beatOf(c))!;
      expect(beat.voice, `${c.id} is not a sentence of beat ${beat.n}`).toContain(c.sentence);
    }
  });

  it("leaves no number in the voice-over without a claim", () => {
    // digits, and the number words a count is spoken as ("a quarter of", not "the coming
    // quarter"); "step two" and "all four
    // steps" name the story's structure and are not measurements
    const WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|twelve|sixteen|eighty|a quarter(?= of))\b/gi;
    for (const b of beats) {
      const mine = video.filter((c) => beatOf(c) === b.n);
      const spoken = b.voice.replace(/\b[Ss]tep (one|two|three|four)\b/g, "").replace(/all four steps/g, "");
      const numbers = [...spoken.matchAll(/\d[\d,.]*\d|\d/g)].map((m) => m[0].replace(/[.,]$/, ""));
      const words = [...spoken.matchAll(WORDS)].map((m) => m[0].toLowerCase());
      for (const tok of [...numbers, ...words]) {
        const covered = mine.some((c) => c.says.includes(tok) && c.sentence.includes(tok));
        expect(covered, `beat ${b.n} says "${tok}" and no claim covers it`).toBe(true);
      }
    }
  });
});

describe("the paper's figures", () => {
  it("are the committed files, drawn from the study", () => {
    for (const f of buildFigures(study) as { file: string; svg: string }[]) {
      const path = join(FIGURES_DIR, f.file);
      expect(existsSync(path), f.file).toBe(true);
      expect(readFileSync(path, "utf8"), `${f.file}: run \`npm run demo:figures\``).toBe(f.svg);
    }
  });

  it("name the plans and the steps as the story screen does", () => {
    for (const [key, name] of Object.entries(ARM_NAMES)) expect(name).toBe(ARM_WORDS[key as keyof typeof ARM_WORDS].name);
    const spans = actSpans(study) as { title: string; when: string }[];
    expect(spans.map((s) => s.when)).toEqual(STORY_ACTS.map((a) => a.when));
    STORY_ACTS.forEach((a, i) => expect(spans[i].title).toContain(a.title.replace("The rule: ", "")));
  });

  it("print the study's numbers, not typed ones", () => {
    const [ladder, budget] = buildFigures(study) as { svg: string }[];
    for (const says of ["73.7 %", "99.8 %", "\u20ac334,070", "+\u20ac83,813"]) expect(ladder.svg).toContain(says);
    for (const says of ["97.3 %", "94.1 %", "+\u20ac10,973"]) expect(budget.svg).toContain(says);
    const moved = JSON.parse(JSON.stringify(study)) as typeof study;
    moved.ladder[6].fill.mean = 0.5;
    expect((buildFigures(moved) as { svg: string }[])[0].svg).toContain("50.0 %");
  });
});
