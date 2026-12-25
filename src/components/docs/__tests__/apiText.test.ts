// The pages about the API and the Python library explain every address, field, right,
// error and function there is, and nothing that does not exist.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ERROR_TEXT,
  FIELD_TEXT,
  LIBRARY_WHEEL,
  PYTHON_FUNCTIONS,
  ROUTE_GROUPS,
  ROUTE_TEXT,
  SCOPE_TEXT,
  fieldFacts,
} from "../apiText";
import { API_BODIES, API_ERRORS, API_ROUTES, type ApiField } from "../generated/policy.generated";

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");
const sorted = (x: Iterable<string>) => [...x].sort();

describe("the API pages and the gateway", () => {
  const handlers = API_ROUTES.map((r) => r.handler);

  it("explains every address once, and no other", () => {
    expect(handlers.length).toBeGreaterThan(20);
    expect(sorted(Object.keys(ROUTE_TEXT))).toEqual(sorted(handlers));
    expect(sorted(ROUTE_GROUPS.flatMap((g) => g.routes))).toEqual(sorted(handlers));
  });

  it("explains every field of every request, and no other", () => {
    const names = (fields: ApiField[], parent = ""): string[] =>
      fields.flatMap((f) => [`${parent}${f.name}`, ...(f.of ? names(f.of, `${parent}${f.name}.`) : [])]);
    expect(sorted(Object.keys(FIELD_TEXT))).toEqual(sorted(Object.keys(API_BODIES)));
    for (const [body, fields] of Object.entries(API_BODIES)) {
      expect(sorted(Object.keys(FIELD_TEXT[body])), body).toEqual(sorted(names(fields)));
    }
    // …and every body belongs to an address.
    const used = API_ROUTES.flatMap((r) => (r.body ? [r.body] : []));
    expect(sorted(new Set(used))).toEqual(sorted(Object.keys(API_BODIES)));
  });

  it("reads a field's facts as a planner would say them", () => {
    const field = (body: string, name: string) => API_BODIES[body].find((f) => f.name === name)!;
    expect(fieldFacts(field("ScenarioCreate", "name"))).toBe("text, up to 200 characters, required");
    expect(fieldFacts(field("ScenarioCreate", "replications"))).toBe("whole number, 1 to 200, otherwise 10");
    expect(fieldFacts(field("ScenarioCreate", "crn"))).toBe("true or false, otherwise true");
    expect(fieldFacts(field("RunCreate", "scenario_id"))).toBe("id, required");
    const family = field("PoliciesPut", "overrides").of!.find((f) => f.name === "family")!;
    expect(fieldFacts(family)).toMatch(/^one of sourcing · inventory · .*, required$/);
  });

  it("explains every error code, and no other", () => {
    expect(API_ERRORS.length).toBeGreaterThan(30);
    expect(sorted(Object.keys(ERROR_TEXT))).toEqual(sorted(API_ERRORS.map((e) => e.code)));
    // A message the gateway only passes on is written here, and only such a one.
    for (const e of API_ERRORS) expect(Boolean(ERROR_TEXT[e.code].says), e.code).toBe(e.message === null);
  });

  it("explains the rights of the dialog, in its order", () => {
    const screen = read("src", "pages", "DeveloperApi.tsx");
    const list = /const SCOPES[^=]*= \[([\s\S]*?)\n\];/.exec(screen)?.[1] ?? "";
    const ids = [...list.matchAll(/\bid: '([^']+)'/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    expect(Object.keys(SCOPE_TEXT)).toEqual(ids);
    for (const r of API_ROUTES) if (r.scope) expect(ids, r.path).toContain(r.scope);
  });
});

describe("the Python page and the package", () => {
  const init = read("python", "suresuite", "__init__.py");
  const client = read("python", "suresuite", "client.py");

  /** The functions `import suresuite as ss` offers: lower-case names, so no classes or constants. */
  const functions = [
    ...[...init.matchAll(/from \.(?:client|local) import \([^\n]*\n([\s\S]*?)\n\)/g)].flatMap((m) => m[1].match(/\w+/g) ?? []),
    ...[...init.matchAll(/^def (\w+)\(/gm)].map((m) => m[1]),
  ].filter((n) => /^[a-z]/.test(n) && !n.startsWith("_"));

  /** The client's methods. The four that only pass a request on are left out. */
  const klass = /\nclass SuReSuite:\n([\s\S]*?)\n(?=\S)/.exec(client)?.[1] ?? "";
  const methods = [...klass.matchAll(/^ {4}def (\w+)\(/gm)]
    .map((m) => m[1])
    .filter((n) => !n.startsWith("_") && !["get", "post", "put", "list_all"].includes(n));

  it("lists every function, and no other", () => {
    expect(functions.length).toBeGreaterThan(20);
    expect(methods.length).toBeGreaterThan(20);
    const listed = PYTHON_FUNCTIONS.flatMap((g) => Object.keys(g.items));
    expect(sorted(listed)).toEqual(sorted([...functions.map((n) => `ss.${n}`), ...methods.map((n) => `api.${n}`)]));
  });

  it("uses only functions that exist, on every page", () => {
    const bodies = join(ROOT, "src", "components", "docs", "bodies");
    const known = new Set([...functions, ...methods, "DEFAULT_BASE_URL"]);
    let seen = 0;
    for (const file of readdirSync(bodies).filter((f) => f.endsWith(".tsx"))) {
      const page = read("src", "components", "docs", "bodies", file);
      if (!page.includes("import suresuite as ss")) continue;
      for (const [, name] of page.matchAll(/\b(?:ss|api)\.([A-Za-z_]+)/g)) {
        seen += 1;
        expect(known.has(name), `${file} names ${name}, which the package does not have`).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("names the package file this site serves", () => {
    const wheels = readdirSync(join(ROOT, "public", "python")).filter((f) => f.endsWith(".whl"));
    expect(wheels).toEqual([LIBRARY_WHEEL]);
    expect(LIBRARY_WHEEL).toContain(`-${/__version__ = "([^"]+)"/.exec(init)?.[1]}-`);
  });
});
