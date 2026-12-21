-- multi-agent-coordination.md §10 WP X2.3b (G23) — THE DECISION TRACE IS KEPT, AND READ ONLY BY NAME.
--
-- What only a database can say about `20261221000001`:
--
--   §1 the one read returns a run's weeks in order, its record count and the
--      run's dropped count, and an empty trace for a run that has none;
--   §2 the read refuses a stranger, a reader who names nobody, and an unknown run;
--   §3 neither API role can read or write the table directly — no policy, no grant;
--   §4 the sweep removes an expired run's trace with its per-item series, and the
--      read then says the run expired;
--   §5 deleting the run removes its trace;
--   §6 the grants on the read are explicit.

DO $x23b$
DECLARE
  v_user     uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_proj     uuid := gen_random_uuid();
  v_scen     uuid := gen_random_uuid();
  v_run      uuid;
  v_bare     uuid;
  v_res      jsonb;
  v_state    text;
  r          text;
  k_msg      jsonb := '{"week":12,"policy":"coordinated_planning","catalog_ref":"P-X.2","node_kind":"agent",
                        "node":"orchestrator","rationale":"msg_cfp","inputs":{"receiver":"supplier:S2",
                        "subject":"spare_capacity","round":1},"decision":{"units":40}}'::jsonb;
