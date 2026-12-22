import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import { HeadsUp, NumberInput, PlainSection } from "./PlainSection";
import {
  SIGNAL_STATUSES,
  controlTowerOn,
  demandSignalFromShock,
  demandSignalProblem,
  ladderArms,
  rankedScores,
  towerNotes,
  withControlTower,
  withNexusScores,
  type CoordinationConfig,
  type CoordinationDemandSignal,
  type NexusBattery,
} from "@/lib/sim/coordination";
import { describeShock, factorToPct, pctToFactor, type DemandRows, type DemandShock } from "@/lib/sim/demandShocks";
import { Crown, Layers, Megaphone, ShieldCheck } from "lucide-react";
import { formatMoney } from "@/lib/sim/money";

/** `get_nexus_stress_results` is newer than the generated client types. */
type NexusRpc = {
  rpc: (fn: "get_nexus_stress_results", args: { p_project_id: string; p_user_id: string }) =>
    Promise<{ data: unknown; error: { message: string } | null }>;
};

interface Props {
  cfg: CoordinationConfig;
  onChange: (next: CoordinationConfig) => void;
  rows: DemandRows;
  shocks: readonly DemandShock[];
  projectId: string | null;
  /** Create the ladder's scenarios from this one (the Lab owns scenario rows). */
  onBuildLadder?: () => Promise<void>;
}

const STATUS_WORDS: Record<string, string> = {
  verified: "Confirmed",
  corroborated: "Heard from several sources",
  provisional: "Not confirmed yet",
};

const btn = "h-8 min-h-11 px-3 text-xs md:min-h-0";

/**
 * The control tower's inputs (multi-agent-coordination.md §11): the key
 * customers, what to protect first (read from the project's stress battery,
 * never typed), and what customers have told sales. The levers themselves are
 * the settings above; this block holds the lists, and says what is missing.
 */
export function ControlTowerBlock({ cfg, onChange, rows, shocks, projectId, onBuildLadder }: Props) {
  const on = controlTowerOn(cfg);
  const notes = towerNotes(cfg, shocks);
  return (
    <div className="flex flex-col gap-5 border-t border-border/60 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/50 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="text-[13px] font-medium">Control tower setup</h4>
          <p className="text-xs text-muted-foreground">
            Lets the agents prepare before trouble, hear early about demand changes, work across departments and
            try each plan in the simulator before using it.{" "}
            <a href="/demo/control-tower" className="underline underline-offset-2">
              See the worked example: one bad quarter
            </a>
          </p>
        </div>
        <Button type="button" variant={on ? "secondary" : "default"} size="sm" disabled={on} className={btn}
          onClick={() => onChange(withControlTower(cfg))}>
          {on ? "Everything is on" : "Turn everything on"}
        </Button>
      </div>
      {notes.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {notes.map((n) => <HeadsUp key={n}>{n}</HeadsUp>)}
        </div>
      )}
      <KeyCustomers cfg={cfg} onChange={onChange} rows={rows} />
      <NexusRanking cfg={cfg} onChange={onChange} projectId={projectId} />
      <DemandSignals cfg={cfg} onChange={onChange} rows={rows} shocks={shocks} />
      {onBuildLadder && <LadderBuilder cfg={cfg} onBuild={onBuildLadder} />}
    </div>
  );
}

