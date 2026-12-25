// Site Settings (/admin/settings) — the formal text the app prints about itself.
// Each write goes through `admin_set_site_setting`, which asserts an active super
// admin and writes an admin_audit_logs row with the text before and after.
import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminSection } from '@/components/admin/adminUi';
import { FOOTER_BAR_CLASS, FooterCredit } from '@/components/FooterCredit';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  adminSetSiteSetting, refreshSiteSettings, SITE_SETTING_DEFAULTS, SITE_SETTING_MAX,
} from '@/lib/site/siteSettings';

interface Props { isCollapsed: boolean; setIsCollapsed: (v: boolean) => void; }

// Supabase errors are plain objects with a message, not Error instances.
const messageOf = (e: unknown) =>
  (e as { message?: string } | null)?.message || 'Something went wrong. Try again.';

export default function AdminSettings({ isCollapsed, setIsCollapsed }: Props) {
  const { user: actor } = useAuth();
  const [saved, setSaved] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { footer_credit } = await refreshSiteSettings();
      setSaved(footer_credit);
      setText(footer_credit);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const builtIn = SITE_SETTING_DEFAULTS.footer_credit;
  const trimmed = text.trim();

  const save = async () => {
    if (!actor?.id) return;
    setSaving(true);
    try {
      // Saving the built-in wording stores nothing, so the row never repeats it.
      await adminSetSiteSetting(
        { id: actor.id, email: actor.email }, 'footer_credit', trimmed === builtIn ? null : trimmed,
      );
      setSaved(trimmed);
      setText(trimmed);
      toast.success('Footer updated');
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setSaving(false);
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
              <Button className="min-h-11 md:min-h-9" onClick={save} disabled={saving || !trimmed || trimmed === saved}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
              <Button
                variant="outline" className="min-h-11 md:min-h-9"
                onClick={() => setText(builtIn)} disabled={saving || text === builtIn}
              >
                Use original text
              </Button>
            </div>
          </div>
        </AdminSection>
      )}
    </AdminLayout>
  );
}
