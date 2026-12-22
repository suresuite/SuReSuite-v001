import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import {
  ACT_LABELS,
  actSummary,
  entryAct,
  filterByAct,
  type Act,
  agentConversation,
  agentLabel,
  emptyReason,
  fetchDecisionTrace,
  filterByAgent,
  otherPolicyRecords,
  summarizeConversation,
  type ConversationEntry,
  type DecisionTrace,
} from "@/lib/sim/decisionTrace";
import { CheckCircle2, ChevronLeft, ChevronRight, MessagesSquare } from "lucide-react";
import { messageSentence, outcomeSentence, rehearsalScores } from "@/lib/sim/conversationText";
import { EXAMPLE_LABEL, type Judgement } from "@/lib/sim/demoJudgements";

interface Props {
  runId: string;
  /** The run's replication count: a trace exists only for a one-replication run. */
  repCountTarget?: number | null;
  /** Run the scenario again as an inspection run (one replication, full trace). */
  onTraceRun?: () => void;
  /** Why that is not offered right now, said in its place. */
  traceRunNote?: string | null;
}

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

const countText = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

interface ViewProps extends Omit<Props, "runId"> {
  trace: DecisionTrace | null;
  status: "signed_out" | "loading" | "error" | "ready";
  error?: string | null;
  /** Open on one stage of the story (the story screen's act cards do). */
  initialAct?: Act | null;
  /** Open on this week, or the first one after it that has entries. */
  initialWeek?: number | null;
  /** Judgements of the LLM agents, shown in their week above that week's messages.
   * Every other entry is a rule-based agent's (docs/demo/storyline.md §5b). */
  judgements?: Judgement[];
}

