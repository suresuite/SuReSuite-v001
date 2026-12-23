// WP D5 (docs/demo/plan.md) — a number the video or the paper states is a claim, and a
// claim has an owner: a path into one of the three committed result files. This fails
// when the value at a path is not what the sentence says, when the video says or shows a number
// no row covers, and when a paper figure no longer matches the study it is drawn from.
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CLAIMS_PATH, checkClaim, loadSources, parseClaims, resolve } from "../../../../scripts/demo/claims.mjs";
import { parseScript, shotTexts } from "../../../../scripts/demo_video/scriptfile.mjs";
import { ARM_NAMES, FIGURES_DIR, actSpans, buildFigures } from "../../../../scripts/demo/paper-figures.mjs";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { ARM_WORDS, study } from "@/lib/sim/demoStory";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { CHAPTER_LINE } from "@/lib/sim/storyChapters";
import { KIND_WORDS } from "@/lib/sim/agentKinds";

interface Claim { id: string; sentence: string; says: string; source: string; path: string; as: string }
interface Shot {
  id: string; voice: string; voiceSec: number; length: number | null; chapter: string | null; goal: string | null;
  week: string[]; score: string[]; badges: { name: string; kind: string }[]; boxes: { title: string; text: string }[];
}
type Script = Shot[] & { meta: { tracker: string[]; scoreLabel: string } };

const claims = parseClaims(readFileSync(CLAIMS_PATH, "utf8")) as Claim[];
const sources = loadSources() as Record<string, unknown>;
const VIDEO_SCRIPT = join(__dirname, "../../../../scripts/demo_video/control_tower/script.md");
const shots = parseScript(VIDEO_SCRIPT) as Script;
const texts = (s: Shot) => shotTexts(s) as string[];
/** The numbers a text states. The demo project's names carry no digit; the pattern is kept for ids such as "R1" or "P2". */
const numbersIn = (text: string) =>
  [...text.replace(/\b(Customer R\d|R\d|P\d)\b/g, "").matchAll(/\d[\d,.]*\d|\d/g)].map((m) => m[0].replace(/[.,]$/, ""));

describe("docs/demo/claims.md", () => {
  it("has rows for the video, the paper and the replay, with unique ids", () => {
    expect(claims.filter((c) => c.id.startsWith("V")).length).toBeGreaterThan(40);
    expect(claims.filter((c) => c.id.startsWith("P")).length).toBeGreaterThan(40);
    expect(claims.filter((c) => c.id.startsWith("R")).length).toBeGreaterThan(2);
    expect(new Set(claims.map((c) => c.id)).size).toBe(claims.length);
    // every table row of the three sections parsed: none was skipped for its shape
    const rows = readFileSync(CLAIMS_PATH, "utf8").split("\n").filter((l) => /^\| (V-|[PR]\d)/.test(l));
    expect(rows.length).toBe(claims.length);
  });

  it.each(claims.map((c) => [c.id, c] as const))("%s says what its path holds", (_id, c) => {
    const r = checkClaim(sources, c) as { ok: boolean; why?: string };
    expect(r.why ?? "", `${c.sentence}`).toBe("");
    expect(r.ok).toBe(true);
  });

  it("fails when a number differs from its path (the check is not vacuous)", () => {
    const c = claims.find((x) => x.says === "119,896" && x.id.startsWith("V-E2"))!;
    expect(c.says).toBe("119,896");
    const moved = JSON.parse(JSON.stringify(sources)) as { study: { end_to_end: { vs_static: { net_revenue: { mean: number } } } } };
    moved.study.end_to_end.vs_static.net_revenue.mean += 1;
    expect((checkClaim(moved, c) as { ok: boolean }).ok).toBe(false);
    // …and when the sentence is edited without its row
    expect((checkClaim(sources, { ...c, sentence: c.sentence.replace("119,896", "120,000") }) as { ok: boolean }).ok).toBe(false);
    // …and when a selector stops matching exactly one element
    expect(() => resolve(sources, { ...c, path: "ladder[key=nobody].fill.mean" })).toThrow(/matches 0/);
  });
});

