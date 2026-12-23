// Reads a video's script.md into shots.
//
// A shot is a `### P05 · Title` heading followed by `**Key:** value` lines. See the top of
// product_level/script.md for the keys. The text lives only in that file; the recording reads it from
// here, so changing a word never means touching code.
//
// A video that tells a story in chapters (control_tower) adds, BEFORE its first shot:
//   **Tracker:** The problem · 1 Prepare · 2 Sense · ...     the chapters, in order
//   **Score label:** Orders delivered on time                the words beside the score
//   **Week label:** Week {n} of the quarter                  how the week is written under the tracker
// and, per shot:
//   **Chapter:** 2 Sense          which chapter is filled in the tracker (none: no tracker, score or goal)
//   **Week:** 22                  the week under the tracker; `22 -> 28` when the shot moves it
//   **Goal:** ...                 the chapter's purpose, shown for 3 seconds under the tracker
//   **Score:** 93.0 % -> 97.3 %   the score top left; the second value is set by the shot when the result is shown
//   **Badge:** Finance | follows fixed rules      an agent's job title and its kind, drawn beside its message
//   **Length:** 12                the planned length of the shot in seconds (never shorter than its voice)
//   **Label:** key | text         a named text of a drawn card (the network picture)
//   **Row:** Who | text           a row of a drawn card (the use-case card, a news report)
import { readFileSync } from "node:fs";

export const WORDS_PER_SECOND = 2.4;

const KEYS = "Screen|Box|Card|Needs|Voice|People|Contact|Lab|Corner|Layout|Acknowledge|TO CHECK|Chapter|Week|Goal|Score|Badge|Length|Label|Row|Tracker|Score label|Week label";
const arrow = (v) => v.split("->").map((x) => x.trim()).filter(Boolean);

export function parseScript(path) {
  const text = readFileSync(path, "utf8");
  const shots = [];
  const meta = { tracker: [], scoreLabel: "", weekLabel: "Week {n}" };
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const h = raw.match(/^###\s+([A-Z]+\d+[A-Z]?)\s+·\s+(.*)$/);
    if (h) {
      cur = { id: h[1], title: h[2].trim(), screen: "", card: null, boxes: [], needs: [], voice: "", chapter: null, week: [], goal: "", score: [], badges: [], length: null };
      shots.push(cur);
      continue;
    }
    const kv = raw.match(new RegExp(`^\\*\\*(${KEYS}):\\*\\*\\s*(.*)$`));
    if (!kv) continue;
    const [, key, value] = kv;
    const v = value.trim();
    if (key === "Tracker") { meta.tracker = v.split("·").map((x) => x.trim()).filter(Boolean); continue; }
    if (key === "Score label") { meta.scoreLabel = v; continue; }
    if (key === "Week label") { meta.weekLabel = v; continue; }
    if (!cur) continue;
    if (key === "Screen") cur.screen = v;
    else if (key === "TO CHECK") cur.check = v;
    else if (key === "Voice") cur.voice = v;
    else if (key === "Needs") cur.needs = v.split(/[,\s]+/).filter(Boolean);
    else if (key === "Chapter") cur.chapter = v;
    else if (key === "Week") cur.week = arrow(v);
    else if (key === "Goal") cur.goal = v;
    else if (key === "Score") cur.score = arrow(v);
    else if (key === "Length") cur.length = Number(v);
    else if (key === "Badge") {
      const [name, kind] = v.split("|").map((x) => x.trim());
      cur.badges.push({ name, kind: kind ?? "" });
    } else if (key === "Card") {
      const [kicker, title, sub] = v.split("|").map((x) => x.trim());
      cur.card = { ...(cur.card ?? {}), kicker, title, sub };
    } else if (key === "Acknowledge") {
      cur.card = { ...(cur.card ?? {}), ack: v }; // the acknowledgement printed on the closing slide
    } else if (key === "Layout") {
      cur.card = { ...(cur.card ?? {}), layout: v }; // "cover", "slide" (the closing slide), "network", "rows"
    } else if (key === "Label") {
      const i = v.indexOf("|");
      cur.card ??= {};
      (cur.card.labels ??= {})[v.slice(0, i).trim()] = v.slice(i + 1).trim();
    } else if (["People", "Contact", "Lab", "Corner", "Row"].includes(key)) {
      // the details printed on a title card: People "Role | Name", Contact "Name | email", Lab "Name | address", Corner "Label | Name"
      cur.card ??= {};
      const name = key === "Row" ? "rows" : key.toLowerCase();
      (cur.card[name] ??= []).push(v.split("|").map((x) => x.trim()));
    } else if (key === "Box") {
      const i = v.indexOf("|");
      const nl = (t) => t.replace(/\\n/g, "\n"); // a literal \n in script.md is a line break in the box
      cur.boxes.push(i < 0 ? { title: "", text: nl(v) } : { title: v.slice(0, i).trim(), text: nl(v.slice(i + 1).trim()) });
    }
  }
  for (const s of shots) {
    s.words = s.voice ? s.voice.split(/\s+/).length : 0;
    s.voiceSec = s.words / WORDS_PER_SECOND;
    const shown = [s.voice, s.goal, ...s.boxes.map((b) => b.title + b.text), ...s.badges.map((b) => b.name + b.kind)].join(" ");
    if (/[—–]/.test(shown)) console.warn(`warning: ${s.id} has an em dash in its text; boxes use a hyphen`);
    if (s.chapter && !meta.tracker.includes(s.chapter)) console.warn(`warning: ${s.id} is in chapter "${s.chapter}", which the **Tracker:** line does not list`);
    if (s.length != null && s.voiceSec > s.length) console.warn(`warning: ${s.id} is planned at ${s.length} s but its voice runs ${s.voiceSec.toFixed(1)} s; a shot is never shorter than its voice`);
  }
  shots.meta = meta;
  return shots;
}

/** Every text of a shot that a viewer reads or hears: the voice, the boxes, the card and the overlays. */
export function shotTexts(s) {
  const c = s.card ?? {};
  return [
    s.voice, s.goal, ...s.week, ...s.score,
    ...s.boxes.flatMap((b) => [b.title, b.text]),
    ...s.badges.flatMap((b) => [b.name, b.kind]),
    c.kicker, c.title, c.sub, ...Object.values(c.labels ?? {}), ...(c.rows ?? []).flat(),
  ].filter(Boolean);
}
