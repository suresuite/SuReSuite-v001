import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DIALOG_AS_SHEET } from "@/components/shared";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogDescription, ResponsiveDialogFooter, ResponsiveDialogHeader, ResponsiveDialogTitle } from "@/components/shared/ResponsiveDialog";
import { useScenarios, type Scenario } from "@/hooks/useScenarios";
import { usePolicies } from "@/hooks/usePolicies";
import { useItemMasters } from "@/hooks/useItemMasters";
import { useModelValidation } from "@/hooks/useModelValidation";
import { useValidatedBaseline } from "@/hooks/useValidatedBaseline";
import { buildScenarioSeed, uniqueName } from "@/lib/sim/scenarioSeed";
import { isValidationBaseline } from "@/lib/sim/validationBaseline";
import { engineWeeks } from "@/lib/sim/planningTime";
import { useProjectCalendar } from "@/hooks/useProjectCalendar";
import { isCalendarDate } from "@/lib/sim/calendarWeeks";
import { projectWindow, windowHorizonDays } from "@/lib/sim/projectWindow";
import { calendarReading, withStart } from "@/lib/sim/startAnchor";
import {
  DISRUPTION_RULE,
  DISRUPTION_TERMS,
  PLANT_TARGET,
  addBlockedReason,
  describeEvent,
  effectMeaning,
  judgeTarget,
  newEvent,
  resolveDisruptionNode,
  supplierTarget,
  type ScheduleEvent,
} from "@/lib/sim/disruptionEvents";
import { scheduleFindings } from "../../../supabase/functions/_shared/disruptionRules";
import {
  CapacityLostStepper,
  FIELD_BOX,
  FIELD_H,
  Field,
  Segmented,
  StartTimeControl,
  WeeksStepper,
  durationHint,
  hintOf,
  startHint,
} from "@/components/sim/DisruptionFields";

/**
 * "Add disruption event" on the Firm-, Product- and Process-level pages (WP 9.4 slice 7).
 *
 * It writes ONE thing: an event in `scenarios.disruption_schedule`, built by the
 * same module as the Lab's editor and checked by the same rule as the sim-command
 * gate — so a node picked on a map lands as exactly the event the engine runs, or
 * the dialog says, before anything is written, why it would not. It no longer
 * writes `create_disruption_scenario_v2`'s four tables, which no run reads (§4 D48,
 * D228; a §16 decision).
 *
 * The node is the one clicked on the map; it is not chosen again here. A node the engine cannot
 * disrupt (anything but a supplier of this project or the plant) gets one box saying so, and
 * nothing else. The effect starts unselected: choosing one shows its own parameter in a slot of
 * fixed height, so nothing moves.
 * Every label is `DISRUPTION_TERMS`, the engine's own words, shared with the Lab.
 */
