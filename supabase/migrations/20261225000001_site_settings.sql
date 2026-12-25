-- Formal text a super admin edits from /admin/settings, instead of from a deploy (PLAN.md §4 D323).
--
-- The first setting is `footer_credit`, the sentence in the bar at the bottom of every page.
--
-- NOTHING IS SEEDED. A setting with no row is the default compiled into the client
-- (`src/lib/site/siteSettings.ts`), so today's wording is authored once and a reset is a DELETE.
-- `site_settings` answers what the shell should SAY; nothing a simulation reads belongs here.

CREATE TABLE IF NOT EXISTS public.site_settings (
  setting_key text PRIMARY KEY
    CONSTRAINT site_settings_known_key CHECK (setting_key IN ('footer_credit')),
  value       text NOT NULL
    CONSTRAINT site_settings_value_length CHECK (btrim(value) <> '' AND char_length(value) <= 300),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid REFERENCES public.approved_users(id) ON DELETE SET NULL
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
-- Readable signed in or not: the values are printed on pages a visitor can open.
DROP POLICY IF EXISTS site_settings_read ON public.site_settings;
CREATE POLICY site_settings_read ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);
-- Only the two columns a page prints; who changed it is the audit log's to show.
REVOKE ALL ON public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT (setting_key, value) ON public.site_settings TO anon, authenticated;
-- No write policy: the only writer is `admin_set_site_setting` below.

-- Set one setting, or (p_value NULL or blank) remove it so the built-in default applies again.
CREATE OR REPLACE FUNCTION public.admin_set_site_setting(
  p_actor_id uuid, p_actor_email text, p_setting_key text, p_value text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_before text;
  v_after  text := NULLIF(btrim(p_value), '');
BEGIN
  PERFORM public._assert_super_admin(p_actor_id, p_actor_email);
  IF p_setting_key IS NULL OR p_setting_key NOT IN ('footer_credit') THEN
    RAISE EXCEPTION 'unknown setting %', p_setting_key USING ERRCODE = '22023';
  END IF;
  IF char_length(v_after) > 300 THEN
    RAISE EXCEPTION 'the text is longer than 300 characters' USING ERRCODE = '22023';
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
REVOKE ALL ON FUNCTION public.admin_set_site_setting(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_site_setting(uuid, text, text, text) TO anon, authenticated;

SELECT pg_notify('pgrst', 'reload schema');
