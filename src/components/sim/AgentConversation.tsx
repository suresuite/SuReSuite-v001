import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import {
  ACT_LABELS,
  OUTCOME_LABELS,
  actSummary,
  entryAct,
  filterByAct,
  type Act,
  PERFORMATIVE_LABELS,
  agentConversation,
  agentLabel,
  emptyReason,
  fetchDecisionTrace,
  fieldsLine,
  filterByAgent,
  otherPolicyRecords,
  summarizeConversation,
  type ConversationEntry,
  type DecisionTrace,
} from "@/lib/sim/decisionTrace";
import { ChevronLeft, ChevronRight, MessagesSquare } from "lucide-react";

interface Props {
  runId: string;
  /** The run's replication count: a trace exists only for a one-replication run. */
  repCountTarget?: number | null;
  /** Run the scenario again as an inspection run (one replication, full trace). */
  onTraceRun?: () => void;
  /** Why that is not offered right now, said in its place. */
  traceRunNote?: string | null;
}

const PERFORMATIVE_TONE: Record<string, string> = {
  accept: "border-green-500/60 text-green-700 dark:text-green-400",
  confirm: "border-green-500/60 text-green-700 dark:text-green-400",
  reject: "border-red-400/70 text-red-700 dark:text-red-400",
  refuse: "border-red-400/70 text-red-700 dark:text-red-400",
};

/**
 * The coordinating agents' conversation in one run, week by week (G23 WP X2.3b):
 * who told whom what, in the order the engine recorded it, and what it led to.
 * Read from `run_decision_trace`, which only an inspection run has; every other
 * state is said, not rendered empty.
 */
export function AgentConversation({ runId, repCountTarget, onTraceRun, traceRunNote }: Props) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [trace, setTrace] = useState<DecisionTrace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setTrace(null);
    fetchDecisionTrace(userId, runId)
      .then((t) => { if (!cancelled) setTrace(t); })
      .catch((e: Error) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [userId, runId]);

  return (
    <ConversationView
      trace={trace}
      status={!userId ? "signed_out" : loading ? "loading" : error ? "error" : "ready"}
      error={error}
      repCountTarget={repCountTarget}
      onTraceRun={onTraceRun}
      traceRunNote={traceRunNote}
    />
  );
}

interface ViewProps extends Omit<Props, "runId"> {
  trace: DecisionTrace | null;
  status: "signed_out" | "loading" | "error" | "ready";
  error?: string | null;
}

