import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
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
import { describeShock, type DemandRows, type DemandShock } from "@/lib/sim/demandShocks";
import { Crown, Gauge, Layers, Megaphone, ShieldCheck } from "lucide-react";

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

/**
 * The control tower's inputs (multi-agent-coordination.md §11): who the key
 * accounts are, what the analyst ranks as the nexus (read from the project's
 * stress battery, never typed), and what the customers have told sales. The
 * levers themselves are settings in the group above; this block holds the
 * lists, and says what the settings leave undone.
 */
export function ControlTowerBlock({ cfg, onChange, rows, shocks, projectId, onBuildLadder }: Props) {
  const on = controlTowerOn(cfg);
  const notes = towerNotes(cfg, shocks);
  return (
    <div className="flex flex-col gap-3 border-t border-border/60 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[11px]">
          <Gauge className="h-3.5 w-3.5" />
          Control tower
          <span className="font-normal text-muted-foreground">
            — prepare for the nexus, sense demand, respond across departments, rehearse each plan
          </span>
        </Label>
        <Button type="button" variant={on ? "secondary" : "outline"} size="sm" disabled={on}
          className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
          onClick={() => onChange(withControlTower(cfg))}>
          {on ? "Full control tower on" : "Turn on the full control tower"}
        </Button>
      </div>
      {notes.map((n) => (
        <p key={n} className="text-[10px] text-amber-700 dark:text-amber-400">{n}</p>
      ))}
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
    <div className="flex flex-col gap-1.5 rounded-sm border border-dashed border-border p-2">
      <Label className="flex items-center gap-1.5 text-[11px]">
        <Layers className="h-3.5 w-3.5" />
        Comparison ladder
        <span className="font-normal text-muted-foreground">
          — this scenario's world, one more act per step, ready to run and compare
        </span>
      </Label>
      <ol className="flex flex-wrap gap-1 text-[10px] text-muted-foreground">
        {arms.map((a, i) => (
          <li key={a.suffix}>
            <Badge variant="outline" className="text-[10px] font-normal">{i + 1}. {a.suffix}</Badge>
          </li>
        ))}
      </ol>
      {asking ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span>Create {arms.length} new scenarios beside this one?</span>
          <Button type="button" size="sm" disabled={busy} className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
            onClick={() => void build()}>
            {busy ? "Creating…" : `Create ${arms.length} scenarios`}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={busy}
            className="h-7 min-h-11 px-2 text-[11px] md:min-h-0" onClick={() => setAsking(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div>
          <Button type="button" variant="outline" size="sm" className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
            onClick={() => setAsking(true)}>
            Build the comparison ladder
          </Button>
        </div>
      )}
    </div>
  );
}

function KeyCustomers({ cfg, onChange, rows }: Pick<Props, "cfg" | "onChange" | "rows">) {
  const keys = Array.isArray(cfg.key_customers) ? (cfg.key_customers as string[]) : [];
  const toggle = (c: string) => {
    const next = keys.includes(c) ? keys.filter((k) => k !== c) : [...keys, c].sort();
    onChange({ ...cfg, key_customers: next });
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="flex items-center gap-1.5 text-[11px]">
        <Crown className="h-3.5 w-3.5" />
        Key accounts
        <span className="font-normal text-muted-foreground">
          — asked last to move an order; confirm their orders early when that lever is on
        </span>
      </Label>
      {rows.customers.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">This project's outbound lanes name no customer yet.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {rows.customers.map((c) => {
            const active = keys.includes(c);
            return (
              <Button key={c} type="button" size="sm" variant={active ? "default" : "outline"}
                aria-pressed={active}
                className="h-7 min-h-11 px-2.5 text-[11px] md:min-h-0"
                onClick={() => toggle(c)}>
                {c}
              </Button>
            );
          })}
        </div>
      )}
      {keys.filter((k) => !rows.customers.includes(k)).map((k) => (
        <span key={k} className="text-[10px] text-amber-700 dark:text-amber-400">
          {k} buys nothing in this project — the mapper skips it
        </span>
      ))}
    </div>
  );
}

