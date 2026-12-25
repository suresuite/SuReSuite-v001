// The project's logo, as chosen at /admin/settings (PLAN.md §4 D324). Until the
// setting is read the space is held and nothing is drawn, so the wrong logo never flashes.
import { useEffect } from 'react';
import { cn } from '@/lib/utils';
import { applyIcons, logoPackage } from '@/lib/site/logoPackages';
import { useSiteSettings } from '@/lib/site/siteSettings';

export function ProjectLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  const settings = useSiteSettings();
  const pkg = logoPackage(settings?.logo_package);
  return (
    <img
      src={compact ? pkg.compact : pkg.logo}
      alt={pkg.label}
      className={cn('object-contain', className, !settings && 'invisible')}
    />
  );
}

/** The project logo that leads SuReSuite's in the Landing and About headers. */
export function LeadingProjectLogo() {
  const settings = useSiteSettings();
  if (logoPackage(settings?.logo_package).isProduct) return null;
  return (
    <>
      <ProjectLogo compact className="h-[22px] w-auto md:hidden" />
      <ProjectLogo className="hidden h-8 w-auto md:block" />
      <span aria-hidden className="h-5 w-px bg-border md:h-9" />
    </>
  );
}

/** Mounted once in App: keeps the browser's icon on the chosen package. */
export function SiteIcons() {
  const settings = useSiteSettings();
  useEffect(() => {
    if (settings) applyIcons(logoPackage(settings.logo_package));
  }, [settings]);
  return null;
}
