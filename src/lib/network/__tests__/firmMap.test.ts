import { describe, expect, it } from 'vitest';
import {
  FIRM_TIER_COLORS,
  FIRM_TIER_SIZE,
  LITE_MAP_THRESHOLD,
  firmGeoJson,
  firmMapData,
  firmTierOf,
  isLiteMap,
  isLocated,
  locatedSummary,
  type FirmRow,
} from '../firmMap';

const rows: FirmRow[] = [
  { uid: 'p', name: 'The Plant', depth: 0, lat: 48.7, long: 9.1, country: 'Germany' },
  { uid: 'a', name: 'Alpha', depth: 1, lat: '35.01', long: '135.77', country: 'Japan' },
  { uid: 'b', name: 'Beta', depth: 2, lat: 25, long: 121.3, country: 'Taiwan' },
  { uid: 'c', name: 'Gamma', depth: 3, lat: -23.6, long: -70.4, country: 'Chile' },
  { uid: 'd', name: 'Delta', depth: 2, lat: null, long: null, country: 'India' },
  { uid: 'e', name: 'Echo', depth: 3, lat: 0, long: 0, country: 'Nowhere' },
  { uid: 'f', name: '', depth: 4, lat: 51, long: 10, country: 'Germany' },
];

describe('the Firm graph tiers, on the map', () => {
  it('reads the tier the way the Firm page does', () => {
    expect(firmTierOf(0)).toBe('Plant');
    expect(firmTierOf(null)).toBe('Plant');
    expect(firmTierOf(1, true)).toBe('Plant');
    expect(firmTierOf(1)).toBe('Tier 1');
    expect(firmTierOf(2)).toBe('Tier 2');
    expect(firmTierOf(3)).toBe('Tier 3');
    expect(firmTierOf(5)).toBe('Tier 3');
  });

  it('is the graph palette, and the deeper the tier the smaller the pin', () => {
    expect(FIRM_TIER_COLORS['Tier 1']).toBe('#22c55e');
    expect(FIRM_TIER_COLORS['Tier 2']).toBe('#facc15');
    expect(FIRM_TIER_COLORS['Tier 3']).toBe('#3b82f6');
    expect(FIRM_TIER_COLORS.Plant).toBe('#8b5cf6');
    expect(FIRM_TIER_SIZE['Tier 1']).toBeGreaterThan(FIRM_TIER_SIZE['Tier 2']);
    expect(FIRM_TIER_SIZE['Tier 2']).toBeGreaterThan(FIRM_TIER_SIZE['Tier 3']);
  });
});

describe('which firms can be drawn', () => {
  const data = firmMapData(rows);

  it('keeps located firms, with numeric coordinates, and the plant apart', () => {
    expect(data.points.map((p) => p.id)).toEqual(['a', 'b', 'c', 'f']);
    expect(data.points[0]).toMatchObject({ lon: 135.77, lat: 35.01, tier: 'Tier 1', country: 'Japan' });
    expect(data.plant?.id).toBe('p');
  });

  it('says which firms it cannot place, and counts every firm for the denominator', () => {
    expect(data.missing['Tier 2']).toEqual(['Delta']);
    expect(data.missing['Tier 3']).toEqual(['Echo']); // (0, 0) is a missing value, not a place
    expect(data.totals).toEqual({ 'Tier 1': 1, 'Tier 2': 2, 'Tier 3': 3 });
  });

  it('names a firm by its uid when it has no name', () => {
    expect(data.points.find((p) => p.id === 'f')?.name).toBe('f');
  });

  it('refuses out-of-range coordinates', () => {
    expect(isLocated(91, 0)).toBe(false);
    expect(isLocated(0, 181)).toBe(false);
    expect(isLocated(48, 9)).toBe(true);
    expect(isLocated(null, 9)).toBe(false);
  });

  it('writes the located line the way a person would say it', () => {
    expect(locatedSummary(data).text).toBe('4 of 6 firms located (not located: 1 in Tier 2, 1 in Tier 3)');
    expect(locatedSummary(firmMapData(rows.slice(0, 2))).text).toBe('All 1 firms are located');
  });
});

describe('the lite map', () => {
  it('starts above 500 points, and a person can force either way', () => {
    expect(LITE_MAP_THRESHOLD).toBe(500);
    expect(isLiteMap(500)).toBe(false);
    expect(isLiteMap(501)).toBe(true);
    expect(isLiteMap(50, true)).toBe(true);
    expect(isLiteMap(5000, false)).toBe(false);
  });

  it('hands the layer what it styles by', () => {
    const geo = firmGeoJson(firmMapData(rows).points, (c) => (c === 'Japan' ? 'Low' : 'Unknown'), (r) => (r === 'Low' ? '#16a34a' : '#9ca3af'));
    expect(geo.features).toHaveLength(4);
    expect(geo.features[0].geometry.coordinates).toEqual([135.77, 35.01]);
    expect(geo.features[0].properties).toMatchObject({ tier: 'Tier 1', color: '#22c55e', size: 18, risk: 'Low', riskColor: '#16a34a' });
    expect(geo.features[1].properties.risk).toBe('Unknown');
  });
});
