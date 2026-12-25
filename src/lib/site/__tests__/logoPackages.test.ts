import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { applyIcons, LOGO_PACKAGES, logoPackage } from '../logoPackages';
import { SITE_SETTING_DEFAULTS } from '../siteSettings';

describe('logo packages (§4 D324)', () => {
  it('every file a package names is shipped, and every key fits the database CHECK', () => {
    for (const p of LOGO_PACKAGES) {
      expect(p.key).toMatch(/^[a-z][a-z0-9-]*$/);
      for (const f of [p.logo, p.compact, p.faviconIco, p.faviconPng, p.appleTouch]) {
        expect(existsSync(`public${f}`), `${p.key}: public${f}`).toBe(true);
      }
    }
  });

  it('the default setting is the first package, and an unknown key reads as it', () => {
    expect(LOGO_PACKAGES[0].key).toBe(SITE_SETTING_DEFAULTS.logo_package);
    expect(logoPackage('gone').key).toBe(SITE_SETTING_DEFAULTS.logo_package);
  });

  it("finds index.html's three icon links, which start on the default package", () => {
    // No DOM in this suite: the links are read from the file, and matched on the attributes
    // each selector names.
    const links = [...readFileSync('index.html', 'utf8').matchAll(/<link ([^>]*)>/g)].map((m) => {
      const attrs = Object.fromEntries([...m[1].matchAll(/([a-z]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]));
      return {
        attrs,
        getAttribute: (k: string) => attrs[k] ?? null,
        setAttribute: (k: string, v: string) => { attrs[k] = v; },
      };
    });
    const doc = {
      querySelector: (sel: string) => {
        const want = [...sel.matchAll(/\[([a-z]+)="([^"]*)"\]/g)];
        return links.find((l) => want.every(([, k, v]) => l.attrs[k] === v)) ?? null;
      },
    } as unknown as Document;
    const hrefs = () => links.map((l) => l.attrs.href);
    const files = (key: string) => {
      const p = logoPackage(key);
      return [p.faviconIco, p.faviconPng, p.appleTouch];
    };
    expect(hrefs()).toEqual(files('accurate'));
    applyIcons(logoPackage('eurofmx'), doc);
    expect(hrefs()).toEqual(files('eurofmx'));
  });
});
