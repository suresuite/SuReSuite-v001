import { Suspense } from "react";
import { useAuth } from "@/hooks/useAuth";
import { lazyChunk } from "@/lib/lazyChunk";
import type { LivePlan } from "@/lib/sim/towerLive";
import { LiveRunView } from "./LiveRunView";

// Only a signed-in visitor has a project, so only then load the hooks that read one.
const LiveRun = lazyChunk(() => import("./LiveRun"));

const NOTHING = { scenarios: [], scenarioId: null, onScenario: () => undefined, suppliers: null, supplier: null, onSupplier: () => undefined,
  writes: [], saving: false, saved: false, error: null, onSave: () => undefined };

/** The live step of a use case: a sign-in line for a visitor, the project's own form for a user. */
export function LiveGate(p: { plan: LivePlan; stops: boolean; writes: string[] }) {
  const { user, demo } = useAuth();
  if (!user) return <LiveRunView {...NOTHING} state={{ kind: "signed-out" }} />;
  if (demo) return <LiveRunView {...NOTHING} state={{ kind: "demo" }} />;
  return <Suspense fallback={<LiveRunView {...NOTHING} state={{ kind: "loading" }} />}><LiveRun {...p} /></Suspense>;
}
