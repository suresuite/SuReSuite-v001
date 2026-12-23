#!/usr/bin/env node
// docs/demo/claims.md, read by a machine: every number the video and the paper
// state, resolved against the file that supports it.
//
//   node scripts/demo/claims.mjs            print every claim with the value found
//   node scripts/demo/claims.mjs --check    exit 1 if a claim's number is not its path's
//
// A claim is one table row: | id | sentence | says | source | path | as |
//   source  study | trace | replay | llm | sentinel   (the committed JSON files below)
//   path    a.b[key=value].c — a selector must match exactly one element; or two
//           paths joined by " - " or " / "
//   as      how the value becomes the words in `says`: steps joined by " > "
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CLAIMS_PATH = join(ROOT, "docs", "demo", "claims.md");
export const SOURCES = {
  study: "docs/research/control-tower.json",
  trace: "docs/research/control-tower-trace.json",
  replay: "docs/research/control-tower-replay.json",
  // the LLM agents' recorded answers (examples until a model is recorded: the file says `"fixture": true`)
  llm: "docs/research/control-tower-llm-decisions.json",
  // the alert the Disruption Sentinel files from the three fictional reports (eval/demo_sentinel_moment_test.ts)
  sentinel: "scripts/demo/review-harness/data/sentinel.json",
};

const WORDS = { 2: "two", 3: "three", 4: "four", 5: "five", 8: "eight", 12: "twelve", 16: "sixteen", 80: "eighty" };

/** The steps an `as` column may use. Each takes the value so far and returns the next. */
export const STEPS = {
  x100: (v) => v * 100,
  minus1: (v) => v - 1,
  neg: (v) => -v,
  one_minus: (v) => 1 - v,
  round: (v) => Math.round(v),
  "1dp": (v) => v.toFixed(1),
  "2dp": (v) => v.toFixed(2),
  int: (v) => Math.round(v).toLocaleString("en-GB"),
  text: (v) => String(v),
  words: (v) => { if (!(v in WORDS)) throw new Error(`no word for ${v}`); return WORDS[v]; },
  count: (v) => (Array.isArray(v) ? v.length : Object.keys(v).length),
  // the engine writes a plan test's scores as a Python dict in a string
  scores: (v) => Object.fromEntries([...String(v).matchAll(/'(\w+)': ([\d.]+)/g)].map((m) => [m[1], Number(m[2])])),
};
/** Steps with an argument: `field(aggressive)`, `above(0.25)`, `if(true)`. */
const ARG_STEPS = {
  field: (v, a) => v[a],
  prefix: (v, a) => `${a} ${v}`,
  // a comparison claim ("more than a quarter"): the value must be above the bound
  above: (v, a) => { if (!(v > Number(a))) throw new Error(`${v} is not above ${a}`); return null; },
  at_least: (v, a) => { if (!(v >= Number(a))) throw new Error(`${v} is below ${a}`); return null; },
  // a yes/no claim ("identical", "too small to be sure"): the flag must be this
  if: (v, a) => { if (String(v) !== a) throw new Error(`flag is ${v}, the sentence needs ${a}`); return null; },
};

export function parseClaims(md) {
  const claims = [];
  for (const row of md.split("\n")) {
    const m = /^\| (V-[A-Z]\d[A-Z]?\.\d+|[PR]\d+\.\d+) \| (.+) \| (.+) \| (study|trace|replay|llm|sentinel) \| `(.+)` \| `(.+)` \|$/.exec(row.trim());
    if (m) claims.push({ id: m[1], sentence: m[2].trim(), says: m[3].trim(), source: m[4], path: m[5], as: m[6] });
  }
  return claims;
}

function walk(root, path) {
  let cur = root;
  // a.b[k=v,k2=v2].c  — keys in a selector may be dotted (decision.action=buffer)
  for (const part of path.match(/[^.[\]]+(?:\[[^\]]+\])?/g) ?? []) {
    const m = /^([^[]+)(?:\[(.+)\])?$/.exec(part);
    cur = cur?.[m[1]];
    if (cur === undefined) throw new Error(`"${m[1]}" is not there (in ${path})`);
    if (m[2]) {
      const conds = m[2].split(",").map((c) => c.split("="));
      const hits = cur.filter((el) => conds.every(([k, v]) => String(k.split("/").reduce((o, kk) => o?.[kk], el)) === v));
      if (hits.length !== 1) throw new Error(`[${m[2]}] matches ${hits.length} elements, not one (in ${path})`);
      [cur] = hits;
    }
  }
  return cur;
}

export function resolve(sources, claim) {
  const data = sources[claim.source];
  const two = / (-|\/) /.exec(claim.path);
  let value;
  if (two) {
    const [a, b] = claim.path.split(two[0]).map((p) => walk(data, p.trim()));
    value = two[1] === "-" ? a - b : a / b;
  } else {
    value = walk(data, claim.path);
  }
  for (const step of claim.as.split(" > ")) {
    const arg = /^(\w+)\((.*)\)$/.exec(step);
    if (arg) {
      if (!ARG_STEPS[arg[1]]) throw new Error(`unknown step ${step}`);
      value = ARG_STEPS[arg[1]](value, arg[2]);
    } else {
      if (!STEPS[step]) throw new Error(`unknown step ${step}`);
      value = STEPS[step](value);
    }
  }
  return value;
}

/** One claim, checked: what the path gives, and whether the sentence says it. */
export function checkClaim(sources, claim) {
  try {
    const found = resolve(sources, claim);
    if (!claim.sentence.includes(claim.says)) return { ok: false, found, why: `the sentence does not contain "${claim.says}"` };
    // a comparison or flag step returns null: it passed by not throwing
    if (found !== null && String(found) !== claim.says) return { ok: false, found, why: `the path gives ${found}, the claim says ${claim.says}` };
    return { ok: true, found };
  } catch (e) {
    return { ok: false, found: undefined, why: e.message };
  }
}

export function loadSources() {
  return Object.fromEntries(Object.entries(SOURCES).map(([k, p]) => [k, JSON.parse(readFileSync(join(ROOT, p), "utf8"))]));
}

function main() {
  const claims = parseClaims(readFileSync(CLAIMS_PATH, "utf8"));
  const sources = loadSources();
  let bad = 0;
  for (const c of claims) {
    const r = checkClaim(sources, c);
    if (!r.ok) bad += 1;
    if (!r.ok || !process.argv.includes("--check")) {
      console.log(`${r.ok ? "\u2713" : "\u2717"} ${c.id.padEnd(6)} ${c.says.padEnd(12)} ${c.source}:${c.path}${r.ok ? "" : `  — ${r.why}`}`);
    }
  }
  console.log(`${bad ? "\u2717" : "\u2713"} ${claims.length - bad} of ${claims.length} claims match their source`);
  return bad ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main());
