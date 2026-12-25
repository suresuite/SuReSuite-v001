/**
 * The logo packages a super admin can choose from at /admin/settings (PLAN.md §4 D324).
 *
 * To add one: put its files in `public/brand/<key>/` and add an entry here. No migration.
 * The chosen package is the PROJECT's identity: the sidebar, the browser icon and the logo
 * that leads the public pages' header. SuReSuite's own logo and the funding logos do not
 * follow it.
 */
export type LogoPackage = {
  key: string;
  label: string;
  /** Open sidebar and wide headers. */
  logo: string;
  /** Collapsed sidebar and phone headers. */
  compact: string;
  /** Browser tab: 48px .ico and 192px .png. */
  faviconIco: string;
  faviconPng: string;
  /** Phone home screen: 180px, opaque. */
  appleTouch: string;
  /** SuReSuite's own logo: the public headers already carry it, so nothing leads it. */
  isProduct?: boolean;
};

export const LOGO_PACKAGES: LogoPackage[] = [
  {
    key: 'accurate', label: 'ACCURATE',
    logo: '/logo.png', compact: '/logo1.png',
    // The same three files index.html names, so the default never swaps.
    faviconIco: '/favicon.ico', faviconPng: '/favicon.png', appleTouch: '/apple-touch-icon.png',
  },
  {
    key: 'suresuite', label: 'SuReSuite',
    logo: '/logo-mark.png', compact: '/logo-icon.png',
    faviconIco: '/brand/suresuite/favicon.ico', faviconPng: '/brand/suresuite/favicon.png',
    appleTouch: '/brand/suresuite/apple-touch-icon.png',
    isProduct: true,
  },
  {
    key: 'eurofmx', label: 'euroFMX',
    logo: '/brand/eurofmx/logo.png', compact: '/brand/eurofmx/logo-compact.png',
    faviconIco: '/brand/eurofmx/favicon.ico', faviconPng: '/brand/eurofmx/favicon.png',
    appleTouch: '/brand/eurofmx/apple-touch-icon.png',
  },
];

/** The package for a stored key; one this build does not have reads as the first. */
export function logoPackage(key: string | undefined): LogoPackage {
  return LOGO_PACKAGES.find((p) => p.key === key) ?? LOGO_PACKAGES[0];
}

/** Point the document's icon links at a package. */
export function applyIcons(pkg: LogoPackage, doc: Document = document) {
  const set = (selector: string, href: string) => {
    const link = doc.querySelector<HTMLLinkElement>(selector);
    if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
  };
  set('link[rel="icon"][sizes="48x48"]', pkg.faviconIco);
  set('link[rel="icon"][sizes="192x192"]', pkg.faviconPng);
  set('link[rel="apple-touch-icon"]', pkg.appleTouch);
}
