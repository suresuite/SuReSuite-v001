// Reads a video's script.md into shots.
//
// A shot is a `### P05 · Title` heading followed by `**Key:** value` lines. See the top of
// product_level/script.md for the keys. The text lives only in that file; the recording reads it from
// here, so changing a word never means touching code.
import { readFileSync } from "node:fs";

export const WORDS_PER_SECOND = 2.4;

export function parseScript(path) {
  const text = readFileSync(path, "utf8");
  const shots = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const h = raw.match(/^###\s+([A-Z]+\d+[A-Z]?)\s+·\s+(.*)$/);
    if (h) {
      cur = { id: h[1], title: h[2].trim(), screen: "", card: null, boxes: [], needs: [], voice: "" };
      shots.push(cur);
      continue;
    }
    if (!cur) continue;
    const kv = raw.match(/^\*\*(Screen|Box|Card|Needs|Voice|People|Contact|Lab|Corner|Layout|Acknowledge|TO CHECK):\*\*\s*(.*)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    const v = value.trim();
    if (key === "Screen") cur.screen = v;
    else if (key === "TO CHECK") cur.check = v;
    else if (key === "Voice") cur.voice = v;
    else if (key === "Needs") cur.needs = v.split(/[,\s]+/).filter(Boolean);
    else if (key === "Card") {
      const [kicker, title, sub] = v.split("|").map((x) => x.trim());
      cur.card = { ...(cur.card ?? {}), kicker, title, sub };
    } else if (key === "Acknowledge") {
      cur.card = { ...(cur.card ?? {}), ack: v }; // the acknowledgement printed on the closing slide
    } else if (key === "Layout") {
      cur.card = { ...(cur.card ?? {}), layout: v }; // "cover" (the red opening card) or "slide" (the closing slide)
    } else if (["People", "Contact", "Lab", "Corner"].includes(key)) {
      // the details printed on a title card: People "Role | Name", Contact "Name | email", Lab "Name | address", Corner "Label | Name"
      cur.card ??= {};
      (cur.card[key.toLowerCase()] ??= []).push(v.split("|").map((x) => x.trim()));
    } else if (key === "Box") {
      const i = v.indexOf("|");
      const nl = (t) => t.replace(/\\n/g, "\n"); // a literal \n in script.md is a line break in the box
      cur.boxes.push(i < 0 ? { title: "", text: nl(v) } : { title: v.slice(0, i).trim(), text: nl(v.slice(i + 1).trim()) });
    }
  }
  for (const s of shots) {
    s.words = s.voice ? s.voice.split(/\s+/).length : 0;
    s.voiceSec = s.words / WORDS_PER_SECOND;
    if (/[—–]/.test(s.voice + s.boxes.map((b) => b.title + b.text).join(" "))) {
      console.warn(`warning: ${s.id} has an em dash in its text; boxes use a hyphen`);
    }
  }
  return shots;
}
