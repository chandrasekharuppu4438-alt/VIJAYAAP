import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import {
  Anchor,
  Building2,
  Compass,
  Globe2,
  Layers,
  Map as MapIcon,
  Network,
  Plane,
  RotateCcw,
  Route,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ComputedDistrictAnalytics, InfrastructureNode } from '../types/economic';
import { AP_INFRASTRUCTURE_NODES } from '../data/apDistricts';
import {
  AP_DISTRICT_GEO,
  AP_HUB_LATLNG,
  buildDistrictFeatureCollection,
  haversineKm,
} from '../data/apGeoJson';
import { computeMoransI, formatInr, formatInrCrore } from '../utils/analytics';
import { defaultAdministrativeHierarchy } from '../gis/administrativeHierarchy';
import { defaultGisLayerService } from '../gis/gisLayerService';
import type { DistrictEconomicMetricKey } from '../gis/spatialStatsTypes';
import type { AccessibilityAnalysisReport } from '../gis/accessibilityTypes';
import {
  fetchGisQualityOverview,
  runGisAccessibilityAnalysis,
  runGisSpatialStatistics,
  type GisSpatialStatsResponse,
} from '../services/gisApi';
import type { GisQualityOverviewReport } from '../gis/gisQualityTypes';
import {
  buildThematicLegendStops,
  getDistrictFillColorForMode,
  THEMATIC_INDICATORS,
  type ThematicIndicatorId,
  type ThematicMapMode,
} from '../gis/thematicMapping';
import { GisLayerPanel } from './gis/GisLayerPanel';
import { GisQualityDashboard } from './gis/GisQualityDashboard';
import { GisMapWorkspace } from './gis/GisMapWorkspace';
import { GisMapLegend } from './gis/GisMapLegend';
import { GisMetricSelector } from './gis/GisMetricSelector';
import { GisTimeSelector } from './gis/GisTimeSelector';
import { GisDistrictDetails } from './gis/GisDistrictDetails';
import { GisAnalysisControls } from './gis/GisAnalysisControls';
import { GisExportPanel } from './gis/GisExportPanel';
import { SpatialStatisticsPanel } from './gis/SpatialStatisticsPanel';
import { AccessibilityPanel } from './gis/AccessibilityPanel';
import { SpatialDiagnosticsPanel } from './gis/SpatialDiagnosticsPanel';
import { LogisticsNetworkPanel } from './LogisticsNetworkPanel';

interface GisSpatialModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

type ChoroplethMetric =
  | 'dei'
  | 'gddp'
  | 'pci'
  | 'growth'
  | 'accessibility'
  | 'agriculture'
  | 'risk';

const METRIC_META: Record<
  ChoroplethMetric,
  {
    label: string;
    unit: string;
    extractor: (a: ComputedDistrictAnalytics) => number;
    format: (v: number) => string;
    invertColor?: boolean;
  }
> = {
  dei: {
    label: 'District Development Index (DEI)',
    unit: '0–100',
    extractor: (a) => a.deiScore,
    format: (v) => `${v.toFixed(1)} / 100`,
  },
  gddp: {
    label: 'Gross District Domestic Product',
    unit: 'INR Cr',
    extractor: (a) => a.district.gddpCurrentCr,
    format: (v) => formatInrCrore(v),
  },
  pci: {
    label: 'Per Capita Income',
    unit: 'INR / yr',
    extractor: (a) => a.district.perCapitaIncomeRs,
    format: (v) => formatInr(v),
  },
  growth: {
    label: 'Real Economic Growth',
    unit: '% YoY',
    extractor: (a) => a.district.realGrowthPct,
    format: (v) => `+${v.toFixed(1)}%`,
  },
  accessibility: {
    label: 'Infrastructure Accessibility Score',
    unit: '0–100',
    extractor: (a) => a.accessibilityScore,
    format: (v) => `${v.toFixed(1)} / 100`,
  },
  agriculture: {
    label: 'Agriculture GVA Share',
    unit: '% GVA',
    extractor: (a) => a.district.agricultureSharePct,
    format: (v) => `${v.toFixed(1)}%`,
  },
  risk: {
    label: 'Composite Economic Risk',
    unit: '0–100',
    extractor: (a) => a.compositeRiskScore,
    format: (v) => `${v.toFixed(1)} / 100`,
    invertColor: true,
  },
};

