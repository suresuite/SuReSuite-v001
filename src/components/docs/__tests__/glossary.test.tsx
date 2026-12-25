// The glossary is the page every other page points a new word at. Two things
// break it quietly: an address used twice (the link lands on the wrong word)
// and a section the assistant cannot read whole. Its knowledge file keeps the
// first 1 400 characters of a section (`platformKnowledge.test.tsx`), so the
// words after that cut are words it answers from general training.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it } from "vitest";
import Glossary from "../bodies/Glossary";
import { DOCS_INDEX } from "../generated/docsIndex.generated";
import { searchPages, searchSections } from "../registry";

const html = renderToStaticMarkup(
  createElement(StaticRouter, { location: "/docs/glossary" }, createElement(Glossary)),
);
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, "'").replace(/\s+/g, " ").trim();

describe("the glossary", () => {
  it("gives every word one address", () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(80);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  // The search box compares titles, summaries, search words and section titles,
  // not the text of a page. A word that is explained only here is therefore
  // found only if it stands among this page's search words.
  it("is found by typing any of its words into the search box", () => {
    const sections = Object.fromEntries(Object.entries(DOCS_INDEX).map(([slug, page]) => [slug, page.sections]));
    const terms = [...html.matchAll(/<dt[^>]*><span id="[^"]+"[^>]*>([\s\S]*?)<\/span><\/dt>/g)].map((m) => plain(m[1]));
    expect(terms.length).toBeGreaterThan(80);
    expect(terms.filter((t) => !searchPages(t).length && !searchSections(t, sections).length)).toEqual([]);
  });

  it("keeps every section short enough to be read whole by the assistant", () => {
    const sections = html.split(/(?=<h2 id=")/).slice(1);
    const long = sections
      .map((s) => [s.match(/^<h2 id="([^"]+)"/)![1], plain(s.replace(/^<h2[\s\S]*?<\/h2>/, "")).length] as const)
      .filter(([, n]) => n > 1400);
    expect(long).toEqual([]);
  });
});
