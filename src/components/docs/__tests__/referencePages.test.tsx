// The reference pages are generated, so a wrong rule in one of them is wrong a
// thousand times. Three were, until WP 5.2l:
//
//   · "All tables" told readers that a second upload "adds the rows twice" on
//     two tables no upload fills, and said nothing on the one where it is true.
//   · It and the field index called every column of the node list and of the two
//     deep-tier files "not uploaded" / "internal", because they tested the
//     contract's CSV header, which those three do not have (§4 D56).
//   · "Units & conventions" said to write a holding cost of 20% as 20. The
//     upload refuses that.
//
// And the descriptions carried work-package numbers and defect codes. Those are
// for the people who maintain the contract: they belong in a sidecar's `note`,
// which the generated files under docs/data/tables print and the manual does not.

import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it } from "vitest";
import AllTables from "../bodies/AllTables";
import FieldIndex from "../bodies/FieldIndex";
import WhereANumberCameFrom from "../bodies/WhereANumberCameFrom";
import { TIERS } from "../generated/dataModel.generated";
import { REFERENCE_TABLES } from "../generated/reference.generated";
import { DIRECT_UPLOADS, typed, UPLOAD_ROUTES, uploadAssetFor } from "../tableFacts";
import { TIER_TEXT } from "../tierText";

const render = (Body: ComponentType) =>
  renderToStaticMarkup(createElement(StaticRouter, { location: "/docs" }, createElement(Body)));
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&quot;/g, "'").replace(/&gt;/g, ">").replace(/\s+/g, " ");

const allTables = render(AllTables);
/** One table's section of the page. */
const sectionHtml = (table: string) => {
  const from = allTables.indexOf(`<h2 id="${table}"`);
  expect(from, `no section for ${table}`).toBeGreaterThan(-1);
  return allTables.slice(from, allTables.indexOf("<h2 id=", from + 5));
};
const section = (table: string) => text(sectionHtml(table));
const hasUpload = (table: string) => {
  const asset = uploadAssetFor(REFERENCE_TABLES.find((t) => t.table === table)!);
  return Boolean(asset && UPLOAD_ROUTES[asset.id]);
};

describe("the coloured dots of the policy grid", () => {
  it("are named in words, in the colour the grid draws", () => {
    const word: Record<string, string> = {
      "#14b8c4": "blue-green", "#e0930b": "orange", "#7c3aed": "violet", "#bf2330": "red", "#111111": "black", "#d4d4d4": "grey",
    };
    const rows = [...render(WhereANumberCameFrom).matchAll(
      /background:(#[0-9a-f]{6})"><\/span><span>[^<]+<span[^>]*>\(([^)]+)\)/gi,
    )].map(([, hex, name]) => [hex.toLowerCase(), name]);
    expect(rows.length).toBeGreaterThan(7);
    for (const [hex, name] of rows) expect(name, hex).toBe(word[hex]);
  });
});

describe("the reference pages", () => {
  it("print no internal code in a description", () => {
    const code = /§|\bWP\s?\d|\bD\d{1,3}\b|PLAN\.md|CLAUDE\.md|\b[GI]\d{1,2}\b|\d{14}|\.(?:sql|py|tsx?)\b|rehearsal|blueprint/;
    const found = REFERENCE_TABLES.flatMap((t) => [
      ...(code.test(t.grain) ? [t.table] : []),
      ...t.columns
        .filter((c) => [c.meaning, c.validate, c.unit].some((x) => x && code.test(x)))
        .map((c) => `${t.table}.${c.name}`),
    ]);
    expect(found, "move the reference into the sidecar's `note`").toEqual([]);
  });

  it("say what a second upload does on a table an upload fills, and nowhere else", () => {
    for (const t of REFERENCE_TABLES) {
      const says = /upload panel fills this table/.test(section(t.table));
      expect(says, t.table).toBe(hasUpload(t.table));
    }
    expect(section("network_edges")).toContain("adds every connection a second time");
    expect(section("products")).toContain("replaces the first one");
  });

  it("mark the columns of a file, also of the three files without a header mapping", () => {
    for (const t of REFERENCE_TABLES) {
      // The mark opens its own line; a description may use the same words.
      const marks = sectionHtml(t.table).match(/>in your file/g)?.length ?? 0;
      expect(marks, t.table).toBe(hasUpload(t.table) ? typed(t).length : 0);
    }
    const index = render(FieldIndex);
    for (const [table, { required }] of Object.entries(DIRECT_UPLOADS)) {
      const slug = { node_list: "node-list", network_nodes: "deep-tier-nodes", network_edges: "deep-tier-edges" }[table];
      expect(index).toContain(`href="/docs/${slug}#${required[0]}"`);
    }
  });

  it("have a plain title for every tier, and no title for a tier that is gone", () => {
    expect(Object.keys(TIER_TEXT).sort()).toEqual(TIERS.map((t) => t.tier).sort());
  });

  it("tell the truth about shares: every one is 0 to 1, except the promised fill rate", () => {
    const uploaded = REFERENCE_TABLES.filter((t) => hasUpload(t.table)).flatMap((t) =>
      typed(t).map((c) => ({ name: c.name, unit: c.unit ?? "", validate: c.validate ?? "" })),
    );
    expect(uploaded.find((c) => c.name === "holding_cost_pct")!.validate).toMatch(/0.*1/);
    expect(uploaded.filter((c) => /per ?cent/i.test(c.unit)).map((c) => c.name)).toEqual(["sla_fill_floor_pct"]);
    expect(uploaded.find((c) => c.name === "sla_fill_floor_pct")!.validate).toMatch(/100/);
  });
});
