import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import {
  SETTING_STEPS, settingMeaning, settingStep,
  EDGE_CONFIDENCES,
  RESOLVED_SETTINGS,
  SIGNAL_STATUSES,
  backupSupplierSuppressed,
  cartographerEdges,
  changedSettings,
  edgeProblem,
  editSignal,
  mergeEdges,
  newSignal,
  readCoordination,
  settingProblem,
  settingValue,
  signalNotes,
  signalView,
  warmupWeek,
  withSetting,
  type CoordinationConfig,
  type CoordinationEdge,
  type CoordinationSignal,
  type ResolvedSetting,
  type SettingGroup,
  type SignalView,
  type SupplierRow,
} from "@/lib/sim/coordination";
import type { EvidenceRow } from "../../../supabase/functions/_shared/networkEvidence";
import { Network, Radar, Users } from "lucide-react";
import { ControlTowerBlock } from "./ControlTowerBlock";
import type { DemandRows, DemandShock } from "@/lib/sim/demandShocks";

interface Props {
  /** `effective.coordination` — the merged entry the run reads. */
  value: unknown;
  onChange: (next: CoordinationConfig) => void;
  projectId: string | null;
  supplierIds: readonly string[];
  /** The project's supplier rows (id + name) — the Cartographer's triples name
   *  firms, so the import matches on the name as well as the id. */
  suppliers: readonly SupplierRow[];
  /** The scenario's active recovery responses (for the P-S.1 interplay note). */
  responses: readonly string[];
  /** Recovery's own switch: off means the agents are off too. */
  recoveryEnabled: boolean;
  warmup?: { days?: number | null; mode?: string | null; horizonDays?: number | null };
  /** The project's customer × product rows, for key accounts and demand signals. */
  demandRows?: DemandRows;
  /** The scenario's demand changes — the agents hear of them only through signals. */
  shocks?: readonly DemandShock[];
  /** Create the comparison ladder's scenarios from this one. */
  onBuildLadder?: () => Promise<void>;
}

const NO_ROWS: DemandRows = { products: [], customers: [], byCustomer: {}, byProduct: {} };

const GROUP_TITLES: Record<SettingGroup, string> = {
  planning: "How they plan",
  capabilities: "What they may do",
  tower: "What the departments may do",
  limits: "Spending and bidding limits",
};

/** Words for the engine's enum values, where the value itself is a code. */
const OPTION_WORDS: Record<string, Record<string, string>> = {
  mode: { mas: "Agents negotiate", central: "One central planner" },
  prep_ranking: { none: "Off", nexus: "Most important items first (stress test)", volume: "Biggest spend first" },
};

/** How sure a warning or a map link is, in words. */
const SURE_WORDS: Record<string, string> = {
  verified: "Confirmed",
  corroborated: "Heard from several sources",
  provisional: "Not confirmed yet",
  inferred: "Guessed from data",
};

/** "disruption-sentinel" → "Disruption Sentinel". */
const sourceName = (src: string) => src.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** A detail setting is shown only while its lever is on. */
function leverOn(cfg: CoordinationConfig, key: string): boolean {
  const lever = RESOLVED_SETTINGS.find((x) => x.key === key);
  if (!lever) return true;
  const v = settingValue(cfg, lever);
  return v !== false && v !== "none" && v != null;
}

/**
 * The coordinating agents (P-X.2) for THIS scenario — `recovery_overrides.coordination`.
 *
 * Every default, range and choice is the engine's (registry export); the panel
 * shows a value as the default until the user changes it, and stores only what
 * changed. Risk signals come from the Disruption Sentinel or are typed here;
 * exposure edges come from the Network Cartographer's evidence. What the run
 * does with an entry that cannot reach the engine is said beside the entry.
 */
