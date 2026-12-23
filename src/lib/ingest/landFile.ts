// The two calls every CSV in this product goes through, in one place: land a file
// (tiers 0 and 1, with the comparison against the project's current data) and act
// on the run it opened (re-compare, or promote into tier 2). Both go to the
// `ingest-file` edge function, which is the only caller of `ingest_land_file`,
// `ingest_diff_run` and `ingest_apply_run`. The upload wizard, the review screen
// and the demo's "Replay this quarter" all call these, so there is one upload path.
import { supabase } from "@/integrations/supabase/client";
import { edgeErrorMessage } from "./edgeError";

export interface LandFinding { level: "error" | "warning" | "info"; message: string; [k: string]: unknown }

/** What the landing answers with: the run it opened and what a promotion would write. */
export interface IngestRunSummary {
  run_id: string;
  file_id: string;
  content_sha256: string;
  target: string;
  rows_read: number;
  rows_staged: number;
  rows_new: number | null;
  rows_changed: number | null;
  rows_unchanged: number | null;
  rows_superseded: number | null;
  rows_held: number | null;
  /** False when the diff did not run: every row reads "not compared", never "new". */
  diffed: boolean;
  findings: LandFinding[];
  findings_truncated: number;
}

/** Land one file as `dataset` in a project. Nothing is written to the project's
 *  own tables: the rows are staged and compared. Throws with the server's reason. */
export async function landFile(a: { file: File; dataset: string; projectId: string; userId: string }): Promise<IngestRunSummary> {
  const body = new FormData();
  body.append("file", a.file);
  body.append("dataset", a.dataset);
  body.append("project_id", a.projectId);
  body.append("user_id", a.userId);
  body.append("mode", "land");

  const { data, error } = await supabase.functions.invoke("ingest-file", { body });
  if (error) throw new Error(await edgeErrorMessage(error, "The upload failed."));
  if (!data?.success) {
    const findings: LandFinding[] = data?.findings ?? [];
    throw new Error(
      findings.filter((f) => f.level === "error").map((f) => f.message).join("\n") ||
      data?.error || "The upload failed.",
    );
  }
  return data as IngestRunSummary;
}

/** Re-compare (`diff`) or promote (`apply`) a staged run. The role gate is the
 *  database's (`ingest_apply_run` refuses below editor). */
export async function ingestRunAction(mode: "diff" | "apply", runId: string, userId: string): Promise<Record<string, unknown>> {
  const body = new FormData();
  body.append("mode", mode);
  body.append("run_id", runId);
  body.append("user_id", userId);
  const { data, error } = await supabase.functions.invoke("ingest-file", { body });
  if (error) throw new Error(data?.error || (await edgeErrorMessage(error, `The ${mode} failed.`)));
  if (!data?.success) throw new Error(data?.error || `The ${mode} failed.`);
  return data as Record<string, unknown>;
}
