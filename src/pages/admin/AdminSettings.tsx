// Site Settings (/admin/settings) — the logo the app wears and the formal text it
// prints about itself. Each write goes through `admin_set_site_setting`, which asserts
// an active super admin and writes an admin_audit_logs row with the value before and after.
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminSection } from '@/components/admin/adminUi';
import { FOOTER_BAR_CLASS, FooterCredit } from '@/components/FooterCredit';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { LOGO_PACKAGES, logoPackage, type LogoPackage } from '@/lib/site/logoPackages';
import {
  adminSetSiteSetting, refreshSiteSettings, SITE_SETTING_DEFAULTS, SITE_SETTING_MAX,
  type SiteSettingKey, type SiteSettings,
} from '@/lib/site/siteSettings';

interface Props { isCollapsed: boolean; setIsCollapsed: (v: boolean) => void; }

// Supabase errors are plain objects with a message, not Error instances.
const messageOf = (e: unknown) =>
  (e as { message?: string } | null)?.message || 'Something went wrong. Try again.';

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="grid h-9 place-items-center">{children}</div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

function PackageCard({ pkg, checked, onSelect }: { pkg: LogoPackage; checked: boolean; onSelect: () => void }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-4 rounded-sm border bg-white p-4 focus-within:ring-2 focus-within:ring-ring',
        checked ? 'border-foreground ring-1 ring-foreground' : 'border-[--hair-border] hover:border-foreground/40',
      )}
    >
      <span className="flex items-center gap-2 text-[13px] font-medium">
        <input type="radio" name="logo-package" value={pkg.key} checked={checked} onChange={onSelect} className="accent-foreground" />
        {pkg.label}
      </span>
      <span className="grid h-14 place-items-center">
        <img src={pkg.logo} alt="" className="max-h-10 w-auto max-w-full object-contain" />
      </span>
      <div className="flex items-start justify-around border-t border-[--hair-divider] pt-3">
        <Sample label="Small logo"><img src={pkg.compact} alt="" className="h-6 w-6 object-contain" /></Sample>
        <Sample label="Favicon"><img src={pkg.faviconPng} alt="" className="h-4 w-4" /></Sample>
        <Sample label="Phone icon">
          <img src={pkg.appleTouch} alt="" className="h-9 w-9 rounded-md border border-[--hair-border]" />
        </Sample>
      </div>
    </label>
  );
}

export default function AdminSettings({ isCollapsed, setIsCollapsed }: Props) {
  const { user: actor } = useAuth();
  const [saved, setSaved] = useState<SiteSettings>({ ...SITE_SETTING_DEFAULTS });
  const [text, setText] = useState('');
  const [logo, setLogo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<SiteSettingKey | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const s = await refreshSiteSettings();
      setSaved(s);
      setText(s.footer_credit);
      setLogo(logoPackage(s.logo_package).key);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const builtIn = SITE_SETTING_DEFAULTS.footer_credit;
  const trimmed = text.trim();

  const save = async (key: SiteSettingKey, value: string, done: string) => {
    if (!actor?.id) return;
    setSaving(key);
    try {
      // Saving the built-in value stores nothing, so a row never repeats it.
      await adminSetSiteSetting(
        { id: actor.id, email: actor.email }, key, value === SITE_SETTING_DEFAULTS[key] ? null : value,
      );
      setSaved((s) => ({ ...s, [key]: value }));
      toast.success(done);
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setSaving(null);
    }
  };

  return (
    <AdminLayout
      isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} title="Site Settings"
      onRefresh={load} refreshLoading={loading}
    >
      {loading ? (
        <div className="grid h-40 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : error ? (
        <div className="rounded-sm border border-[#bf2330]/40 bg-[#bf2330]/10 p-4 text-sm text-[#bf2330]">{error}</div>
      ) : (
        <div className="space-y-5">
          <AdminSection title="Logo">
            <div className="space-y-4">
              <p className="text-[12px] text-muted-foreground">
                Sets the sidebar logo, the browser tab icon, and the first logo on the Landing and About pages.
              </p>
              <div role="radiogroup" aria-label="Logo package" className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {LOGO_PACKAGES.map((p) => (
                  <PackageCard key={p.key} pkg={p} checked={p.key === logo} onSelect={() => setLogo(p.key)} />
                ))}
              </div>
              <Button
                className="min-h-11 md:min-h-9" disabled={saving !== null || logo === saved.logo_package}
                onClick={() => save('logo_package', logo, `Logo set to ${logoPackage(logo).label}`)}
              >
                {saving === 'logo_package' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save logo
              </Button>
            </div>
          </AdminSection>

          <AdminSection title="Footer">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="footer-credit">Footer text</Label>
                <Textarea
                  id="footer-credit" rows={3} maxLength={SITE_SETTING_MAX} value={text}
                  aria-describedby="footer-credit-help"
                  onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))}
                />
                <div id="footer-credit-help" className="flex justify-between gap-4 text-[12px] text-muted-foreground">
                  <span>
                    Shown at the bottom of every page on desktop, not on phones. Put{' '}
                    <span className="font-mono">**two asterisks**</span> around words to make them bold.
                  </span>
                  <span className="whitespace-nowrap tabular-nums">{text.length}/{SITE_SETTING_MAX}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-medium">Preview</div>
                <div className={FOOTER_BAR_CLASS} style={{ textShadow: '0 1px 2px rgba(0,0,0,0.55)' }}>
                  {trimmed ? <FooterCredit text={trimmed} /> : '\u00a0'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="min-h-11 md:min-h-9"
                  disabled={saving !== null || !trimmed || trimmed === saved.footer_credit}
                  onClick={() => save('footer_credit', trimmed, 'Footer updated')}
                >
                  {saving === 'footer_credit' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save footer
                </Button>
                <Button
                  variant="outline" className="min-h-11 md:min-h-9"
                  onClick={() => setText(builtIn)} disabled={saving !== null || text === builtIn}
                >
                  Use original text
                </Button>
              </div>
            </div>
          </AdminSection>
        </div>
      )}
    </AdminLayout>
  );
}