export function CoordinationPanel({
  value, onChange, projectId, supplierIds, suppliers, responses, recoveryEnabled, warmup,
  demandRows = NO_ROWS, shocks = [], onBuildLadder,
}: Props) {
  const cfg = useMemo(() => readCoordination(value), [value]);
  const signals = cfg.risk_signals ?? [];
  const edges = cfg.exposure_map ?? [];
  const tw = warmupWeek(warmup);
  const autoWarmup = !!warmup && String(warmup.mode ?? "").toLowerCase() !== "manual";
  const changed = changedSettings(cfg);

  const save = (next: CoordinationConfig) => onChange(next);
  const setSignals = (next: CoordinationSignal[]) => save({ ...cfg, risk_signals: next });
  const setEdges = (next: CoordinationEdge[]) => save({ ...cfg, exposure_map: next });

  return (
    <div className="flex flex-col gap-4 rounded-md border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span title="Policy P-X.2 in the catalogue">Coordinating agents</span>
            {cfg.enabled && changed.length > 0 && (
              <span className="text-xs font-normal text-muted-foreground">
                {changed.length === 1 ? "1 setting changed" : `${changed.length} settings changed`}
              </span>
            )}
          </span>
          <span className="text-xs text-muted-foreground">
            A team of software agents plans together each week: buying, production, sales and finance, plus one
            agent for each supplier. They look for spare capacity, stock up before trouble they have been warned
            about, and check whether suppliers keep their promises.{" "}
            <a href="/control-tower" className="underline underline-offset-2">See one quarter played</a>
            {" \u00b7 "}
            <a href="/control-tower?view=company" className="underline underline-offset-2">Three decisions only</a>
          </span>
        </div>
        <Switch
          aria-label="Coordinating agents"
          checked={cfg.enabled}
          onCheckedChange={(on) => save({ ...cfg, enabled: on })}
          className="-my-[10px] box-content py-[10px] md:my-0 md:box-border md:py-0"
        />
      </div>

      {cfg.enabled && !recoveryEnabled && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400">
          Recovery is switched off above, so the agents do not run either.
        </p>
      )}
      {backupSupplierSuppressed(cfg, responses) && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400">
          “Backup supplier” is also on. While the agents run it is not added — they reroute the same orders
          through their own negotiation, and both together would reroute them twice. Its backup lanes stay
          saved for a run without the agents.
        </p>
      )}

      {cfg.enabled && (
        <>
          <SettingsBlock cfg={cfg} onChange={save} />
          <ControlTowerBlock cfg={cfg} onChange={save} rows={demandRows} shocks={shocks} projectId={projectId}
            onBuildLadder={onBuildLadder} />
          <SignalsBlock
            signals={signals}
            edges={edges}
            supplierIds={supplierIds}
            warmupWeek={tw}
            autoWarmup={autoWarmup}
            onChange={setSignals}
          />
          <ExposureBlock
            edges={edges}
            supplierIds={supplierIds}
            suppliers={suppliers}
            projectId={projectId}
            onChange={setEdges}
          />
        </>
      )}
    </div>
  );
}

// ── settings ────────────────────────────────────────────────────────────────

function SettingsBlock({ cfg, onChange }: { cfg: CoordinationConfig; onChange: (c: CoordinationConfig) => void }) {
  const group = (g: SettingGroup) => (
    <div key={g} className="flex flex-col gap-3">
      <h4 className="text-[13px] font-medium">{GROUP_TITLES[g]}</h4>
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
        {RESOLVED_SETTINGS.filter((s) => s.group === g && (!s.needs || leverOn(cfg, s.needs))).map((s) => (
          <SettingField key={s.key} s={s} cfg={cfg} onChange={onChange} />
        ))}
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-5">
      {SETTING_STEPS.map((step) => {
        const levers = RESOLVED_SETTINGS.filter((s) => settingStep(s) === step.id && !s.needs);
        const on = levers.filter((s) => leverOn(cfg, s.key)).length;
        return (
          <div key={step.id} className="flex flex-col gap-3" data-step={step.id}>
            <h4 className="flex items-baseline gap-2 text-[13px] font-medium">
              {step.title}
              <span className="text-xs font-normal text-muted-foreground">{`${on} of ${levers.length} on`}</span>
            </h4>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
              {levers.map((s) => <SettingField key={s.key} s={s} cfg={cfg} onChange={onChange} />)}
            </div>
            {(() => {
              // The numbers behind a lever that is on: one line each when closed, the boxes when opened.
              const details = RESOLVED_SETTINGS.filter((s) => settingStep(s) === step.id && s.needs && leverOn(cfg, s.needs));
              if (details.length === 0) return null;
              const said = details.map((s) => settingMeaning(s.key, settingValue(cfg, s))).filter(Boolean);
              return (
                <details className="rounded-md border border-border/60 px-3 py-2" data-step-details={step.id}>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 text-xs md:min-h-0">
                    <span className="font-medium">Fine-tune</span>
                    <span className="text-muted-foreground">{said.join(" \u00b7 ")}</span>
                  </summary>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 pt-3 md:grid-cols-2">
                    {details.map((s) => <SettingField key={s.key} s={s} cfg={cfg} onChange={onChange} />)}
                  </div>
                </details>
              );
            })()}
          </div>
        );
      })}
      <details className="group rounded-md border border-border/60 px-3 py-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-medium md:min-h-0">
          More settings
          <span className="ml-2 font-normal text-muted-foreground">planning rhythm, spending and bidding limits</span>
        </summary>
        <div className="flex flex-col gap-5 pt-3">
          {group("planning")}
          {group("limits")}
        </div>
      </details>
    </div>
  );
}

