import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useGlobalProject } from "@/hooks/useGlobalProject";
import { useItemMasters } from "@/hooks/useItemMasters";
import { useScenarios, type Scenario } from "@/hooks/useScenarios";
import { MONEY_SYMBOL, formatMoney } from "@/lib/sim/money";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import {
  BRIEF_ACTS, SITUATIONS, actsFor, applyBrief, companyState, customersBySize, fineTuned, readBrief,
  type Brief, type BriefAct, type CompanyState, type Situation,
} from "@/lib/sim/towerBrief";

const field = "min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm disabled:opacity-60";

/** What is missing, in one line, and the one place to fix it. */
const MISSING: Record<Exclude<CompanyState["kind"], "ready" | "loading">, { line: string; to: string; go: string }> = {
  "signed-out": { line: "Sign in to plan for your own company.", to: "/auth", go: "Sign in" },
  "no-project": { line: "No project is open yet.", to: "/project-manager", go: "Open a project" },
  "no-scenario": { line: "This project has no scenario yet.", to: "/simulation-lab", go: "Create one" },
  "no-customers": { line: "This project has no customers yet.", to: "/project-manager", go: "Add customers" },
};

export interface ViewProps {
  state: CompanyState;
  /** A demo session reads and cannot save. */
  readOnly: boolean;
  scenarios: Pick<Scenario, "id" | "name">[];
  scenarioId: string | null;
  onScenario: (id: string) => void;
  customers: string[];
  situation: Situation | null;
  onSituation: (s: Situation) => void;
  brief: Brief;
  onBrief: (b: Brief) => void;
  /** Settings changed in the Lab beyond the three decisions. */
  tuned: number;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: string | null;
  onSave: () => void;
}

