// The presenter's deck: node make_deck.cjs <clips-dir> <images-dir> <out.pptx>; then add_clips.py puts the clips in.
const path = require("path"), pptxgen = require("pptxgenjs");
const [, , clips, images, out] = process.argv;
const fs = require("fs"), JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));
/** pptxgenjs always writes the Office colours: put the colours of THEME into the file. */
async function applyTheme(file, theme) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file)), part = "ppt/theme/theme1.xml";
  const colours = Object.entries(theme.colors).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join("");
  zip.file(part, (await zip.file(part).async("string")).replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, `<a:clrScheme name="${theme.name}">${colours}</a:clrScheme>`));
  for (const n of Object.keys(zip.files)) if (zip.files[n].dir) delete zip.files[n];
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}
const T = require("./slides.json"), img = (f) => path.join(images, f);
const THEME = { name: "SuReSuite video", headFontFace: "Arial", bodyFontFace: "Arial", colors: { dk1: "171717", lt1: "FFFFFF", dk2: "404040", lt2: "F2F2F2", accent1: "0F8A8F", accent2: "BF2330", accent3: "7C3AED", accent4: "737373", accent5: "A3A3A3", accent6: "D4D4D4", hlink: "0F8A8F", folHlink: "0F8A8F" } };
(async () => {
  const p = new pptxgen(), C = p.SchemeColor; p.layout = "LAYOUT_WIDE"; p.theme = { headFontFace: "Arial", bodyFontFace: "Arial" }; p.title = "SuReSuite, AAMAS 2027 demonstration video"; p.author = "Phu Nguyen";
  const ph = (name, type, x, y, w, h, o) => ({ placeholder: { options: { name, type, x, y, w, h, margin: 0, align: "left", ...o }, text: "" } });
  p.defineSlideMaster({ title: "Speaker", background: { color: C.text1 }, objects: [ph("title", "title", 0.7, 1.7, 6.6, 1.1, { fontSize: 54, bold: true, color: C.background1, valign: "bottom" }), ph("body", "body", 0.7, 3.05, 6.3, 1.5, { fontSize: 24, color: C.background1, valign: "top" })] });
  p.defineSlideMaster({ title: "Content", background: { color: C.background1 }, objects: [ph("title", "title", 0.6, 0.55, 4.6, 1.5, { fontSize: 36, bold: true, color: C.text1, valign: "top" })] });
  p.defineSlideMaster({ title: "Clip", background: { color: C.text1 }, objects: [] });
  const txt = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, ...o });
  p.addSection({ title: "Introduction" }); p.addSection({ title: "Use cases" }); p.addSection({ title: "LLM and closing" });
  let s = p.addSlide({ masterName: "Speaker", sectionTitle: "Introduction" });
  s.addText("SuReSuite", { placeholder: "title" }); s.addText("A co-simulation platform for supply chain resilience, with planning agents and controlled LLMs", { placeholder: "body" });
  txt(s, "Phu Nguyen", { x: 0.7, y: 5.2, w: 6, h: 0.4, fontSize: 20, bold: true, color: C.background1 });
  txt(s, "Berlin School of Economics and Law", { x: 0.7, y: 5.62, w: 6, h: 0.35, fontSize: 16, color: C.accent6 });
  s.addImage({ path: img("photo.jpeg"), x: 7.9, y: 1.4, w: 4.7, h: 4.7, altText: "Phu Nguyen", objectName: "Photo (the camera covers it)" });
  s.addNotes("CAMERA: large, over the photo. 25 seconds.\n\n" + T.intro);
  s = p.addSlide({ masterName: "Content", sectionTitle: "Introduction" });
  s.addText("Agents plan, simulation checks", { placeholder: "title" });
  [["7", "planning agents for the focal plant"], ["2", "options: rule-based, or with LLM advisors"], ["1", "simulation check for every LLM proposal"]].forEach(([n, t], i) => {
    txt(s, n, { x: 0.6, y: 2.6 + i * 0.95, w: 0.7, h: 0.7, fontSize: 40, bold: true, color: C.accent1, valign: "middle" }); txt(s, t, { x: 1.35, y: 2.6 + i * 0.95, w: 3.7, h: 0.7, fontSize: 18, color: C.text1, valign: "middle" }); });
  s.addImage({ path: img("architecture.png"), x: 5.75, y: 0.45, w: 7.12, h: 6.6, altText: "Architecture of SuReSuite: user and LLM assistant, LLM advisors with the simulation check, the agent team, the simulation engine and platform governance", objectName: "Architecture" });
  s.addNotes("CAMERA: small, bottom left. 30 seconds.\n\n" + T.tech);
  for (const id of ["uc1", "uc2", "uc3"]) {
    const m = require(path.resolve(clips, `${id}.json`)); s = p.addSlide({ masterName: "Clip", sectionTitle: "Use cases" });
    s.addNotes(`CAMERA: off. The clip starts by itself (if not, click it). Speak along with the picture; it is ${Math.round(m.at(-1).to)} seconds.\n\n` + m.map((b) => `[${Math.floor(b.from / 60)}:${String(Math.floor(b.from % 60)).padStart(2, "0")}] ${b.voice}`).join("\n\n"));
  }
  s = p.addSlide({ masterName: "Content", sectionTitle: "LLM and closing" });
  s.addText("Ask Project Intelligence", { placeholder: "title" });
  s.addShape(p.ShapeType.roundRect, { x: 0.6, y: 2.4, w: 4.5, h: 1.9, rectRadius: 0.12, fill: { color: C.background2 }, objectName: "Question" });
  txt(s, "Why did financial control refuse the extra microcontrollers in week 24?", { x: 0.85, y: 2.55, w: 4.0, h: 1.6, fontSize: 20, color: C.text1, valign: "middle" });
  s.addShape(p.ShapeType.rect, { x: 5.6, y: 0.55, w: 7.15, h: 6.4, fill: { color: C.background2 }, line: { color: C.accent5, width: 1.5, dashType: "dash" }, objectName: "REPLACE: screen recording" });
  txt(s, "REPLACE THIS BOX\nInsert your screen recording of Project Intelligence\n(Insert > Screen Recording, about 25 seconds)", { x: 6.0, y: 2.9, w: 6.35, h: 1.7, fontSize: 18, color: C.accent2, align: "center", valign: "middle", objectName: "REPLACE: note" });
  s.addNotes("CAMERA: off. 30 seconds. Say the last two sentences only if the answer on screen says the same.\n\n" + T.pi);
  s = p.addSlide({ masterName: "Speaker", sectionTitle: "LLM and closing" });
  s.addText("Try it yourself", { placeholder: "title" }); s.addText("Define your own disruption, and check every decision of the agents", { placeholder: "body" });
  txt(s, "www.suresuite.de/control-tower", { x: 0.7, y: 4.7, w: 6.5, h: 0.4, fontSize: 20, bold: true, color: C.background1 });
  s.addShape(p.ShapeType.roundRect, { x: 0.7, y: 5.65, w: 6.7, h: 1.05, rectRadius: 0.08, fill: { color: C.background1 }, objectName: "Logo panel" });
  s.addImage({ path: img("fmx.png"), x: 0.9, y: 5.89, w: 1.68, h: 0.57, altText: "euroFMX" });
  s.addImage({ path: img("eu.png"), x: 2.8, y: 5.89, w: 0.855, h: 0.57, altText: "European Union emblem" });
  txt(s, "Funded by the European Union", { x: 3.75, y: 5.89, w: 1.25, h: 0.57, fontSize: 11, bold: true, color: C.text1, valign: "middle" });
  s.addImage({ path: img("hwr.png"), x: 5.1, y: 5.95, w: 2.02, h: 0.45, altText: "HWR Berlin" });
  s.addImage({ path: img("photo.jpeg"), x: 7.9, y: 1.4, w: 4.7, h: 4.7, altText: "Phu Nguyen", objectName: "Photo (the camera covers it)" });
  s.addNotes("CAMERA: large, over the photo. 20 seconds.\n\n" + T.close);
  await p.writeFile({ fileName: out }); await applyTheme(out, THEME);
})();