function interpolateColor(t: number, invert = false): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (invert) {
    const stops = ['#d1fae5', '#fde68a', '#fbbf24', '#f97316', '#dc2626'];
    return stops[Math.min(stops.length - 1, Math.floor(clamped * stops.length))];
  }
  const stops = ['#e2e8f0', '#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'];
  return stops[Math.min(stops.length - 1, Math.floor(clamped * stops.length))];
}

function normalizeDistrictKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveFeatureDistrictId(
  feature: Feature<Geometry, Record<string, unknown> | null>,
  analytics: ComputedDistrictAnalytics[]
): string | null {
  const props = feature.properties ?? {};
  const candidates = [
    props.districtId,
    props.id,
    props.code,
    props.name,
    props.NAME,
    props.DISTRICT,
    props.district,
    props.dtname,
    props.DIST_NAME,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeDistrictKey);

  for (const cand of candidates) {
    const hit = analytics.find((a) => {
      const idNorm = normalizeDistrictKey(a.district.id);
      const nameNorm = normalizeDistrictKey(a.district.name);
      const codeNorm = normalizeDistrictKey(a.district.code);
      return cand === idNorm || cand === nameNorm || cand === codeNorm || nameNorm.includes(cand) || cand.includes(idNorm);
    });
    if (hit) return hit.district.id;
  }
  return null;
}