/** "Your company": three decisions and one button. Everything it stores, the Lab stores too. */
export function YourCompanyView(p: ViewProps) {
  if (p.state.kind === "loading") {
    return <p className="text-sm text-muted-foreground" data-state="loading">{"Loading your project\u2026"}</p>;
  }
  if (p.state.kind !== "ready") {
    const m = MISSING[p.state.kind];
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border p-4" data-state={p.state.kind}>
        <p className="text-sm">{m.line}</p>
        <Button asChild className="min-h-11"><Link to={m.to}>{m.go}</Link></Button>
      </div>
    );
  }
  const off = p.readOnly || p.saving;
  const key = p.brief.keyCustomers[0] ?? "";
  const toggle = (a: BriefAct) => p.onBrief({ ...p.brief, acts: { ...p.brief.acts, [a]: !p.brief.acts[a] } });
  const none = BRIEF_ACTS.every((a) => !p.brief.acts[a.id]);
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_320px] md:gap-8" data-state="ready">
      <div className="flex flex-col gap-4">
        <Step n={1} title="What is happening?">
          <div className="grid gap-2 md:grid-cols-3">
            {SITUATIONS.map((s) => (
              <button key={s.id} type="button" disabled={off} aria-pressed={p.situation === s.id} data-situation={s.id}
                onClick={() => p.onSituation(s.id)}
                className={cn("min-h-11 rounded-lg border-2 px-3 py-2 text-left text-sm disabled:opacity-60",
                  p.situation === s.id ? "font-semibold" : "border-border text-muted-foreground hover:text-foreground")}
                style={p.situation === s.id ? { borderColor: STORY_COLORS.agents, background: "#257de00f" } : undefined}>
                {s.label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm md:max-w-xs">
            <span className="text-xs text-muted-foreground">Scenario</span>
            <select className={field} disabled={off} value={p.scenarioId ?? ""} onChange={(ev) => p.onScenario(ev.target.value)}>
              {p.scenarios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </Step>
        <Step n={2} title="What to protect">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-muted-foreground">Key customer</span>
              <select className={field} disabled={off} value={key} data-testid="key-customer"
                onChange={(ev) => p.onBrief({ ...p.brief, keyCustomers: ev.target.value ? [ev.target.value] : [] })}>
                <option value="">None</option>
                {p.customers.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-muted-foreground">{`Preparation budget (${MONEY_SYMBOL})`}</span>
              <input className={cn(field, "tabular-nums")} type="number" inputMode="decimal" min={0} step={100}
                disabled={off || !p.brief.acts.prepare} value={p.brief.prepBudget} data-testid="prep-budget"
                onChange={(ev) => p.onBrief({ ...p.brief, prepBudget: Math.max(0, Number(ev.target.value) || 0) })} />
            </label>
          </div>
        </Step>
        <Step n={3} title="The agents may">
          <div className="flex flex-wrap gap-2">
            {BRIEF_ACTS.map((a) => (
              <button key={a.id} type="button" disabled={off} aria-pressed={p.brief.acts[a.id]} data-act={a.id}
                onClick={() => toggle(a.id)}
                className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm disabled:opacity-60",
                  p.brief.acts[a.id] ? "border-transparent font-medium text-white" : "border-border text-muted-foreground")}
                style={p.brief.acts[a.id] ? { background: STORY_COLORS.agents } : undefined}>
                <Check className={cn("h-4 w-4", !p.brief.acts[a.id] && "hidden")} aria-hidden />{a.label}
              </button>
            ))}
          </div>
        </Step>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded-lg border-2 p-4 md:sticky md:top-4" style={{ borderColor: STORY_COLORS.agents }} aria-label="Your plan">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Your plan</span>
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex items-baseline justify-between gap-3"><dt className="text-muted-foreground">Protect</dt><dd className="text-lg font-semibold">{key || "No one"}</dd></div>
          <div className="flex items-baseline justify-between gap-3"><dt className="text-muted-foreground">Spend up to</dt><dd className="text-lg font-semibold tabular-nums">{formatMoney(p.brief.acts.prepare ? p.brief.prepBudget : 0)}</dd></div>
          <div className="flex items-baseline justify-between gap-3"><dt className="text-muted-foreground">Steps allowed</dt><dd className="text-lg font-semibold tabular-nums">{`${BRIEF_ACTS.filter((a) => p.brief.acts[a.id]).length} of ${BRIEF_ACTS.length}`}</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground" data-testid="brief-summary">
          {none ? "The agents are off." : p.tuned > 0 ? `${p.tuned} more settings changed in the Lab.` : "Everything else is preset."}
          {" "}<Link to="/simulation-lab" className="underline underline-offset-2">Fine-tune</Link>
        </p>
        <div className="flex flex-col gap-2">
          <Button className="min-h-11 w-full" disabled={off || !p.dirty} onClick={p.onSave} data-testid="save-brief">
            {p.saving ? "Saving\u2026" : "Save the plan"}
          </Button>
          <Button asChild variant="outline" className="min-h-11 w-full"><Link to="/simulation-lab">Run in Lab</Link></Button>
        </div>
        <p className="text-sm text-muted-foreground empty:hidden" role="status">
          {p.readOnly ? "The demo cannot save." : p.error ? `Not saved: ${p.error}` : p.saved && !p.dirty ? "Saved to the scenario." : ""}
        </p>
      </aside>
    </div>
  );
}

/** One numbered decision: the number leads the eye down the page. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="flex gap-3 rounded-lg border border-border p-4 md:gap-4 md:p-5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background" aria-hidden>{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <legend className="float-left pt-1 text-base font-semibold">{title}</legend>
        {children}
      </div>
    </fieldset>
  );
}

/** The view with the project's own data: scenarios, customers, and the Lab's own save. */
export default function YourCompany() {
  const { user, demo } = useAuth();
  const { globalSelectedProjectId } = useGlobalProject();
  const projectId = user ? globalSelectedProjectId ?? null : null;
  const { scenarios, loading, update } = useScenarios(projectId);
  const masters = useItemMasters(projectId);
  const customers = useMemo(() => customersBySize(masters.lanes.outbound), [masters.lanes.outbound]);
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0] ?? null;
  const stored = useMemo(() => readBrief(scenario?.recovery_overrides), [scenario]);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [situation, setSituation] = useState<Situation | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A different scenario starts from what it stores.
  useEffect(() => { setBrief(null); setSituation(null); setSaved(false); setError(null); }, [scenario?.id]);
  // Prefill: with no key customer stored, offer the one that orders most. It is saved only on "Save".
  const shown: Brief = brief ?? (stored.keyCustomers.length || !customers.length ? stored : { ...stored, keyCustomers: [customers[0]] });
  const dirty = JSON.stringify(shown) !== JSON.stringify(stored);
  const state = companyState({
    signedIn: !!user, projectId, loading: loading || masters.loading, scenarios: scenarios.length, customers: customers.length,
  });
  const save = async () => {
    if (!scenario || demo) return;
    setSaving(true); setError(null);
    try {
      await update(scenario.id, { recovery_overrides: applyBrief(scenario.recovery_overrides, shown) });
      setBrief(null); setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "the scenario could not be written");
    } finally { setSaving(false); }
  };
  return (
    <YourCompanyView state={state} readOnly={demo} scenarios={scenarios} scenarioId={scenario?.id ?? null}
      onScenario={setScenarioId} customers={customers} situation={situation}
      onSituation={(s) => { setSituation(s); setBrief({ ...shown, acts: actsFor(s) }); setSaved(false); }}
      brief={shown} onBrief={(b) => { setBrief(b); setSaved(false); }}
      tuned={fineTuned(scenario?.recovery_overrides)} dirty={dirty} saving={saving} saved={saved} error={error} onSave={save} />
  );
}