/** The panel for a trace already read — pure, so every state is testable. */
export function ConversationView({
  trace, status, error, repCountTarget, onTraceRun, traceRunNote, initialAct = null, initialWeek = null,
  judgements = [],
}: ViewProps) {
  const [agent, setAgent] = useState<string | null>(null);
  const [act, setAct] = useState<Act | null>(initialAct);
  // null = "not chosen yet": the opening week is then `initialWeek`'s.
  const [weekIdx, setWeekIdx] = useState<number | null>(null);
  useEffect(() => { setAgent(null); setAct(initialAct); setWeekIdx(null); }, [trace, initialAct, initialWeek]);

  const all = useMemo(() => (trace ? agentConversation(trace) : []), [trace]);
  const summary = useMemo(() => summarizeConversation(all), [all]);
  const acts = useMemo(() => actSummary(all), [all]);
  const weeks = useMemo(() => filterByAct(filterByAgent(all, agent), act), [all, agent, act]);
  const opening = initialWeek == null ? 0 : Math.max(0, weeks.findIndex((w) => w.week >= initialWeek));
  const idx = Math.min(weekIdx ?? opening, Math.max(0, weeks.length - 1));
  const current = weeks[idx];
  const empty = emptyReason(trace, { rep_count_target: repCountTarget });
  const others = trace ? otherPolicyRecords(trace) : 0;
  // A judgement is shown with its week, whatever act is picked: it sets the
  // frame for that week's messages. Following one agent hides it.
  const judged = current && !agent ? judgements.filter((j) => j.week === current.week) : [];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <MessagesSquare className="h-4 w-4 text-primary" />
          What the agents said and did
        </CardTitle>
        {summary.messages > 0 && (
          <p className="text-xs text-muted-foreground">
            {countText(summary.messages, "message")} and {countText(summary.outcomes, "decision")} over
            {" "}{countText(summary.weeks, "week")}. Pick a stage of the story, then step through the weeks.
          </p>
        )}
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
            <div className="grid grid-cols-2 gap-1.5 md:grid-cols-5" role="group" aria-label="The story by act">
              {acts.map((a) => {
                const active = act === a.act;
                return (
                  <Button key={a.act} type="button" variant={active ? "default" : "outline"} size="sm"
                    aria-pressed={active} disabled={a.entries === 0} title={ACT_LABELS[a.act].hint}
                    className="flex h-auto min-h-11 flex-col items-start gap-0 px-2 py-1 text-left md:h-auto md:min-h-0"
                    onClick={() => { setAct(active ? null : a.act); setWeekIdx(0); }}>
                    <span className="text-xs font-medium">{ACT_LABELS[a.act].title}</span>
                    <span className="whitespace-normal text-[11px] font-normal opacity-80">
                      {a.entries === 0
                        ? "nothing this run"
                        : `${a.entries.toLocaleString()} ${a.entries === 1 ? "entry" : "entries"}, from week ${a.firstWeek}`}
                    </span>
                  </Button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {act ? ACT_LABELS[act].hint + "." : "Showing every stage. Click one to see only that part of the story."}
            </p>

            <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-muted-foreground">Follow one agent</span>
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
              <ol className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
                {judged.map((j) => <JudgementRow key={j.id} j={j} />)}
                {current.entries.map((e, i) => <EntryRow key={i} e={e} showAct={!act} />)}
              </ol>
            ) : (
              <p className="text-muted-foreground">
                {agentLabel(agent ?? "")} took no part in this act. Choose every agent, or another act.
              </p>
            )}

            {judgements.length > 0 && (
              <p className="text-[11px] text-muted-foreground">
                An entry marked {"\u201c"}judgement{"\u201d"} is an agent that reasons with an LLM
                (week{judgements.length === 1 ? "" : "s"} {[...new Set(judgements.map((j) => j.week))].join(" and ")}).
                Every other entry is an agent that follows fixed rules.
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              Week numbers count from the start of the run, warm-up included, like the weeks in the event schedule.
              {others > 0 && ` The trace also holds ${others.toLocaleString()} decisions of other policies.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function EntryRow({ e, showAct }: { e: ConversationEntry; showAct: boolean }) {
  const act = showAct ? (
    <span className="shrink-0 text-[11px] text-muted-foreground">{ACT_LABELS[entryAct(e)].title}</span>
  ) : null;
  if (e.kind === "message") {
    const text = messageSentence(e);
    const who = agentLabel(e.sender);
    const lead = text.startsWith(who) ? who : "";
    return (
      <li className="flex items-start gap-3 px-3 py-2 text-[13px] leading-snug">
        <span className="flex-1">
          {lead && <span className="font-medium">{lead}</span>}
          {text.slice(lead.length)}
        </span>
        {act}
      </li>
    );
  }
  const scores = e.rationale === "plan_rehearsed" ? rehearsalScores({ ...e.inputs, ...e.decision }) : "";
  return (
    <li className="flex items-start gap-3 border-l-2 border-l-emerald-600 bg-emerald-50/60 px-3 py-2 text-[13px] leading-snug dark:bg-emerald-950/20">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-label="Result" />
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="font-medium">{outcomeSentence(e)}</span>
        {scores && <span className="text-xs text-muted-foreground">Margin after costs in the test: {scores}</span>}
      </span>
      {act}
    </li>
  );
}

/**
 * An LLM agent's judgement: marked as one, with its recorded reasoning and what
 * checked it before use. An example (no model asked yet) says so in the row.
 */
export function JudgementRow({ j }: { j: Judgement }) {
  return (
    <li className="flex flex-col gap-1 border-l-2 border-l-foreground px-3 py-2 text-[13px] leading-snug" data-judgement={j.id}>
      <p>
        <span className="font-medium">{j.agent}</span>
        <span className="mx-1.5 rounded border border-border px-1 py-px text-[11px] text-muted-foreground">judgement</span>
        {j.said}
      </p>
      {j.example && <p className="text-xs font-medium">{EXAMPLE_LABEL}.</p>}
      <details className="text-xs">
        <summary className="min-h-11 cursor-pointer py-1 text-muted-foreground md:min-h-0">
          {j.example ? "The example reasoning, and how it was tested" : "Its recorded reasoning, and how it was tested"}
        </summary>
        <div className="flex flex-col gap-1 pb-1">
          {j.reasoning && <p className="max-w-[70ch]">{"\u201c"}{j.reasoning}{"\u201d"}</p>}
          <p className="max-w-[70ch] text-muted-foreground">{j.check}</p>
          <p className="text-muted-foreground">
            {j.example ? "No model has been asked yet." : `Recorded answer of ${j.model}; a repeated run replays it.`}
          </p>
        </div>
      </details>
    </li>
  );
}
