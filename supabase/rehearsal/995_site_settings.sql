-- SITE SETTINGS — the footer sentence a super admin edits (`20261225000001`, §4 D323).
-- Every call is made AS anon, the browser's role (D155).
--
--   §1 REFUSAL: an admin cannot write; an unknown key and an over-long text are refused by name.
--   §2 WRITE: a super admin's text is stored trimmed, and a visitor reads it.
--   §3 NO SIDE DOOR: anon cannot write the table, nor read who changed it.
--   §4 AUDIT: one row per change naming the super admin; a no-op writes none.
--   §5 RESET: a blank value removes the row, and is audited.
--   §6 LOGO (`20261226000001`, D324): a package key is stored; one that is not a slug is refused
--      by the function, and by the table itself.

DO $site$
DECLARE
  v_org   uuid := gen_random_uuid();
  v_super uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_code  text;
  v_text  text;
  v_n     integer;
BEGIN
  INSERT INTO public.organizations (id, name, slug) VALUES
    (v_org, 'SITE Org', 'site-' || substr(v_org::text, 1, 8));
  INSERT INTO public.approved_users (id, email, name, password_hash, role, organization, organization_id, is_active) VALUES
    (v_super, 'site-s@example.invalid', 'Site Super', 'x', 'super_admin', 'SITE Org', v_org, true),
    (v_admin, 'site-a@example.invalid', 'Site Admin', 'x', 'admin',       'SITE Org', v_org, true);
  PERFORM set_config('app.current_user_id', '', true);

  -- ══ §1 · refusal ══
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM public.admin_set_site_setting(v_admin, 'site-a@example.invalid', 'footer_credit', 'Mine');
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; v_code := SQLERRM;
  END;
  IF v_code IS DISTINCT FROM 'forbidden' THEN
    RAISE EXCEPTION 'SITE/995 §1: an admin writing got %, expected forbidden', COALESCE(v_code, 'success');
  END IF;
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'nope', 'x');
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; v_code := SQLERRM;
  END;
  IF v_code IS DISTINCT FROM 'unknown setting nope' THEN
    RAISE EXCEPTION 'SITE/995 §1: an unknown key got %', COALESCE(v_code, 'success');
  END IF;
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'footer_credit', repeat('x', 301));
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; v_code := SQLERRM;
  END;
  IF v_code IS DISTINCT FROM 'the text is longer than 300 characters' THEN
    RAISE EXCEPTION 'SITE/995 §1: a 301-character text got %', COALESCE(v_code, 'success');
  END IF;

  -- ══ §2 · write and read ══
  SET LOCAL ROLE anon;
  PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'footer_credit', '  By **Someone**  ');
  SELECT value INTO v_text FROM public.site_settings WHERE setting_key = 'footer_credit';
  RESET ROLE;
  IF v_text IS DISTINCT FROM 'By **Someone**' THEN
    RAISE EXCEPTION 'SITE/995 §2: a visitor read %', v_text;
  END IF;

  -- ══ §3 · no side door ══
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    UPDATE public.site_settings SET value = 'defaced';
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; v_code := 'denied';
  END;
  IF v_code IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'SITE/995 §3: anon could update the table'; END IF;
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM updated_by FROM public.site_settings;
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; v_code := 'denied';
  END;
  IF v_code IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'SITE/995 §3: anon could read updated_by'; END IF;

  -- ══ §4 · audit ══
  SET LOCAL ROLE anon;
  PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'footer_credit', 'By **Someone**');
  RESET ROLE;
  SELECT count(*) INTO v_n FROM public.admin_audit_logs
   WHERE action = 'site.setting' AND target_id = 'footer_credit' AND actor_user_id = v_super;
  IF v_n <> 1 THEN RAISE EXCEPTION 'SITE/995 §4: % audit rows after one change and one no-op, expected 1', v_n; END IF;

  -- ══ §5 · reset ══
  SET LOCAL ROLE anon;
  PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'footer_credit', '   ');
  SELECT count(*) INTO v_n FROM public.site_settings;
  RESET ROLE;
  IF v_n <> 0 THEN RAISE EXCEPTION 'SITE/995 §5: the reset left % rows', v_n; END IF;
  SELECT count(*) INTO v_n FROM public.admin_audit_logs
   WHERE action = 'site.setting' AND target_id = 'footer_credit' AND actor_user_id = v_super;
  IF v_n <> 2 THEN RAISE EXCEPTION 'SITE/995 §5: % audit rows after the reset, expected 2', v_n; END IF;

  -- ══ §6 · the logo package ══
  SET LOCAL ROLE anon;
  PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'logo_package', 'eurofmx');
  SELECT value INTO v_text FROM public.site_settings WHERE setting_key = 'logo_package';
  RESET ROLE;
  IF v_text IS DISTINCT FROM 'eurofmx' THEN RAISE EXCEPTION 'SITE/995 §6: the package read %', v_text; END IF;
  v_code := NULL;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM public.admin_set_site_setting(v_super, 'site-s@example.invalid', 'logo_package', '../x');
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; v_code := SQLERRM;
  END;
  IF v_code IS DISTINCT FROM 'invalid logo package ../x' THEN
    RAISE EXCEPTION 'SITE/995 §6: a bad package key got %', COALESCE(v_code, 'success');
  END IF;
  v_code := NULL;
  BEGIN
    UPDATE public.site_settings SET value = '../x' WHERE setting_key = 'logo_package';
  EXCEPTION WHEN check_violation THEN v_code := 'refused';
  END;
  IF v_code IS DISTINCT FROM 'refused' THEN RAISE EXCEPTION 'SITE/995 §6: the table took a bad package key'; END IF;

  RAISE NOTICE 'SITE/995: site settings hold';
END $site$;
