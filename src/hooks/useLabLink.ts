import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { PaneId } from "@/components/sim/StageRail";

/**
 * What a link into the Simulation Lab asks it to open (ai-agents.md §30.2 U3,
 * §30.6 layer 3; review finding docs-SELF-1).
 *
 * Two link shapes reach the Lab. `?scenario_id=<id>&pane=<pane>` names a
 * scenario (the network page's disruption dialog). `?run=<id>` names a RUN:
 * the Decision Brief's "Open in Simulation Lab", its run links, the evidence
 * list and the chat's own replies all write it. The Lab shows runs by
 * scenario, so a run link opens the scenario that run belongs to, on its
 * results — read from the run's own row, never guessed. Before this the Lab
 * read no `run` at all and opened on its automatic pick, a scenario the user
 * had not asked for.
 *
 * While the run is being read the link is `pending`: the Lab's automatic
 * pick waits rather than choosing a scenario the link is about to replace.
 * A run that cannot be read (deleted, another project the reader cannot
 * see, or a malformed id) is `missing`, and the Lab says so instead of
 * opening something else as if it were that run.
 */
export interface LabLink {
  /** The run the link names, when it names one. */
  runId: string | null;
  /** The scenario to open: the link's own, or the named run's. */
  scenarioId: string | null;
  /** The pane to open: the link's own, or the results of a named run. */
  pane: PaneId | null;
  /** The project the named run belongs to, once read. */
  projectId: string | null;
  /** A named run is still being read. */
  pending: boolean;
  /** A named run could not be read. */
  missing: boolean;
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// simulation_runs is read the way every Lab hook reads it (useSimulationRun).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

interface RunRow {
  run: string;
  scenarioId: string | null;
  projectId: string | null;
}

export function useLabLink(): LabLink {
  const [searchParams] = useSearchParams();
  const scenarioParam = searchParams.get("scenario_id");
  const paneParam = searchParams.get("pane") as PaneId | null;
  const runParam = searchParams.get("run");
  const runId = runParam && uuidRe.test(runParam) ? runParam : null;
  const [row, setRow] = useState<RunRow | null>(null);

  useEffect(() => {
    // A scenario link names its scenario itself; nothing to read.
    if (!runId || scenarioParam) return;
    let cancelled = false;
    sb.from("simulation_runs")
      .select("id,scenario_id,project_id")
      .eq("id", runId)
      .maybeSingle()
      .then(({ data }: { data: Record<string, unknown> | null }) => {
        if (cancelled) return;
        setRow({
          run: runId,
          scenarioId: typeof data?.scenario_id === "string" ? data.scenario_id : null,
          projectId: typeof data?.project_id === "string" ? data.project_id : null,
        });
      })
      .catch(() => {
        if (!cancelled) setRow({ run: runId, scenarioId: null, projectId: null });
      });
    return () => {
      cancelled = true;
    };
  }, [runId, scenarioParam]);

  if (scenarioParam) {
    return { runId: null, scenarioId: scenarioParam, pane: paneParam, projectId: null, pending: false, missing: false };
  }
  if (!runParam) {
    return { runId: null, scenarioId: null, pane: null, projectId: null, pending: false, missing: false };
  }
  if (!runId) {
    return { runId: runParam, scenarioId: null, pane: null, projectId: null, pending: false, missing: true };
  }
  const read = row?.run === runId ? row : null;
  if (!read) {
    return { runId, scenarioId: null, pane: null, projectId: null, pending: true, missing: false };
  }
  return read.scenarioId
    ? { runId, scenarioId: read.scenarioId, pane: paneParam ?? "results", projectId: read.projectId, pending: false, missing: false }
    : { runId, scenarioId: null, pane: null, projectId: null, pending: false, missing: true };
}

/**
 * What the Lab says when it is not showing the run the link named (T2:
 * substitution is visible at the point of display). The Lab shows a
 * scenario's NEWEST run, so a link to an older run of that scenario lands on
 * a different run's results; a link to a run that could not be read lands on
 * the Lab's own pick. Either way the page says so instead of letting another
 * run's figures stand for the one the user clicked. Null when the run shown
 * is the run named, or while either is still being read.
 */
export function labLinkNote(
  link: Pick<LabLink, "runId" | "scenarioId" | "pending" | "missing">,
  selectedId: string | null,
  shown: { id: string; scenario_id: string } | null,
): string | null {
  if (!link.runId) return null;
  if (link.missing) {
    return "The run this link names (" + link.runId + ") could not be read, so the Lab opened on its own choice of scenario.";
  }
  if (link.pending || !shown || selectedId !== link.scenarioId || shown.scenario_id !== link.scenarioId) return null;
  if (shown.id === link.runId) return null;
  return "This link names run " + link.runId + ". Its scenario has a newer run, and the results shown are that newer run's.";
}