/** The panel for a trace already read — pure, so every state is testable. */
export function ConversationView({ trace, status, error, repCountTarget, onTraceRun, traceRunNote }: ViewProps) {
  const [agent, setAgent] = useState<string | null>(null);
  const [act, setAct] = useState<Act | null>(null);
  const [weekIdx, setWeekIdx] = useState(0);
  useEffect(() => { setAgent(null); setAct(null); setWeekIdx(0); }, [trace]);

  const all = useMemo(() => (trace ? agentConversation(trace) : []), [trace]);
  const summary = useMemo(() => summarizeConversation(all), [all]);
  const acts = useMemo(() => actSummary(all), [all]);
  const weeks = useMemo(() => filterByAct(filterByAgent(all, agent), act), [all, agent, act]);
  const idx = Math.min(weekIdx, Math.max(0, weeks.length - 1));
  const current = weeks[idx];
  const empty = emptyReason(trace, { rep_count_target: repCountTarget });
  const others = trace ? otherPolicyRecords(trace) : 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <MessagesSquare className="h-4 w-4 text-primary" />
          Agents’ conversation
          {summary.messages > 0 && (
            <Badge variant="secondary" className="text-[10px] font-normal">
              {summary.messages.toLocaleString()} messages · {summary.weeks} weeks
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-xs">
        {status === "signed_out" && (
          <p className="text-muted-foreground">Sign in to read this run’s decision trace.</p>
        )}
        {status === "loading" && <p className="text-muted-foreground">Reading the decision trace…</p>}
        {status === "error" && (
          <p className="text-destructive">The decision trace could not be read: {error}</p>
        )}

        {empty && (
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground">{empty}</p>
            {onTraceRun ? (
              <div>
                <Button type="button" variant="outline" size="sm"
                  className="h-8 min-h-11 px-3 text-[11px] md:min-h-0" onClick={onTraceRun}>
                  Run one replication with the full trace
                </Button>
              </div>
            ) : traceRunNote ? (
              <p className="text-[11px] text-muted-foreground">{traceRunNote}</p>
            ) : null}
          </div>
        )}

        {trace && !empty && all.length === 0 && (
          <p className="text-muted-foreground">
            The trace holds {trace.record_count.toLocaleString()} decision
            {trace.record_count === 1 ? "" : "s"} and none is the coordinating agents’ — they were not on in this
            run, or never had to act.
          </p>
        )}

        {trace && trace.dropped > 0 && (
          <p className="text-[11px] text-amber-700 dark:text-amber-400">
            Partial: the engine stopped keeping records after its per-run limit, and {trace.dropped.toLocaleString()}
            {" "}more were counted but not kept. The counts in the results table are complete.
          </p>
        )}

        {all.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {Object.entries(summary.byPerformative).sort((a, b) => b[1] - a[1]).map(([p, n]) => (
                <Badge key={p} variant="outline" className={cn("text-[10px] font-normal", PERFORMATIVE_TONE[p])}>
                  {PERFORMATIVE_LABELS[p] ?? p} {n.toLocaleString()}
                </Badge>
              ))}
              {summary.outcomes > 0 && (
                <Badge variant="secondary" className="text-[10px] font-normal">
                  outcomes {summary.outcomes.toLocaleString()}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 md:grid-cols-5" role="group" aria-label="The story by act">
              {acts.map((a) => {
                const active = act === a.act;
                return (
                  <Button key={a.act} type="button" variant={active ? "default" : "outline"} size="sm"
                    aria-pressed={active} disabled={a.entries === 0} title={ACT_LABELS[a.act].hint}
                    className="flex h-auto min-h-11 flex-col items-start gap-0 px-2 py-1 text-left md:min-h-0"
                    onClick={() => { setAct(active ? null : a.act); setWeekIdx(0); }}>
                    <span className="text-[11px] font-medium">{ACT_LABELS[a.act].title}</span>
                    <span className="text-[10px] font-normal opacity-80">
                      {a.entries === 0
                        ? "nothing this run"
                        : `${a.entries.toLocaleString()} · from week ${a.firstWeek}`}
                    </span>
                  </Button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-muted-foreground">Follow one agent</span>
                <select
                  aria-label="Follow one agent"
                  className={cn("w-full px-2.5 outline-none", FIELD_H, FIELD_BOX)}
                  value={agent ?? ""}
                  onChange={(e) => { setAgent(e.target.value || null); setWeekIdx(0); }}
                >
                  <option value="">Every agent</option>
                  {summary.agents.map((a) => <option key={a} value={a}>{agentLabel(a)}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" aria-label="Previous week"
                  className="h-8 min-h-11 min-w-11 px-2 md:min-h-0 md:min-w-0"
                  disabled={idx === 0} onClick={() => setWeekIdx(idx - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <select
                  aria-label="Week"
                  className={cn("px-2 outline-none", FIELD_H, FIELD_BOX)}
                  value={idx}
                  onChange={(e) => setWeekIdx(Number(e.target.value))}
                >
                  {weeks.map((w, i) => (
                    <option key={w.week} value={i}>
                      Week {w.week} · {w.messages} message{w.messages === 1 ? "" : "s"}
                    </option>
                  ))}
                </select>
                <Button type="button" variant="ghost" size="sm" aria-label="Next week"
                  className="h-8 min-h-11 min-w-11 px-2 md:min-h-0 md:min-w-0"
                  disabled={idx >= weeks.length - 1} onClick={() => setWeekIdx(idx + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {current ? (
              <ol className="flex flex-col gap-1.5">
                {current.entries.map((e, i) => <EntryRow key={i} e={e} />)}
              </ol>
            ) : (
              <p className="text-muted-foreground">
                {agentLabel(agent ?? "")} took no part in this act. Choose every agent, or another act.
              </p>
            )}

            <p className="text-[10px] text-muted-foreground">
              Weeks are the engine’s absolute weeks, warm-up included — the same weeks events are scheduled in.
              {others > 0 && ` The trace also holds ${others.toLocaleString()} decisions of other policies.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function EntryRow({ e }: { e: ConversationEntry }) {
  if (e.kind === "message") {
    const content = fieldsLine(e.content);
    return (
      <li className="flex flex-col gap-0.5 rounded-sm border border-border/60 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{ACT_LABELS[entryAct(e)].title}</span>
          <span className="font-medium">{agentLabel(e.sender)}</span>
          <Badge variant="outline" className={cn("text-[10px] font-normal", PERFORMATIVE_TONE[e.performative])}>
            {PERFORMATIVE_LABELS[e.performative] ?? e.performative}
          </Badge>
          <span className="font-medium">{agentLabel(e.receiver)}</span>
          <span className="text-muted-foreground">
            · {e.subject.replace(/_/g, " ")}{e.round != null ? ` · round ${e.round}` : ""}
          </span>
        </div>
        {content && <span className="text-[11px] text-muted-foreground">{content}</span>}
      </li>
    );
  }
  const detail = fieldsLine({ ...e.inputs, ...e.decision });
  return (
    <li className="flex flex-col gap-0.5 rounded-sm border border-primary/30 bg-primary/5 px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{ACT_LABELS[entryAct(e)].title}</span>
        <Badge variant="secondary" className="text-[10px] font-normal">
          {OUTCOME_LABELS[e.rationale] ?? e.rationale}
        </Badge>
        <span className="text-muted-foreground">{e.nodeKind} {agentLabel(e.node)}</span>
      </div>
      {detail && <span className="text-[11px] text-muted-foreground">{detail}</span>}
    </li>
  );
}
