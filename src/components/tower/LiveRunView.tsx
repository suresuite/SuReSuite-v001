import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Scenario } from "@/hooks/useScenarios";
import type { LiveState } from "@/lib/sim/towerLive";
import { Chip, FIELD, Field, Micro } from "./CaseParts";
import { TONE } from "./tone";

const MISSING: Record<Exclude<LiveState["kind"], "ready" | "loading">, { line: string; to: string; go: string } | { line: string }> = {
  "signed-out": { line: "Run this on your own project.", to: "/auth", go: "Sign in" },
  demo: { line: "The demo session reads and cannot save." },
  "no-project": { line: "No project is open yet.", to: "/project-manager", go: "Open a project" },
  "no-scenario": { line: "This project has no scenario yet.", to: "/simulation-lab", go: "Create one" },
};

export interface LiveViewProps {
  state: LiveState;
  scenarios: Pick<Scenario, "id" | "name">[];
  scenarioId: string | null;
  onScenario: (id: string) => void;
  /** The project's suppliers, where the use case stops one; null where it does not. */
  suppliers: string[] | null;
  supplier: string | null;
  onSupplier: (id: string) => void;
  /** What saving will write, in a few words each. */
  writes: string[];
  saving: boolean;
  saved: boolean;
  error: string | null;
  onSave: () => void;
}

/** The step from the replay to a real run: save the page's inputs to a scenario of the project, then run it in the Lab. */
export function LiveRunView(p: LiveViewProps) {
  const B = "min-h-11 md:h-9 md:min-h-0";
  return (
    <div id="own-data" data-testid="live-run" data-state={p.state.kind} className="flex flex-col gap-3 rounded-sm border border-[var(--hair-rule)] p-3 md:p-4">
      <span className="flex items-center gap-2"><Chip tone={TONE.agents}>Live</Chip><span className="text-[13px] font-semibold">Your own data</span></span>
      {p.state.kind === "loading" ? <p className="text-[13px] text-muted-foreground">{"Loading your project\u2026"}</p>
        : p.state.kind !== "ready" ? (() => {
          const m = MISSING[p.state.kind];
          return (
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <p className="text-[13px] text-muted-foreground">{m.line}</p>
              {"to" in m && <Button asChild variant="outline" className={B}><Link to={m.to}>{m.go}</Link></Button>}
            </div>
          );
        })() : (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
              <Field label="Scenario">
                <select className={FIELD} value={p.scenarioId ?? ""} onChange={(ev) => p.onScenario(ev.target.value)} data-input="live-scenario">
                  {p.scenarios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              {p.suppliers && (
                <Field label="Supplier that stops">
                  <select className={FIELD} value={p.supplier ?? ""} onChange={(ev) => p.onSupplier(ev.target.value)} data-input="live-supplier">
                    {p.suppliers.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              )}
              <Button className={B} disabled={p.saving || (p.suppliers !== null && !p.supplier)} onClick={p.onSave} data-testid="live-save">
                {p.saving ? "Saving\u2026" : "Save to scenario"}
              </Button>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground" data-testid="live-writes">
              <li><Micro>Saves</Micro></li>
              {p.writes.map((w) => <li key={w}>{w}</li>)}
            </ul>
            <div className="flex flex-col gap-2 md:flex-row md:items-center empty:hidden" role="status">
              {p.error ? <span className="text-[13px] text-[var(--brand-red)]">{`Not saved: ${p.error}`}</span>
                : p.saved ? (
                  <>
                    <span className="text-[13px]">Saved to the scenario.</span>
                    <Button asChild variant="outline" className={B}><Link to="/simulation-lab" data-testid="live-lab">Run in the Lab<ArrowRight className="ml-1.5 h-4 w-4" aria-hidden /></Link></Button>
                  </>
                ) : null}
            </div>
          </>
        )}
    </div>
  );
}
