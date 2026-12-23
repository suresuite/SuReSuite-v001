// "Replay this quarter" drives the platform's own calls, in order, and nothing else.
// Supabase is stubbed: the test records every call and answers the way the
// platform does, so what is asserted is the SEQUENCE a real replay makes — which
// RPCs, which edge function, with which arguments — and how a finished run is
// compared with the published replay.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

interface Call { kind: "rpc" | "fn" | "insert" | "update" | "select"; name: string; args?: unknown }
const h = vi.hoisted(() => ({
  calls: [] as Call[],
  projects: [] as { id: string; name: string }[],
  scenarios: [] as Record<string, unknown>[],
  runs: {} as Record<string, Record<string, unknown>>,
  dispatch: null as null | ((body: Record<string, unknown>) => { data: unknown; error: unknown }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let filter: Record<string, unknown> = {};
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (col: string, v: unknown) => { filter = { ...filter, [col]: v }; return q; },
      insert: (row: Record<string, unknown>) => {
        h.calls.push({ kind: "insert", name: table, args: row });
        const made = { id: `sc-${h.scenarios.length + 1}`, ...row };
        if (table === "scenarios") h.scenarios.push(made);
        return { select: () => ({ single: async () => ({ data: made, error: null }) }) };
      },
      update: (patch: Record<string, unknown>) => {
        h.calls.push({ kind: "update", name: table, args: patch });
        return { eq: async () => ({ error: null }) };
      },
      single: async () => {
        h.calls.push({ kind: "select", name: table, args: filter });
        return { data: h.runs[String(filter.id)] ?? null, error: null };
      },
      then: (ok: (v: unknown) => unknown) => {
        h.calls.push({ kind: "select", name: table, args: filter });
        return Promise.resolve({ data: table === "scenarios" ? [...h.scenarios] : [], error: null }).then(ok);
      },
    };
    return q;
  };
  return {
    supabase: {
      from,
      rpc: async (name: string, args: Record<string, unknown>) => {
        h.calls.push({ kind: "rpc", name, args });
        if (name === "list_projects") return { data: [...h.projects], error: null };
        if (name === "create_project") { h.projects.push({ id: "proj-1", name: String(args.p_name) }); return { data: "proj-1", error: null }; }
        if (name === "snapshot_policy") return { data: "pv-1", error: null };
        return { data: null, error: null };
      },
      functions: {
        invoke: async (name: string, opts: { body: unknown }) => {
          if (name === "ingest-file") {
            const body = opts.body as FormData;
            const mode = String(body.get("mode"));
            h.calls.push({ kind: "fn", name: `ingest-file:${mode}`, args: Object.fromEntries(
              [...body.entries()].map(([k, v]) => [k, v instanceof File ? v.name : v])) });
            if (mode === "land") {
              return { data: { success: true, run_id: `run-${body.get("dataset")}`, rows_staged: 3, rows_held: 0, diffed: true, findings: [] }, error: null };
            }
            return { data: { success: true }, error: null };
          }
          const body = (opts.body as Record<string, unknown>);
          h.calls.push({ kind: "fn", name, args: body });
          return h.dispatch!(body);
        },
      },
    },
  };
});

import {
  compareWithPublished, engineVersionOf, marginAfterCosts, prepareReplay, publishedReplay, runReplay, ROW_KPIS,
} from "../demoReplay";
import { REPLAY_FILES, REPLAY_PROJECT, replayArms } from "../demoReplayProject";

const user = { id: "u-1", email: "person@example.test", name: "A Person" };
const quiet = () => undefined;

beforeEach(() => {
  h.calls.length = 0; h.projects.length = 0; h.scenarios.length = 0; h.runs = {};
  // Every dispatch queues a run that is already finished with the published numbers.
  h.dispatch = (body) => {
    const sc = h.scenarios.find((s) => s.id === body.scenario_id)!;
    const i = h.scenarios.indexOf(sc);
    const id = `simrun-${i}`;
    h.runs[id] = { id, scenario_id: sc.id, status: "done", code_version: `scsim-${publishedReplay.engine_version}+abc`,
      aggregate_kpis: publishedReplay.arms[i].run_row.aggregate_kpis, ci_half_widths: publishedReplay.arms[i].run_row.ci_half_widths };
    return { data: { run_id: id }, error: null };
  };
});

