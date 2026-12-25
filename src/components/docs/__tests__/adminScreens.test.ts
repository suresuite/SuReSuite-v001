import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SCREENS } from "@/components/docs/adminScreens";
import { ADMIN_SCREENS } from "@/components/docs/generated/policy.generated";

/** The page `admin-screens` lists what the router serves, under the names of the menu. */
describe("the administration screens in the manual", () => {
  const routed = ADMIN_SCREENS.routes.map((r) => r.path);

  it("describes every screen the router serves, and no other", () => {
    expect(Object.keys(SCREENS).sort()).toEqual([...routed].sort());
    for (const s of Object.values(SCREENS)) expect(s.text.length).toBeGreaterThan(40);
  });

  it("uses the names of the menu", () => {
    const layout = readFileSync(join(process.cwd(), "src/components/admin/AdminLayout.tsx"), "utf8");
    const menu = [...layout.matchAll(/\{ to: '(\/admin[^']*)', label: '([^']+)'/g)].map((m) => [m[1], m[2]]);
    expect(menu.length).toBeGreaterThan(8);
    for (const [path, label] of menu) expect(SCREENS[path]?.name, path).toBe(label);
  });

  it("says that one right opens them all, which holds while there is one gate", () => {
    expect(ADMIN_SCREENS.gates).toEqual(["/admin"]);
  });
});
