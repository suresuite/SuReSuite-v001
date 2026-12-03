/**
 * The handoff trace's rows, as data (ai-agents.md §30.1 finding U4).
 *
 * A turn is what the thread RECORDS about it and nothing else: the tool calls
 * the answer came back with, the sources its evidence part cites, and the gap
 * between the question and the answer. A turn that records no read is not
 * filled in from the intelligence's declared read domains — it says that no
 * read was recorded.
 */
import type { ChatMessage } from "@/hooks/useProjectChat";
import type { Thread } from "@/hooks/useChatThreads";
import { personaToIntelId } from "../intel";

export interface Turn {
  message: ChatMessage;
  durationS: number | null;
  /** Tool calls the message records, by name, in order. */
  tools: string[];
  /** Sources the message's evidence part cites, by label. */
  cited: string[];
}

export interface Segment {
  intelId: string;
  turns: Turn[];
}

const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);

export function buildSegments(thread: Thread): Segment[] {
  const segments: Segment[] = [];
  let lastUserAt: number | null = null;

  for (const m of thread.messages) {
    if (m.role !== "assistant") {
      lastUserAt = m.createdAt;
      continue;
    }
    const intelId = personaToIntelId(m.agentId ?? thread.agentId);
    const evidence = m.parts?.find((p) => p.kind === "evidence");
    const citations = (evidence?.data as { citations?: Array<{ label?: string; ref?: string; kind?: string }> } | undefined)
      ?.citations;
    const turn: Turn = {
      message: m,
      durationS: lastUserAt != null ? Math.max(0, Math.round((m.createdAt - lastUserAt) / 1000)) : null,
      tools: (m.toolCalls ?? []).map((c) => c.name).filter(Boolean),
      cited: Array.isArray(citations)
        ? citations.map((c) => c.label ?? c.ref ?? c.kind).filter((x): x is string => Boolean(x))
        : [],
    };
    const last = segments[segments.length - 1];
    if (last && last.intelId === intelId) last.turns.push(turn);
    else segments.push({ intelId, turns: [turn] });
    lastUserAt = null;
  }

  return segments;
}

/** One row per turn, in the thread's own words. */
export function turnRow(t: Turn): { label: string; sub: string } {
  const recorded = [
    t.tools.length > 0 ? count(t.tools.length, "tool call recorded", "tool calls recorded") : null,
    t.cited.length > 0 ? count(t.cited.length, "source cited", "sources cited") : null,
  ].filter((x): x is string => Boolean(x));
  return {
    label: t.tools.length > 0 ? t.tools.join(" · ") : t.cited.length > 0 ? t.cited.join(" · ") : "Answered",
    sub: recorded.length > 0 ? recorded.join(" · ") : "no read recorded for this turn",
  };
}
