/**
 * A link into the Simulation Lab opens what it names (ai-agents.md §30.2 U3,
 * §30.6 layer 3; review finding docs-SELF-1).
 *
 * The Decision Brief's primary step, its run links, the evidence list and
 * the "make a report" reply all link to `/simulation-lab?run=<id>`, and
 * nothing in the Lab read `run`: it opened on its own automatic pick, a
 * scenario unrelated to the run the user clicked. Held here by FOLLOWING the
 * brief's own link through the router into the Lab's resolver — not by
 * comparing the href as a string — and by holding the Lab page to that
 * resolver.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const db = vi.hoisted(() => ({
  runs: {} as Record<string, { id: string; scenario_id: string; project_id: string }>,
  reads: [] as string[],
  hold: null as Promise<void> | null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          maybeSingle: async () => {
            db.reads.push(table + ":" + id);
            if (db.hold) await db.hold;
            return { data: table === "simulation_runs" ? db.runs[id] ?? null : null, error: null };
          },
        }),
      }),
    }),
  },
}));

import { labLinkNote, useLabLink, type LabLink } from "../useLabLink";
import { DecisionBrief } from "@/components/chat/parts/DecisionBrief";
import { BRIEF_FIXTURES } from "@/components/chat/parts/__fixtures__/briefs";

const SCENARIO = "5e1d0c2b-7a64-4f39-8e21-b0c9d8e7f6a5";

let seen: LabLink | null = null;
function LabProbe() {
  seen = useLabLink();
  return <div data-lab="" />;
}

const brief = BRIEF_FIXTURES.recommend;
const labStep = brief.next_steps.find((s) => s.id === "lab")!;
const runOf = (href: string) => new URLSearchParams(href.split("?")[1]).get("run")!;

async function settle() {
  await act(async () => {});
  await act(async () => {});
}

function mountAt(path: string, chat: JSX.Element = <div />): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/project-intelligence" element={chat} />
          <Route path="/simulation-lab" element={<LabProbe />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  return view;
}

const click = (a: ReactTestInstance) =>
  act(() => {
    a.props.onClick({
      button: 0,
      metaKey: false,
      altKey: false,
      ctrlKey: false,
      shiftKey: false,
      defaultPrevented: false,
      preventDefault() {
        (this as { defaultPrevented: boolean }).defaultPrevented = true;
      },
    });
  });

beforeEach(() => {
  seen = null;
  db.reads = [];
  db.hold = null;
  db.runs = {};
  const href = (labStep as { href: string }).href;
  db.runs[runOf(href)] = { id: runOf(href), scenario_id: SCENARIO, project_id: "p-1" };
});

describe("docs-SELF-1: the brief's run link opens that run in the Lab", () => {
  it("clicking 'Open in Simulation Lab' lands on the run's scenario, on its results", async () => {
    const view = mountAt("/project-intelligence", <DecisionBrief brief={brief} />);
    const link = view.root.find((n) => typeof n.type === "string" && n.props["data-step"] === "lab");
    click(link);
    await settle();
    expect(view.root.findAllByProps({ "data-lab": "" })).toHaveLength(1);
    expect(seen).toMatchObject({ runId: runOf((labStep as { href: string }).href), scenarioId: SCENARIO, pane: "results", pending: false, missing: false, projectId: "p-1" });
  });

  it("each run link in the brief's results layer resolves the same way", async () => {
    const view = mountAt("/project-intelligence", <DecisionBrief brief={brief} />);
    // The runs are under "Show your work", on its Evidence tab: two clicks down.
    const textIn = (n: ReactTestInstance | string): string => (typeof n === "string" ? n : n.children.map(textIn).join(""));
    const opener = view.root.find((n) => n.type === "button" && n.props["data-show-work"] !== undefined);
    act(() => opener.props.onClick());
    const evidence = view.root.find((n) => n.type === "button" && n.props.role === "tab" && textIn(n) === "Evidence");
    act(() => evidence.props.onClick());
    const runLinks = view.root.findAll((n) => typeof n.type === "string" && n.type === "a" && String(n.props.href ?? "").startsWith("/simulation-lab?run="));
    expect(runLinks.length).toBeGreaterThan(0);
    const target = runLinks.find((a) => !String(a.props["data-step"] ?? ""))!;
    const runId = runOf(String(target.props.href));
    db.runs[runId] = { id: runId, scenario_id: "arm-scenario", project_id: "p-1" };
    click(target);
    await settle();
    expect(seen).toMatchObject({ runId, scenarioId: "arm-scenario", pane: "results", pending: false });
  });

  it("while the run is being read, the link is pending and names no scenario, so the Lab's own pick waits", async () => {
    let release!: () => void;
    db.hold = new Promise<void>((r) => {
      release = r;
    });
    mountAt((labStep as { href: string }).href);
    await act(async () => {});
    expect(seen).toMatchObject({ pending: true, scenarioId: null });
    release();
    await settle();
    expect(seen).toMatchObject({ pending: false, scenarioId: SCENARIO });
  });

  it("a run that cannot be read is said to be missing; the Lab is not sent anywhere", async () => {
    mountAt("/simulation-lab?run=8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918");
    await settle();
    expect(seen).toMatchObject({ pending: false, missing: true, scenarioId: null, pane: null });
  });

  it("a malformed run id is not read at all", async () => {
    mountAt("/simulation-lab?run=not-a-run");
    await settle();
    expect(db.reads).toEqual([]);
    expect(seen).toMatchObject({ pending: false, missing: true, scenarioId: null });
  });

  it("a scenario link still opens its scenario and pane, with no read", async () => {
    mountAt("/simulation-lab?scenario_id=sc-1&pane=recovery");
    await settle();
    expect(db.reads).toEqual([]);
    expect(seen).toMatchObject({ scenarioId: "sc-1", pane: "recovery", pending: false, runId: null });
  });
});

describe("what the Lab says when it is not showing the run the link named", () => {
  const RUN = "7d1e9a52-3c84-4f6a-8b20-91c4e7a05b21";
  const link = { runId: RUN, scenarioId: SCENARIO, pending: false, missing: false };

  it("nothing, when the run shown is the run named", () => {
    expect(labLinkNote(link, SCENARIO, { id: RUN, scenario_id: SCENARIO })).toBeNull();
  });

  it("that a newer run is shown, when the scenario has run again since", () => {
    expect(labLinkNote(link, SCENARIO, { id: "newer", scenario_id: SCENARIO })).toBe(
      "This link names run " + RUN + ". Its scenario has a newer run, and the results shown are that newer run's.",
    );
  });

  it("nothing while the scenario's runs are still the previous scenario's, or the reader has moved on", () => {
    expect(labLinkNote(link, SCENARIO, { id: "other", scenario_id: "previous-scenario" })).toBeNull();
    expect(labLinkNote(link, "chosen-by-reader", { id: "other", scenario_id: "chosen-by-reader" })).toBeNull();
    expect(labLinkNote({ ...link, pending: true, scenarioId: null }, null, null)).toBeNull();
  });

  it("that the run could not be read, when it could not", () => {
    expect(labLinkNote({ runId: "not-a-run", scenarioId: null, pending: false, missing: true }, "x", null)).toContain(
      "could not be read",
    );
  });

  it("nothing for a link that names no run", () => {
    expect(labLinkNote({ runId: null, scenarioId: "sc-1", pending: false, missing: false }, "sc-1", { id: "r", scenario_id: "sc-1" })).toBeNull();
  });
});

describe("the Lab reads its link through the resolver", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const lab = readFileSync(join(here, "..", "..", "pages", "SimulationLab.tsx"), "utf8");

  it("uses useLabLink, and reads no scenario_id of its own beside it", () => {
    expect(lab).toContain("useLabLink()");
    expect(lab).not.toMatch(/searchParams\.get\(["']scenario_id["']\)/);
  });

  it("prints labLinkNote on the page and on the phone", () => {
    expect(lab).toMatch(/labLinkNote\(link, selectedId, latestRun\)/);
    expect(lab.match(/\{linkNote && /g) ?? []).toHaveLength(2);
  });
});
