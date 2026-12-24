import { useEffect, useRef, useState } from "react";
import { EngineCancelledError, cancelBrowserRun, runInBrowser } from "@/lib/sim/pyodideEngine";
import type { LivePlan } from "@/lib/sim/towerLive";
import { runLive, type LiveResult } from "@/lib/sim/towerLiveRun";
import { LiveEngineView, type LiveEngineState } from "./LiveEngineView";

/** Runs the demo project live in the browser engine with the page's inputs. */
export default function LiveEngine({ plan, recorded, onResult }: { plan: LivePlan; recorded: boolean; onResult: (r: LiveResult | null) => void }) {
  const [state, setState] = useState<LiveEngineState>({ kind: "idle" });
  const run = useRef(0);
  useEffect(() => () => { if (run.current) cancelBrowserRun(); }, []);
  const start = async () => {
    const mine = ++run.current;
    setState({ kind: "running", progress: null });
    onResult(null);
    try {
      const result = await runLive(plan, recorded, runInBrowser, (progress) => { if (run.current === mine) setState({ kind: "running", progress }); });
      if (run.current !== mine) return;
      setState({ kind: "done", result });
      onResult(result);
    } catch (e) {
      if (run.current !== mine) return;
      setState(e instanceof EngineCancelledError ? { kind: "idle" } : { kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };
  return <LiveEngineView state={state} onRun={start} onCancel={cancelBrowserRun} />;
}
