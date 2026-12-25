// applyTheme(file, theme): what pptxgenjs cannot write. The colours of the theme (it always writes the Office colours),
// and in charts the labels on one line and the coloured points before the labels, in the order of the file format.
const fs = require("fs"), JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));
module.exports = async function applyTheme(file, theme) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file)), part = "ppt/theme/theme1.xml";
  const colours = Object.entries(theme.colors).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join("");
  zip.file(part, (await zip.file(part).async("string")).replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, `<a:clrScheme name="${theme.name}">${colours}</a:clrScheme>`));
  for (const n of Object.keys(zip.files)) {
    if (/^ppt\/charts\/chart\d+\.xml$/.test(n)) zip.file(n, (await zip.file(n).async("string")).replace(/<c:dLbls>[\s\S]*?<\/c:dLbls>/g, (x) => x.replace("<a:bodyPr/>", '<a:bodyPr wrap="none"/>')).replace(/(<c:dLbls>(?:(?!<\/c:ser>)[\s\S])*?<\/c:dLbls>)(\s*(?:<c:dPt>(?:(?!<\/c:dPt>)[\s\S])*<\/c:dPt>\s*)+)/g, "$2$1"));
  }
  for (const n of Object.keys(zip.files)) if (zip.files[n].dir) delete zip.files[n];
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
};