describe("Replay: preparing the project", () => {
  it("creates the project, lands and promotes seven files through ingest-file, then derives, saves policies and builds seven scenarios", async () => {
    const prep = await prepareReplay(user, quiet);
    expect(prep).toMatchObject({ projectId: "proj-1", created: true, policyVersionId: "pv-1" });
    const seq = h.calls.filter((c) => c.kind !== "select").map((c) => c.name);
    expect(seq).toEqual([
      "list_projects", "create_project",
      ...REPLAY_FILES.flatMap(() => ["ingest-file:land", "ingest-file:apply"]),
      "update_project_completion_status", "combine_project_into_supply_chain", "rebuild_node_list",
      "save_policy_defaults", "save_policy_defaults", "bulk_upsert_policy_overrides", "snapshot_policy",
      ...replayArms().map(() => "scenarios"),
    ]);
    const lands = h.calls.filter((c) => c.name === "ingest-file:land").map((c) => c.args as Record<string, string>);
    expect(lands.map((l) => l.dataset)).toEqual(REPLAY_FILES.map((f) => f.dataset));
    for (const l of lands) expect(l).toMatchObject({ project_id: "proj-1", user_id: "u-1", mode: "land" });
    const created = h.calls.find((c) => c.name === "create_project")!.args as Record<string, unknown>;
    expect(created).toMatchObject({ p_name: REPLAY_PROJECT.name, p_bom_level: "single", p_user_id: "u-1",
      p_simulation_start: "2027-01-04", p_simulation_end: "2028-07-16" });
  });

  it("never writes a tier-2 table from the browser (gate no-tier-skip)", () => {
    const src = readFileSync("src/lib/sim/demoReplay.ts", "utf8");
    expect(src).not.toMatch(/bulk_upsert_(materials|products|suppliers|customers)|bulk_insert_/);
    for (const t of ["materials", "products", "suppliers", "customers", "bom_single_level", "inbound_logistics", "outbound_logistics"]) {
      expect(src).not.toContain(`from("${t}")`);
    }
  });

  it("each scenario is the study's quarter with one ladder arm's settings", async () => {
    const prep = await prepareReplay(user, quiet);
    const arms = replayArms();
    expect(prep.scenarios.map((s) => s.key)).toEqual(arms.map((a) => a.key));
    h.scenarios.forEach((row, i) => {
      expect(row).toMatchObject({ project_id: "proj-1", seed: publishedReplay.seed, replications: publishedReplay.replications,
        horizon_days: 560, warmup_mode: "manual", warmup_days: 70, demand_model: { kind: "normal" } });
      expect((row.recovery_overrides as { coordination: unknown }).coordination).toEqual(arms[i].coordination);
      expect(row).not.toHaveProperty("differences_from_study");
      expect(row).not.toHaveProperty("_about");
    });
  });

  it("reuses the project and its scenarios on a second replay, and puts back an edited one", async () => {
    await prepareReplay(user, quiet);
    h.scenarios[2].seed = 1;
    h.calls.length = 0;
    const again = await prepareReplay(user, quiet);
    expect(again.created).toBe(false);
    expect(h.calls.some((c) => c.name === "create_project")).toBe(false);
    expect(h.calls.filter((c) => c.kind === "insert")).toHaveLength(0);
    expect(h.calls.filter((c) => c.kind === "update")).toHaveLength(1);
  });

  it("stops without promoting when the upload check holds a row back", async () => {
    const mod = await import("@/integrations/supabase/client");
    const invoke = vi.spyOn(mod.supabase.functions, "invoke").mockResolvedValueOnce(
      { data: { success: true, run_id: "r", rows_held: 1, findings: [] }, error: null } as never);
    await expect(prepareReplay(user, quiet)).rejects.toThrow(/held back/);
    expect(invoke).toHaveBeenCalledTimes(1);
    invoke.mockRestore();
  });
});