export const GisSpatialModule: React.FC<GisSpatialModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [workspaceView, setWorkspaceView] = useState<'map' | 'stats' | 'accessibility' | 'registry' | 'logistics'>('map');
  const [statsIndicator, setStatsIndicator] = useState<DistrictEconomicMetricKey>('dei');
  const [statsMethod, setStatsMethod] = useState<'knn' | 'distance-band' | 'inverse-distance'>('knn');
  const [statsPermutations, setStatsPermutations] = useState<number>(499);
  const [statsAlpha, setStatsAlpha] = useState<number>(0.05);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statsData, setStatsData] = useState<GisSpatialStatsResponse | null>(null);
  const statsAbortRef = useRef<AbortController | null>(null);

  const [portsWeight, setPortsWeight] = useState(0.4);
  const [airportsWeight, setAirportsWeight] = useState(0.3);
  const [sezsWeight, setSezsWeight] = useState(0.2);
  const [accLoading, setAccLoading] = useState(false);
  const [accError, setAccError] = useState<string | null>(null);
  const [accReport, setAccReport] = useState<AccessibilityAnalysisReport | null>(null);
  const accAbortRef = useRef<AbortController | null>(null);

  const [thematicIndicator, setThematicIndicator] = useState<ThematicIndicatorId>('dei');
  const [thematicMode, setThematicMode] = useState<ThematicMapMode>('choropleth');
  const [selectedYear, setSelectedYear] = useState<string>('2024-25');
  const [tabularView, setTabularView] = useState<boolean>(false);
  const [qualityOverview, setQualityOverview] = useState<GisQualityOverviewReport | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchGisQualityOverview(controller.signal)
      .then((res) => setQualityOverview(res.overview))
      .catch(() => {
        // Non-blocking quality overview fetch
      });
    return () => controller.abort();
  }, []);

  const thematicMeta = THEMATIC_INDICATORS[thematicIndicator];
  const { thematicMin, thematicMax, thematicLegendStops } = useMemo(() => {
    const vals = analytics
      .map((a) => thematicMeta.extractor(a, selectedYear))
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const min = vals.length > 0 ? Math.min(...vals) : 0;
    const max = vals.length > 0 ? Math.max(...vals) : 100;
    return {
      thematicMin: min,
      thematicMax: max,
      thematicLegendStops: buildThematicLegendStops(thematicMode, thematicMeta, min, max),
    };
  }, [analytics, thematicMeta, thematicMode, selectedYear]);

  const handleRunSpatialStats = async () => {
    statsAbortRef.current?.abort();
    const controller = new AbortController();
    statsAbortRef.current = controller;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const res = await runGisSpatialStatistics(
        {
          indicator: statsIndicator,
          weightingMethod: statsMethod,
          permutations: statsPermutations,
          alpha: statsAlpha,
          seed: 2026,
          method: 'all',
        },
        controller.signal
      );
      setStatsData(res);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setStatsError(err instanceof Error ? err.message : 'Unable to compute spatial statistics.');
    } finally {
      setStatsLoading(false);
    }
  };

  const handleRunAccessibility = async () => {
    accAbortRef.current?.abort();
    const controller = new AbortController();
    accAbortRef.current = controller;
    setAccLoading(true);
    setAccError(null);
    try {
      const res = await runGisAccessibilityAnalysis(
        {
          distanceMethod: 'straight-line-haversine',
          maxThresholdKm: 250,
          weights: {
            ports: portsWeight,
            airports: airportsWeight,
            sezs: sezsWeight,
            'industrial-hubs': 0.1,
          },
        },
        controller.signal
      );
      setAccReport(res.report);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setAccError(err instanceof Error ? err.message : 'Unable to compute accessibility report.');
    } finally {
      setAccLoading(false);
    }
  };
  const [mapMode, setMapMode] = useState<'leaflet' | 'schematic'>('leaflet');
  const [activeMetric, setActiveMetric] = useState<ChoroplethMetric>('dei');
  const [showInfraLayer, setShowInfraLayer] = useState(true);
  const [showGnnGraph, setShowGnnGraph] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showLayerRegistry, setShowLayerRegistry] = useState(false);
  const layerSummary = useMemo(() => defaultGisLayerService.getAvailabilitySummary(), []);
  const hierarchySummary = useMemo(() => defaultAdministrativeHierarchy.validateHierarchy(), []);
  const registeredLayers = useMemo(() => defaultGisLayerService.getAllLayers(), []);
  const [zoom, setZoom] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<string>('port-vsp');
  const [bufferRadiusKm, setBufferRadiusKm] = useState<number>(140);
  const [customGeoJson, setCustomGeoJson] = useState<FeatureCollection | null>(null);
  const [geoUploadNote, setGeoUploadNote] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const meta = METRIC_META[activeMetric];

  const { minVal, maxVal } = useMemo(() => {
    const vals = analytics.map(meta.extractor);
    return { minVal: Math.min(...vals), maxVal: Math.max(...vals) };
  }, [analytics, meta]);

  const morans = useMemo(() => computeMoransI(analytics, meta.extractor), [analytics, meta]);

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const hovered = useMemo(
    () => (hoveredId ? analytics.find((a) => a.district.id === hoveredId) : null),
    [analytics, hoveredId]
  );

  const selectedHub: InfrastructureNode = useMemo(
    () => AP_INFRASTRUCTURE_NODES.find((h) => h.id === selectedHubId) ?? AP_INFRASTRUCTURE_NODES[0],
    [selectedHubId]
  );

  const analyticsById = useMemo(
    () => new Map(analytics.map((a) => [a.district.id, a])),
    [analytics]
  );

  const defaultGeoJson = useMemo(() => buildDistrictFeatureCollection(analytics), [analytics]);
  const activeGeoJson = customGeoJson ?? defaultGeoJson;

  // True Geodesic Haversine Buffer Analysis (WGS84 / EPSG:4326)
  const districtsInBuffer = useMemo(() => {
    const hubLatLng = AP_HUB_LATLNG[selectedHub.id] ?? [17.6868, 83.2985];
    return analytics
      .map((a) => {
        const geo = AP_DISTRICT_GEO[a.district.id];
        const distKm = geo
          ? Math.round(haversineKm(hubLatLng[0], hubLatLng[1], geo.latLng[0], geo.latLng[1]))
          : 9999;
        return { item: a, distKm };
      })
      .filter((x) => x.distKm <= bufferRadiusKm)
      .sort((a, b) => a.distKm - b.distKm);
  }, [analytics, selectedHub, bufferRadiusKm]);

  const bufferSet = useMemo(
    () => new Set(districtsInBuffer.map((x) => x.item.district.id)),
    [districtsInBuffer]
  );

  const bufferRadiusPx = bufferRadiusKm / 1.25;

  // Deduplicated spatial adjacency edges
  const adjacencyEdges = useMemo(() => {
    const seen = new Set<string>();
    const edges: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      latLng1: [number, number];
      latLng2: [number, number];
      active: boolean;
    }> = [];
    analytics.forEach((a) => {
      const geoA = AP_DISTRICT_GEO[a.district.id];
      a.district.neighbors.forEach((nid) => {
        const pairKey = [a.district.id, nid].sort().join('--');
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          const nbr = analyticsById.get(nid);
          const geoB = AP_DISTRICT_GEO[nid];
          if (nbr && geoA && geoB) {
            edges.push({
              key: pairKey,
              x1: a.district.centroid[0],
              y1: a.district.centroid[1],
              x2: nbr.district.centroid[0],
              y2: nbr.district.centroid[1],
              latLng1: geoA.latLng,
              latLng2: geoB.latLng,
              active: a.district.id === selectedDistrictId || nid === selectedDistrictId,
            });
          }
        }
      });
    });
    return edges;
  }, [analytics, analyticsById, selectedDistrictId]);

  const neighborAnalytics = useMemo(() => {
    return selected.district.neighbors
      .map((id) => analyticsById.get(id))
      .filter((x): x is ComputedDistrictAnalytics => Boolean(x));
  }, [analyticsById, selected]);

  // Initialize Leaflet Map instance once when in Leaflet mode and Map view
  useEffect(() => {
    if (workspaceView !== 'map' || mapMode !== 'leaflet' || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [15.85, 80.55],
      zoom: 6,
      minZoom: 5,
      maxZoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    overlayLayerRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      overlayLayerRef.current = null;
    };
  }, [workspaceView, mapMode]);

  // Re-render Leaflet GeoJSON, geodesic buffer, contiguity edges, and hubs cleanly on state changes
  useEffect(() => {
    if (workspaceView !== 'map' || mapMode !== 'leaflet' || !overlayLayerRef.current) return;
    const group = overlayLayerRef.current;
    group.clearLayers();

    // 1. District Choropleth GeoJSON Layer
    const geoLayer = L.geoJSON(activeGeoJson as FeatureCollection, {
      style: (feature) => {
        const did = feature
          ? resolveFeatureDistrictId(feature as Feature<Geometry, Record<string, unknown> | null>, analytics)
          : null;
        const item = did ? analyticsById.get(did) : undefined;
        if (!item) {
          return {
            fillColor: '#cbd5e1',
            fillOpacity: 0.45,
            color: '#64748b',
            weight: 1,
          };
        }
        const isSel = item.district.id === selectedDistrictId;
        const isInBuf = showInfraLayer && bufferSet.has(item.district.id);
        const fillColor = getDistrictFillColorForMode(
          item.district.id,
          item,
          thematicMode,
          thematicMeta,
          selectedYear,
          thematicMin,
          thematicMax,
          statsData,
          qualityOverview
        );

        return {
          fillColor,
          fillOpacity: isSel ? 0.88 : 0.72,
          color: isSel ? '#0f172a' : isInBuf ? '#1d4ed8' : '#ffffff',
          weight: isSel ? 3 : isInBuf ? 2 : 1.2,
        };
      },
      onEachFeature: (feature, layer) => {
        const did = resolveFeatureDistrictId(
          feature as Feature<Geometry, Record<string, unknown> | null>,
          analytics
        );
        const item = did ? analyticsById.get(did) : undefined;
        if (!item) return;

        const tooltipText = `${item.district.name} (${item.district.region}) · Rank #${item.rank} · ${meta.label}: ${meta.format(meta.extractor(item))}`;
        layer.bindTooltip(tooltipText, { sticky: true });
        layer.on('click', () => {
          onSelectDistrict(item.district.id);
        });
      },
    });
    geoLayer.addTo(group);

    // 2. District Labels
    if (showLabels) {
      analytics.forEach((item) => {
        const geo = AP_DISTRICT_GEO[item.district.id];
        if (!geo) return;
        const codeShort = item.district.code.replace('AP-', '');
        const icon = L.divIcon({
          className: 'ap-gis-label',
          html: `<span style="font-size:10px;font-weight:700;color:#0f172a;text-shadow:0 0 3px #ffffff,0 0 3px #ffffff;pointer-events:none;">${codeShort}</span>`,
          iconSize: [28, 14],
          iconAnchor: [14, 7],
        });
        L.marker(geo.latLng, { icon, interactive: false }).addTo(group);
      });
    }

    // 3. Spatial Contiguity Graph (53 edges)
    if (showGnnGraph) {
      adjacencyEdges.forEach((edge) => {
        L.polyline([edge.latLng1, edge.latLng2], {
          color: edge.active ? '#dc2626' : '#0f172a',
          weight: edge.active ? 2.4 : 1,
          opacity: edge.active ? 0.9 : 0.35,
          interactive: false,
        }).addTo(group);
      });
    }

    // 4. Geodesic Buffer Circle + Infrastructure Hub Pins
    if (showInfraLayer) {
      const hubLatLng = AP_HUB_LATLNG[selectedHub.id] ?? [17.6868, 83.2985];
      L.circle(hubLatLng, {
        radius: bufferRadiusKm * 1000,
        color: '#1d4ed8',
        weight: 1.8,
        dashArray: '6 4',
        fillColor: '#1d4ed8',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(group);

      AP_INFRASTRUCTURE_NODES.forEach((hub) => {
        const latLng = AP_HUB_LATLNG[hub.id];
        if (!latLng) return;
        const isActiveHub = hub.id === selectedHubId;
        const fillColor =
          hub.type === 'Port' ? '#0f172a' : hub.type === 'Airport' ? '#059669' : '#d97706';

        const marker = L.circleMarker(latLng, {
          radius: isActiveHub ? 8 : 5.5,
          fillColor,
          color: '#ffffff',
          weight: 2,
          fillOpacity: 0.95,
        });
        marker.bindTooltip(`${hub.name} (${hub.type}) — ${hub.capacityNote}`);
        marker.on('click', () => setSelectedHubId(hub.id));
        marker.addTo(group);
      });
    }
  }, [
    workspaceView,
    mapMode,
    activeGeoJson,
    analytics,
    analyticsById,
    meta,
    minVal,
    maxVal,
    selectedDistrictId,
    showInfraLayer,
    showGnnGraph,
    showLabels,
    bufferSet,
    adjacencyEdges,
    selectedHub,
    selectedHubId,
    bufferRadiusKm,
    onSelectDistrict,
    thematicMode,
    thematicMeta,
    selectedYear,
    thematicMin,
    thematicMax,
    statsData,
    qualityOverview,
  ]);

  const handleGeoJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGeoUploadNote(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FeatureCollection;
      if (parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
        setGeoUploadNote('Invalid GeoJSON: expected a FeatureCollection of district polygons.');
        return;
      }
      const matched = parsed.features.filter((f) =>
        Boolean(resolveFeatureDistrictId(f as Feature<Geometry, Record<string, unknown> | null>, analytics))
      ).length;
      setCustomGeoJson(parsed);
      setGeoUploadNote(`Loaded ${file.name} (${matched}/${parsed.features.length} features matched to AP 26 districts).`);
    } catch {
      setGeoUploadNote('Could not parse GeoJSON file. Ensure valid UTF-8 RFC 7946 JSON.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Geospatial Intelligence &amp; Freight Logistics · Chapters 23 &amp; 41 · Leaflet EPSG:4326, Haversine Buffers &amp; Huff Gravity Network
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Andhra Pradesh 26-District GIS &amp; Freight Network
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Workspace Segmented Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setWorkspaceView('map')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'map'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              Spatial Choropleth &amp; Buffers
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('stats')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'stats'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Spatial Stats (Moran/LISA/Gi*)
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('accessibility')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'accessibility'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Accessibility
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('registry')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'registry'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Layers &amp; Diagnostics
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('logistics')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'logistics'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              Freight Gravity &amp; Port Network
            </button>
          </div>

          {workspaceView === 'map' && (
            <>
              {/* Map Mode Toggle */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setMapMode('leaflet')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    mapMode === 'leaflet'
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  Leaflet
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('schematic')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    mapMode === 'schematic'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  Schematic
                </button>
              </div>

              {/* Indicator Selector */}
              <select
                id="gis-metric"
                aria-label="Choropleth Layer"
                value={activeMetric}
                onChange={(e) => setActiveMetric(e.target.value as ChoroplethMetric)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              >
                {(Object.keys(METRIC_META) as ChoroplethMetric[]).map((k) => (
                  <option key={k} value={k}>
                    {METRIC_META[k].label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {workspaceView === 'stats' && (
        <SpatialStatisticsPanel
          indicator={statsIndicator}
          onChangeIndicator={setStatsIndicator}
          weightingMethod={statsMethod}
          onChangeWeightingMethod={setStatsMethod}
          permutations={statsPermutations}
          onChangePermutations={setStatsPermutations}
          alpha={statsAlpha}
          onChangeAlpha={setStatsAlpha}
          loading={statsLoading}
          error={statsError}
          data={statsData}
          onRun={handleRunSpatialStats}
          onSelectDistrict={onSelectDistrict}
        />
      )}

      {workspaceView === 'accessibility' && (
        <AccessibilityPanel
          portsWeight={portsWeight}
          airportsWeight={airportsWeight}
          sezsWeight={sezsWeight}
          onChangePortsWeight={setPortsWeight}
          onChangeAirportsWeight={setAirportsWeight}
          onChangeSezsWeight={setSezsWeight}
          loading={accLoading}
          error={accError}
          report={accReport}
          onRun={handleRunAccessibility}
          onSelectDistrict={onSelectDistrict}
        />
      )}

      {workspaceView === 'registry' && (
        <div className="space-y-4">
          <SpatialDiagnosticsPanel
            hierarchy={hierarchySummary}
            layerSummary={layerSummary}
            spatialDiagnostics={statsData?.globalMoran?.diagnostics ?? null}
            accessibilityDiagnostics={accReport?.diagnostics ?? null}
            limitations={[
              'Built-in 26-district polygons are ILLUSTRATIVE 8-vertex rings; Survey of India boundaries are pending.',
              '679 statutory mandal polygons and road/railway network graphs are MISSING.',
              'Spatial statistics on N=26 districts are exploratory diagnostics due to limited statistical power.',
            ]}
          />
          <GisLayerPanel layers={registeredLayers} />
          <GisQualityDashboard />
        </div>
      )}

      {workspaceView === 'logistics' ? (
        <LogisticsNetworkPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
        />
      ) : (
        /* Main GIS Layout: Map Viewport (8 cols) + Spatial Analytics Sidebar (4 cols) */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Map Toolbar */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowInfraLayer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showInfraLayer
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Ports &amp; SEZs
              </button>
              <button
                type="button"
                onClick={() => setShowGnnGraph((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showGnnGraph
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Network className="w-3.5 h-3.5" />
                Contiguity Graph ({adjacencyEdges.length} Edges)
              </button>
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showLabels
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Labels
              </button>
              <button
                type="button"
                onClick={() => setShowLayerRegistry((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showLayerRegistry
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Registry ({layerSummary.availableCount}/{layerSummary.totalRegistered})
              </button>
            </div>

            {mapMode === 'leaflet' ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".geojson,.json"
                  onChange={handleGeoJsonUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Load Official .GeoJSON
                </button>
                {customGeoJson && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomGeoJson(null);
                      setGeoUploadNote('Restored built-in EPSG:4326 26-district geometry.');
                    }}
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                    title="Reset GeoJSON to built-in boundaries"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {geoUploadNote && (
            <div className="px-4 py-2 bg-blue-50/70 dark:bg-blue-950/30 border-b border-slate-200 dark:border-slate-800 text-xs text-blue-800 dark:text-blue-200">
              {geoUploadNote}
            </div>
          )}

          {/* Stage 10 Thematic Controls Bar */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
            <GisMetricSelector
              selectedIndicator={thematicIndicator}
              onSelectIndicator={(id) => {
                setThematicIndicator(id);
              }}
              thematicMode={thematicMode}
              onSelectMode={setThematicMode}
            />
            <div className="flex flex-wrap items-center gap-2">
              <GisTimeSelector
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                supportsHistoricalSeries={thematicMeta.supportsHistoricalSeries}
              />
              <GisAnalysisControls
                tabularView={tabularView}
                onToggleTabular={() => setTabularView((v) => !v)}
                onRunSpatialStats={handleRunSpatialStats}
                statsLoading={statsLoading}
              />
            </div>
          </div>

          {showLayerRegistry && (
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Centralized GIS Layer Registry &amp; Administrative Hierarchy
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Hierarchy: {hierarchySummary.availableDistricts}/26 Districts ({hierarchySummary.pendingDistricts} pending validation) · {hierarchySummary.availableMandalRecords}/{hierarchySummary.expectedMandalsOfficial} Mandals · Layers: {layerSummary.availableCount} Available, {layerSummary.pendingValidationCount} Pending, {layerSummary.missingCount} Missing
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {registeredLayers.map((layer) => (
                  <div
                    key={layer.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {layer.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                          layer.availabilityStatus === 'available'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : layer.availabilityStatus === 'pending_validation'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {layer.availabilityStatus.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {layer.dataClassification} · {layer.administrativeLevel} · {layer.geometryType} · {layer.crs}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
                      {layer.knownLimitations}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <GisMapWorkspace
            indicator={thematicMeta}
            mode={thematicMode}
            selectedYear={selectedYear}
            tabularView={tabularView}
            analytics={analytics}
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={onSelectDistrict}
          >
          {mapMode === 'leaflet' ? (
            <div className="relative bg-slate-100 dark:bg-slate-950">
              <div ref={mapContainerRef} className="w-full h-[560px] z-0" />
            </div>
          ) : (
            <div className="relative overflow-auto bg-slate-50 dark:bg-slate-950 p-4 min-h-[540px] flex items-center justify-center">
              {hovered && (
                <div className="pointer-events-none absolute top-4 left-4 z-10 bg-slate-900/95 text-slate-50 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs shadow-sm">
                  <p className="font-semibold text-sm">{hovered.district.name}</p>
                  <p className="text-slate-300 mt-0.5">
                    {hovered.district.region} · Rank #{hovered.rank}
                  </p>
                  <p className="mt-1 font-mono tabular-nums text-blue-300">
                    {meta.label}: {meta.format(meta.extractor(hovered))}
                  </p>
                </div>
              )}

              <div className="absolute bottom-4 right-4 z-10 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">{meta.label}</p>
                <div className="flex items-center gap-1">
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                    <span
                      key={t}
                      className="w-7 h-2.5 rounded-xs"
                      style={{ backgroundColor: interpolateColor(t, meta.invertColor) }}
                    />
                  ))}
                </div>
                <div className="flex justify-between mt-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>{meta.format(minVal)}</span>
                  <span>{meta.format(maxVal)}</span>
                </div>
              </div>

              <svg
                viewBox="0 0 800 770"
                className="w-full max-w-[740px] h-auto transition-transform duration-200 select-none"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                role="img"
                aria-label="Schematic 26-District Economic Choropleth Map of Andhra Pradesh"
              >
                <text x="580" y="520" className="fill-slate-400/70 dark:fill-slate-600 text-[13px] font-medium tracking-widest">
                  BAY OF BENGAL
                </text>
                <text x="120" y="210" className="fill-slate-400/60 dark:fill-slate-700 text-[11px] tracking-wider">
                  TELANGANA
                </text>
                <text x="18" y="610" className="fill-slate-400/60 dark:fill-slate-700 text-[11px] tracking-wider">
                  KARNATAKA
                </text>
                <text x="275" y="760" className="fill-slate-400/60 dark:fill-slate-700 text-[11px] tracking-wider">
                  TAMIL NADU
                </text>

                {analytics.map((item) => {
                  const val = meta.extractor(item);
                  const norm = maxVal === minVal ? 0.5 : (val - minVal) / (maxVal - minVal);
                  const fill = interpolateColor(norm, meta.invertColor);
                  const isSel = item.district.id === selectedDistrictId;
                  const isInBuffer = showInfraLayer && bufferSet.has(item.district.id);

                  return (
                    <g
                      key={item.district.id}
                      onClick={() => onSelectDistrict(item.district.id)}
                      onMouseEnter={() => setHoveredId(item.district.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="cursor-pointer transition-opacity"
                    >
                      <path
                        d={item.district.svgPath}
                        fill={fill}
                        stroke={isSel ? '#0f172a' : isInBuffer ? '#1d4ed8' : '#ffffff'}
                        strokeWidth={isSel ? 3 : isInBuffer ? 1.8 : 1.2}
                        opacity={hoveredId && hoveredId !== item.district.id && !isSel ? 0.85 : 1}
                      />
                      {showLabels && (
                        <text
                          x={item.district.centroid[0]}
                          y={item.district.centroid[1]}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="pointer-events-none font-semibold"
                          style={{
                            fontSize: '9.5px',
                            fill: norm > 0.55 && !meta.invertColor ? '#ffffff' : '#0f172a',
                          }}
                        >
                          {item.district.code.replace('AP-', '')}
                        </text>
                      )}
                    </g>
                  );
                })}

                {showInfraLayer && (
                  <circle
                    cx={selectedHub.coords[0]}
                    cy={selectedHub.coords[1]}
                    r={bufferRadiusPx}
                    fill="#1d4ed8"
                    fillOpacity={0.08}
                    stroke="#1d4ed8"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    className="pointer-events-none"
                  />
                )}

                {showGnnGraph && (
                  <g className="pointer-events-none">
                    {adjacencyEdges.map((edge) => (
                      <line
                        key={edge.key}
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke={edge.active ? '#dc2626' : '#0f172a'}
                        strokeWidth={edge.active ? 2.2 : 0.9}
                        strokeOpacity={edge.active ? 0.9 : 0.35}
                      />
                    ))}
                    {analytics.map((a) => (
                      <circle
                        key={`node-${a.district.id}`}
                        cx={a.district.centroid[0]}
                        cy={a.district.centroid[1]}
                        r={a.district.id === selectedDistrictId ? 5.5 : 3}
                        fill={a.district.id === selectedDistrictId ? '#dc2626' : '#0f172a'}
                      />
                    ))}
                  </g>
                )}

                {showInfraLayer &&
                  AP_INFRASTRUCTURE_NODES.map((hub) => {
                    const isActiveHub = hub.id === selectedHubId;
                    return (
                      <g
                        key={hub.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedHubId(hub.id);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={hub.coords[0]}
                          cy={hub.coords[1]}
                          r={isActiveHub ? 7.5 : 5}
                          fill={
                            hub.type === 'Port'
                              ? '#0f172a'
                              : hub.type === 'Airport'
                              ? '#059669'
                              : '#d97706'
                          }
                          stroke="#ffffff"
                          strokeWidth={1.8}
                        />
                      </g>
                    );
                  })}
              </svg>
            </div>
          )}
          </GisMapWorkspace>
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <GisMapLegend
              title={thematicMeta.label}
              unit={thematicMeta.unit}
              classificationMethod={thematicMeta.classificationMethod}
              stops={thematicLegendStops}
              missingDataExplanation={thematicMeta.missingDataExplanation}
            />
            <GisExportPanel
              analytics={analytics}
              indicator={thematicMeta}
              selectedYear={selectedYear}
              statsData={statsData}
              qualityOverview={qualityOverview}
            />
          </div>
        </div>

        {/* Right Spatial Analytics Column */}
        <div className="xl:col-span-4 space-y-5">
          <GisDistrictDetails
            selected={selected}
            selectedYear={selectedYear}
            statsData={statsData}
            accReport={accReport}
            qualityOverview={qualityOverview}
          />
          {/* Global Moran's I Panel (Chapter 41.5) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Spatial Autocorrelation (Moran&apos;s I)
              </h2>
              <Compass className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Computed live over the 26-district contiguity matrix ({morans.edgeCount} shared borders) for{' '}
              <span className="font-medium text-slate-700 dark:text-slate-300">{meta.label}</span>.
            </p>

            <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Global Moran&apos;s I</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  {morans.moransI >= 0 ? `+${morans.moransI.toFixed(3)}` : morans.moransI.toFixed(3)}
                </p>
              </div>
              <div className="text-right max-w-[60%]">
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {morans.interpretation}
                </p>
              </div>
            </div>
          </div>

          {/* Geodesic Haversine Buffer & Infrastructure Proximity Analysis */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Geodesic Buffer &amp; Catchment Analysis (WGS84)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                True great-circle Haversine distance calculations in kilometers from real port, airport, and SEZ coordinates.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="hub-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Reference Logistics Node
                </label>
                <select
                  id="hub-select"
                  value={selectedHubId}
                  onChange={(e) => setSelectedHubId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {AP_INFRASTRUCTURE_NODES.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.type})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedHub.capacityNote}
                  {AP_HUB_LATLNG[selectedHub.id] && (
                    <span className="block font-mono mt-0.5">
                      WGS84: {AP_HUB_LATLNG[selectedHub.id][0].toFixed(4)}°N, {AP_HUB_LATLNG[selectedHub.id][1].toFixed(4)}°E
                    </span>
                  )}
                </p>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-400">Geodesic Catchment Radius</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {bufferRadiusKm} km
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={300}
                  step={10}
                  value={bufferRadiusKm}
                  onChange={(e) => setBufferRadiusKm(Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Districts in Buffer</span>
                  <span className="font-mono tabular-nums font-semibold text-base text-slate-900 dark:text-slate-100">
                    {districtsInBuffer.length} / 26
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Catchment GDDP</span>
                  <span className="font-mono tabular-nums font-semibold text-base text-blue-700 dark:text-blue-400">
                    {formatInrCrore(
                      districtsInBuffer.reduce((s, d) => s + d.item.district.gddpCurrentCr, 0)
                    )}
                  </span>
                </div>
              </div>

              {districtsInBuffer.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 max-h-32 overflow-y-auto space-y-1 text-[11px]">
                  {districtsInBuffer.map(({ item, distKm }) => (
                    <div key={item.district.id} className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{item.district.name}</span>
                      <span className="font-mono tabular-nums">{distKm} km</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Anchor className="w-3 h-3 text-slate-900 dark:text-slate-200" /> Ports
              </span>
              <span className="inline-flex items-center gap-1">
                <Plane className="w-3 h-3 text-emerald-600" /> Airports
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3 h-3 text-amber-600" /> SEZ / Corridors
              </span>
            </div>
          </div>

          {/* Selected District Spatial Neighbours */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selected Spatial Unit · {selected.district.corridorTag}
            </p>
            <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
              {selected.district.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
              Accessibility: {selected.accessibilityScore}/100 · Area: {selected.district.areaSqKm.toLocaleString('en-IN')} km²
            </p>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Adjacent Districts ({neighborAnalytics.length}) — Click to Navigate
              </p>
              <div className="space-y-1.5">
                {neighborAnalytics.map((nbr) => (
                  <button
                    key={nbr.district.id}
                    type="button"
                    onClick={() => onSelectDistrict(nbr.district.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {nbr.district.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {meta.format(meta.extractor(nbr))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
