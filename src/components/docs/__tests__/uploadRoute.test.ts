// What the manual says about uploading, compared with the code that uploads.
//
// `tableFacts.ts` declares two facts no sidecar carries: which tab of the upload
// panel takes a file, and which columns the three uploads outside the ingestion
// contract accept (§4 D56). A declaration nothing compares goes stale the day
// somebody renames a tab, and a planner is then sent to a tab that is not there.
// So each one is read back here out of the code it describes.
//
// The last two suites hold the other pair of texts a planner relies on: the
// first line of every template, and the sentence that says what a column accepts.

import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { INGEST_DATASETS } from "../../../../supabase/functions/_shared/ingestSpec.generated";
import { UPLOAD_ASSETS } from "../generated/policy.generated";
import { DIRECT_UPLOADS, UPLOAD_ROUTES } from "../tableFacts";

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");
const wizard = read("src", "components", "UploadWizard.tsx");

const templateOf = (id: string) => UPLOAD_ASSETS.find((a) => a.id === id)?.templateFile ?? null;
const header = (file: string) =>
  read("public", file.replace(/^\//, "")).replace(/^\uFEFF/, "").split(/\r?\n/)[0].split(",");

describe("where the panel offers each file", () => {
  // The tabs, as the panel declares them.
  const declared = [...wizard.matchAll(/\{ id: '([a-z_-]+)', name: '([^']+)' \}/g)];
  const tabs = declared.map((m) => m[2]);
  // The choices inside a tab: the text of every radio label.
  const choices = [...wizard.matchAll(/<Label htmlFor="(?:im|format)-[a-z]+"[^>]*>\s*([^<]+?)\s*<\/Label>/g)].map((m) => m[1]);

  it("found the tabs and the choices it is about to compare with", () => {
    expect(tabs).toEqual(["BOM", "Inbound", "Outbound", "Item Master", "Node List", "Deep Tier Network"]);
    expect(choices).toHaveLength(6);
  });

  it("has an answer for every dataset the panel declares, and for no other", () => {
    expect(Object.keys(UPLOAD_ROUTES).sort()).toEqual(UPLOAD_ASSETS.map((a) => a.id).sort());
  });

  it.each(Object.entries(UPLOAD_ROUTES))("%s", (id, route) => {
    if (route === null) {
      // No tab: `getSelectedTemplate` turns the open tab into a dataset, and none
      // of its branches for a tab that exists names this one. (Two branches are
      // for tabs the panel no longer has, so naming alone proves nothing.)
      const picker = /const getSelectedTemplate = \(\) => \{([\s\S]*?)\n {2}\};/.exec(wizard)?.[1] ?? "";
      const branches = [...picker.matchAll(/selectedDataset === '([a-z0-9_-]+)'\) \{([^}]*)\}/g)];
      expect(branches.length, "getSelectedTemplate was not found").toBeGreaterThan(5);
      const open = branches.filter((b) => declared.some((d) => d[1] === b[1]));
      expect(open.map((b) => b[2]).join(), `${id} has a tab now: give it a route`).not.toContain(id);
      return;
    }
    expect(tabs).toContain(route.tab);
    if (route.choose) {
      expect(choices.some((c) => c.startsWith(`${route.choose} (`)), `no choice "${route.choose}"`).toBe(true);
    }
  });
});

describe("the three uploads outside the ingestion contract", () => {
  const MIGRATIONS = join(ROOT, "supabase", "migrations");
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();

  /** The body of a function as the newest migration defines it. */
  function latest(fn: string): string {
    const start = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\(`, "i");
    for (const f of [...files].reverse()) {
      const sql = readFileSync(join(MIGRATIONS, f), "utf8");
      const at = sql.search(start);
      if (at < 0) continue;
      const tag = /AS (\$[a-z]*\$)/i.exec(sql.slice(at))![1];
      const open = sql.indexOf(tag, at) + tag.length;
      return sql.slice(open, sql.indexOf(tag, open));
    }
    throw new Error(`${fn} is defined in no migration`);
  }

  const columnsRead = (fn: string) =>
    new Set([...latest(fn).matchAll(/\b(?:r|row_item)->>'([a-z_]+)'/g)].map((m) => m[1]));

  it.each([
    ["network_nodes", "bulk_insert_network_nodes"],
    ["network_edges", "bulk_insert_network_edges"],
  ])("%s: the columns are the ones the database stores and the template offers", (table, fn) => {
    const said = [...DIRECT_UPLOADS[table].required, ...DIRECT_UPLOADS[table].optional].sort();
    expect([...columnsRead(fn)].sort()).toEqual(said);
    expect(header(templateOf(table)!).sort()).toEqual(said);
  });

  it("node_list: the columns are the ones the database stores", () => {
    const said = [...DIRECT_UPLOADS.node_list.required, ...DIRECT_UPLOADS.node_list.optional].sort();
    // `plant_name` is read as well, but the project sets it; a planner never types it.
    expect([...columnsRead("upload_node_list_data")].filter((c) => c !== "plant_name").sort()).toEqual(said);
  });

  it("the JSON example has the two lists the upload asks for, with columns it stores", () => {
    const example = JSON.parse(read("public", templateOf("deep_tier_json")!.replace(/^\//, "")));
    for (const [list, table] of [["nodes", "network_nodes"], ["edges", "network_edges"]] as const) {
      expect(Array.isArray(example[list]) && example[list].length > 0, `no "${list}" list`).toBe(true);
      const allowed = new Set([...DIRECT_UPLOADS[table].required, ...DIRECT_UPLOADS[table].optional]);
      for (const row of example[list]) {
        for (const key of Object.keys(row)) expect(allowed.has(key), `${list}: "${key}" is stored nowhere`).toBe(true);
        for (const key of DIRECT_UPLOADS[table].required) expect(row[key], `${list}: no "${key}"`).toBeTruthy();
      }
    }
  });
});

describe("every CSV template offers every column of its file", () => {
  const described = UPLOAD_ASSETS.filter((a) => a.templateFile?.endsWith(".csv") && a.id in INGEST_DATASETS);

  it("compares the eleven files the contract describes", () => {
    expect(described).toHaveLength(11);
  });

  it.each(described.map((a) => [a.id, a.templateFile!]))("%s", (id, file) => {
    expect(existsSync(join(ROOT, "public", file.replace(/^\//, "")))).toBe(true);
    expect(header(file).sort()).toEqual(INGEST_DATASETS[id].columns.map((c) => c.csvHeader).sort());
  });
});

describe("what a column accepts, in words and as the upload checks it", () => {
  // The page and the upload's own message both print `validate`; `rule` is what
  // refuses the row. The two are typed separately in the sidecar, so a changed
  // limit could leave the old sentence standing.
  const columns = Object.entries(INGEST_DATASETS).flatMap(([id, d]) =>
    d.columns.map((c) => [`${id}.${c.csvHeader}`, c] as const),
  );

  it("reads the columns it is about to check", () => {
    expect(columns.length).toBeGreaterThan(70);
  });

  it.each(columns)("%s", (_name, c) => {
    const says = c.validate ?? "";
    expect(says, "no sentence").not.toBe("");
    const { rule } = c;
    if (rule.kind === "numeric" || rule.kind === "integer") {
      const from = rule.min !== undefined && rule.max !== undefined ? `from ${rule.min} to ${rule.max}` : null;
      if (from) expect(says).toContain(from);
      else if (rule.min !== undefined) expect(says).toContain(`${rule.min} or more`);
      if (rule.exclusive_min !== undefined) expect(says).toContain(`above ${rule.exclusive_min}`);
      if (rule.max !== undefined) expect(says).toContain(`to ${rule.max}`);
      if (rule.warn_at_or_below !== undefined) expect(says).toContain("with a warning");
      if (rule.kind === "integer") expect(says).toContain("whole number");
    }
    if (rule.kind === "enum") for (const v of rule.values ?? []) expect(says).toContain(v);
    if (rule.kind === "date") expect(says).toContain("YYYY-MM-DD");
    if (rule.kind === "text") expect(says.includes("may not be blank")).toBe(rule.blank === "reject");
  });
});