describe("Replay: running the seven plans", () => {
  it("dispatches each through sim-command as an exploratory run of the saved policy version, one at a time", async () => {
    const prep = await prepareReplay(user, quiet);
    h.calls.length = 0;
    const seen: string[] = [];
    const runs = await runReplay(prep, user, quiet, (r) => seen.push(r.key), { pollMs: 1 });
    expect(seen).toEqual(replayArms().map((a) => a.key));
    const dispatches = h.calls.filter((c) => c.name === "sim-command").map((c) => c.args as { kind: string; project_id: string; payload: Record<string, unknown> });
    expect(dispatches).toHaveLength(7);
    for (const d of dispatches) {
      expect(d).toMatchObject({ kind: "experiment.run", project_id: "proj-1" });
      expect(d.payload).toMatchObject({ policy_version_id: "pv-1", exploratory: true, actor_user_id: "u-1" });
      expect(d.payload).not.toHaveProperty("force_rerun");
      expect(d.payload).not.toHaveProperty("compute");
    }
    for (const r of runs) expect(compareWithPublished(r.key, r.run)).toMatchObject({ matches: true, differing: [] });
  });

  it("takes an identical finished run when the dispatch offers one", async () => {
    const prep = await prepareReplay(user, quiet);
    h.runs.old = { id: "old", status: "done", aggregate_kpis: publishedReplay.arms[0].run_row.aggregate_kpis };
    const normal = h.dispatch!;
    let first = true;
    h.dispatch = (body) => {
      if (!first) return normal(body);
      first = false;
      const ctx = new Response(JSON.stringify({ reuse_available: true, reuse_candidate: { run_id: "old" } }), { status: 409 });
      return { data: null, error: { context: ctx } };
    };
    const runs = await runReplay(prep, user, quiet, quiet, { pollMs: 1 });
    expect(runs[0]).toMatchObject({ reused: true });
    expect(runs[0].run.id).toBe("old");
    expect(runs.slice(1).every((r) => !r.reused)).toBe(true);
  });

  it("says why when a run fails", async () => {
    const prep = await prepareReplay(user, quiet);
    h.dispatch = () => { h.runs.bad = { id: "bad", status: "failed", error_message: "worker out of memory" }; return { data: { run_id: "bad" }, error: null }; };
    await expect(runReplay(prep, user, quiet, quiet, { pollMs: 1 })).rejects.toThrow(/worker out of memory/);
  });
});

describe("Replay: comparing with the published numbers", () => {
  it("a run with other numbers differs, and names the KPI", () => {
    const k = { ...publishedReplay.arms[6].run_row.aggregate_kpis, fill_rate: 0.9 };
    expect(compareWithPublished("tower", { aggregate_kpis: k })).toEqual({ key: "tower", matches: false, differing: ["fill_rate"] });
    expect(compareWithPublished("tower", { aggregate_kpis: {} }).differing).toEqual([...ROW_KPIS]);
  });

  it("revenue after costs adds lost sales back, as the study's net revenue does", () => {
    for (const a of publishedReplay.arms) {
      expect(Math.abs(marginAfterCosts(a.run_row.aggregate_kpis) - a.net.mean)).toBeLessThanOrEqual(0.51);
    }
  });

  it("reads the engine version from a run's build", () => {
    expect(engineVersionOf("scsim-0.8.3+14f9782c399a")).toBe("0.8.3");
    expect(engineVersionOf("worker-legacy")).toBeNull();
  });

  it("the published replay states the four differences and seven arms", () => {
    expect(publishedReplay.differences_from_study.map((d) => d.key)).toEqual(["rival", "window", "detection", "outage"]);
    expect(publishedReplay.arms).toHaveLength(7);
  });
});
