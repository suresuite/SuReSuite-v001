// What the map needs to draw the deep-tier firms, and when to draw them the light way.
//
// The map used to plot only the project's node list: the plant, the direct suppliers and the customers. The deep-tier
// firms (Tier 2 and Tier 3) live in `network_nodes`, which carries `lat`, `long` and `country` for each, and the Firm
// page already downloads them. This module turns those rows into map points, says how each tier looks, and says when a
// map has too many points to draw as one HTML marker each.
//
// Pure functions over rows (no map, no DOM), so the rules are tested without a browser.

export type FirmTier = 'Plant' | 'Tier 1' | 'Tier 2' | 'Tier 3';

/** The Firm graph's own tier colours (the page's TIER_COLORS), so a firm is the same colour on the graph and on the map. */
export const FIRM_TIER_COLORS: Record<FirmTier, string> = {
  Plant: '#8b5cf6',
  'Tier 1': '#22c55e',
  'Tier 2': '#facc15',
  'Tier 3': '#3b82f6',
};

/** The lite layer's own colours: the cluster discs, their outline and count, and the white edge round each point. */
export const LITE_COLORS = {
  cluster: '#3f3f46',
  clusterOutline: 'rgba(255,255,255,0.9)',
  pointOutline: '#ffffff',
  clusterCount: '#ffffff',
} as const;

/** Deeper tiers are drawn smaller, so the direct suppliers stand out and the long tail does not drown the map. */
export const FIRM_TIER_SIZE: Record<FirmTier, number> = {
  Plant: 28,
  'Tier 1': 18,
  'Tier 2': 14,
  'Tier 3': 11,
};

export const FIRM_TIERS: readonly FirmTier[] = ['Tier 1', 'Tier 2', 'Tier 3'];

/**
 * From this many located points the map is drawn as a lite map (a GPU layer with clustering that splits as you zoom),
 * not as one HTML marker per point. 500 is also where the HTML map starts merging markers (`MAX_MARKERS`).
 *
 * A JUDGMENT, NOT A MEASUREMENT: it was chosen with the author and has not been measured on a large project in a browser.
 * A person can switch a map to lite, or back, with the button on the map.
 */
export const LITE_MAP_THRESHOLD = 500;

export function isLiteMap(pointCount: number, override: boolean | null = null): boolean {
  if (override !== null) return override;
  return pointCount > LITE_MAP_THRESHOLD;
}

/** The columns of a `get_network_nodes` row this module reads. */
export interface FirmRow {
  uid: string;
  name?: string | null;
  depth: number | null;
  country?: string | null;
  industry?: string | null;
  lat: number | string | null;
  long: number | string | null;
  is_seed?: boolean | null;
}

export interface FirmPoint {
  id: string;
  name: string;
  tier: FirmTier;
  lon: number;
  lat: number;
  country: string;
  industry: string;
}

/** Same rule as the Firm page's `getTierFromDepth`: the seed (or depth 0) is the plant; depth 1 and 2 are the tiers; the rest is Tier 3. */
export function firmTierOf(depth: number | null, isSeed = false): FirmTier {
  if (isSeed || depth === null || depth === 0) return 'Plant';
  if (depth === 1) return 'Tier 1';
  if (depth === 2) return 'Tier 2';
  return 'Tier 3';
}

const num = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A valid coordinate: finite, in range, and not the (0, 0) a missing value is often stored as. */
export function isLocated(lat: number | null, lon: number | null): lat is number {
  if (lat === null || lon === null) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  return !(lat === 0 && lon === 0);
}

export interface FirmMapData {
  /** The firms that can be drawn (the plant is not here: it is drawn from the project's own coordinates). */
  points: FirmPoint[];
  /** The plant row, if the graph has one and it is located (a fallback when the project has no plant coordinates). */
  plant: FirmPoint | null;
  /** Firms with no usable coordinates, by tier: what the map cannot show. */
  missing: Record<'Tier 1' | 'Tier 2' | 'Tier 3', string[]>;
  /** Every firm of each tier, located or not: the denominators of "38 of 41 located". */
  totals: Record<'Tier 1' | 'Tier 2' | 'Tier 3', number>;
}

export function firmMapData(rows: readonly FirmRow[]): FirmMapData {
  const points: FirmPoint[] = [];
  let plant: FirmPoint | null = null;
  const missing = { 'Tier 1': [] as string[], 'Tier 2': [] as string[], 'Tier 3': [] as string[] };
  const totals = { 'Tier 1': 0, 'Tier 2': 0, 'Tier 3': 0 };

  for (const r of rows) {
    const tier = firmTierOf(r.depth, r.is_seed === true);
    const lat = num(r.lat);
    const lon = num(r.long);
    const name = (r.name ?? '').trim() || r.uid;
    if (tier !== 'Plant') totals[tier]++;
    if (!isLocated(lat, lon)) {
      if (tier !== 'Plant') missing[tier].push(name);
      continue;
    }
    const p: FirmPoint = { id: r.uid, name, tier, lon: lon as number, lat, country: (r.country ?? '').trim(), industry: (r.industry ?? '').trim() };
    if (tier === 'Plant') plant = plant ?? p;
    else points.push(p);
  }
  return { points, plant, missing, totals };
}

/** The same rows as GeoJSON, for the lite layer. `color` and `size` are in the properties so the layer styles by them. */
export function firmGeoJson(points: readonly FirmPoint[], riskOf: (country: string) => string, riskColor: (risk: string) => string) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((p) => {
      const risk = riskOf(p.country);
      return {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
        properties: {
          id: p.id,
          name: p.name,
          tier: p.tier,
          country: p.country,
          industry: p.industry,
          risk,
          riskColor: riskColor(risk),
          color: FIRM_TIER_COLORS[p.tier],
          size: FIRM_TIER_SIZE[p.tier],
        },
      };
    }),
  };
}

/** "38 of 41 firms located", with the tiers that lack locations, for the line under the legend. */
export function locatedSummary(data: FirmMapData): { located: number; total: number; text: string } {
  const total = data.totals['Tier 1'] + data.totals['Tier 2'] + data.totals['Tier 3'];
  const located = data.points.length;
  const lacking = FIRM_TIERS.filter((t) => data.missing[t].length > 0)
    .map((t) => `${data.missing[t].length} in ${t}`)
    .join(', ');
  const text = located === total ? `All ${total.toLocaleString('en-US')} firms are located` : `${located.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} firms located (not located: ${lacking})`;
  return { located, total, text };
}
