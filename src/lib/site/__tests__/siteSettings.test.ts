import { beforeEach, describe, expect, it, vi } from 'vitest';

const select = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select }) } }));

import { fetchSiteSettings, parseBold, SITE_SETTING_DEFAULTS, SITE_SETTING_MAX } from '../siteSettings';

describe('site settings (§4 D323)', () => {
  beforeEach(() => select.mockReset());

  it('reads bold runs, and prints an unpaired marker as typed', () => {
    expect(parseBold('By **A B** (with **C**)')).toEqual([
      { text: 'By ', bold: false }, { text: 'A B', bold: true },
      { text: ' (with ', bold: false }, { text: 'C', bold: true }, { text: ')', bold: false },
    ]);
    expect(parseBold('2 ** 3')).toEqual([{ text: '2 ** 3', bold: false }]);
  });

  it('a setting with no row is the built-in text; a row replaces it; unknown keys are ignored', async () => {
    select.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchSiteSettings()).toEqual(SITE_SETTING_DEFAULTS);
    select.mockResolvedValueOnce({
      data: [{ setting_key: 'footer_credit', value: 'New' }, { setting_key: 'other', value: 'x' }], error: null,
    });
    expect(await fetchSiteSettings()).toEqual({ ...SITE_SETTING_DEFAULTS, footer_credit: 'New' });
  });

  it('the built-in text fits the limit an edited one is held to', () => {
    expect(SITE_SETTING_DEFAULTS.footer_credit.length).toBeLessThanOrEqual(SITE_SETTING_MAX);
  });
});
