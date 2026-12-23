import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useGlobalProject } from "@/hooks/useGlobalProject";
import { useItemMasters } from "@/hooks/useItemMasters";
import { useScenarios } from "@/hooks/useScenarios";
import { livePatch, liveState, suppliersOf, type LivePlan } from "@/lib/sim/towerLive";
import { LiveRunView } from "./LiveRunView";

/** The view with the project's own scenarios and suppliers, and the Lab's own save. */
export default function LiveRun({ plan, stops, writes }: { plan: LivePlan; stops: boolean; writes: string[] }) {
  const { user, demo } = useAuth();
  const { globalSelectedProjectId } = useGlobalProject();
  const projectId = user ? globalSelectedProjectId ?? null : null;
  const { scenarios, loading, update } = useScenarios(projectId);
  const masters = useItemMasters(stops ? projectId : null);
  const suppliers = useMemo(() => suppliersOf(masters.lanes.inbound), [masters.lanes.inbound]);
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [supplier, setSupplier] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0] ?? null;
  const chosen = supplier ?? suppliers[0] ?? null;
  // A changed input is not saved yet.
  const key = JSON.stringify([plan, scenario?.id, chosen]);
  useEffect(() => { setSaved(false); setError(null); }, [key]);
  const save = async () => {
    if (!scenario || demo) return;
    setSaving(true); setError(null);
    try {
      const outage = stops && plan.outage && chosen ? { ...plan.outage, supplier: chosen } : undefined;
      await update(scenario.id, livePatch(scenario, { settings: plan.settings, outage }));
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "the scenario could not be written");
    } finally { setSaving(false); }
  };
  return (
    <LiveRunView state={liveState({ signedIn: !!user, demo, projectId, loading: loading || (stops && masters.loading), scenarios: scenarios.length })}
      scenarios={scenarios} scenarioId={scenario?.id ?? null} onScenario={setScenarioId}
      suppliers={stops ? suppliers : null} supplier={chosen} onSupplier={setSupplier}
      writes={writes} saving={saving} saved={saved} error={error} onSave={save} />
  );
}
