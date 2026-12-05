import { useEffect, useId, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isUuid } from "@/lib/chat/localThreadImport";
import { threadStates, type ThreadPlanRow, type ThreadState } from "@/lib/chat/threadStates";

// chat_plans postdates the generated DB types (PlanCard reads it the same way).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** The realtime `in` filter takes at most 100 values; the list is newest first. */
const MAX_THREADS = 100;

/**
 * The state of each listed thread's live plan, as its `chat_plans` row reports
 * it (lib/chat/threadStates.ts). Read once, then again on every change the
 * realtime publication delivers for those threads, and once a minute — the
 * plan card's own re-read (38(ai)): a realtime event is not guaranteed. The
 * minute re-reads a row; it never advances a state.
 */
export function useThreadStates(threadIds: string[]): Record<string, ThreadState> {
  const [states, setStates] = useState<Record<string, ThreadState>>({});
  const listId = useId();
  const key = [...new Set(threadIds.filter(isUuid))].slice(0, MAX_THREADS).sort().join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setStates({});
      return;
    }
    let cancelled = false;
    const load = () =>
      db
        .from("chat_plans")
        .select("thread_id,status,steps,updated_at")
        .in("thread_id", ids)
        .eq("status", "active")
        .then(({ data, error }: { data: ThreadPlanRow[] | null; error: unknown }) => {
          // A failed read claims nothing: the groups keep what was last read.
          if (!cancelled && !error) setStates(threadStates(data ?? []));
        });
    load();
    const channel = db
      .channel(`thread-states-${listId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_plans", filter: `thread_id=in.(${ids.join(",")})` }, () => load())
      .subscribe();
    const poll = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(poll);
      db.removeChannel(channel);
    };
  }, [key, listId]);

  return states;
}
