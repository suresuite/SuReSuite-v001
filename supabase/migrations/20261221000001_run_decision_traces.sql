-- ============================================================================
-- Blueprint G23 / §5.5 P-X.2 · multi-agent-coordination.md §10 WP X2.3b
-- THE DECISION TRACE LEAVES THE ENGINE.
--
-- scsim records every policy decision of an INSPECTION run (one replication,
-- trace raised to full debug) in `ScenarioResult.decision_trace` — the record
-- an explanation must cite (blueprint §6.1 facet 11). Until now nothing kept
-- it: the worker returned the per-item series and dropped the trace, so the
-- coordinating agents' messages (P-X.2 records each one as `msg_<performative>`)
-- existed only inside a finished process. This table keeps it.
--
-- SHAPE. One row per (run, week): `records` is that week's records in the
-- order the engine emitted them, exactly as `scsim/core/decisions.py` writes
-- them (week, policy, catalog_ref, node_kind, node, rationale, inputs,
-- decision). Per week, not one blob per run, so the worker's upsert chunks and
-- a reader can page — the engine caps a run at MAX_RECORDS (50 000).
-- `run_records_dropped` is the run's count of records past that cap, repeated
-- on every row of the run so a reader holding any page knows the trace is
-- partial.
--
-- POSTURE. Unlike `run_item_series` (whose predicate-less policies are D28's
-- and which `governanceEnforcement.test.ts` will not let grow), this table has
-- RLS ON and NO POLICY: the Fly worker writes it with the service role, and the
-- one read is `run_decision_trace(p_user_id, p_run_id)`, which names its reader
-- and refuses one without access to the run's project (the D169 shape). The
-- browser engine (Pyodide, as anon) does not persist a trace; the reader says
-- so rather than rendering empty.
--
-- RETENTION. A trace is a run's evidence at the same tier as its per-item
-- series, so `sweep_expired_run_series` removes it when it removes them.
-- Deleting the run or the project removes its rows (ON DELETE CASCADE).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.run_decision_traces (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id              uuid NOT NULL REFERENCES public.simulation_runs(id) ON DELETE CASCADE,
  project_id          uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  week                integer NOT NULL CHECK (week >= 0),
  records             jsonb NOT NULL DEFAULT '[]'::jsonb
                        CHECK (jsonb_typeof(records) = 'array'),
  run_records_dropped integer NOT NULL DEFAULT 0 CHECK (run_records_dropped >= 0),
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS run_decision_traces_run_week_uq
  ON public.run_decision_traces (run_id, week);

ALTER TABLE public.run_decision_traces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.run_decision_traces FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.run_decision_traces TO service_role;

-- ── the one read ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.run_decision_trace(
  p_user_id uuid,
  p_run_id  uuid
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_project uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'run_decision_trace: this read must name its reader'
      USING ERRCODE = 'null_value_not_allowed';
  END IF;
  -- LOCAL, so `has_project_access` answers for the named reader and the
  -- setting cannot outlive this transaction on a pooled connection.
  PERFORM set_config('app.current_user_id', p_user_id::text, true);

  SELECT r.project_id INTO v_project FROM public.simulation_runs r WHERE r.id = p_run_id;
  IF v_project IS NULL THEN
    RAISE EXCEPTION 'run_decision_trace: no run %', p_run_id
      USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.has_project_access(v_project) THEN
    RAISE EXCEPTION 'run_decision_trace: % cannot read project %', p_user_id, v_project
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN jsonb_build_object(
    'run_id', p_run_id,
    'weeks', COALESCE(
      (SELECT jsonb_agg(jsonb_build_object('week', t.week, 'records', t.records) ORDER BY t.week)
         FROM public.run_decision_traces t WHERE t.run_id = p_run_id),
      '[]'::jsonb),
    'record_count', COALESCE(
      (SELECT sum(jsonb_array_length(t.records))::int
         FROM public.run_decision_traces t WHERE t.run_id = p_run_id), 0),
    'dropped', COALESCE(
      (SELECT max(t.run_records_dropped) FROM public.run_decision_traces t WHERE t.run_id = p_run_id), 0),
    -- Said by the store, not guessed by the page: a swept run had a trace.
    'expired', (SELECT r.series_expired_at IS NOT NULL FROM public.simulation_runs r WHERE r.id = p_run_id)
  );
END; $fn$;

REVOKE ALL ON FUNCTION public.run_decision_trace(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_decision_trace(uuid, uuid) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.run_decision_trace(uuid, uuid) IS
  'WP X2.3b (G23) — one run''s decision trace (every policy decision of an inspection '
  'run, the coordinating agents'' messages among them), week by week, with the count '
  'of records past the engine''s cap. Names its reader and authorizes it by '
  'has_project_access; refuses an unknown run and a reader without access rather '
  'than returning an empty trace.';

-- ── retention: the sweep removes a trace with the series it belongs beside ──
-- `20261001000014`'s body, plus the one DELETE.

CREATE OR REPLACE FUNCTION public.sweep_expired_run_series(p_limit integer DEFAULT 500)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE
  v_limit   integer := GREATEST(1, COALESCE(p_limit, 500));
  v_ids     uuid[];
  v_paths   text[];
  v_orphans text[];
  v_bytes   bigint;
BEGIN
  SELECT array_agg(id), array_agg(series_object) FILTER (WHERE series_object IS NOT NULL),
         COALESCE(sum(series_bytes), 0)
    INTO v_ids, v_paths, v_bytes
    FROM (SELECT id, series_object, series_bytes
            FROM public.simulation_runs
           WHERE retention = 'standard' AND series_expired_at IS NULL
             AND series_expires_at IS NOT NULL AND series_expires_at < now()
           ORDER BY series_expires_at
           LIMIT v_limit
             FOR UPDATE SKIP LOCKED) due;
  IF v_ids IS NOT NULL THEN
    UPDATE public.run_replications SET time_series = '{}'::jsonb
     WHERE run_id = ANY(v_ids) AND time_series <> '{}'::jsonb;
    DELETE FROM public.run_item_series WHERE run_id = ANY(v_ids);
    DELETE FROM public.run_decision_traces WHERE run_id = ANY(v_ids);
    UPDATE public.simulation_runs
       SET series_object = NULL, series_expired_at = now()
     WHERE id = ANY(v_ids);
  END IF;
  -- The objects of runs that no longer exist, dequeued as they are handed over.
  WITH taken AS (
    DELETE FROM public.run_series_orphans
     WHERE path IN (SELECT path FROM public.run_series_orphans ORDER BY queued_at LIMIT v_limit
                    FOR UPDATE SKIP LOCKED)
    RETURNING path)
  SELECT array_agg(path) INTO v_orphans FROM taken;
  RETURN jsonb_build_object(
    'runs', COALESCE(cardinality(v_ids), 0),
    'objects', COALESCE(cardinality(v_paths), 0) + COALESCE(cardinality(v_orphans), 0),
    'bytes', COALESCE(v_bytes, 0),
    'paths', to_jsonb(COALESCE(v_paths, '{}'::text[]) || COALESCE(v_orphans, '{}'::text[])));
END;
$fn$;
REVOKE ALL ON FUNCTION public.sweep_expired_run_series(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sweep_expired_run_series(integer) TO service_role;

SELECT pg_notify('pgrst', 'reload schema');