describe("the video's numbers", () => {
  const video = claims.filter((c) => c.id.startsWith("V-"));
  const shotOf = (c: Claim) => c.id.slice(2).split(".")[0];
  /** What is wrong with the numbers of these shots, given these claims: nothing, when the video matches the study. */
  const uncovered = (list: Shot[], rows: Claim[]) => {
    const bad: string[] = [];
    for (const s of list) {
      const mine = rows.filter((c) => shotOf(c) === s.id);
      for (const tok of new Set(texts(s).flatMap(numbersIn))) {
        if (!mine.some((c) => numbersIn(c.says).includes(tok))) bad.push(`${s.id} states ${tok}`);
      }
    }
    return bad;
  };

  it("quotes the script word for word", () => {
    for (const c of video) {
      const shot = shots.find((s) => s.id === shotOf(c));
      expect(shot, `${c.id} names a shot the script does not have`).toBeDefined();
      const lines = texts(shot!).flatMap((t) => t.split("\n"));
      expect(lines.some((l) => l.includes(c.sentence)), `${c.id} is not a line of shot ${shot!.id}: ${c.sentence}`).toBe(true);
    }
  });

  it("leaves no number in a voice, a box, a card or the band without a claim", () => {
    expect(uncovered(shots, video)).toEqual([]);
  });

  it("fails when the script states a number the study does not (the check is not vacuous)", () => {
    const p1 = shots.find((s) => s.id === "P1")!;
    const moved = { ...p1, voice: p1.voice.replace("75.8", "76.1") };
    expect(moved.voice).not.toBe(p1.voice);
    expect(uncovered([moved], video)).toEqual(["P1 states 76.1"]);
    // ...and a score in the band is checked as the voice is
    const e1 = shots.find((s) => s.id === "E1")!;
    expect(uncovered([{ ...e1, score: ["100.0 %", "99.9 %"] }], video)).toEqual(["E1 states 99.9"]);
  });

  it("writes numbers as digits, never as words (scripts/demo_video/README.md)", () => {
    const WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|sixteen|eighty)\b/i;
    for (const s of shots) for (const t of texts(s)) expect(WORDS.test(t), `${s.id}: "${t}"`).toBe(false);
  });
});

describe("the video's chapters", () => {
  it("names the chapters as the story screen's tracker does", () => {
    expect(shots.meta.tracker.join(" \u00b7 ")).toBe(CHAPTER_LINE);
  });

  it("shows the score as the study's ladder, in order, and never lets it fall", () => {
    const shown = shots.flatMap((s) => s.score).filter((v) => v !== "-");
    const steps = shown.filter((v, i) => v !== shown[i - 1]);
    const pct = (key: string) => `${(study.ladder.find((l) => l.key === key)!.fill.mean * 100).toFixed(1)} %`;
    // every step from the earlier agents on, in the ladder's order. A step that fills the same orders as the
    // one above it ("+ Prepare", and testing plans first, in this study) shows as no move of the score.
    const ladder = ["static", "agents_v1", "prepare", "internal", "revenue", "tower"].map(pct);
    expect(steps).toEqual(ladder.filter((v, i) => v !== ladder[i - 1]));
    expect(steps.length).toBeGreaterThan(2);
    // a shot starts at the score the shot before it ended on
    const withScore = shots.filter((s) => s.score.length);
    withScore.slice(1).forEach((s, i) => {
      const before = withScore[i].score.at(-1)!;
      if (s.id !== "A1") expect(s.score[0], `${s.id} starts at another score than ${withScore[i].id} ended on`).toBe(before);
    });
  });

  it("gives every chapter one goal line, at its first shot, and every shot inside a chapter a place in the tracker", () => {
    const inChapters = shots.filter((s) => s.chapter);
    for (const s of inChapters) expect(shots.meta.tracker).toContain(s.chapter);
    for (const chapter of shots.meta.tracker) {
      const mine = inChapters.filter((s) => s.chapter === chapter);
      expect(mine.length, chapter).toBeGreaterThan(0);
      expect(mine[0].goal, `${chapter} has no goal line on ${mine[0].id}`).toBeTruthy();
      expect(mine.slice(1).filter((s) => s.goal).map((s) => s.id)).toEqual([]);
    }
  });

  it("says an agent's kind in the words the product uses", () => {
    const kinds = new Set(Object.values(KIND_WORDS));
    for (const s of shots) for (const b of s.badges) expect(kinds.has(b.kind), `${s.id}: ${b.kind}`).toBe(true);
  });

  it("runs 3:50 to 4:00, and no shot is shorter than its voice", () => {
    const total = shots.reduce((a, s) => a + (s.length ?? 0), 0);
    expect(total).toBeGreaterThanOrEqual(230);
    expect(total).toBeLessThanOrEqual(240);
    for (const s of shots) expect(s.length!, `${s.id}: voice ${s.voiceSec.toFixed(1)} s`).toBeGreaterThanOrEqual(s.voiceSec);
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
    for (const says of ["75.8 %", "97.1 %", "\u20ac546,886", "+\u20ac119,896"]) expect(ladder.svg).toContain(says);
    for (const says of ["92.4 %", "\u20ac5,000", "+\u20ac136"]) expect(budget.svg).toContain(says);
    const moved = JSON.parse(JSON.stringify(study)) as typeof study;
    moved.ladder[6].fill.mean = 0.5;
    expect((buildFigures(moved) as { svg: string }[])[0].svg).toContain("50.0 %");
  });
});