function rangeText(s: ResolvedSetting): string {
  const parts: string[] = [];
  if (s.min != null && s.max != null) parts.push(`${s.min}–${s.max}`);
  else if (s.min != null) parts.push(`≥ ${s.min}`);
  if (s.unit && !["bool", "enum", "count", "probability", "ratio"].includes(s.unit)) parts.push(s.unit);
  return parts.join(" ");
}

function SettingField({
  s, cfg, onChange,
}: { s: ResolvedSetting; cfg: CoordinationConfig; onChange: (c: CoordinationConfig) => void }) {
  const current = settingValue(cfg, s);
  const isDefault = !Object.prototype.hasOwnProperty.call(cfg, s.key);
  const commit = (v: unknown) => onChange(withSetting(cfg, s, v));

  if (s.kind === "boolean") {
    return (
      <div className="flex items-start justify-between gap-3" title={s.hint}>
        <div className="flex min-w-0 flex-col">
          <span className="text-[13px]">{s.label}</span>
          <span className="text-xs text-muted-foreground">{s.hint}</span>
        </div>
        <Switch
          aria-label={s.label}
          checked={current === true}
          onCheckedChange={(v) => commit(v)}
          className="-my-[10px] box-content py-[10px] md:my-0 md:box-border md:py-0"
        />
      </div>
    );
  }

  const label = (
    <Label className="text-[13px] font-normal" title={rangeText(s) ? `Allowed: ${rangeText(s)}` : undefined}>
      {s.label}
      {!isDefault && <span className="ml-1.5 text-xs text-muted-foreground">(changed)</span>}
    </Label>
  );

  if (s.kind === "enum") {
    return (
      <div className="flex flex-col gap-1">
        {label}
        <select
          aria-label={s.label}
          className={cn("w-full px-2.5 outline-none", FIELD_H, FIELD_BOX)}
          value={String(current)}
          onChange={(e) => commit(e.target.value)}
        >
          {(s.options ?? []).map((o) => (
            <option key={o} value={o}>{OPTION_WORDS[s.key]?.[o] ?? o}</option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">{s.hint}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {label}
      <NumberField
        value={current == null ? null : Number(current)}
        step={s.kind === "integer" ? "1" : "any"}
        nullable={s.kind === "nullable_number"}
        placeholder={s.kind === "nullable_number" ? (s.key === "weekly_budget" ? "No limit" : "Automatic") : String(s.default ?? "")}
        problem={(v) => settingProblem(s, v)}
        onCommit={commit}
        ariaLabel={s.label}
      />
      {settingMeaning(s.key, current) && (
        <span className="text-xs font-medium tabular-nums" data-meaning={s.key}>{settingMeaning(s.key, current)}</span>
      )}
      <span className="text-xs text-muted-foreground">{s.hint}</span>
    </div>
  );
}

/** A number box that keeps what is typed and commits only a value the engine
 *  accepts; anything else is said under the box and not saved. */
function NumberField({
  value, step, nullable, placeholder, problem, onCommit, ariaLabel,
}: {
  value: number | null;
  step: string;
  nullable?: boolean;
  placeholder?: string;
  problem: (v: unknown) => string | null;
  onCommit: (v: number | null) => void;
  ariaLabel: string;
}) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setText(value == null ? "" : String(value));
    setErr(null);
  }, [value]);
  return (
    <>
      <Input
        type="number"
        step={step}
        aria-label={ariaLabel}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          if (raw === "") {
            if (nullable) {
              setErr(null);
              onCommit(null);
            }
            return;
          }
          const v = Number(raw);
          const why = problem(v);
          setErr(why);
          if (!why) onCommit(v);
        }}
        onBlur={() => {
          if (err || (text === "" && !nullable)) {
            setText(value == null ? "" : String(value));
            setErr(null);
          }
        }}
        className="h-8 min-h-11 text-xs md:min-h-0"
      />
      {err && <span className="text-[10px] text-destructive">{err} — not saved</span>}
    </>
  );
}

// ── risk signals ────────────────────────────────────────────────────────────

