-- ai-agents.md §30.5 SUITE H · §27.9 V.8 · WP D.8 — A THREE-ARM DECISION STUDY, DRAFT →
-- APPROVE → APPLY → DISPATCH, ON A REAL DATABASE.
--
-- The eval tier drives the same flow over a stub client, which enforces no foreign key,
-- no CHECK, no grant and no RunKey: §10 38(ag) (a run row's `created_by` naming an
-- `approved_users` id, which `auth.users` does not hold) passed every deterministic test
-- and failed on the first production card. This file walks the chat's study card through
-- the SQL the edge functions call, in their order, and reads back what the run rows say.
--
--   §1 DRAFT: the comparison card is filed by `create_agent_proposal` as
--      `draft_experiment_spec` files it (status `proposed`, the model named in the
--      payload, its key on the spec); a re-draft of the same spec is the same card.
--   §2 APPROVE: `review_agent_proposal` as the browser calls it (`anon`), by the project's
--      owner holding `agent_apply`; nothing has run yet; the apply's own checkpoint-5
--      reads agree that the approver may apply it.
--   §3 APPLY + DISPATCH: per arm, the scenario the apply writes (the model's baseline
--      world and protocol, the arm's disruption and recovery) and the row the dispatcher
--      creates through `create_simulation_run` as `service_role`; the proposal is marked
--      applied with one entry per arm.
--   §4 READ BACK, the claim §27.9 left open: three arms → three run rows (none attached
--      to another: the arms differ only in their recovery, and a RunKey blind to it
--      would make a study compare an arm with itself); each row follows the same
--      Validated Model, records the card's deviations as `protocol_overrides` (none),
--      carries the SAME seed — the model's root seed, not the Lab default — in its stamp
--      and in its run spec, with CRN on (common random numbers), and none is exploratory.
--   §5 A STATED REPLICATION COUNT (DF-26): the same study at 20 replications still
--      follows the model, and every row records the deviation the card showed.
--   §6 THE EXPLORATORY VARIANT (the user's explicit "run it as exploratory", here with the
--      model in force and its content unchanged): the same three arms on a card that
--      names no model are three exploratory rows, on one seed — the seed of the scenario
--      the card was based on. KNOWN FINDING R980-F1 is pinned there.
--
-- The apply is TypeScript (`agent-apply/experimentSpecApply.ts` → `_shared/dispatch.ts`);
-- `pg_temp.r980_apply` below restates its database half — what it reads, what it writes
-- and the RPCs it calls, in order. The validation gate and the apply quota (TypeScript
-- over reads, held by the eval tier) and the enqueue (Upstash) are not restated. It reads
-- the STORED payload, as the apply does, never the draft's variables.
--
-- No-op (with a NOTICE) on a database without the chat's proposal store or the RunKey
-- dispatcher — the shape before `20260715000001` / `20261001000009`. Nothing below
-- declares a `%ROWTYPE`, which PL/pgSQL would resolve before that guard could run.

CREATE FUNCTION pg_temp.r980_apply(p_proposal uuid, p_user uuid) RETURNS jsonb
LANGUAGE plpgsql AS $fn$
DECLARE
  v_prop    record;
  v_pay     jsonb;
  v_base    jsonb;
  v_arm     jsonb;
  v_mid     uuid;      -- the model the card follows (NULL: exploratory)
  v_mpv     uuid;
  v_mds     uuid;
  v_mstatus text;
  v_mev     uuid;
  v_seed    record;
  v_proto   jsonb;
  v_reps    integer;
  v_horizon integer;
  v_over    jsonb;
  v_inherit uuid;
  v_explor  boolean;
  v_scen    uuid;
  v_name    text;
  v_sc      record;
  v_pv      uuid;
  v_ph      text;
  v_ds      uuid;
  v_gh      text;
  v_sim     text;
  v_sh      text;
  v_mv      uuid;
  v_res     jsonb;
  v_arms    jsonb := '[]'::jsonb;
  v_last    jsonb;
BEGIN
  SELECT * INTO v_prop FROM public.proposals WHERE id = p_proposal;
  IF v_prop.status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'R980 apply: an apply requires an approved proposal (is %)', v_prop.status;
  END IF;
  v_pay  := v_prop.payload;
  v_base := v_pay -> 'new_scenario';
  v_reps := GREATEST(1, LEAST(200, floor((v_pay ->> 'replications')::numeric)::int));
  v_horizon := (v_base ->> 'horizon_days')::int;
  v_explor := v_pay ->> 'run_mode' = 'exploratory';

  -- §27 WP V.3: the model, re-read at apply (a card may wait days): this project's, in force.
  IF v_pay ? 'validated_model_id' THEN
    SELECT id, status, protocol, evidence_run_id, policy_version_id, dataset_version_id
      INTO v_mid, v_mstatus, v_proto, v_mev, v_mpv, v_mds
      FROM public.model_validations
     WHERE id = (v_pay ->> 'validated_model_id')::uuid AND project_id = v_prop.project_id;
    IF v_mid IS NULL OR v_mstatus <> 'active' THEN
      RAISE EXCEPTION 'R980 apply: the Validated Model is not in force in this project';
    END IF;
    SELECT s.* INTO v_seed FROM public.simulation_runs r JOIN public.scenarios s ON s.id = r.scenario_id
     WHERE r.id = v_mev;
    -- scenarioFromModel: only the spec's horizon and replications can differ from the protocol.
    v_over := jsonb_strip_nulls(jsonb_build_object(
      'replications',  CASE WHEN v_reps <> (v_proto ->> 'replications')::int THEN v_reps END,
      'horizon_weeks', CASE WHEN ceil(v_horizon / 7.0)::int <> (v_proto ->> 'horizon_weeks')::int
                            THEN ceil(v_horizon / 7.0)::int END));
    -- Inheritance is explicit: a run that deviates does not claim it.
    v_inherit := CASE WHEN v_over = '{}'::jsonb THEN v_mid END;
  ELSE
    -- exploratory: the world of the scenario the card names (seedWorldFields).
    SELECT * INTO v_seed FROM public.scenarios
     WHERE id = (v_pay ->> 'base_scenario_id')::uuid AND project_id = v_prop.project_id;
    v_over := '{}'::jsonb;
  END IF;

  FOR v_arm IN SELECT a FROM jsonb_array_elements(v_pay -> 'arms') a LOOP
    -- applyComparison: one scenario per arm, named "<study> · <arm>", reuse-or-create on it.
    v_name := left(left(v_base ->> 'name', 57) || ' · ' || left(btrim(v_arm ->> 'label'), 60), 120);
    SELECT id INTO v_scen FROM public.scenarios WHERE project_id = v_prop.project_id AND name = v_name LIMIT 1;
    IF v_scen IS NULL THEN
      INSERT INTO public.scenarios (project_id, name, description, horizon_days, time_step, warmup_mode, warmup_days,
                                    replications, seed, crn, demand_model, disruption_schedule, recovery_overrides,
                                    stopping_rule, primary_kpi, recovery_playbook_id, inherited_validation_id)
      VALUES (v_prop.project_id, v_name, '', v_horizon,
              v_seed.time_step,
              CASE WHEN v_proto ? 'warmup_week' THEN 'manual' ELSE v_seed.warmup_mode END,
              COALESCE((v_proto ->> 'warmup_week')::int * 7, v_seed.warmup_days),
              v_reps,
              COALESCE((v_proto ->> 'root_seed')::bigint, v_seed.seed),
              COALESCE((v_proto ->> 'crn')::boolean, v_seed.crn),
              v_seed.demand_model,
              COALESCE(v_arm -> 'disruption_schedule', v_base -> 'disruption_schedule'),
              COALESCE(v_arm -> 'recovery_overrides', '{}'::jsonb),
              CASE WHEN v_proto ? 'stopping_rule' THEN jsonb_build_object('kind', v_proto ->> 'stopping_rule')
                   ELSE v_seed.stopping_rule END,
              'fill_rate',
              (v_arm ->> 'recovery_playbook_id')::uuid,
              v_inherit)
      RETURNING id INTO v_scen;
    END IF;

    -- dispatchExperimentRun: a followed model's two versions; else the card's policy
    -- version and the live data, frozen (deduplicated by content).
    SELECT * INTO v_sc FROM public.scenarios WHERE id = v_scen;
    v_pv := COALESCE(v_mpv, (v_pay ->> 'policy_version_id')::uuid);
    SELECT policy_hash INTO v_ph FROM public.policy_versions WHERE id = v_pv AND project_id = v_prop.project_id;
    v_ds := COALESCE(v_mds, public.snapshot_dataset(v_prop.project_id));
    SELECT graph_hash, hash_inputs INTO v_gh, v_sim FROM public.dataset_versions WHERE id = v_ds;
    -- The credibility stamp: the model in force for this content, if any; a followed
    -- model replaces it; exploratory = said by the caller, or no model at all.
    v_sh := public.scenario_fingerprint_hash(v_scen);
    SELECT (to_jsonb(c) ->> 'id')::uuid INTO v_mv
      FROM public.active_model_validation_by_content(v_prop.project_id, v_ph, v_gh, v_sh) c LIMIT 1;
    IF v_mid IS NOT NULL THEN v_mv := v_mid; END IF;

    SET LOCAL ROLE service_role;
    v_res := public.create_simulation_run(jsonb_build_object(
               'seed', v_sc.seed, 'disruption_schedule', v_sc.disruption_schedule,
               'scenario_id', v_scen, 'project_id', v_prop.project_id, 'rep_count_target', v_sc.replications,
               'policy_version_id', v_pv, 'policy_hash', v_ph, 'dataset_version_id', v_ds,
               'graph_hash', v_gh, 'hash_simulation', v_sim,
               -- NOT the approver: `created_by` references auth.users (38(ag)).
               'created_by', NULL, 'scenario_hash', v_sh, 'model_validation_id', v_mv,
               'gate_skipped', false, 'engine_id', NULL,
               'protocol_overrides', CASE WHEN v_mid IS NOT NULL THEN v_over ELSE '{}'::jsonb END,
               'exploratory', v_explor OR v_mv IS NULL,
               'actor_user_id', p_user, 'bytes_estimate', 0, 'limits', '{}'::jsonb),
             false, true, p_user);
    RESET ROLE;
    v_last := jsonb_build_object('run_id', v_res ->> 'run_id', 'scenario_id', v_scen, 'policy_version_id', v_pv,
                                 'policy_hash', v_ph, 'graph_hash', v_gh, 'dataset_version_id', v_ds,
                                 'scenario_hash', v_sh, 'model_validation_id', v_mv, 'replications', v_reps);
    v_arms := v_arms || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
                'label', btrim(v_arm ->> 'label'), 'scenario_id', v_scen, 'run_id', v_res ->> 'run_id',
                'reused', CASE WHEN v_res ? 'reuse' THEN true END,
                'attached', CASE WHEN (v_res ->> 'attached')::boolean THEN true END)));
  END LOOP;
  RETURN v_last || jsonb_build_object('experiment_type', 'comparison', 'arms', v_arms);
