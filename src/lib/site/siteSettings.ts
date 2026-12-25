/**
 * What the app shell says and wears — footer text, logo — editable by a super admin at /admin/settings
 * (`20261225000001`, `20261226000001`; PLAN.md §4 D323, D324). A setting with no stored row is the default
 * below, which is the only place today's values are written.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';

// The generated Supabase types predate this table and function.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export const SITE_SETTING_DEFAULTS = {
  footer_credit:
    'Developed by **Phu Nguyen** (supervised by **Prof. Dmitry Ivanov**) in the ACCURATE project, funded by the European Union',
  /** A key of `LOGO_PACKAGES` (`logoPackages.ts`). */
  logo_package: 'accurate',
} as const;
export type SiteSettingKey = keyof typeof SITE_SETTING_DEFAULTS;
export type SiteSettings = Record<SiteSettingKey, string>;

/** The table's CHECK holds the same limit. */
export const SITE_SETTING_MAX = 300;

/** `**bold**` is the only markup; an unpaired `**` prints as typed. */
export function parseBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*.+?\*\*)/)
    .filter(Boolean)
    .map((part) =>
      /^\*\*.+\*\*$/.test(part) ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false },
    );
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await db.from('site_settings').select('setting_key, value');
  if (error) throw error;
  const out: SiteSettings = { ...SITE_SETTING_DEFAULTS };
  for (const row of (data ?? []) as { setting_key: string; value: string }[]) {
    if (row.setting_key in out) out[row.setting_key as SiteSettingKey] = row.value;
  }
  return out;
}

// One copy for the whole app: every page mounts its own footer, and a read per
// page would blank the bar on each navigation.
let current: SiteSettings | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
const publish = (next: SiteSettings) => {
  current = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The settings in force; null only until the first read answers. A failed read
 *  gives the defaults, so the credit is never missing. */
export function useSiteSettings(): SiteSettings | null {
  const settings = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (current || pending) return;
    pending = fetchSiteSettings()
      .catch((e) => {
        console.warn('[site settings] could not be read; using the built-in text:', e);
        return { ...SITE_SETTING_DEFAULTS };
      })
      .then((s) => {
        // A save made while this read was in flight is newer than its answer.
        if (!current) publish(s);
      });
  }, []);
  return settings;
}

/** For the editor: unlike the footer, it must show a failed read as a failure. */
export async function refreshSiteSettings(): Promise<SiteSettings> {
  const s = await fetchSiteSettings();
  publish(s);
  return s;
}

/** Store a text, or remove it (`null`) so the built-in one applies. */
export async function adminSetSiteSetting(
  actor: { id: string; email: string },
  key: SiteSettingKey,
  value: string | null,
): Promise<void> {
  const { error } = await db.rpc('admin_set_site_setting', {
    p_actor_id: actor.id,
    p_actor_email: actor.email,
    p_setting_key: key,
    p_value: value,
  });
  if (error) throw error;
  publish({
    ...(current ?? SITE_SETTING_DEFAULTS),
    [key]: value?.trim() || SITE_SETTING_DEFAULTS[key],
  });
}
