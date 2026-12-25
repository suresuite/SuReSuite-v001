// @ts-nocheck — schema mismatch: this file targets a supply-chain schema not yet migrated into this project. Remove once tables/RPCs are created.
import { clusterPoints, BASE_RADIUS } from '@/lib/network/mapClusters';
import {
  FIRM_TIERS,
  FIRM_TIER_COLORS,
  FIRM_TIER_SIZE,
  LITE_COLORS,
  LITE_MAP_THRESHOLD,
  firmGeoJson,
  firmMapData,
  isLiteMap,
  locatedSummary,
  type FirmRow,
  type FirmTier,
} from '@/lib/network/firmMap';
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Node } from '@xyflow/react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { MapPin, Zap, Route, Factory, Layers } from 'lucide-react';

// The map hands Mapbox raw HTML in two places (the plant marker and its popup),
// where a React component cannot go. This is lucide's `Factory` as a string —
// paths copied verbatim from lucide-react/icons/factory.js — so the marker, the
// popup and the <Factory /> in the legend are all the same glyph (C7: lucide
// only). Keep it in sync if the icon set is upgraded.
const FACTORY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/></svg>`;

import { Button } from '@/components/ui/button';

interface NodeData extends Record<string, unknown> {
  label: string;
  type: 'location';
  group?: 'A' | 'B' | 'C' | 'D';
  incoming: number;
  outgoing: number;
  incomingFlow: number;
  outgoingFlow: number;
}

interface MapViewProps {
  nodes: Node<NodeData>[];
  selectedNode: Node<NodeData> | null;
  onNodeClick: (node: Node<NodeData>) => void;
  projectId: string | null;
  plantData: { plant_name: string; plant_latitude: number; plant_longitude: number } | null;
  countryRiskMap: Record<string, string>;
  /**
   * The deep-tier firms (the Firm page's `get_network_nodes` rows). When given, the map plots THESE, coloured by tier, with
   * the plant from `plantData`; it does not read the project's node list, whose suppliers are the same Tier 1 firms.
   */
  firms?: FirmRow[] | null;
  /** The firm graph's links (uids), drawn as lines by the Edges button on the firm map. */
  firmEdges?: Array<{ src_uid: string; dst_uid: string }> | null;
}

/** Text from the database, made safe to put in a popup. */
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** A point on the map, from the node list or from the firm graph (`name` and `tier` only on the firm map). */
type MapRef = { node_id: string; location_text?: string | null; name?: string; tier?: string };
type MapLayerMouseEvent = mapboxgl.MapMouseEvent & { features?: mapboxgl.GeoJSONFeature[] };

const LITE_LAYERS = ['lite-count', 'lite-clusters', 'lite-points', 'lite-risk'] as const;
const LITE_SOURCE = 'lite-src';

const GROUP_COLORS = {
  A: 'hsl(142 76% 36%)', // Supplier - Green (using semantic token)
  B: 'hsl(48 96% 53%)', // Material - Yellow  
  C: 'hsl(221 83% 53%)', // Product - Blue
  D: 'hsl(25 95% 53%)', // Customer - Orange
  PLANT: 'hsl(262 83% 58%)', // Plant - Purple
};

const RISK_COLORS: Record<string, string> = {
  'Very High': '#dc2626', // Red
  'High': '#ea580c',      // Orange
  'Medium': '#eab308',    // Yellow
  'Low': '#16a34a',       // Green
  'Very Low': '#059669',  // Emerald
  'Unknown': '#9ca3af',   // Gray
};

export default function MapView({ nodes, selectedNode, onNodeClick, projectId, plantData, countryRiskMap, firms = null, firmEdges = null }: MapViewProps)  {

  console.log('MapView nodes:', nodes);

  const { user } = useAuth();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const [mapboxToken, setMapboxToken] = useState<string>('');
  const [geocoding, setGeocoding] = useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [showEdges, setShowEdges] = useState(false);
  const [showCountries, setShowCountries] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [dbNodes, setDbNodes] = useState<Array<{id:string; node_id:string; node_type:string|null; node_group:string|null; latitude:number|null; longitude:number|null; location_text:string|null;}>>([]);
  const [plant, setPlant] = useState<{latitude:number|null; longitude:number|null; name:string|null} | null>(null);
  // the node list has been read (or there is none to read: the firm map has its own rows)
  const [dataReady, setDataReady] = useState(false);
  // null: lite when there are more located points than LITE_MAP_THRESHOLD; true/false: the person's choice
  const [liteOverride, setLiteOverride] = useState<boolean | null>(null);
  const [liteActive, setLiteActive] = useState(false);
  const [visibleTiers, setVisibleTiers] = useState<Record<FirmTier, boolean>>({ Plant: true, 'Tier 1': true, 'Tier 2': true, 'Tier 3': true });
  const lensNodes = useRef(nodes);
  lensNodes.current = nodes;
  // The page passes a new callback on every render. A redraw that depended on it would rebuild every marker (and close
  // the popup) each time a pin is clicked, so the handlers call it through a ref and the draw does not depend on it.
  const onNodeClickRef = useRef(onNodeClick);
  onNodeClickRef.current = onNodeClick;
  const liteHandlers = useRef<Array<[string, string, (e: MapLayerMouseEvent) => void]>>([]);
  const lastFit = useRef('');
  const firmData = useMemo(() => (firms ? firmMapData(firms) : null), [firms]);

  // Add country labels functionality - only when map is loaded
  const addCountryLabels = useCallback(() => {
    if (!map.current || !mapLoaded) return;
    
    try {
      // Check if source already exists
      if (map.current.getSource('countries')) {
        return;
      }

      // map.current.addSource('countries', {
      //   type: 'vector',
      //   url: 'mapbox://mapbox.country-boundaries-v1'
      // });

      // map.current.addLayer({
      //   id: 'country-labels',
      //   source: 'countries',
      //   'source-layer': 'country_labels',
      //   type: 'symbol',
      //   layout: {
      //     'text-field': ['get', 'name_en'],
      //     'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
      //     'text-size': 12,
      //     'text-transform': 'uppercase',
      //     'text-letter-spacing': 0.1,
      //   },
      //   paint: {
      //     'text-color': '#6b7280',
      //     'text-opacity': 0.6,
      //   },
      //   minzoom: 3,
      //   maxzoom: 8,
      // });
    } catch (error) {
      console.error('Error adding country labels:', error);
    }
  }, [mapLoaded]);

  const toggleCountryLabels = useCallback(() => {
    if (!map.current || !mapLoaded) return;
    
    try {
      const zoom = map.current.getZoom();
      const visibility = zoom >= 3 && zoom <= 8 && showCountries ? 'visible' : 'none';
      
      if (map.current.getLayer('country-labels')) {
        map.current.setLayoutProperty('country-labels', 'visibility', visibility);
      }
    } catch (error) {
      console.error('Error toggling country labels:', error);
    }
  }, [showCountries, mapLoaded]);

  // Fetch Mapbox token
  useEffect(() => {
    console.log('MapView: Fetching Mapbox token...');
    const fetchToken = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('get-mapbox-token');
        console.log('MapView: Token response:', { data, error });
        if (error) throw error;
        if (data?.token) {
          console.log('MapView: Token received successfully');
          setMapboxToken(data.token);
        } else {
          console.error('MapView: No token in response');
          toast.error('Mapbox token not configured. Please add MAPBOX_PUBLIC_TOKEN to edge function secrets.');
        }
      } catch (error) {
        console.error('Failed to fetch Mapbox token:', error);
        toast.error('Failed to load map configuration');
      }
    };
    fetchToken();
  }, []);

  // Initialize map
  useEffect(() => {
    console.log('MapView: Initialize map effect', { hasContainer: !!mapContainer.current, hasToken: !!mapboxToken });
    if (!mapContainer.current || !mapboxToken) return;

    console.log('MapView: Creating map instance...');
    mapboxgl.accessToken = mapboxToken;
    
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/light-v11',
      // A flat world map, not the globe: every pin is in view at once, so a node is easy to locate
      // (on a globe the far side is hidden and the pins near the rim crowd together).
      projection: 'mercator',
      center: [0, 20], // Default center
      zoom: 2,
    });

    // development only: lets a browser test read what the map drew (`__suresuiteMap.queryRenderedFeatures`)
    if (import.meta.env.DEV) (window as unknown as { __suresuiteMap?: mapboxgl.Map }).__suresuiteMap = map.current;

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');
    
    map.current.on('load', () => {
      console.log('MapView: Map loaded successfully');
      setMapLoaded(true);
    });

    map.current.on('zoom', () => {
      if (showCountries && mapLoaded) {
        toggleCountryLabels();
      }
    });

    return () => {
      console.log('MapView: Cleaning up map');
      setMapLoaded(false);
      map.current?.remove();
    };
  }, [mapboxToken]);

  // Handle country labels when showCountries or mapLoaded changes
  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    
    if (showCountries) {
      if (!map.current.getSource('countries')) {
        addCountryLabels();
      } else {
        toggleCountryLabels();
      }
    } else {
      try {
        if (map.current.getLayer('country-labels')) {
          map.current.setLayoutProperty('country-labels', 'visibility', 'none');
        }
      } catch (error) {
        console.error('Error hiding country labels:', error);
      }
    }
  }, [showCountries, mapLoaded, addCountryLabels, toggleCountryLabels]);

  // Create marker element - Enhanced with plant styling
const createMarkerElement = useCallback((node: Node<NodeData>, isSelected: boolean, nodeCount?: number, isPlant?: boolean, riskColor?: string, look?: { color: string; size: number }) => {
    const el = document.createElement('div');
    const color = look?.color ?? (isPlant ? GROUP_COLORS.PLANT : GROUP_COLORS[node.data.group || 'A']);
    const size = isPlant ? 28 : (nodeCount && nodeCount > 1 ? Math.max(24, (look?.size ?? 0) + 8) : (isSelected ? (look?.size ?? 16) + 4 : (look?.size ?? 16)));
    
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.backgroundColor = color;
    el.style.borderRadius = '50%';
    el.style.border = '2px solid #ffffff'; // Reduced slightly to make room for the risk ring
    el.style.cursor = 'pointer';
    
    // 2. Apply the risk color as a thick outer ring
    const defaultShadow = isPlant 
      ? '0 6px 12px rgba(0,0,0,0.3)' 
      : '0 4px 8px rgba(0,0,0,0.25)';
      
    el.style.boxShadow = riskColor 
      ? `0 0 0 4px ${riskColor}, ${defaultShadow}` 
      : defaultShadow;
      
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.fontWeight = 'bold';
    el.style.fontSize = isPlant ? '14px' : '10px';
    el.style.color = '#ffffff';
    el.style.textShadow = '1px 1px 2px rgba(0,0,0,0.7)';
    el.style.transition = 'all 0.2s ease';
    
    // Add content based on type
    if (isPlant) {
      el.innerHTML = `<div style="display: flex; align-items: center; justify-content: center; width: 14px; height: 14px;">${FACTORY_SVG}</div>`;
    } else if (nodeCount && nodeCount > 1) {
      el.textContent = nodeCount.toString();
      el.style.fontSize = '12px';
    }
    
    if (isSelected) {
      el.style.boxShadow = isPlant 
        ? '0 0 0 4px hsl(var(--ring) / 0.6), 0 6px 12px rgba(0,0,0,0.3)' 
        : '0 0 0 4px hsl(var(--ring) / 0.6), 0 4px 8px rgba(0,0,0,0.25)';
      el.style.transform = 'scale(1.1)';
    }
    
    el.addEventListener('click', () => onNodeClickRef.current(node));
    
    return el;
  }, []);

  // Add edges rendering functionality
  const renderEdges = useCallback(() => {
    if (!map.current || !showEdges) return;
    if (firmData) {
      // the firm graph's links, between located firms, coloured by the deeper end's tier
      if (map.current.getSource('edges')) { map.current.removeLayer('edges'); map.current.removeSource('edges'); }
      if (liteActive || !firmEdges) return; // a lite map draws no lines: thousands of them are noise
      const at = new Map<string, { lon: number; lat: number; tier: FirmTier }>();
      firmData.points.forEach((p) => at.set(p.id, { lon: p.lon, lat: p.lat, tier: p.tier }));
      if (firmData.plant) at.set(firmData.plant.id, { lon: firmData.plant.lon, lat: firmData.plant.lat, tier: 'Plant' });
      const features: GeoJSON.Feature[] = [];
      for (const e of firmEdges) {
        const a = at.get(e.src_uid), b = at.get(e.dst_uid);
        if (!a || !b || !visibleTiers[a.tier] || !visibleTiers[b.tier]) continue;
        const deeper = FIRM_TIERS.indexOf(b.tier as FirmTier) > FIRM_TIERS.indexOf(a.tier as FirmTier) ? b : a;
        features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[a.lon, a.lat], [b.lon, b.lat]] }, properties: { color: FIRM_TIER_COLORS[deeper.tier] } });
      }
      if (features.length === 0) return;
      map.current.addSource('edges', { type: 'geojson', data: { type: 'FeatureCollection', features } });
      map.current.addLayer({ id: 'edges', type: 'line', source: 'edges', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-opacity': 0.55 } }, map.current.getLayer('lite-risk') ? 'lite-risk' : undefined);
      return;
    }
    if (dbNodes.length === 0 || !plant) return;

    // Remove existing edges
    if (map.current.getSource('edges')) {
      map.current.removeLayer('edges');
      map.current.removeSource('edges');
    }

    // Create edge data - connect suppliers to plant and plant to customers
    const edges: GeoJSON.Feature[] = [];
    
    dbNodes.forEach(node => {
      if (node.latitude && node.longitude && plant.latitude && plant.longitude) {
        edges.push({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [Number(node.longitude), Number(node.latitude)],
              [Number(plant.longitude), Number(plant.latitude)]
            ]
          },
          properties: {
            nodeType: node.node_type
          }
        });
      }
    });

    if (edges.length > 0) {
      map.current.addSource('edges', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: edges
        }
      });

      map.current.addLayer({
        id: 'edges',
        type: 'line',
        source: 'edges',
        layout: {
          'line-join': 'round',
          'line-cap': 'round'
        },
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'nodeType'], 'supplier'],
            GROUP_COLORS.A,
            GROUP_COLORS.D
          ],
          'line-width': 2,
          'line-opacity': 0.6
        }
      });
    }
  }, [showEdges, dbNodes, plant, firmData, firmEdges, visibleTiers, liteActive]);

  // Toggle edges
  const toggleEdges = useCallback(() => {
    setShowEdges(prev => {
      const newState = !prev;
      if (!newState && map.current?.getSource('edges')) {
        map.current.removeLayer('edges');
        map.current.removeSource('edges');
      }
      return newState;
    });
  }, []);

  // 1 · LOAD. The project's node list (suppliers and customers), unless this is the firm map, which has its own rows.
  useEffect(() => {
    if (!projectId || !user) return;
    if (firms) {
      setDbNodes([]);
      setDataReady(true);
      return;
    }
    let cancelled = false;
    setDataReady(false);
    const load = async () => {
      // Use RPC to fetch nodes (handles RLS properly)
      const { data: fetchedNodes, error: nodesError } = await supabase.rpc('get_node_list', {
        p_project_id: projectId,
        p_plant_name: null,
        p_user_id: user.id,
        p_user_email: user.email
      });
      if (cancelled) return;
      if (nodesError) console.error('MapView: get_node_list failed', nodesError);
      // Filter for suppliers and customers only
      setDbNodes((fetchedNodes || []).filter(n => n.node_type === 'supplier' || n.node_type === 'customer'));
      setDataReady(true);
    };
    load();
    return () => { cancelled = true; };
  }, [projectId, user, refreshCounter, firms]);

  useEffect(() => {
    setPlant(plantData ? { latitude: plantData.plant_latitude, longitude: plantData.plant_longitude, name: plantData.plant_name } : null);
  }, [plantData]);

  // The lite layer: GPU circles with clustering that splits as you zoom, instead of one HTML marker per point.
  const removeLite = useCallback(() => {
    const m = map.current;
    if (!m) return;
    liteHandlers.current.forEach(([ev, layer, fn]) => m.off(ev, layer, fn));
    liteHandlers.current = [];
    try {
      LITE_LAYERS.forEach((id) => { if (m.getLayer(id)) m.removeLayer(id); });
      if (m.getSource(LITE_SOURCE)) m.removeSource(LITE_SOURCE);
    } catch (e) { console.error('MapView: removing the lite layer failed', e); }
  }, []);

  const drawLite = useCallback((geojson: GeoJSON.FeatureCollection, describe: (props: Record<string, string>) => string) => {
    const m = map.current!;
    m.addSource(LITE_SOURCE, { type: 'geojson', data: geojson, cluster: true, clusterRadius: 48, clusterMaxZoom: 8 });
    // a ring in the country's risk colour under each point, as the HTML markers have
    m.addLayer({ id: 'lite-risk', type: 'circle', source: LITE_SOURCE, filter: ['!', ['has', 'point_count']],
      paint: { 'circle-color': ['get', 'riskColor'], 'circle-radius': ['+', ['/', ['get', 'size'], 2], 3.5] } });
    m.addLayer({ id: 'lite-points', type: 'circle', source: LITE_SOURCE, filter: ['!', ['has', 'point_count']],
      paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['/', ['get', 'size'], 2], 'circle-stroke-width': 2, 'circle-stroke-color': LITE_COLORS.pointOutline } });
    m.addLayer({ id: 'lite-clusters', type: 'circle', source: LITE_SOURCE, filter: ['has', 'point_count'],
      paint: { 'circle-color': LITE_COLORS.cluster, 'circle-opacity': 0.92, 'circle-stroke-width': 3, 'circle-stroke-color': LITE_COLORS.clusterOutline,
        'circle-radius': ['step', ['get', 'point_count'], 14, 20, 18, 100, 24, 500, 30] } });
    m.addLayer({ id: 'lite-count', type: 'symbol', source: LITE_SOURCE, filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'], 'text-allow-overlap': true },
      paint: { 'text-color': LITE_COLORS.clusterCount } });

    const on = (ev: string, layer: string, fn: (e: MapLayerMouseEvent) => void) => { m.on(ev, layer, fn); liteHandlers.current.push([ev, layer, fn]); };
    // a cluster zooms in to where it splits
    on('click', 'lite-clusters', (e) => {
      const f = m.queryRenderedFeatures(e.point, { layers: ['lite-clusters'] })[0];
      if (!f) return;
      (m.getSource(LITE_SOURCE) as mapboxgl.GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id, (err: unknown, zoom: number) => {
        if (!err) m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.5 });
      });
    });
    // a point names itself, and selects the firm in the graph
    on('click', 'lite-points', (e) => {
      const f = e.features?.[0];
      if (!f) return;
      new mapboxgl.Popup({ offset: 14, closeButton: false }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setHTML(describe(f.properties)).addTo(m);
      const rf = lensNodes.current.find((n) => n.id === f.properties.id);
      if (rf) onNodeClickRef.current(rf);
    });
    ['lite-clusters', 'lite-points'].forEach((layer) => {
      on('mouseenter', layer, () => { m.getCanvas().style.cursor = 'pointer'; });
      on('mouseleave', layer, () => { m.getCanvas().style.cursor = ''; });
    });
  }, []);

  // 2 · DRAW. Redrawn when the data, a tier toggle or the lite switch changes; it does not download again.
  useEffect(() => {
    if (!map.current || !mapLoaded || !dataReady || !projectId) return;
    const m = map.current;
    const proj = plantData;

    // Clear what an earlier draw left
    markers.current.forEach(marker => marker.remove());
    markers.current.clear();
    removeLite();

    // The points to draw. The firm map has one group per tier (a tier can be switched off); the project map has suppliers and customers.
    const points: Array<{ lon: number; lat: number; group: string; ref: MapRef }> = [];
    let totalLocated = 0;
    if (firmData) {
      totalLocated = firmData.points.length;
      firmData.points.forEach((p) => {
        if (visibleTiers[p.tier]) points.push({ lon: p.lon, lat: p.lat, group: p.tier, ref: { node_id: p.id, name: p.name, location_text: p.country, tier: p.tier } });
      });
    } else {
      dbNodes.forEach(n => {
        const lon = Number(n.longitude);
        const lat = Number(n.latitude);
        if (Number.isFinite(lon) && Number.isFinite(lat)) {
          const group = (n.node_type?.toLowerCase() === 'supplier' || n.node_group?.toLowerCase() === 'supplier') ? 'A' : 'D';
          points.push({ lon, lat, group, ref: n });
        }
      });
      totalLocated = points.length;
    }
    const lite = isLiteMap(totalLocated, liteOverride);
    setLiteActive(lite);

    const riskOf = (country: string) => countryRiskMap[(country || '').trim().toUpperCase()] || 'Unknown';
    const riskColorOf = (risk: string) => RISK_COLORS[risk] || RISK_COLORS['Unknown'];
    const countryOf = (n: MapRef) => (n.location_text ? n.location_text.split(',').pop()?.trim().toUpperCase() : '');

    if (lite) {
      // ── lite: one GPU layer, however many points ──
      const features = firmData
        ? firmGeoJson(firmData.points.filter((p) => visibleTiers[p.tier]), riskOf, riskColorOf)
        : {
            type: 'FeatureCollection',
            features: points.map((p) => {
              const risk = riskOf(countryOf(p.ref) || '');
              return {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
                properties: { id: p.ref.node_id, name: p.ref.node_id, tier: p.group === 'A' ? 'Supplier' : 'Customer', country: p.ref.location_text ?? '', industry: '', risk, riskColor: riskColorOf(risk), color: p.group === 'A' ? GROUP_COLORS.A : GROUP_COLORS.D, size: 14 },
              };
            }),
          };
      drawLite(features, (pr) => `
        <div class="p-3 min-w-[150px]">
          <div class="flex justify-between items-start mb-1 gap-2">
            <h3 class="font-semibold text-sm">${esc(pr.name)}</h3>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded text-white" style="background-color: ${esc(pr.riskColor)}">${esc(pr.risk)} Risk</span>
          </div>
          <p class="text-xs text-gray-600 mb-1">${esc(pr.tier)}${pr.industry ? ' · ' + esc(pr.industry) : ''}</p>
          <p class="text-xs text-gray-500">${esc(pr.country)}</p>
        </div>`);
    } else {
      // ── full: one HTML marker per cluster of nearby points ──
      // One marker (and one popup) per cluster. The radius is ~1 km as it always was, and widens only when that would leave
      // more than MAX_MARKERS (`lib/network/mapClusters.ts`).
      const { clusters: builtClusters, radius: clusterRadiusUsed } = clusterPoints(points);
      const clusteredNodes = new Map(builtClusters.map((c, i) => [String(i), c]));
      if (clusterRadiusUsed > BASE_RADIUS) {
        toast.info(`${points.length.toLocaleString('en-US')} locations grouped into ${builtClusters.length} markers — click a marker to list the locations it holds`);
      }

      let supplierCount = 0;
      let customerCount = 0;
      clusteredNodes.forEach((cluster) => {
        const { lon, lat, group, count, nodes: members } = cluster;
        const isMultiple = count > 1;
        const representativeNode = members[0];
        const tierLook = firmData ? { color: FIRM_TIER_COLORS[group as FirmTier], size: FIRM_TIER_SIZE[group as FirmTier] } : undefined;

        const riskClass = riskOf(countryOf(representativeNode) || '');
        const riskColor = riskColorOf(riskClass);

        const shortLabel = firmData
          ? (isMultiple ? `${group} ×${count}` : representativeNode.name)
          : (isMultiple ? `${group}×${count}` : (group === 'A' ? `S${supplierCount + 1}` : `C${customerCount + 1}`));

        const lensNode = lensNodes.current.find((n) => n.id === representativeNode.node_id);
        const rfNode = lensNode || {
          id: representativeNode.node_id,
          position: { x: 0, y: 0 },
          data: { label: shortLabel, type: 'location' as const, group, incoming: 0, outgoing: 0, incomingFlow: 0, outgoingFlow: 0 },
        } as Node<NodeData>;

        const isSelected = selectedNode?.id === representativeNode.node_id;
        const markerElement = createMarkerElement(rfNode, isSelected, count, false, riskColor, tierLook);
        const markerOffset: [number, number] = group === 'D' ? [12, 12] : [0, 0];

        const marker = new mapboxgl.Marker({ element: markerElement, anchor: 'center', offset: markerOffset, pitchAlignment: 'map', rotationAlignment: 'map' })
          .setLngLat([lon, lat])
          .addTo(m);

        const nodesList = members.map(n => firmData ? `${esc(n.name)} (${esc(n.location_text)})` : `${n.node_id} (${n.location_text})`).join('<br>');
        const kindLabel = firmData ? group : (group === 'A' ? 'Supplier' : 'Customer') + (count > 1 ? 's' : '');
        const popup = new mapboxgl.Popup({ offset: 25, closeButton: false, closeOnClick: false }).setHTML(`
          <div class="p-3 min-w-[150px]">
            <div class="flex justify-between items-start mb-1">
              <h3 class="font-semibold text-sm">${firmData ? esc(shortLabel) : shortLabel}</h3>
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded text-white" style="background-color: ${riskColor}">${riskClass} Risk</span>
            </div>
            <p class="text-xs text-gray-600 mb-1">${kindLabel}</p>
            ${count > 1 ? `<p class="text-xs text-gray-700 mb-2">${count} nodes at this location:</p>` : ''}
            <div class="text-xs text-gray-500 max-h-20 overflow-y-auto">${nodesList}</div>
            <p class="text-xs text-gray-400 mt-1">${lat.toFixed(2)}°, ${lon.toFixed(2)}°</p>
          </div>
        `);
        marker.setPopup(popup);
        markers.current.set(representativeNode.node_id, marker);

        if (!isMultiple) {
          if (group === 'A') supplierCount++;
          else customerCount++;
        }
      });
    }

    // The plant: from the project's own coordinates, or from the firm graph's plant row when the project has none.
    const plantAt = (proj?.plant_longitude != null && proj?.plant_latitude != null)
      ? { lon: Number(proj.plant_longitude), lat: Number(proj.plant_latitude), label: proj.plant_name }
      : (firmData?.plant ? { lon: firmData.plant.lon, lat: firmData.plant.lat, label: firmData.plant.name } : null);
    if (plantAt && Number.isFinite(plantAt.lon) && Number.isFinite(plantAt.lat) && (!firmData || visibleTiers.Plant)) {
      const plantNode: Node<NodeData> = {
        id: 'PLANT', position: { x: 0, y: 0 },
        data: { label: 'Plant', type: 'location', group: 'C', incoming: 0, outgoing: 0, incomingFlow: 0, outgoingFlow: 0 },
      };
      const markerElement = createMarkerElement(plantNode, selectedNode?.id === 'PLANT', undefined, true);
      const marker = new mapboxgl.Marker({ element: markerElement, anchor: 'center', offset: [0, 0], pitchAlignment: 'map', rotationAlignment: 'map' })
        .setLngLat([plantAt.lon, plantAt.lat])
        .addTo(m);
      const popup = new mapboxgl.Popup({ offset: 25, closeButton: false, closeOnClick: false }).setHTML(`
        <div class="p-3 min-w-[140px]">
          <div class="flex items-center gap-2 mb-2">
            <span class="inline-flex h-4 w-4 items-center justify-center">${FACTORY_SVG}</span>
            <h3 class="font-semibold text-sm">Manufacturing Plant</h3>
          </div>
          <p class="text-xs text-muted-foreground mb-1">${esc(plantAt.label || 'Plant')}</p>
          <p class="text-xs text-gray-400">${plantAt.lat.toFixed(3)}°, ${plantAt.lon.toFixed(3)}°</p>
        </div>
      `);
      marker.setPopup(popup);
      markers.current.set('PLANT', marker);
    }

    // Fit the view to what is drawn, once per data set (not each time a tier is switched, which would jump the map)
    const fitKey = `${projectId}|${totalLocated}|${refreshCounter}|${lite}`;
    if (fitKey !== lastFit.current && (points.length > 0 || markers.current.size > 0)) {
      lastFit.current = fitKey;
      const bounds = new mapboxgl.LngLatBounds();
      points.forEach((p) => bounds.extend([p.lon, p.lat]));
      markers.current.forEach((marker) => bounds.extend(marker.getLngLat()));
      if (!bounds.isEmpty()) m.fitBounds(bounds, { padding: 80, maxZoom: 8, duration: 1000 });
    }
  }, [mapLoaded, dataReady, projectId, dbNodes, firmData, plantData, visibleTiers, liteOverride, countryRiskMap, refreshCounter, removeLite, drawLite]);

  // Render edges when data changes
  useEffect(() => {
    if (showEdges) {
      renderEdges();
    }
  }, [showEdges, renderEdges, mapLoaded, dataReady]);

  const handleGeocodeLocations = async () => {
    if (!user || !projectId) return;
    
    setGeocoding(true);
    try {
      toast.info('Starting geocoding process...');
      
      const { data, error } = await supabase.functions.invoke('geocode-locations', {
        body: { projectId, userId: user.id }
      });
      
      if (error) throw error;
      
      const message = data?.message ? ` - ${data.message}` : '';
      toast.success(`Geocoded ${data?.processed || 0} locations successfully${message}`);
      
      // Trigger map refresh
      setRefreshCounter(prev => prev + 1);
    } catch (error) {
      console.error('Geocoding failed:', error);
      toast.error('Failed to geocode locations');
    } finally {
      setGeocoding(false);
    }
  };

  if (!mapboxToken) {
    return (
      <div className="h-full flex items-center justify-center bg-muted/10">
        <div className="text-center space-y-4">
          <MapPin className="h-12 w-12 mx-auto text-muted-foreground" />
          <div>
            <p className="text-muted-foreground">Map configuration required</p>
            <p className="text-sm text-muted-foreground">Please configure Mapbox token in edge function secrets</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full">
      {/* Sized with h-full / w-full, not `absolute inset-0`: mapbox-gl's stylesheet sets
          `.mapboxgl-map { position: relative }`, and when that sheet loads after Tailwind's (it does since
          this component became a lazy chunk) it beats `absolute`, `inset-0` stops sizing the element and
          the map collapses to 0px tall — loaded, but invisible. */}
      <div ref={mapContainer} className="h-full w-full rounded-lg" />
      
      {/* Control buttons */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
        {!firmData && (
        <Button
          onClick={handleGeocodeLocations}
          disabled={geocoding || !projectId}
          variant="secondary"
          size="sm"
          className="bg-card/95 backdrop-blur-sm shadow-sm border"
        >
          <Zap className={`h-4 w-4 mr-2 ${geocoding ? 'animate-spin' : ''}`} />
          {geocoding ? 'Geocoding...' : 'Enhance Locations'}
        </Button>
        )}
        
        <div className="flex gap-1">
          <Button
            onClick={toggleEdges}
            variant={showEdges ? "default" : "outline"}
            size="sm"
            className={`bg-card/95 backdrop-blur-sm shadow-sm border ${showEdges ? '!bg-primary !text-primary-foreground' : ''}`}
            disabled={!!firmData && liteActive}
            title={firmData && liteActive ? 'A lite map draws no lines. Switch to the full map to see the links.' : undefined}
          >
            <Route className="h-4 w-4 mr-1" />
            Edges
          </Button>

          <Button
            onClick={() => setLiteOverride(!liteActive)}
            variant={liteActive ? "default" : "outline"}
            size="sm"
            className={`bg-card/95 backdrop-blur-sm shadow-sm border ${liteActive ? '!bg-primary !text-primary-foreground' : ''}`}
            aria-pressed={liteActive}
            title={liteActive
              ? `Lite map: a light layer that clusters points and splits them as you zoom. It starts by itself above ${LITE_MAP_THRESHOLD} points. Click for the full map.`
              : 'Full map: one marker per location. Click for the lite map, which stays fast with thousands of points.'}
          >
            <Layers className="h-4 w-4 mr-1" />
            Lite map
          </Button>
          
          <Button
            onClick={() => setShowCountries(!showCountries)}
            variant={showCountries ? "default" : "outline"}
            size="sm"
            className="bg-card/95 backdrop-blur-sm shadow-sm border text-foreground"
          >
            <Factory className="h-4 w-4 mr-1" />
            Countries
          </Button>
        </div>
      </div>

      {/* Compact Modern Legend */}
      <div className="absolute bottom-4 right-4 bg-card/95 backdrop-blur-sm rounded-lg border shadow-sm">
        <div className="p-3">
          <h4 className="font-medium text-sm mb-3 text-foreground">Legend</h4>

          {firmData ? (
            <div className="mb-3 space-y-1.5">
              {([
                { key: 'Plant', label: 'Plant', count: firmData.plant || plantData ? 1 : 0 },
                ...FIRM_TIERS.map((t) => ({ key: t, label: `${t} suppliers`, count: firmData.points.filter((p) => p.tier === t).length })),
              ] as Array<{ key: FirmTier; label: string; count: number }>).map(({ key, label, count }) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5"
                    checked={visibleTiers[key]}
                    onChange={() => setVisibleTiers((v) => ({ ...v, [key]: !v[key] }))}
                    aria-label={`Show ${label}`}
                  />
                  <span
                    className="rounded-full border-2 border-background shadow-sm inline-flex items-center justify-center"
                    style={{ backgroundColor: FIRM_TIER_COLORS[key], width: Math.max(12, FIRM_TIER_SIZE[key] - 2), height: Math.max(12, FIRM_TIER_SIZE[key] - 2) }}
                  >
                    {key === 'Plant' && <Factory className="h-3 w-3 text-background" aria-hidden="true" />}
                  </span>
                  <span className="text-xs font-medium text-foreground">{label}</span>
                  <span className="text-xs text-muted-foreground ml-auto pl-3">{count.toLocaleString('en-US')}</span>
                </label>
              ))}
              <p className="text-[11px] text-muted-foreground pt-1 max-w-[230px]">{locatedSummary(firmData).text}</p>
              <p className="text-[11px] text-muted-foreground max-w-[230px]">Fill: the tier. Ring: the country's risk class.</p>
            </div>
          ) : null}

          {/* Main legend items in compact grid */}
          {!firmData && (
          <div className="grid grid-cols-2 gap-3 mb-3">
            {[
              { key: 'A', label: 'Suppliers', color: GROUP_COLORS.A },
              { key: 'D', label: 'Customers', color: GROUP_COLORS.D },
              { key: 'PLANT', label: 'Plant', color: GROUP_COLORS.PLANT, special: true },
            ].map(({ key, label, color, special }) => (
              <div key={key} className="flex items-center gap-2">
                <div 
                  className={`rounded-full border-2 border-background shadow-sm flex items-center justify-center text-xs font-medium ${special ? 'w-6 h-6' : 'w-4 h-4'}`}
                  style={{ 
                    backgroundColor: color,
                    color: '#ffffff'
                  }}
                >
                  {special && <Factory className="h-3.5 w-3.5" aria-hidden="true" />}
                </div>
                <span className="text-xs font-medium text-foreground">{label}</span>
              </div>
            ))}
          </div>
          )}
          
          {/* Clustering indicator */}
          <div className="pt-2 border-t border-border">
            <div className="flex items-center gap-2">
              <div 
                className="rounded-full border-2 border-background shadow-sm flex items-center justify-center text-xs font-bold w-5 h-5"
                style={{ 
                  backgroundColor: firmData ? LITE_COLORS.cluster : GROUP_COLORS.D,
                  color: '#ffffff'
                }}
              >
                3
              </div>
              <span className="text-xs text-muted-foreground">{liteActive ? 'Group: zoom in to split' : 'Multiple nodes'}</span>
            </div>
          </div>
        </div>
      </div>

      {!projectId && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <p className="text-muted-foreground">Please select a project</p>
        </div>
      )}
    </div>
  );
}