/**
 * "Replay this quarter" (docs/demo/plan.md, WP D3): the story's network as a
 * project in the visitor's own account, loaded through the normal upload and run
 * through the normal dispatch, seven plans one after another.
 *
 * What the panel shows before anyone presses the button is already complete: the
 * numbers a replay produces (docs/research/control-tower-replay.json) beside the
 * study's, and the four ways a platform project cannot copy the study. A finished
 * run is then compared with the published replay, KPI by KPI, and the panel says
 * whether it matches.
 */
import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useGlobalProject } from "@/hooks/useGlobalProject";
import { ARM_WORDS, about, arm, money, pct, pct2, plusMinusPoints, study, type ArmKey } from "@/lib/sim/demoStory";
import {
  REPLAY_STEPS, compareWithPublished, engineVersionOf, marginAfterCosts, prepareReplay, publishedReplay,
  runReplay, type ReplayProgress, type ReplayRun, type ReplayStepId,
} from "@/lib/sim/demoReplay";

type Phase = "idle" | "working" | "done" | "failed";

const tower = publishedReplay.arms[publishedReplay.arms.length - 1];

function StepLine({ label, state, progress }: {
  label: string; state: "waiting" | "active" | "done"; progress?: ReplayProgress;
}) {
  const mark = state === "done" ? "\u2713" : state === "active" ? "\u2022" : "\u00b7";
  return (
    <li className={state === "waiting" ? "text-muted-foreground" : ""}>
      <span aria-hidden className="mr-2 inline-block w-3 text-center">{mark}</span>
      {label}
      {progress && progress.total > 1 ? ` (${progress.done} of ${progress.total})` : ""}
      {progress?.note ? <span className="text-muted-foreground">{`: ${progress.note}`}</span> : null}
      <span className="sr-only">{state === "done" ? " done" : state === "active" ? " in progress" : " not started"}</span>
    </li>
  );
}

