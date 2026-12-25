-- A second site setting: `logo_package`, which logo and browser icon the app wears (PLAN.md §4 D324).
--
-- The value is the KEY of a package. The packages are files shipped with the client, so the list
-- of them is the client's (`src/lib/site/logoPackages.ts`) and this checks the key's SHAPE only:
-- a CHECK naming them would need a migration per logo. The client reads a key it does not know
-- as the default. No row, as with every setting, means the default.

ALTER TABLE public.site_settings DROP CONSTRAINT IF EXISTS site_settings_known_key;
ALTER TABLE public.site_settings ADD CONSTRAINT site_settings_known_key
  CHECK (setting_key IN ('footer_credit', 'logo_package'));
ALTER TABLE public.site_settings DROP CONSTRAINT IF EXISTS site_settings_logo_package_shape;
ALTER TABLE public.site_settings ADD CONSTRAINT site_settings_logo_package_shape
  CHECK (setting_key <> 'logo_package' OR value ~ '^[a-z][a-z0-9-]*$');

-- `20261225000001`'s body with the second key and its shape; same signature, so its grants stand.
CREATE OR REPLACE FUNCTION public.admin_set_site_setting(
  p_actor_id uuid, p_actor_email text, p_setting_key text, p_value text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_before text;
  v_after  text := NULLIF(btrim(p_value), '');
BEGIN
  PERFORM public._assert_super_admin(p_actor_id, p_actor_email);
  IF p_setting_key IS NULL OR p_setting_key NOT IN ('footer_credit', 'logo_package') THEN
    RAISE EXCEPTION 'unknown setting %', p_setting_key USING ERRCODE = '22023';
  END IF;
  IF char_length(v_after) > 300 THEN
    RAISE EXCEPTION 'the text is longer than 300 characters' USING ERRCODE = '22023';
  END IF;
  IF p_setting_key = 'logo_package' AND v_after !~ '^[a-z][a-z0-9-]*$' THEN
    RAISE EXCEPTION 'invalid logo package %', v_after USING ERRCODE = '22023';
  END IF;
  SELECT value INTO v_before FROM public.site_settings WHERE setting_key = p_setting_key FOR UPDATE;
  IF v_before IS NOT DISTINCT FROM v_after THEN RETURN; END IF;
  IF v_after IS NULL THEN
    DELETE FROM public.site_settings WHERE setting_key = p_setting_key;
  ELSE
    INSERT INTO public.site_settings (setting_key, value, updated_at, updated_by)
    VALUES (p_setting_key, v_after, now(), p_actor_id)
    ON CONFLICT (setting_key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by;
  END IF;
  -- A NULL side means the built-in default.
  PERFORM public.log_admin_action('site.setting', 'site_settings', p_setting_key,
    jsonb_build_object('value', v_before), jsonb_build_object('value', v_after));
END; $$;

SELECT pg_notify('pgrst', 'reload schema');
