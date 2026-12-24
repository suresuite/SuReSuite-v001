import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pct } from "@/lib/sim/demoStory";
import { formatMoney } from "@/lib/sim/money";
import { progressLine, type LiveArm, type LiveProgress, type LiveResult } from "@/lib/sim/towerLiveRun";
import { Chip, Micro } from "./CaseParts";
import { TONE } from "./tone";

export type LiveEngineState =
  | { kind: "idle" }
  | { kind: "running"; progress: LiveProgress | null }
  | { kind: "done"; result: LiveResult }
  | { kind: "error"; message: string };

function Lines({ usual, agents }: { usual: number[]; agents: number[] }) {
  const n = Math.max(usual.length, agents.length), W = 600, H = 96;
  if (n < 2) return null;
  const path = (s: number[]) => s.map((v, i) => `${i ? "L" : "M"}${(i / (n - 1)) * W},${(4 + (1 - v) * (H - 8)).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" preserveAspectRatio="none" role="img" data-testid="live-weekly"
      aria-label={`Fill rate per week over ${n} weeks, traditional planning and with agents, from this run.`}>
      <line x1={0} x2={W} y1={4} y2={4} stroke="#e5e5e5" /><line x1={0} x2={W} y1={H - 4} y2={H - 4} stroke="#e5e5e5" />
      <path d={path(usual)} fill="none" stroke="#9a9a9a" strokeWidth={2} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      <path d={path(agents)} fill="none" stroke={TONE.agents} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const ROWS: [string, (a: LiveArm) => string][] = [
  ["Fill rate", (a) => pct(a.fill)],
  ["Net revenue", (a) => formatMoney(a.net)],
  ["Lost sales", (a) => formatMoney(a.lostSales)],
  ["Cost of the disruption", (a) => formatMoney(a.cost)],
];

/** The live run: the button, its progress, and what the engine returned. */
export function LiveEngineView({ state, onRun, onCancel }: { state: LiveEngineState; onRun: () => void; onCancel: () => void }) {
  const B = "min-h-11 md:h-9 md:min-h-0";
  if (state.kind === "running") {
    const p = progressLine(state.progress);
    return (
      <div className="flex flex-col gap-2" data-testid="live-engine" data-state="running" role="status">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-medium tabular-nums">{p.text}</span>
          <Button variant="outline" className={`${B} ml-auto`} onClick={onCancel} data-testid="live-cancel"><Square className="mr-1.5 h-3.5 w-3.5" aria-hidden />Stop</Button>
        </div>
        <div className="h-1 w-full rounded-sm bg-[#e5e5e5]"><div className="h-1 rounded-sm" style={{ width: `${Math.round(p.share * 100)}%`, background: TONE.agents }} /></div>
      </div>
    );
  }
  const r = state.kind === "done" ? state.result : null;
  return (
    <div className="flex flex-col gap-3" data-testid="live-engine" data-state={state.kind}>
      <div className="flex flex-wrap items-center gap-3">
        <Button className={B} onClick={onRun} data-testid="run-live"><Play className="mr-1.5 h-4 w-4" aria-hidden />{r ? "Run again" : "Run live"}</Button>
        {!r && state.kind !== "error" && <span className="text-xs text-muted-foreground">The real engine, in your browser. About a minute.</span>}
        {state.kind === "error" && <span className="text-[13px] text-[var(--brand-red)]" role="alert">{`The run failed: ${state.message}`}</span>}
      </div>
      {r && (
        <div className="flex flex-col gap-3 rounded-sm border border-[var(--hair-border)] p-3 md:p-4" data-testid="live-result">
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-provenance="live">
            <Chip tone={TONE.agents}>Live</Chip>
            {`Computed now in your browser \u00b7 engine scsim ${r.engine} \u00b7 ${r.replications} runs \u00b7 seed ${r.seed} \u00b7 ${r.seconds} s`}
            {r.matchesPublished === true && <span className="font-medium text-foreground" data-testid="live-match">Equal to the published run</span>}
            {r.matchesPublished === false && <span className="font-medium text-[var(--brand-red)]" data-testid="live-match">Differs from the published run</span>}
          </p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
            {ROWS.map(([label, f]) => (
              <div key={label} className="flex min-w-0 flex-col">
                <Micro>{label}</Micro>
                <span className="text-xl font-semibold tabular-nums tracking-tight">{f(r.agents)}</span>
                <span className="text-xs text-muted-foreground">Traditional planning <span className="tabular-nums text-[var(--brand-red)]">{f(r.usual)}</span></span>
              </div>
            ))}
          </div>
          <Lines usual={r.usual.weekly} agents={r.agents.weekly} />
          <span className="text-xs text-muted-foreground">{`Fill rate per week, weeks 1 to ${r.horizonWeeks} \u00b7 dashed: traditional planning`}</span>
        </div>
      )}
    </div>
  );
}