function NexusRanking({ cfg, onChange, projectId }: Pick<Props, "cfg" | "onChange" | "projectId">) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const ranked = rankedScores(cfg.nexus_scores as Record<string, number> | undefined);
  const prov = ((cfg.provenance as Record<string, unknown> | undefined)?.nexus ?? null) as
    { run_id?: string | null; finished_at?: string | null; data_is_current?: boolean | null } | null;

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
        toast.info("This project has no published stress battery yet — run one from the Nexus card first.");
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
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[11px]">
          <ShieldCheck className="h-3.5 w-3.5" />
          What to protect first
          <span className="font-normal text-muted-foreground">— the simulator's own ranking of what the company cannot lose</span>
        </Label>
        <div className="flex gap-1.5">
          {ranked.length > 0 && (
            <Button type="button" variant="ghost" size="sm" className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
              onClick={() => onChange({ ...cfg, nexus_scores: {} })}>
              Clear
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" disabled={!projectId || !user?.id || busy}
            className="h-7 min-h-11 px-2 text-[11px] md:min-h-0" onClick={() => void importRanking()}>
            {busy ? "Reading the battery…" : ranked.length ? "Refresh from the stress battery" : "Import from the stress battery"}
          </Button>
        </div>
      </div>
      {ranked.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          None. Preparedness by nexus funds protection in the order the project's critical-node stress battery
          gives; without one it funds nothing.
        </p>
      ) : (
        <ol className="flex flex-col gap-0.5 text-[11px]">
          {ranked.slice(0, 6).map(([id, eur], i) => (
            <li key={id} className="flex items-center gap-2">
              <span className="w-4 text-right text-muted-foreground">{i + 1}</span>
              <span className="font-medium">{id}</span>
              <span className="ml-auto tabular-nums text-muted-foreground">€{Math.round(eur).toLocaleString()} lost per outage</span>
            </li>
          ))}
          {ranked.length > 6 && (
            <li className="text-[10px] text-muted-foreground">…and {ranked.length - 6} more</li>
          )}
        </ol>
      )}
      {prov && (
        <span className="text-[10px] text-muted-foreground">
          From the stress battery{prov.finished_at ? ` prepared ${new Date(prov.finished_at).toLocaleString()}` : ""}.
          {prov.data_is_current === false && " The project's data has changed since — refresh after re-running it."}
        </span>
      )}
    </div>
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
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[11px]">
          <Megaphone className="h-3.5 w-3.5" />
          Demand signals
          <span className="font-normal text-muted-foreground">— what customers have told sales; information only</span>
        </Label>
        <Button type="button" variant="outline" size="sm" disabled={uncovered.length === 0}
          className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
          onClick={() => set([...signals, ...uncovered.map((sh) => demandSignalFromShock(sh))])}>
          {uncovered.length
            ? `Hear of ${uncovered.length} demand change${uncovered.length === 1 ? "" : "s"} 8 weeks ahead`
            : "Every demand change has a signal"}
        </Button>
      </div>
      {signals.length === 0 && (
        <p className="text-[11px] text-muted-foreground">
          None. A signal lets sales pull orders in before a surge and the plan buy for it; the scenario's demand
          changes decide what really happens.
        </p>
      )}
      {signals.map((s, i) => {
        const problem = demandSignalProblem(s, rows);
        return (
          <div key={i} className="flex flex-col gap-2 rounded-sm border border-border/60 p-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-medium">
                {describeShock({ product_id: s.product_id, customer_id: s.customer_id, start_week: s.start_week,
                  duration_weeks: s.duration_weeks, factor: s.factor_estimate })}
              </span>
              <Badge variant="outline" className="text-[10px] font-normal">heard week {s.sensed_week}</Badge>
              <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 min-h-11 px-2 text-[11px] md:min-h-0"
                onClick={() => set(signals.filter((_, j) => j !== i))}>
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Num label="Heard (week)" value={s.sensed_week} step="1" min={0} whole
                onCommit={(n) => patch(i, { sensed_week: n })} />
              <Num label="Expected from (week)" value={s.start_week} step="1" min={0} whole
                onCommit={(n) => patch(i, { start_week: n })} />
              <Num label="Expected factor" value={s.factor_estimate} step="0.05" min={0} max={5}
                onCommit={(n) => patch(i, { factor_estimate: n })} />
              <div className="flex flex-col gap-1">
                <Label className="text-[10px] text-muted-foreground">Corroboration</Label>
                <select aria-label="Demand signal corroboration"
                  className={cn("w-full px-2 outline-none", FIELD_H, FIELD_BOX)}
                  value={s.status ?? "verified"}
                  onChange={(e) => patch(i, { status: e.target.value as CoordinationDemandSignal["status"] })}>
                  {SIGNAL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            </div>
            {problem && <span className="text-[10px] text-amber-700 dark:text-amber-400">{problem}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Num({
  label, value, step, min, max, whole, onCommit,
}: { label: string; value: number; step: string; min: number; max?: number; whole?: boolean; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-[10px] text-muted-foreground">{label}</Label>
      <Input type="number" step={step} min={min} max={max} aria-label={label} value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          const ok = e.target.value !== "" && Number.isFinite(n) && n >= min && (max == null || n <= max)
            && (!whole || Number.isInteger(n));
          if (ok) onCommit(n);
        }}
        onBlur={() => setText(String(value))}
        className="h-8 min-h-11 text-xs md:min-h-0" />
    </div>
  );
}