export function NetworkDisruptionDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodeId: string | null;
  projectId: string | null;
  /** the project's plant name, so the plant node maps to the engine's `plant` */
  plantName?: string | null;
  /** a node the page names by something other than the engine's id (the firm page: a uuid) is found by its name and tier */
  nodeLabel?: string | null;
  nodeTier?: string | null;
  onSuccess?: () => void;
}) {
  // The data hooks load only while the dialog is open.
  return (
    <ResponsiveDialog open={props.open} onOpenChange={props.onOpenChange}>
      {/* Two columns from `md`, so the form is short rather than a full-height column; the cap and
          scroll are for a small window, where the desktop sheet would otherwise run off it. */}
      <ResponsiveDialogContent
        className={cn(DIALOG_AS_SHEET, "sm:max-w-3xl md:max-w-3xl md:max-h-[92svh] md:overflow-y-auto md:gap-3")}
      >
        {props.open && props.projectId ? <Body {...props} projectId={props.projectId} /> : null}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type Dest = "new" | "existing";
type Effect = "delay" | "partial";

function Body({
  onOpenChange,
  nodeId: pageNodeId,
  nodeLabel,
  nodeTier,
  projectId,
  plantName,
  onSuccess,
}: {
  onOpenChange: (open: boolean) => void;
  nodeId: string | null;
  nodeLabel?: string | null;
  nodeTier?: string | null;
  projectId: string;
  plantName?: string | null;
  onSuccess?: () => void;
}) {
  const navigate = useNavigate();
  const { scenarios, create, update } = useScenarios(projectId);
  const { currentHash: policyHash } = usePolicies(projectId);
  const { suppliers, loading: mastersLoading } = useItemMasters(projectId);
  const cred = useModelValidation(projectId);
  const calendarRow = useProjectCalendar(projectId);
  const projWindow = projectWindow(calendarRow.projectStart, calendarRow.projectEnd);
  const validated = useValidatedBaseline({
    scenarios, cred, policyHash,
    windowHorizonDays: projWindow ? windowHorizonDays(projWindow) : null,
  });

  const supplierIds = useMemo(() => suppliers.map((s) => s.supplier_id).filter(Boolean), [suppliers]);
  // The supplier list arrives a moment after the dialog opens. Until it has, a node cannot be judged:
  // it would be reported as "not a supplier of this project" for an instant, then corrected.
  const [sawLoading, setSawLoading] = useState(false);
  useEffect(() => {
    if (mastersLoading) setSawLoading(true);
  }, [mastersLoading]);
  const suppliersReady = suppliers.length > 0 || (sawLoading && !mastersLoading);

  // The clicked node, as the engine names it (the firm page's uuid becomes the supplier of the same name, or the plant).
  const { id: nodeId, shown: nodeShown } = useMemo(
    () => resolveDisruptionNode({ nodeId: pageNodeId, nodeLabel, nodeTier, plantName, suppliers }),
    [pageNodeId, nodeLabel, nodeTier, plantName, suppliers],
  );
  // The selected node, as the engine would name it.
  const nodeTarget = useMemo(() => {
    const id = nodeId ?? "";
    if (!id) return "";
    if (plantName && id.trim().toLowerCase() === plantName.trim().toLowerCase()) return PLANT_TARGET;
    if (supplierIds.includes(id)) return supplierTarget(id);
    return id;
  }, [nodeId, plantName, supplierIds]);
  const nodeJudged = judgeTarget(nodeTarget, supplierIds);
  // The target is the clicked node, or nothing when the engine cannot disrupt it.
  const target = nodeJudged.reason ? "" : nodeTarget;

  const full = DISRUPTION_RULE.full_outage_pct;
  // No effect is chosen until the person chooses one; each shows its own parameter.
  const [effect, setEffect] = useState<Effect | null>(null);
  const [share, setShare] = useState(50);
  const [event, setEvent] = useState<ScheduleEvent>(() => newEvent(""));
  const [dest, setDest] = useState<Dest>("new");
  const [existingId, setExistingId] = useState<string>("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEvent((e) => ({ ...newEvent(e.target, validated.baseline?.warmup_days), target: e.target }));
  }, [validated.baseline?.warmup_days]);
  useEffect(() => {
    const label = nodeId || "node";
    setName(uniqueName(`${label} disruption`, scenarios.map((s) => s.name)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId, scenarios.length]);

  const ev: ScheduleEvent = { ...event, target, magnitude_pct: effect === "partial" ? share : full };
  const experiments = scenarios.filter((s) => !isValidationBaseline(s));
  const existing = experiments.find((s) => s.id === existingId) ?? null;
  const schedule = dest === "existing" && existing ? [...(existing.disruption_schedule ?? []), ev] : [ev];
  const findings = target
    ? scheduleFindings(
        suppliers as unknown as Record<string, unknown>[],
        schedule as unknown as Record<string, unknown>[],
        DISRUPTION_RULE,
      )
    : [];
  const capReason = dest === "existing" && existing ? addBlockedReason(existing.disruption_schedule ?? []) : null;
  const saveBlocker =
    capReason ??
    (dest === "existing" && !existing ? "Choose the scenario that receives this event." : null) ??
    (dest === "new" && !name.trim() ? "Name the new scenario." : null);
  const blocker = !suppliersReady
    ? "Loading this project's suppliers…"
    : !nodeId
    ? "Select the plant or a supplier on the map first."
    : nodeJudged.reason
    ? "Disruption events can only be created for the plant or a supplier."
    : !effect
    ? "Choose how the node fails: delay its deliveries, or reduce its capacity."
    : saveBlocker;
  // The node cannot take an event at all: the dialog is only that message.
  const nodeRefused = suppliersReady && (!nodeId || !!nodeJudged.reason);

  // Run week 0 is the project start (PLAN.md §4 D318). The old hint dated
  // week t as start + 7(t − 1) — one week early against the engine's 0-based clock.
  const { projectStart } = calendarRow;
  const calendar = isCalendarDate(projectStart) ? calendarReading(projectStart, ev.start_day) : null;

  const submit = async () => {
    if (blocker) return;
    setBusy(true);
    try {
      let saved: Scenario | null = null;
      if (dest === "new") {
        saved = await create(
          name.trim(),
          buildScenarioSeed({
            name: name.trim(),
            world: validated.world,
            baseline: validated.baseline,
            disruption_schedule: [ev],
            from_network: true,
          }),
        );
        // Born in the validated world, so it can inherit the validation (§4 D219).
        if (saved) void cred.applyIfValidated(saved, policyHash);
      } else if (existing) {
        await update(existing.id, { disruption_schedule: [...(existing.disruption_schedule ?? []), ev] });
        saved = existing;
      }
      if (!saved) return;
      const id = saved.id;
      toast.success(`Disruption event added to "${saved.name}": ${describeEvent(ev)}`, {
        action: {
          label: "Open in Simulation Lab",
          onClick: () => navigate(`/simulation-lab?scenario_id=${id}&pane=recovery`),
        },
      });
      onSuccess?.();
      onOpenChange(false);
    } catch (e) {
      toast.error(`Could not save the disruption event: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const kind = nodeTarget === PLANT_TARGET ? "Plant" : "Supplier";
  const destName = dest === "new" ? name.trim() : existing?.name;
  const horizonWeeks = validated.world.horizon_days ? engineWeeks(validated.world.horizon_days) : undefined;

  return (
    <>
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle className="text-base">Add disruption event</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          Choose what fails, how hard, when and for how long. The event is saved to a scenario's
          disruption schedule, which the Simulation Lab runs.
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      {nodeRefused ? (
        <div className="rounded-sm border border-[rgba(191,35,48,0.35)] bg-[rgba(191,35,48,0.05)] px-3 py-3 text-[12.5px] text-[#b3261e]">
          {nodeId ? (
            <>
              <span className="font-medium">{nodeShown}</span> cannot be disrupted.{" "}
            </>
          ) : null}
          Disruption events can only be created for the plant or for a supplier
          {nodeId ? "." : " — select one on the map first."}
        </div>
      ) : (
      <div className="flex flex-col gap-3 text-[12.5px]">
        <div className="rounded-sm border border-[--hair-rule] bg-[#fafafa] px-3 py-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[12px] text-[#52525b]">Selected on the map</span>
            <span className="font-medium text-foreground">{nodeShown}</span>
            {suppliersReady ? (
              <span className="rounded-sm border border-[--hair-rule] px-1.5 text-[11px] text-[#52525b]">{kind}</span>
            ) : null}
          </div>
        </div>

        {/* Nothing is chosen until the person chooses. The slot under the switch is one field high
            whichever answer is showing, so picking an effect moves nothing. */}
        <Field label={DISRUPTION_TERMS.effect}>
          <Segmented<Effect | "">
            className="w-full md:w-auto md:self-start"
            ariaLabel={DISRUPTION_TERMS.effect}
            value={effect ?? ""}
            onChange={(v) => v && setEffect(v)}
            options={[
              { value: "delay", label: DISRUPTION_TERMS.leadTimeDelay },
              { value: "partial", label: DISRUPTION_TERMS.capacityReduction },
            ]}
          />
          <div className={cn("flex items-center gap-3", FIELD_H)}>
            {effect === "partial" ? (
              <>
                <label htmlFor="disruption-share" className="shrink-0 text-[12px] text-[#52525b]">
                  Capacity lost
                </label>
                <div className="w-[150px] shrink-0">
                  <CapacityLostStepper id="disruption-share" value={share} onChange={setShare} />
                </div>
                <span className="min-w-0 text-[11.5px] leading-4 text-[#71717a]">{effectMeaning(share)}</span>
              </>
            ) : (
              <span className="text-[11.5px] leading-4 text-[#71717a]">
                {effect === "delay" ? effectMeaning(full) : "Choose how the node fails."}
              </span>
            )}
          </div>
        </Field>

        {/* The start column is wider by exactly the "entered as" selector (124px) and its gap (8px), so
            the week box and the duration box come out the same width. */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[calc((100%_-_16px_+_132px)/2)_calc((100%_-_16px_-_132px)/2)] md:gap-4">
          <Field label={DISRUPTION_TERMS.startTime} htmlFor="disruption-start" hint={startHint(horizonWeeks)}>
            <StartTimeControl
              id="disruption-start"
              inline
              event={ev}
              projectStart={projectStart}
              horizonWeeks={horizonWeeks}
              onChange={(d, anchor) => setEvent((e) => withStart(e, d, anchor))}
            />
          </Field>
          <Field
            label={DISRUPTION_TERMS.duration}
            htmlFor="disruption-duration"
            {...hintOf(durationHint(ev.start_day, ev.duration_days, horizonWeeks))}
          >
            <WeeksStepper
              id="disruption-duration"
              ariaLabel="Disruption event duration"
              days={ev.duration_days}
              min={DISRUPTION_RULE.duration_weeks_min}
              max={DISRUPTION_RULE.duration_weeks_max}
              onDays={(d) => setEvent((e) => ({ ...e, duration_days: d }))}
            />
          </Field>
        </div>

        <Field
          label="Save to"
          hint={dest === "new" && validated.world.source === "validation" ? "The new scenario starts from the validated baseline." : undefined}
        >
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <Segmented<Dest>
              className="w-full md:w-auto md:shrink-0"
              ariaLabel="Save to"
              value={dest}
              onChange={setDest}
              options={[
                { value: "new", label: "New scenario" },
                { value: "existing", label: "Existing scenario", disabled: experiments.length === 0 },
              ]}
            />
            {dest === "new" ? (
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="New scenario name"
                placeholder="Scenario name"
                className={cn("w-full px-2.5 outline-none md:min-w-0 md:flex-1", FIELD_H, FIELD_BOX)}
              />
            ) : (
              <select
                aria-label="Scenario that receives the event"
                value={existingId}
                onChange={(e) => setExistingId(e.target.value)}
                className={cn("w-full px-2.5 outline-none md:min-w-0 md:flex-1", FIELD_H, FIELD_BOX, !existingId && "text-[#71717a]")}
              >
                <option value="">Choose a scenario</option>
                {experiments.map((s) => {
                  const n = (s.disruption_schedule ?? []).length;
                  const isFull = !!addBlockedReason(s.disruption_schedule ?? []);
                  return (
                    <option key={s.id} value={s.id} disabled={isFull}>
                      {s.name} · {n} of {DISRUPTION_RULE.event_cap} events
                      {isFull ? " (full)" : ""}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </Field>

        {findings.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-sm border border-[rgba(224,147,11,0.4)] bg-[rgba(224,147,11,0.06)] px-3 py-2 text-[12px] text-[#9a6206]">
            {findings.map((f, i) => (
              <li key={i}>{f.message}</li>
            ))}
          </ul>
        ) : null}

        <div aria-live="polite" className="min-h-[64px] rounded-sm border border-[--hair-rule] border-l-2 border-l-foreground bg-[#fafafa] px-3 py-2.5">
          {blocker ? (
            <p className="text-[#71717a]">{blocker}</p>
          ) : (
            <>
              <p className="font-medium text-foreground">{describeEvent(ev)}</p>
              <p className="mt-0.5 text-[#52525b]">
                {calendar ? <>Starts {calendar} · </> : null}
                {destName ? <>saves to {dest === "new" ? "new scenario" : "scenario"} “{destName}”</> : null}
              </p>
            </>
          )}
        </div>
      </div>
      )}

      <ResponsiveDialogFooter className="gap-2">
        <Button variant="outline" onClick={() => onOpenChange(false)} className={cn(FIELD_H, "px-4")}>
          {nodeRefused ? "Close" : "Cancel"}
        </Button>
        {nodeRefused ? null : (
          <Button onClick={() => void submit()} disabled={!!blocker || busy} className={cn(FIELD_H, "px-4")}>
            {busy ? "Saving…" : dest === "new" ? "Create scenario with event" : "Add event to scenario"}
          </Button>
        )}
      </ResponsiveDialogFooter>
    </>
  );
}