export default function ReplayPanel() {
  const { user, demo } = useAuth();
  const { setGlobalSelectedProjectId } = useGlobalProject();
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<Partial<Record<ReplayStepId, ReplayProgress>>>({});
  const [runs, setRuns] = useState<Partial<Record<ArmKey, ReplayRun>>>({});
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);

  const signedIn = !!user?.id && !demo;

  const start = useCallback(async () => {
    if (!user?.id || demo) return;
    const actor = { id: user.id, email: user.email, name: user.name };
    const report = (p: ReplayProgress) => setProgress((cur) => ({ ...cur, [p.step]: p }));
    stop.current = new AbortController();
    setPhase("working"); setError(null); setRuns({}); setProgress({});
    try {
      const prep = await prepareReplay(actor, report);
      setProjectId(prep.projectId);
      await runReplay(prep, actor, report, (r) => setRuns((cur) => ({ ...cur, [r.key]: r })),
        { signal: stop.current.signal });
      setPhase("done");
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
      setPhase("failed");
    }
  }, [user, demo]);

  const finished = Object.values(runs) as ReplayRun[];
  const checks = finished.map((r) => compareWithPublished(r.key, r.run));
  const allMatch = phase === "done" && checks.length === publishedReplay.arms.length && checks.every((c) => c.matches);
  const engines = [...new Set(finished.map((r) => engineVersionOf(r.run.code_version)).filter(Boolean))] as string[];
  const otherEngine = engines.find((v) => v !== publishedReplay.engine_version) ?? null;

  return (
    <div className="flex flex-col gap-4" data-testid="replay-panel">
      <h3 className="text-base font-semibold">Replay this quarter yourself</h3>
      <p className="max-w-[68ch] text-sm leading-relaxed">
        One button creates a small project in your account with this network ({study.network.products.length} products,{" "}
        {study.network.suppliers.length} suppliers, {study.network.customers.length} customers), loads its seven files
        through the normal upload, and runs the seven plans on the simulator, one after another, with the same seed
        ({publishedReplay.seed}) and {publishedReplay.replications} runs each.
      </p>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">A replay is not an exact copy of the study</h4>
        <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
          A project on the platform cannot hold four things the study has, so a replay{"\u2019"}s numbers differ from
          the ones above. With these four differences applied to the study, the two agree to the last digit, plan by
          plan; a test in the repository holds that.
        </p>
        <ul className="max-w-[72ch] list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {publishedReplay.differences_from_study.map((d) => <li key={d.key}>{d.words}</li>)}
        </ul>
        {tower.net_vs_previous?.identical && tower.plans_tested && tower.plans_switched ? (
          <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
            One consequence: in the replay, testing plans first changes nothing. The agents still test about{" "}
            {about(tower.plans_tested.mean)} plans per run and switch about {about(tower.plans_switched.mean)}, but
            without the rival buyer the result is the same as without the test.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col" role="table" aria-label="What a replay shows for each plan, beside the study">
        <div className="hidden grid-cols-[minmax(0,1.4fr)_4.5rem_9rem_7rem_minmax(0,1.3fr)] gap-3 border-b border-border pb-1 text-[11px] text-muted-foreground md:grid" role="row">
          <span role="columnheader">Plan</span>
          <span role="columnheader" className="text-right">Filled, study</span>
          <span role="columnheader" className="text-right">Filled, replay (published)</span>
          <span role="columnheader" className="text-right">Revenue after costs</span>
          <span role="columnheader">Your run</span>
        </div>
        {publishedReplay.arms.map((a) => {
          const r = runs[a.key];
          const check = r ? compareWithPublished(a.key, r.run) : null;
          const k = a.run_row.aggregate_kpis;
          return (
            <div key={a.key} role="row"
              className="grid grid-cols-1 gap-x-3 gap-y-0.5 border-b border-border/70 py-2 md:grid-cols-[minmax(0,1.4fr)_4.5rem_9rem_7rem_minmax(0,1.3fr)] md:items-center">
              <div role="cell" className="text-sm font-medium">{ARM_WORDS[a.key].name}</div>
              <div role="cell" className="text-sm tabular-nums md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">Orders filled in the study </span>
                {pct(arm(a.key).fill.mean)}
              </div>
              <div role="cell" className="text-sm tabular-nums md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">Orders filled in a replay </span>
                {pct2(k.fill_rate)} <span className="text-xs text-muted-foreground">{plusMinusPoints(a.run_row.ci_half_widths.fill_rate)}</span>
              </div>
              <div role="cell" className="text-sm tabular-nums md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">Revenue after costs in a replay </span>
                {money(marginAfterCosts(k))}
              </div>
              <div role="cell" className="text-sm">
                {r && check ? (
                  check.matches ? (
                    <span>
                      {pct2(r.run.aggregate_kpis.fill_rate)}, {money(marginAfterCosts(r.run.aggregate_kpis))}:
                      matches{r.reused ? " (an identical finished run was reused)" : ""}
                    </span>
                  ) : (
                    <span className="text-destructive">
                      {pct2(r.run.aggregate_kpis.fill_rate)}, {money(marginAfterCosts(r.run.aggregate_kpis))}:
                      differs from the published replay
                    </span>
                  )
                ) : (
                  <span className="text-muted-foreground">{phase === "working" ? "waiting" : "not run yet"}</span>
                )}
              </div>
            </div>
          );
        })}
        <p className="pt-2 text-xs text-muted-foreground">
          Orders filled over {publishedReplay.measured_weeks} weeks, with the 95 % interval over{" "}
          {publishedReplay.replications} runs. Revenue after costs is revenue less what protecting the company cost.
          Published numbers: engine {publishedReplay.engine_version}.
        </p>
      </div>

      {signedIn ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void start()} disabled={phase === "working"} className="min-h-11 md:min-h-0">
            {phase === "working" ? "Replaying\u2026" : phase === "idle" ? "Replay this quarter" : "Replay again"}
          </Button>
          {phase === "working" ? (
            <Button variant="outline" onClick={() => stop.current?.abort()} className="min-h-11 md:min-h-0">Stop waiting</Button>
          ) : null}
          {projectId ? (
            <Button asChild variant="outline" className="min-h-11 md:min-h-0">
              <Link to="/simulation-lab" onClick={() => setGlobalSelectedProjectId(projectId)}>
                Open the project in the Simulation Lab
              </Link>
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="max-w-[68ch] text-sm leading-relaxed">
          {demo
            ? "The demo account can look but not create projects. "
            : "A replay creates a project, so it needs an account. "}
          <Link to="/auth" className="inline-flex min-h-11 items-center underline underline-offset-2 md:min-h-0">Sign in to replay it</Link>
        </p>
      )}

      {phase !== "idle" ? (
        <ol className="flex flex-col gap-1 text-sm" aria-live="polite">
          {REPLAY_STEPS.map((s) => {
            const p = progress[s.id];
            const state = !p ? "waiting" : p.done >= p.total ? "done" : "active";
            return <StepLine key={s.id} label={s.label} state={state} progress={p} />;
          })}
        </ol>
      ) : null}

      {phase === "failed" && error ? (
        <p role="alert" className="max-w-[72ch] whitespace-pre-line text-sm text-destructive">
          The replay stopped: {error}
        </p>
      ) : null}
      {phase === "done" ? (
        <p role="status" className="max-w-[72ch] text-sm leading-relaxed">
          {allMatch
            ? "All seven plans match the published replay."
            : `${checks.filter((c) => !c.matches).length} of ${checks.length} plans differ from the published replay.`}
          {otherEngine
            ? ` Your runs used engine ${otherEngine}; the published numbers are from engine ${publishedReplay.engine_version}, so a difference is expected.`
            : ""}
        </p>
      ) : null}
    </div>
  );
}