BEGIN
  INSERT INTO public.approved_users (id, email, name, password_hash) VALUES
    (v_user, 'rx23b@example.invalid', 'RX23b', 'x'),
    (v_stranger, 'rx23bs@example.invalid', 'RX23b stranger', 'x');
  INSERT INTO public.projects (id, name, modeler_id, plant_name) VALUES (v_proj, 'RX23b', v_user, 'P');
  IF NOT EXISTS (SELECT 1 FROM public.project_members WHERE project_id = v_proj AND user_id = v_user) THEN
    INSERT INTO public.project_members (project_id, user_id, project_role) VALUES (v_proj, v_user, 'owner');
  END IF;
  PERFORM set_config('app.current_user_id', v_user::text, true);
  IF NOT EXISTS (SELECT 1 FROM public.policy_defaults WHERE project_id = v_proj) THEN
    INSERT INTO public.policy_defaults (project_id) VALUES (v_proj);
  END IF;
  INSERT INTO public.scenarios (id, project_id, name, horizon_days, seed) VALUES (v_scen, v_proj, 'RX23b', 210, 7);

  INSERT INTO public.simulation_runs (scenario_id, project_id, status, rep_count_target, rep_count_done, code_version)
    VALUES (v_scen, v_proj, 'running', 1, 0, 'scsim-0.8.3') RETURNING id INTO v_run;
  INSERT INTO public.simulation_runs (scenario_id, project_id, status, rep_count_target, rep_count_done, code_version)
    VALUES (v_scen, v_proj, 'running', 1, 0, 'scsim-0.8.3') RETURNING id INTO v_bare;
  -- Weeks written out of order, as chunked upserts may land.
  INSERT INTO public.run_decision_traces (run_id, project_id, week, records, run_records_dropped) VALUES
    (v_run, v_proj, 13, jsonb_build_array(k_msg || '{"week":13,"rationale":"msg_propose"}'::jsonb), 3),
    (v_run, v_proj, 12, jsonb_build_array(k_msg, k_msg || '{"rationale":"msg_accept"}'::jsonb), 3);
  INSERT INTO public.run_item_series (run_id, project_id, kind, item_id, series)
    VALUES (v_run, v_proj, 'product', 'P1', '{"on_hand":[1,2,3]}');
  UPDATE public.simulation_runs SET status = 'done', rep_count_done = 1, ended_at = now()
   WHERE id IN (v_run, v_bare);

  -- ══ §1 · the read ══
  v_res := public.run_decision_trace(v_user, v_run);
  IF jsonb_array_length(v_res -> 'weeks') <> 2
     OR (v_res -> 'weeks' -> 0 ->> 'week')::int <> 12 OR (v_res -> 'weeks' -> 1 ->> 'week')::int <> 13
     OR (v_res ->> 'record_count')::int <> 3 OR (v_res ->> 'dropped')::int <> 3
     OR (v_res -> 'weeks' -> 0 -> 'records' -> 1 ->> 'rationale') <> 'msg_accept'
     OR (v_res ->> 'expired')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'RX23b §1: the read is wrong: %', v_res;
  END IF;
  v_res := public.run_decision_trace(v_user, v_bare);
  IF v_res -> 'weeks' <> '[]'::jsonb OR (v_res ->> 'record_count')::int <> 0 THEN
    RAISE EXCEPTION 'RX23b §1: a run with no trace did not read as empty: %', v_res;
  END IF;

  -- ══ §2 · refusals ══
  v_state := NULL;
  BEGIN PERFORM public.run_decision_trace(v_stranger, v_run);
  EXCEPTION WHEN insufficient_privilege THEN v_state := 'refused'; END;
  IF v_state IS NULL THEN RAISE EXCEPTION 'RX23b §2: a stranger read the trace'; END IF;
  v_state := NULL;
  BEGIN PERFORM public.run_decision_trace(NULL, v_run);
  EXCEPTION WHEN null_value_not_allowed THEN v_state := 'refused'; END;
  IF v_state IS NULL THEN RAISE EXCEPTION 'RX23b §2: a read that names nobody was served'; END IF;
  v_state := NULL;
  BEGIN PERFORM public.run_decision_trace(v_user, gen_random_uuid());
  EXCEPTION WHEN no_data_found THEN v_state := 'refused'; END;
  IF v_state IS NULL THEN RAISE EXCEPTION 'RX23b §2: an unknown run read as an empty trace'; END IF;

  -- ══ §3 · no direct path for either API role ══
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_table_privilege(r, 'public.run_decision_traces', 'SELECT')
       OR has_table_privilege(r, 'public.run_decision_traces', 'INSERT')
       OR has_table_privilege(r, 'public.run_decision_traces', 'UPDATE')
       OR has_table_privilege(r, 'public.run_decision_traces', 'DELETE') THEN
      RAISE EXCEPTION 'RX23b §3: % holds a privilege on run_decision_traces', r;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'run_decision_traces') THEN
    RAISE EXCEPTION 'RX23b §3: run_decision_traces has a policy';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.run_decision_traces'::regclass) THEN
    RAISE EXCEPTION 'RX23b §3: RLS is off on run_decision_traces';
  END IF;

  -- ══ §4 · the sweep takes the trace with the series ══
  UPDATE public.simulation_runs SET series_expires_at = now() - interval '1 day'
   WHERE id = v_run AND retention = 'standard';
  IF NOT FOUND THEN RAISE EXCEPTION 'RX23b §4: the run is not a standard-retention run'; END IF;
  PERFORM public.sweep_expired_run_series(100);
  IF EXISTS (SELECT 1 FROM public.run_decision_traces WHERE run_id = v_run) THEN
    RAISE EXCEPTION 'RX23b §4: the trace of an expired run survived the sweep';
  END IF;
  IF EXISTS (SELECT 1 FROM public.run_item_series WHERE run_id = v_run) THEN
    RAISE EXCEPTION 'RX23b §4: the sweep no longer removes the per-item series';
  END IF;
  v_res := public.run_decision_trace(v_user, v_run);
  IF (v_res ->> 'expired')::boolean IS NOT TRUE OR v_res -> 'weeks' <> '[]'::jsonb THEN
    RAISE EXCEPTION 'RX23b §4: the read did not say the run expired: %', v_res;
  END IF;

  -- ══ §5 · deleting the run removes its trace ══
  INSERT INTO public.run_decision_traces (run_id, project_id, week, records)
    VALUES (v_bare, v_proj, 0, jsonb_build_array(k_msg));
  DELETE FROM public.simulation_runs WHERE id = v_bare;
  IF EXISTS (SELECT 1 FROM public.run_decision_traces WHERE run_id = v_bare) THEN
    RAISE EXCEPTION 'RX23b §5: a deleted run kept its trace';
  END IF;

  -- ══ §6 · explicit grants on the read ══
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p, aclexplode(p.proacl) a
       WHERE p.oid = 'public.run_decision_trace(uuid,uuid)'::regprocedure
         AND a.grantee = (SELECT oid FROM pg_roles WHERE rolname = r)
         AND a.privilege_type = 'EXECUTE') THEN
      RAISE EXCEPTION 'RX23b §6: % is not an EXPLICIT grantee of run_decision_trace', r;
    END IF;
  END LOOP;

  RAISE NOTICE 'RX23b · decision traces: read by name, no direct path, swept with the series, cascaded';
END
$x23b$;
