// The three pages about connectors say that no connector can be used. The day the
// connector is published that sentence is wrong, and nothing on the pages would notice.
// So this test reads the register of functions that are not deployed.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getPage } from "../registry";

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

describe("the pages about connectors", () => {
  it("may say that the connector cannot be used only as long as that is true", () => {
    const register = read("scripts", "data-contract", "coverage.yaml");
    const notDeployed = register.slice(register.indexOf("functions_not_deployed:"));
    expect(
      /^\s*- fn: erp-sync-orbit-mrp\s*$/m.test(notDeployed),
      "erp-sync-orbit-mrp has left the list of functions that are not deployed. Rewrite " +
        "connecting-erp, reviewing-a-sync and csv-vs-connector: they say that no sync works.",
    ).toBe(true);
    expect(read(".github", "workflows", "supabase-functions.yml")).not.toMatch(/functions deploy erp-sync-orbit-mrp/);
    for (const slug of ["connecting-erp", "reviewing-a-sync", "csv-vs-connector"]) {
      expect(getPage(slug)?.summary, slug).toMatch(/cannot|No sync works yet/);
    }
  });

  it("quotes the message of the button as the button prints it", () => {
    const panel = read("src", "components", "erp", "ErpConnectionsPanel.tsx");
    const page = read("src", "components", "docs", "bodies", "ConnectingErp.tsx");
    const message = panel.match(/toast\.error\("([^"]+ is not configured for this environment)"\)/)?.[1];
    expect(message).toBeTruthy();
    expect(page).toContain(`“${message}”`);
  });
});