function SignalsBlock({
  signals, edges, supplierIds, warmupWeek: tw, autoWarmup, onChange,
}: {
  signals: CoordinationSignal[];
  edges: CoordinationEdge[];
  supplierIds: readonly string[];
  warmupWeek: number | null;
  autoWarmup: boolean;
  onChange: (next: CoordinationSignal[]) => void;
}) {
  const [target, setTarget] = useState("");
  const [week, setWeek] = useState(String(tw ?? 0));
  const upstream = useMemo(() => [...new Set(edges.map((e) => e.upstream_id))].sort(), [edges]);
  const patch = (i: number, p: Partial<SignalView>) =>
    onChange(signals.map((s, j) => (j === i ? editSignal(s, p) : s)));
  const remove = (i: number) => onChange(signals.filter((_, j) => j !== i));
  const add = () => {
    const w = Number(week);
    if (!target || !Number.isFinite(w) || w < 0) return;
    onChange([...signals, newSignal(target, w)]);
    setTarget("");
  };

  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      <div className="flex flex-col gap-0.5">
        <h4 className="flex items-center gap-1.5 text-[13px] font-medium">
          <Radar className="h-4 w-4 text-muted-foreground" />
          Risk warnings
        </h4>
        <p className="text-xs text-muted-foreground">
          Early warnings about a supplier, or a firm behind it. The agents stock up when they hear one; what
          really happens is set by the scenario’s events.
        </p>
      </div>
      {signals.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No warnings yet. Alerts sent from the Disruption Sentinel with “plan with agents” appear here, or add one below.
        </p>
      )}
      {signals.map((s, i) => {
        const v = signalView(s);
        const notes = signalNotes(v, supplierIds, edges, tw);
        return (
          <div key={i} className="flex flex-col gap-2 rounded-sm border border-border/60 p-2">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-medium">{v.target || "Unnamed"}</span>
              <span className="text-muted-foreground">
                {v.eventType.replace(/_/g, " ")}{v.source ? `, from ${sourceName(v.source)}` : ""}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto h-7 min-h-11 px-2 text-[11px] md:min-h-0"
                onClick={() => remove(i)}
              >
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <MiniNumber label="Heard in week" value={v.sensedWeek} step="1" min={0}
                onCommit={(n) => patch(i, { sensedWeek: n })} />
              <MiniNumber label="Expected outage (weeks)" value={round2(v.durationWeeks)} step="any" min={0.01}
                onCommit={(n) => patch(i, { durationWeeks: n })} />
              <MiniNumber label="Starts after (weeks)" value={round2(v.onsetDelayWeeks)} step="any" min={0}
                onCommit={(n) => patch(i, { onsetDelayWeeks: n })} />
              <div className="flex flex-col gap-1">
                <Label className="text-xs font-normal text-muted-foreground">How sure</Label>
                <select
                  aria-label="How sure"
                  className={cn("w-full px-2 outline-none", FIELD_H, FIELD_BOX)}
                  value={v.status}
                  onChange={(e) => patch(i, { status: e.target.value as SignalView["status"] })}
                >
                  {SIGNAL_STATUSES.map((st) => <option key={st} value={st}>{SURE_WORDS[st] ?? st}</option>)}
                </select>
              </div>
            </div>
            {notes.map((n) => (
              <span key={n} className="text-[10px] text-amber-700 dark:text-amber-400">{n}</span>
            ))}
          </div>
        );
      })}
      {autoWarmup && signals.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          The warm-up is detected from the run, so a signal sensed before it ends is moved to its end; the
          results count how many (“signals moved”).
        </p>
      )}
      <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[1fr_7rem_auto]">
        <div className="flex flex-col gap-1">
          <Label className="text-xs font-normal text-muted-foreground">Add a warning about</Label>
          <select
            aria-label="Signal target"
            className={cn("w-full px-2.5 outline-none", FIELD_H, FIELD_BOX, !target && "text-muted-foreground")}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value="">Choose…</option>
            {supplierIds.length > 0 && (
              <optgroup label="Project suppliers">
                {supplierIds.map((id) => <option key={`s-${id}`} value={id}>{id}</option>)}
              </optgroup>
            )}
            {upstream.length > 0 && (
              <optgroup label="Upstream firms in the exposure map">
                {upstream.map((id) => <option key={`u-${id}`} value={id}>{id}</option>)}
              </optgroup>
            )}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs font-normal text-muted-foreground">Heard in week</Label>
          <Input type="number" min={0} step="1" value={week} aria-label="Sensed week"
            onChange={(e) => setWeek(e.target.value)} className="h-8 min-h-11 text-xs md:min-h-0" />
        </div>
        <Button type="button" variant="outline" size="sm" disabled={!target}
          className="h-8 min-h-11 px-3 text-[11px] md:min-h-0" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function MiniNumber({
  label, value, step, min, onCommit,
}: { label: string; value: number; step: string; min: number; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-[10px] text-muted-foreground">{label}</Label>
      <Input
        type="number"
        step={step}
        min={min}
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n) && n >= min) onCommit(n);
        }}
        onBlur={() => setText(String(value))}
        className="h-8 min-h-11 text-xs md:min-h-0"
      />
    </div>
  );
}