function LadderBuilder({ cfg, onBuild }: { cfg: CoordinationConfig; onBuild: () => Promise<void> }) {
  const arms = ladderArms(cfg);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const build = async () => {
    setBusy(true);
    try {
      await onBuild();
      setAsking(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PlainSection
      icon={<Layers className="h-4 w-4 text-muted-foreground" />}
      title="Compare step by step"
      help={`Makes ${arms.length} copies of this scenario. Each one adds one more capability, so after running them you can see what each step is worth.`}
    >
      <ol className="list-inside list-decimal columns-1 text-xs text-muted-foreground sm:columns-2">
        {arms.map((a) => <li key={a.suffix} className="py-0.5">{a.suffix[0].toUpperCase() + a.suffix.slice(1)}</li>)}
      </ol>
      {asking ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span>Create {arms.length} new scenarios next to this one?</span>
          <Button type="button" size="sm" disabled={busy} className={btn} onClick={() => void build()}>
            {busy ? "Creating…" : `Yes, create ${arms.length}`}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={busy} className={btn} onClick={() => setAsking(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div>
          <Button type="button" variant="outline" size="sm" className={btn} onClick={() => setAsking(true)}>
            Create the comparison scenarios
          </Button>
        </div>
      )}
    </PlainSection>
  );
}

function KeyCustomers({ cfg, onChange, rows }: Pick<Props, "cfg" | "onChange" | "rows">) {
  const keys = Array.isArray(cfg.key_customers) ? (cfg.key_customers as string[]) : [];
  const toggle = (c: string) => {
    const next = keys.includes(c) ? keys.filter((k) => k !== c) : [...keys, c].sort();
    onChange({ ...cfg, key_customers: next });
  };
  return (
    <PlainSection
      icon={<Crown className="h-4 w-4 text-muted-foreground" />}
      title="Key customers"
      help="They are the last ones asked to wait for an order, and can confirm their orders early."
    >
      {rows.customers.length === 0 ? (
        <p className="text-xs text-muted-foreground">This project has no customers on its outbound lanes yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {rows.customers.map((c) => {
            const active = keys.includes(c);
            return (
              <Button key={c} type="button" size="sm" variant={active ? "default" : "outline"}
                aria-pressed={active} className={cn(btn, "min-w-12")} onClick={() => toggle(c)}>
                {c}
              </Button>
            );
          })}
        </div>
      )}
      {keys.filter((k) => !rows.customers.includes(k)).map((k) => (
        <HeadsUp key={k}>{k} doesn't buy anything in this project, so it will be ignored.</HeadsUp>
      ))}
    </PlainSection>
  );
}

function NexusRanking({ cfg, onChange, projectId }: Pick<Props, "cfg" | "onChange" | "projectId">) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const ranked = rankedScores(cfg.nexus_scores as Record<string, number> | undefined);
  const prov = ((cfg.provenance as Record<string, unknown> | undefined)?.nexus ?? null) as
    { finished_at?: string | null; data_is_current?: boolean | null; kinds?: Record<string, string> } | null;
  const kind = (id: string) => (prov?.kinds?.[id] === "supplier" ? "Supplier" : prov?.kinds?.[id] === "material" ? "Material" : "");

  const importRanking = async () => {
    if (!projectId || !user?.id) return;
    setBusy(true);
    try {
      const { data, error } = await (supabase as unknown as NexusRpc).rpc("get_nexus_stress_results", {
        p_project_id: projectId,
        p_user_id: user.id,
      });
      if (error) throw new Error(error.message);
      const battery = (data ?? { run_id: null }) as NexusBattery;
      if (!battery.run_id) {
        toast.info("This project has no stress test results yet. Run one from the Nexus card first.");
        return;
      }
      onChange(withNexusScores(cfg, battery));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PlainSection
      icon={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
      title="What to protect first"
      help="Taken from this project's stress test: how much money the company loses when each item fails."
      action={
        <div className="flex gap-1.5">
          {ranked.length > 0 && (
            <Button type="button" variant="ghost" size="sm" className={btn}
              onClick={() => onChange({ ...cfg, nexus_scores: {} })}>
              Clear
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" disabled={!projectId || !user?.id || busy} className={btn}
            onClick={() => void importRanking()}>
            {busy ? "Loading…" : ranked.length ? "Update from stress test" : "Load from stress test"}
          </Button>
        </div>
      }
    >
      {ranked.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Nothing loaded yet. Without it, the preparation budget doesn't know where to go.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60 text-[13px]">
          {ranked.slice(0, 6).map(([id, eur], i) => (
            <li key={id} className="flex items-center gap-3 px-3 py-1.5">
              <span className="w-4 text-right tabular-nums text-muted-foreground">{i + 1}</span>
              <span>
                {kind(id) && <span className="text-muted-foreground">{kind(id)} </span>}
                <span className="font-medium">{id}</span>
              </span>
              <span className="ml-auto tabular-nums">{formatMoney(eur)} <span className="text-muted-foreground">per outage</span></span>
            </li>
          ))}
          {ranked.length > 6 && (
            <li className="px-3 py-1.5 text-xs text-muted-foreground">and {ranked.length - 6} more</li>
          )}
        </ol>
      )}
      {prov?.finished_at && (
        <p className="text-xs text-muted-foreground">
          Stress test from {new Date(prov.finished_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}.
          {prov.data_is_current === false && " The project's data has changed since then, so consider re-running it."}
        </p>
      )}
    </PlainSection>
  );
}

function DemandSignals({ cfg, onChange, rows, shocks }: Pick<Props, "cfg" | "onChange" | "rows" | "shocks">) {
  const signals = Array.isArray(cfg.demand_signals) ? (cfg.demand_signals as CoordinationDemandSignal[]) : [];
  const set = (next: CoordinationDemandSignal[]) => onChange({ ...cfg, demand_signals: next });
  const patch = (i: number, p: Partial<CoordinationDemandSignal>) =>
    set(signals.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const covered = (sh: DemandShock) =>
    signals.some((s) => s.product_id === sh.product_id && (s.customer_id ?? null) === (sh.customer_id ?? null)
      && s.start_week === sh.start_week);
  const uncovered = shocks.filter((sh) => !covered(sh));

  return (
    <PlainSection
      icon={<Megaphone className="h-4 w-4 text-muted-foreground" />}
      title="What customers have told us"
      help="Early warnings the agents can plan around. What really happens to demand is set in the scenario's schedule."
      action={uncovered.length > 0 ? (
        <Button type="button" variant="outline" size="sm" className={btn}
          onClick={() => set([...signals, ...uncovered.map((sh) => demandSignalFromShock(sh))])}>
          Warn 8 weeks ahead of {uncovered.length === 1 ? "the demand change" : `the ${uncovered.length} demand changes`}
        </Button>
      ) : undefined}
    >
      {signals.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No warnings yet. With one, sales can move orders before a rush and purchasing can buy ahead.
        </p>
      )}
      {signals.map((s, i) => {
        const problem = demandSignalProblem(s, rows);
        return (
          <div key={i} className="flex flex-col gap-3 rounded-md border border-border/70 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-[13px]">
                <span className="text-muted-foreground">Heard in week {s.sensed_week}: </span>
                <span className="font-medium">
                  {describeShock({ product_id: s.product_id, customer_id: s.customer_id, start_week: s.start_week,
                    duration_weeks: s.duration_weeks, factor: s.factor_estimate })}
                </span>
              </p>
              <Button type="button" variant="ghost" size="sm" className="h-7 min-h-11 px-2 text-xs text-muted-foreground md:min-h-0"
                onClick={() => set(signals.filter((_, j) => j !== i))}>
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <NumberInput label="Heard in week" value={s.sensed_week} min={0} whole
                onCommit={(n) => patch(i, { sensed_week: n })} />
              <NumberInput label="Expected from week" value={s.start_week} min={0} whole
                onCommit={(n) => patch(i, { start_week: n })} />
              <NumberInput label="Expected change" suffix="%" step="5" value={s.factor_estimate} min={-100} max={400}
                toShown={factorToPct} fromShown={pctToFactor} onCommit={(f) => patch(i, { factor_estimate: f })} />
              <div className="flex flex-col gap-1">
                <Label className="text-xs font-normal text-muted-foreground">How sure</Label>
                <select aria-label="How sure"
                  className={cn("w-full px-2.5 text-sm outline-none", FIELD_H, FIELD_BOX)}
                  value={s.status ?? "verified"}
                  onChange={(e) => patch(i, { status: e.target.value as CoordinationDemandSignal["status"] })}>
                  {SIGNAL_STATUSES.map((st) => <option key={st} value={st}>{STATUS_WORDS[st] ?? st}</option>)}
                </select>
              </div>
            </div>
            {problem && <HeadsUp>{problem}</HeadsUp>}
          </div>
        );
      })}
    </PlainSection>
  );
}