END
$fn$;

DO $r980$
DECLARE
  v_org     uuid := gen_random_uuid();
  v_user    uuid := gen_random_uuid();
  v_proj    uuid := gen_random_uuid();
  v_base    uuid := gen_random_uuid();
  v_pbA     uuid := gen_random_uuid();
  v_pbB     uuid := gen_random_uuid();
  v_pv      uuid;
  v_ds      uuid;
  v_ev      uuid;
  v_model   uuid;
  v_prop    uuid;
  v_again   uuid;
  v_card    jsonb;
  v_arms    jsonb;
  v_result  jsonb;
  v_study   integer;
  v_n       integer;
  v_runs    integer;
  v_keys    integer;
  v_bad     text;
  v_caps    jsonb;
  k_seed    bigint := 9001;   -- the model's root seed: NOT the Lab default (42)
  k_proto   jsonb := '{"replications":10,"root_seed":9001,"crn":true,"warmup_week":4,"horizon_weeks":52,
                       "analysis_window_weeks":48,"ci_level":0.95,"ci_halfwidth_target":0.05,
                       "stopping_rule":"fixed_horizon"}'::jsonb;
  k_pass    jsonb := '[{"kpi":"fill_rate","ks":0.1,"ks_p":0.6,"t":0.2,"t_p":0.7,"n":40,"source":"weekly series","pass":true}]'::jsonb;
  -- "S1 is down 4 weeks from week 22" (the what-if parser's entry, whatIf.ts).
  k_sched   jsonb := '[{"target":"S1","target_type":"node","start_day":154,"duration_days":28,"magnitude_pct":100}]'::jsonb;
BEGIN
  IF to_regclass('public.proposals') IS NULL OR to_regclass('public.model_validations') IS NULL
     OR to_regprocedure('public.create_agent_proposal(uuid,text,text,text,jsonb,jsonb,text,jsonb,text,text,text,text,uuid,text,text)') IS NULL
     OR to_regprocedure('public.review_agent_proposal(uuid,text,uuid,text,text)') IS NULL
     OR to_regprocedure('public.mark_agent_proposal_applied(uuid,jsonb)') IS NULL
     OR to_regprocedure('public.create_simulation_run(jsonb,boolean,boolean,uuid)') IS NULL
     OR to_regprocedure('public.active_model_validation_by_content(uuid,text,text,text)') IS NULL THEN
    RAISE NOTICE 'R980 skipped: this database has no chat proposal store or no RunKey dispatcher — nothing to rehearse';
    RETURN;
  END IF;

  -- ── the world: an editor holding the agent grants, a project, its Validated Model ──
  INSERT INTO public.sim_engines (slug, name, status) VALUES ('scsim', 'scsim', 'active') ON CONFLICT (slug) DO NOTHING;
  -- The capability catalog the base lacks, as the migrations seed it (as 720).
  INSERT INTO public.capabilities (key, kind, label, sort_order) VALUES
    ('simulation_lab', 'feature', 'Run Simulations', 220),
    ('agent_proposals', 'feature', 'Agent Proposals', 260),
    ('agent_apply', 'feature', 'Agent Apply', 270)
  ON CONFLICT (key) DO NOTHING;
  INSERT INTO public.role_capabilities (role, capability_key, allowed) VALUES
    ('modeler', 'simulation_lab', true), ('modeler', 'agent_proposals', true), ('modeler', 'agent_apply', true)
  ON CONFLICT (role, capability_key) DO UPDATE SET allowed = true;
  INSERT INTO public.project_role_capabilities (project_role, capability_key, allowed) VALUES
    ('owner', 'simulation_lab', true), ('editor', 'simulation_lab', true)
  ON CONFLICT (project_role, capability_key) DO UPDATE SET allowed = true;

  INSERT INTO public.organizations (id, name, slug) VALUES (v_org, 'R980 Org', 'r980-' || substr(v_org::text, 1, 8));
  INSERT INTO public.approved_users (id, email, name, password_hash, role, organization, organization_id, is_active)
    VALUES (v_user, 'r980@example.invalid', 'R980', 'x', 'modeler', 'R980 Org', v_org, true);
  INSERT INTO public.projects (id, name, modeler_id, plant_name, organization, organization_id, bom_level)
    VALUES (v_proj, 'R980', v_user, 'P', 'R980 Org', v_org, 'single');
  PERFORM set_config('app.current_user_id', v_user::text, true);
  IF NOT EXISTS (SELECT 1 FROM public.policy_defaults WHERE project_id = v_proj) THEN
    INSERT INTO public.policy_defaults (project_id) VALUES (v_proj);
  END IF;
  INSERT INTO public.suppliers (project_id, supplier_id) VALUES (v_proj, 'S1');
  INSERT INTO public.materials (project_id, material_id, cost) VALUES (v_proj, 'M1', 10);
  INSERT INTO public.products (project_id, product_id) VALUES (v_proj, 'P1');
  INSERT INTO public.inbound_logistics (project_id, plant_name, supplier_id, material_id, unit_price, volume, time_unit)
    VALUES (v_proj, 'P', 'S1', 'M1', 4, 100, 'week');
  INSERT INTO public.bom_single_level (project_id, plant_name, product_id, material_id, consumption_rate)
    VALUES (v_proj, 'P', 'P1', 'M1', 2);
  INSERT INTO public.recovery_playbooks (id, project_id, name, config) VALUES
    (v_pbA, v_proj, 'Activate Backup Supplier', '{"response":["dual_source_activate"],"cost_cap":50000}'),
    (v_pbB, v_proj, 'Expedite Shipments', '{"response":["mode_shift"],"cost_cap":20000}');

  -- The baseline the model was validated on, and its evidence run (the brief's baseline).
  INSERT INTO public.scenarios (id, project_id, name, horizon_days, seed, replications, warmup_mode, warmup_days)
    VALUES (v_base, v_proj, 'R980 baseline', 364, k_seed, 10, 'manual', 28);
  v_pv := public.snapshot_policy(v_proj, 'R980', v_user);
  v_ds := public.snapshot_dataset(v_proj, NULL, v_user);
  v_ev := (public.create_simulation_run(jsonb_build_object(
             'scenario_id', v_base, 'project_id', v_proj, 'rep_count_target', 10, 'policy_version_id', v_pv,
             'policy_hash', public.current_policy_hash(v_proj), 'dataset_version_id', v_ds, 'exploratory', true,
             'seed', k_seed, 'disruption_schedule', '[]'::jsonb), false, true, v_user) ->> 'run_id')::uuid;
  UPDATE public.simulation_runs SET status = 'done', rep_count_done = 10, code_version = 'scsim-0.2.8', ended_at = now()
   WHERE id = v_ev;
  v_model := public.record_validated_model(v_proj, v_pv, v_ds, v_base, 'Q4 baseline', k_proto, 'mser5',
               '{"confidence":0.95}'::jsonb, k_pass, '[]'::jsonb, 'statistical', NULL, v_ev, '{}'::jsonb, v_user);
  IF (SELECT status FROM public.model_validations WHERE id = v_model) IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'R980 setup: the Validated Model is not in force — the rehearsal would prove nothing';
  END IF;

  -- Three studies over the same three arms: §1–§4 follow the model, §5 states 20
  -- replications, §6 is exploratory. Each goes the whole way: draft, approve, apply.
  CREATE TEMP TABLE r980_rows (study int, label text, run_id uuid, scenario_id uuid, model_validation_id uuid,
    protocol_overrides jsonb, seed bigint, spec_seed bigint, spec_crn boolean, exploratory boolean, run_key text,
    status text, inherited uuid, playbook uuid, arm jsonb) ON COMMIT DROP;
  FOR v_study IN 1..3 LOOP
    v_arms := jsonb_build_array(
      jsonb_build_object('label', 'No recovery', 'disruption_schedule', k_sched, 'recovery_overrides', '{}'::jsonb),
      jsonb_build_object('label', 'Activate Backup Supplier', 'disruption_schedule', k_sched,
                         'recovery_overrides', (SELECT config FROM public.recovery_playbooks WHERE id = v_pbA),
                         'recovery_playbook_id', v_pbA),
      jsonb_build_object('label', 'Expedite Shipments', 'disruption_schedule', k_sched,
                         'recovery_overrides', (SELECT config FROM public.recovery_playbooks WHERE id = v_pbB),
                         'recovery_playbook_id', v_pbB));
    -- The payload draft_experiment_spec stores (experimentTools.ts), with what the card shows.
    v_card := jsonb_build_object(
      'schema_version', 1,
      'new_scenario', jsonb_build_object('name', CASE v_study WHEN 1 THEN 'R980 S1 down 4 weeks from week 22'
                                                              WHEN 2 THEN 'R980 S1 down 4 weeks, 20 replications'
                                                              ELSE 'R980 S1 down 4 weeks, exploratory' END,
                                         'horizon_days', 364, 'disruption_schedule', k_sched),
      'policy_version_id', v_pv,
      'replications', CASE v_study WHEN 2 THEN 20 ELSE 10 END,
      'experiment_type', 'comparison', 'arms', v_arms,
      'acknowledge_warnings', false, 'findings_preview', '[]'::jsonb)
      || CASE WHEN v_study < 3
              THEN jsonb_build_object('validated_model_id', v_model, 'model_name', 'Q4 baseline', 'protocol', k_proto,
                                      'deviations', CASE v_study WHEN 2
                                        THEN '[{"key":"replications","label":"Replications","model":10,"run":20}]'::jsonb
                                        ELSE '[]'::jsonb END)
              ELSE jsonb_build_object('run_mode', 'exploratory', 'base_scenario_id', v_base) END;

    -- ══ §1 · DRAFT ══
    SELECT count(*) INTO v_runs FROM public.simulation_runs WHERE project_id = v_proj;
    v_prop := public.create_agent_proposal(v_proj, 'experiment-designer', 'experiment_spec',
                'R980 study ' || v_study, v_card, '[]'::jsonb, 'llm_drafted',
                jsonb_build_object('policy_hash', public.current_policy_hash(v_proj)),
                'r980-' || v_study, 'r980-thread', NULL, NULL, v_user, 'r980@example.invalid', 'proposed');
    v_again := public.create_agent_proposal(v_proj, 'experiment-designer', 'experiment_spec',
                'R980 study ' || v_study, v_card, '[]'::jsonb, 'llm_drafted',
                jsonb_build_object('policy_hash', public.current_policy_hash(v_proj)),
                'r980-' || v_study, 'r980-thread', NULL, NULL, v_user, 'r980@example.invalid', 'proposed');
    IF v_again IS DISTINCT FROM v_prop
       OR (SELECT count(*) FROM public.proposals WHERE project_id = v_proj AND idempotency_key = 'r980-' || v_study) <> 1
       OR (SELECT status FROM public.proposals WHERE id = v_prop) IS DISTINCT FROM 'proposed' THEN
      RAISE EXCEPTION 'R980 §1 (study %): the card was not filed once, as proposed', v_study;
    END IF;

    -- ══ §2 · APPROVE, as the browser does ══
    SET LOCAL ROLE anon;
    PERFORM public.review_agent_proposal(v_prop, 'approve', v_user, 'r980@example.invalid', NULL);
    RESET ROLE;
    PERFORM set_config('app.current_user_id', v_user::text, true);
    IF (SELECT status FROM public.proposals WHERE id = v_prop) IS DISTINCT FROM 'approved'
       OR (SELECT reviewed_by FROM public.proposals WHERE id = v_prop) IS DISTINCT FROM v_user THEN
      RAISE EXCEPTION 'R980 §2 (study %): the approval did not land on the card', v_study;
    END IF;
    -- Proposals, not applies: drafting and approving started nothing; only the apply runs.
    IF (SELECT count(*) FROM public.simulation_runs WHERE project_id = v_proj) <> v_runs THEN
      RAISE EXCEPTION 'R980 §2 (study %): a run exists before the approved card was applied', v_study;
    END IF;
    -- agent-apply's checkpoint 5, in its order: project access, the grant, the project right.
    PERFORM public.get_project_dataset_counts(v_proj, v_user, 'r980@example.invalid');
    v_caps := public.get_my_capabilities(v_user);
    IF (v_caps -> 'features' ->> 'agent_apply')::boolean IS NOT TRUE
       OR public.agent_project_right_refusal(v_user, v_proj, 'experiment_spec') IS NOT NULL THEN
      RAISE EXCEPTION 'R980 §2 (study %): the approver may not apply what they approved: %', v_study, v_caps;
    END IF;

    -- ══ §3 · APPLY + DISPATCH ══
    v_result := pg_temp.r980_apply(v_prop, v_user);
    SET LOCAL ROLE service_role;
    PERFORM public.mark_agent_proposal_applied(v_prop, v_result);
    RESET ROLE;
    PERFORM set_config('app.current_user_id', v_user::text, true);
    IF (SELECT status FROM public.proposals WHERE id = v_prop) IS DISTINCT FROM 'applied'
       OR jsonb_array_length((SELECT applied_result FROM public.proposals WHERE id = v_prop) -> 'arms') <> 3 THEN
      RAISE EXCEPTION 'R980 §3 (study %): the card is not applied with its three arms: %', v_study, v_result;
    END IF;

    -- ══ §4 · READ BACK: one row per arm, each its own run ══
    INSERT INTO r980_rows
    SELECT v_study, a ->> 'label', r.id, r.scenario_id, r.model_validation_id, r.protocol_overrides, r.seed,
           (r.run_spec -> 'scenario' ->> 'seed')::bigint, (r.run_spec -> 'scenario' ->> 'crn')::boolean,
           r.exploratory, r.run_key, r.status,
           s.inherited_validation_id, s.recovery_playbook_id, a
      FROM jsonb_array_elements((SELECT applied_result FROM public.proposals WHERE id = v_prop) -> 'arms') a
      LEFT JOIN public.simulation_runs r ON r.id = (a ->> 'run_id')::uuid
      LEFT JOIN public.scenarios s ON s.id = r.scenario_id;
    SELECT count(DISTINCT run_id), count(DISTINCT run_key) INTO v_n, v_keys FROM r980_rows WHERE study = v_study;
    IF v_n <> 3 OR v_keys <> 3
       OR EXISTS (SELECT 1 FROM r980_rows WHERE study = v_study
                     AND (run_id IS NULL OR status <> 'queued' OR arm ? 'attached' OR arm ? 'reused')) THEN
      RAISE EXCEPTION 'R980 §4 (study %): three arms did not make three queued runs of their own: %', v_study,
        (SELECT jsonb_agg(to_jsonb(x) - 'arm') FROM r980_rows x WHERE study = v_study);
    END IF;
    -- The strategy arms record the playbook they run; the reference arm none.
    IF (SELECT count(*) FROM r980_rows WHERE study = v_study
          AND playbook IS NOT DISTINCT FROM CASE label WHEN 'Activate Backup Supplier' THEN v_pbA
                                                       WHEN 'Expedite Shipments' THEN v_pbB END) <> 3 THEN
      RAISE EXCEPTION 'R980 §4 (study %): an arm''s scenario does not record its playbook', v_study;
    END IF;
  END LOOP;

  -- ══ §4 · the three model-following rows ══
  SELECT string_agg(format('%s: model=%s overrides=%s seed=%s/%s crn=%s exploratory=%s inherited=%s',
                           label, model_validation_id, protocol_overrides, seed, spec_seed, spec_crn, exploratory, inherited), '; ')
    INTO v_bad FROM r980_rows
   WHERE study = 1
     AND (model_validation_id IS DISTINCT FROM v_model
          OR protocol_overrides IS DISTINCT FROM '{}'::jsonb
          OR seed IS DISTINCT FROM k_seed OR spec_seed IS DISTINCT FROM k_seed OR spec_crn IS NOT TRUE
          OR exploratory IS NOT FALSE
          OR inherited IS DISTINCT FROM v_model);
  IF v_bad IS NOT NULL THEN
    RAISE EXCEPTION 'R980 §4: a study arm does not follow the Validated Model on its seed: %', v_bad;
  END IF;

  -- ══ §5 · 20 replications: the card's deviation is on every row ══
  SELECT string_agg(format('%s: model=%s overrides=%s seed=%s/%s crn=%s exploratory=%s inherited=%s',
                           label, model_validation_id, protocol_overrides, seed, spec_seed, spec_crn, exploratory, inherited), '; ')
    INTO v_bad FROM r980_rows
   WHERE study = 2
     AND (model_validation_id IS DISTINCT FROM v_model
          OR protocol_overrides IS DISTINCT FROM (SELECT jsonb_object_agg(d ->> 'key', d -> 'run')
                                                    FROM jsonb_array_elements((SELECT payload -> 'deviations' FROM public.proposals
                                                                               WHERE project_id = v_proj AND idempotency_key = 'r980-2')) d)
          OR seed IS DISTINCT FROM k_seed OR spec_seed IS DISTINCT FROM k_seed OR spec_crn IS NOT TRUE
          OR exploratory IS NOT FALSE
          OR inherited IS NOT NULL);
  IF v_bad IS NOT NULL THEN
    RAISE EXCEPTION 'R980 §5: a deviating arm does not record the deviation its card showed: %', v_bad;
  END IF;

  -- ══ §6 · the exploratory variant ══
  SELECT string_agg(format('%s: model=%s overrides=%s seed=%s/%s crn=%s exploratory=%s inherited=%s',
                           label, model_validation_id, protocol_overrides, seed, spec_seed, spec_crn, exploratory, inherited), '; ')
    INTO v_bad FROM r980_rows
   WHERE study = 3
     AND (exploratory IS NOT TRUE
          OR protocol_overrides IS DISTINCT FROM '{}'::jsonb
          OR seed IS DISTINCT FROM k_seed OR spec_seed IS DISTINCT FROM k_seed OR spec_crn IS NOT TRUE
          OR inherited IS NOT NULL);
  IF v_bad IS NOT NULL THEN
    RAISE EXCEPTION 'R980 §6: an exploratory arm is not exploratory on the shared seed: %', v_bad;
  END IF;
  -- KNOWN FINDING R980-F1 (2026-12-04; reported, not fixed — WP D.8 changes no
  -- implementation). The three exploratory rows ALSO name the Validated Model the card said
  -- they do not follow: the dispatcher's credibility stamp (`_shared/dispatch.ts`, the
  -- content lookup `active_model_validation_by_content`) finds the model in force for this
  -- policy, data and scenario world, and `create_simulation_run` stores it beside
  -- `exploratory = true`. A reader that takes `model_validation_id` as "the model the run
  -- followed" — the chat's `runKindLabel`, the A5 record's model binding — then calls an
  -- EXPLORATORY run validated. Measured: all three rows carry the model's id. Pinned at
  -- that value so a change is seen: when the stamp stops, this goes red, and the pin is
  -- turned round to refuse any model id on an exploratory row.
  SELECT string_agg(format('%s: model=%s', label, model_validation_id), '; ') INTO v_bad
    FROM r980_rows WHERE study = 3 AND model_validation_id IS DISTINCT FROM v_model;
  IF v_bad IS NOT NULL THEN
    RAISE EXCEPTION 'R980 §6 (F1): the exploratory rows'' model stamp changed — update F1 and this pin: %', v_bad;
  END IF;

  RAISE NOTICE 'R980 ok — draft, approve, apply, dispatch: three arms, three rows, one model, one seed; the deviation recorded; exploratory said';
END
$r980$;
