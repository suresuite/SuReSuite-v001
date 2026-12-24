// The control-tower demo project (scripts/control_tower_project) must load the way
// a real upload does and run the way a real project does.
//
//   * every CSV goes through the REAL upload validators (`ingest-file`'s own), so a
//     header or a value the wizard would refuse fails here;
//   * `platform.json` is what the PLATFORM makes of the project: the policy snapshot
//     (the page's defaults with the project's edits over them) and the seven ladder
//     arms `ladderArms` builds from the scenario. It is committed because the Python
//     side (scripts/control_tower_project/replay.py and the sim-worker test) reads it
//     to compute what a replay shows; this test fails when it is out of date.
//
// Regenerate with:  WRITE_CONTROL_TOWER_PLATFORM=1 npx vitest run src/lib/sim/__tests__/controlTowerProject.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "../../../../supabase/functions/_shared/csvParse";
import { validateRows } from "../../../../supabase/functions/_shared/ingestValidate";
import { INGEST_DATASETS } from "../../../../supabase/functions/_shared/ingestSpec.generated";
import { flattenFindings, gradeManifest } from "../../../../supabase/functions/_shared/grading";
import { platformView, REPLAY_FILES } from "../demoReplayProject";

const dir = "scripts/control_tower_project";
const read = (name: string) => JSON.parse(readFileSync(`${dir}/${name}`, "utf8"));

describe("control-tower demo project: upload-ready files", () => {
  it.each(REPLAY_FILES.map((f) => [f.file, f.dataset] as const))(
    "%s passes the real CSV and contract validators as %s", (file, dataset) => {
      const text = readFileSync(`${dir}/csv/${file}`, "utf8");
      const result = validateRows(parseCsv(text), INGEST_DATASETS[dataset]);
      expect(result.ok, JSON.stringify(result)).toBe(true);
      expect(result.counts.rows_rejected).toBe(0);
      expect(result.fileFindings).toEqual([]);
    });

  it("the files the Replay button lands are the committed CSVs, masters before lanes", () => {
    for (const f of REPLAY_FILES) expect(f.text).toBe(readFileSync(`${dir}/csv/${f.file}`, "utf8"));
    const order = REPLAY_FILES.map((f) => f.dataset);
    expect(order.indexOf("bom_single_level")).toBeGreaterThan(order.indexOf("item_master_products"));
    expect(order.indexOf("inbound_logistics")).toBeGreaterThan(order.indexOf("item_master_suppliers"));
    expect(order.indexOf("outbound_logistics")).toBeGreaterThan(order.indexOf("item_master_customers"));
  });

  it("has the demo project's network: 1 product, 11 suppliers, 2 customers", () => {
    const d = read("dataset.json");
    expect([d.products.length, d.suppliers.length, d.customers.length]).toEqual([1, 11, 2]);
  });
});

describe("control-tower demo project: the platform's pre-run data check", () => {
  // The grader every run goes through (sim-command's gate). A project that loads
  // but is refused here could be created by Replay and never run.
  it("raises no blocking finding under the project's own policy, so each plan can be dispatched", () => {
    const d = read("dataset.json");
    const registry = JSON.parse(readFileSync("supabase/functions/_shared/registry.generated.json", "utf8"));
    const bridge = JSON.parse(readFileSync("supabase/functions/_shared/engineBridge.json", "utf8"));
    const dataset = { materials: d.materials, products: d.products, suppliers: d.suppliers,
      inbound: d.inbound, outbound: d.outbound, bom: d.bom };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const findings = flattenFindings(gradeManifest(dataset as any, platformView().policy.defaults as any, registry, bridge));
    const blocks = findings.filter((f: { severity: string }) => f.severity === "block");
    expect(blocks, JSON.stringify(blocks)).toEqual([]);
  });
});

describe("control-tower demo project: what the platform makes of it", () => {
  const view = JSON.parse(JSON.stringify(platformView()));

  it("platform.json is the page's policy snapshot and the ladder the lab builds", () => {
    const text = JSON.stringify(view, null, 2) + "\n";
    if (process.env.WRITE_CONTROL_TOWER_PLATFORM) writeFileSync(`${dir}/platform.json`, text);
    expect(readFileSync(`${dir}/platform.json`, "utf8")).toBe(text);
  });

  it("is seven arms in the study's order, each one step on from the last", () => {
    expect(view.arms.map((a: { key: string }) => a.key)).toEqual(
      ["static", "central", "agents_v1", "prepare", "internal", "revenue", "tower"]);
    expect(view.arms[0].coordination.enabled).toBe(false);
    expect(view.arms[6].coordination).toMatchObject(
      { enabled: true, managers: true, overtime: true, pushout: true, pullin: true,
        early_confirmation: true, rehearsal: true });
  });
});