// ── exposure map ────────────────────────────────────────────────────────────

/** `external_evidence` is not in the generated client types; the read is one
 *  SELECT under its `read_all` policy, typed to the columns it takes. */
type EvidenceRead = {
  from: (t: "external_evidence") => {
    select: (cols: string) => {
      eq: (c: "project_id", v: string) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
    };
  };
};

function ExposureBlock({
  edges, supplierIds, suppliers, projectId, onChange,
}: {
  edges: CoordinationEdge[];
  supplierIds: readonly string[];
  suppliers: readonly SupplierRow[];
  projectId: string | null;
  onChange: (next: CoordinationEdge[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [lastImport, setLastImport] = useState<string | null>(null);

  const importMap = async () => {
    if (!projectId) return;
    setBusy(true);
    try {
      const ev = await (supabase as unknown as EvidenceRead)
        .from("external_evidence")
        .select("id, source_id, content_hash, confidence, triple, lei")
        .eq("project_id", projectId);
      if (ev.error) throw new Error(ev.error.message);
      const result = cartographerEdges((ev.data ?? []) as EvidenceRow[], [...suppliers]);
      const { next, added } = mergeEdges(edges, result.edges);
      if (added > 0) onChange(next);
      const parts = [`${added} new edge${added === 1 ? "" : "s"} from ${result.edges.length} mapped`];
      if (result.unresolved) parts.push(`${result.unresolved} name a customer that is not a supplier here`);
      setLastImport(parts.join("; "));
      if (result.edges.length === 0) {
        toast.info("The Network Cartographer has no SuppliesTo evidence that reaches this project’s suppliers.");
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const patch = (i: number, confidence: CoordinationEdge["confidence"]) =>
    onChange(edges.map((e, j) => (j === i ? { ...e, confidence } : e)));
  const remove = (i: number) => onChange(edges.filter((_, j) => j !== i));

  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="flex items-center gap-1.5 text-[13px] font-medium">
            <Network className="h-4 w-4 text-muted-foreground" />
            Who supplies our suppliers
          </h4>
          <p className="text-xs text-muted-foreground">
            The firms further upstream behind each supplier, so a warning about them reaches the agents in time.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!projectId || busy}
          className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
          onClick={() => void importMap()}
        >
          {busy ? "Loading…" : "Load from Network Cartographer"}
        </Button>
      </div>
      {lastImport && <p className="text-[10px] text-muted-foreground">{lastImport}</p>}
      {edges.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Nothing loaded. Without it, the agents only react to warnings that name one of our suppliers directly.
        </p>
      )}
      {edges.map((e, i) => {
        const problem = edgeProblem(e, supplierIds);
        const prov = (e.provenance ?? {}) as Record<string, unknown>;
        return (
          <div key={`${e.upstream_id}|${e.supplier_id}|${i}`}
            className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 px-3 py-2 text-[13px]">
            <span className="font-medium">{e.upstream_id}</span>
            <span className="text-muted-foreground">is upstream of supplier</span>
            <span className="font-medium">{e.supplier_id}</span>
            {typeof prov.source === "string" && (
              <span className="text-xs text-muted-foreground">from {sourceName(prov.source)}</span>
            )}
            <select
              aria-label={`Confidence of ${e.upstream_id} to ${e.supplier_id}`}
              className={cn("ml-auto px-2 outline-none", FIELD_H, FIELD_BOX)}
              value={e.confidence ?? "verified"}
              onChange={(ev) => patch(i, ev.target.value as CoordinationEdge["confidence"])}
            >
              {EDGE_CONFIDENCES.map((c) => <option key={c} value={c}>{SURE_WORDS[c] ?? c}</option>)}
            </select>
            <Button type="button" variant="ghost" size="sm" className="h-7 min-h-11 px-2 text-[11px] md:min-h-0"
              onClick={() => remove(i)}>
              Remove
            </Button>
            {problem && <span className="w-full text-[10px] text-amber-700 dark:text-amber-400">{problem}</span>}
          </div>
        );
      })}
    </div>
  );
}
